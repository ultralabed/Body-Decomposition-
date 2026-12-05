// Accessibility audit in headless Chromium: unnamed buttons and links,
// text contrast in both themes, and whether Tab reaches the main controls.
//
//   node tools/test/a11y.mjs          # prints findings, exit code 1 if any
//
// Contrast is measured against the nearest solid background behind the text;
// text drawn over the 3D canvas or a see-through panel is measured against
// the panel colour, so treat those numbers as estimates.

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
const base = `http://127.0.0.1:${server.address().port}/index.html`;

const browser = await chromium.launch();
const findings = [];

// Runs in the page: collect problems in what is currently on screen.
const audit = () => {
  const out = { unnamed: [], contrast: [] };
  const visible = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('[hidden]'); };
  for (const el of document.querySelectorAll('button, a[href], [role="switch"], input, select, textarea')) {
    if (!visible(el)) continue;
    const name = (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || el.getAttribute('placeholder') || '').trim();
    const labelled = el.labels?.length || el.getAttribute('aria-labelledby');
    if (!name && !labelled) out.unnamed.push(el.outerHTML.slice(0, 110));
  }
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
  const lum = ({ r, g, b }) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const blend = (top, bottom) => ({ r: top.r * top.a + bottom.r * (1 - top.a), g: top.g * top.a + bottom.g * (1 - top.a), b: top.b * top.a + bottom.b * (1 - top.a), a: 1 });
  const bgOf = (el) => {
    const layers = [];
    for (let n = el; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c && c.a > 0) { layers.push(c); if (c.a >= 0.99) break; } }
    let bg = parse(getComputedStyle(document.body).backgroundColor) || { r: 255, g: 255, b: 255, a: 1 };
    if (bg.a < 1) bg = { r: 255, g: 255, b: 255, a: 1 };
    for (const c of layers.reverse()) bg = blend(c, bg);
    return bg;
  };
  const seen = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = walker.currentNode; const el = t.parentElement;
    if (!el || !t.textContent.trim() || !visible(el) || el.closest('svg, script, style, .label3d, #loading, .sr-only')) continue;
    if (seen.has(el)) continue; seen.add(el);
    const cs = getComputedStyle(el); const fg = parse(cs.color); if (!fg) continue;
    const bg = bgOf(el); const col = blend(fg, bg);
    const L1 = lum(col), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const size = parseFloat(cs.fontSize), bold = Number(cs.fontWeight) >= 700;
    const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
    if (ratio < need && !el.closest(':disabled, [disabled]')) out.contrast.push(`${ratio.toFixed(2)} < ${need}  "${t.textContent.trim().slice(0, 30)}"  (${el.tagName.toLowerCase()}.${[...el.classList].join('.')} ${size}px)`);
  }
  return out;
};

