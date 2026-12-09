#!/usr/bin/env node
// Capture the page as mockups: every viewport x act, plus one contact sheet.
// Usage: node server.mjs & ; node tools/mockups.mjs [baseUrl]
// Output: /tmp/duck_exhibition_mockups (override with MOCKUP_DIR).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromePath, requireDep } from './deps.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = process.env.MOCKUP_DIR || '/tmp/duck_exhibition_mockups';
const BASE = process.argv[2] || 'http://127.0.0.1:4328/';
const puppeteer = requireDep('puppeteer');

const VIEWPORTS = [
  { key: 'desktop', width: 1440, height: 900, isMobile: false, hasTouch: false },
  { key: 'tablet', width: 820, height: 1180, isMobile: true, hasTouch: true },
  { key: 'phone', width: 390, height: 844, isMobile: true, hasTouch: true },
];
const ACTS = [0, 1, 2, 3];

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

fs.mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: chromePath,
  args: ['--no-sandbox'],
});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

{
  const layout = 'page';
  for (const vp of VIEWPORTS) {
    await page.setViewport({ ...vp, deviceScaleFactor: 2 });
    const url = BASE;
    await page.goto(url, { waitUntil: 'networkidle0' });
    await wait(250);
    for (const act of ACTS) {
      await page.evaluate((a) => window.__monograph.setChapter(a, true), act);
      await wait(350);
      await page.screenshot({ path: path.join(OUT, `${layout}-${vp.key}-act${act + 1}.png`) });
    }
  }
}

// One contact sheet: desktop row, then tablet + phone rows.
{
  const layout = 'page';
  const img = (vp, a) => `file://${path.join(OUT, `${layout}-${vp}-act${a + 1}.png`)}`;
  const row = (vp, w) =>
    `<div class="row">${ACTS.map((a) => `<img src="${img(vp, a)}" style="width:${w}px">`).join('')}</div>`;
  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#e9e9ef;font:600 22px system-ui;color:#00205B">
    <div style="margin:0 0 16px">Duck Exhibition — desktop 1440×900</div>
    <style>.row{display:flex;gap:16px;margin-bottom:24px;align-items:flex-start}img{display:block;box-shadow:0 0 0 1px #0002}</style>
    ${row('desktop', 560)}
    <div style="margin:0 0 16px">tablet 820×1180 and phone 390×844</div>
    <div class="row">${ACTS.map((a) => `<img src="${img('tablet', a)}" style="width:250px">`).join('')}</div>
    <div class="row">${ACTS.map((a) => `<img src="${img('phone', a)}" style="width:180px">`).join('')}</div>
  </body></html>`;
  const sheetHtml = path.join(OUT, `sheet-${layout}.html`);
  fs.writeFileSync(sheetHtml, html);
  await page.setViewport({ width: 2340, height: 1000, deviceScaleFactor: 1 });
  await page.goto(`file://${sheetHtml}`, { waitUntil: 'networkidle0' });
  await page.screenshot({ path: path.join(OUT, `sheet-${layout}.png`), fullPage: true });
}

await browser.close();
if (errors.length) {
  console.error('Page errors:', errors);
  process.exit(1);
}
console.log(`Mockups in ${OUT}`);
