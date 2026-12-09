// Content for the four acts: copy, links, coordinates, lens captions, and the 16 work nodes on the Act IV arc.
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

export interface WorkConstellationNode {
  /** Geodesic progress t along Yangon (0.0) -> Bangkok (0.34) -> Trondheim (1.0) arc */
  t: number;
  /** Perpendicular offset from the great-circle spine (-1..1) */
  offset: number;
  year: string;
  tag: string;
  shortTag: string;
  major?: boolean;
}

export const PYINMANA_ORIGIN = {
  place: 'Pyinmana',
  lat: 19.742,
  lon: 96.213,
} as const;

export const WORK_NODES: WorkConstellationNode[] = [
  { t: 0.08, offset: -0.44, year: '2017', tag: 'Taung-Tha Oral Survey', shortTag: 'Oral Survey' },
  { t: 0.16, offset: 0.36, year: '2020', tag: 'SARS-CoV-2 Epidemiology', shortTag: 'SARS-CoV-2' },
  { t: 0.23, offset: -0.46, year: '2021', tag: 'Periodontitis Prediction', shortTag: 'Perio Model' },
  { t: 0.29, offset: 0.30, year: '2022', tag: 'ISCB Screening Models', shortTag: 'ISCB Models' },
  { t: 0.37, offset: -0.32, year: '2022', tag: 'Big Cohort Data NCDs', shortTag: 'Cohort NCDs' },
  { t: 0.43, offset: -0.56, year: '2023', tag: 'Periodontitis ML · JMIR', shortTag: 'Perio ML', major: true },
  { t: 0.48, offset: 0.48, year: '2023', tag: 'HTN Multi-State · Frontiers', shortTag: 'HTN States', major: true },
  { t: 0.53, offset: -0.28, year: '2023', tag: '100k Health AI Datathon', shortTag: '100k AI' },
  { t: 0.58, offset: 0.32, year: '2023', tag: 'CEB Data Warehouse', shortTag: 'CEB Cohort' },
  { t: 0.63, offset: -0.50, year: '2024', tag: 'Penn Hernia Validation', shortTag: 'Penn Hernia', major: true },
  { t: 0.69, offset: 0.42, year: '2024', tag: 'SGLT2i CKD Multi-State', shortTag: 'SGLT2i CKD', major: true },
  { t: 0.73, offset: -0.42, year: '2025', tag: 'Uncertainty-Aware MI', shortTag: 'Uncert. MI', major: true },
  { t: 0.77, offset: 0.30, year: '2025', tag: 'New-Onset AFib Cohort', shortTag: 'AFib Cohort' },
  { t: 0.81, offset: -0.46, year: '2026', tag: 'PM2.5 & Dementia NHSO', shortTag: 'PM2.5 NHSO' },
  { t: 0.85, offset: -0.36, year: '2026', tag: 'Resistant HTN · 2026', shortTag: 'Resist. HTN', major: true },
  { t: 0.89, offset: 0.44, year: '2027', tag: 'NorHead Causal ML · NTNU', shortTag: 'NorHead ML', major: true },
];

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
      { label: 'I was a dentist', href: 'https://htunteza.com/posts/I_was_a_dentist/' },
      { label: 'Master’s thesis', href: 'https://htunteza.com/posts/third_publication/' },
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
        href: 'https://htunteza.com/works/journal/2025_uncertainty_aware_approach_for_multiple_imputation/',
      },
      { label: 'Leaving CEB', href: 'https://htunteza.com/posts/261204-leaving-ceb/' },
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
      { label: '16 works & ongoing', href: 'https://htunteza.com/works/' },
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
    lensCaption: 'Synthesis lens · 16 works & blueprint',
    headline: 'Swims, not like a fish. Walks, not like a chicken.',
    body:
      'Dentistry, biostatistics, health data science — built for the boundary between clinical reality and statistical rigour.',
    links: [
      { label: 'htunteza.com', href: 'https://htunteza.com/' },
      { label: 'About', href: 'https://htunteza.com/about/' },
    ],
  },
];
