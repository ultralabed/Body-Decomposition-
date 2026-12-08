// Offline cache test: after an update, does a returning visitor get the new
// version at once (not the one from the visit before), and does the app still
// open with the network off?
//
//   node tools/test/fresh.mjs
//
// It copies the site to a temporary folder and serves that copy, so it can
// change one line of js/i18n.js "on the server" between two visits without
// touching the repository. About 1 minute. Exit code 0 = both hold.

import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const site = fs.mkdtempSync(path.join(os.tmpdir(), 'bd-fresh-'));
for (const name of ['index.html', 'sw.js', 'manifest.webmanifest', 'css', 'js', 'vendor', 'data', 'models', 'icons']) {
  fs.cpSync(path.join(root, name), path.join(site, name), { recursive: true });
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
// Like a static host: a Last-Modified date, and a short "not modified" when it still holds.
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(site, url.endsWith('/') ? url + 'index.html' : url);
  if (!file.startsWith(site) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  const mtime = fs.statSync(file).mtime; mtime.setMilliseconds(0);
  const since = req.headers['if-modified-since'];
  if (since && new Date(since) >= mtime) { res.writeHead(304); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'last-modified': mtime.toUTCString(), 'cache-control': 'max-age=600' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/index.html?lang=en`;

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1100, height: 800 } });
let page = await ctx.newPage();
const ready = (p) => p.waitForFunction(() => window.__bd?.app.ready, null, { timeout: 120000 });
const results = [];
let failed = false;
const check = (name, ok, info) => { results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}  — ${info}`); if (!ok) failed = true; };

try {
  // first visit: the service worker installs and fills its cache; second visit: it answers
  await page.goto(base); await ready(page);
  await page.evaluate(() => localStorage.setItem('bd.seenHelp', 'true'));
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload(); await ready(page);
  const controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);

  // an update on the server: one word of the help window's title
  const f = path.join(site, 'js', 'i18n.js'), before = fs.readFileSync(f, 'utf8');
  const after = before.replace("'怎麼玩': 'How to use'", "'怎麼玩': 'How to use (new)'");
  if (after === before) throw new Error("the line '怎麼玩': 'How to use' is gone from js/i18n.js: update this test");
  await new Promise((r) => setTimeout(r, 1100)); // a newer second for Last-Modified
  fs.writeFileSync(f, after);

  // the next visit, in a new tab (as when the app is opened again), with the help window shown
  await page.evaluate(() => localStorage.removeItem('bd.seenHelp'));
  await page.close(); page = await ctx.newPage();
  await page.goto(base); await ready(page); await page.waitForTimeout(400);
  const title = await page.evaluate(() => document.querySelector('.modal h2')?.textContent || '(no window)');
  check('a returning visitor gets the new version at once', controlled && title === 'How to use (new)', `under the service worker: ${controlled}; help window title on the next visit: "${title}"`);

  // the network off: the cached copy still opens the app
  await ctx.setOffline(true);
  await page.reload();
  const offline = await ready(page).then(() => true).catch(() => false);
  check('the app opens with the network off', offline, offline ? 'opened from the cache' : 'did not open');
} catch (e) {
  check('test ran', false, String(e));
}
await browser.close();
server.close();
fs.rmSync(site, { recursive: true, force: true });
for (const r of results) console.log(r);
console.log(failed ? 'problems found' : 'no problems found');
process.exit(failed ? 1 : 0);
