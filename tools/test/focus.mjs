// Focus test: after a control is pressed with the keyboard, where is the focus?
// Opens the site in headless Chromium, puts the focus on every button of the
// selection bar, of the bars around the picture (views, peel, tabs, language)
// and of each panel (the first 45 of a panel), presses Enter (Space for a
// tick box) and looks at document.activeElement. On <body> the press
// "dropped" the focus: the next Tab would start from the top of the page.
// A window that opens is closed with Enter and checked the same way; a search
// row is opened with the arrow keys and Enter; three questions of each kind
// of quiz are answered (the focus should then be on "Next").
//
//   node tools/test/focus.mjs                 # desktop, English
//   node tools/test/focus.mjs --lang zh       # the same in Chinese
//   node tools/test/focus.mjs --size 390x780  # another screen (here: a phone with a keyboard)
//   node tools/test/focus.mjs --max 200       # more than the first 45 controls of a panel
//   node tools/test/focus.mjs --quiz          # only the quiz part (1 minute)
//
// About 3 minutes. Exit code 0 = no press dropped the focus.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (name, dflt) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : dflt; };
const LANG = arg('lang', 'en');
const [WIDTH, HEIGHT] = arg('size', '1280x800').split('x').map(Number);
const MAX = +arg('max', 45);
const QUIZ_ONLY = process.argv.includes('--quiz');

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
const base = `http://127.0.0.1:${server.address().port}/index.html?lang=${LANG}`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
page.on('dialog', (d) => d.dismiss().catch(() => {}));
await page.addInitScript(() => { try { localStorage.setItem('bd.seenHelp', 'true'); } catch {} window.print = () => {}; window.open = () => null; });
await page.goto(base);
await page.waitForFunction(() => window.__bd?.app.ready, null, { timeout: 120000 });
await page.waitForTimeout(800);

const where = () => page.evaluate(() => {
  const a = document.activeElement; if (!a || a === document.body) return 'BODY';
  const box = a.closest('#sheet-body') ? 'panel' : a.closest('#selbar') ? 'selection bar' : a.closest('.modal') ? 'window' : a.closest('#views, #peel, #tabs, #top')?.id || a.id || a.tagName;
  return `${box}: ${a.dataset?.act || a.dataset?.view || a.dataset?.tab || a.dataset?.peel || a.id || a.tagName}`;
});
// Back to a fresh start: no window, no mode, everything shown.
const fresh = async () => { await page.evaluate(() => { document.querySelector('.modal')?.closeWindow?.(); document.querySelector('.modal')?.remove(); document.querySelector('#mode-exit')?.click(); document.querySelector('[data-act="showall"]')?.click(); }); await page.waitForTimeout(250); };
let lost = 0, total = 0;
const fail = (msg) => { lost++; console.log('LOST  ' + msg); };
// Focus control number i inside `scope`, press it, say where the focus is.
const pressAt = async (scope, i) => {
  const info = await page.evaluate(([sc, k]) => {
    const all = [...document.querySelectorAll(sc.startsWith('#sheet') || sc === '#selbar' ? sc + ' [data-act], ' + sc + ' [data-close]' : sc + ' button')].filter((x) => !x.disabled && x.offsetParent && !x.matches('a[href], input[type="text"], input[type="search"], textarea, input[type="range"], select'));
    const el = all[k]; if (!el) return null;
    el.focus(); return { act: el.dataset.act || el.dataset.view || el.dataset.tab || el.dataset.peel || el.id || 'close', ds: JSON.stringify({ ...el.dataset }).slice(0, 80), text: (el.textContent || el.title || '').trim().slice(0, 28), key: el.matches('input') ? 'Space' : 'Enter' };
  }, [scope, i]);
  if (!info) return null;
  await page.keyboard.press(info.key); await page.waitForTimeout(380);
  const at = await where(); total++;
  if (at === 'BODY') fail(`${scope.padEnd(12)} ${info.act.padEnd(18)} "${info.text}" ${info.ds}`);
  return { ...info, at };
};

