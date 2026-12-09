// Canvas2D stage for the four acts and the lens ("loupe").
// The scene draws inside the #stage-slot rectangle (CSS places it). Each act has an outside view and an
// inside-the-lens view: Yangon (dental arches, instruments, perio chart), Bangkok (uneven hospital visits,
// imputation bands), Trondheim (fjord relief, Y(1) vs Y(0) curves), Between (time-ordered arc of 16 works,
// map of Myanmar, Thailand and Norway in the lens). The duck is drawn by sculpture.ts.

import { CHAPTERS, PYINMANA_ORIGIN } from './chapters';
import { type ArcNode, TAIL_DT, layoutWorks } from './works';
import { buildPairedDentalCasts, renderDentalCast } from './dentition';
import { drawDentalInstruments } from './instruments';
import { drawPerioSheet } from './perio_chart';
import {
  drawBangkokPrangHorizon,
  drawYangonPagodaHorizon,
  MMR_OUTLINE,
  NOR_LOFOTEN,
  NOR_MAINLAND,
  THA_OUTLINE,
} from './geography';
import {
  buildDuckMesh,
  Camera3D,
  DuckPose,
  projectPoint,
  renderDuckBlueprint,
  renderDuckSolid,
} from './sculpture';

interface Ripple {
  x: number;
  y: number;
  born: number;
}

interface PatientEpisode {
  t0: number;
  t1: number;
  visits: number[];
}

interface PatientCohortRow {
  yNorm: number;
  amp1: number;
  amp2: number;
  phase: number;
  effectDelta: number;
  episodes: PatientEpisode[];
  allVisits: number[];
  singleVisitOnly: boolean;
}

interface SnowParticle {
  x: number;
  y: number;
  size: number;
  speedX: number;
  speedY: number;
  alpha: number;
}

interface StageRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Trondheim fjord relief: constant heights for the 23 × 33 grid (rows -11..11, cols -16..16). */
const FJORD_RIDGE: number[][] = Array.from({ length: 23 }, (_, r) => {
  const xWorld = (r - 11) * 0.45;
  return Array.from({ length: 33 }, (_, c) => {
    const yWorld = (c - 16) * 0.33;
    const distFromChannel = Math.abs(yWorld);
    return (
      Math.pow(smoothstep(0.65, 4.5, distFromChannel), 1.35) *
        (1.62 + 0.42 * Math.sin(xWorld * 1.1 + distFromChannel * 0.9)) +
      0.12 * Math.cos(xWorld * 1.8 - yWorld * 1.3)
    );
  });
});

const SEA_NAVY: [number, number, number] = [0, 32, 91]; // #00205B house-style Navy
const SEA_DARK: [number, number, number] = [11, 14, 20]; // #0B0E14 house-style Dark

/** Ambient-only frames are drawn at most this often (30 fps). */
const AMBIENT_FRAME_MS = 1000 / 30 - 1;
/** Ambient motion rests after this long without input; any input wakes it. */
const AMBIENT_REST_AFTER_MS = 12000;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number
): [number, number, number] {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t)),
  ];
}