async function run(theme, lang) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.addInitScript((th) => { try { localStorage.setItem('bd.seenHelp', 'true'); localStorage.setItem('bd.theme', JSON.stringify(th)); } catch { /* ignore */ } }, theme);
  await page.goto(`${base}?lang=${lang}`);
  await page.waitForFunction('window.__bd && window.__bd.app.ready', null, { timeout: 120000 });
  await page.waitForTimeout(600);
  const collect = async (where) => {
    const r = await page.evaluate(audit);
    for (const u of r.unnamed) findings.push(`[${theme}/${lang}] ${where}: unnamed control ${u}`);
    for (const c of r.contrast) findings.push(`[${theme}/${lang}] ${where}: low contrast ${c}`);
  };
  for (const tab of ['layers', 'regions', 'groups', 'motions', 'massage', 'quiz', 'tools']) {
    if ((await page.getAttribute(`[data-tab="${tab}"]`, 'aria-pressed')) !== 'true') await page.click(`[data-tab="${tab}"]`);
    await page.waitForTimeout(200); await collect(tab);
  }
  // the list of common conditions in the Groups panel, before and after picking one
  await page.click('[data-tab="groups"]'); await page.waitForTimeout(200);
  if (await page.evaluate(() => document.querySelector('#sheet').hidden)) { await page.click('[data-tab="groups"]'); await page.waitForTimeout(200); }
  await page.click('#sheet-body [data-act="gview"][data-v="cond"]'); await page.waitForTimeout(200); await collect('conditions list');
  await page.click('#sheet-body [data-act="cond"]'); await page.waitForTimeout(600); await collect('conditions list, one picked');
  await page.click('[data-act="showall"]'); await page.waitForTimeout(300);
  // the massage gun tab: a zone opened, the helper's words, a sore area picked, a day of the plan ticked
  await page.click('[data-tab="massage"]'); await page.waitForTimeout(200);
  if (await page.evaluate(() => document.querySelector('#sheet').hidden)) { await page.click('[data-tab="massage"]'); await page.waitForTimeout(200); }
  const inPanel = async (sel, ms = 250) => { await page.evaluate((q) => document.querySelector('#sheet-body ' + q).click(), sel); await page.waitForTimeout(ms); };
  await inPanel('[data-act="mzview"][data-v="zones"]'); await inPanel('[data-act="mz"][data-id="calf"]', 700); await collect('massage zone');
  await inPanel('[data-act="mz-timer"]'); await collect('massage zone, countdown running'); await inPanel('[data-act="mz-timer"]');
  await inPanel('[data-act="mwho"][data-v="partner"]'); await collect('massage zone, helper');
  await inPanel('[data-act="mzview"][data-v="sore"]'); await inPanel('[data-act="mpick"][data-id="neck"]', 700); await collect('massage: sore area picked');
  await inPanel('[data-act="mzview"][data-v="plan"]'); await inPanel('[data-act="mdone"][data-i="0"]'); await collect('massage plan, a day ticked');
  await inPanel('[data-act="mdone"][data-i="0"]'); await inPanel('[data-act="mwho"][data-v="self"]');
  await page.click('[data-act="showall"]'); await page.waitForTimeout(300);
  // the search box: its example words when empty, then one search for each kind of row
  await page.click('#q'); await page.waitForTimeout(250); await collect('search examples');
  for (const q of ['squat', 'stretch', 'wrist', 'c5', 'quiz', 'shoulder flexion', 'asis', 'femoral artery', 'tennis elbow']) { await page.fill('#q', q); await page.waitForTimeout(250); await collect(`search "${q}"`); }
  await page.click('#results .res[data-cond]'); await page.waitForTimeout(800); await collect('condition note');
  await page.fill('#q', 'biceps'); await page.waitForTimeout(250); await collect('search results');
  await page.click('#results .res[data-key]'); await page.waitForTimeout(800); await collect('info card');
  await page.click('#selbar [data-act="train"]'); await page.waitForTimeout(300); await collect('train view');
  // keyboard: Tab from the start must reach the search box, the main tabs and the peel buttons
  await page.keyboard.press('Escape'); await page.click('body', { position: { x: 5, y: 5 } }).catch(() => {});
  await page.evaluate(() => document.activeElement?.blur());
  const reached = new Set();
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab');
    const id = await page.evaluate(() => { const a = document.activeElement; return a?.id || a?.dataset?.tab || a?.dataset?.peel !== undefined && 'peel' || a?.tagName; });
    if (id) reached.add(String(id));
  }
  for (const want of ['q', 'layers', 'quiz', 'peel']) if (!reached.has(want)) findings.push(`[${theme}/${lang}] keyboard: Tab never reaches ${want}`);
  await page.close();
}

try {
  await run('light', 'zh');
  await run('dark', 'en');
} finally {
  await browser.close();
  server.close();
}
const unique = [...new Set(findings)];
console.log(unique.length ? unique.join('\n') : 'no findings');
console.log(`\n${unique.length} findings`);
process.exit(unique.length ? 1 : 0);
