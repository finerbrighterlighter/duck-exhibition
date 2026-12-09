// Shared tool setup: find dev dependencies and the local now.json.
// A normal clone uses `npm install`. On the author's machine the tools also fall back to the
// node_modules of the sibling duck_station checkout, so no second install is needed there.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

export function requireDep(name) {
  try {
    return require(name);
  } catch {
    return require(path.resolve(ROOT, '..', 'duck_station', 'web', 'node_modules', name));
  }
}

/** Chrome/Chromium for puppeteer: CHROME_PATH, else a system Chromium, else puppeteer's own download. */
export const chromePath =
  process.env.CHROME_PATH ||
  ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'].find((p) => fs.existsSync(p));

/** Optional local copy of now.json for the "Last played" line (DUCK_NOW_JSON overrides). */
export const localNowJson =
  process.env.DUCK_NOW_JSON || path.resolve(ROOT, '..', 'duck_station', 'var', 'now.json');
