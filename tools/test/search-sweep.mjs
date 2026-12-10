// Search sweep: types every everyday word of the massage zones and sore places
// (ZONE_ALIASES, PICK_ALIASES in js/ui.js) alone and with a sore, tight, pain,
// massage or stretch word, and every name of the common conditions (CONDITIONS in
// js/catalog.js) alone and inside a short sentence (「…怎麼辦」, "what helps …"),
// and every exercise and stretch name as a how-to and a which-muscles question (「…怎麼做」, 「…練哪裡」, "how to do …")
// and every nickname of a body area, muscle group or structure alone
// — about 3,000 searches in Chinese and English — and writes the
// first five result rows of each to a JSON file. Run it before and after a change
// to the search and compare: every difference is printed, so a change that helps
// one phrase and hurts another is seen before it is committed.
//
//   node tools/test/search-sweep.mjs --out before.json
//   (change the search)
//   node tools/test/search-sweep.mjs --out after.json --compare before.json
//
// About 5 minutes. Rows are shown as zone:<id>, pick:<id>, cond:<id>, ex:<id>, st:<id>, panel:<view>,
// or the first letters of the row. Exit code 0 unless a page error happened.
// Two rows that match equally well can swap places between runs (seen for 「足底」).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (name) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : ''; };
const out = arg('out') || 'search-sweep.json', compare = arg('compare');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(root, url.endsWith('/') ? url + 'index.html' : url);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const src = fs.readFileSync(path.join(root, 'js', 'ui.js'), 'utf8');
const grab = (name) => { const m = src.match(new RegExp(`const ${name} = \\{([\\s\\S]*?)\\n\\};`)); return m ? [...m[1].replace(/\/\/[^\n]*/g, '').matchAll(/'([^']+)'/g)].map((x) => x[1]) : []; }; // comments left out
const grabList = (name) => { const m = src.match(new RegExp(`const ${name} = \\[([\\s\\S]*?)\\];`)); return m ? [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]) : []; }; // a plain list
const words = [...new Set([...grab('ZONE_ALIASES'), ...grab('PICK_ALIASES'), ...grabList('POSTURE_WORDS')])].filter((w) => !/^[a-z-]+$/.test(w) || (w.length > 3 && !w.includes('-')));
const zh = words.filter((w) => /[^\x00-\x7f]/.test(w)), en = words.filter((w) => !/[^\x00-\x7f]/.test(w));
const SPORT_ZH = ['跑步', '騎車', '打球', '游泳', '重訓', '爬山', '健走'], SPORT_EN = ['running', 'cycling', 'tennis', 'swimming', 'weight training', 'hiking', 'a run'];
// every nickname of a body area, a muscle group, a structure or an exact-only phrase, typed alone
const bodyWords = [...new Set([...grab('REGION_ALIASES'), ...grab('GROUP_ALIASES'), ...grab('EXACT_ALIASES'), ...grab('SEARCH_ALIASES')])];
const bodyZh = bodyWords.filter((w) => /[^\x00-\x7f]/.test(w)), bodyEn = bodyWords.filter((w) => !/[^\x00-\x7f]/.test(w));
const { CONDITIONS } = await import(pathToFileURL(path.join(root, 'js', 'catalog.js')).href);
const condNames = [...new Set(CONDITIONS.flatMap((c) => [...c.name, ...c.alias]).map((n) => n.replace(/\s*[（(].*[）)]$/, '').toLowerCase()))];
const condZh = condNames.filter((w) => /[^\x00-\x7f]/.test(w)).flatMap((w) => [w, w + '怎麼辦', '最近' + w]);
const condEn = condNames.filter((w) => !/[^\x00-\x7f]/.test(w)).flatMap((w) => [w, 'what helps ' + w]);
const { EXERCISES, STRETCHES } = await import(pathToFileURL(path.join(root, 'js', 'catalog.js')).href);
const moveNames = (i, cut) => [...new Set([...EXERCISES, ...STRETCHES].flatMap((x) => x.name[i].split(cut)).map((n) => n.replace(/\s*[（(].*[）)]$/, '').trim().toLowerCase()).filter(Boolean))];
const howZh = moveNames(0, '／').flatMap((w) => [w + '怎麼做', w + '教學', w + '練哪裡']);
const howEn = moveNames(1, ' / ').flatMap((w) => ['how to do ' + w, w + ' form', `what muscles does ${w} work`]);

const browser = await chromium.launch();
const res = {}, errs = [];
for (const lang of ['zh', 'en']) {
  const p = await browser.newPage({ viewport: { width: 1100, height: 800 } });
  p.on('pageerror', (e) => errs.push(String(e)));
  await p.addInitScript(() => { try { localStorage.setItem('bd.seenHelp', 'true'); } catch { /* */ } });
  await p.goto(`http://127.0.0.1:${port}/index.html?lang=${lang}`);
  await p.waitForFunction(() => window.__bd?.app.ready, null, { timeout: 120000 });
  // the bony landmarks load when the search box is first focused: wait for them, or no landmark row is ever seen
  await p.focus('#q'); await p.fill('#q', 'asis'); await p.waitForSelector('#results .res[data-lm]', { timeout: 30000 });
  // a stretch after an activity (「跑步後伸展」, "stretch after running"): the activity's stretches
  const afterZh = SPORT_ZH.flatMap((w) => [w + '後伸展', w + '完伸展', w + '後拉筋']), afterEn = SPORT_EN.flatMap((w) => ['stretch after ' + w, 'stretches after ' + w, 'exercises after ' + w]);
  const qs = [...new Set(lang === 'zh' ? [...zh.flatMap((w) => [w, w + '酸', w + '緊', '按摩' + w, w + '痛', w + '伸展']), ...condZh, ...howZh, ...bodyZh, ...afterZh] : [...en.flatMap((w) => [w, 'sore ' + w, 'tight ' + w, 'massage ' + w, w + ' pain', w + ' stretch']), ...condEn, ...howEn, ...bodyEn, ...afterEn])];
  for (const q of qs) {
    res[`${lang} ${q}`] = await p.evaluate(async (q) => {
      const box = document.querySelector('#q'); box.value = q; box.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 30));
      return [...document.querySelectorAll('#results .res')].slice(0, 5).map((r) => (r.dataset.mz ? 'zone:' + r.dataset.mz : r.dataset.mpick ? 'pick:' + r.dataset.mpick : r.dataset.cond ? 'cond:' + r.dataset.cond : r.dataset.ex ? 'ex:' + r.dataset.ex : r.dataset.st ? 'st:' + r.dataset.st : r.dataset.panel ? 'panel:' + r.dataset.view : r.dataset.lm ? 'lm:' + r.querySelector('b').textContent.trim().slice(0, 24) : r.textContent.trim().slice(0, 14))).join(' | ') || '(nothing)';
    }, q);
  }
  await p.close();
}
await browser.close(); server.close();
fs.writeFileSync(out, JSON.stringify(res, null, 1));
console.log(`${Object.keys(res).length} searches written to ${out}; page errors: ${errs.length}${errs.length ? ' — ' + errs[0] : ''}`);
console.log(`finding nothing: ${Object.keys(res).filter((k) => res[k] === '(nothing)').length}`);
if (compare) {
  const old = JSON.parse(fs.readFileSync(compare, 'utf8'));
  const diff = Object.keys(res).filter((k) => old[k] !== res[k]);
  for (const k of diff) console.log(`${k}\n   before: ${old[k] ?? '(not searched)'}\n   now:    ${res[k]}`);
  console.log(`${diff.length} of ${Object.keys(res).length} differ from ${compare}`);
}
process.exit(errs.length ? 1 : 0);
