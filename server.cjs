// 個人介紹站 — about.zzurvanaes.info
// 叶宥宏个人主页：单文件静态页（index.html），Node 原生實作，無外部依賴。
// 每請求直讀 index.html（改動即時生效，免重啟）；ETag 協商快取 + gzip。
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');

const ROOT = __dirname;
const PORT = Number(process.env.PROFILE_PORT || 8802);
const PUBLIC_ORIGIN = process.env.PROFILE_PUBLIC_ORIGIN || 'https://about.zzurvanaes.info';

const SECURITY = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline' https://static.cloudflareinsights.com https://feedback.zzurvanaes.info; style-src 'unsafe-inline' https://feedback.zzurvanaes.info; img-src 'self' data:; connect-src 'self' https://cloudflareinsights.com https://feedback.zzurvanaes.info; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
};

const FAVICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><polygon points="60,6 108,33 108,87 60,114 12,87 12,33" fill="#0c1220" stroke="#22d3ee" stroke-width="6"/><text x="60" y="74" text-anchor="middle" font-size="44" font-weight="800" fill="#22d3ee" font-family="Consolas,monospace">YH</text></svg>';

// 頁面快取：mtime+size 變更才重讀重壓，etag 供 304
let cache = { key: '', raw: null, gz: null, etag: '' };
function loadPage() {
  const file = path.join(ROOT, 'index.html');
  const st = fs.statSync(file);
  const key = st.mtimeMs + ':' + st.size;
  if (cache.key !== key) {
    const raw = fs.readFileSync(file);
    cache = {
      key,
      raw,
      gz: zlib.gzipSync(raw, { level: 9 }),
      etag: '"' + crypto.createHash('sha1').update(key).digest('hex').slice(0, 16) + '"'
    };
  }
  return cache;
}

// 頭像 PNG：同樣 mtime+size 快取（換圖即時生效）；PNG 已壓縮不再 gzip
let avatarCache = { key: '', raw: null, etag: '' };
function loadAvatar() {
  const file = path.join(ROOT, 'avatar.png');
  const st = fs.statSync(file);
  const key = st.mtimeMs + ':' + st.size;
  if (avatarCache.key !== key) {
    avatarCache = {
      key,
      raw: fs.readFileSync(file),
      etag: '"' + crypto.createHash('sha1').update(key).digest('hex').slice(0, 16) + '"'
    };
  }
  return avatarCache;
}

// 其他圖片資產（avatar.webp / og.png）：同样 mtime+size 快取，已壓縮不再 gzip
const imgCache = {};
function loadImage(name) {
  const file = path.join(ROOT, name);
  const st = fs.statSync(file);
  const key = st.mtimeMs + ':' + st.size;
  if (!imgCache[name] || imgCache[name].key !== key) {
    imgCache[name] = {
      key,
      raw: fs.readFileSync(file),
      etag: '"' + crypto.createHash('sha1').update(key).digest('hex').slice(0, 16) + '"'
    };
  }
  return imgCache[name];
}

