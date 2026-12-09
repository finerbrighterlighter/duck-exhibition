<p align="center">
  <img src="media/between-navy.svg" width="160" alt="The between-navy duck from the duck mascot kit: half yellow, half navy">
</p>

<h1 align="center">duck-board</h1>

<p align="center"><em>Between Observations</em>: a one-page poster in four acts, Yangon → Bangkok → Trondheim.</p>

<p align="center">
  <img src="https://img.shields.io/badge/typescript-6.0-3178C6?logo=typescript&logoColor=white" alt="TypeScript 6.0">
  <img src="https://img.shields.io/badge/canvas2d-no%20libraries-00205b" alt="Canvas2D, no libraries">
  <a href="LICENSE"><img src="https://img.shields.io/badge/code-MIT-00205b" alt="Code licence: MIT"></a>
  <a href="LICENSE-ART"><img src="https://img.shields.io/badge/art-CC%20BY%204.0-00205b" alt="Duck artwork licence: CC BY 4.0"></a>
  <a href="LICENSE-ART"><img src="https://img.shields.io/badge/marks-all%20rights%20reserved-ba0c2f" alt="Marks: all rights reserved"></a>
  <a href="LICENSE-ART"><img src="https://img.shields.io/badge/fonts-OFL%201.1-00205b" alt="Fonts licence: SIL OFL 1.1"></a>
  <img src="https://img.shields.io/badge/first%20load-78%20KB%20gzip-FFB13B" alt="First load: 78 KB gzip">
</p>

![The four acts on desktop, tablet and phone](media/acts.jpg)

The page tells one researcher's path from dentistry to health data science. Each act is a full-screen Canvas2D scene with a rubber duck and a lens. Drag the lens to see a second layer of the scene. Scroll, swipe, use the latitude ruler, or press keys 1–4 to change acts.

## The four acts

| Act | Place | Period | Scene | Inside the lens |
|---|---|---|---|---|
| I | Yangon | 2012–2019 | Dental arches at 1:1 scale, instruments, a full-mouth perio chart (32 teeth × 6 sites) | Crisp crowns and probing depths |
| II | Bangkok | 2019–2027 | Uneven hospital visit windows for many patients | Imputation bands between visits |
| III | Trondheim | from 2027 | Fjord relief and aurora | Treated vs untreated outcome curves, Y(1) vs Y(0) |
| IV | Between | now | An arc of 16 works in time order, latitude on the vertical axis | Map of Myanmar and Thailand (and Norway) |

## Quick start

1. Install the dev tools: `npm install`.
2. Build the page into `dist/`: `npm run build`.
3. Serve it: `npm run serve`.
4. Open http://127.0.0.1:4328/.

To test on a phone on the same network, serve on all interfaces: `HOST=0.0.0.0 npm run serve`.

## Commands

| Command | What it does |
|---|---|
| `npm run build` | Bundles `src/` with esbuild, copies `public/`, and prints a size report (gzip level 9) |
| `npm run serve` | Serves `dist/` and `/now.json` on port 4328 (`PORT`, `HOST` change this) |
| `npm run verify` | Headless checks in Chromium on desktop, laptop, tablet and phone sizes |
| `npm run mockups` | Screenshots of every act at every size, plus a contact sheet (needs a running server) |
| `npm run typecheck` | Strict TypeScript check of `src/` |

`verify` and `mockups` use a system Chromium if they find one. Set `CHROME_PATH` to choose another browser.

## Files

```
src/
  main.ts          controller: scroll, touch, keys, caption copy, iOS Safari bar tint, "Last played" line
  stage.ts         Canvas2D scenes for the four acts and the lens
  sculpture.ts     the 3D rubber duck (mesh, shading, blueprint view)
  dentition.ts     dental arches with six probing sites per tooth
  perio_chart.ts   the full-mouth perio chart behind Act I
  instruments.ts   mouth mirror, explorer and periodontal probe
  geography.ts     skylines and country outlines
  chapters.ts      the copy, links and work nodes (edit content here)
  audio.ts         optional chime and quack
public/            index.html, styles.css (base), layouts.css (placement), fonts, favicons and bar marks (same as htunteza.com)
tools/             build.mjs, verify.mjs, mockups.mjs, deps.mjs
server.mjs         static server with gzip and a same-origin /now.json
media/             README screenshot
```

## How it works

- The canvas covers the whole window. Each scene draws inside the `#stage-slot` rectangle, which `layouts.css` places. A layout change is a CSS change.
- The page has one layout: a latitude ruler on the left (stops at their true latitude), the scene in the middle, and the caption below. On phones the ruler folds into a capsule at the bottom right.
- The caption band is sized to the longest act's text, so the text starts at the same place in every act.
- Background motion (bob, snow, aurora) runs at 30 fps and rests after 12 seconds without input. Motion that the visitor starts runs at full rate.
- The solid header and dock colours, and `theme-color`, tint the iOS Safari top and bottom bars to match each act.

## Optional local files

| File | Purpose | If it is missing |
|---|---|---|
| `private-assets/sounds/duck_quack.mp3` | The quack on a duck tap (not in this repository) | The duck is silent |
| `DUCK_NOW_JSON` (environment variable) | Path to a local `now.json` for the "Last played" line | The server tries now.htunteza.com, then shows `Last played: -----` |

## Type and size

Text uses the house-style typefaces: Atkinson Hyperlegible Next, and Atkinson Hyperlegible Mono for data labels. Both are subset to Latin with weights 400–800. A 0.5 KB font adds the → and ↗ arrows, which Atkinson does not have.

The first load is about 78 KB gzip: fonts 40 KB, script 27 KB, and HTML, CSS, bar marks and favicon 11 KB. The scenes are drawn by code, so the page has no images apart from the bar marks and the favicon.

## Licences

The code is MIT, see [LICENSE](LICENSE). The house-style marks (lockup and logo duck) are all rights reserved. The duck artwork and the screenshots are CC BY 4.0. The fonts are SIL Open Font License 1.1. See [LICENSE-ART](LICENSE-ART) for details.
