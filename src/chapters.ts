// Content for the four acts: copy, links, coordinates and lens captions. "{works}" becomes the number of works
// (works.ts reads them from the page; the Act IV arc places them).
// Act I Yangon 2012–2019, Act II Bangkok 2019–2027, Act III Trondheim from 2027, Act IV Between.

export interface ChapterLink {
  label: string;
  href: string;
  external?: boolean;
}

export interface ChapterSpec {
  index: string;
  place: string;
  period: string;
  lat: number;
  lon: number;
  lensCaption: string;
  headline: string;
  body: string;
  links: ChapterLink[];
}

export const PYINMANA_ORIGIN = {
  place: 'Pyinmana',
  lat: 19.742,
  lon: 96.213,
} as const;

export const CHAPTERS: ChapterSpec[] = [
  {
    index: '01',
    place: 'Yangon',
    period: '2012–2019 · BDS',
    lat: 16.8409,
    lon: 96.1735,
    lensCaption: 'Sampling aperture · 32 teeth × 6 sites',
    headline: 'Six sites on every tooth.',
    body:
      'From Pyinmana to dental school in Yangon. Measuring six periodontal sites per tooth on rural field trips showed what clinical effort alone couldn’t solve: incomplete reality.',
    links: [
      { label: 'I was a dentist', href: '/posts/I_was_a_dentist/' },
      { label: 'Master’s thesis', href: '/posts/third_publication/' },
    ],
  },
  {
    index: '02',
    place: 'Bangkok',
    period: '2019–2027 · MSc, CEB',
    lat: 13.7563,
    lon: 100.5018,
    lensCaption: 'Imputation lens · uneven EHR follow-up',
    headline: 'What one hospital cannot see.',
    body:
      'MSc at Mahidol, then five years as a GRA with Ramathibodi’s Data Janitors — turning routine records into 100,000-patient cohorts and imputing gaps between visits.',
    links: [
      {
        label: 'CEB Warehouse',
        href: 'https://www.rama.mahidol.ac.th/ceb/CEBdatawarehouse/Overview',
        external: true,
      },
      {
        label: 'Uncertainty-aware MI',
        href: '/works/journal/2025_uncertainty_aware_approach_for_multiple_imputation/',
      },
      { label: 'Leaving CEB', href: '/posts/261204-leaving-ceb/' },
    ],
  },
  {
    index: '03',
    place: 'Trondheim',
    period: 'From 2027 · PhD, NTNU',
    lat: 63.4305,
    lon: 10.3951,
    lensCaption: 'Counterfactual lens · Y(1) vs Y(0)',
    headline: 'Fifty degrees north, thirty-three degrees colder.',
    body:
      'PhD Fellow at NTNU (NorHead & aiD). Causal machine learning on Norwegian national registries to estimate how migraine treatments shape sick leave and everyday life.',
    links: [
      { label: '{works} works & ongoing', href: '/works/' },
      {
        label: 'OpenAlex (57)',
        href: 'https://openalex.org/authors/A5065083669',
        external: true,
      },
    ],
  },
  {
    index: '04',
    place: '16.8°N – 63.4°N',
    period: 'Three latitudes',
    lat: 63.4305,
    lon: 10.3951,
    lensCaption: 'Synthesis lens · {works} works · ● paper ○ talk ◆ other',
    headline: 'Swims, not like a fish. Walks, not like a chicken.',
    body:
      'Dentistry, biostatistics, health data science — built for the boundary between clinical reality and statistical rigour.',
    links: [
      { label: 'htunteza.com', href: '/' },
      { label: 'About', href: '/about/' },
    ],
  },
];