function rgbToHex(rgb: [number, number, number]): string {
  return (
    '#' +
    rgb
      .map((v) => clamp(v, 0, 255).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

/** Deterministic asynchronous uneven EHR encounter schedule for Act II Bangkok */
function buildUnevenPatientCohort(): PatientCohortRow[] {
  let seed = 20270119;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const schedules: Array<Array<number[]>> = [
    [[0.07, 0.14, 0.22], [0.68, 0.79]],
    [[0.29]], // Single-visit patient
    [[0.41, 0.50, 0.58], [0.84, 0.92]],
    [[0.12, 0.19], [0.61, 0.69, 0.75]],
    [[0.77]], // Single-visit patient
    [[0.05, 0.13], [0.34, 0.44], [0.82, 0.90]],
    [[0.52]], // Single-visit patient
    [[0.18, 0.26, 0.33], [0.71, 0.80]],
    [[0.11]], // Single-visit patient
    [[0.27, 0.38], [0.64, 0.73, 0.85]],
    [[0.88]], // Single-visit patient
    [[0.09, 0.17, 0.25], [0.54, 0.62]],
    [[0.40]], // Single-visit patient
    [[0.21, 0.31], [0.74, 0.83, 0.93]],
    [[0.63]], // Single-visit patient
    [[0.14, 0.23], [0.47, 0.56], [0.81, 0.89]],
  ];

  return schedules.map((epList, i) => {
    const allVisits: number[] = [];
    const episodes: PatientEpisode[] = epList.map((vis) => {
      for (const v of vis) allVisits.push(v);
      const pad = vis.length === 1 ? 0.018 : 0.015;
      return {
        t0: Math.max(0.01, vis[0] - pad),
        t1: Math.min(0.99, vis[vis.length - 1] + pad),
        visits: vis,
      };
    });

    return {
      yNorm: 0.455 + (i / (schedules.length - 1)) * 0.465,
      amp1: (rand() - 0.5) * 26,
      amp2: (rand() - 0.5) * 14,
      phase: rand() * Math.PI * 2,
      effectDelta: 24 + rand() * 30,
      episodes,
      allVisits,
      singleVisitOnly: allVisits.length === 1,
    };
  });
}

export class SpatialStage {
  private readonly ctx: CanvasRenderingContext2D;
  private topBarEl: HTMLElement | null = null;
  private placardEl: HTMLElement | null = null;
  private slotEl: HTMLElement | null = null;
  private dockEl: HTMLElement | null = null;
  private width = 1440;
  private height = 900;
  private dpr = 1;
  private topBarBottom = 52;
  private dockTop = 850;
  private compact = false;
  private edMidY = 150;
  private dockMidY = 875;
  private stageRect: StageRect = { left: 0, top: 52, width: 1440, height: 798 };

  targetU = 0;
  currentU = 0;
  private velU = 0;

  private hasUserPointer = false;
  private pointerNormX = 0.62;
  private pointerNormY = 0.50;
  private loupeX = 880;
  private loupeY = 450;
  private velLoupeX = 0;
  private velLoupeY = 0;

  private hopPos = 0;
  private hopVel = 0;
  private duckHit = { x: 940, y: 460, r: 120 };
  private ripples: Ripple[] = [];
  /** Ambient motion (bob, snow, aurora) runs at a lower rate and rests after a quiet spell, to keep phones cool. */
  private lastInputAt = typeof performance !== 'undefined' ? performance.now() : 0;
  private lastDrawAt = 0;
  private lastMoving = true;
  /** City labels from the lens pass, drawn after the lens frame so the rim never trims them. */
  private lensLabels: Array<() => void> = [];
  /** Act IV: the works on the arc (setWorks) and, after each draw, where their dots are (for clicks). */
  private arcNodes: ArcNode[] = layoutWorks([]).nodes;
  private tailPoints = 1;
  workHits: Array<{ x: number; y: number; url: string; label: string }> = [];

  setWorks(nodes: ArcNode[], tailPoints: number): void {
    this.arcNodes = nodes;
    this.tailPoints = tailPoints;
  }

  private readonly dentalCasts = buildPairedDentalCasts();
  /** Probing depths per tooth (FDI → six sites), shared by the arch drawing and the perio chart. */
  private readonly perioDepths = new Map<string, number[]>(
    [...this.dentalCasts.maxillary.teeth, ...this.dentalCasts.mandibular.teeth].map((t) => [
      t.fdi,
      t.sites.map((site) => site.depthMm),
    ])
  );
  private readonly cohortRows: PatientCohortRow[] = buildUnevenPatientCohort();
  private readonly snow: SnowParticle[] = [];

  private rafId: number | null = null;
  private lastTs = 0;
  private elapsed = 0;
  private reducedMotion = false;

  onFrameUpdate?: (state: {
    u: number;
    activeChapterIndex: number;
    chapterOpacity: number;
    horizonY: number;
    topHex: string;
    bottomHex: string;
    isPaperTop: boolean;
    isPaperEditorial: boolean;
    isPaperDock: boolean;
  }) => void;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.topBarEl = document.getElementById('top-bar');
    this.placardEl = document.getElementById('editorial-card');
    this.dockEl = document.getElementById('bottom-dock');
    this.reducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    let seed = 20270309;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < 48; i++) {
      this.snow.push({
        x: rand(),
        y: rand(),
        size: 1.0 + rand() * 1.8,
        speedX: -0.012 - rand() * 0.014,
        speedY: 0.022 + rand() * 0.030,
        alpha: 0.24 + rand() * 0.52,
      });
    }

    this.resize();
    this.snapLoupeToDefault();
  }

  /** The scene draws inside #stage-slot, which the CSS places between the ruler, the header and the caption. */
  private measureStageSlot(): void {
    if (!this.topBarEl) this.topBarEl = document.getElementById('top-bar');
    if (!this.placardEl) this.placardEl = document.getElementById('editorial-card');
    if (!this.dockEl) this.dockEl = document.getElementById('bottom-dock');

    const tb = this.topBarEl?.getBoundingClientRect();
    const pl = this.placardEl?.getBoundingClientRect();
    const dk = this.dockEl?.getBoundingClientRect();
    this.topBarBottom = tb && tb.height > 10 ? tb.bottom : 52;
    if (!this.slotEl) this.slotEl = document.getElementById('stage-slot');
    const slot = this.slotEl?.getBoundingClientRect();
    if (slot && slot.width > 40 && slot.height > 40) {
      this.stageRect = {
        left: Math.round(slot.left),
        top: Math.round(slot.top),
        width: Math.round(slot.width),
        height: Math.round(slot.height),
      };
    } else {
      const top = Math.round(this.topBarBottom);
      this.stageRect = { left: 0, top, width: this.width, height: Math.max(180, this.height - top - 40) };
    }
    const S = this.stageRect;
    this.dockTop = S.top + S.height;
    this.compact = this.width <= 860 || S.width < S.height * 1.1;
    this.edMidY = pl && pl.height > 10 ? pl.top + pl.height * 0.5 : this.height * 0.5;
    this.dockMidY = dk && dk.height > 4 ? (dk.top + this.height) * 0.5 : this.height;
  }

  /** Desktop: re-centre the original x fractions (tuned for a wider, left-weighted stage) inside the slot. */
  private fx(f: number): number {
    if (this.compact) return f;
    return clamp(0.5 + (f - 0.6) * 1.2, 0.04, 0.96);
  }

  private act4HorizonY(): number {
    const S = this.stageRect;
    // Short desktop stages get more water so the lens and its caption fit below the horizon.
    return S.top + S.height * (this.compact ? 0.55 : S.height < 520 ? 0.5 : 0.6);
  }

  getLoupeRadius(): number {
    const S = this.stageRect;
    if (this.compact) {
      return Math.round(clamp(Math.min(S.width, S.height) * 0.19, 50, 104));
    }
    return Math.round(clamp(Math.min(S.width * 0.72, S.height) * 0.17, 72, 118));
  }

  resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cRect = this.canvas.getBoundingClientRect();
    this.width = Math.max(300, Math.round(cRect.width || window.innerWidth));
    this.height = Math.max(300, Math.round(cRect.height || window.innerHeight));
    // Assigning canvas.width/height (even to the same value) throws away and reallocates the bitmap,
    // so only do it when the size really changed.
    const bw = Math.round(this.width * this.dpr);
    const bh = Math.round(this.height * this.dpr);
    if (this.canvas.width !== bw) this.canvas.width = bw;
    if (this.canvas.height !== bh) this.canvas.height = bh;
    // Do NOT set inline canvas.style.width/height so CSS `position: fixed; inset: 0; width: 100%; height: 100%`
    // covers the full iOS 26 Safari viewport including safe areas!
    this.measureStageSlot();
    if (!this.hasUserPointer) {
      this.snapLoupeToDefault();
    } else {
      this.clampPointerToStage();
    }
    this.wake();
  }

  getStageRect(): StageRect {
    return this.stageRect;
  }

  getLoupeState(): { x: number; y: number; r: number } {
    return { x: this.loupeX, y: this.loupeY, r: this.getLoupeRadius() };
  }

  private clampPointToStage(x: number, y: number): { x: number; y: number } {
    const S = this.stageRect;
    const r = this.getLoupeRadius();
    const minX = S.left + r + 8;
    const maxX = Math.max(minX, S.left + S.width - r - 8);
    const minY = S.top + r + 8;
    const maxY = Math.max(minY, S.top + S.height - r - 8);
    return { x: clamp(x, minX, maxX), y: clamp(y, minY, maxY) };
  }

  private computeAct1OdontogramFrame(S: StageRect, isMobile: boolean) {
    const pxPerMm = isMobile
      ? clamp(Math.min(S.width * 0.0054, S.height * 0.0056), 1.75, 3.6)
      : clamp(Math.min(S.width * 0.0036, S.height * 0.0062), 2.85, 5.2);
    const archX = S.left + S.width * this.fx(isMobile ? 0.30 : 0.465);
    const archMidY = S.top + S.height * (isMobile ? 0.525 : 0.535);
    const halfGapMm = 27.6;
    return {
      pxPerMm,
      archX,
      archMidY,
      maxOriginY: archMidY - halfGapMm * pxPerMm,
      mandOriginY: archMidY + halfGapMm * pxPerMm,
    };
  }

  private defaultLoupeForChapter(idx: number): { x: number; y: number } {
    const S = this.stageRect;
    const isMobile = this.compact;
    let raw: { x: number; y: number };
    if (idx === 0) {
      // Frame right buccal corridor spanning BOTH Maxillary (23–28) & Mandibular (33–38) crowns + deep probing sites!
      const odo = this.computeAct1OdontogramFrame(S, isMobile);
      raw = {
        x: odo.archX + 18.5 * odo.pxPerMm,
        y: odo.archMidY - 3.5 * odo.pxPerMm,
      };
    } else if (idx === 1) {
      raw = {
        x: S.left + S.width * this.fx(isMobile ? 0.41 : 0.46),
        y: S.top + S.height * (isMobile ? 0.66 : 0.67),
      };
    } else if (idx === 2) {
      raw = {
        x: S.left + S.width * this.fx(isMobile ? 0.40 : 0.47),
        y: S.top + S.height * (isMobile ? 0.56 : 0.58),
      };
    } else {
      // Act IV: Frame Myanmar + Thailand country outlines + Yangon/Bangkok research cluster!
      const act4H = this.act4HorizonY();
      raw = {
        x: S.left + S.width * this.fx(isMobile ? 0.28 : 0.335),
        y: act4H + (this.dockTop - act4H) * 0.45,
      };
    }
    return this.clampPointToStage(raw.x, raw.y);
  }

  private snapLoupeToDefault(): void {
    const pt = this.defaultLoupeForChapter(Math.round(this.targetU));
    this.loupeX = pt.x;
    this.loupeY = pt.y;
    this.pointerNormX = pt.x / Math.max(1, this.width);
    this.pointerNormY = pt.y / Math.max(1, this.height);
    this.velLoupeX = 0;
    this.velLoupeY = 0;
  }

  private setDefaultLoupeTarget(idx: number): void {
    const pt = this.defaultLoupeForChapter(idx);
    this.pointerNormX = pt.x / Math.max(1, this.width);
    this.pointerNormY = pt.y / Math.max(1, this.height);
  }

  private clampPointerToStage(): void {
    const clamped = this.clampPointToStage(
      this.pointerNormX * this.width,
      this.pointerNormY * this.height
    );
    this.pointerNormX = clamped.x / Math.max(1, this.width);
    this.pointerNormY = clamped.y / Math.max(1, this.height);
  }

  setPointer(clientX: number, clientY: number): void {
    this.noteInput();
    this.measureStageSlot();
    if (clientY < this.topBarBottom || clientY > this.dockTop) {
      return;
    }
    this.hasUserPointer = true;
    this.pointerNormX = clientX / Math.max(1, this.width);
    this.pointerNormY = clientY / Math.max(1, this.height);
    this.clampPointerToStage();
    this.wake();
  }

  setChapter(idx: number, immediate = false): void {
    this.noteInput();
    this.measureStageSlot();
    const clamped = clamp(idx, 0, CHAPTERS.length - 1);
    this.targetU = clamped;
    if (!this.hasUserPointer) {
      this.setDefaultLoupeTarget(Math.round(clamped));
    }
    if (immediate || this.reducedMotion) {
      this.currentU = this.targetU;
      this.velU = 0;
      if (!this.hasUserPointer) {
        this.snapLoupeToDefault();
      }
    }
    this.wake();
  }

  nudgeScroll(deltaU: number): void {
    this.noteInput();
    this.targetU = clamp(this.targetU + deltaU, 0, CHAPTERS.length - 1);
    if (!this.hasUserPointer) {
      this.setDefaultLoupeTarget(Math.round(this.targetU));
    }
    if (this.reducedMotion) {
      this.currentU = this.targetU;
      this.velU = 0;
    }
    this.wake();
  }

  pokeAt(clientX: number, clientY: number): boolean {
    this.noteInput();
    const S = this.stageRect;
    if (
      clientX < S.left ||
      clientX > S.left + S.width ||
      clientY < S.top ||
      clientY > S.top + S.height
    ) {
      return false;
    }
    const dist = Math.hypot(clientX - this.duckHit.x, clientY - this.duckHit.y);
    const hit = dist <= this.duckHit.r * 1.18;
    this.triggerRipple(
      hit ? this.duckHit.x : clientX,
      hit ? this.duckHit.y + this.duckHit.r * 0.38 : clientY
    );
    if (hit) {
      this.triggerDuckHop();
    }
    return hit;
  }

  triggerDuckHop(): void {
    if (!this.reducedMotion) {
      this.hopVel = 2.6;
    }
    this.triggerRipple(this.duckHit.x, this.duckHit.y + this.duckHit.r * 0.38);
    this.wake();
  }

  private triggerRipple(x: number, y: number): void {
    this.ripples.push({ x, y, born: this.elapsed });
    if (this.ripples.length > 6) this.ripples.shift();
    this.wake();
  }

  wake(): void {
    if (this.rafId !== null) return;
    this.lastTs = performance.now();
    this.rafId = window.requestAnimationFrame(this.tick);
  }

  renderImmediate(): void {
    this.measureStageSlot();
    this.clampPointerToStage();
    this.stepPhysics(0.016);
    this.draw();
  }

  private noteInput(): void {
    this.lastInputAt = performance.now();
  }

  private readonly tick = (now: number): void => {
    this.rafId = null;
    const ambientChapter =
      !this.reducedMotion &&
      this.currentU > 0.7 &&
      this.currentU < 2.35 &&
      now - this.lastInputAt < AMBIENT_REST_AFTER_MS;
    const busy = this.lastMoving || this.ripples.length > 0;

    // Frames that only carry ambient motion run at 30 fps; motion the visitor starts stays at full rate.
    if (!busy && ambientChapter && now - this.lastDrawAt < AMBIENT_FRAME_MS) {
      this.rafId = window.requestAnimationFrame(this.tick);
      return;
    }

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
    this.lastTs = now;
    const moving = this.stepPhysics(dt);
    this.lastMoving = moving;
    this.draw();
    this.lastDrawAt = now;

    if (moving || ambientChapter || this.ripples.length > 0) {
      this.rafId = window.requestAnimationFrame(this.tick);
    }
  };

  private stepPhysics(dt: number): boolean {
    this.elapsed += dt;

    const kU = 54;
    const cU = 14.5;
    const forceU = (this.targetU - this.currentU) * kU - this.velU * cU;
    this.velU += forceU * dt;
    this.currentU += this.velU * dt;
    if (Math.abs(this.targetU - this.currentU) < 0.0006 && Math.abs(this.velU) < 0.0006) {
      this.currentU = this.targetU;
      this.velU = 0;
    }

    const clampedTarget = this.clampPointToStage(
      this.pointerNormX * this.width,
      this.pointerNormY * this.height
    );
    const targetLX = clampedTarget.x;
    const targetLY = clampedTarget.y;
    const kL = 135;
    const cL = 22;
    this.velLoupeX += ((targetLX - this.loupeX) * kL - this.velLoupeX * cL) * dt;
    this.velLoupeY += ((targetLY - this.loupeY) * kL - this.velLoupeY * cL) * dt;
    this.loupeX += this.velLoupeX * dt;
    this.loupeY += this.velLoupeY * dt;

    // Hard safety clamp on rendered loupe position so spring overshoot never crosses #stage-slot borders!
    const hardLoupe = this.clampPointToStage(this.loupeX, this.loupeY);
    this.loupeX = hardLoupe.x;
    this.loupeY = hardLoupe.y;

    if (this.hopPos !== 0 || this.hopVel !== 0) {
      const acc = -this.hopPos * 46 - this.hopVel * 7.5;
      this.hopVel += acc * dt;
      this.hopPos += this.hopVel * dt;
      if (Math.abs(this.hopPos) < 0.002 && Math.abs(this.hopVel) < 0.004) {
        this.hopPos = 0;
        this.hopVel = 0;
      }
    }

    if (this.ripples.length) this.ripples = this.ripples.filter((r) => this.elapsed - r.born < 1.85);

    const uMoving = Math.abs(this.targetU - this.currentU) >= 0.0006 || Math.abs(this.velU) >= 0.0006;
    const lMoving =
      Math.hypot(targetLX - this.loupeX, targetLY - this.loupeY) > 0.35 ||
      Math.hypot(this.velLoupeX, this.velLoupeY) > 0.35;
    const hopMoving = this.hopPos !== 0 || this.hopVel !== 0;

    return uMoving || lMoving || hopMoving;
  }

  private computeSceneGeometry() {
    // Live-sync #stage-slot rect on every frame (<0.005ms) so iOS Safari safe-area & address-bar shifts never desync!
    this.measureStageSlot();

    const u = this.currentU;
    const W = this.width;
    const H = this.height;
    const S = this.stageRect;
    const isMobile = this.compact;

    const rise01 = smoothstep(0.30, 0.64, u);
    const descend23 = smoothstep(2.14, 2.94, u);
    // Unbroken 100vw exhibition poster horizon across the entire full-bleed viewport!
    const stageAct4Horizon = this.act4HorizonY();

    let horizonY = H * (1 - rise01);
    if (u > 2.0) {
      horizonY = stageAct4Horizon * descend23;
    }

    // Sea ground: Navy (Bangkok) → Dark (Trondheim) → Navy again (Between).
    const seaRgb =
      u <= 2
        ? lerpRgb(SEA_NAVY, SEA_DARK, smoothstep(1.0, 2.0, u))
        : lerpRgb(SEA_DARK, SEA_NAVY, smoothstep(2.0, 3.0, u));
    const seaHex = rgbToHex(seaRgb);
    const paperHex = '#FFDC00';

    const isPaperTop = horizonY > this.topBarBottom * 0.5;
    const isPaperEditorial = horizonY > this.edMidY;
    const isPaperDock = horizonY > this.dockMidY;

    const w1 = clamp(1 - u, 0, 1);
    const w2 = clamp(1 - Math.abs(u - 1), 0, 1);
    const w3 = clamp(1 - Math.abs(u - 2), 0, 1);
    const w4 = clamp(u - 2, 0, 1);

    const stageNormX = clamp((this.loupeX - S.left) / Math.max(1, S.width) - 0.5, -0.5, 0.5);
    const stageNormY = clamp((this.loupeY - S.top) / Math.max(1, S.height) - 0.5, -0.5, 0.5);
    const parallaxAz = stageNormX * 0.28;
    const parallaxEl = stageNormY * 0.14;

    const baseAz = -0.62 * w1 + -0.56 * w2 + -0.82 * w3 + -0.58 * w4;
    const baseEl = 0.40 * w1 + 0.36 * w2 + 0.48 * w3 + 0.32 * w4;

    // Full-Bleed 4-Act Rubber Duck Stage Choreography:
    // - Act I   (Yangon):    Grounded right-foreground (0.77/0.53) before Shwedagon Pagoda, balancing center-left 32-tooth odontogram
    // - Act II  (Bangkok):   Swimming along Chao Phraya river plane (0.75/0.33) beneath Wat Arun, clear of full-width uneven EHR brackets
    // - Act III (Trondheim): High polar flight (0.74/0.35) in Lusekofte sweater above full-bleed Trondheimsfjorden & Y(1)/Y(0) causal wedges
    // - Act IV  (Between):   Floating on the unbroken golden ocean horizon (0.76) beside the Ikko Tanaka #BA0C2F crimson sun
    const x1 = S.left + S.width * this.fx(isMobile ? 0.76 : 0.775);
    const x2 = S.left + S.width * this.fx(isMobile ? 0.73 : 0.755);
    const x3 = S.left + S.width * this.fx(isMobile ? 0.70 : 0.745);
    const x4 = S.left + S.width * this.fx(isMobile ? 0.72 : 0.76);
    const stageCenterX = x1 * w1 + x2 * w2 + x3 * w3 + x4 * w4;

    const y1 = S.top + S.height * 0.53;
    const y2 = S.top + S.height * (isMobile ? 0.32 : 0.335);
    const y3 = S.top + S.height * (isMobile ? 0.34 : 0.35);
    const y4 = stageAct4Horizon - (isMobile ? 5 : 8);
    const stageCenterY = y1 * w1 + y2 * w2 + y3 * w3 + y4 * w4;

    const actScaleMod = 1.0 * w1 + 0.94 * w2 + 1.08 * w3 + 0.98 * w4;
    const baseScale =
      (isMobile
        ? Math.min(S.width * 0.105, S.height * 0.125)
        : Math.min(S.width * 0.068, S.height * 0.124)) * actScaleMod;

    const cam: Camera3D = {
      azimuth: baseAz + parallaxAz,
      elevation: clamp(baseEl + parallaxEl, 0.18, 0.82),
      scale: baseScale,
      cx: stageCenterX,
      cy: stageCenterY,
    };

    const wingSpread = smoothstep(1.18, 1.85, u) * (1 - smoothstep(2.15, 2.82, u));
    const legTuck = smoothstep(0.35, 1.65, u) * (1 - smoothstep(2.25, 2.9, u));
    const sweaterAlpha = smoothstep(1.35, 1.85, u) * (1 - smoothstep(2.2, 2.75, u));
    const swimWeight = Math.max(w2, w4 * 0.85);

    const bob = !this.reducedMotion
      ? Math.sin(this.elapsed * 2.1) * 0.04 * (w2 + w3 * 1.3 + w4 * 0.5)
      : 0;

    // Smoothly morph Duck between House-Style Navy Vinyl (on #FFDC00 Metro Yellow ground in Acts I & IV)
    // and Classic Golden-Yellow Rubber Duck Vinyl (on dark #051334 / #07182C grounds in Acts II & III)!
    const darkGroundHold = smoothstep(0.32, 0.62, u) * (1 - smoothstep(2.22, 2.82, u));
    const yellowGroundMix = clamp(1 - darkGroundHold, 0, 1);

    const pose: DuckPose = {
      u,
      time: this.elapsed,
      hopOffset: this.hopPos * 0.42 + bob,
      bankAngle: wingSpread * (0.12 + stageNormX * 0.22),
      wingSpread,
      legTuck,
      sweaterAlpha,
      waterlineZ: swimWeight > 0.45 ? 0.15 : null,
      yellowGroundMix,
    };

    return {
      u,
      W,
      H,
      S,
      isMobile,
      horizonY,
      paperHex,
      seaHex,
      seaRgb,
      isPaperTop,
      isPaperEditorial,
      isPaperDock,
      w1,
      w2,
      w3,
      w4,
      cam,
      pose,
    };
  }

  private draw(): void {
    const ctx = this.ctx;
    const g = this.computeSceneGeometry();
    const {
      W,
      H,
      horizonY,
      paperHex,
      seaHex,
      w3,
      w4,
      cam,
      pose,
    } = g;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Unbroken 100vw × 100dvh Ikko Tanaka Full-Bleed Color Fields (ZERO rectangular stage clip!)
    if (horizonY > 0) {
      ctx.fillStyle = paperHex;
      ctx.fillRect(0, 0, W, Math.ceil(horizonY));
    }
    if (horizonY < H) {
      ctx.fillStyle = seaHex;
      ctx.fillRect(0, Math.floor(horizonY), W, H - Math.floor(horizonY));
    }
    if (horizonY > 2 && horizonY < H - 2) {
      ctx.strokeStyle = w4 > 0.25 ? 'rgba(0, 32, 91, 0.35)' : 'rgba(0, 32, 91, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(W, horizonY);
      ctx.stroke();
    }

    // 2. Full-Bleed World + Ground/Water Ripples + Smooth Matte-Vinyl 3D Rubber Duck
    this.drawWorldLayer(ctx, g, false);
    this.drawRipples(ctx, g);

    const mesh = buildDuckMesh(pose);
    const darkAtDuck = cam.cy > horizonY;
    const hitInfo = renderDuckSolid(ctx, mesh, cam, pose, darkAtDuck, horizonY);
    this.duckHit = { x: hitInfo.screenCenterX, y: hitInfo.screenCenterY, r: hitInfo.hitRadius };

    // 3. Inside-Loupe X-Ray / Imputation / Counterfactual / Cartographic Synthesis Reality
    const loupeR = this.getLoupeRadius();
    ctx.save();
    ctx.beginPath();
    ctx.arc(this.loupeX, this.loupeY, loupeR, 0, Math.PI * 2);
    ctx.clip();

    const lx0 = this.loupeX - loupeR - 2;
    const lw = loupeR * 2 + 4;
    if (horizonY > this.loupeY - loupeR) {
      ctx.fillStyle = '#FFF6B3';
      ctx.fillRect(
        lx0,
        this.loupeY - loupeR - 2,
        lw,
        Math.ceil(horizonY - (this.loupeY - loupeR - 2))
      );
    }
    if (horizonY < this.loupeY + loupeR) {
      const loupeDarkRgb = lerpRgb([5, 40, 107], [18, 24, 36], w3);
      ctx.fillStyle = rgbToHex(loupeDarkRgb);
      const topY = Math.max(this.loupeY - loupeR - 2, Math.floor(horizonY));
      ctx.fillRect(lx0, topY, lw, this.loupeY + loupeR + 4 - topY);
    }
    if (horizonY > this.loupeY - loupeR && horizonY < this.loupeY + loupeR) {
      ctx.strokeStyle = 'rgba(0, 32, 91, 0.36)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(lx0, horizonY);
      ctx.lineTo(lx0 + lw, horizonY);
      ctx.stroke();
    }

    this.drawWorldLayer(ctx, g, true);
    const lensOnPaper = this.loupeY < horizonY;
    renderDuckBlueprint(ctx, mesh, cam, !lensOnPaper);
    ctx.restore();

    // 4. Precision Optical Loupe Reticle
    this.drawLoupeReticle(ctx, g, loupeR);
    for (const drawLabel of this.lensLabels) drawLabel();
    this.lensLabels = [];

    ctx.restore();

    const activeIdx = clamp(Math.round(this.currentU), 0, CHAPTERS.length - 1);
    const distFromSnap = Math.abs(this.currentU - activeIdx);
    const chapterOpacity = clamp(1 - Math.pow(distFromSnap * 2, 2) * 0.74, 0.26, 1);

    this.onFrameUpdate?.({
      u: this.currentU,
      activeChapterIndex: activeIdx,
      chapterOpacity,
      horizonY,
      topHex: g.isPaperTop ? paperHex : seaHex,
      bottomHex: g.isPaperDock ? paperHex : seaHex,
      isPaperTop: g.isPaperTop,
      isPaperEditorial: g.isPaperEditorial,
      isPaperDock: g.isPaperDock,
    });
  }

  private drawWorldLayer(
    ctx: CanvasRenderingContext2D,
    g: ReturnType<SpatialStage['computeSceneGeometry']>,
    insideLens: boolean
  ): void {
    const { S, w1, w2, w3, w4, cam, horizonY, isMobile } = g;

    if (w1 > 0.02 && horizonY > S.top + 4) {
      this.drawDentitionArches(ctx, g, insideLens);
    }

    if (w2 > 0.02 && horizonY < S.top + S.height - 4) {
      this.drawBangkokUnevenCohorts(ctx, g, insideLens);
    }

    if (w3 > 0.02 && horizonY < S.top + S.height - 4) {
      ctx.save();
      const clipTop = Math.max(S.top, Math.floor(horizonY));
      ctx.beginPath();
      ctx.rect(S.left, clipTop, S.width, S.top + S.height - clipTop);
      ctx.clip();
      ctx.globalAlpha = w3;

      const aurX0 = isMobile ? S.left : S.left + S.width * this.fx(0.30);
      const aurSpan = S.left + S.width - aurX0;
      for (let band = 0; band < 3; band++) {
        const yBase = S.top + S.height * (0.13 + band * 0.055);
        const grad = ctx.createLinearGradient(
          aurX0 + aurSpan * 0.04,
          yBase - 36,
          aurX0 + aurSpan * 0.96,
          yBase + 46
        );
        grad.addColorStop(0, 'rgba(56, 232, 176, 0)');
        grad.addColorStop(
          0.42,
          band === 1 ? 'rgba(255, 220, 0, 0.12)' : 'rgba(64, 232, 184, 0.18)'
        );
        grad.addColorStop(0.76, 'rgba(88, 188, 255, 0.13)');
        grad.addColorStop(1, 'rgba(56, 232, 176, 0)');

        ctx.fillStyle = grad;
        const steps = 28;
        ctx.beginPath();
        for (let si = 0; si <= steps; si++) {
          const t = si / steps;
          const x = aurX0 + t * aurSpan;
          const env = Math.pow(Math.sin(t * Math.PI), 1.25);
          const wave =
            (Math.sin(x * 0.0045 + this.elapsed * 0.45 + band * 1.3) * 20 +
              Math.cos(x * 0.009 - this.elapsed * 0.3) * 10) *
            env;
          const py = yBase + wave + 24 * env;
          if (si === 0) ctx.moveTo(x, py);
          else ctx.lineTo(x, py);
        }
        for (let si = steps; si >= 0; si--) {
          const t = si / steps;
          const x = aurX0 + t * aurSpan;
          const env = Math.pow(Math.sin(t * Math.PI), 1.25);
          const wave =
            (Math.sin(x * 0.0045 + this.elapsed * 0.45 + band * 1.3) * 14 +
              Math.cos(x * 0.009 - this.elapsed * 0.3) * 7) *
            env;
          ctx.lineTo(x, yBase + wave - 38 * env);
        }
        ctx.closePath();
        ctx.fill();
      }

      const fjordCam: Camera3D = {
        ...cam,
        cx: S.left + S.width * this.fx(isMobile ? 0.52 : 0.54),
        cy: S.top + S.height * (isMobile ? 0.68 : 0.72),
        scale: cam.scale * (isMobile ? 0.94 : 1.15),
      };
      ctx.lineWidth = insideLens ? 1.15 : 0.8;
      for (let row = -11; row <= 11; row++) {
        const xWorld = row * 0.45;
        ctx.strokeStyle = insideLens
          ? 'rgba(130, 235, 215, 0.38)'
          : 'rgba(195, 220, 248, 0.20)';
        ctx.beginPath();
        const ridgeRow = FJORD_RIDGE[row + 11];
        for (let col = -16; col <= 16; col++) {
          const yWorld = col * 0.33;
          const pt = projectPoint({ x: xWorld, y: yWorld, z: ridgeRow[col + 16] - 1.1 }, fjordCam);
          if (col === -16) ctx.moveTo(pt.sx, pt.sy);
          else ctx.lineTo(pt.sx, pt.sy);
        }
        ctx.stroke();
      }

      const padX = isMobile ? 16 : 40;
      const cX0 = S.left + padX;
      const cX1 = S.left + S.width - padX;
      let nearestK = 0;
      let nearestDist = Infinity;
      const curveCount = 4;
      const yBase0 = isMobile
        ? S.top + S.height * 0.34
        : S.top + S.height * 0.39;
      const ySpan = Math.max(120, S.top + S.height * 0.83 - yBase0);
      const yStep = ySpan / Math.max(1, curveCount - 1);

      for (let k = 0; k < curveCount; k++) {
        const baseY = yBase0 + k * yStep;
        const d = Math.abs(baseY - this.loupeY);
        if (d < nearestDist) {
          nearestDist = d;
          nearestK = k;
        }
      }

      const wedgeBoost = isMobile ? 1.05 : 1.42;
      for (let k = 0; k < curveCount; k++) {
        const baseY = yBase0 + k * yStep;
        const s = this.cohortRows[k * 3];
        const delta = s.effectDelta * wedgeBoost;

        const y1At = (t: number) =>
          baseY + Math.sin(t * 4.0 + s.phase) * 12 - smoothstep(0.22, 0.92, t) * delta;
        const y0At = (t: number) =>
          baseY + Math.sin(t * 4.0 + s.phase) * 12 + smoothstep(0.22, 0.92, t) * (delta * 0.58);

        if (insideLens) {
          ctx.fillStyle = 'rgba(255, 220, 0, 0.16)';
          ctx.beginPath();
          for (let step = 7; step <= 32; step++) {
            const t = step / 32;
            const px = lerp(cX0, cX1, t);
            if (step === 7) ctx.moveTo(px, y1At(t));
            else ctx.lineTo(px, y1At(t));
          }
          for (let step = 32; step >= 7; step--) {
            const t = step / 32;
            ctx.lineTo(lerp(cX0, cX1, t), y0At(t));
          }
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = '#5EEAD4';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          for (let step = 7; step <= 32; step++) {
            const t = step / 32;
            const px = lerp(cX0, cX1, t);
            if (step === 7) ctx.moveTo(px, y0At(t));
            else ctx.lineTo(px, y0At(t));
          }
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.strokeStyle = '#FFDC00';
          ctx.lineWidth = 2.05;
          ctx.beginPath();
          for (let step = 0; step <= 32; step++) {
            const t = step / 32;
            const px = lerp(cX0, cX1, t);
            if (step === 0) ctx.moveTo(px, y1At(t));
            else ctx.lineTo(px, y1At(t));
          }
          ctx.stroke();

          // Treatment initiation bifurcation node at t = 7/32
          const tx0 = lerp(cX0, cX1, 7 / 32);
          const ty0 = y1At(7 / 32);
          ctx.fillStyle = '#121824';
          ctx.strokeStyle = '#FFDC00';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(tx0, ty0, 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          if (k === nearestK) {
            const tLabel = clamp((this.loupeX + 20 - cX0) / Math.max(1, cX1 - cX0), 0.34, 0.90);
            const lx = lerp(cX0, cX1, tLabel);
            ctx.font = '600 9.5px "Atkinson Hyperlegible Mono", monospace';
            ctx.fillStyle = '#FFDC00';
            ctx.fillText('Y(1)', lx, y1At(tLabel) - 6);
            ctx.fillStyle = '#5EEAD4';
            ctx.fillText('Y(0)', lx, y0At(tLabel) + 12);
          }
        } else {
          ctx.strokeStyle = 'rgba(210, 228, 250, 0.25)';
          ctx.lineWidth = 0.95;
          ctx.beginPath();
          for (let step = 0; step <= 32; step++) {
            const t = step / 32;
            const px = lerp(cX0, cX1, t);
            if (step === 0) ctx.moveTo(px, y1At(t));
            else ctx.lineTo(px, y1At(t));
          }
          ctx.stroke();
        }
      }

      ctx.fillStyle = '#EAF3FF';
      for (const sp of this.snow) {
        const sx = (((sp.x + this.elapsed * sp.speedX) % 1) + 1) % 1;
        const sy = (((sp.y + this.elapsed * sp.speedY) % 1) + 1) % 1;
        const px = sx * this.width;
        const py = this.topBarBottom + sy * (this.dockTop - this.topBarBottom);
        if (isMobile && py < S.top + 8) continue;
        ctx.globalAlpha = w3 * sp.alpha;
        ctx.beginPath();
        ctx.arc(px, py, sp.size, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    if (w4 > 0.02) {
      this.drawSynthesisConstellation(ctx, g, insideLens);
    }
  }

  /**
   * Act I: Unified 1:1 Isotropic 32-Tooth Full-Mouth Odontogram (Maxillary ∩ above Mandibular ∪ on Left)
   * + Grounded Smooth 3D Rubber Duck in front of Monumental Shwedagon Pagoda (Zedi) Horizon on Right.
   */
  private drawDentitionArches(
    ctx: CanvasRenderingContext2D,
    g: ReturnType<SpatialStage['computeSceneGeometry']>,
    insideLens: boolean
  ): void {
    const { S, w1, horizonY, isMobile } = g;
    ctx.save();
    const clipBottom = Math.min(S.top + S.height, Math.ceil(horizonY));
    ctx.beginPath();
    ctx.rect(0, 0, this.width, Math.max(0, clipBottom));
    ctx.clip();
    ctx.globalAlpha = w1;

    // 0. Full-mouth perio chart (32 teeth × 6 sites) as a faint sheet behind the scene; the lens shows it crisp.
    drawPerioSheet(ctx, this.perioDepths, {
      left: S.left + 8,
      width: S.width - 16,
      upperTop: S.top + 4,
      lowerBottom: S.top + S.height - 4,
      insideLens,
    });

    // 1. Right-side Burmese golden mist & monumental Shwedagon Pagoda (Zedi) skyline behind the Duck
    drawYangonPagodaHorizon(ctx, S, w1, insideLens, isMobile);

    // 2. Unified 1:1 Isotropic Full-Mouth Odontogram (Maxillary FDI 18–28 ∩ stacked above Mandibular FDI 48–38 ∪)
    const { pxPerMm, archX, archMidY, maxOriginY, mandOriginY } =
      this.computeAct1OdontogramFrame(S, isMobile);

    // 3. Instrument set: mirror, straight explorer, UNC-15 probe (the six-site probing tool).
    if (isMobile) {
      const L = Math.min(S.width * 0.4, 320);
      const x = S.left + S.width * 0.56;
      const y = S.top + S.height * 0.8;
      drawDentalInstruments(ctx, {
        x, y, length: L, angle: 0, stepX: 0, stepY: 13, fan: 0.03,
        insideLens, isMobile,
        label: 'MIRROR · EXPLORER · PROBE', labelX: x, labelY: y + 13 * 2 + 15, labelAlign: 'left',
      });
    } else {
      const bandX0 = S.left + 12;
      const bandX1 = archX - 36 * pxPerMm;
      const band = Math.max(0, bandX1 - bandX0);
      if (band > 120) {
        const L = Math.min(S.height * 0.62, 380);
        const step = Math.min(56, band / 3.6);
        const x = bandX0 + (band - step * 2) * 0.42;
        const y = archMidY - L * 0.5 - 10;
        drawDentalInstruments(ctx, {
          x, y, length: L, angle: Math.PI / 2, stepX: step, stepY: 0, fan: 0.045,
          insideLens, isMobile,
          label: 'MIRROR · EXPLORER · PROBE', labelX: x + step, labelY: y + L + 22, labelAlign: 'center',
        });
      }
    }

    // Subtle clinical occlusal hinge datum rule between upper & lower jaws
    ctx.strokeStyle = insideLens ? 'rgba(0, 32, 91, 0.16)' : 'rgba(0, 32, 91, 0.08)';
    ctx.lineWidth = 0.75;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(archX - 33.5 * pxPerMm, archMidY);
    ctx.lineTo(archX + 33.5 * pxPerMm, archMidY);
    ctx.stroke();
    ctx.setLineDash([]);

    const loupeClip = insideLens
      ? { x: this.loupeX, y: this.loupeY, r: this.getLoupeRadius() }
      : undefined;

    renderDentalCast(
      ctx,
      this.dentalCasts.maxillary,
      archX,
      maxOriginY,
      pxPerMm,
      insideLens,
      isMobile,
      isMobile ? 'MAXILLARY · 18–28' : 'MAXILLARY ARCH · FDI 18–28',
      isMobile ? -31.2 : -30.2,
      loupeClip
    );

    renderDentalCast(
      ctx,
      this.dentalCasts.mandibular,
      archX,
      mandOriginY,
      pxPerMm,
      insideLens,
      isMobile,
      isMobile ? 'MANDIBULAR · 48–38' : 'MANDIBULAR ARCH · FDI 48–38',
      isMobile ? 31.4 : 30.4,
      loupeClip
    );

    ctx.restore();
  }

  /**
   * Act II: Wat Arun Phra Prang Twilight Horizon + Asynchronous, Uneven Patient EHR Visit Windows
   */
  private drawBangkokUnevenCohorts(
    ctx: CanvasRenderingContext2D,
    g: ReturnType<SpatialStage['computeSceneGeometry']>,
    insideLens: boolean
  ): void {
    const { S, w2, cam, horizonY, isMobile } = g;
    ctx.save();
    // Clip only at the horizon and the stage bottom, so the sky glow can fade out past the stage sides.
    const clipTop = Math.max(0, Math.floor(horizonY));
    ctx.beginPath();
    ctx.rect(0, clipTop, this.width, S.top + S.height - clipTop);
    ctx.clip();
    ctx.globalAlpha = w2;

    drawBangkokPrangHorizon(ctx, S, w2, insideLens, isMobile);

    const padX = isMobile ? 14 : 40;
    const xStart = S.left + padX;
    const xEnd = S.left + S.width - padX;
    const span = Math.max(120, xEnd - xStart);

    const axisY = isMobile
      ? S.top + S.height * 0.41
      : S.top + S.height * 0.42;
    const rowsTop = axisY + (isMobile ? 16 : 24);
    const rowsBottom = S.top + S.height * 0.93;
    ctx.strokeStyle = 'rgba(180, 206, 255, 0.18)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(xStart, axisY);
    ctx.lineTo(xEnd, axisY);
    ctx.stroke();

    // Subtle multi-year calendar hairlines (2010..2026) framing asynchronous patient encounter windows
    ctx.strokeStyle = insideLens ? 'rgba(180, 206, 255, 0.10)' : 'rgba(180, 206, 255, 0.05)';
    ctx.lineWidth = 0.7;
    for (let yi = 0; yi <= 4; yi++) {
      const gx = xStart + (yi / 4) * span;
      ctx.beginPath();
      ctx.moveTo(gx, axisY);
      ctx.lineTo(gx, rowsBottom + 8);
      ctx.stroke();
    }

    ctx.font = `500 ${isMobile ? '7.5px' : '9px'} "Atkinson Hyperlegible Mono", monospace`;
    ctx.fillStyle = 'rgba(195, 216, 255, 0.74)';
    ctx.textAlign = 'left';
    ctx.fillText('2010 · ROUTINE EHR', xStart, axisY - 5);
    if (!isMobile) {
      ctx.textAlign = 'center';
      ctx.fillStyle = insideLens ? 'rgba(255, 220, 0, 0.92)' : 'rgba(195, 216, 255, 0.7)';
      ctx.fillText(
        insideLens
          ? 'Uncertainty-aware multiple imputation · 95% CI'
          : 'Asynchronous hospital visits · unobserved between encounters',
        (xStart + xEnd) * 0.5,
        axisY - 5
      );
    }
    ctx.fillStyle = 'rgba(195, 216, 255, 0.52)';
    ctx.textAlign = 'right';
    ctx.fillText('2026 · 100K COHORT', xEnd, axisY - 5);
    ctx.textAlign = 'left';

    const waveScale = isMobile ? 0.68 : 1.0;
    const rowBaseY = (row: PatientCohortRow) => {
      const frac = clamp((row.yNorm - 0.455) / 0.465, 0, 1);
      return lerp(rowsTop, rowsBottom, frac);
    };
    const streamY = (row: PatientCohortRow, tNorm: number) =>
      rowBaseY(row) +
      (Math.sin(tNorm * Math.PI * 2.2 + row.phase + this.elapsed * 0.28) * row.amp1 +
        Math.cos(tNorm * Math.PI * 3.8 - row.phase) * row.amp2) *
        waveScale;

    const winHalfH = isMobile ? 4.8 : 7.5;

    for (let ri = 0; ri < this.cohortRows.length; ri++) {
      if (isMobile && ri % 3 === 1) continue;
      const row = this.cohortRows[ri];

      if (insideLens) {
        const highlight = ri % 2 === 0;
        // Sample the stream once per row (41 steps) and reuse it for the band, its two edges and the centre line.
        const pxs: number[] = [];
        const sys: number[] = [];
        const fanK: number[] = [];
        for (let step = 0; step <= 40; step++) {
          const t = step / 40;
          pxs.push(xStart + t * span);
          sys.push(streamY(row, t));
          if (highlight) {
            let best = 1;
            for (const v of row.allVisits) {
              const d = Math.abs(t - v);
              if (d < best) best = d;
            }
            fanK.push(Math.tanh(best * 5.2));
          }
        }
        if (highlight) {
          const maxFan = row.singleVisitOnly
            ? isMobile
              ? 13.5
              : 19.5
            : isMobile
              ? 9.5
              : 14.0;
          ctx.fillStyle = row.singleVisitOnly
            ? 'rgba(255, 220, 0, 0.17)'
            : 'rgba(255, 220, 0, 0.20)';
          ctx.beginPath();
          for (let step = 0; step <= 40; step++) {
            const py = sys[step] - fanK[step] * maxFan;
            if (step === 0) ctx.moveTo(pxs[step], py);
            else ctx.lineTo(pxs[step], py);
          }
          for (let step = 40; step >= 0; step--) {
            ctx.lineTo(pxs[step], sys[step] + fanK[step] * maxFan);
          }
          ctx.closePath();
          ctx.fill();

          for (const sign of [-1, 1]) {
            ctx.strokeStyle = 'rgba(255, 220, 0, 0.44)';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            for (let step = 0; step <= 40; step++) {
              const py = sys[step] + sign * (fanK[step] * (maxFan * 0.72));
              if (step === 0) ctx.moveTo(pxs[step], py);
              else ctx.lineTo(pxs[step], py);
            }
            ctx.stroke();
          }
        }

        ctx.strokeStyle = highlight ? '#FFDC00' : 'rgba(225, 238, 255, 0.72)';
        ctx.lineWidth = highlight ? 1.75 : 0.95;
        ctx.beginPath();
        for (let step = 0; step <= 40; step++) {
          if (step === 0) ctx.moveTo(pxs[step], sys[step]);
          else ctx.lineTo(pxs[step], sys[step]);
        }
        ctx.stroke();
      } else {
        const yMid = rowBaseY(row);
        ctx.strokeStyle = 'rgba(175, 205, 255, 0.045)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(xStart, yMid);
        ctx.lineTo(xEnd, yMid);
        ctx.stroke();
      }

      for (const ep of row.episodes) {
        const wx0 = xStart + ep.t0 * span;
        const wx1 = xStart + ep.t1 * span;
        const tMid = (ep.t0 + ep.t1) * 0.5;
        const wyMid = streamY(row, tMid);

        ctx.fillStyle = insideLens
          ? 'rgba(138, 216, 255, 0.13)'
          : 'rgba(148, 198, 255, 0.078)';
        ctx.fillRect(wx0, wyMid - winHalfH, Math.max(8, wx1 - wx0), winHalfH * 2);

        ctx.strokeStyle = 'rgba(175, 215, 255, 0.22)';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(wx0, wyMid - winHalfH);
        ctx.lineTo(wx1, wyMid - winHalfH);
        ctx.moveTo(wx0, wyMid + winHalfH);
        ctx.lineTo(wx1, wyMid + winHalfH);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(138, 216, 255, 0.62)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(wx0 + 2.5, wyMid - winHalfH);
        ctx.lineTo(wx0, wyMid - winHalfH);
        ctx.lineTo(wx0, wyMid + winHalfH);
        ctx.lineTo(wx0 + 2.5, wyMid + winHalfH);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 126, 144, 0.68)';
        ctx.beginPath();
        ctx.moveTo(wx1 - 2.5, wyMid - winHalfH);
        ctx.lineTo(wx1, wyMid - winHalfH);
        ctx.lineTo(wx1, wyMid + winHalfH);
        ctx.lineTo(wx1 - 2.5, wyMid + winHalfH);
        ctx.stroke();

        if (ep.visits.length > 1) {
          ctx.strokeStyle = insideLens ? '#FFFFFF' : 'rgba(238, 246, 255, 0.86)';
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          for (let step = 0; step <= 10; step++) {
            const t = lerp(ep.visits[0], ep.visits[ep.visits.length - 1], step / 10);
            const px = xStart + t * span;
            const py = streamY(row, t);
            if (step === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }

        for (const v of ep.visits) {
          const vx = xStart + v * span;
          const vy = streamY(row, v);
          ctx.fillStyle = row.singleVisitOnly ? '#FFDC00' : '#F4F8FF';
          ctx.beginPath();
          ctx.arc(vx, vy, row.singleVisitOnly ? 2.2 : 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.strokeStyle = insideLens ? 'rgba(138, 216, 255, 0.55)' : 'rgba(255, 220, 0, 0.28)';
    ctx.lineWidth = 1.05;
    for (let wi = 1; wi <= 3; wi++) {
      const spread = wi * 24 + ((this.elapsed * 20) % 24);
      ctx.globalAlpha = w2 * Math.max(0, 1 - spread / 105) * 0.55;
      ctx.beginPath();
      ctx.ellipse(
        cam.cx - spread * 0.42,
        cam.cy + 14,
        spread * 1.22,
        spread * 0.40,
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Act IV: Three-Latitude Great-Circle Synthesis Spine (Yangon -> Bangkok -> Trondheim),
   * True WGS84 Country Outlines (Myanmar, Thailand & Norway) revealed inside the Synthesis Loupe,
   * 16 Published Works Constellation, and Monumental Ikko Tanaka #BA0C2F Horizon Sun.
   */
  private drawSynthesisConstellation(
    ctx: CanvasRenderingContext2D,
    g: ReturnType<SpatialStage['computeSceneGeometry']>,
    insideLens: boolean
  ): void {
    const { S, w4, cam, horizonY, isMobile } = g;
    ctx.save();
    ctx.globalAlpha = w4;

    const sunR = isMobile ? Math.min(46, S.height * 0.13) : 108;
    const sunX = S.left + S.width * this.fx(isMobile ? 0.83 : 0.845);
    const sunY = horizonY - sunR * 0.38;

    const oceanStageH = Math.max(80, this.dockTop - horizonY);
    const degScaleSEA = isMobile
      ? Math.min(S.width * 0.022, oceanStageH * 0.042)
      : Math.min(S.width * 0.014, oceanStageH * 0.050);
    // Across the sky, x reads as time (2019 → 2027), so Trondheim sits right of Southeast Asia.
    const seaAnchorX = S.left + S.width * this.fx(isMobile ? 0.28 : 0.34);
    const seaAnchorY = horizonY + oceanStageH * 0.46;
    const projSEA = (lon: number, lat: number) => ({
      x: seaAnchorX + (lon - 98.4) * degScaleSEA * 0.961,
      y: seaAnchorY - (lat - 15.6) * degScaleSEA,
    });

    const skyStageH = Math.max(120, horizonY - S.top);
    const degScaleNOR = isMobile
      ? Math.min(S.width * 0.027, skyStageH * 0.033)
      : Math.min(S.width * 0.016, skyStageH * 0.036);
    // Upper sky anchor for Norway, clear of the duck and sun on the horizon.
    const norAnchorX = S.left + S.width * this.fx(isMobile ? 0.46 : 0.68);
    const norAnchorY = S.top + skyStageH * (isMobile ? 0.42 : 0.38);
    const projNOR = (lon: number, lat: number) => ({
      x: norAnchorX + (lon - 11.2) * degScaleNOR * 0.44,
      y: norAnchorY - (lat - 63.8) * degScaleNOR,
    });

    const pPyinmana = projSEA(PYINMANA_ORIGIN.lon, PYINMANA_ORIGIN.lat);
    const pYangon = projSEA(96.17, 16.84);
    const pBangkok = projSEA(100.50, 13.76);
    const pTrondheim = projNOR(10.39, 63.43);

    // Country label coordinates placed in open cartographic regions clear of beacons, nodes & spine!
    const lblMMR = projSEA(96.3, 24.4);
    const lblTHA = projSEA(103.6, 15.6);
    const lblNOR = projNOR(13.6, 65.6);

    if (insideLens) {
      const step = 18;
      const x0 = Math.floor((this.loupeX - 140) / step) * step;
      const x1 = this.loupeX + 140;
      const y0 = Math.floor((this.loupeY - 140) / step) * step;
      const y1 = this.loupeY + 140;
      ctx.lineWidth = 0.55;
      for (let gx = x0; gx <= x1; gx += step) {
        ctx.strokeStyle = 'rgba(0, 32, 91, 0.07)';
        ctx.beginPath();
        ctx.moveTo(gx, y0);
        ctx.lineTo(gx, Math.min(y1, horizonY));
        ctx.stroke();

        ctx.strokeStyle = 'rgba(138, 216, 255, 0.09)';
        ctx.beginPath();
        ctx.moveTo(gx, Math.max(y0, horizonY));
        ctx.lineTo(gx, y1);
        ctx.stroke();
      }
      for (let gy = y0; gy <= y1; gy += step) {
        ctx.strokeStyle = gy < horizonY ? 'rgba(0, 32, 91, 0.07)' : 'rgba(138, 216, 255, 0.09)';
        ctx.beginPath();
        ctx.moveTo(x0, gy);
        ctx.lineTo(x1, gy);
        ctx.stroke();
      }

      const drawCountryPoly = (
        poly: ReadonlyArray<readonly [number, number]>,
        proj: (lon: number, lat: number) => { x: number; y: number },
        onPaper: boolean
      ) => {
        ctx.beginPath();
        for (let i = 0; i < poly.length; i++) {
          const pt = proj(poly[i][0], poly[i][1]);
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.closePath();
        ctx.fillStyle = onPaper
          ? 'rgba(0, 32, 91, 0.075)'
          : 'rgba(94, 234, 212, 0.11)';
        ctx.fill();
        ctx.strokeStyle = onPaper
          ? 'rgba(0, 32, 91, 0.62)'
          : 'rgba(94, 234, 212, 0.78)';
        ctx.lineWidth = 1.25;
        ctx.lineJoin = 'round';
        ctx.stroke();
      };

      for (const aboveHorizon of [true, false]) {
        ctx.save();
        ctx.beginPath();
        if (aboveHorizon) {
          ctx.rect(S.left, S.top, S.width, Math.max(0, horizonY - S.top));
        } else {
          ctx.rect(
            S.left,
            Math.max(S.top, horizonY),
            S.width,
            Math.max(0, S.top + S.height - Math.max(S.top, horizonY))
          );
        }
        ctx.clip();

        drawCountryPoly(MMR_OUTLINE, projSEA, aboveHorizon);
        drawCountryPoly(THA_OUTLINE, projSEA, aboveHorizon);
        drawCountryPoly(NOR_MAINLAND, projNOR, aboveHorizon);
        drawCountryPoly(NOR_LOFOTEN, projNOR, aboveHorizon);

        ctx.font = `600 ${isMobile ? '7px' : '8.5px'} "Atkinson Hyperlegible Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = aboveHorizon
          ? 'rgba(0, 32, 91, 0.54)'
          : 'rgba(138, 228, 220, 0.72)';

        ctx.fillText('MYANMAR', lblMMR.x, lblMMR.y);
        ctx.fillText('THAILAND', lblTHA.x, lblTHA.y);
        ctx.fillText('NORWAY', lblNOR.x, lblNOR.y);

        ctx.restore();
      }
    }

    const parallels = [
      { label: '63.4°N', y: pTrondheim.y },
      { label: '45.0°N', y: lerp(pTrondheim.y, horizonY, 0.58) },
      { label: '19.7°N', y: pPyinmana.y },
      { label: '13.8°N', y: pBangkok.y },
    ];
    ctx.lineWidth = 0.75;
    ctx.setLineDash([3, 6]);
    for (const p of parallels) {
      if (p.y < S.top + 14 || p.y > this.dockTop - 12) continue;
      const onPaper = p.y < horizonY;
      const showMarginLabel = !isMobile || onPaper;
      const labelX = S.left + (isMobile ? 12 : 36);
      const lineX0 = showMarginLabel ? labelX + (isMobile ? 36 : 46) : S.left + 14;
      ctx.strokeStyle = onPaper
        ? insideLens
          ? 'rgba(0, 32, 91, 0.14)'
          : 'rgba(0, 32, 91, 0.08)'
        : insideLens
          ? 'rgba(255, 255, 255, 0.15)'
          : 'rgba(255, 255, 255, 0.09)';
      ctx.beginPath();
      ctx.moveTo(lineX0, p.y);
      ctx.lineTo(S.left + S.width - (isMobile ? 14 : 36), p.y);
      ctx.stroke();

      // Skip the margin label when a city label on the same parallel already reaches the margin
      // (Pyinmana's "19.74°N · Hometown" would otherwise collide with "19.7°N").
      const cityLabelReachesMargin = [pPyinmana, pYangon].some(
        (pt) => Math.abs(pt.y - p.y) < 14 && pt.x - (isMobile ? 110 : 150) < labelX + 48
      );
      if (showMarginLabel && !cityLabelReachesMargin) {
        ctx.font = `500 ${isMobile ? '7.5px' : '8.5px'} "Atkinson Hyperlegible Mono", monospace`;
        ctx.fillStyle = onPaper ? 'rgba(0, 32, 91, 0.72)' : 'rgba(220, 234, 255, 0.68)';
        ctx.textAlign = 'left';
        ctx.fillText(p.label, labelX, p.y + 3);
      }
    }
    ctx.setLineDash([]);

    ctx.save();
    ctx.beginPath();
    ctx.rect(S.left, S.top, S.width, Math.max(0, horizonY - S.top));
    ctx.clip();
    if (insideLens) {
      ctx.fillStyle = 'rgba(186, 12, 47, 0.14)';
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#BA0C2F';
      ctx.lineWidth = 1.35;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.moveTo(sunX - 7, sunY);
      ctx.lineTo(sunX + 7, sunY);
      ctx.moveTo(sunX, sunY - 7);
      ctx.lineTo(sunX, sunY + 7);
      ctx.moveTo(sunX, sunY);
      ctx.lineTo(sunX + sunR * 0.707, sunY - sunR * 0.707);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#BA0C2F';
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    for (let i = 0; i < 6; i++) {
      const ry = horizonY + 12 + i * (isMobile ? 9 : 16);
      if (ry > S.top + S.height - 8) break;
      const drift = !this.reducedMotion ? Math.sin(this.elapsed * 1.8 + i * 0.9) * 5 : 0;

      const sunBarW = Math.max(14, sunR * 1.18 - i * 15);
      ctx.fillStyle = '#BA0C2F';
      ctx.globalAlpha = w4 * (0.58 - i * 0.075);
      ctx.fillRect(sunX - sunBarW * 0.5 - drift * 0.6, ry, sunBarW, 2.2);

      const duckBarW = Math.max(16, (isMobile ? 56 : 100) - i * 12);
      ctx.fillStyle = '#FFDC00';
      ctx.globalAlpha = w4 * (0.72 - i * 0.09);
      ctx.fillRect(cam.cx - duckBarW * 0.5 + drift, ry + 4, duckBarW, 2.2);
    }
    ctx.globalAlpha = w4;

    const spineDir = Math.sign(pTrondheim.x - pBangkok.x) || 1;
    // The curve reaches Trondheim from the east, so its label goes west of the marker when there is room.
    const trdLabelRight = pTrondheim.x - S.left < 150;
    const pCtrl1 = {
      x: pBangkok.x + spineDir * S.width * 0.05,
      y: horizonY + S.height * 0.04,
    };
    const pCtrl2 = {
      x: lerp(pBangkok.x, pTrondheim.x, 0.36),
      y: S.top + S.height * 0.30,
    };

    // After Trondheim (owner, 2026-12-09): the line leaves Trondheim in the direction it arrived, bends to the right
    // and climbs a little, one step per point, so it grows only with works. It stops at the slot's right edge
    // (the steps get shorter; the publish check warns before that).
    const arriveLen = Math.max(1e-5, Math.hypot(pTrondheim.x - pCtrl2.x, pTrondheim.y - pCtrl2.y));
    const arrive = { x: (pTrondheim.x - pCtrl2.x) / arriveLen, y: (pTrondheim.y - pCtrl2.y) / arriveLen };
    const tailEndT = 1 + (this.tailPoints + 0.5) * TAIL_DT;
    const tailRoom = Math.max(24, S.left + S.width - (isMobile ? 14 : 28) - pTrondheim.x);
    const tailLen = Math.min(tailRoom, (this.tailPoints + 0.5) * (isMobile ? 24 : 44));
    const tailRise = Math.min(tailLen * 0.22, Math.max(0, pTrondheim.y - S.top - 14));
    const tailEnd = { x: pTrondheim.x + tailLen, y: pTrondheim.y - tailRise };
    const tailC1 = { x: pTrondheim.x + arrive.x * tailLen * 0.4, y: pTrondheim.y + arrive.y * tailLen * 0.4 };
    const tailC2 = { x: tailEnd.x - tailLen * 0.35, y: tailEnd.y };

    const evalSpine = (t: number): { x: number; y: number } => {
      if (t > 1) {
        const u = Math.min(1, (t - 1) / (tailEndT - 1));
        const o = 1 - u;
        return {
          x: o * o * o * pTrondheim.x + 3 * o * o * u * tailC1.x + 3 * o * u * u * tailC2.x + u * u * u * tailEnd.x,
          y: o * o * o * pTrondheim.y + 3 * o * o * u * tailC1.y + 3 * o * u * u * tailC2.y + u * u * u * tailEnd.y,
        };
      }
      if (t <= 0.34) {
        const uSeg = t / 0.34;
        const midX = lerp(pYangon.x, pBangkok.x, 0.45);
        const midY = Math.max(pYangon.y, pBangkok.y) + S.height * 0.032;
        const omt = 1 - uSeg;
        return {
          x: omt * omt * pYangon.x + 2 * omt * uSeg * midX + uSeg * uSeg * pBangkok.x,
          y: omt * omt * pYangon.y + 2 * omt * uSeg * midY + uSeg * uSeg * pBangkok.y,
        };
      }
      const uSeg = (t - 0.34) / 0.66;
      const omt = 1 - uSeg;
      return {
        x:
          omt * omt * omt * pBangkok.x +
          3 * omt * omt * uSeg * pCtrl1.x +
          3 * omt * uSeg * uSeg * pCtrl2.x +
          uSeg * uSeg * uSeg * pTrondheim.x,
        y:
          omt * omt * omt * pBangkok.y +
          3 * omt * omt * uSeg * pCtrl1.y +
          3 * omt * uSeg * uSeg * pCtrl2.y +
          uSeg * uSeg * uSeg * pTrondheim.y,
      };
    };
    const spinePts = Array.from({ length: 81 }, (_, step) => evalSpine((step / 80) * tailEndT));

    for (const aboveHorizon of [true, false]) {
      ctx.save();
      ctx.beginPath();
      if (aboveHorizon) {
        ctx.rect(S.left, S.top, S.width, Math.max(0, horizonY - S.top));
      } else {
        ctx.rect(
          S.left,
          Math.max(S.top, horizonY),
          S.width,
          Math.max(0, S.top + S.height - Math.max(S.top, horizonY))
        );
      }
      ctx.clip();

      ctx.strokeStyle = aboveHorizon
        ? insideLens
          ? '#00205B'
          : 'rgba(0, 32, 91, 0.65)'
        : insideLens
          ? '#FFDC00'
          : 'rgba(255, 220, 0, 0.76)';
      ctx.lineWidth = insideLens ? 2.0 : 1.45;
      ctx.beginPath();
      for (let step = 0; step <= 80; step++) {
        const pt = spinePts[step];
        if (step === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Hometown Origin Meridian Stem: Pyinmana (19.74°N) ---> Yangon (16.84°N)
    ctx.save();
    const stemOnYellow = (pPyinmana.y + pYangon.y) * 0.5 < horizonY;
    ctx.strokeStyle = stemOnYellow
      ? insideLens
        ? 'rgba(0, 32, 91, 0.72)'
        : 'rgba(0, 32, 91, 0.50)'
      : insideLens
        ? 'rgba(255, 220, 0, 0.88)'
        : 'rgba(255, 220, 0, 0.62)';
    ctx.lineWidth = insideLens ? 1.5 : 1.15;
    ctx.setLineDash([3, 3.5]);
    ctx.beginPath();
    ctx.moveTo(pPyinmana.x, pPyinmana.y);
    ctx.lineTo(pYangon.x, pYangon.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    const spreadPx = isMobile ? 32 : 68;
    interface WorkScreenNode {
      idx: number;
      wx: number;
      wy: number;
      onPaper: boolean;
      distCenter: number;
    }
    const workScreen: WorkScreenNode[] = [];

    const nodes = this.arcNodes;
    if (!insideLens) this.workHits = [];
    for (let i = 0; i < nodes.length; i++) {
      const wn = nodes[i];
      const major = wn.kind === 'journal' || wn.kind === 'phd';
      const base = evalSpine(wn.t);
      const pPrev = evalSpine(Math.max(0, wn.t - 0.015));
      const pNext = evalSpine(Math.min(tailEndT, wn.t + 0.015));
      const dx = pNext.x - pPrev.x;
      const dy = pNext.y - pPrev.y;
      const len = Math.max(1e-5, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;

      const wx = base.x + nx * wn.offset * spreadPx;
      const wy = base.y + ny * wn.offset * spreadPx;
      const onPaper = wy < horizonY;

      ctx.strokeStyle = onPaper
        ? insideLens
          ? 'rgba(0, 32, 91, 0.34)'
          : 'rgba(0, 32, 91, 0.16)'
        : insideLens
          ? 'rgba(255, 220, 0, 0.40)'
          : 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = insideLens ? 1.0 : 0.75;
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.lineTo(wx, wy);
      ctx.stroke();

      // Shape by type (owner, 2026-12-09): journal = large dot with a halo, talk = ring, other = small diamond,
      // the PhD = a square on the line. The key is in the lens caption.
      const ink = onPaper ? (major ? '#BA0C2F' : '#00205B') : major ? '#FFDC00' : '#EAF2FF';
      const k = insideLens ? 1.2 : 1;
      ctx.fillStyle = ink;
      ctx.strokeStyle = ink;
      if (wn.kind === 'journal') {
        ctx.beginPath();
        ctx.arc(wx, wy, 2.7 * k, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = onPaper ? 'rgba(186, 12, 47, 0.45)' : 'rgba(255, 220, 0, 0.48)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(wx, wy, 2.7 * k + 3.0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (wn.kind === 'talk') {
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(wx, wy, 2.6 * k, 0, Math.PI * 2);
        ctx.stroke();
      } else if (wn.kind === 'phd') {
        const h = 3.6 * k;
        ctx.fillRect(wx - h, wy - h, h * 2, h * 2);
      } else {
        const h = 2.8 * k;
        ctx.beginPath();
        ctx.moveTo(wx, wy - h);
        ctx.lineTo(wx + h, wy);
        ctx.lineTo(wx, wy + h);
        ctx.lineTo(wx - h, wy);
        ctx.closePath();
        ctx.fill();
      }
      if (!insideLens) this.workHits.push({ x: wx, y: wy, url: wn.url, label: `${wn.year} · ${wn.label}` });

      workScreen.push({
        idx: i,
        wx,
        wy,
        onPaper,
        distCenter: Math.hypot(wx - this.loupeX, wy - this.loupeY),
      });

    }

    // The arc is the timeline: years tick along the path (height = latitude, distance along = time).
    if (!insideLens) {
      const rLoupe = this.getLoupeRadius();
      ctx.save();
      ctx.font = `500 ${isMobile ? '8px' : '9.5px'} "Atkinson Hyperlegible Mono", monospace`;
      ctx.textBaseline = 'middle';
      // Trondheim's marker already says 2027 (the move); ticks mark two years on the Bangkok part.
      for (const year of ['2023', '2025']) {
        const node = nodes.find((w) => w.year === year && w.t < 1);
        if (!node) continue;
        const pt = evalSpine(node.t);
        if (pt.y > horizonY - 8) continue;
        if (Math.hypot(pt.x - this.loupeX, pt.y - this.loupeY) < rLoupe + 12) continue;
        const a = evalSpine(Math.max(0, node.t - 0.01));
        const b = evalSpine(Math.min(1, node.t + 0.01));
        const len = Math.max(1e-5, Math.hypot(b.x - a.x, b.y - a.y));
        // Normal on the convex (upper-left) side of the arc.
        const nx = (b.y - a.y) / len;
        const ny = -(b.x - a.x) / len;
        ctx.strokeStyle = 'rgba(0, 32, 91, 0.7)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(pt.x - nx * 4, pt.y - ny * 4);
        ctx.lineTo(pt.x + nx * 4, pt.y + ny * 4);
        ctx.stroke();
        // Put the label on whichever side of the curve is farther from the work dots.
        const gap = isMobile ? 10 : 11;
        const clearance = (sx: number, sy: number) =>
          Math.min(...workScreen.map((w) => Math.hypot(w.wx - sx, w.wy - sy)), 999);
        const side =
          clearance(pt.x + nx * (gap + 10), pt.y + ny * (gap + 4)) >=
          clearance(pt.x - nx * (gap + 10), pt.y - ny * (gap + 4))
            ? 1
            : -1;
        const lx = pt.x + side * nx * gap;
        const ly = pt.y + side * ny * gap;
        ctx.textAlign = side * nx < -0.2 ? 'right' : side * nx > 0.2 ? 'left' : 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(255, 220, 0, 0.95)';
        ctx.strokeText(year, lx, ly);
        ctx.fillStyle = 'rgba(0, 32, 91, 0.72)';
        ctx.fillText(year, lx, ly);
      }
      ctx.restore();
    }

    if (insideLens) {
      const loupeR = this.getLoupeRadius();
      interface Box2D {
        x0: number;
        y0: number;
        x1: number;
        y1: number;
      }
      // Reserve bounding boxes around City Beacons (including Pyinmana hometown!) AND Country Labels so zero text overlaps!
      const occupied: Box2D[] = [
        { x0: pPyinmana.x - 104, y0: pPyinmana.y - 20, x1: pPyinmana.x + 10, y1: pPyinmana.y + 10 },
        { x0: pYangon.x - 86, y0: pYangon.y - 10, x1: pYangon.x + 10, y1: pYangon.y + 20 },
        { x0: pBangkok.x - 10, y0: pBangkok.y - 6, x1: pBangkok.x + 114, y1: pBangkok.y + 24 },
        trdLabelRight
          ? { x0: pTrondheim.x - 10, y0: pTrondheim.y - 30, x1: pTrondheim.x + 110, y1: pTrondheim.y }
          : { x0: pTrondheim.x - 110, y0: pTrondheim.y - 30, x1: pTrondheim.x + 10, y1: pTrondheim.y },
        { x0: lblMMR.x - 26, y0: lblMMR.y - 9, x1: lblMMR.x + 26, y1: lblMMR.y + 3 },
        { x0: lblTHA.x - 28, y0: lblTHA.y - 9, x1: lblTHA.x + 28, y1: lblTHA.y + 3 },
        { x0: lblNOR.x - 24, y0: lblNOR.y - 9, x1: lblNOR.x + 24, y1: lblNOR.y + 3 },
      ];

      const overlaps = (b: Box2D): boolean =>
        occupied.some(
          (o) => b.x0 < o.x1 + 3 && b.x1 > o.x0 - 3 && b.y0 < o.y1 + 2 && b.y1 > o.y0 - 2
        );

      const candidates = workScreen
        .filter((n) => n.distCenter < loupeR - 12)
        .sort((a, b) => {
          const ma = nodes[a.idx].kind === 'journal' ? -18 : 0;
          const mb = nodes[b.idx].kind === 'journal' ? -18 : 0;
          return a.distCenter + ma - (b.distCenter + mb);
        });

      let placedCount = 0;
      const maxCallouts = isMobile ? 3 : 4;
      for (const n of candidates) {
        if (placedCount >= maxCallouts) break;
        const wn = nodes[n.idx];
        const major = wn.kind === 'journal' || wn.kind === 'phd';
        const label = wn.kind === 'phd' ? wn.label : `${wn.year} · ${wn.label}`;
        ctx.font = `${major ? '600' : '500'} ${isMobile ? '7.6px' : '8.8px'} "Atkinson Hyperlegible Mono", monospace`;
        const textW = ctx.measureText(label).width;
        const textH = 11;

        const tryOptions: Array<{ x0: number; y: number }> = [
          { x0: n.wx + 7, y: n.wy + 3 },
          { x0: n.wx - 7 - textW, y: n.wy + 3 },
          { x0: n.wx - textW * 0.5, y: n.wy - 7 },
          { x0: n.wx - textW * 0.5, y: n.wy + 13 },
        ];

        for (const opt of tryOptions) {
          const dy = opt.y - 3 - this.loupeY;
          if (Math.abs(dy) >= loupeR - 11) continue;
          const chordHalfW = Math.sqrt(Math.max(0, (loupeR - 9) * (loupeR - 9) - dy * dy));
          const leftBound = this.loupeX - chordHalfW;
          const rightBound = this.loupeX + chordHalfW;
          if (opt.x0 < leftBound || opt.x0 + textW > rightBound) continue;

          const box: Box2D = {
            x0: opt.x0,
            y0: opt.y - textH + 2,
            x1: opt.x0 + textW,
            y1: opt.y + 3,
          };
          if (overlaps(box)) continue;

          occupied.push(box);
          placedCount++;
          ctx.textAlign = 'left';
          ctx.lineWidth = 3.2;
          ctx.strokeStyle = n.onPaper ? 'rgba(255, 246, 179, 0.94)' : 'rgba(8, 28, 72, 0.92)';
          ctx.strokeText(label, opt.x0, opt.y);
          ctx.fillStyle = n.onPaper ? '#00205B' : major ? '#FFDC00' : '#F6F8FC';
          ctx.fillText(label, opt.x0, opt.y);
          break;
        }
      }
    }

    const beacons = [
      {
        pt: pPyinmana,
        title: 'Pyinmana',
        sub: isMobile ? '19.74°N · Home' : '19.74°N · Hometown',
        align: 'right' as CanvasTextAlign,
        dx: -9,
        dy: -8,
        origin: true,
      },
      {
        pt: pYangon,
        title: 'Yangon',
        sub: '16.84°N · BDS',
        align: 'right' as CanvasTextAlign,
        dx: -9,
        dy: 4,
        origin: false,
      },
      {
        pt: pBangkok,
        title: 'Bangkok',
        sub: isMobile ? '13.76°N' : '13.76°N · MSc, CEB',
        align: 'left' as CanvasTextAlign,
        dx: 9,
        dy: 8,
        origin: false,
      },
      {
        pt: pTrondheim,
        title: 'Trondheim',
        sub: isMobile ? '63.43°N' : '63.43°N · NTNU',
        align: (trdLabelRight ? 'left' : 'right') as CanvasTextAlign,
        dx: trdLabelRight ? 9 : -9,
        dy: -17,
        origin: false,
      },
    ];

    for (const b of beacons) {
      const onPaper = b.pt.y < horizonY;
      if (b.origin) {
        // Distinct Hometown Origin Beacon: hollow gold/navy ring + bright center pinpoint
        ctx.fillStyle = onPaper ? '#BA0C2F' : '#F6F8FC';
        ctx.beginPath();
        ctx.arc(b.pt.x, b.pt.y, 2.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = onPaper ? '#00205B' : '#FFDC00';
        ctx.lineWidth = 1.45;
        ctx.beginPath();
        ctx.arc(b.pt.x, b.pt.y, 5.8, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = onPaper ? '#00205B' : '#FFDC00';
        ctx.beginPath();
        ctx.arc(b.pt.x, b.pt.y, 3.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = onPaper ? 'rgba(0, 32, 91, 0.42)' : 'rgba(255, 220, 0, 0.50)';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.arc(b.pt.x, b.pt.y, 7.8, 0, Math.PI * 2);
        ctx.stroke();
      }

      const drawLabel = () => {
        ctx.save();
        ctx.globalAlpha = w4;
        const paperHalo = insideLens ? 'rgba(255, 246, 179, 0.92)' : 'rgba(255, 220, 0, 0.92)';
        ctx.textAlign = b.align;
        ctx.font = `700 ${isMobile ? '9.5px' : '11.5px'} "Atkinson Hyperlegible Next", sans-serif`;
        // Wide halo with round joins so map lines cannot show between letters.
          ctx.lineJoin = 'round';
          ctx.lineWidth = 5.5;
        ctx.strokeStyle = onPaper ? paperHalo : 'rgba(0, 32, 91, 0.90)';
        ctx.strokeText(b.title, b.pt.x + b.dx, b.pt.y + b.dy);
        ctx.fillStyle = onPaper ? '#00205B' : b.origin ? '#FFDC00' : '#F6F8FC';
        ctx.fillText(b.title, b.pt.x + b.dx, b.pt.y + b.dy);

        ctx.font = `500 ${isMobile ? '7.2px' : '8.8px'} "Atkinson Hyperlegible Mono", monospace`;
        ctx.strokeText(b.sub, b.pt.x + b.dx, b.pt.y + b.dy + 10.5);
        ctx.fillStyle = onPaper
          ? 'rgba(0, 32, 91, 0.78)'
          : b.origin
            ? 'rgba(246, 248, 252, 0.88)'
            : 'rgba(255, 220, 0, 0.92)';
        ctx.fillText(b.sub, b.pt.x + b.dx, b.pt.y + b.dy + 10.5);
        ctx.restore();
      };
      if (insideLens) this.lensLabels.push(drawLabel);
      else drawLabel();
    }

    ctx.restore();
  }

  private drawRipples(
    ctx: CanvasRenderingContext2D,
    g: ReturnType<SpatialStage['computeSceneGeometry']>
  ): void {
    if (this.ripples.length === 0) return;
    ctx.save();
    for (const r of this.ripples) {
      const age = this.elapsed - r.born;
      const p = clamp(age / 1.85, 0, 1);
      const radius = 14 + p * 165;
      const seaSurfaceRipple = g.w4 > 0.45 && r.y >= g.horizonY - 36;
      const ry = seaSurfaceRipple ? Math.max(r.y, g.horizonY + 8) : r.y;
      const onPaper = !seaSurfaceRipple && ry < g.horizonY;
      ctx.save();
      if (seaSurfaceRipple) {
        ctx.beginPath();
        ctx.rect(0, g.horizonY, g.W, Math.max(0, g.H - g.horizonY));
        ctx.clip();
      }
      ctx.strokeStyle = onPaper
        ? `rgba(186, 12, 47, ${((1 - p) * 0.55).toFixed(3)})`
        : `rgba(255, 220, 0, ${((1 - p) * 0.72).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(r.x, ry, radius, radius * (seaSurfaceRipple ? 0.34 : 0.48), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawLoupeReticle(
    ctx: CanvasRenderingContext2D,
    g: ReturnType<SpatialStage['computeSceneGeometry']>,
    r: number
  ): void {
    const onPaper = this.loupeY < g.horizonY;
    const stroke = onPaper ? 'rgba(0, 32, 91, 0.82)' : 'rgba(255, 220, 0, 0.88)';
    const subStroke = onPaper ? 'rgba(0, 32, 91, 0.28)' : 'rgba(255, 255, 255, 0.28)';
    const halo = onPaper ? 'rgba(0, 32, 91, 0.07)' : 'rgba(0, 0, 0, 0.30)';

    ctx.save();
    ctx.strokeStyle = halo;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(this.loupeX, this.loupeY, r + 2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.55;
    ctx.beginPath();
    ctx.arc(this.loupeX, this.loupeY, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = subStroke;
    ctx.lineWidth = 0.75;
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.arc(this.loupeX, this.loupeY, r - 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = stroke;
    for (let deg = 0; deg < 360; deg += 30) {
      const rad = (deg * Math.PI) / 180;
      const cardinal = deg % 90 === 0;
      const inR = cardinal ? r - 7 : r - 3.5;
      const outR = cardinal ? r + 3.5 : r;
      ctx.lineWidth = cardinal ? 1.25 : 0.85;
      ctx.beginPath();
      ctx.moveTo(this.loupeX + Math.cos(rad) * inR, this.loupeY + Math.sin(rad) * inR);
      ctx.lineTo(this.loupeX + Math.cos(rad) * outR, this.loupeY + Math.sin(rad) * outR);
      ctx.stroke();
    }

    const chap = CHAPTERS[clamp(Math.round(g.u), 0, CHAPTERS.length - 1)];
    const S = g.S;
    ctx.font = `600 ${g.isMobile ? '8px' : '9.5px'} "Atkinson Hyperlegible Mono", monospace`;
    ctx.textAlign = 'center';
    const capHalfW = ctx.measureText(chap.lensCaption).width * 0.5;
    const capX = clamp(this.loupeX, S.left + capHalfW + 10, S.left + S.width - capHalfW - 10);

    const duckCy = g.cam.cy - g.cam.scale * 0.14;
    const duckR = g.cam.scale * 1.12;
    const hitsDuckAt = (ly: number): boolean => {
      const nearestX = clamp(g.cam.cx, capX - capHalfW - 4, capX + capHalfW + 4);
      return Math.hypot(nearestX - g.cam.cx, ly - 3 - duckCy) < duckR;
    };

    const belowY = this.loupeY + r + (g.isMobile ? 12 : 15);
    const aboveY = this.loupeY - r - (g.isMobile ? 8 : 10);
    const scoreY = (ly: number, isAbove: boolean): number => {
      let penalty = 0;
      if (!isAbove && ly > this.dockTop - 6) penalty += 1000;
      if (isAbove && ly < S.top + 12) penalty += 1000;
      if (hitsDuckAt(ly)) penalty += 120;
      if (Math.abs(ly - 3 - g.horizonY) < 12) penalty += 35;
      return penalty + (isAbove ? 4 : 0);
    };

    let labelY = scoreY(belowY, false) <= scoreY(aboveY, true) ? belowY : aboveY;
    if (Math.abs(labelY - 3 - g.horizonY) < 12 && labelY + 12 < this.dockTop - 6) {
      labelY = g.horizonY + 15;
    }
    let finalCapX = capX;
    if (hitsDuckAt(labelY)) {
      const targetShiftX =
        g.cam.cx >= this.loupeX
          ? g.cam.cx - duckR - capHalfW - 6
          : g.cam.cx + duckR + capHalfW + 6;
      finalCapX = clamp(targetShiftX, S.left + capHalfW + 8, S.left + S.width - capHalfW - 8);
    }
    const labelOnPaper = labelY - 3 < g.horizonY;
    // Plate in the ground colour so the caption never sits on marks underneath.
    const fs = g.isMobile ? 8 : 9.5;
    ctx.fillStyle = labelOnPaper
      ? 'rgba(255, 220, 0, 0.9)'
      : `rgba(${g.seaRgb[0]}, ${g.seaRgb[1]}, ${g.seaRgb[2]}, 0.88)`;
    ctx.fillRect(finalCapX - capHalfW - 8, labelY - fs - 3, capHalfW * 2 + 16, fs + 9);
    ctx.fillStyle = labelOnPaper ? '#00205B' : 'rgba(255, 220, 0, 0.94)';
    ctx.fillText(chap.lensCaption, finalCapX, labelY);
    ctx.restore();
  }
}
