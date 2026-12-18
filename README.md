<p align="center">
  <img src="media/between-navy.svg" width="160" alt="The between-navy duck from the duck mascot kit: half yellow, half navy">
</p>

<h1 align="center">duck-exhibition</h1>

<p align="center"><em>Between Observations</em>: a one-page poster in four acts, Yangon → Bangkok → Trondheim.</p>

<p align="center">
  <img src="https://img.shields.io/badge/typescript-6.0-3178C6?logo=typescript&logoColor=white" alt="TypeScript 6.0">
  <img src="https://img.shields.io/badge/canvas2d-no%20libraries-00205b" alt="Canvas2D, no libraries">
  <a href="LICENSE"><img src="https://img.shields.io/badge/code-MIT-00205b" alt="Code licence: MIT"></a>
  <a href="LICENSE-ART"><img src="https://img.shields.io/badge/art-CC%20BY%204.0-00205b" alt="Duck artwork licence: CC BY 4.0"></a>
  <a href="LICENSE-ART"><img src="https://img.shields.io/badge/marks-all%20rights%20reserved-ba0c2f" alt="Marks: all rights reserved"></a>
  <a href="LICENSE-ART"><img src="https://img.shields.io/badge/fonts-OFL%201.1-00205b" alt="Fonts licence: SIL OFL 1.1"></a>
  <img src="https://img.shields.io/badge/first%20load-113%20KB%20gzip-FFB13B" alt="First load: 113 KB gzip">
</p>

![The four acts on desktop, tablet and phone](media/acts.jpg)

The page tells one researcher's path from dentistry to health data science. Each act is a full-screen Canvas2D scene with a rubber duck and a lens. Drag the lens to see a second layer of the scene. Scroll, swipe, use the latitude ruler, or press keys 1–4 to change acts.

