// The works on the Act IV arc. On htunteza.com the site build writes them into
// <script type="application/json" id="exhibition-data"> (duck_station: the exhibition integration), so the arc
// follows the site's works without a board rebuild. public/index.html carries a sample of the same shape.
//
// Placement (owner, 2026-12-09): each work sits on the part of the arc of the city where it was made, in date order,
// evenly spaced in that part:
//   Yangon -> Bangkok      before 2019
//   Bangkok -> Trondheim   2019 to 2026
//   after Trondheim        from 2027: a line that leaves Trondheim to the right and climbs a little. It grows by one
//                          step per work (not with time), so it is only as long as its works.
// The first point after Trondheim is the PhD at NTNU (links to About).

export interface SiteWork {
  slug: string;
  url: string;
  date: string; // YYYY-MM-DD
  type: string; // journal, conference, preprint, report, dissertation, ...
  label: string; // the admin "Exhibition label" (18 characters at most)
}

/** Dot shape: journal = large filled dot, talk = ring, other = small diamond, phd = the NTNU point. */
export type WorkKind = 'journal' | 'talk' | 'other' | 'phd';

export interface ArcNode {
  /** Position along the arc: 0 Yangon, 0.34 Bangkok, 1 Trondheim, above 1 the line after Trondheim. */
  t: number;
  /** Side and distance from the arc (-1..1). */
  offset: number;
  year: string;
  label: string;
  kind: WorkKind;
  url: string;
}

export const T_BANGKOK = 0.34;
/** Arc units per point on the line after Trondheim. */
export const TAIL_DT = 0.06;
const TO_BANGKOK = '2019-01-01';
const TO_TRONDHEIM = '2027-01-01';
/** Each part of the arc keeps its ends free for the city markers. */
const PARTS = { yangon: [0.1, 0.27], bangkok: [0.4, 0.94] } as const;

export const PHD_NODE: Omit<ArcNode, 't' | 'offset'> = { year: '2027', label: 'PhD · NTNU', kind: 'phd', url: '/about/' };

export function kindOf(type: string): WorkKind {
  if (type === 'journal') return 'journal';
  if (/^(conference|talk|poster|presentation)$/.test(type)) return 'talk';
  return 'other';
}

/** The works the page carries; an empty list when the data is missing or broken. */
export function readWorks(doc: Document = document): SiteWork[] {
  try {
    const raw = doc.getElementById('exhibition-data')?.textContent ?? '';
    const data = JSON.parse(raw) as { works?: SiteWork[] };
    return (data.works ?? []).filter((w) => w && typeof w.date === 'string' && typeof w.url === 'string');
  } catch {
    return [];
  }
}

/** Alternate sides, two distances, so neighbours never share a line. */
const side = (i: number): number => (i % 2 === 0 ? -1 : 1) * (Math.floor(i / 2) % 2 === 0 ? 0.44 : 0.3);

export function layoutWorks(works: SiteWork[]): { nodes: ArcNode[]; tailPoints: number } {
  const sorted = [...works].sort((a, b) => a.date.localeCompare(b.date));
  const node = (w: SiteWork): Omit<ArcNode, 't' | 'offset'> => ({
    year: w.date.slice(0, 4),
    label: w.label,
    kind: kindOf(w.type),
    url: w.url,
  });
  const spread = (list: SiteWork[], [a, b]: readonly [number, number]): ArcNode[] =>
    list.map((w, k) => ({ ...node(w), t: a + ((b - a) * (k + 0.5)) / list.length, offset: side(k) }));

  const yangon = spread(sorted.filter((w) => w.date < TO_BANGKOK), PARTS.yangon);
  const bangkok = spread(
    sorted.filter((w) => w.date >= TO_BANGKOK && w.date < TO_TRONDHEIM),
    PARTS.bangkok
  );
  const after = [PHD_NODE, ...sorted.filter((w) => w.date >= TO_TRONDHEIM).map(node)].map((n, k) => ({
    ...n,
    t: 1 + (k + 1) * TAIL_DT,
    offset: k === 0 ? 0 : side(k),
  }));
  return { nodes: [...yangon, ...bangkok, ...after], tailPoints: after.length };
}
