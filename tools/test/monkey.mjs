// Random-click test ("monkey test"): opens the site in headless Chromium and
// presses whatever is on screen, in a random but repeatable order, looking for
// script errors, for a page that scrolls sideways on a phone and (in English)
// for any Chinese text shown without an English line.
//
//   node tools/test/monkey.mjs                 # 3 runs of 300 steps, desktop and phone
//   node tools/test/monkey.mjs --seed 7        # one run with this seed (to repeat a failure)
//   node tools/test/monkey.mjs --steps 1000 --device phone --lang zh
//   node tools/test/monkey.mjs --device landscape   # a phone held sideways, 844 x 390 (not in the default run)
//   node tools/test/monkey.mjs --device landscape --size 932x430   # another touch screen size
//   node tools/test/monkey.mjs --seed 7 --log --kinds   # print every step, and which kinds of button were pressed
//
// 500 steps on one device take about 1.5 to 3 minutes: give a run enough time.
//
// Exit code 0 = no errors. On an error it prints the seed and the last steps.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (name, dflt) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : dflt; };
const STEPS = +arg('steps', 300);
const oneSeed = arg('seed', null);
const SEEDS = oneSeed != null ? [+oneSeed] : [1, 2, 3];
const DEVICES = arg('device', null) ? [arg('device')] : ['desktop', 'phone'];
const LANG = arg('lang', null);
const SIZE = arg('size', null) ? (([width, height]) => ({ width, height }))(arg('size').split('x').map(Number)) : null; // for the touch devices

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
const base = `http://127.0.0.1:${server.address().port}/index.html`;

// Small repeatable random number generator (mulberry32).
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const WORDS = ['biceps', 'ASIS', 'L4', 'femur', 'acl', 'median', 'psoas', 'x', '肱', '髂前', '股四頭', 'squat', 'heart', 'C5', 'zzzz'];

// In the page: press one random control that a person could press right now.
function pressOne([r1, r2]) {
  const all = [...document.querySelectorAll('button, [data-act], input, select, summary, .res, [role="button"], [role="tab"]')];
  const ok = all.filter((el) => {
    if (el.disabled || el.closest('[hidden]') || el.type === 'file') return false;
    if (el.closest('a[href]') && !el.closest('a[href^="#"]')) return false; // outside links
    const b = el.getBoundingClientRect();
    if (b.width < 2 || b.height < 2) return false;
    const x = b.left + b.width / 2, y = b.top + b.height / 2;
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false;
    const top = document.elementFromPoint(x, y);
    return top && (top === el || el.contains(top) || top.contains(el) && top.tagName === 'LABEL');
  });
  if (!ok.length) return 'nothing to press';
  // Controls inside the open panel, and kinds of button not pressed yet in this
  // run, are picked more often, so the walk gets deep into quizzes, tours and
  // exercises instead of bouncing between the toolbar buttons.
  const seen = (window.__monkeySeen ||= new Set());
  const kind = (el) => el.dataset.act || el.id || el.tagName;
  const weight = ok.map((el) => (el.closest('#sheet-body') ? 4 : 1) * (seen.has(kind(el)) ? 1 : 4));
  let at = r1 * weight.reduce((x, y) => x + y, 0), n = 0;
  while (n < ok.length - 1 && (at -= weight[n]) >= 0) n++;
  const el = ok[n];
  seen.add(kind(el));
  const name = `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.dataset.act ? '[' + el.dataset.act + ']' : ''} "${(el.getAttribute('aria-label') || el.textContent || el.value || '').trim().slice(0, 30)}"`;
  if (el.tagName === 'SELECT') {
    el.selectedIndex = Math.floor(r2 * el.options.length);
    el.dispatchEvent(new Event('change', { bubbles: true }));
  } else if (el.type === 'range') {
    el.value = String(+el.min + r2 * (+el.max - +el.min));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  } else if (el.tagName === 'INPUT' && !['checkbox', 'radio', 'button'].includes(el.type)) {
    return 'text ' + name; // typed into by the caller
  } else el.click();
  return name;
}