The live page is [htunteza.com/exhibition/](https://htunteza.com/exhibition/). The site shows this page when a visitor opens the site's home page for the first time.

## The four acts

| Act | Place | Period | Scene | Inside the lens |
|---|---|---|---|---|
| I | Yangon | 2012–2019 | Dental arches at 1:1 scale, instruments, a full-mouth perio chart (32 teeth × 6 sites) | Crisp crowns and probing depths |
| II | Bangkok | 2019–2027 | Uneven hospital visit windows for many patients | Imputation bands between visits |
| III | Trondheim | from 2027 | Fjord relief and aurora | Treated vs untreated outcome curves, Y(1) vs Y(0) |
| IV | Between | now | The works as dots on an arc from Yangon to Bangkok to Trondheim, latitude on the vertical axis | Map of Myanmar and Thailand (and Norway), with work labels |

## Quick start

1. Install the dev tools: `npm install`.
2. Build the page into `dist/`: `npm run build`.
3. Serve it: `npm run serve`.
4. Open http://127.0.0.1:4328/.

To test on a phone on the same network, serve on all interfaces: `HOST=0.0.0.0 npm run serve`.

## Works on the arc

`public/index.html` holds the works as JSON in `<script type="application/json" id="exhibition-data">`:

```json
{"works":[{"slug":"…","url":"/works/journal/…/","date":"2025-04-17","type":"journal","label":"Imputation"}]}
```

The repository keeps a sample. On htunteza.com, the site build replaces it at each publish, so a new paper reaches the arc without a rebuild of this page.

| Rule | Detail |
|---|---|
| Part of the arc | Before 2019: Yangon → Bangkok. 2019 to 2026: Bangkok → Trondheim. From 2027: a line that leaves Trondheim to the right, one step per work. When no work is from 2027 or later, the page draws no line |
| Order | Date order, evenly spaced in each part, alternating above and below the arc |
| Dot | Journal paper: dot with a halo. Conference or talk: ring. Other types: diamond. The legend is under the lens |
| Label | `label`, 18 characters at most (the site's "Exhibition label"), shown in the lens |
| Link | A click on a dot opens `url`. A hidden list (`#works-list`) gives screen readers and keyboards the same links |

The page replaces "{works}" in the copy (`src/chapters.ts`) with the number of works.

## Commands

| Command | What it does |
|---|---|
| `npm run build` | Bundles `src/` with esbuild, copies `public/`, and prints a size report (gzip level 9) |
| `npm run serve` | Serves `dist/` on port 4328 (`PORT`, `HOST` change this) |
| `npm run verify` | Headless checks in Chromium on desktop, laptop, tablet and phone sizes |
| `npm run mockups` | Screenshots of every act at every size, plus a contact sheet (needs a running server) |
| `npm run typecheck` | Strict TypeScript check of `src/` |

`verify` and `mockups` use a system Chromium if they find one. Set `CHROME_PATH` to choose another browser.

## Files

```
src/
  main.ts          controller: scroll, touch, keys, caption copy, iOS Safari bar tint, work dot links
  stage.ts         Canvas2D scenes for the four acts and the lens
  sculpture.ts     the 3D rubber duck (mesh, shading, blueprint view)
  dentition.ts     dental arches with six probing sites per tooth
  perio_chart.ts   the full-mouth perio chart behind Act I
  instruments.ts   mouth mirror, explorer and periodontal probe
  geography.ts     skylines and country outlines
  chapters.ts      the copy and links (edit content here)
  works.ts         reads the works from the page and places them on the arc
  audio.ts         act chime and quack (sound on by default)
public/            index.html, styles.css (base), layouts.css (placement), fonts, favicons and bar marks (same as htunteza.com)
tools/             build.mjs, verify.mjs, mockups.mjs, deps.mjs, stamp.py (change stamp, STAMP.md)
server.mjs         static server with gzip
media/             README screenshot
```

## How it works

- The canvas covers the whole window. Each scene draws inside the `#stage-slot` rectangle, which `layouts.css` places. A layout change is a CSS change.
- The page has one layout: a latitude ruler on the left (each city sits at its true latitude), the scene in the middle, and the caption below. On phones the ruler lies flat at the bottom: a thin line with one tick for each act. A marker moves along the line when you scroll, and the line fills up to the marker. The fill shows how far the next act is.
- The page sizes the caption band to the text of the longest act, so the text starts at the same position in every act.
- Background motion (bob, snow, aurora) runs at 30 fps and rests after 12 seconds without input. Motion that the visitor starts runs at the full frame rate.
- The solid header and dock colours, and `theme-color`, tint the iOS Safari top and bottom bars to match each act.
- Sound is on by default. Browsers start audio only after the first tap, click or key press. After that, each act change plays a short chime, and a tap on the duck plays a quack. The Mute button (or key M) turns the sound off. On an iPhone in silent mode, the page plays no sound.
- Links to site pages are root-relative (`/works/…`). When the page runs outside htunteza.com (a clone, a local server), `main.ts` gives them the `https://htunteza.com` origin, so no link is dead.

## On htunteza.com

The site repository copies `dist/` to `/exhibition/` and keeps a change stamp (`tools/stamp.py` writes `dist/stamp.json`; spec in `tools/STAMP.md`). Some files load from the site root, where the site has the same bytes: the favicons, `house-style/`, `sounds/` and the Atkinson fonts. Visitors who go on to the site then have them in the cache.

The page writes `localStorage["htb-exhibition-seen"]` on load. The site's home page sends a visitor to this page when that date is missing or 30 days old. "Enter site" in the top bar leads to the home page at any time.

## Optional local files

| File | Purpose | If it is missing |
|---|---|---|
| `private-assets/sounds/duck_quack.mp3` | The quack on a duck tap (not in this repository) | The duck is silent |

## Type and size

Text uses the house-style typefaces: Atkinson Hyperlegible Next, and Atkinson Hyperlegible Mono for data labels. The files are the same as on htunteza.com (variable weights 200–800). A 0.5 KB font adds the → and ↗ arrows, which Atkinson does not have.

The type follows the house-style rule "Calm type" (guide chapter 5): weights 400 and 700 only, no negative letter spacing, body text 16 px or more on phones and 18 px or more on larger screens, and small text 14 px or more. The labels that the canvas draws in the scenes are chart labels and keep their small sizes. The two controls in the top bar ("Enter site" and "Mute") are raised (guide chapter 6): 4 px corners and a hard shadow below and to the left in the text colour of the bar. Mute is raised while the sound is on. When you press Mute, the button sits in its shadow.

The first load is about 113 KB gzip: fonts 74 KB (the same files as htunteza.com, so the site loads them from the cache), script 28 KB, and HTML, CSS, bar marks and favicon 11 KB. Code draws the scenes, so the page has no images apart from the bar marks and the favicon.

## Licences

The code is MIT, see [LICENSE](LICENSE). The house-style marks (lockup and logo duck) are all rights reserved. The duck artwork and the screenshots are CC BY 4.0. The fonts are SIL Open Font License 1.1. See [LICENSE-ART](LICENSE-ART) for details.
