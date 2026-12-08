// Mode-crossing test: goes into every mode (joint movement, exercise, each quiz
// kind, tours, attachments, root card, section plane...), then does one thing
// that can pull the app out of it (a peel button, Reset view, another tab, a
// search, Escape...), then presses what is left in the open panel. It looks
// for script errors, and for a panel that still shows a mode's buttons after
// the mode has ended.
//
//   node tools/test/modes.mjs --progress       # desktop; slow in headless Chromium (10 minutes or more)
//   node tools/test/modes.mjs --device phone       # or landscape: a phone held sideways
//   node tools/test/modes.mjs --only motion    # modes whose name contains this
//   node tools/test/modes.mjs --leave saved,X-ray   # interrupts whose name contains one of these
//   node tools/test/modes.mjs --effect clip    # with X-ray (xray), the section plane (clip) or the exploded view (explode) on first
//
// Exit code 0 = no errors.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (name, dflt) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : dflt; };
const device = arg('device', 'desktop'), only = arg('only', ''), lang = arg('lang', 'en'), effect = arg('effect', ''), onlyLeave = arg('leave', '');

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

const browser = await chromium.launch();
const touch = device !== 'desktop'; // phone, or landscape: a phone held sideways (844 x 390)
const ctx = await browser.newContext(touch
  ? { viewport: device === 'landscape' ? { width: 844, height: 390 } : { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }
  : { viewport: { width: 960, height: 600 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
let errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + ' | ' + (e.stack || '').split('\n').slice(1, 3).map((s) => s.trim().replace(/http:\/\/[^/]+\//, '')).join(' < ')));
page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall|youtube|ERR_|Failed to load resource/i.test(m.text())) errors.push('console: ' + m.text()); });
page.on('dialog', (d) => d.accept().catch(() => {}));
page.on('popup', (p) => p.close().catch(() => {}));
await page.addInitScript(() => { try { localStorage.setItem('bd.seenHelp', 'true'); } catch { /* ignore */ } window.print = () => {}; });
await page.goto(`${base}?lang=${lang}`);
await page.waitForFunction('window.__bd && window.__bd.app.ready', null, { timeout: 120000 });
await page.waitForTimeout(500);

const wait = (ms = 120) => page.waitForTimeout(ms);
// Click the first element that matches, straight in the page (no scrolling needed). False if none.
const click = async (sel, nth = 0) => { const ok = await page.evaluate(([s, n]) => { const el = document.querySelectorAll(s)[n]; if (!el || el.disabled) return false; el.click(); return true; }, [sel, nth]); await wait(); return ok; };
// Open a panel (pressing the tab of the panel that is already open would close it).
const tab = async (name) => { const ok = await page.evaluate((n) => { const b = document.querySelector(`[data-tab="${n}"]`); if (!b) return false; if (b.getAttribute('aria-pressed') !== 'true' || document.querySelector('#sheet').hidden) b.click(); return true; }, name); await wait(); return ok; };
const card = async (q) => (await search(q)) && (await click('#selbar [data-act="info"]')); // open the card on its facts (a phone does not open it by itself)
const search = async (q) => { await page.fill('#q', q); await wait(350); const ok = await click('#results .res[data-key]'); await wait(500); return ok; };
const searchRow = async (q, kind) => { await page.fill('#q', q); await wait(350); const ok = await click(`#results .res[data-${kind}]`); await wait(500); return ok; };
const quiz = (kind) => async () => (await tab('quiz')) && (await click(`[data-act="quiz-set"][data-k="kind"][data-v="${kind}"]`)) && (await click('[data-act="quiz-start"]'));

const MODES = {
  'joint movement': async () => (await tab('motions')) && ((await click('[data-act="mview"][data-v="joint"]')), await click('#sheet-body [data-act="motion"]', 3)),
  'exercise': async () => (await tab('motions')) && ((await click('[data-act="mview"][data-v="exercise"]')), await click('#sheet-body [data-act="exercise"]', 2)),
  'exercise joint demo': async () => (await MODES.exercise()) && (await click('#sheet-body [data-act="ex-joint"]')),
  'quiz name': quiz('name'), 'quiz find': quiz('find'), 'quiz nerve': quiz('nerve'), 'quiz action': quiz('action'), 'quiz flashcards': quiz('card'),
  'quiz landmark': quiz('landmark'), 'quiz tap landmark': quiz('spot'), 'quiz attached here': quiz('attach'), 'quiz feel and guess': quiz('palp'), 'quiz root': quiz('root'),
  'landmark tour': async () => (await tab('regions')) && (await click('#sheet-body [data-act="tour-start"]', 1)),
  'muscle tour': async () => (await tab('regions')) && (await click('#sheet-body [data-act="tour-start"][data-id^="m-"]')),
  'attachments': async () => (await card('biceps brachii')) && (await click('#sheet-body [data-act="attach"], #selbar [data-act="attach"]')),
  'train view': async () => (await search('gluteus medius')) && (await click('#selbar [data-act="train"]')),
  'bone card landmark': async () => (await card('tibia')) && (await click('#sheet-body [data-act="landmark-show"]')),
  'root card': async () => (await tab('groups')) && ((await click('[data-act="gview"][data-v="root"]')), await click('#sheet-body [data-act="root"]', 4)),
  'nerve': async () => (await tab('groups')) && ((await click('[data-act="gview"][data-v="nerve"]')), await click('#sheet-body [data-act="nerve"]', 2)),
  'section plane': async () => (await tab('tools')) && ((await click('#sheet-body [data-act="clip-on"][aria-checked="false"]')), await click('#sheet-body [data-act="clip-axis"]', 1)),
  'compare': async () => (await card('biceps femoris')) && (await click('#sheet-body [data-act="compare-start"]')) && (await search('semitendinosus')),
};
const slide = async (act, v) => { const ok = await page.evaluate(([a, val]) => { const el = document.querySelector(`#sheet-body [data-act="${a}"]`); if (!el) return false; el.value = String(val); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; }, [act, v]); await wait(); return ok; };
// Whole-picture effects switched on before the mode is entered (Show all switches them off again).
const EFFECTS = {
  xray: async () => (await tab('tools')) && (await click('#sheet-body [data-act="xray"][aria-checked="false"]')),
  clip: async () => (await tab('tools')) && (await click('#sheet-body [data-act="clip-on"][aria-checked="false"]')) && (await click('#sheet-body [data-act="clip-axis"]', 2)) && (await slide('clip-pos', 40)),
  explode: async () => (await tab('tools')) && (await slide('explode', 60)),
};
if (effect && !EFFECTS[effect]) { console.log(`unknown effect "${effect}": use xray, clip or explode`); process.exit(2); }
const canvasTap = async () => { const s = page.viewportSize(); const x = s.width * 0.5, y = s.height * 0.4; if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); await wait(300); return true; };
const LEAVE = {
  'peel: bones': () => click('#peel [data-peel="4"]'),
  'Reset view': () => click('[data-act="reset"]'), 'Show all': () => click('[data-act="showall"]'), 'Undo': () => click('[data-act="undo"]'),
  'Escape': async () => { await page.keyboard.press('Escape'); await wait(); return true; },
  'tab Layers': () => tab('layers'), 'tab Movements': () => tab('motions'), 'tab Quiz': () => tab('quiz'), 'same tab again (closes it)': () => click('#tabs [aria-pressed="true"]'),
  'search a muscle': () => search('deltoid'), 'tap the model': canvasTap,
  // The other kinds of search row: each one starts or opens something else.
  'search: group row': () => searchRow('hamstrings', 'mg'), 'search: region row': () => searchRow('wrist', 'rg'),
  'search: exercise row': () => searchRow('deadlift', 'ex'), 'search: stretch row': () => searchRow('hamstring stretch', 'st'),
  'search: movement row': () => searchRow('hip abduction', 'mo'), 'search: root row': () => searchRow('l4', 'root'),
  'search: panel row': () => searchRow('myotome', 'panel'), 'search: landmark row': () => searchRow('asis', 'lm'),
  'search: condition row': () => searchRow('tennis elbow', 'cond'),
  'conditions list row': async () => (await tab('groups')) && (await click('#sheet-body [data-act="gview"][data-v="cond"]')) && (await click('#sheet-body [data-act="cond"]', 3)),
  'massage zone': async () => (await tab('massage')) && (await click('#sheet-body [data-act="mzview"][data-v="zones"]')) && (await click('#sheet-body [data-act="mz"]', 4)),
  'massage: day run': async () => (await tab('massage')) && (await click('#sheet-body [data-act="mzview"][data-v="plan"]')) && (await click('#sheet-body [data-act="mday-run"]', 2)),
  'search: massage row': async () => { await page.fill('#q', 'massage calf'); await wait(350); return click('#results .res[data-mz]'); },
  'search: sore-place row': async () => { await page.fill('#q', 'sore neck'); await wait(350); return click('#results .res[data-mpick]'); },
  'massage: sore area': async () => (await tab('massage')) && (await click('#sheet-body [data-act="mzview"][data-v="sore"]')) && (await click('#sheet-body [data-act="mpick"][aria-pressed="false"]', 3)),
  'search: example word': async () => { await page.fill('#q', ''); await page.evaluate(() => document.querySelector('#q').focus()); await wait(250); return click('#results [data-try]', 2); },
  'exit button': () => click('#mode-exit'), 'close the panel': () => click('#sheet-close'), 'language': () => click('#lang-btn'),
  // Things that change the picture while the mode is on.
  // The random presses after an interrupt can delete the saved view (its ✕ in Tools): then save one first.
  'load a saved view': async () => (await tab('tools')) && ((await page.evaluate(() => !!document.querySelector('#sheet-body [data-act="load-view"]'))) || (await click('#sheet-body [data-act="save-view"]'))) && (await click('#sheet-body [data-act="load-view"]')),
  'left side only': async () => (await tab('layers')) && (await click('#sheet-body [data-act="side"][data-v="L"]')),
  'switch the bones off': async () => (await tab('layers')) && (await click('#sheet-body [data-act="group-toggle"][data-id="bone"]')),
  'spread the parts out': async () => (await tab('tools')) && (await slide('explode', 50)),
  'X-ray on': async () => (await tab('tools')) && (await click('#sheet-body [data-act="xray"][aria-checked="false"]')),
};
const noLeave = {}; // interrupts that could not be done: the modes they could not be done in

// Buttons that only make sense while their mode is on.
const MODE_ONLY = ['motion-side', 'motion-play', 'motion-t', 'motion-focus', 'motion-exit', 'ex-side', 'ex-exit', 'ex-focus', 'quiz-opt', 'quiz-next', 'quiz-skip', 'quiz-pick', 'quiz-flip', 'quiz-know', 'quiz-exit', 'tour-step', 'tour-end'];

// Press up to n controls that are showing in the panel, the selection bar and the mode bar.
function pressSome(n) {
  const names = [];
  for (let k = 0; k < n; k++) {
    const all = [...document.querySelectorAll('#sheet-body button, #sheet-body [data-act], #sheet-body input, #selbar button, #modebar button, #fxbar button')].filter((el) => {
      if (el.disabled || el.type === 'file' || (el.closest('a[href]') && !el.closest('a[href^="#"]'))) return false;
      const b = el.getBoundingClientRect(); return b.width > 2 && b.height > 2;
    });
    if (!all.length) break;
    // Go through the kinds of button in turn, so each kind in the panel gets pressed.
    const kinds = [...new Set(all.map((el) => el.dataset.act || el.id || el.tagName))];
    const kind = kinds[(window.__turn = (window.__turn || 0) + 1) % kinds.length];
    const el = all.find((x) => (x.dataset.act || x.id || x.tagName) === kind);
    names.push(kind);
    if (el.type === 'range') { el.value = String((+el.min + +el.max) / 2); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } else el.click();
  }
  return names;
}

// One saved view for the "load a saved view" interrupt: the starting picture.
await tab('tools'); await click('#sheet-body [data-act="save-view"]');

let combos = 0, bad = 0, skipped = [];
const seen = new Set();
for (const [mode, enter] of Object.entries(MODES)) {
  if (only && !mode.includes(only)) continue;
  for (const [leave, doLeave] of Object.entries(LEAVE)) {
    if (onlyLeave && !onlyLeave.split(',').some((w) => leave.includes(w))) continue;
    // A clean start: out of any mode, everything shown, nothing selected.
    await click('#mode-exit'); await click('[data-act="showall"]'); await click('#peel [data-peel="1"]'); await page.fill('#q', '').catch(() => {});
    errors = [];
    if (effect && !(await EFFECTS[effect]())) { console.log(`could not switch on ${effect} (before "${mode}")`); skipped.push(effect); break; }
    if (!(await enter())) {
      if (!skipped.includes(mode)) skipped.push(mode);
      console.log(`could not enter "${mode}" (before "${leave}"): panel "${await page.evaluate(() => document.querySelector('#sheet-title')?.textContent + ' | ' + (document.querySelector('#sheet-body')?.innerText || '').replace(/\s+/g, ' ').slice(0, 160))}"`);
      break;
    }
    await wait(250);
    const entered = errors.slice();
    if (!(await doLeave())) {
      // Say what was on screen, so a failure that only shows up after a long slice can be read without rerunning it.
      const what = await page.evaluate(() => `panel "${document.querySelector('#sheet').hidden ? '(closed)' : document.querySelector('#sheet-title')?.textContent}", window ${document.querySelector('.modal') ? 'open' : 'none'}, mode bar ${document.querySelector('#modebar')?.hidden === false ? 'on' : 'off'}, saved views in storage: ${(() => { try { return (JSON.parse(localStorage.getItem('bd.views') || '[]') || []).length; } catch { return '?'; } })()}`);
      (noLeave[leave] ||= []).push(`${mode} (${what})`);
    }
    // No mode is on (no exit button, no mode bar) but the open panel still shows a mode's own buttons: a stale panel.
    const stale = await page.evaluate((acts) => {
      const hid = (id) => { const el = document.querySelector(id); return !el || el.hidden; };
      if (!hid('#mode-exit') || !hid('#modebar') || hid('#sheet')) return '';
      return [...new Set([...document.querySelectorAll('#sheet-body [data-act]')].map((el) => el.dataset.act).filter((a) => acts.includes(a)))].join(', ');
    }, MODE_ONLY);
    if (stale) errors.push(`stale panel: no mode is on, but the panel still shows ${stale}`);
    const drawn = await page.evaluate(() => { const { renderer, scene, camera } = window.__bd.app; renderer.render(scene, camera); return renderer.info.render.triangles; });
    if (!drawn) errors.push('blank picture: nothing is drawn');
    const pressed = await page.evaluate(pressSome, 6).catch((e) => ['(page: ' + String(e.message).split('\n')[0] + ')']);
    await wait(300);
    combos++;
    if (errors.length) {
      bad++;
      for (const e of new Set(errors)) { if (seen.has(e)) { console.log(`FAIL  ${mode} -> ${leave}: same as above (${e.slice(0, 60)})`); continue; } seen.add(e); console.log(`FAIL  ${mode} -> ${leave}${entered.includes(e) ? ' (while entering)' : ''} -> ${pressed.join(', ')}\n      ${e}`); }
    }
    if (leave === 'language') await click('#lang-btn'); // back to the starting language
  }
  if (process.argv.includes('--progress')) console.log(`      done: ${mode} (${combos} so far, ${bad} with errors)`);
}
const alive = await page.evaluate(() => !!(window.__bd && window.__bd.app.parts.length)).catch(() => false);
await browser.close();
server.close();
if (skipped.length) console.log(`could not enter: ${skipped.join(', ')}`);
for (const [k, ms] of Object.entries(noLeave)) console.log(`interrupt "${k}" could not be done ${ms.length} time(s): in ${ms.join(', ')}`);
console.log(`${combos} combinations (${device}, ${lang}${effect ? ', ' + effect + ' on' : ''}), ${bad} with errors, ${seen.size} different error(s)${alive ? '' : ', app gone'}`);
process.exit(bad || skipped.length || !alive ? 1 : 0);