const browser = await chromium.launch();
let bad = 0;
for (const device of DEVICES) for (const seed of SEEDS) {
  const lang = LANG || (seed % 2 ? 'en' : 'zh');
  const touch = device !== 'desktop';
  const ctx = await browser.newContext(touch
    ? { viewport: SIZE || (device === 'landscape' ? { width: 844, height: 390 } : { width: 390, height: 844 }), deviceScaleFactor: 1, isMobile: true, hasTouch: true }
    : { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [], log = [];
  const note = (e) => errors.push({ e, at: log.length, last: log.slice(-8) });
  page.on('pageerror', (e) => note('pageerror: ' + e.message + '\n' + (e.stack || '').split('\n').slice(1, 4).join('\n')));
  page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall|youtube|ERR_|Failed to load resource/i.test(m.text())) note('console: ' + m.text()); });
  page.on('dialog', (d) => d.accept().catch(() => {}));
  page.on('popup', (p) => p.close().catch(() => {}));
  await page.addInitScript(() => { try { localStorage.setItem('bd.seenHelp', 'true'); } catch { /* ignore */ } window.print = () => {}; });
  await page.goto(`${base}?lang=${lang}`);
  await page.waitForFunction('window.__bd && window.__bd.app.ready', null, { timeout: 120000 });
  await page.waitForTimeout(500);
  const rand = rng(seed * 1000 + (device === 'phone' ? 1 : device === 'landscape' ? 2 : 0));
  const size = page.viewportSize();
  let sideways = null;
  for (let i = 0; i < STEPS; i++) {
    const k = rand();
    let did;
    try {
      if (k < 0.12) { // tap the model
        const x = size.width * (0.2 + 0.6 * rand()), y = size.height * (0.15 + 0.6 * rand());
        const onCanvas = await page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.tagName === 'CANVAS', [x, y]);
        if (onCanvas) { if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); }
        did = `canvas ${onCanvas ? '' : '(covered) '}${x | 0},${y | 0}`;
      } else if (k < 0.15) { await page.keyboard.press('Escape'); did = 'Escape';
      } else {
        did = await page.evaluate(pressOne, [rand(), rand()]);
        if (did.startsWith('text ')) {
          const w = WORDS[Math.floor(rand() * WORDS.length)];
          await page.keyboard.type(w).catch(() => {});
          await page.evaluate((word) => { const el = document.activeElement; if (el && el.tagName === 'INPUT') { el.value = word; el.dispatchEvent(new Event('input', { bubbles: true })); } }, w);
          did += ' <- ' + w;
        }
      }
    } catch (e) { did = 'step failed: ' + String(e.message).split('\n')[0]; if (/closed|crash/i.test(did)) { note(did); break; } }
    log.push(`${i} ${did}`);
    await page.waitForTimeout(40);
    if (touch && !sideways && i % 10 === 9) {
      const w = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      if (w[0] > w[1] + 1) sideways = { w, at: i, last: log.slice(-8) };
    }
  }
  await page.waitForTimeout(400);
  const alive = await page.evaluate(() => !!(window.__bd && window.__bd.app.parts.length)).catch(() => false);
  const pressed = log.filter((l) => !/nothing to press|covered|step failed/.test(l)).length;
  // in English: any Chinese text the screens visited showed without an English line (t() notes it)
  const untranslated = lang === 'en' ? await page.evaluate(() => [...(globalThis.__i18nMissing || [])]).catch(() => []) : [];
  const fail = errors.length || sideways || !alive || untranslated.length;
  console.log(`${fail ? 'FAIL' : 'PASS'}  ${device} ${lang} seed ${seed}: ${pressed} of ${STEPS} steps pressed something, ${errors.length} error(s)${sideways ? ', page scrolls sideways' : ''}${alive ? '' : ', app gone'}${untranslated.length ? `, ${untranslated.length} untranslated: ${untranslated.slice(0, 5).join(' | ')}` : ''}`);
  const seen = new Set();
  for (const x of errors) { if (seen.has(x.e)) continue; seen.add(x.e); console.log(`  ${x.e}\n    after:\n      ${x.last.join('\n      ')}`); }
  if (sideways) console.log(`  page ${sideways.w[0]} px wide in a ${sideways.w[1]} px window at step ${sideways.at}, after:\n      ${sideways.last.join('\n      ')}`);
  if (fail) bad++;
  if (process.argv.includes('--log')) console.log(log.join('\n'));
  if (process.argv.includes('--kinds')) console.log('  pressed: ' + (await page.evaluate(() => [...(window.__monkeySeen || [])].sort().join(' '))));
  await ctx.close();
}
await browser.close();
server.close();
console.log(bad ? `${bad} run(s) with problems` : 'no problems found');
process.exit(bad ? 1 : 0);