if (!QUIZ_ONLY) {
// 1. the selection bar
for (let i = 0; i < 8; i++) {
  await page.fill('#q', 'biceps brachii'); await page.waitForTimeout(450);
  await page.evaluate(() => document.querySelector('#results .res')?.click()); await page.waitForTimeout(900);
  await page.evaluate(() => document.querySelector('#sheet-close')?.click()); await page.waitForTimeout(200);
  const r = await pressAt('#selbar', i); if (!r) break;
  console.log(`ok    selection bar: ${r.act.padEnd(12)} -> ${r.at}`);
  await page.evaluate(() => document.querySelector('#sheet-close')?.click()); await fresh();
}
// 2. the bars around the picture, with something selected
for (const bar of ['#views', '#peel', '#tabs', '#top']) {
  const seen = [], before = lost;
  for (let i = 0; i < 12; i++) {
    await page.evaluate(() => { const b = window.__bd; if (!b.selectedParts().length) b.select(b.app.parts.filter((x) => x.key === 'femur').map((x) => x.id)); }); await page.waitForTimeout(150);
    const r = await pressAt(bar, i); if (!r) break;
    seen.push(r.act);
    if (bar === '#top' && r.act === 'lang-btn') { await page.waitForTimeout(900); await page.evaluate(() => document.querySelector('#lang-btn').click()); await page.waitForTimeout(900); } // back to the language of the run
    await page.evaluate(() => document.querySelector('#sheet-close')?.click()); await fresh();
  }
  console.log(`${lost > before ? 'FAIL' : 'ok  '}  ${bar}: ${seen.join(', ')}`);
}
// 3. a search row opened with the keyboard
for (const q of ['femur', 'tennis elbow', 'squat', 'massage calf', 'c5']) {
  await page.focus('#q'); await page.fill('#q', q); await page.waitForTimeout(450);
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(900);
  const at = await where(); total++;
  if (at === 'BODY') fail(`search "${q}", first row opened with the arrow key and Enter`); else console.log(`ok    search "${q}" -> ${at}`);
  await page.evaluate(() => document.querySelector('#sheet-close')?.click()); await fresh();
}
// 4. every tab's panel
for (const tab of ['layers', 'regions', 'groups', 'motions', 'massage', 'quiz', 'tools', 'info']) {
  // The Info panel has no tab: it is a structure's card, opened from the selection bar.
  // (Before 2026-12-08 this walked whatever panel was left open, often the massage plan.)
  const openInfo = async () => {
    if (await page.evaluate(() => !document.querySelector('#sheet').hidden && !document.querySelector('#tabs [aria-pressed="true"]') && window.__bd.selectedParts().length > 0)) return;
    await page.fill('#q', 'biceps brachii'); await page.waitForTimeout(450);
    await page.evaluate(() => document.querySelector('#results .res[data-key]')?.click()); await page.waitForTimeout(500);
    await page.evaluate(() => document.querySelector('#selbar [data-act="info"]')?.click()); await page.waitForTimeout(300);
  };
  const open = tab === 'info' ? openInfo : async () => { await page.evaluate((tb) => { const b = document.querySelector(`[data-tab="${tb}"]`); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); }, tab); await page.waitForTimeout(300); };
  const seen = new Set(), before = lost;
  for (let i = 0; i < MAX; i++) {
    await open();
    const r = await pressAt('#sheet-body', i); if (!r) break;
    seen.add(r.act);
    // A window opened: close it with Enter (the focus is on its Close button) and look again.
    if (r.at.startsWith('window')) {
      await page.keyboard.press('Enter'); await page.waitForTimeout(300); total++;
      if (await where() === 'BODY') fail(`after closing the window opened by ${r.act} "${r.text}"`);
    }
    await fresh();
  }
  console.log(`${lost > before ? 'FAIL' : 'ok  '}  ${tab}: ${[...seen].join(', ')}`);
}
}
// 5. three questions of every kind of quiz, answered with the keyboard
for (const kind of ['name', 'find', 'nerve', 'action', 'card', 'landmark', 'spot', 'attach', 'palp', 'root']) {
  await page.evaluate(() => { const b = document.querySelector('[data-tab="quiz"]'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); await page.waitForTimeout(300);
  // the widest range (the presses above may have left "only the ones I got wrong", which can be empty)
  for (const k of ['scope', 'area']) { await page.evaluate((key) => document.querySelector(`#sheet-body [data-act="quiz-set"][data-k="${key}"]`)?.click(), k); await page.waitForTimeout(200); }
  await page.evaluate((k) => document.querySelector(`#sheet-body [data-act="quiz-set"][data-k="kind"][data-v="${k}"]`)?.click(), kind); await page.waitForTimeout(700);
  const before = lost, path = [];
  const press = async (sel, what) => {
    const ok = await page.evaluate((q) => { const el = [...document.querySelectorAll(q)].find((x) => !x.disabled && x.offsetParent); el?.focus(); return !!el; }, sel);
    if (!ok) return '';
    await page.keyboard.press('Enter'); await page.waitForTimeout(450);
    const at = await where(); total++; path.push(at.replace('panel: ', ''));
    if (at === 'BODY') fail(`quiz "${kind}": after ${what}`);
    return at;
  };
  await press('#sheet-body [data-act="quiz-start"]', 'Start');
  for (let n = 0; n < 3; n++) {
    const at = await press('#sheet-body [data-act="quiz-pick"], #sheet-body [data-act="quiz-opt"], #sheet-body [data-act="quiz-flip"], #sheet-body [data-act="quiz-skip"]', 'an answer');
    if (!at) { fail(`quiz "${kind}": no question to answer (did the quiz start?)`); break; }
    // the focus should now be on the way on: press it where it is
    if (/quiz-next|quiz-know/.test(at)) { await page.keyboard.press('Enter'); await page.waitForTimeout(450); const at2 = await where(); total++; path.push(at2.replace('panel: ', '')); if (at2 === 'BODY') fail(`quiz "${kind}": after Next`); }
    else if (at !== 'BODY') { fail(`quiz "${kind}": after an answer the focus is on ${at}, not on Next`); await press('#sheet-body [data-act="quiz-next"], #sheet-body [data-act="quiz-know"]', 'Next'); }
  }
  console.log(`${lost > before ? 'FAIL' : 'ok  '}  quiz ${kind}: ${path.join(' > ')}`);
  await fresh();
  await page.evaluate(() => document.querySelector('#sheet-body [data-act="quiz-exit"]')?.click()); await page.waitForTimeout(200);
}
if (errors.length) { lost++; console.log(`FAIL  ${errors.length} script error(s): ${errors[0]}`); }
await browser.close();
server.close();
console.log(lost ? `${lost} of ${total} presses dropped the focus to the page` : `${total} presses, the focus never fell back to the page`);
process.exit(lost ? 1 : 0);
