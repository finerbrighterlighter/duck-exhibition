#!/usr/bin/env node
// Headless checks (puppeteer) on desktop, laptop, tablet and phone sizes:
// - iOS Safari top and bottom bar tint: solid #top-bar / #bottom-dock / html / body colours and theme-color
//   match each act; no overflow:hidden on html or body.
// - No page errors; contrast >= 8:1 for the bar mark, Sound button, headline and active act stop, measured
//   against the ground behind each; headline does not move between acts; caption sits between the scene and
//   the dock; the default lens stays inside the scene; phone touch targets >= 44 px.
// - Saves screenshots to /tmp/duck_exhibition_shots (SHOTS_DIR overrides).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromePath, localNowJson, requireDep } from './deps.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const SHOTS = process.env.SHOTS_DIR || '/tmp/duck_exhibition_shots';
const LOCAL_NOW = localNowJson;

const puppeteer = requireDep('puppeteer');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.txt': 'text/plain; charset=utf-8',
};

function buildNowPayload() {
  if (fs.existsSync(LOCAL_NOW)) {
    const raw = JSON.parse(fs.readFileSync(LOCAL_NOW, 'utf8'));
    return JSON.stringify({
      updated_at: raw?.updated_at ?? null,
      listening: { data: raw?.listening?.data ?? null },
    });
  }
  return '{"listening":{"data":{"track":"I’m sorry","artist":"CNBLUE"}}}';
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function assertZoneContrastAndSafariTint(page, label, expectedTopHex, expectedBottomHex, errors) {
  const res = await page.evaluate(
    (topHex, botHex) => {
      function hexToRgb(h) {
        const n = parseInt(h.slice(1), 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      }
      function rgbStrToHex(str) {
        const m = str.match(/rgba?\(([^)]+)\)/);
        if (!m) return '';
        const parts = m[1].split(',').map((s) => parseFloat(s.trim()));
        if (parts.length >= 4 && parts[3] < 0.99) return `TRANSPARENT(${str})`;
        return (
          '#' +
          parts
            .slice(0, 3)
            .map((v) => Math.round(v).toString(16).padStart(2, '0'))
            .join('')
            .toUpperCase()
        );
      }
      function parseCssRgb(str, bg) {
        const m = str.match(/rgba?\(([^)]+)\)/);
        if (!m) return [0, 0, 0];
        const parts = m[1].split(',').map((s) => parseFloat(s.trim()));
        const a = parts.length >= 4 ? parts[3] : 1;
        return [
          parts[0] * a + bg[0] * (1 - a),
          parts[1] * a + bg[1] * (1 - a),
          parts[2] * a + bg[2] * (1 - a),
        ];
      }
      function lum(rgb) {
        const ch = rgb.map((v) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
      }
      function ratio(fgCss, bgHex) {
        const bg = hexToRgb(bgHex);
        const fg = parseCssRgb(fgCss, bg);
        const l1 = lum(fg);
        const l2 = lum(bg);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      }

      const soundFg = getComputedStyle(document.getElementById('btn-sound')).color;
      const hl = getComputedStyle(document.querySelector('.chapter-headline')).color;
      const rs = getComputedStyle(document.querySelector('.rail-stop.is-active')).color;
      // The bar shows exactly one mark: a paper one (one-colour navy) or a dark one (white).
      const shown = [...document.querySelectorAll('.mark-img')].filter((el) => getComputedStyle(el).display !== 'none');
      const navyWmVis = shown.length === 1 && shown[0].classList.contains('mark-paper');
      const whiteWmVis = shown.length === 1 && shown[0].classList.contains('mark-dark');
      const wmHex = navyWmVis && !whiteWmVis ? '#00205B' : whiteWmVis && !navyWmVis ? '#FFFFFF' : '#FF00FF';

      // The caption and the ruler can sit on either side of the horizon, so measure
      // each against the ground actually behind it (paper above the horizon, sea below).
      const horizonY = window.__monograph.getState().horizonY ?? 9999;
      const midY = (sel) => {
        const r = document.querySelector(sel).getBoundingClientRect();
        return r.top + r.height / 2;
      };
      const groundAt = (y) => (y < horizonY ? '#FFDC00' : botHex);
      const hlBg = groundAt(midY('.chapter-headline'));
      const rsBg = groundAt(midY('.rail-stop.is-active'));

      const htmlStyle = getComputedStyle(document.documentElement);
      const bodyStyle = getComputedStyle(document.body);
      const topBarStyle = getComputedStyle(document.getElementById('top-bar'));
      const dockStyle = getComputedStyle(document.getElementById('bottom-dock'));

      return {
        wordmarkRatio: Math.round(ratio(`rgb(${hexToRgb(wmHex).join(',')})`, topHex) * 100) / 100,
        navRatio: Math.round(ratio(soundFg, topHex) * 100) / 100,
        headlineRatio: Math.round(ratio(hl, hlBg) * 100) / 100,
        railRatio: Math.round(ratio(rs, rsBg) * 100) / 100,
        htmlOverflow: htmlStyle.overflow,
        bodyOverflow: bodyStyle.overflow,
        htmlBg: rgbStrToHex(htmlStyle.backgroundColor),
        bodyBg: rgbStrToHex(bodyStyle.backgroundColor),
        topBarBg: rgbStrToHex(topBarStyle.backgroundColor),
        dockBg: rgbStrToHex(dockStyle.backgroundColor),
        metaTheme: document.querySelector('meta[name="theme-color"]')?.getAttribute('content'),
      };
    },
    expectedTopHex,
    expectedBottomHex
  );

  console.log(`Contrast & iOS 26 tint audit [${label}]:`, res);
  if (res.wordmarkRatio < 8 || res.navRatio < 8 || res.headlineRatio < 8 || res.railRatio < 8) {
    errors.push(`WCAG contrast < 8.0:1 at ${label}: ${JSON.stringify(res)}`);
  }
  if (res.htmlOverflow === 'hidden' || res.bodyOverflow === 'hidden') {
    errors.push(`overflow:hidden on html/body breaks iOS 26 Safari chrome tinting at ${label}: ${JSON.stringify(res)}`);
  }
  if (res.topBarBg !== expectedTopHex || res.htmlBg !== expectedTopHex || res.bodyBg !== expectedTopHex || res.metaTheme !== expectedTopHex) {
    errors.push(`Top Safari bar tint mismatch at ${label}: expected ${expectedTopHex}, got ${JSON.stringify(res)}`);
  }
  if (res.dockBg !== expectedBottomHex) {
    errors.push(`Bottom Safari bar tint mismatch at ${label}: expected ${expectedBottomHex}, got ${JSON.stringify(res)}`);
  }
}

async function assertStructuralStability(page, label, errors) {
  const headlineYs = [];
  for (let i = 0; i < 4; i++) {
    await page.evaluate((idx) => window.__monograph.setChapter(idx, true), i);
    const metrics = await page.evaluate(() => {
      const card = document.getElementById('editorial-card').getBoundingClientRect();
      const slot = document.getElementById('stage-slot').getBoundingClientRect();
      const dock = document.getElementById('bottom-dock').getBoundingClientRect();
      const hl = document.querySelector('.chapter-headline').getBoundingClientRect();
      const coords = document.getElementById('live-coords').textContent || '';
      const st = window.__monograph.getState();

      return {
        vw: window.innerWidth,
        vh: window.innerHeight,
        headlineTop: Math.round(hl.top * 10) / 10,
        cardRight: Math.round(card.right * 10) / 10,
        cardTop: Math.round(card.top * 10) / 10,
        cardBottom: Math.round(card.bottom * 10) / 10,
        slot: { left: slot.left, top: slot.top, right: slot.right, bottom: slot.bottom },
        dockTop: Math.round(dock.top * 10) / 10,
        horizonY: Math.round((st.horizonY ?? 9999) * 10) / 10,
        loupe: st.loupe,
        wordmarkHref: document.querySelector('.mark')?.getAttribute('href'),
        topBarLinkCount: document.querySelectorAll('#top-bar a').length,
        siteLink: (() => {
          const el = document.querySelector('#top-bar .site-link');
          if (!el) return null;
          const r = el.getBoundingClientRect();
          const m = document.querySelector('#top-bar .mark').getBoundingClientRect();
          const b = document.getElementById('btn-sound').getBoundingClientRect();
          return { href: el.getAttribute('href'), visible: r.width > 0 && r.height >= 24, clear: r.left >= m.right + 8 && r.right <= b.left - 4 };
        })(),
        seen: Number(localStorage.getItem('htb-exhibition-seen') || 0),
        coords,
      };
    });
    headlineYs.push(metrics.headlineTop);
    if (/BKK|TRD|°C|Δ\d/i.test(metrics.coords)) {
      errors.push(`Live temperature telemetry still present at ${label}: "${metrics.coords}"`);
    }
    // The bar holds two links: the mark and "Enter site" (/ on htunteza.com; verify serves the page locally, so
    // main.ts gives them the https://htunteza.com origin), the way out of the
    // exhibition from the first second. The page writes the "seen" date the gate on the home page reads.
    if (metrics.wordmarkHref !== 'https://htunteza.com/' || metrics.topBarLinkCount !== 2) {
      errors.push(`Expected the bar mark and "Enter site" as the only links in #top-bar at ${label}: ${JSON.stringify(metrics)}`);
    }
    if (!metrics.siteLink || metrics.siteLink.href !== 'https://htunteza.com/' || !metrics.siteLink.visible || !metrics.siteLink.clear) {
      errors.push(`"Enter site" missing, hidden or overlapping at ${label}: ${JSON.stringify(metrics.siteLink)}`);
    }
    if (!(metrics.seen > Date.now() - 10 * 60 * 1000)) {
      errors.push(`localStorage htb-exhibition-seen not written at ${label}: ${metrics.seen}`);
    }
    // The caption sits between the scene and the dock.
    if (metrics.cardTop < metrics.slot.bottom - 1 || metrics.cardBottom > metrics.dockTop + 1) {
      errors.push(`Caption left its band at ${label} Act ${i + 1}: ${JSON.stringify(metrics)}`);
    }
    // The default loupe stays inside the scene area.
    const { x, y, r } = metrics.loupe;
    const S = metrics.slot;
    if (x - r < S.left - 2 || x + r > S.right + 2 || y - r < S.top - 2 || y + r > S.bottom + 2) {
      errors.push(`Loupe left the scene area at ${label} Act ${i + 1}: ${JSON.stringify(metrics)}`);
    }
  }
  const maxDrift = Math.max(...headlineYs) - Math.min(...headlineYs);
  console.log(`Headline Y stability [${label}]:`, headlineYs, `drift=${maxDrift.toFixed(2)}px`);
  if (maxDrift > 0.5) {
    errors.push(`Headline vertical drift > 0.5px across tabs at ${label}: ${JSON.stringify(headlineYs)}`);
  }
}

async function main() {
  fs.rmSync(SHOTS, { recursive: true, force: true });
  fs.mkdirSync(SHOTS, { recursive: true });
  const nowPayload = buildNowPayload();

  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: 'new',
    env: { ...process.env, XDG_CONFIG_HOME: '/tmp', XDG_CACHE_HOME: '/tmp' },
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-crash-reporter',
      '--hide-scrollbars',
    ],
  });

  const errors = [];
  const page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });

  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = new URL(req.url());
    if (u.origin !== 'http://duck-exhibition.local') return req.abort();
    if (u.pathname === '/now.json') {
      return req.respond({
        status: 200,
        contentType: 'application/json; charset=utf-8',
        body: nowPayload,
      });
    }
    const rel = u.pathname === '/' ? 'index.html' : u.pathname.replace(/^\/+/, '');
    const fp = path.join(DIST, rel);
    if (fp.startsWith(DIST) && fs.existsSync(fp) && fs.statSync(fp).isFile()) {
      const ext = path.extname(fp).toLowerCase();
      return req.respond({
        status: 200,
        contentType: MIME[ext] || 'application/octet-stream',
        body: fs.readFileSync(fp),
      });
    }
    return req.respond({ status: 404, contentType: 'text/plain', body: 'Not found' });
  });

  // 00. 13" 2017 MacBook Pro browser viewport check (1280x710)
  await page.setViewport({ width: 1280, height: 710, deviceScaleFactor: 2 });
  await page.goto('http://duck-exhibition.local/', { waitUntil: 'networkidle0' });
  await wait(150);
  await assertStructuralStability(page, '13-inch MBP 1280x710', errors);

  // 01. Desktop 1440x900 @ DPR 2 — Act I: Yangon
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
  await wait(120);
  await assertStructuralStability(page, 'Desktop 1440x900', errors);

  await page.evaluate(() => {
    window.__monograph.setChapter(0, true);
  });
  await assertZoneContrastAndSafariTint(page, 'Act I Yangon', '#FFDC00', '#FFDC00', errors);
  await page.screenshot({ path: path.join(SHOTS, 'board-01-yangon.png') });

  // 02. Mid-transition Ikko Tanaka rising water horizon cut (u = 0.44)
  await page.evaluate(() => {
    window.__monograph.setProgress(0.44);
    const S = window.__monograph.getState().stageRect;
    window.__monograph.moveLens(S.left + S.width * 0.76, S.top + S.height * 0.48);
  });
  await page.screenshot({ path: path.join(SHOTS, 'board-02-yangon-to-bangkok.png') });

  // 03. Act II: Bangkok
  await page.evaluate(() => {
    window.__monograph.setChapter(1, true);
    const S = window.__monograph.getState().stageRect;
    window.__monograph.moveLens(S.left + S.width * 0.46, S.top + S.height * 0.67);
  });
  await assertZoneContrastAndSafariTint(page, 'Act II Bangkok', '#00205B', '#00205B', errors);
  await page.screenshot({ path: path.join(SHOTS, 'board-03-bangkok.png') });

  // 04. Act III: Trondheim (Y(1) vs Y(0) counterfactual causal wedge)
  await page.evaluate(() => {
    window.__monograph.setChapter(2, true);
    const S = window.__monograph.getState().stageRect;
    window.__monograph.moveLens(S.left + S.width * 0.47, S.top + S.height * 0.58);
  });
  await assertZoneContrastAndSafariTint(page, 'Act III Trondheim', '#0B0E14', '#0B0E14', errors);
  await page.screenshot({ path: path.join(SHOTS, 'board-04-trondheim.png') });

  // 05. Act III lens shifted onto the soaring Rubber Duck (NURBS CAD contour ribs & lofting splines!)
  await page.evaluate(() => {
    const S = window.__monograph.getState().stageRect;
    window.__monograph.moveLens(S.left + S.width * 0.74, S.top + S.height * 0.35);
  });
  await page.screenshot({ path: path.join(SHOTS, 'board-05-trondheim-duck-lens.png') });

  // 06. Act IV: Between — Loupe over Myanmar & Thailand Country Outlines!
  await page.evaluate(() => {
    window.__monograph.setChapter(3, true);
    const S = window.__monograph.getState().stageRect;
    window.__monograph.moveLens(S.left + S.width * 0.335, S.top + S.height * 0.79);
    window.__monograph.quack();
  });
  await wait(60);
  await assertZoneContrastAndSafariTint(page, 'Act IV Between', '#FFDC00', '#00205B', errors);
  await page.screenshot({ path: path.join(SHOTS, 'board-06-between.png') });
  // Every work on the arc is a dot on screen (click target) and a link in #works-list.
  const arcCheck = await page.evaluate(() => ({
    hits: window.__monograph.hits().filter((h) => h.x >= 0 && h.x <= innerWidth && h.y >= 0 && h.y <= innerHeight).length,
    links: document.querySelectorAll('#works-list a').length,
    data: JSON.parse(document.getElementById('exhibition-data').textContent).works.length,
  }));
  if (arcCheck.hits !== arcCheck.links || arcCheck.links !== arcCheck.data) {
    errors.push(`Act IV: dots ${arcCheck.hits}, links ${arcCheck.links}, works ${arcCheck.data} : ${JSON.stringify(arcCheck)}`);
  }

  // 06b. Act IV: Between — Loupe over Norway Fjord Country Outline!
  await page.evaluate(() => {
    const S = window.__monograph.getState().stageRect;
    window.__monograph.moveLens(S.left + S.width * 0.56, S.top + S.height * 0.25);
  });
  await page.screenshot({ path: path.join(SHOTS, 'board-10-between-norway.png') });

  // 07. Mobile Portrait 390x844 @ DPR 2 — Structural stability + Acts I, III, and IV
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await wait(140);
  await assertStructuralStability(page, 'Mobile 390x844', errors);

  // Mobile Act I
  await page.evaluate(() => {
    window.__monograph.setChapter(0, true);
    const S = window.__monograph.getState().stageRect;
    window.__monograph.moveLens(S.left + S.width * 0.40, S.top + S.height * 0.50);
  });
  await assertZoneContrastAndSafariTint(page, 'Mobile Act I Yangon', '#FFDC00', '#FFDC00', errors);
  await page.screenshot({ path: path.join(SHOTS, 'board-08-mobile-yangon.png') });

  // Mobile Act IV
  await page.evaluate(() => {
    window.__monograph.setChapter(3, true);
    const S = window.__monograph.getState().stageRect;
    window.__monograph.moveLens(S.left + S.width * 0.30, S.top + S.height * 0.78);
  });
  await assertZoneContrastAndSafariTint(page, 'Mobile Act IV Between', '#FFDC00', '#00205B', errors);
  await page.screenshot({ path: path.join(SHOTS, 'board-09-mobile-between.png') });

  // Mobile Act III (Trondheim Polar Fjord — saved as canonical board-07-mobile-trondheim.png)
  await page.evaluate(() => {
    window.__monograph.setChapter(2, true);
    const S = window.__monograph.getState().stageRect;
    window.__monograph.moveLens(S.left + S.width * 0.40, S.top + S.height * 0.56);
  });
  await assertZoneContrastAndSafariTint(page, 'Mobile Act III Trondheim', '#0B0E14', '#0B0E14', errors);
  await page.screenshot({ path: path.join(SHOTS, 'board-07-mobile-trondheim.png') });

  const mobileAudit = await page.evaluate(() => {
    const stopRect = document.querySelector('.rail-stop')?.getBoundingClientRect();
    return {
      docScrollW: document.documentElement.scrollWidth,
      vw: window.innerWidth,
      railStopH: stopRect?.height ?? 0,
    };
  });
  console.log('Mobile 390x844 audit:', mobileAudit);
  if (mobileAudit.docScrollW > 390 || mobileAudit.vw !== 390) {
    errors.push(`Mobile horizontal overflow: ${JSON.stringify(mobileAudit)}`);
  }
  if (mobileAudit.railStopH < 44) {
    errors.push(`Mobile chapter touch target < 44px: ${JSON.stringify(mobileAudit)}`);
  }

  // 08. Real iPhone Safari Inner Viewport (393x660 — accounting for iOS status bar + bottom Liquid Glass URL bar!)
  await page.setViewport({ width: 393, height: 660, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await wait(140);
  await assertStructuralStability(page, 'iPhone Safari 393x660', errors);

  // Test dragging loupe aggressively toward y = 55px to prove it NEVER collides with the top caption on iPhone Safari!
  await page.evaluate(() => {
    window.__monograph.setChapter(0, true);
    window.__monograph.moveLens(100, 55);
  });
  const clampCheck = await page.evaluate(() => window.__monograph.getState());
  if (clampCheck.loupe.y - clampCheck.loupe.r < clampCheck.stageRect.top + 4) {
    errors.push(`Loupe bled into top caption on iPhone Safari: ${JSON.stringify(clampCheck)}`);
  }

  await page.evaluate(() => {
    const S = window.__monograph.getState().stageRect;
    window.__monograph.moveLens(S.left + S.width * 0.40, S.top + S.height * 0.50);
  });
  await page.screenshot({ path: path.join(SHOTS, 'board-11-iphone-safari-yangon.png') });

  await page.evaluate(() => {
    window.__monograph.setChapter(3, true);
    const S = window.__monograph.getState().stageRect;
    window.__monograph.moveLens(S.left + S.width * 0.46, S.top + S.height * 0.25);
  });
  await page.screenshot({ path: path.join(SHOTS, 'board-12-iphone-safari-norway.png') });

  await browser.close();
  if (errors.length > 0) {
    console.error('VERIFICATION ERRORS:', errors);
    process.exit(1);
  }
  console.log(`All checks passed. Shots in ${SHOTS}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
