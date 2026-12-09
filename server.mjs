#!/usr/bin/env node
// Small static server for dist/ with no dependencies.
// - Gzips compressible files once at level 9 (the level tools/build.mjs reports) and caches them by mtime.
// - Serves a same-origin /now.json with only the "Last played" data, from now.htunteza.com, else a local
//   copy (DUCK_NOW_JSON), else empty data; every answer is cached 60 s.
// Env: PORT (4328), HOST (127.0.0.1; use 0.0.0.0 to serve the local network).

import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(__dirname, 'dist');
// Optional local copy of now.json (DUCK_NOW_JSON overrides; the default is the author's sibling checkout).
const LOCAL_NOW_PATH = process.env.DUCK_NOW_JSON || path.resolve(__dirname, '..', 'duck_station', 'var', 'now.json');

const PORT = Number(process.env.PORT || 4328);
const HOST = process.env.HOST || '127.0.0.1';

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

const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.json', '.svg', '.txt']);

let cachedNowJson = null;
let cachedNowAt = 0;

// The page reads only listening.data; send nothing else.
function trimNowPayload(rawObj) {
  return JSON.stringify({
    updated_at: rawObj?.updated_at ?? null,
    listening: { data: rawObj?.listening?.data ?? null },
  });
}

/** Sent when neither now.htunteza.com nor the local file answers: the page then shows "Last played: -----". */
const EMPTY_NOW = '{"updated_at":null,"listening":{"data":null}}';

function fetchRemoteNow() {
  return new Promise((resolve, reject) => {
    const req = https.get(
      'https://now.htunteza.com/now.json',
      { timeout: 2500, headers: { 'User-Agent': 'duck-exhibition/1.0' } },
      (res) => {
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`status ${res.statusCode}`));
        }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
            resolve(trimNowPayload(parsed));
          } catch (e) {
            reject(e);
          }
        });
      }
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('timeout'));
    });
  });
}

let nowInFlight = null;

async function loadNowJson() {
  try {
    return await fetchRemoteNow();
  } catch {
    try {
      return trimNowPayload(JSON.parse(fs.readFileSync(LOCAL_NOW_PATH, 'utf8')));
    } catch {
      return EMPTY_NOW;
    }
  }
}

// Cache every answer for 60 s, failures included, and share one fetch between concurrent requests,
// so an unreachable now.htunteza.com costs at most one timeout per minute instead of one per request.
async function getNowJsonString() {
  if (cachedNowJson && Date.now() - cachedNowAt < 60_000) return cachedNowJson;
  if (!nowInFlight) {
    nowInFlight = loadNowJson().then((body) => {
      cachedNowJson = body;
      cachedNowAt = Date.now();
      nowInFlight = null;
      return body;
    });
  }
  return nowInFlight;
}

function statOrNull(p) {
  try {
    return fs.statSync(p);
  } catch {
    return null;
  }
}

// Gzip each file once at level 9 (the level tools/build.mjs reports), keyed by path + mtime,
// so visitors download exactly the bytes the build report shows.
const assetCache = new Map();
function readAsset(filePath, stat, compressible) {
  const hit = assetCache.get(filePath);
  if (hit && hit.mtimeMs === stat.mtimeMs && hit.size === stat.size) return hit;
  const raw = fs.readFileSync(filePath);
  const gz = compressible && raw.length > 256 ? zlib.gzipSync(raw, { level: 9 }) : null;
  const entry = { mtimeMs: stat.mtimeMs, size: stat.size, raw, gz };
  assetCache.set(filePath, entry);
  return entry;
}

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    let reqPath = decodeURIComponent(urlObj.pathname);

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    if (reqPath === '/now.json') {
      const body = Buffer.from(await getNowJsonString(), 'utf8');
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=60');
      res.writeHead(200);
      res.end(body);
      return;
    }

    if (reqPath === '/' || reqPath === '') reqPath = '/index.html';
    const safeRel = path.normalize(reqPath).replace(/^[/\\]+/, '');
    let filePath = path.join(DIST, safeRel);
    let stat = statOrNull(filePath);
    if (stat?.isDirectory()) {
      filePath = path.join(filePath, 'index.html');
      stat = statOrNull(filePath);
    }

    if (!filePath.startsWith(DIST) || !stat?.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found — No train at this platform.');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME[ext] || 'application/octet-stream';
    const acceptEnc = String(req.headers['accept-encoding'] || '');

    res.setHeader('Content-Type', mime);
    res.setHeader(
      'Cache-Control',
      ext === '.woff2' || ext === '.png' || ext === '.ico'
        ? 'public, max-age=604800'
        : 'public, max-age=60'
    );

    const { raw, gz } = readAsset(filePath, stat, COMPRESSIBLE.has(ext));
    if (gz && acceptEnc.includes('gzip')) {
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.writeHead(200);
      res.end(gz);
    } else {
      res.writeHead(200);
      res.end(raw);
    }
  } catch {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('500 Internal Server Error');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Duck Exhibition serving dist/ at http://${HOST}:${PORT}`);
});
