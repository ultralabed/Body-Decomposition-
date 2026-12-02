// Rough performance probe in headless Chromium.
//
//   node tools/test/perf.mjs
//
// Prints draw calls, triangles and the time to render one frame for a few
// typical views. Headless Chromium draws with a software GPU (SwiftShader),
// so absolute times are much slower than a phone's GPU; compare runs with
// each other, not with real devices.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await page.addInitScript(() => { try { localStorage.setItem('bd.seenHelp', 'true'); } catch { /* ignore */ } });
const t0 = Date.now();
await page.goto(`http://127.0.0.1:${server.address().port}/index.html?lang=en`);
await page.waitForFunction('window.__bd && window.__bd.app.ready', null, { timeout: 120000 });
const loadMs = Date.now() - t0;

const measure = (label, setup) => page.evaluate(async ([label, setup]) => {
  const b = window.__bd, { renderer, scene, camera } = b.app;
  // eslint-disable-next-line no-new-func
  new Function('b', setup)(b);
  b.refresh();
  renderer.render(scene, camera);
  const gl = renderer.getContext();
  const frames = 12;
  const start = performance.now();
  for (let i = 0; i < frames; i++) renderer.render(scene, camera);
  gl.finish();
  const ms = (performance.now() - start) / frames;
  const visible = b.app.parts.filter((p) => p.mesh.visible).length;
  return { label, visible, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ms: +ms.toFixed(1) };
}, [label, setup]);

const rows = [];
rows.push(await measure('default (superficial muscles + bones)', 'b.showAll(); b.setPeel(1); b.resetView();'));
rows.push(await measure('default, while moving (lower resolution)', 'b.app.renderer.setPixelRatio(1);'));
rows.push(await measure('skin on', 'b.app.renderer.setPixelRatio(2); b.setPeel(0);'));
rows.push(await measure('bones only', 'b.setPeel(4);'));
rows.push(await measure('every layer on', "for (const g of b.GROUP_IDS) b.app.state.groups[g].on = true;"));
rows.push(await measure('X-ray, every layer', 'b.app.state.xray = true;'));
await browser.close();
server.close();

console.log(`load: ${(loadMs / 1000).toFixed(1)} s (local server, no network delay)`);
console.log('view'.padEnd(40), 'visible', 'draws', 'triangles', 'ms/frame');
for (const r of rows) console.log(r.label.padEnd(40), String(r.visible).padStart(7), String(r.calls).padStart(5), String(r.triangles).padStart(9), String(r.ms).padStart(8));
