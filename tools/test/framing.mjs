// Framing test: after a search row lights something and the camera has flown
// there, is it in sight? Opens the site in headless Chromium, presses the
// first row for a list of searches (and a few buttons after them) and counts
// how many of the lit structures' points are behind the panel, the selection
// bar, the search box, the tab bar or the peel list, or off the screen.
//
//   node tools/test/framing.mjs                    # desktop 1100 px, phone 390 px, small phone 320 px, phone held sideways 844 x 390
//   node tools/test/framing.mjs --device phone     # one of: desktop, phone, small, sideways
//   node tools/test/framing.mjs --size 667x375     # any other screen (here: a small phone held sideways)
//   node tools/test/framing.mjs --shots /tmp/out   # also save a picture of each step
//
// For a left + right pair the app frames the right-hand one on purpose, so
// only that one is counted. For a bony landmark the yellow dot is what
// matters, not the whole bone. More than LIMIT % hidden fails the step.
// About 1 minute a device. Exit code 0 = everything in sight.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (name, dflt) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : dflt; };
const SIZES = { desktop: [1100, 700], phone: [390, 780], small: [320, 640], sideways: [844, 390] };
if (arg('size', null)) SIZES[arg('size')] = arg('size').split('x').map(Number);
const DEVICES = arg('size', null) ? [arg('size')] : arg('device', null) ? [arg('device')] : Object.keys(SIZES);
const SHOTS = arg('shots', null);
const LIMIT = 10;
const SEARCHES = ['biceps brachii', 'gluteus maximus', 'trapezius', 'femur', 'quadriceps', 'rotator cuff', 'c5', 'median nerve',
  'tennis elbow', 'frozen shoulder', 'plantar fasciitis', 'sciatica', 'massage calf', 'sore neck', 'swimming', 'rounded shoulders', 'piriformis stretch', 'asis'];

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(root, url.endsWith('/') ? url + 'index.html' : url);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/index.html?lang=en`;

// In the page: the share of the lit points that something covers.
const measure = () => {
  const b = window.__bd, v = new b.app.camera.position.constructor();
  const rects = {};
  for (const [name, sel] of [['panel', '#sheet'], ['selection bar', '#selbar'], ['search box', 'label.search'], ['tab bar', '#tabs'], ['peel list', '#peel']]) {
    const el = document.querySelector(sel); if (!el || el.hidden) continue;
    const r = el.getBoundingClientRect(); if (r.width && r.height) rects[name] = r;
  }
  const behind = (x, y) => {
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return 'off screen';
    for (const k in rects) { const r = rects[k]; if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return k; }
    return '';
  };
  const hit = {}; let n = 0;
  const count = (x, y) => { n++; const k = behind(x, y); if (k) hit[k] = (hit[k] || 0) + 1; };
  const dot = [...document.querySelectorAll('.label3d[data-cls="lm"]')].find((x) => !x.hidden);
  let what;
  if (dot) { const r = dot.getBoundingClientRect(); count(r.left, r.top + r.height / 2); what = 'landmark dot'; } else {
    const all = b.selectedParts().filter((p) => p.shown);
    const pair = all.some((p) => p.side === 'L') && all.some((p) => p.side === 'R');
    const use = pair ? all.filter((p) => p.side !== 'L') : all;
    for (const part of use) {
      const a = part.mesh.geometry.attributes.position.array;
      for (let i = 0; i < a.length; i += 21) { const s = b.toScreen(v.set(a[i], a[i + 1], a[i + 2])); if (s) count(s.x, s.y); }
    }
    what = `${use.length} lit${pair ? ' (right side of a pair)' : ''}`;
  }
  const pct = (x) => Math.round(100 * x / Math.max(1, n));
  return { n, what, hidden: pct(Object.values(hit).reduce((a, x) => a + x, 0)), why: Object.entries(hit).map(([k, x]) => `${pct(x)}% behind the ${k}`.replace('behind the off screen', 'off screen')).join(', ') };
};

const browser = await chromium.launch();
let failed = 0, steps = 0;
for (const device of DEVICES) {
  const [width, height] = SIZES[device];
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => { try { localStorage.setItem('bd.seenHelp', 'true'); } catch {} });
  await page.goto(base);
  await page.waitForFunction(() => window.__bd?.app.ready, null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  const note = async (name) => {
    await page.waitForTimeout(1500); // the flight takes 0.65 s
    const m = await page.evaluate(measure);
    steps++;
    const bad = !m.n || m.hidden > LIMIT; if (bad) failed++;
    console.log(`${bad ? 'FAIL' : 'ok  '}  ${device.padEnd(8)} ${name.padEnd(30)} ${m.what}: ${m.n ? m.hidden + '% hidden' : 'nothing lit'}${m.why ? ' (' + m.why + ')' : ''}`);
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, `${device}-${name.replace(/[^a-z0-9]+/gi, '-')}.png`) }); }
  };
  const search = async (q) => {
    await page.fill('#q', q); await page.waitForTimeout(450);
    const ok = await page.evaluate(() => { const r = document.querySelector('#results .res'); r?.click(); return !!r; });
    if (!ok) { failed++; steps++; console.log(`FAIL  ${device.padEnd(8)} ${q}: the search gave no row`); return; }
    await note(q);
  };
  // Back to a fresh start: no mode, no panel, everything shown.
  const fresh = async () => { await page.evaluate(() => { document.querySelector('#mode-exit')?.click(); document.querySelector('#sheet-close')?.click(); document.querySelector('[data-act="showall"]')?.click(); }); await page.waitForTimeout(600); };
  for (const q of SEARCHES) { await search(q); await fresh(); }
  await search('erector spinae');
  await page.evaluate(() => document.querySelector('[data-act="reset"]').click()); await note('… then Reset view');
  await fresh();
  await search('sartorius');
  await page.evaluate(() => document.querySelector('#selbar [data-act="train"]').click()); await note('… then Movement & training');
  await page.evaluate(() => document.querySelector('#selbar [data-act="info"]').click()); await note('… then Info');
  if (errors.length) { failed++; console.log(`FAIL  ${device}: ${errors.length} script error(s): ${errors[0]}`); }
  await page.close();
}
await browser.close();
server.close();
console.log(failed ? `${failed} of ${steps} steps FAILED` : `${steps} steps, everything lit is in sight`);
process.exit(failed ? 1 : 0);
