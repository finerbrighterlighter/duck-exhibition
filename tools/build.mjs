#!/usr/bin/env node
// Build: bundle and minify src/ with esbuild into dist/app.js (no source maps), copy public/ and the
// optional private-assets/, block local paths and private content from dist/, and print a size report
// (raw and gzip level 9; the first-load total is what a visitor downloads).

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { requireDep } from './deps.mjs';
import { execFileSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const esbuild = requireDep('esbuild');

function copyDir(src, dst) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dst, { recursive: true });
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, ent.name);
    const d = path.join(dst, ent.name);
    if (ent.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

async function main() {
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  copyDir(path.join(ROOT, 'public'), DIST);

  const privSounds = path.join(ROOT, 'private-assets', 'sounds');
  if (fs.existsSync(privSounds)) {
    copyDir(privSounds, path.join(DIST, 'sounds'));
  }

  await esbuild.build({
    entryPoints: [path.join(ROOT, 'src', 'main.ts')],
    bundle: true,
    minify: true,
    sourcemap: false,
    format: 'esm',
    target: ['safari18', 'es2022'],
    outfile: path.join(DIST, 'app.js'),
    legalComments: 'none',
  });

  // Safety & privacy checks
  const appJs = fs.readFileSync(path.join(DIST, 'app.js'), 'utf8');
  const indexHtml = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
  const combined = `${appJs}\n${indexHtml}`;
  if (combined.includes('/home/')) {
    throw new Error('Privacy check failed: /home/ path leaked into dist/');
  }
  if (/125\s*positions|application\s*journey|phd\s*application/i.test(combined)) {
    throw new Error('Content check failed: PhD application period reference detected in dist/');
  }

  const rows = [];
  function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else {
        const rel = path.relative(DIST, full);
        const buf = fs.readFileSync(full);
        const gz = zlib.gzipSync(buf, { level: 9 });
        rows.push({ rel, raw: buf.length, gz: gz.length });
      }
    }
  }
  walk(DIST);
  rows.sort((a, b) => b.gz - a.gz);

  let firstLoadRaw = 0;
  let firstLoadGz = 0;
  const firstLoadSet = new Set([
    'index.html',
    'styles.css',
    'app.js',
    'fonts/AtkinsonHyperlegibleNext.woff2',
    'fonts/AtkinsonHyperlegibleMono.woff2',
    'fonts/Arrows.woff2',
    'favicon-32x32.png',
    'house-style/lockup/lockup-single-mono-navy.svg',
    'house-style/lockup/lockup-single-white.svg',
    'house-style/logo/duck-mono-navy.svg',
    'house-style/logo/duck-white.svg',
  ]);

  console.log('\nDuck Exhibition Build Size Audit:');
  console.log('------------------------------------------------------------');
  console.log('File'.padEnd(42) + 'Raw KB'.padStart(9) + 'Gzip KB'.padStart(9));
  console.log('------------------------------------------------------------');
  for (const r of rows) {
    console.log(
      r.rel.padEnd(42) +
        (r.raw / 1024).toFixed(2).padStart(9) +
        (r.gz / 1024).toFixed(2).padStart(9)
    );
    if (firstLoadSet.has(r.rel)) {
      firstLoadRaw += r.raw;
      firstLoadGz += r.gz;
    }
  }
  console.log('------------------------------------------------------------');
  console.log(
    'FIRST-LOAD WIRE TOTAL (HTML+CSS+JS+Font)'.padEnd(42) +
      (firstLoadRaw / 1024).toFixed(2).padStart(9) +
      (firstLoadGz / 1024).toFixed(2).padStart(9)
  );
  console.log('------------------------------------------------------------\n');

  // Change stamp (stamp/1, tools/STAMP.md): duck_station's ops/sync_board.py copies dist/ to /exhibition/
  // and keeps a lock of this file, so its nightly resync sees a new build.
  execFileSync('python3', [path.join(ROOT, 'tools', 'stamp.py'), 'make', DIST, '--source', 'duck-exhibition'], { stdio: 'inherit' });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