function isHttps(req) { return (req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https'; }

// 作品卡狀態燈：探測各公網站健康端點（與巡檢 check-external-health 同端點；
// 訪問碼三站走網關 /_test_access）。5 分鐘快取，並發探測共享同一輪結果。
const STATUS_SITES = [
  ['zzurvanaes.info', '/api/health'], ['polls.zzurvanaes.info', '/api/health'], ['chat.zzurvanaes.info', '/api/health'],
  ['ledger.zzurvanaes.info', '/api/health'], ['tree.zzurvanaes.info', '/api/health'], ['qr.zzurvanaes.info', '/api/health'],
  ['umbrella.zzurvanaes.info', '/_test_access'], ['newsdocs.zzurvanaes.info', '/_test_access'], ['aias.zzurvanaes.info', '/_test_access'],
  ['tarot.zzurvanaes.info', '/api/health'], ['newyear.zzurvanaes.info', '/api/health'], ['snake.zzurvanaes.info', '/api/health'],
  ['mbti.zzurvanaes.info', '/api/health'], ['life.zzurvanaes.info', '/api/health'], ['order.zzurvanaes.info', '/api/health'],
  ['feedback.zzurvanaes.info', '/api/health']
];
let statusCache = { ts: 0, sites: null, pending: null };
async function probeStatus() {
  const entries = await Promise.all(STATUS_SITES.map(async ([host, p]) => {
    try {
      const r = await fetch('https://' + host + p, { redirect: 'manual', signal: AbortSignal.timeout(8000) });
      await r.arrayBuffer();
      return [host, r.status >= 200 && r.status < 400];
    } catch (e) { return [host, false]; }
  }));
  return Object.fromEntries(entries);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');

  // 公網 http → 強制 HTTPS（與其他站一致）；本機直查不帶此頭，不受影響
  const proto = (req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  if (proto === 'http') {
    res.writeHead(308, Object.assign({ Location: PUBLIC_ORIGIN + url.pathname + url.search, 'Cache-Control': 'no-store' }, SECURITY));
    return res.end();
  }
  const hsts = isHttps(req) ? { 'Strict-Transport-Security': 'max-age=31536000' } : {};
  const base = Object.assign({}, SECURITY, hsts);

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, Object.assign({ Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' }, base));
    return res.end('405 Method Not Allowed');
  }

  if (url.pathname === '/api/health') {
    const body = JSON.stringify({ ok: true, service: 'profile-site' });
    res.writeHead(200, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, base));
    return res.end(req.method === 'HEAD' ? undefined : body);
  }

  if (url.pathname === '/api/status') {
    const send = sites => {
      const body = JSON.stringify({ ts: statusCache.ts, sites });
      res.writeHead(200, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, base));
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    if (statusCache.sites && Date.now() - statusCache.ts < 300000) return send(statusCache.sites);
    if (!statusCache.pending) {
      statusCache.pending = probeStatus().then(sites => {
        statusCache = { ts: Date.now(), sites, pending: null };
        return sites;
      }).catch(() => {
        statusCache.pending = null;
        return statusCache.sites || Object.fromEntries(STATUS_SITES.map(([h]) => [h, null]));
      });
    }
    statusCache.pending.then(send);
    return;
  }

  if (url.pathname === '/favicon.svg') {
    res.writeHead(200, Object.assign({ 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=86400' }, base));
    return res.end(req.method === 'HEAD' ? undefined : FAVICON_SVG);
  }
  if (url.pathname === '/favicon.ico') { res.writeHead(204, base); return res.end(); }

  if (url.pathname === '/avatar.png') {
    let av;
    try { av = loadAvatar(); }
    catch (e) { res.writeHead(404, base); return res.end(); }
    if (req.headers['if-none-match'] === av.etag) {
      res.writeHead(304, Object.assign({ ETag: av.etag, 'Cache-Control': 'no-cache' }, base));
      return res.end();
    }
    res.writeHead(200, Object.assign({
      'Content-Type': 'image/png',
      'Cache-Control': 'no-cache',
      ETag: av.etag,
      'Content-Length': av.raw.length
    }, base));
    return res.end(req.method === 'HEAD' ? undefined : av.raw);
  }

  if (url.pathname === '/avatar.webp' || url.pathname === '/og.png') {
    let im;
    try { im = loadImage(url.pathname.slice(1)); }
    catch (e) { res.writeHead(404, base); return res.end(); }
    if (req.headers['if-none-match'] === im.etag) {
      res.writeHead(304, Object.assign({ ETag: im.etag, 'Cache-Control': 'no-cache' }, base));
      return res.end();
    }
    res.writeHead(200, Object.assign({
      'Content-Type': url.pathname.endsWith('.webp') ? 'image/webp' : 'image/png',
      'Cache-Control': 'no-cache',
      ETag: im.etag,
      'Content-Length': im.raw.length
    }, base));
    return res.end(req.method === 'HEAD' ? undefined : im.raw);
  }

  if (url.pathname === '/' || url.pathname === '/index.html') {
    let page;
    try { page = loadPage(); }
    catch (e) {
      res.writeHead(503, Object.assign({ 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }, base));
      return res.end('page unavailable');
    }
    if (req.headers['if-none-match'] === page.etag) {
      res.writeHead(304, Object.assign({ ETag: page.etag, 'Cache-Control': 'no-cache' }, base));
      return res.end();
    }
    const acceptGzip = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    const body = acceptGzip ? page.gz : page.raw;
    res.writeHead(200, Object.assign({
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache',
      ETag: page.etag,
      'Content-Length': body.length
    }, acceptGzip ? { 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' } : { Vary: 'Accept-Encoding' }, base));
    return res.end(req.method === 'HEAD' ? undefined : body);
  }

  res.writeHead(404, Object.assign({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }, base));
  res.end(req.method === 'HEAD' ? undefined : '<!doctype html><meta charset="utf-8"><title>404</title><p>404 · <a href="/">回首頁</a></p>');
});

server.listen(PORT, '127.0.0.1', () => console.log(`profile-site listening on 127.0.0.1:${PORT} → ${PUBLIC_ORIGIN}`));