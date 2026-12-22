// End-to-end smoke test: serves the site, opens it in headless Chromium
// (Playwright) and checks the main features. Exit code 0 = all passed.
//
//   node tools/test/smoke.mjs            # test the working folder
//   node tools/test/smoke.mjs --shots    # also save screenshots to tools/test/shots/
//
// Needs Playwright with Chromium (pre-installed in the cloud sessions;
// elsewhere: npm i -g playwright && npx playwright install chromium).

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const shotsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'shots');
const wantShots = process.argv.includes('--shots');

// ---------------------------------------------------------------- server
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

// ---------------------------------------------------------------- harness
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
const browser = await chromium.launch();

async function open(device, lang) {
  const ctx = await browser.newContext(device === 'phone'
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall|youtube|ERR_|Failed to load resource/i.test(m.text())) page.errors.push('console: ' + m.text()); });
  await page.addInitScript(() => { try { localStorage.setItem('bd.seenHelp', 'true'); } catch { /* ignore */ } });
  await page.goto(`${base}?lang=${lang}`);
  await page.waitForFunction('window.__bd && window.__bd.app.ready', null, { timeout: 120000 });
  await page.waitForTimeout(800);
  page.tapOrClick = (sel) => (device === 'phone' ? page.tap(sel) : page.click(sel));
  page.shot = async (name) => { if (wantShots) { fs.mkdirSync(shotsDir, { recursive: true }); await page.screenshot({ path: path.join(shotsDir, name + '.png') }); } };
  return page;
}
const pick = async (page, q) => { await page.fill('#q', q); await page.waitForTimeout(250); await page.tapOrClick('#results .res[data-key]'); await page.waitForTimeout(900); };

try {
  // ---------- desktop, English: engine-level checks
  const p = await open('desktop', 'en');
  const counts = await p.evaluate(() => ({ parts: __bd.app.parts.length, keys: __bd.app.byKey.size }));
  check('model loads', counts.parts > 900, `${counts.parts} meshes, ${counts.keys} structures`);

  const motions = await p.evaluate(async () => {
    const cat = await import('./js/catalog.js'); const motion = await import('./js/motion.js');
    const bad = [];
    for (const c of cat.MOTIONS) for (const m of c.items) {
      const sides = c.both ? ['R', 'L'] : ['R'];
      const rig = motion.startMotion(m, sides);
      motion.setMotionT(1);
      for (const [part] of rig.affected) { const a = part.mesh.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 97) if (!Number.isFinite(a[i])) { bad.push(m.id + ' NaN'); break; } }
      if (!motion.motionMuscles(m, sides, c.both).prime.length) bad.push(m.id + ' no prime movers');
      motion.stopMotion();
    }
    return { n: cat.MOTIONS.reduce((s, c) => s + c.items.length, 0), bad };
  });
  check('every joint movement runs', !motions.bad.length, `${motions.n} movements${motions.bad.length ? '; ' + motions.bad.join(', ') : ''}`);

  // Exploded view: the camera stays on what it was looking at when the parts move
  // (found by tools/test/modes.mjs --effect explode: it was left on empty space).
  const ex = await p.evaluate(() => {
    const b = __bd, a = b.app;
    b.setExplode(0.6);
    const part = a.parts.filter((x) => x.shown).sort((x, y) => y.center.y - x.center.y)[0]; // the top of the head
    a.controls.target.copy(part.center).add(part.mesh.position);
    a.camera.position.copy(a.controls.target); a.camera.position.z += 0.6; a.controls.update();
    const moved = part.mesh.position.length();
    b.setExplode(0);
    const out = { moved: +moved.toFixed(2), off: +a.controls.target.distanceTo(part.center).toFixed(3), dist: +a.camera.position.distanceTo(a.controls.target).toFixed(2) };
    b.resetView();
    return out;
  });
  await p.waitForTimeout(900);
  // The same while the camera is still flying to the spread-out part.
  await p.evaluate(() => {
    const b = __bd, a = b.app;
    b.setExplode(0.6);
    const part = a.parts.filter((x) => x.shown).sort((x, y) => y.center.y - x.center.y)[0];
    const to = part.center.clone().add(part.mesh.position), from = to.clone(); from.z += 0.6;
    b.flyTo(from, to, 500);
    b.setExplode(0);
  });
  await p.waitForTimeout(1200);
  ex.flying = await p.evaluate(() => { const a = __bd.app; const part = a.parts.filter((x) => x.shown).sort((x, y) => y.center.y - x.center.y)[0]; const off = +a.controls.target.distanceTo(part.center).toFixed(3); __bd.resetView(); return off; });
  await p.waitForTimeout(900);
  check('exploded view: the camera follows what it was looking at', ex.moved > 0.3 && ex.off < 0.01 && Math.abs(ex.dist - 0.6) < 0.02 && ex.flying < 0.01, JSON.stringify(ex));

  const exercises = await p.evaluate(async () => {
    const { EXERCISES } = await import('./js/catalog.js');
    const guides = await (await fetch('data/guides.json')).json();
    const keys = [...__bd.app.byKey.keys()];
    const bad = [];
    for (const ex of EXERCISES) {
      if (!ex.prime.some((s) => keys.some((k) => new RegExp(s.replace(/^[BO]:/, '')).test(k)))) bad.push(ex.id + ' no muscles');
      const g = guides[ex.id];
      if (!g || !g.steps?.zh?.length || !g.steps?.en?.length) bad.push(ex.id + ' no how-to');
      if (!g?.easier?.zh || !g?.easier?.en || !g?.harder?.zh || !g?.harder?.en) bad.push(ex.id + ' no easier/harder');
    }
    const videos = Object.values(guides).reduce((s, g) => s + (g.videos?.length || 0), 0);
    return { n: EXERCISES.length, videos, bad };
  });
  const stretchData = await p.evaluate(async () => {
    const { STRETCHES } = await import('./js/catalog.js');
    const res = await fetch('data/stretches.json'); if (!res.ok) return { n: STRETCHES.length, bad: ['data/stretches.json missing'] };
    const d = await res.json(); const keys = [...__bd.app.byKey.keys()]; const bad = [];
    for (const st of STRETCHES) {
      if (!st.targets.every((sp) => keys.some((k) => new RegExp(sp).test(k)))) bad.push(st.id + ' target not found');
      if (!d[st.id]?.steps?.zh?.length || !d[st.id]?.steps?.en?.length) bad.push(st.id + ' no how-to');
    }
    return { n: STRETCHES.length, videos: Object.values(d).reduce((s, g) => s + g.videos.length, 0), bad };
  });
  check('every stretch has targets and a how-to', !stretchData.bad.length, `${stretchData.n} stretches, ${stretchData.videos ?? 0} videos${stretchData.bad.length ? '; ' + stretchData.bad.slice(0, 6).join(', ') : ''}`);
  check('every exercise has muscles and a how-to', !exercises.bad.length, `${exercises.n} exercises, ${exercises.videos} videos${exercises.bad.length ? '; ' + exercises.bad.join(', ') : ''}`);

  const tools = await p.evaluate(() => {
    const b = __bd; const part = b.app.parts.find((x) => x.en === 'right rectus femoris');
    b.select([part.id]); b.hideSelected(); const hidden = !part.mesh.visible;
    b.undo(); const back = part.mesh.visible;
    b.select([part.id]); b.isolateSelected(2); const alone = b.app.parts.filter((x) => x.mesh.visible).length;
    b.showAll(); b.select([]);
    return { hidden, back, alone, all: b.app.parts.filter((x) => x.mesh.visible).length };
  });
  check('hide / undo / isolate / show all', tools.hidden && tools.back && tools.alone === 1 && tools.all > 500, JSON.stringify(tools));

  // English UI: walk the panels and collect untranslated strings
  for (const tab of ['layers', 'regions', 'groups', 'motions', 'massage', 'quiz', 'tools']) { await p.click(`[data-tab="${tab}"]`); await p.waitForTimeout(150); }
  // Leaving a joint movement with a peel button must redraw the open panel
  // (found by tools/test/monkey.mjs: the old Left / Right buttons stayed and threw).
  {
    const lv = await p.evaluate(() => __bd.peelLevel());
    await p.click('[data-tab="motions"]'); await p.waitForTimeout(150);
    await p.click('#sheet-body [data-act="motion"]'); await p.waitForTimeout(400);
    const before = await p.locator('#sheet-body [data-act="motion-side"]').count();
    await p.click('#peel [data-peel="4"]'); await p.waitForTimeout(300);
    const stale = await p.locator('#sheet-body [data-act="motion-side"]').count();
    check('leaving a movement with a peel button redraws the panel', before > 0 && stale === 0 && !p.errors.length, `side buttons ${before} -> ${stale}${p.errors.length ? '; ' + p.errors[0] : ''}`);
    await p.click(`#peel [data-peel="${lv < 0 ? 1 : lv}"]`); await p.waitForTimeout(300);
  }
  // "Only the left side" during a movement: the movement ends and the filter shows
  // (it used to do nothing visible: a mode draws both sides itself).
  {
    await p.click('#sheet-body [data-act="motion"]'); await p.waitForTimeout(400);
    await p.click('[data-tab="layers"]'); await p.waitForTimeout(200);
    await p.click('#sheet-body [data-act="side"][data-v="L"]'); await p.waitForTimeout(400);
    const one = await p.evaluate(() => ({ inMode: !document.querySelector('#mode-exit').hidden, side: __bd.app.state.side, right: __bd.app.parts.filter((x) => x.shown && x.side === 'R').length, left: __bd.app.parts.filter((x) => x.shown && x.side === 'L').length }));
    check('one side only during a movement ends the movement and applies', !one.inMode && one.side === 'L' && one.right === 0 && one.left > 100, JSON.stringify(one));
    await p.click('#sheet-body [data-act="side"][data-v="all"]'); await p.waitForTimeout(300);
  }
  await pick(p, 'gluteus medius');
  await p.click('#selbar [data-act="train"]'); await p.waitForTimeout(300);
  const train = await p.evaluate(() => ({ title: document.querySelector('#sheet-body .info h3')?.textContent, direct: document.querySelectorAll('#sheet-body .card-btn.role-prime').length }));
  await p.click('#q'); await p.waitForTimeout(250);
  const recent = await p.evaluate(() => ({ head: document.querySelector('#results .res-head')?.textContent || '', first: document.querySelector('#results .res b')?.textContent || '' }));
  check('search box lists recently viewed', /Recently viewed/.test(recent.head) && /Gluteus medius/i.test(recent.first), `${recent.head}: ${recent.first}`);
  await p.keyboard.press('Escape');
  const spoken = await p.evaluate(() => document.querySelector('#sr-status')?.textContent || '');
  check('screen readers hear the selection', /Gluteus medius/.test(spoken), spoken.slice(0, 80));
  check('Train view lists exercises for a muscle', train.direct > 0, `${train.title}: ${train.direct} direct exercises`);
  await p.click('#sheet-body [data-act="stretch"]'); await p.waitForTimeout(700);
  const stretch = await p.evaluate(() => ({ name: document.querySelector('.stretch.open b')?.textContent, steps: document.querySelectorAll('.stretch.open ol.steps li').length }));
  check('Train view opens a stretch with steps', stretch.steps >= 3, `${stretch.name}: ${stretch.steps} steps`);
  await p.shot('desktop-en-stretch');
  await p.click('#sheet-body .card-btn[data-act="exercise"]'); await p.waitForTimeout(900);
  await p.click('[data-act="ex-view"][data-v="guide"]'); await p.waitForTimeout(500);
  const guide = await p.evaluate(() => ({ steps: document.querySelectorAll('ol.steps li').length, videos: document.querySelectorAll('.video-row').length, levels: document.querySelectorAll('.note.level').length }));
  check('exercise how-to, easier/harder versions and videos show', guide.steps >= 3 && guide.videos > 0 && guide.levels === 2, JSON.stringify(guide));
  await p.shot('desktop-en-guide');
  await p.click('#q'); await p.waitForTimeout(250);
  const recentEx = await p.evaluate(() => { const r = document.querySelector('#results .res'); return { ex: r?.dataset.ex || '', name: r?.querySelector('b')?.textContent || '' }; });
  check('recently viewed includes exercises', !!recentEx.ex, `${recentEx.name} (${recentEx.ex})`);
  await p.click('#results .res[data-ex]'); await p.waitForTimeout(800);
  check('recently viewed exercise reopens', (await p.evaluate(() => document.querySelector('#sheet-body .info h3')?.textContent || '')) === recentEx.name);
  // home exercise sheet: add this exercise, then print view and copy text
  await p.click('[data-act="sheet-toggle"]'); await p.waitForTimeout(200);
  await p.evaluate(() => { window.print = () => { window.__printed = true; }; });
  if ((await p.getAttribute('[data-tab="tools"]', 'aria-pressed')) !== 'true') await p.click('[data-tab="tools"]');
  await p.waitForTimeout(300);
  const listed = await p.evaluate(() => [...document.querySelectorAll('#sheet-body .saved')].filter((r) => r.querySelector('[data-act="sheet-toggle"]')).length);
  await p.click('[data-act="sheet-print"]'); await p.waitForTimeout(500);
  const printed = await p.evaluate(() => ({ called: !!window.__printed, steps: document.querySelectorAll('#print-sheet ol li').length, title: document.querySelector('#print-sheet h2')?.textContent || '' }));
  check('home exercise sheet: list and print view', listed === 1 && printed.called && printed.steps >= 3, `${listed} item; print: ${printed.title} (${printed.steps} steps)`);
  await p.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (u) => { window.__copied = u; } }, configurable: true }); });
  await p.click('[data-act="sheet-copy"]'); await p.waitForTimeout(500);
  const copied = await p.evaluate(() => window.__copied || '');
  // the copied text names the exercise, lists its steps and gives a link that opens straight on it
  check('home exercise sheet: copy text', copied.includes(recentEx.name) && /\n {3}1\) /.test(copied) && copied.includes(`#ex=${recentEx.ex}&lang=en`), `${copied.length} characters; ${copied.split('\n').filter((l) => /#ex=/.test(l)).join(' ').trim().slice(0, 120)}`);
  await p.evaluate(() => document.querySelector('.modal')?.remove());
  const missing = await p.evaluate('[...(globalThis.__i18nMissing || [])]');
  check('no missing English strings', !missing.length, missing.slice(0, 8).join(' | '));
  // quiz: nerve and action questions
  for (const kind of ['nerve', 'action']) {
    if (await p.isVisible('#mode-exit')) { await p.click('#mode-exit'); await p.waitForTimeout(200); }
    if ((await p.getAttribute('[data-tab="quiz"]', 'aria-pressed')) !== 'true') { await p.click('[data-tab="quiz"]'); await p.waitForTimeout(200); }
    await p.click('[data-act="quiz-set"][data-k="scope"][data-v="mall"]');
    await p.click(`[data-act="quiz-set"][data-k="kind"][data-v="${kind}"]`);
    await p.click('[data-act="quiz-set"][data-k="n"][data-v="5"]');
    const poolText = await p.evaluate(() => document.querySelector('#sheet-body p.hint[style]')?.textContent || '');
    await p.click('[data-act="quiz-start"]'); await p.waitForTimeout(900);
    const q = await p.evaluate(() => ({ text: document.querySelector('.quiz-q')?.childNodes[0]?.textContent, opts: document.querySelectorAll('[data-act="quiz-opt"]').length }));
    if (!q.opts) {
      // Intermittent (seen twice): no answer buttons. Keep what the panel showed.
      await p.waitForSelector('[data-act="quiz-opt"]', { timeout: 5000 }).catch(async () => {
        const seen = await p.evaluate(() => `mode-exit ${!!document.querySelector('#mode-exit:not([hidden])')}; quiz tab ${document.querySelector('[data-tab="quiz"]')?.getAttribute('aria-pressed')}; toast "${document.querySelector('#toast')?.textContent || ''}"; panel "${(document.querySelector('#sheet-body')?.textContent || '').replace(/\s+/g, ' ').slice(0, 160)}"`);
        throw new Error(`quiz ${kind}: no answer buttons. ${seen}; page errors: ${p.errors.join(' | ') || 'none'}`);
      });
    }
    await p.click('[data-act="quiz-opt"]'); await p.waitForTimeout(300);
    const verdict = await p.evaluate(() => document.querySelector('.feedback')?.textContent || '');
    check(`quiz: ${kind} questions`, q.opts === 4 && verdict.length > 0, `${poolText.trim()} | "${q.text}" → ${verdict}`);
    await p.shot(`desktop-en-quiz-${kind}`);
  }
  // The service worker must start AND fill its cache (a broken sw.js can
  // still start but cache nothing).
  const sw = await p.evaluate(async () => {
    const until = Date.now() + 20000;
    await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(r, 15000))]);
    while (Date.now() < until) {
      const keys = (await caches.keys()).filter((k) => k.startsWith('body-decomposition-'));
      if (keys.length) { const n = (await (await caches.open(keys[0])).keys()).length; if (n >= 10) return { ok: true, info: `${keys[0]}: ${n} files cached` }; }
      await new Promise((r) => setTimeout(r, 500));
    }
    return { ok: false, info: 'nothing was cached' };
  });
  check('offline cache fills', sw.ok, sw.info);
  await p.evaluate(() => { const e = new Event('beforeinstallprompt'); e.prompt = () => { window.__prompted = true; }; e.userChoice = Promise.resolve({ outcome: 'dismissed' }); window.dispatchEvent(e); });
  if ((await p.getAttribute('[data-tab="tools"]', 'aria-pressed')) !== 'true') await p.click('[data-tab="tools"]');
  await p.waitForTimeout(200);
  const hasInstall = await p.isVisible('[data-act="install"]');
  if (hasInstall) { await p.click('[data-act="install"]'); await p.waitForTimeout(200); }
  check('install button shows and prompts', hasInstall && await p.evaluate('!!window.__prompted'));
  // flashcards
  if (await p.isVisible('#mode-exit')) { await p.click('#mode-exit'); await p.waitForTimeout(200); }
  if ((await p.getAttribute('[data-tab="quiz"]', 'aria-pressed')) !== 'true') { await p.click('[data-tab="quiz"]'); await p.waitForTimeout(200); }
  await p.click('[data-act="quiz-set"][data-k="kind"][data-v="card"]');
  await p.click('[data-act="quiz-start"]'); await p.waitForTimeout(800);
  await p.click('[data-act="quiz-flip"]'); await p.waitForTimeout(200);
  const card = await p.evaluate(() => ({ name: document.querySelector('.quiz-q')?.childNodes[0]?.textContent || '', facts: document.querySelectorAll('#sheet-body dl.facts dt').length }));
  await p.click('[data-act="quiz-know"][data-v="0"]'); await p.waitForTimeout(400);
  const nextQ = await p.evaluate(() => document.querySelector('.quiz-bar span')?.textContent || '');
  check('quiz: flashcards flip and move on', card.facts >= 2 && /2/.test(nextQ), `${card.name}: ${card.facts} facts; ${nextQ}`);
  if (await p.isVisible('#mode-exit')) { await p.click('#mode-exit'); await p.waitForTimeout(200); }
  // quiz: bony landmarks (a dot on a bone, pick its name)
  if (await p.isVisible('#mode-exit')) { await p.click('#mode-exit'); await p.waitForTimeout(200); }
  if ((await p.getAttribute('[data-tab="quiz"]', 'aria-pressed')) !== 'true') { await p.click('[data-tab="quiz"]'); await p.waitForTimeout(200); }
  await p.click('[data-act="quiz-set"][data-k="kind"][data-v="landmark"]');
  await p.waitForFunction(() => /\b[1-9]\d*\b/.test(document.querySelector('#sheet-body p.hint[style]')?.textContent || ''), null, { timeout: 10000 }).catch(() => {});
  await p.click('[data-act="quiz-start"]'); await p.waitForTimeout(900);
  const lq = await p.evaluate(() => ({ q: document.querySelector('.quiz-q')?.childNodes[0]?.textContent || '', opts: document.querySelectorAll('[data-act="quiz-opt"]').length, dot: [...document.querySelectorAll('.label3d[data-cls="lm"]')].find((x) => !x.hidden)?.textContent || '' }));
  await p.click('[data-act="quiz-opt"]'); await p.waitForTimeout(300);
  const lqa = await p.evaluate(() => ({ verdict: document.querySelector('.feedback')?.textContent || '', dot: [...document.querySelectorAll('.label3d[data-cls="lm"]')].find((x) => !x.hidden)?.textContent || '' }));
  check('quiz: bony landmarks', lq.opts === 4 && lq.dot === '?' && lqa.verdict && lqa.dot.length > 1, `"${lq.q}" dot "${lq.dot}" → ${lqa.verdict}; dot now "${lqa.dot}"`);
  await p.shot('desktop-en-quiz-landmark');
  // Groups > by root: the root card (skin point, key movement, reflex)
  if (await p.isVisible('#mode-exit')) { await p.click('#mode-exit'); await p.waitForTimeout(200); }
  if ((await p.getAttribute('[data-tab="groups"]', 'aria-pressed')) !== 'true') { await p.click('[data-tab="groups"]'); await p.waitForTimeout(300); }
  await p.click('[data-act="gview"][data-v="root"]'); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('[data-act="root"][data-id="L4"]')?.click()); await p.waitForTimeout(600);
  const rootCard = await p.evaluate(() => document.querySelector('.root-card')?.innerText.replace(/\n+/g, ' | ') || '');
  const rootDot = await p.evaluate(() => [...document.querySelectorAll('.label3d[data-cls="lm"]')].filter((x) => !x.hidden).map((x) => x.textContent).join(','));
  check('root card shows skin point, key movement and reflex', /L4/.test(rootCard) && /Medial malleolus/.test(rootCard) && /Knee jerk/.test(rootCard) && /Tibialis anterior/i.test(rootCard) && /L4 skin point/.test(rootDot), `${rootCard.slice(0, 90)}… dot "${rootDot}"`);
  await p.click('[data-act="gview"][data-v="func"]').catch(() => {});
  // Tools > What's new takes you to a feature
  if (await p.isVisible('#mode-exit')) { await p.click('#mode-exit'); await p.waitForTimeout(200); }
  if ((await p.getAttribute('[data-tab="tools"]', 'aria-pressed')) !== 'true') { await p.click('[data-tab="tools"]'); await p.waitForTimeout(300); }
  const newShort = await p.evaluate(() => document.querySelectorAll('[data-act="new-go"]').length);
  await p.click('[data-act="new-toggle"]'); await p.waitForTimeout(200);
  const newRows = await p.evaluate(() => document.querySelectorAll('[data-act="new-go"]').length);
  const newFirst = await p.evaluate(() => document.querySelector('[data-act="new-go"]')?.dataset.id || '');
  // the first row opens the newest common condition in the conditions list
  await p.click('[data-act="new-go"][data-id="cond4"]'); await p.waitForTimeout(600);
  const newCond = await p.evaluate(() => ({ tab: document.querySelector('#tabs [aria-pressed="true"]')?.dataset.tab || '', view: document.querySelector('#sheet-body [data-act="gview"][aria-pressed="true"]')?.dataset.v || '', lit: window.__bd.selectedParts().some((x) => x.key === 'medial meniscus') }));
  await p.click('[data-tab="tools"]'); await p.waitForTimeout(300);
  // the next row puts an everyday phrase in the search box and shows what it finds
  await p.click('[data-act="new-go"][data-id="sorewords"]'); await p.waitForTimeout(500);
  const newWords = await p.evaluate(() => ({ q: document.querySelector('#q').value, focus: document.activeElement?.id || '', row: document.querySelector('#results .res')?.dataset.mpick || '' }));
  await p.fill('#q', ''); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  await p.click('[data-tab="tools"]'); await p.waitForTimeout(300);
  if (await p.evaluate(() => !document.querySelector('[data-act="new-go"][data-id="mvoice"]'))) { await p.click('[data-act="new-toggle"]'); await p.waitForTimeout(200); }
  await p.click('[data-act="new-go"][data-id="mvoice"]'); await p.waitForTimeout(400);
  const newVoice = await p.evaluate(() => ({ act: document.activeElement?.dataset?.act || '', view: document.querySelector('#sheet-body [data-act="mzview"][aria-pressed="true"]')?.dataset.v || '' }));
  await p.click('[data-tab="tools"]'); await p.waitForTimeout(300);
  if (await p.evaluate(() => !document.querySelector('[data-act="new-go"][data-id="massrun"]'))) { await p.click('[data-act="new-toggle"]'); await p.waitForTimeout(200); }
  await p.click('[data-act="new-go"][data-id="massrun"]'); await p.waitForTimeout(400);
  const newPlan = await p.evaluate(() => ({ tab: document.querySelector('[data-tab="massage"]').getAttribute('aria-pressed'), view: document.querySelector('#sheet-body [data-act="mzview"][aria-pressed="true"]')?.dataset.v || '', run: !!document.querySelector('#sheet-body [data-act="mday-run"]') }));
  await p.evaluate(() => document.querySelector('#sheet-body [data-act="mzview"][data-v="how"]')?.click()); // as a fresh start: later checks open the tab on "Basics"
  await p.click('[data-tab="tools"]'); await p.waitForTimeout(300);
  if (await p.evaluate(() => !document.querySelector('[data-act="new-go"][data-id="palp"]'))) { await p.click('[data-act="new-toggle"]'); await p.waitForTimeout(200); }
  await p.click('[data-act="new-go"][data-id="palp"]'); await p.waitForTimeout(500);
  const newKind = await p.evaluate(() => document.querySelector('[data-k="kind"][aria-pressed="true"]')?.textContent || '');
  check("Tools: What's new opens a feature", newShort === 2 && newRows >= 5 && /Feel and guess/.test(newKind) && newFirst === 'cond4' && newCond.tab === 'groups' && newCond.view === 'cond' && newCond.lit && newWords.q === 'tight neck' && newWords.focus === 'q' && newWords.row === 'neck' && newVoice.act === 'mvoice' && newVoice.view === 'plan' && newPlan.tab === 'true' && newPlan.view === 'plan' && newPlan.run, `${newRows} rows, the first "${newFirst}" (opens ${newCond.tab}/${newCond.view}, meniscus lit ${newCond.lit}) (search box "${newWords.q}", focus on ${newWords.focus}, first row ${newWords.row}) (focus on ${newVoice.act} in the ${newVoice.view} view), then the timer row" opens the massage tab: ${newPlan.tab}, view ${newPlan.view}, day buttons: ${newPlan.run}; quiz kind now "${newKind}"`);
  // quiz: feel and guess (masked how-to-feel sentence, pick the muscle)
  if (await p.isVisible('#mode-exit')) { await p.click('#mode-exit'); await p.waitForTimeout(200); }
  if ((await p.getAttribute('[data-tab="quiz"]', 'aria-pressed')) !== 'true') { await p.click('[data-tab="quiz"]'); await p.waitForTimeout(200); }
  await p.click('[data-act="quiz-set"][data-k="scope"][data-v="all"]').catch(() => {});
  await p.click('[data-act="quiz-set"][data-k="kind"][data-v="palp"]'); await p.waitForTimeout(300);
  await p.click('[data-act="quiz-start"]'); await p.waitForTimeout(900);
  const pq = await p.evaluate(() => ({ how: document.querySelector('#sheet-body p.note')?.textContent || '', opts: document.querySelectorAll('[data-act="quiz-opt"]').length }));
  await p.click('[data-act="quiz-opt"]'); await p.waitForTimeout(300);
  const pqa = await p.evaluate(() => ({ verdict: document.querySelector('.feedback')?.textContent || '', right: document.querySelectorAll('.choice.right').length }));
  check('quiz: feel and guess the muscle', pq.opts === 4 && pq.how.length > 30 && pqa.verdict && pqa.right === 1, `${pq.how.slice(0, 60)}… → ${pqa.verdict}`);
  // quiz: which root does this key movement test
  if (await p.isVisible('#mode-exit')) { await p.click('#mode-exit'); await p.waitForTimeout(200); }
  if ((await p.getAttribute('[data-tab="quiz"]', 'aria-pressed')) !== 'true') { await p.click('[data-tab="quiz"]'); await p.waitForTimeout(200); }
  await p.click('[data-act="quiz-set"][data-k="kind"][data-v="root"]'); await p.waitForTimeout(300);
  await p.click('[data-act="quiz-start"]'); await p.waitForTimeout(900);
  const rq = await p.evaluate(() => ({ q: document.querySelector('.quiz-q')?.innerText.replace(/\n+/g, ' | ') || '', opts: [...document.querySelectorAll('[data-act="quiz-opt"]')].map((x) => x.textContent).join(' '), lit: window.__bd.app.parts.filter((x) => x.shown && x.mesh.material.emissive.getHex() !== 0).length }));
  await p.click('[data-act="quiz-opt"]'); await p.waitForTimeout(300);
  const rqa = await p.evaluate(() => ({ verdict: document.querySelector('.feedback')?.textContent || '', hint: [...document.querySelectorAll('#sheet-body p.hint')].map((x) => x.textContent).find((x) => /Skin point/.test(x)) || '' }));
  check('quiz: which root a key movement tests', /Which spinal root/.test(rq.q) && rq.opts.split(' ').length === 4 && rq.lit > 0 && rqa.verdict && rqa.hint, `${rq.q.slice(0, 80)} [${rq.opts}] → ${rqa.verdict}; ${rqa.hint.slice(0, 50)}`);
  // quiz: which muscle attaches at this landmark
  if (await p.isVisible('#mode-exit')) { await p.click('#mode-exit'); await p.waitForTimeout(200); }
  if ((await p.getAttribute('[data-tab="quiz"]', 'aria-pressed')) !== 'true') { await p.click('[data-tab="quiz"]'); await p.waitForTimeout(200); }
  await p.click('[data-act="quiz-set"][data-k="kind"][data-v="attach"]'); await p.waitForTimeout(300);
  await p.click('[data-act="quiz-start"]'); await p.waitForTimeout(900);
  const aq = await p.evaluate(() => ({ q: document.querySelector('.quiz-q')?.childNodes[0]?.textContent || '', opts: document.querySelectorAll('[data-act="quiz-opt"]').length, dot: [...document.querySelectorAll('.label3d[data-cls="lm"]')].find((x) => !x.hidden)?.textContent || '' }));
  await p.click('[data-act="quiz-opt"]'); await p.waitForTimeout(300);
  const aqa = await p.evaluate(() => ({ verdict: document.querySelector('.feedback')?.textContent || '', right: document.querySelectorAll('.choice.right').length, hint: [...document.querySelectorAll('#sheet-body p.hint')].map((x) => x.textContent).find((x) => /Attached here/.test(x)) || '' }));
  check('quiz: which muscle attaches at a landmark', aq.opts === 4 && /attaches at/.test(aq.q) && aq.dot.length > 1 && aqa.verdict && aqa.right >= 1 && aqa.hint, `"${aq.q}" → ${aqa.verdict}; ${aqa.hint.slice(0, 60)}`);
  // quiz: tap the landmark on the bone
  if (await p.isVisible('#mode-exit')) { await p.click('#mode-exit'); await p.waitForTimeout(200); }
  if ((await p.getAttribute('[data-tab="quiz"]', 'aria-pressed')) !== 'true') { await p.click('[data-tab="quiz"]'); await p.waitForTimeout(200); }
  await p.click('[data-act="quiz-set"][data-k="kind"][data-v="spot"]');
  await p.click('[data-act="quiz-start"]'); await p.waitForTimeout(1000);
  const sq = await p.evaluate(() => document.querySelector('.quiz-q')?.childNodes[0]?.textContent || '');
  // Tap the asked bone (the only pickable one): try its vertices nearest the camera until one lands.
  const spots = await p.evaluate(async () => {
    const THREE = await import('./vendor/three.module.min.js'), b = window.__bd;
    const bone = b.app.parts.find((x) => x.sys === 'bone' && x.mesh.visible && x.mesh.material.opacity === 1);
    if (!bone) return [];
    const a = bone.mesh.geometry.attributes.position.array, out = [], v = new THREE.Vector3();
    const step = 3 * Math.max(1, Math.floor(a.length / 3 / 60)); // about 60 samples, also on a small bone
    for (let i = 0; i < a.length && out.length < 60; i += step) { v.set(a[i], a[i + 1], a[i + 2]).add(bone.mesh.position); const s = b.toScreen(v); if (s && s.x > 0 && s.y > 0 && s.x < innerWidth && s.y < innerHeight) out.push(s); }
    return out;
  });
  let sa = { verdict: '', marks: 0 };
  for (const pt of spots) {
    if (await p.isVisible('.feedback')) break;
    await p.mouse.click(pt.x, pt.y); await p.waitForTimeout(250);
    sa = await p.evaluate(() => ({ verdict: document.querySelector('.feedback')?.textContent || '', marks: [...document.querySelectorAll('.label3d')].filter((x) => !x.hidden && /lm|good|warn/.test(x.dataset.cls)).length }));
  }
  check('quiz: tap the landmark on the bone', /cm/.test(sa.verdict) && sa.marks === 2, `"${sq}" → ${sa.verdict} (${sa.marks} marks, ${spots.length} spots tried at most)`);
  await p.shot('desktop-en-quiz-spot');
  if (await p.isVisible('#mode-exit')) { await p.click('#mode-exit'); await p.waitForTimeout(200); }
  // palpation tour (Regions panel): one landmark after another
  if (await p.isVisible('#mode-exit')) { await p.click('#mode-exit'); await p.waitForTimeout(200); }
  if ((await p.getAttribute('[data-tab="regions"]', 'aria-pressed')) !== 'true') { await p.click('[data-tab="regions"]'); await p.waitForTimeout(300); }
  await p.waitForSelector('[data-act="tour-start"][data-id="knee"]', { timeout: 10000 });
  await p.click('[data-act="tour-start"][data-id="knee"]'); await p.waitForTimeout(900);
  const dotNow = () => p.evaluate(() => [...document.querySelectorAll('.label3d[data-cls="lm"]')].filter((x) => !x.hidden).map((x) => x.textContent).join(','));
  const t1 = { bar: await p.evaluate(() => document.querySelector('.quiz-bar span')?.textContent || ''), dot: await dotNow() };
  await p.click('[data-act="tour-step"][data-d="1"]'); await p.waitForTimeout(700);
  const t2 = { bar: await p.evaluate(() => document.querySelector('.quiz-bar span')?.textContent || ''), dot: await dotNow() };
  await p.shot('desktop-en-tour');
  await p.click('#mode-exit'); await p.waitForTimeout(300);
  const t3 = { dot: await dotNow(), list: await p.isVisible('[data-act="tour-start"]') };
  check('palpation tour steps through landmarks', /1 of \d+/.test(t1.bar) && /2 of/.test(t2.bar) && t1.dot && t2.dot && t1.dot !== t2.dot && !t3.dot && t3.list, `${t1.bar}: ${t1.dot} → ${t2.bar}: ${t2.dot}; after exit dot "${t3.dot}"`);
  // muscle palpation tour: a muscle lit with how to feel it
  if (await p.isVisible('#mode-exit')) { await p.click('#mode-exit'); await p.waitForTimeout(300); }
  if ((await p.getAttribute('[data-tab="regions"]', 'aria-pressed')) !== 'true') { await p.click('[data-tab="regions"]'); await p.waitForTimeout(300); }
  await p.click('[data-act="tour-start"][data-id="m-arm"]').catch(() => {}); await p.waitForTimeout(900);
  const mt = await p.evaluate(() => ({ q: document.querySelector('.quiz-q')?.childNodes[0]?.textContent || '', how: document.querySelector('#sheet-body .quiz-q + p')?.textContent || '', lit: window.__bd.app.parts.filter((x) => x.shown && x.mesh.material.emissive.getHex() !== 0).length }));
  check('muscle palpation tour lights a muscle and says how to feel it', /Biceps/.test(mt.q) && /elbow/.test(mt.how) && mt.lit > 0, `${mt.q}: ${mt.how.slice(0, 50)}… (${mt.lit} lit)`);
  if (await p.isVisible('#mode-exit')) { await p.click('#mode-exit'); await p.waitForTimeout(300); }
  // compare two structures
  await p.evaluate(() => { const b = window.__bd; const a1 = b.app.parts.find((x) => x.en === 'right supraspinatus'); const a2 = b.app.parts.find((x) => x.en === 'right infraspinatus muscle'); b.select([a1.id, a2.id]); });
  await p.evaluate(() => document.querySelector('#selbar [data-act="info"]')?.click());
  await p.waitForTimeout(300);
  const cmp = await p.evaluate(() => ({ cols: document.querySelectorAll('.compare thead th').length, rows: document.querySelectorAll('.compare tbody tr').length, head: [...document.querySelectorAll('.compare thead th')].map((x) => x.childNodes[0]?.textContent || '').join(' | ') }));
  check('compare two muscles side by side', cmp.cols === 3 && cmp.rows === 5, `${cmp.head} (${cmp.rows} rows)`);
  await p.shot('desktop-en-compare');
  // search finds a palpable landmark and marks it on its bone
  await p.click('#q'); await p.fill('#q', 'ASIS'); await p.waitForTimeout(800);
  const lmRes = await p.evaluate(() => { const r = document.querySelector('#results .res[data-lm]'); return { bone: r?.dataset.lm || '', name: r?.querySelector('b')?.textContent || '' }; });
  await p.click('#results .res[data-lm]').catch(() => {}); await p.waitForTimeout(1200);
  const lmHit = await p.evaluate(() => ({ dot: [...document.querySelectorAll('.label3d[data-cls="lm"]')].filter((x) => !x.hidden).map((x) => x.textContent).join(','), card: !!document.querySelector('#sheet-body .landmark') }));
  check('search finds a bony landmark and marks it', lmRes.bone === 'hip bone' && /ASIS/.test(lmHit.dot) && lmHit.card, `"${lmRes.name}" on ${lmRes.bone} → dot "${lmHit.dot}", card ${lmHit.card}`);
  // search finds a muscle group by its everyday name, an everyday bone name, and says what the model lacks
  const find = async (q) => { await p.fill('#q', q); await p.waitForTimeout(350); return p.evaluate(() => { const r = document.querySelector('#results .res'); return { group: !!r?.dataset.mg, name: r?.querySelector('b')?.textContent || '', empty: document.querySelector('#results .res-empty')?.textContent || '' }; }); };
  const sQuads = await find('quads'), sKnee = await find('kneecap'), sArt = await find('femoral artery'), sCuff = await find('rotator cuff');
  await p.click('#results .res[data-mg]').catch(() => {}); await p.waitForTimeout(900);
  const cuffLit = await p.evaluate(() => new Set(window.__bd.selectedParts().map((x) => x.key)).size);
  check('search finds muscle groups and everyday names', sQuads.group && /Quadriceps/.test(sQuads.name) && sKnee.name === 'Patella' && /limbs/.test(sArt.empty) && sCuff.group && cuffLit === 4,
    `quads → ${sQuads.name}; kneecap → ${sKnee.name}; femoral artery → "${sArt.empty.slice(0, 40)}…"; rotator cuff lights ${cuffLit}`);
  await p.click('[data-act="show-all"]').catch(() => {}); await p.waitForTimeout(300);
  // ... and a part of the body by its everyday name: the row turns the camera there
  const camAt = () => p.evaluate(() => window.__bd.app.camera.position.toArray().map((v) => v.toFixed(2)).join(','));
  const camBefore = await camAt();
  await p.fill('#q', 'wrist'); await p.waitForTimeout(350);
  const sWrist = await p.evaluate(() => { const r = document.querySelector('#results .res'); return { region: r?.dataset.rg || '', name: r?.querySelector('b')?.textContent || '' }; });
  await p.click('#results .res[data-rg]').catch(() => {}); await p.waitForTimeout(1500);
  const camAfter = await camAt();
  check('search finds a body region and turns the camera to it', sWrist.region === 'hand' && camAfter !== camBefore, `wrist → ${sWrist.name} (${sWrist.region}); camera ${camBefore} → ${camAfter}`);
  await p.evaluate(() => document.querySelector('[data-act="reset"]')?.click()); await p.waitForTimeout(900);
  // ... and exercises, stretches, joint movements and spinal roots
  const firstRow = async (q) => { await p.fill('#q', q); await p.waitForTimeout(350); return p.evaluate(() => { const r = document.querySelector('#results .res'); return r ? Object.keys(r.dataset).filter((k) => k !== 'i')[0] + ':' + r.querySelector('b').textContent : ''; }); };
  const rowSquat = await firstRow('squat'), rowPush = await firstRow('pushup'), rowAbd = await firstRow('shoulder abduction'), rowC5 = await firstRow('c5'), rowPiri = await firstRow('piriformis stretch');
  await p.click('#results .res[data-st]').catch(() => {}); await p.waitForTimeout(900);
  const piriCard = await p.evaluate(() => [...new Set(window.__bd.selectedParts().map((x) => x.key))].join(','));
  await p.fill('#q', 'dorsiflexion'); await p.waitForTimeout(350); await p.click('#results .res[data-mo]').catch(() => {}); await p.waitForTimeout(900);
  const moOn = await p.evaluate(() => ({ exit: !document.querySelector('#mode-exit').hidden, h: document.querySelector('#sheet-body h3')?.textContent || '' }));
  await p.evaluate(() => document.querySelector('#mode-exit')?.click()); await p.waitForTimeout(300);
  // ... and the app's own panels by what they hold
  const rowMyo = await firstRow('myotome');
  await p.click('#results .res[data-panel]').catch(() => {}); await p.waitForTimeout(500);
  const myoOpen = await p.evaluate(() => ({ title: document.querySelector('#sheet-title').textContent, roots: document.querySelectorAll('#sheet-body [data-act="root"]').length }));
  check('search opens a panel by a feature word', /^panel:Groups/.test(rowMyo) && myoOpen.title === 'Groups' && myoOpen.roots > 20, `myotome → ${rowMyo}; panel "${myoOpen.title}" with ${myoOpen.roots} root buttons`);
  // the empty search box offers example words; pressing one searches for it
  await p.fill('#q', ''); await p.click('#q'); await p.waitForTimeout(300);
  const tryN = await p.evaluate(() => document.querySelectorAll('#results [data-try]').length);
  await p.evaluate(() => [...document.querySelectorAll('#results [data-try]')].find((b) => b.textContent === 'squat')?.click()); await p.waitForTimeout(350);
  const tryGot = await p.evaluate(() => ({ q: document.querySelector('#q').value, ex: document.querySelector('#results .res')?.dataset.ex || '' }));
  check('empty search box offers example words', tryN === 10 && tryGot.q === 'squat' && tryGot.ex === 'squat', `${tryN} examples; "squat" → box "${tryGot.q}", first row exercise ${tryGot.ex}`);
  await p.fill('#q', ''); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // arrow keys walk through the rows, Enter opens the one in focus
  await p.click('#q'); await p.fill('#q', 'squat'); await p.waitForTimeout(350);
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown');
  const kbAt = await p.evaluate(() => document.activeElement?.querySelector?.('b')?.textContent || '');
  await p.keyboard.press('ArrowUp'); await p.keyboard.press('ArrowUp');
  const kbBack = await p.evaluate(() => document.activeElement?.id || '');
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.waitForTimeout(900);
  const kbOpen = await p.evaluate(() => document.querySelector('#sheet-body h3')?.textContent || '');
  await p.evaluate(() => document.querySelector('#mode-exit')?.click()); await p.waitForTimeout(300);
  check('search rows can be walked with the arrow keys', kbAt === 'Bulgarian split squat' && kbBack === 'q' && kbOpen === 'Squat', `second row "${kbAt}"; up twice → #${kbBack}; down + Enter opens "${kbOpen}"`);
  // words the way people type them: a plural, a filler word
  const rowSquats = await firstRow('squats'), rowBm = await firstRow('biceps muscle'), rowKp = await firstRow('knee pain'), rowNone = await firstRow('zzzz muscle');
  check('search retries without plurals and filler words', rowSquats === 'ex:Squat' && /^mg:Biceps brachii/.test(rowBm) && rowKp === 'rg:Knee' && rowNone === '', `squats → ${rowSquats}; biceps muscle → ${rowBm}; knee pain → ${rowKp}; zzzz muscle → "${rowNone}"`);
  // a short word must start a word: "acl" is not "supraclavicular", "ear" is not "forearm"
  const rowsFor = async (q) => { await p.fill('#q', q); await p.waitForTimeout(350); return p.evaluate(() => [...document.querySelectorAll('#results .res b')].map((b) => b.textContent).join(' | ')); };
  const rowsAcl = await rowsFor('acl'), rowsEar = await rowsFor('ear');
  check('short search words match whole word starts only', rowsAcl === 'Anterior cruciate ligament | ACL injury' && rowsEar === 'Ear', `acl → ${rowsAcl}; ear → ${rowsEar}`);
  // Common conditions by name: the whole name puts the condition first, a structure's own name keeps
  // the structure first; the row lights up the structures and the Info panel says one sentence and "not a diagnosis".
  {
    const data = await p.evaluate(async () => { const cat = await import('./js/catalog.js'); const bad = []; for (const c of cat.CONDITIONS) for (const k of c.keys) if (!__bd.app.byKey.has(k)) bad.push(c.id + ': ' + k); return { n: cat.CONDITIONS.length, bad, ids: new Set(cat.CONDITIONS.map((c) => c.id)).size }; });
    const first = {};
    for (const q of ['tennis elbow', '網球肘', '五十肩', 'frozen shoulder', 'golfer’s elbow', '媽媽手', 'slipped disc', 'sprained ankle', 'acl', 'achilles', '坐骨神經', 'rotator cuff', 'knee pain']) first[q] = await firstRow(q);
    const wantCond = ['tennis elbow', '網球肘', '五十肩', 'frozen shoulder', 'golfer’s elbow', '媽媽手', 'slipped disc', 'sprained ankle'].filter((q) => !/^cond:/.test(first[q]));
    const wantOther = ['acl', 'achilles', '坐骨神經', 'rotator cuff', 'knee pain'].filter((q) => /^cond:/.test(first[q]) || !first[q]);
    await p.fill('#q', 'tennis elbow'); await p.waitForTimeout(350);
    await p.click('#results .res[data-cond]'); await p.waitForTimeout(900);
    const shown = await p.evaluate(() => ({ sel: __bd.selectedParts().map((x) => x.key), faded: __bd.app.parts.filter((x) => x.user === 1).length, note: document.querySelector('#sheet-body .cond')?.textContent || '', fine: document.querySelector('#sheet-body .cond + .fine')?.textContent || '', open: !document.querySelector('#sheet').hidden }));
    await p.evaluate(() => { __bd.select([__bd.app.parts.find((x) => x.key === 'patella').id]); }); await p.waitForTimeout(400);
    const gone = await p.evaluate(() => !document.querySelector('#sheet-body .cond'));
    await p.click('[data-act="showall"]'); await p.waitForTimeout(400);
    // The same conditions as a list in the Groups panel: 29 rows in 6 groups; picking one keeps the list and puts its sentence on top.
    const areas = await p.evaluate(async () => { const cat = await import('./js/catalog.js'); const ids = cat.CONDITION_AREAS.flatMap((a) => a.ids); return { n: ids.length, unique: new Set(ids).size, unknown: ids.filter((id) => !cat.CONDITIONS.some((c) => c.id === id)), missing: cat.CONDITIONS.filter((c) => !ids.includes(c.id)).map((c) => c.id) }; });
    const panelRow = await firstRow('conditions');
    await p.click('#results .res[data-panel]'); await p.waitForTimeout(400);
    const list = await p.evaluate(() => ({ view: document.querySelector('#sheet-body [data-act="gview"][aria-pressed="true"]')?.dataset.v, rows: document.querySelectorAll('#sheet-body [data-act="cond"]').length, heads: document.querySelectorAll('#sheet-body .h3').length }));
    await p.evaluate(() => document.querySelector('#sheet-body [data-act="cond"][data-id="frozen-shoulder"]').click()); await p.waitForTimeout(900);
    const picked = await p.evaluate(() => ({ sel: __bd.selectedParts().map((x) => x.key), note: document.querySelector('#sheet-body .cond')?.textContent || '', pressed: document.querySelector('#sheet-body [data-act="cond"][aria-pressed="true"]')?.dataset.id || '', rows: document.querySelectorAll('#sheet-body [data-act="cond"]').length, groupsTab: document.querySelector('[data-tab="groups"]').getAttribute('aria-pressed') }));
    await p.click('[data-act="showall"]'); await p.waitForTimeout(400);
    check('common conditions are also a list in the Groups panel', areas.n === data.n && areas.unique === areas.n && !areas.unknown.length && !areas.missing.length && /^panel:/.test(panelRow) && list.view === 'cond' && list.rows === data.n && list.heads === 6
      && picked.sel.includes('glenohumeral ligaments') && /stiff shoulder/.test(picked.note) && picked.pressed === 'frozen-shoulder' && picked.rows === data.n && picked.groupsTab === 'true',
      `"conditions" → ${panelRow}; ${list.rows} rows under ${list.heads} headings${areas.missing.length ? ', NOT IN THE LIST: ' + areas.missing.join(', ') : ''}${areas.unknown.length ? ', UNKNOWN: ' + areas.unknown.join(', ') : ''} | frozen shoulder picked: ${picked.sel.length} parts lit, note "${picked.note.slice(0, 36)}…", row marked ${picked.pressed || 'none'}, list still there: ${picked.rows === data.n}`);
    check('search finds common conditions and lights up the structures involved', data.n >= 25 && data.ids === data.n && !data.bad.length && !wantCond.length && !wantOther.length && shown.sel.includes('extensor carpi radialis brevis') && shown.sel.length === 8 && shown.faded > 500 && /outer side of the elbow/.test(shown.note) && /not a diagnosis/.test(shown.fine) && shown.open && gone,
      `${data.n} conditions${data.bad.length ? ', UNKNOWN STRUCTURES ' + data.bad.join('; ') : ''}${wantCond.length ? ' | no condition row first for: ' + wantCond.join(', ') : ''}${wantOther.length ? ' | condition row wrongly first for: ' + wantOther.join(', ') : ''} | tennis elbow: ${shown.sel.length} parts lit, ${shown.faded} faded, note "${shown.note.slice(0, 40)}…", "${shown.fine.slice(0, 30)}…"; note gone after another pick: ${gone}`);
  }
  // Massage gun: the tables hold together (every structure, stretch and exercise exists; the five days cover each
  // zone once), a zone lights its muscles and says how to do it, the words change between "Myself" and "A helper",
  // "where is it sore" lists zones with the first one marked, and a day of the plan can be ticked off.
  {
    const data = await p.evaluate(async () => {
      const cat = await import('./js/catalog.js');
      const ids = cat.MASSAGE_ZONES.map((z) => z.id), days = cat.MASSAGE_DAYS.flatMap((d) => d.zones), bad = [];
      for (const z of cat.MASSAGE_ZONES) {
        for (const k of z.keys) if (!__bd.app.byKey.has(k)) bad.push(`${z.id}: no structure "${k}"`);
        for (const id of z.st) if (!cat.STRETCHES.some((x) => x.id === id)) bad.push(`${z.id}: no stretch ${id}`);
        for (const id of z.ex) if (!cat.EXERCISES.some((x) => x.id === id)) bad.push(`${z.id}: no exercise ${id}`);
        for (const f of ['name', 'where', 'path', 'self', 'partner', 'avoid']) if (!(z[f]?.[0] && z[f]?.[1])) bad.push(`${z.id}: ${f} lacks a language`);
        if (!(z.sec > 0 && z.sec <= 120)) bad.push(`${z.id}: ${z.sec} seconds`);
        if (!z.st.length || !z.ex.length) bad.push(`${z.id}: nothing to pair it with`);
      }
      const picks = cat.MASSAGE_PICKS.flatMap((g) => g.items);
      for (const x of picks) for (const z of x.zones) if (!ids.includes(z)) bad.push(`${x.id}: no zone ${z}`);
      return { zones: ids.length, unique: new Set(ids).size, days: cat.MASSAGE_DAYS.length, covered: days.length === ids.length && ids.every((i) => days.filter((d) => d === i).length === 1), picks: picks.length, bad };
    });
    const panelRow = await firstRow('massage gun');
    await p.click('#results .res[data-panel]'); await p.waitForTimeout(400);
    const tapIn = async (sel, ms = 300) => { await p.evaluate((q) => document.querySelector('#sheet-body ' + q).click(), sel); await p.waitForTimeout(ms); };
    const how = await p.evaluate(() => ({ tab: document.querySelector('[data-tab="massage"]').getAttribute('aria-pressed'), view: document.querySelector('#sheet-body [data-act="mzview"][aria-pressed="true"]')?.dataset.v, steps: document.querySelectorAll('#sheet-body ol.steps li').length, never: /Never use it here/.test(document.querySelector('#sheet-body').textContent), ask: /Ask a doctor first/.test(document.querySelector('#sheet-body').textContent) }));
    await tapIn('[data-act="mzview"][data-v="zones"]');
    const zoneRows = await p.evaluate(() => document.querySelectorAll('#sheet-body [data-act="mz"]').length);
    await tapIn('[data-act="mz"][data-id="calf"]', 1200);
    const calf = await p.evaluate(() => ({ sel: [...new Set(__bd.selectedParts().map((x) => x.key))].sort().join(', '), faded: __bd.app.parts.filter((x) => x.user === 1).length, open: document.querySelectorAll('#sheet-body .zone.open').length,
      pose: document.querySelector('#sheet-body .zone.open ol.steps li')?.textContent || '', avoid: document.querySelector('#sheet-body .zone.open .note')?.textContent || '',
      stretches: document.querySelectorAll('#sheet-body .zone.open [data-act="stretch"]').length, exercises: [...document.querySelectorAll('#sheet-body .zone.open [data-act="exercise"]')].map((b) => b.dataset.id).join(','), tab: document.querySelector('[data-tab="massage"]').getAttribute('aria-pressed') }));
    await tapIn('[data-act="mwho"][data-v="partner"]');
    const helper = await p.evaluate(() => ({ pose: document.querySelector('#sheet-body .zone.open ol.steps li')?.textContent || '', saved: localStorage.getItem('bd.massWho') }));
    await tapIn('[data-act="mwho"][data-v="self"]');
    const midBack = await p.evaluate(() => document.querySelector('#sheet-body [data-act="mz"][data-id="mid-back"] em')?.textContent || '');
    await tapIn('[data-act="mzview"][data-v="sore"]');
    const chips = await p.evaluate(() => document.querySelectorAll('#sheet-body [data-act="mpick"]').length);
    await tapIn('[data-act="mpick"][data-id="low-back"]', 1200);
    const sore = await p.evaluate(() => ({ rows: [...document.querySelectorAll('#sheet-body [data-act="mz"]')].map((b) => b.dataset.id).join(','), first: document.querySelector('#sheet-body .card-btn.role-prime')?.dataset.id || '', lit: new Set(__bd.selectedParts().map((x) => x.key)).size,
      pressed: document.querySelector('#sheet-body [data-act="mpick"][aria-pressed="true"]')?.dataset.id || '', flag: /See a doctor or physiotherapist first/.test(document.querySelector('#sheet-body').textContent) }));
    await tapIn('[data-act="mzview"][data-v="plan"]');
    const plan0 = await p.evaluate(() => ({ days: document.querySelectorAll('#sheet-body [data-act="mdone"]').length, rows: document.querySelectorAll('#sheet-body [data-act="mz"]').length, status: document.querySelector('#sheet-body .kid')?.textContent || '' }));
    await tapIn('[data-act="mdone"][data-i="0"]');
    const plan1 = await p.evaluate(() => ({ status: document.querySelector('#sheet-body .kid')?.textContent || '', pressed: document.querySelector('#sheet-body [data-act="mdone"][data-i="0"]').getAttribute('aria-pressed'), stored: (JSON.parse(localStorage.getItem('bd.massDone') || '{}').days || []).join(',') }));
    await tapIn('[data-act="mz"][data-id="quads"]', 1000);
    await tapIn('.zone.open .zone-body > [data-act="mz"]', 1000); // "Next zone"
    const stepped = await p.evaluate(() => ({ open: document.querySelector('#sheet-body .zone.open > [data-act="mz"]')?.dataset.id || '', lit: __bd.selectedParts().some((x) => x.key === 'semitendinosus') }));
    await tapIn('[data-act="mdone"][data-i="0"]');
    // The countdown of a zone (the test makes a second last 20 ms): side 1, a notice, side 2, done.
    // "Stop" ends it, and so does opening another zone.
    await tapIn('[data-act="mzview"][data-v="zones"]'); await tapIn('[data-act="mz"][data-id="palm"]', 900);
    await p.evaluate(() => { window.__bdTickMs = 20; });
    const timerNow = () => p.evaluate(() => ({ btn: document.querySelector('#sheet-body [data-act="mz-timer"]')?.textContent || '', text: document.querySelector('#zone-timer')?.textContent || '', toast: document.querySelector('#toast').hidden ? '' : document.querySelector('#toast').textContent }));
    const timerSays = (re) => p.waitForFunction((src) => new RegExp(src).test(document.querySelector('#zone-timer')?.textContent || ''), re, { timeout: 10000 }).then(() => true).catch(() => false);
    const tm0 = await timerNow();
    await tapIn('[data-act="mz-timer"]', 60);
    const tm1 = await timerNow();
    const side2 = await timerSays('Side 2'); const tm2 = await timerNow();
    const finished = await timerSays('Both sides done'); const tm3 = await timerNow();
    await tapIn('[data-act="mz-timer"]', 100); await tapIn('[data-act="mz-timer"]', 100);
    const tm4 = await timerNow();
    await tapIn('[data-act="mz-timer"]', 100); await tapIn('[data-act="mz"][data-id="biceps"]', 900);
    const tm5 = await timerNow();
    await p.waitForTimeout(300);
    const tm6 = await timerNow();
    await p.evaluate(() => { delete window.__bdTickMs; });
    // A zone goes on the home sheet with the wording chosen at that moment (changing the wording later does not change the sheet).
    await tapIn('[data-act="mzview"][data-v="zones"]'); await tapIn('[data-act="mwho"][data-v="partner"]'); await tapIn('[data-act="mz"][data-id="calf"]', 900);
    await tapIn('.zone.open [data-act="sheet-toggle"][data-type="mz"]');
    const onSheet = await p.evaluate(() => document.querySelector('#sheet-body .zone.open [data-act="sheet-toggle"][data-type="mz"]')?.getAttribute('aria-pressed'));
    await tapIn('[data-act="mwho"][data-v="self"]');
    const toTools = async () => { await p.evaluate(() => { const b = document.querySelector('[data-tab="tools"]'); if (b.getAttribute('aria-pressed') !== 'true' || document.querySelector('#sheet').hidden) b.click(); }); await p.waitForTimeout(300); };
    await toTools();
    const sheetRow = await p.evaluate(() => [...document.querySelectorAll('#sheet-body .saved [data-act="mz-go"]')].map((b) => b.textContent).join(' | '));
    await p.evaluate(() => { window.__copied = ''; window.__printed = false; });
    await tapIn('[data-act="sheet-copy"]', 500);
    const sheetCopy = await p.evaluate(() => window.__copied || '');
    await tapIn('[data-act="sheet-print"]', 500);
    const sheetPrint = await p.evaluate(() => ({ called: !!window.__printed, zone: [...document.querySelectorAll('#print-sheet section')].map((x) => x.textContent.replace(/\s+/g, ' ')).find((x) => /Calf/.test(x)) || '' }));
    await tapIn('.saved [data-act="mz-go"]', 1000);
    const fromSheet = await p.evaluate(() => ({ zone: document.querySelector('#sheet-body .zone.open > [data-act="mz"]')?.dataset.id || '', who: document.querySelector('#sheet-body [data-act="mwho"][aria-pressed="true"]')?.dataset.v || '', saved: localStorage.getItem('bd.massWho') }));
    await toTools();
    await p.evaluate(() => document.querySelector('#sheet-body .saved [data-act="mz-go"]').parentElement.querySelector('[data-act="sheet-toggle"]').click()); await p.waitForTimeout(300);
    const sheetLeft = await p.evaluate(() => document.querySelectorAll('#sheet-body .saved [data-act="mz-go"]').length);
    await p.evaluate(() => document.querySelector('[data-tab="massage"]').click()); await p.waitForTimeout(300);
    await tapIn('[data-act="mwho"][data-v="self"]');
    // An exercise names the zones that hold its main movers; a tap ends the exercise and opens that zone.
    await p.fill('#q', 'squat'); await p.waitForTimeout(350); await p.click('#results .res[data-ex]'); await p.waitForTimeout(900);
    await p.evaluate(() => document.querySelector('#sheet-body [data-act="ex-view"][data-v="muscles"]')?.click()); await p.waitForTimeout(300);
    const exZones = await p.evaluate(() => [...document.querySelectorAll('#sheet-body [data-act="mz-go"]')].map((b) => b.dataset.id).join(','));
    await tapIn('[data-act="mz-go"][data-id="glutes"]', 1200);
    const fromEx = await p.evaluate(() => ({ tab: document.querySelector('[data-tab="massage"]').getAttribute('aria-pressed'), open: document.querySelector('#sheet-body .zone.open > [data-act="mz"]')?.dataset.id || '', lit: __bd.selectedParts().some((x) => x.key === 'gluteus maximus'), exit: !!document.querySelector('#mode-exit:not([hidden])') }));
    const withZones = await p.evaluate(async () => {
      const cat = await import('./js/catalog.js'); const keys = [...__bd.app.byKey.keys()];
      const zoneKeys = new Set(cat.MASSAGE_ZONES.flatMap((z) => z.keys));
      return cat.EXERCISES.filter((ex) => ex.prime.some((spec) => { const re = new RegExp(spec.replace(/^[BO]:/, '')); return keys.some((k) => zoneKeys.has(k) && re.test(k)); })).length + ' of ' + cat.EXERCISES.length;
    });
    const untranslated = await p.evaluate('[...(globalThis.__i18nMissing || [])]');
    await p.evaluate(() => { localStorage.removeItem('bd.massDone'); localStorage.removeItem('bd.massWho'); });
    await p.click('[data-act="showall"]'); await p.waitForTimeout(400);
    check('massage gun: zones light their muscles, with words for doing it yourself and for a helper',
      data.zones === 20 && data.unique === 20 && !data.bad.length && /^panel:Massage gun/.test(panelRow) && how.tab === 'true' && how.view === 'how' && how.steps === 6 && how.never && how.ask && zoneRows === 20
      && calf.sel === 'lateral head of gastrocnemius, medial head of gastrocnemius, soleus' && calf.faded > 500 && calf.open === 1 && /Sit on a chair or the floor/.test(calf.pose) && /hollow behind the knee/.test(calf.avoid) && calf.stretches === 2 && calf.exercises === 'calf-raise' && calf.tab === 'true'
      && /The person lies face down/.test(helper.pose) && helper.saved === '"partner"' && midBack === 'Out of your own reach' && !untranslated.length,
      `${data.zones} zones${data.bad.length ? ', BAD: ' + data.bad.slice(0, 4).join('; ') : ''}; "massage gun" → ${panelRow}; basics: ${how.steps} steps | calf: ${calf.sel}; ${calf.faded} faded; "${calf.pose.slice(0, 34)}…"; ${calf.stretches} stretches, exercises ${calf.exercises} | helper: "${helper.pose.slice(0, 38)}…" (saved ${helper.saved}) | mid-back on your own: "${midBack}"${untranslated.length ? ' | NOT IN ENGLISH: ' + untranslated.slice(0, 4).join(' | ') : ''}`);
    check('massage gun: "where is it sore" and the 5-day plan',
      data.picks === 21 && chips === 21 && sore.rows === 'glutes,low-back,hams,outer-hip' && sore.first === 'glutes' && sore.lit === 12 && sore.pressed === 'low-back' && sore.flag
      && data.days === 5 && data.covered && plan0.days === 5 && plan0.rows === 20 && /0 of 5 days done this week\. Next: day 1\./.test(plan0.status) && /1 of 5 days done this week\. Next: day 2\./.test(plan1.status) && plan1.pressed === 'true' && plan1.stored === '0'
      && stepped.open === 'hams' && stepped.lit,
      `${chips} choices; lower back → ${sore.rows} (first: ${sore.first}), ${sore.lit} structures lit, warning shown: ${sore.flag} | plan: ${plan0.days} days, ${plan0.rows} zones, each zone once: ${data.covered}; "${plan0.status.replace('Progress:', '').trim()}" → ticked: "${plan1.status.replace('Progress:', '').trim()}" (stored days: ${plan1.stored}) | "Next zone" from the front of the thigh opens: ${stepped.open}`);
    check('massage gun: an exercise names the zones that go with it', /quads/.test(exZones) && /glutes/.test(exZones) && fromEx.tab === 'true' && fromEx.open === 'glutes' && fromEx.lit && !fromEx.exit,
      `squat → ${exZones}; tapping "Buttocks" opens the Massage tab on: ${fromEx.open}, muscles lit: ${fromEx.lit}, exercise ended: ${!fromEx.exit} | exercises with at least one zone: ${withZones}`);
    check('massage gun: the countdown of a zone changes sides, finishes, and can be stopped',
      tm0.btn === 'Start timer' && /30 seconds a side/.test(tm0.text) && tm1.btn === 'Stop timer' && /^Side 1: \d+ s left$/.test(tm1.text) && side2 && tm2.toast === 'Now the other side' && finished && tm3.btn === 'Start timer' && tm3.toast === 'Palm: both sides done'
      && tm4.btn === 'Start timer' && /30 seconds a side/.test(tm4.text) && tm5.btn === 'Start timer' && /45 seconds a side/.test(tm5.text) && tm6.text === tm5.text,
      `before: "${tm0.btn}" / "${tm0.text.slice(0, 22)}…" | started: "${tm1.btn}" / "${tm1.text}" | reached side 2: ${side2} (notice "${tm2.toast}") | finished: ${finished} ("${tm3.text}", notice "${tm3.toast}") | start then stop: "${tm4.btn}" | started, then another zone opened: "${tm5.btn}" / "${tm5.text.slice(0, 22)}…", still the same 0.3 s later: ${tm6.text === tm5.text}`);
    check('massage gun: a zone goes on the home sheet with its wording', onSheet === 'true' && /Massage gun: Calf \(with a helper\)/.test(sheetRow) && /Calf \(Massage gun\)/.test(sheetCopy) && /1\) Position \(with a helper\): The person lies face down/.test(sheetCopy) && /Keep off: The hollow behind the knee/.test(sheetCopy) && sheetCopy.includes('#mz=calf&who=partner&lang=en')
      && sheetPrint.called && /Keep off: The hollow behind the knee/.test(sheetPrint.zone) && /Days a week/.test(sheetPrint.zone) && fromSheet.zone === 'calf' && fromSheet.who === 'partner' && fromSheet.saved === '"self"' && sheetLeft === 0,
      `row in Tools: "${sheetRow}" | copied text has the helper's position: ${/Position \(with a helper\)/.test(sheetCopy)}, the keep-off line: ${/Keep off:/.test(sheetCopy)}, link …${(sheetCopy.split('\n').find((l) => /#mz=/.test(l)) || '').split('#')[1] || 'none'} | print view: ${sheetPrint.called ? sheetPrint.zone.slice(0, 60) + '…' : 'not called'} | opened from the sheet: ${fromSheet.zone}, ${fromSheet.who} (saved choice still ${fromSheet.saved}) | after removing: ${sheetLeft} left`);
  }
  {
    // The search knows the massage tables: "massage …" finds a zone, "sore …" the
    // sore list, a sport its line; a plain body part lists its zone after the
    // structures; "pain" and a muscle with no zone find no massage row.
    const kinds = async (q) => { await p.fill('#q', q); await p.waitForTimeout(350); return p.evaluate(() => [...document.querySelectorAll('#results .res')].map((r) => (r.dataset.mz ? 'zone:' + r.dataset.mz : r.dataset.mpick ? 'pick:' + r.dataset.mpick : r.dataset.cond ? 'cond:' + r.dataset.cond : r.dataset.panel ? 'panel:' + r.dataset.view : 'other'))); };
    const noMassage = (rows) => rows.length > 0 && !rows.some((r) => /^(zone|pick):/.test(r));
    const mCalf = await kinds('massage calf'), mNeck = await kinds('sore neck'), mStiff = await kinds('stiff neck'), mSwim = await kinds('swimming'), mPlain = await kinds('calf');
    const mScal = await kinds('massage scalene'), mPiri = await kinds('massage piriformis'), mPain = await kinds('knee pain'), mHead = await kinds('massage head'), mNone = await kinds('massage xyzzy');
    const mAche = await kinds('neck ache'), mAches = await kinds('back aches'), mHeadache = await kinds('headache');
    // "after" and a bare 「緊」 (tight): 「脖子緊」, 「大腿後面緊」, 「跑完步」, 「打完球」, "after running"
    const mAfter = await kinds('after running'), mTight = await kinds('脖子緊'), mHamZh = await kinds('大腿後面緊'), mRunZh = await kinds('跑完步'), mBall = await kinds('打完球');
    // two things in one phrase: the body part first, then the activity; a leftover word ("surgery") finds no guess; foot pain is a condition
    // a body part with "pain": its area, then its zone; a sport with "pain": no "after this sport" row
    // one word alone: 「緊」 opens the sore-place view; "cramp" says to add where
    const mTightOnly = await kinds('緊'), mAfterSore = await kinds('運動後酸痛'); // soreness after exercise: the "Sore?" view
    // numbness: a see-a-doctor line, then the conditions for that place, never one guess
    const mNumbHand = await kinds('手麻'), numbNote = await p.evaluate(() => !!document.querySelector('#results .res-note')), mNumbLeg = await kinds('腳麻'), mPins = await kinds('pins and needles');
    // an arm that will not lift is the shoulder, not the elbow that "arm" means elsewhere
    const firstText = async (q) => { await p.fill('#q', q); await p.waitForTimeout(350); return p.evaluate(() => document.querySelector('#results .res')?.textContent.trim() || '(nothing)'); };
    const armUpZh = await firstText('手舉不高'), armUpEn = await firstText('can not lift arm');
    const painStretch = await firstText('腰痛伸展'); // a pain with a stretch word: the place, no stretch advice put first
    const kneeFirst = await firstText('膝蓋'); // the knee area by its own name, before the kneecap (膝蓋 is one of its nicknames)
    // everyday body words: 後腦勺 the occipital bone; "back of head" only as a whole phrase, so "back" does not list the skull
    // gym words: 馬甲線 the abdominal group, obliques the oblique muscles, triceps the arm's
    const abLine = await firstText('馬甲線'), obliques = await firstText('obliques'), triceps = await firstText('triceps');
    const occZh = await firstText('後腦勺'); await p.fill('#q', 'back'); await p.waitForTimeout(350); const backSkull = await p.evaluate(() => /Occipital|枕骨/.test(document.querySelector('#results').textContent));
    // pose words in a stretch's brackets ("chin to chest", 「膝蓋微彎」) are not what it stretches; typed as a phrase they still find it
    const hasSt = async (q) => { await p.fill('#q', q); await p.waitForTimeout(350); return p.evaluate(() => [...document.querySelectorAll('#results .res[data-st]')].map((r) => r.dataset.st)); };
    const chestSt = await hasSt('chest'), kneeSt = await hasSt('膝蓋'), poseSt = await hasSt('knees to chest');
    // 「腳」 is not the brain's peduncle (大腦腳); a name the database marks ", nsn" is shown without it
    await p.fill('#q', '腳'); await p.waitForTimeout(350); const footBrain = await p.evaluate(() => /大腦腳|腳間窩/.test(document.querySelector('#results').textContent));
    await p.fill('#q', '腹肌'); await p.waitForTimeout(350); const absJaw = await p.evaluate(() => /二腹肌|digastric/.test(document.querySelector('#results').textContent));
    await p.fill('#q', '頭'); await p.waitForTimeout(350); const headWrist = await p.evaluate(() => /頭狀骨|Capitate/.test(document.querySelector('#results').textContent));
    await p.fill('#q', '背'); await p.waitForTimeout(350); const backWrist = await p.evaluate(() => /背側|Lister|radiocarpal/i.test(document.querySelector('#results').textContent));
    await p.fill('#q', 'neck'); await p.waitForTimeout(350); const neckAnkle = await p.evaluate(() => /talus|距骨/i.test(document.querySelector('#results').textContent));
    await p.fill('#q', '腰部'); await p.waitForTimeout(350); const waistWrist = await p.evaluate(() => /舟狀|scaphoid/i.test(document.querySelector('#results').textContent));
    await p.fill('#q', '胸'); await p.waitForTimeout(350); const chestNeck = await p.evaluate(() => /胸鎖乳突|胸骨舌骨|sternocleido|sternohyoid/i.test(document.querySelector('#results').textContent));
    await p.fill('#q', 'deltoid'); await p.waitForTimeout(350); const deltAnkle = await p.evaluate(() => /ligament of ankle|三角韌帶/i.test(document.querySelector('#results').textContent));
    await p.fill('#q', 'arch'); await p.waitForTimeout(350); const archBrow = await p.evaluate(() => /superciliar|眉弓/i.test(document.querySelector('#results').textContent));
    // one Chinese character only at the start of a name: 「膝」 is not the geniculate body (膝狀體), 「頭」 not the long head of biceps
    // a leg is both areas: "leg" lists knee & thigh and ankle & foot first
    await p.fill('#q', 'leg'); await p.waitForTimeout(350); const legRows = await p.evaluate(() => [...document.querySelectorAll('#results .res')].slice(0, 2).map((r) => r.textContent).join(' | '));
    await p.fill('#q', '膝'); await p.waitForTimeout(350); const kneeBrain = await p.evaluate(() => /膝狀體|geniculate/i.test(document.querySelector('#results').textContent));
    await p.fill('#q', '中腦'); await p.waitForTimeout(350); const midbrainRow = await p.evaluate(() => document.querySelector('#results .res')?.textContent || '');
    await p.fill('#q', 'lumbricals'); await p.waitForTimeout(350); const lumbRow = await p.evaluate(() => document.querySelector('#results .res')?.textContent || ''); // "set of" not shown
    // a pain said in a sentence: the body area, no sore-place or sport row
    const mHurt = await kinds('my back hurts'), mZhPain = await kinds('腰好痛'), mTyping = await kinds('my wrist hurts when typing'), mLegDay = await kinds('leg day');
    const mCrampOnly = await kinds('cramp'); // the commonest cramp: the calf
    const mButt = await kinds('buttock pain'), mRunPain = await kinds('running pain'), mCramp = await kinds('小腿抽筋'); // a cramp: like 「小腿」
    // a sport with a pain and nothing else: no rows, but a line asking where it hurts
    await kinds('跑步痛'); const painHint = await p.evaluate(() => document.querySelector('#results .res-empty b')?.textContent || '');
    // a how-to question finds the exercise or stretch itself: 「深蹲怎麼做」, "how to do push ups"
    const firstMove = async (q) => { await p.fill('#q', q); await p.waitForTimeout(350); return p.evaluate(() => { const r = document.querySelector('#results .res'); return r ? (r.dataset.ex ? 'ex:' + r.dataset.ex : r.dataset.st ? 'st:' + r.dataset.st : r.dataset.mo ? 'mo:' + r.dataset.mo : 'other') : '(nothing)'; }); };
    const howSquat = await firstMove('深蹲怎麼做'), howPush = await firstMove('how to do push ups'), howStretch = await firstMove('梨狀肌伸展怎麼做');
    // which muscles: an exercise's own row; a movement said in words (「彎手肘的肌肉」, "knee extensors") its joint movement
    const whichSquat = await firstMove('深蹲練哪裡'), whichElbow = await firstMove('彎手肘的肌肉'), whichKnee = await firstMove('knee extensors');
    // a stretch asked for by muscle, place or activity comes first; 「腿伸展」 is still the leg-extension exercise
    const stPiri = await firstMove('伸展梨狀肌'), stChest = await firstMove('chest stretch'), stRun = await firstMove('跑步伸展'), stLegExt = await firstMove('腿伸展怎麼做'), stLegs = await firstMove('legs stretch'), stKneeExt = await firstMove('膝伸展');
    // after an activity (「跑步後伸展」, "stretch after running"): the activity's stretches; 「腿後伸展」 is still the back of the leg
    const stAfter = await firstMove('跑步後伸展'), stAfterEn = await firstMove('stretch after running'), stLegBack = await firstMove('腿後伸展');
    // exercises asked for by place come first (not by a word in an exercise's name), the core ones for core or abs; none for a pain
    const exGlute = await firstMove('練臀'), exCore = await firstMove('core exercises'), exKnee = await firstMove('knee exercises'), exPain = await firstMove('weight training pain');
    // letters run together still find a name ("pushup"), but only from word edge to word edge: "arms" is not "single-arm shoulder press"
    const joined = await firstMove('pushup'), arms = await firstMove('arms');
    const cobra = await firstMove('cobra'); // a word that is only by chance inside a longer name (coracobrachialis) comes after a name it starts
    // a sentence: the body part first, the activity after, other words ignored; no guess with an operation or a pregnancy in it
    const mSent = await kinds('打電腦肩膀酸'), mSentEn = await kinds('tight hips from sitting'), mPreg = await kinds('懷孕腰酸');
    const mTwo = await kinds('久坐腰酸'), mSurg = await kinds('手術後酸痛'), mSole = await kinds('腳底痛');
    // a common condition named inside a sentence or by an everyday name: the condition first, the body part after it
    // a posture word (「圓肩」, "how to fix bad posture") is the long day at a desk; with a pain word, the body part in it and no sore-place row
    const mPosture = await kinds('圓肩'), mPostureEn = await kinds('how to fix bad posture'), mPosturePain = await kinds('圓肩痛');
    const mDrive = await kinds('開車'), mSitEn = await kinds('sitting all day'); // other long sitting: the same row
    const mLift = await kinds('搬東西閃到腰'), mNight = await kinds('半夜腳抽筋'), mBackZh = await kinds('腰閃到'), mNightEn = await kinds('cramp at night'), mStiffZh = await kinds('落枕怎麼辦'), mSci = await kinds('what helps sciatica');
    await p.fill('#q', 'massage calf'); await p.waitForTimeout(350); await p.click('#results .res[data-mz="calf"]'); await p.waitForTimeout(1000);
    const zoneOpen = await p.evaluate(() => ({ tab: document.querySelector('[data-tab="massage"]').getAttribute('aria-pressed'), open: document.querySelector('#sheet-body .zone.open > [data-act="mz"]')?.dataset.id || '', lit: __bd.selectedParts().some((x) => x.key === 'soleus'), box: document.querySelector('#q').value }));
    await p.fill('#q', 'sore neck'); await p.waitForTimeout(350); await p.click('#results .res[data-mpick="neck"]'); await p.waitForTimeout(1000);
    const pickOpen = await p.evaluate(() => ({ pressed: document.querySelector('#sheet-body [data-act="mpick"][aria-pressed="true"]')?.dataset.id || '', zones: [...document.querySelectorAll('#sheet-body .zone > [data-act="mz"]')].map((b) => b.dataset.id).join(','), lit: __bd.selectedParts().some((x) => x.key === 'levator scapulae') }));
    await p.fill('#q', ''); await p.click('#q'); await p.waitForTimeout(300);
    const recentZone = await p.evaluate(() => !!document.querySelector('#results .res[data-mz="calf"]'));
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    await p.evaluate(() => document.querySelector('#sheet-body [data-act="mpick"][aria-pressed="true"]')?.click()); await p.waitForTimeout(300);
    await p.click('[data-act="showall"]'); await p.waitForTimeout(400);
    check('search finds massage zones, sore places and sports',
      mCalf[0] === 'zone:calf' && mNeck[0] === 'pick:neck' && mNeck[1] === 'zone:upper-trap' && mStiff[0] === 'cond:stiff-neck' && mStiff[1] === 'pick:neck' && mSwim.join() === 'pick:swim'
      && mPlain[0] === 'other' && mPlain[mPlain.length - 1] === 'zone:calf' && noMassage(mScal) && mPiri[0] === 'zone:glutes' && noMassage(mPain) && noMassage(mHead) && mNone.join() === 'panel:zones' && mAche[0] === 'pick:neck' && mAches.includes('pick:upper-back') && !mHeadache.some((r) => /^(zone|pick):/.test(r))
      && mAfter[0] === 'pick:run' && mTight[0] === 'pick:neck' && mHamZh[0] === 'pick:thigh-back' && mRunZh[0] === 'pick:run' && mBall.includes('pick:racket') && mBall.includes('pick:jump')
      && mSent[0] === 'pick:shoulder' && mSentEn[0] === 'pick:hip' && mSentEn.includes('pick:desk') && mPreg.join() === 'panel:sore'
      && mTwo[0] === 'pick:low-back' && mTwo.includes('pick:desk') && mPosture[0] === 'pick:desk' && mPostureEn[0] === 'pick:desk' && mPosturePain[0] === 'other' && !mPosturePain.some((r) => /^pick:/.test(r)) && mDrive[0] === 'pick:desk' && mSitEn[0] === 'pick:desk' && mSurg.join() === 'panel:sore' && mSole[0] === 'cond:plantar-fasciitis' && noMassage(mSole)
      && mButt[0] === 'other' && mButt.includes('zone:glutes') && !mRunPain.some((r) => /^pick:/.test(r)) && /跑步膝蓋痛|knee pain when running/.test(painHint) && howSquat === 'ex:squat' && howPush === 'ex:push-up' && howStretch === 'st:piriformis' && whichSquat === 'ex:squat' && whichElbow === 'mo:1:0' && whichKnee === 'mo:3:1' && stPiri === 'st:piriformis' && stChest === 'st:pec-major' && /^st:/.test(stRun) && stLegExt === 'ex:leg-ext' && /^st:/.test(stLegs) && stKneeExt === 'mo:3:1' && stAfter === 'st:calf' && stAfterEn === 'st:calf' && stLegBack === 'st:hamstring' && exGlute === 'ex:bridge' && exCore === 'ex:crunch' && exKnee === 'ex:squat' && exPain === '(nothing)' && joined === 'ex:push-up' && arms === 'other' && cobra === 'st:abs' && mCramp[0] === 'cond:calf-cramp' && mCramp.includes('other') && mCramp.includes('zone:calf') && mLift[0] === 'cond:back-strain' && mLift.includes('other') && mNight[0] === 'cond:calf-cramp' && mBackZh[0] === 'cond:back-strain' && mNightEn[0] === 'cond:calf-cramp' && mStiffZh[0] === 'cond:stiff-neck' && mSci[0] === 'cond:sciatica' && mTightOnly.join() === 'panel:sore' && mAfterSore[0] === 'panel:sore' && numbNote && mNumbHand.slice(0, 3).join() === 'cond:carpal-tunnel,cond:cubital-tunnel,cond:thoracic-outlet' && mNumbLeg[0] === 'cond:sciatica' && /肩膀/.test(armUpZh) && /Shoulder/.test(armUpEn) && /腰背/.test(painStretch) && /Knee|膝蓋/.test(kneeFirst) && !/Patella|髕骨/.test(kneeFirst) && /枕骨|Occipital/.test(occZh) && !backSkull && /腹肌群|Abdominal wall/.test(abLine) && /oblique/i.test(obliques) && !/adductor|popliteal/i.test(obliques) && /brachii/i.test(triceps) && !chestSt.length && !kneeSt.length && poseSt[0] === 'lower-back' && !footBrain && !absJaw && !headWrist && !backWrist && !neckAnkle && !waistWrist && !archBrow && !chestNeck && !deltAnkle && !kneeBrain && /Knee/.test(legRows) && /Ankle/.test(legRows) && /midbrain/i.test(midbrainRow) && !/nsn/.test(midbrainRow) && /lumbricals of hand/i.test(lumbRow) && !/set of/i.test(lumbRow) && mPins.length >= 6 && mPins.every((r) => r.startsWith('cond:')) && mHurt[0] === 'other' && !mHurt.some((r) => /^pick:/.test(r)) && mZhPain[0] === 'other' && !mZhPain.some((r) => /^pick:/.test(r)) && mTyping[0] === 'other' && mLegDay[0] === 'pick:gym-lower' && mCrampOnly[0] === 'cond:calf-cramp'
      && zoneOpen.tab === 'true' && zoneOpen.open === 'calf' && zoneOpen.lit && zoneOpen.box === '' && pickOpen.pressed === 'neck' && /^upper-trap,/.test(pickOpen.zones) && pickOpen.lit && recentZone,
      `after running → ${mAfter[0]} | 脖子緊 → ${mTight[0]} | 大腿後面緊 → ${mHamZh[0]} | 跑完步 → ${mRunZh[0]} | 打完球 → ${mBall.slice(0, 2).join(', ')} | 打電腦肩膀酸 → ${mSent[0]} | tight hips from sitting → ${mSentEn.slice(0, 3).join(', ')} | 懷孕腰酸 → ${mPreg.join(', ')} | 久坐腰酸 → ${mTwo.slice(0, 3).join(', ')} | 圓肩 → ${mPosture[0] || '(nothing)'} | how to fix bad posture → ${mPostureEn[0] || '(nothing)'} | 圓肩痛 → ${mPosturePain.slice(0, 2).join(', ') || '(nothing)'} | 開車 → ${mDrive[0] || '(nothing)'} | sitting all day → ${mSitEn[0] || '(nothing)'} | 手術後酸痛 → ${mSurg.join(', ')} | 腳底痛 → ${mSole.slice(0, 2).join(', ')} | buttock pain → ${mButt.slice(0, 2).join(', ')} | running pain → ${mRunPain.join(', ') || '(nothing)'} | 跑步痛 → "${painHint || '(no hint)'}" | 深蹲怎麼做 → ${howSquat} | how to do push ups → ${howPush} | 梨狀肌伸展怎麼做 → ${howStretch} | 深蹲練哪裡 → ${whichSquat} | 彎手肘的肌肉 → ${whichElbow} | knee extensors → ${whichKnee} | 伸展梨狀肌 → ${stPiri} | chest stretch → ${stChest} | 跑步伸展 → ${stRun} | 腿伸展怎麼做 → ${stLegExt} | legs stretch → ${stLegs} | 膝伸展 → ${stKneeExt} | 跑步後伸展 → ${stAfter} | stretch after running → ${stAfterEn} | 腿後伸展 → ${stLegBack} | 練臀 → ${exGlute} | core exercises → ${exCore} | knee exercises → ${exKnee} | weight training pain → ${exPain} | pushup → ${joined} | arms → ${arms} | cobra → ${cobra} | 緊 → ${mTightOnly.join()} | 運動後酸痛 → ${mAfterSore[0] || '(nothing)'} | 手麻 → ${numbNote ? 'note, ' : 'no note, '}${mNumbHand.slice(0, 3).join(', ') || '(nothing)'} | 腳麻 → ${mNumbLeg[0] || '(nothing)'} | 手舉不高 → ${armUpZh.slice(0, 12)} | can not lift arm → ${armUpEn.slice(0, 12)} | 腰痛伸展 → ${painStretch.slice(0, 12)} | 膝蓋 → ${kneeFirst.slice(0, 14)} | 後腦勺 → ${occZh.slice(0, 14)} | 馬甲線 → ${abLine.slice(0, 14)} | obliques → ${obliques.slice(0, 18)} | triceps → ${triceps.slice(0, 18)} | back lists the skull: ${backSkull} | chest stretches ${chestSt.join() || 'none'} | 膝蓋 stretches ${kneeSt.join() || 'none'} | knees to chest → ${poseSt[0] || '(nothing)'} | 腳 lists the brain: ${footBrain} | 腹肌 lists the digastric: ${absJaw} | 頭 lists the capitate: ${headWrist} | 背 lists the wrist: ${backWrist} | neck lists the talus: ${neckAnkle} | 腰部 lists the scaphoid: ${waistWrist} | arch lists the brow: ${archBrow} | 胸 lists neck muscles: ${chestNeck} | deltoid lists the ankle: ${deltAnkle} | 膝 lists the geniculate body: ${kneeBrain} | leg → ${legRows.slice(0, 40)} | 中腦 → ${midbrainRow.slice(0, 24)} | lumbricals → ${lumbRow.slice(0, 30)} | pins and needles → ${mPins.join(', ') || '(nothing)'} | my back hurts → ${mHurt.slice(0, 2).join(', ') || '(nothing)'} | 腰好痛 → ${mZhPain.slice(0, 2).join(', ') || '(nothing)'} | my wrist hurts when typing → ${mTyping[0] || '(nothing)'} | leg day → ${mLegDay[0] || '(nothing)'} | cramp → ${mCrampOnly.slice(0, 2).join(', ') || '(nothing)'} | 小腿抽筋 → ${mCramp[0] || '(nothing)'}, calf zone ${mCramp.includes('zone:calf')} | 搬東西閃到腰 → ${mLift.slice(0, 2).join(', ') || '(nothing)'} | 半夜腳抽筋 → ${mNight[0] || '(nothing)'} | 腰閃到 → ${mBackZh[0] || '(nothing)'} | cramp at night → ${mNightEn[0] || '(nothing)'} | 落枕怎麼辦 → ${mStiffZh[0] || '(nothing)'} | what helps sciatica → ${mSci[0] || '(nothing)'} | massage calf → ${mCalf[0]} | sore neck → ${mNeck.slice(0, 2).join(', ')} | neck ache → ${mAche[0]} | back aches → ${mAches.slice(0, 3).join(', ')} | headache → ${mHeadache.slice(0, 2).join(', ') || '(nothing)'} | stiff neck → ${mStiff.slice(0, 2).join(', ')} | swimming → ${mSwim.join()} | calf → ${mPlain.join(', ')} | massage scalene: no massage row ${noMassage(mScal)} | massage piriformis → ${mPiri[0]} | knee pain: no massage row ${noMassage(mPain)} | massage head: no massage row ${noMassage(mHead)} | massage xyzzy → ${mNone.join()} | row opens zone "${zoneOpen.open}" (lit: ${zoneOpen.lit}); row picks "${pickOpen.pressed}" → ${pickOpen.zones}; zone in the recent list: ${recentZone}`);
  }
  {
    // The 5-day plan on paper: one table with a row per zone and four tick boxes per
    // day, printed in the wording of the switch (myself / a helper); and as plain text.
    await p.evaluate(() => { window.__copied = ''; window.__printed = false; const b = document.querySelector('[data-tab="massage"]'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); await p.waitForTimeout(300);
    const tapPlan = async (sel, ms = 300) => { await p.evaluate((q) => document.querySelector('#sheet-body ' + q).click(), sel); await p.waitForTimeout(ms); };
    const readPlan = () => p.evaluate(() => {
      const box = document.querySelector('#print-sheet'), rows = [...box.querySelectorAll('.ps-plan tbody tr:not(.ps-day):not(.ps-st)')].map((r) => [...r.cells].map((c) => c.textContent.replace(/\s+/g, ' ').trim()));
      return { called: !!window.__printed, title: box.querySelector('h1')?.textContent || '', days: box.querySelectorAll('.ps-plan .ps-day').length, rows: rows.length, boxes: box.querySelectorAll('.ps-box').length,
        calf: (rows.find((r) => r[0] === 'Calf') || []).join(' | '), far: rows.filter((r) => /ask a helper/.test(r[0])).map((r) => r[0]).join('; '), st: [...box.querySelectorAll('.ps-plan .ps-st')].map((r) => r.textContent.replace(/\s+/g, ' ').trim()),
        never: /Never use it here: Bones and joints/.test(box.querySelector('.ps-never')?.textContent || ''), foot: /Positions and paths: http/.test(box.querySelector('.ps-foot')?.textContent || '') };
    });
    await tapPlan('[data-act="mwho"][data-v="self"]'); await tapPlan('[data-act="mzview"][data-v="plan"]');
    await tapPlan('[data-act="plan-print"]');
    const planSelf = await readPlan();
    const pdf = await p.pdf({ format: 'A4', margin: { top: '12mm', bottom: '12mm', left: '12mm', right: '12mm' } });
    const planPages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    await tapPlan('[data-act="plan-copy"]');
    const planCopy = await p.evaluate(() => window.__copied || '');
    await tapPlan('[data-act="mwho"][data-v="partner"]'); await p.evaluate(() => { window.__printed = false; }); await tapPlan('[data-act="plan-print"]');
    const planHelper = await readPlan();
    await tapPlan('[data-act="mwho"][data-v="self"]');
    const planMissing = await p.evaluate('[...(globalThis.__i18nMissing || [])]');
    await p.evaluate(() => { localStorage.removeItem('bd.massWho'); });
    check('massage gun: the 5-day plan prints as one table and copies as text',
      planSelf.called && planSelf.title === 'Massage gun: 5-day plan (on your own)' && planSelf.days === 5 && planSelf.rows === 20 && planSelf.boxes === 20 && /^Calf \| 90 seconds \| Ball \| The hollow behind the knee/.test(planSelf.calf)
      && /^Upper back[^;]*ask a helper$/.test(planSelf.far) && planSelf.never && planSelf.foot && planPages >= 1 && planPages <= 2
      && planSelf.st.length === 5 && /^Stretch afterwards: Plantar \(sole of the foot\) stretch, Calf stretch \(straight knee\), Soleus stretch \(bent knee\), Shin \(tibialis anterior\) stretch$/.test(planSelf.st[0]) && planSelf.st[4].split(', ').length === 7
      && (planCopy.match(/^ {3}Stretch afterwards: /gm) || []).length === 5 && /\n {3}Stretch afterwards: Standing quadriceps stretch, Kneeling hip flexor stretch, Hamstring stretch, Adductor stretch \(butterfly \/ side lunge\)\n/.test(planCopy)
      && planHelper.called && planHelper.title === 'Massage gun: 5-day plan (with a helper)' && planHelper.far === '' && planHelper.rows === 20
      && planCopy.startsWith('Massage gun: 5-day plan (on your own)') && (planCopy.match(/\[ \]/g) || []).length === 20 && (planCopy.match(/Keep off: /g) || []).length === 20 && /Day 5　Chest and arms　·　about 11 min/.test(planCopy) && /\?lang=en/.test(planCopy) && !planMissing.length,
      `"${planSelf.title}": ${planSelf.days} days, ${planSelf.rows} zone rows, ${planSelf.boxes} tick boxes, ${planPages} A4 page(s) | calf row: ${planSelf.calf.slice(0, 60)}… | out of reach when alone: ${planSelf.far} | helper: "${planHelper.title}", out-of-reach notes: "${planHelper.far}" | day 1 stretch row: "${planSelf.st[0] || ''}" (${planSelf.st.length} rows) | copied text: ${planCopy.length} characters, ${(planCopy.match(/\[ \]/g) || []).length} zones, ${(planCopy.match(/^ {3}Stretch afterwards: /gm) || []).length} stretch lines${planMissing.length ? ' | untranslated: ' + planMissing.join(', ') : ''}`);
  }
  {
    // A muscle's training view names the massage zones it lies in, the zone of the
    // selected head first; a tap opens that zone. A muscle in no zone says so; a
    // structure that is not a muscle says nothing.
    const zonesOf = async (key) => {
      await p.evaluate(() => document.querySelector('[data-act="showall"]').click()); await p.waitForTimeout(250);
      await p.fill('#q', key); await p.waitForTimeout(350);
      await p.evaluate((k) => [...document.querySelectorAll('#results .res')].find((x) => x.dataset.key === k)?.click(), key); await p.waitForTimeout(500);
      await p.evaluate(() => document.querySelector('#selbar [data-act="train"]')?.click()); await p.waitForTimeout(400);
      return p.evaluate(() => ({ ids: [...document.querySelectorAll('#sheet-body [data-act="mz-go"]')].map((x) => x.dataset.id).join(','), text: document.querySelector('#sheet-body [data-act="mz-go"]')?.textContent || '',
        hint: [...document.querySelectorAll('#sheet-body .hint')].some((x) => /not in the 20 massage gun zones/.test(x.textContent)), title: document.querySelector('#sheet-body .info h3')?.textContent || '' }));
    };
    const zGastro = await zonesOf('medial head of gastrocnemius'), zDelt = await zonesOf('spinal part of deltoid'), zScal = await zonesOf('scalenus anterior'), zItb = await zonesOf('iliotibial tract'), zSol = await zonesOf('soleus');
    await p.evaluate(() => document.querySelector('#sheet-body [data-act="mz-go"]')?.click()); await p.waitForTimeout(1000);
    const zOpened = await p.evaluate(() => ({ tab: document.querySelector('[data-tab="massage"]').getAttribute('aria-pressed'), open: document.querySelector('#sheet-body .zone.open > [data-act="mz"]')?.dataset.id || '', lit: __bd.selectedParts().some((x) => x.key === 'lateral head of gastrocnemius') }));
    const zNamed = await p.evaluate(async () => {
      const cat = await import('./js/catalog.js'); const zk = new Set(cat.MASSAGE_ZONES.flatMap((z) => z.keys));
      const muscles = [...__bd.app.byKey.entries()].filter(([, ps]) => ps[0].sys === 'muscle').map(([k]) => k);
      return muscles.filter((k) => zk.has(k)).length + ' of ' + muscles.length;
    });
    const zMissing = await p.evaluate('[...(globalThis.__i18nMissing || [])]');
    await p.evaluate(() => document.querySelector('[data-act="showall"]').click()); await p.waitForTimeout(300);
    check('a muscle\'s training view names its massage zones',
      zGastro.ids === 'calf' && /^Calf · 90 seconds a side$/.test(zGastro.text) && !zGastro.hint && zDelt.ids === 'rear-shoulder,delts' && zScal.ids === '' && zScal.hint && /scalen/i.test(zScal.title) && zItb.ids === '' && !zItb.hint && zSol.ids === 'calf'
      && zOpened.tab === 'true' && zOpened.open === 'calf' && zOpened.lit && !zMissing.length,
      `gastrocnemius (medial head) → ${zGastro.ids} ("${zGastro.text}") | rear deltoid → ${zDelt.ids} | anterior scalene → "${zScal.ids}", says it is in no zone: ${zScal.hint} | iliotibial tract (not a muscle) → "${zItb.ids}", note: ${zItb.hint} | soleus chip opens zone "${zOpened.open}" (Massage tab: ${zOpened.tab}, both calf muscles lit: ${zOpened.lit}) | muscle parts named by a zone: ${zNamed}${zMissing.length ? ' | untranslated: ' + zMissing.join(', ') : ''}`);
  }
  {
    // A day of the plan in one go (the test makes a second last 12 ms): each zone gets
    // 10 s to get into position, side 1, side 2, then the next zone opens by itself;
    // after the last zone the day is ticked. "Stop" and opening another zone end the run.
    // On your own, the zone out of reach (upper back) is left out.
    await p.evaluate(() => { localStorage.removeItem('bd.massDone'); const b = document.querySelector('[data-tab="massage"]'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); await p.waitForTimeout(300);
    const tapRun = async (sel, ms = 300) => { await p.evaluate((q) => document.querySelector('#sheet-body ' + q).click(), sel); await p.waitForTimeout(ms); };
    const runNow = (i) => p.evaluate((day) => ({ pressed: document.querySelector(`#sheet-body [data-act="mday-run"][data-i="${day}"]`)?.getAttribute('aria-pressed') || '', label: document.querySelector(`#sheet-body [data-act="mday-run"][data-i="${day}"]`)?.textContent || '',
      open: document.querySelector('#sheet-body .zone.open > [data-act="mz"]')?.dataset.id || '', text: document.querySelector('#zone-timer')?.textContent || '', big: document.querySelector('#zone-count') ? `${document.querySelector('#zone-count').className || 'count'}:${document.querySelector('#zone-count').textContent}:${Math.round(parseFloat(getComputedStyle(document.querySelector('#zone-count')).fontSize))}px` : '', toast: document.querySelector('#toast').hidden ? '' : document.querySelector('#toast').textContent,
      lit: [...new Set(__bd.selectedParts().map((x) => x.key))].sort().join(','), ticked: document.querySelector(`#sheet-body [data-act="mdone"][data-i="${day}"]`)?.getAttribute('aria-pressed') || '', stored: localStorage.getItem('bd.massDone') || '' }), i);
    const zoneIs = (id) => p.waitForFunction((want) => document.querySelector('#sheet-body .zone.open > [data-act="mz"]')?.dataset.id === want, id, { timeout: 15000 }).then(() => true).catch(() => false);
    const textIs = (re) => p.waitForFunction((src) => new RegExp(src).test(document.querySelector('#zone-timer')?.textContent || ''), re, { timeout: 15000 }).then(() => true).catch(() => false);
    await tapRun('[data-act="mwho"][data-v="self"]'); await tapRun('[data-act="mzview"][data-v="plan"]');
    const run0 = await runNow(0);
    await p.evaluate(() => { window.__bdTickMs = 12; });
    await tapRun('[data-act="mday-run"][data-i="0"]', 0);
    const run1 = await runNow(0);
    const side1 = await textIs('^Side 1: \\d+ s left \\(zone 1 of 3\\)$');
    const runSide = await runNow(0);
    const toCalf = await zoneIs('calf'); const run2 = await runNow(0);
    const toShin = await zoneIs('shin'); const run3 = await runNow(0);
    // at the end the last zone closes and the panel shows the day's tick (on a phone the open zone hid it)
    const ended = await p.waitForFunction(() => document.querySelector('#sheet-body [data-act="mdone"][data-i="0"]')?.getAttribute('aria-pressed') === 'true', null, { timeout: 15000 }).then(() => true).catch(() => false); await p.waitForTimeout(100); const run4 = await runNow(0);
    const tickSeen = await p.evaluate(() => { const b = document.querySelector('#sheet-body').getBoundingClientRect(), r = document.querySelector('#sheet-body [data-act="mdone"][data-i="0"]').getBoundingClientRect(); return r.top >= b.top && r.bottom <= b.bottom; });
    // day 4 on your own: three zones, not four; "stop" ends it
    await p.evaluate(() => { window.__bdTickMs = 400; });
    await tapRun('[data-act="mday-run"][data-i="3"]', 100); const run5 = await runNow(3);
    await tapRun('[data-act="mday-run"][data-i="3"]', 100); const run6 = await runNow(3);
    // with a helper: four zones; opening another zone ends the run
    await tapRun('[data-act="mwho"][data-v="partner"]'); await tapRun('[data-act="mday-run"][data-i="3"]', 100); const run7 = await runNow(3);
    await tapRun('[data-act="mz"][data-id="lats"]', 900); const run8 = await runNow(3);
    const runMissing = await p.evaluate('[...(globalThis.__i18nMissing || [])]');
    await tapRun('[data-act="mwho"][data-v="self"]');
    await p.evaluate(() => { delete window.__bdTickMs; localStorage.removeItem('bd.massDone'); localStorage.removeItem('bd.massWho'); document.querySelector('[data-act="showall"]').click(); }); await p.waitForTimeout(400);
    check('massage gun: a day of the plan runs zone by zone and ticks itself',
      run0.pressed === 'false' && /Start day 1: timed zone by zone/.test(run0.label) && run1.pressed === 'true' && run1.label === 'Stop the timer for day 1' && run1.open === 'sole' && /^Get into position: starts in \d+ s \(zone 1 of 3\)$/.test(run1.text) && side1
      && toCalf && /\(zone 2 of 3\)$/.test(run2.text) && run2.lit === 'lateral head of gastrocnemius,medial head of gastrocnemius,soleus' && toShin && /\(zone 3 of 3\)$/.test(run3.text)
      && ended && run4.pressed === 'false' && run4.ticked === 'true' && run4.toast === 'Day 1 is finished and ticked.' && /"days":\[0\]/.test(run4.stored) && run4.open === '' && tickSeen
      && /^prep:\d+:44px$/.test(run1.big) && /^count:\d+:44px$/.test(runSide.big) && run4.big === '' && run6.big === ''
      && run5.pressed === 'true' && run5.open === 'upper-trap' && /\(zone 1 of 3\)$/.test(run5.text) && run6.pressed === 'false' && !/zone 1 of/.test(run6.text) && run6.ticked === 'false'
      && run7.pressed === 'true' && /\(zone 1 of 4\)$/.test(run7.text) && run8.pressed === 'false' && run8.open === 'lats' && !/zone \d of/.test(run8.text) && !runMissing.length,
      `before: "${run0.label}" | started: "${run1.label}", zone ${run1.open}, "${run1.text}", big number ${run1.big} | side 1 reached: ${side1} (big number ${runSide.big}; after the end: "${run4.big}") | moved on to calf: ${toCalf} ("${run2.text}", lit: ${run2.lit.split(',').length} muscles) | to shin: ${toShin} ("${run3.text}") | ended: ${ended}, notice "${run4.toast}", day ticked: ${run4.ticked}, zone left open: "${run4.open}", tick in sight: ${tickSeen}, stored ${run4.stored} | day 4 alone: "${run5.text}", after stop pressed=${run6.pressed} | day 4 with a helper: "${run7.text}", after opening another zone pressed=${run8.pressed}, open ${run8.open}${runMissing.length ? ' | untranslated: ' + runMissing.join(', ') : ''}`);
  }
  {
    // The countdown goes by the clock, not by ticks: a phone stops the ticks while its
    // screen is off or another app is in front. The test moves the clock forward
    // (as if the page had been hidden) and says "visible again": 25 s later the
    // 30-second side has 5 s or less left; 10 s after that, side 1 is over and
    // side 2 starts in full from that moment.
    await p.evaluate(() => { const b = document.querySelector('[data-tab="massage"]'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); await p.waitForTimeout(300);
    const tapClock = async (sel, ms = 300) => { await p.evaluate((q) => document.querySelector('#sheet-body ' + q).click(), sel); await p.waitForTimeout(ms); };
    const clockNow = () => p.evaluate(() => ({ text: document.querySelector('#zone-timer')?.textContent || '', big: document.querySelector('#zone-count')?.textContent || '', toast: document.querySelector('#toast').hidden ? '' : document.querySelector('#toast').textContent }));
    const jump = async (ms) => { await p.evaluate((d) => { window.__realNow ||= Date.now.bind(Date); window.__skew = (window.__skew || 0) + d; Date.now = () => window.__realNow() + window.__skew; document.dispatchEvent(new Event('visibilitychange')); }, ms); await p.waitForTimeout(150); };
    await tapClock('[data-act="mzview"][data-v="zones"]'); await tapClock('[data-act="mz"][data-id="palm"]', 900);
    await tapClock('[data-act="mz-timer"]', 150);
    const ck0 = await clockNow();
    await jump(25000); const ck1 = await clockNow();
    await jump(10000); const ck2 = await clockNow();
    await jump(31000); const ck3 = await clockNow();
    await p.evaluate(() => { if (window.__realNow) Date.now = window.__realNow; delete window.__skew; delete window.__realNow; document.querySelector('[data-act="showall"]').click(); }); await p.waitForTimeout(300);
    const left = (x) => +(/(\d+) s left/.exec(x.text) || [])[1];
    check('massage gun: the countdown goes by the clock (catches up after the screen was off)',
      /^Side 1: (30|29) s left$/.test(ck0.text) && /^Side 1: \d s left$/.test(ck1.text) && left(ck1) <= 5 && left(ck1) >= 3 && ck1.big === String(left(ck1))
      && /^Side 2: (30|29) s left$/.test(ck2.text) && ck2.toast === 'Now the other side' && /^Both sides done/.test(ck3.text) && ck3.toast === 'Palm: both sides done' && ck3.big === '',
      `started: "${ck0.text}" | clock +25 s: "${ck1.text}" (big number ${ck1.big}) | +10 s more: "${ck2.text}", notice "${ck2.toast}" | +31 s more: "${ck3.text}", notice "${ck3.toast}"`);
  }
  {
    // Pause: the time left on the side is kept, however long the pause lasts, and
    // "Resume" goes on from there. The test moves the clock as above: 10 s into a
    // 30-second side it pauses, a minute passes (still 20 s left, big number grey),
    // it resumes (20 s left), and 21 s later side 2 begins. A day's run pauses the
    // same way, in the seconds to get into position too, and stays the same run.
    // Opening another zone while it is paused still ends the countdown.
    await p.evaluate(() => { const b = document.querySelector('[data-tab="massage"]'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); await p.waitForTimeout(300);
    const tapP = async (sel, ms = 300) => { await p.evaluate((q) => document.querySelector('#sheet-body ' + q).click(), sel); await p.waitForTimeout(ms); };
    const pNow = () => p.evaluate(() => ({ text: document.querySelector('#zone-timer')?.textContent || '', big: document.querySelector('#zone-count') ? `${document.querySelector('#zone-count').className || 'count'}:${document.querySelector('#zone-count').textContent}` : '',
      btn: document.querySelector('#sheet-body [data-act="mz-pause"]')?.textContent || '', stop: document.querySelector('#sheet-body .zone.open [data-act="mz-timer"]')?.textContent || '', toast: document.querySelector('#toast').hidden ? '' : document.querySelector('#toast').textContent,
      day: document.querySelector('#sheet-body [data-act="mday-run"][data-i="0"]')?.getAttribute('aria-pressed') || '', open: document.querySelector('#sheet-body .zone.open > [data-act="mz"]')?.dataset.id || '' }));
    const jumpP = async (ms) => { await p.evaluate((d) => { window.__realNow ||= Date.now.bind(Date); window.__skew = (window.__skew || 0) + d; Date.now = () => window.__realNow() + window.__skew; document.dispatchEvent(new Event('visibilitychange')); }, ms); await p.waitForTimeout(150); };
    await tapP('[data-act="mzview"][data-v="zones"]'); await tapP('[data-act="mz"][data-id="palm"]', 900);
    const pa0 = await pNow();
    await tapP('[data-act="mz-timer"]', 150); await jumpP(10000); const pa1 = await pNow();
    await tapP('[data-act="mz-pause"]', 150); const pa2 = await pNow();
    await jumpP(60000); await p.waitForTimeout(400); const pa3 = await pNow();
    await tapP('[data-act="mz-pause"]', 150); const pa4 = await pNow();
    await jumpP(21000); const pa5 = await pNow();
    await tapP('[data-act="mz-pause"]', 150); const pa6 = await pNow();
    await tapP('[data-act="mz"][data-id="calf"]', 900); const pa7 = await pNow();
    // a day's run, paused while getting into position
    await tapP('[data-act="mwho"][data-v="self"]'); await tapP('[data-act="mzview"][data-v="plan"]');
    await tapP('[data-act="mday-run"][data-i="0"]', 150); const pd0 = await pNow();
    await tapP('[data-act="mz-pause"]', 150); await jumpP(45000); await p.waitForTimeout(400); const pd1 = await pNow();
    await tapP('[data-act="mz-pause"]', 150); await jumpP(11000); const pd2 = await pNow();
    await tapP('[data-act="mday-run"][data-i="0"]', 150); const pd3 = await pNow();
    const pauseMissing = await p.evaluate('[...(globalThis.__i18nMissing || [])]');
    await p.evaluate(() => { if (window.__realNow) Date.now = window.__realNow; delete window.__skew; delete window.__realNow; localStorage.removeItem('bd.massDone'); localStorage.removeItem('bd.massWho'); document.querySelector('[data-act="showall"]').click(); }); await p.waitForTimeout(400);
    const leftP = (x) => +(/(\d+) s left/.exec(x.text) || [])[1];
    check('massage gun: Pause keeps the time left on the side, Resume goes on from there',
      pa0.btn === '' && pa1.btn === 'Pause' && pa1.stop === 'Stop timer' && /^Side 1: \d+ s left$/.test(pa1.text) && leftP(pa1) <= 20 && leftP(pa1) >= 18 && pa1.big === `count:${leftP(pa1)}`
      && pa2.btn === 'Resume' && pa2.text === `Paused: side 1, ${leftP(pa1)} s left` && pa2.big === `prep:${leftP(pa1)}`
      && pa3.text === pa2.text && pa3.big === pa2.big && pa3.toast !== 'Now the other side'
      && pa4.btn === 'Pause' && /^Side 1: \d+ s left$/.test(pa4.text) && leftP(pa4) <= leftP(pa1) && leftP(pa4) >= leftP(pa1) - 1 && pa4.big === `count:${leftP(pa4)}`
      && /^Side 2: (30|29) s left$/.test(pa5.text) && pa5.toast === 'Now the other side'
      && /^Paused: side 2, \d+ s left$/.test(pa6.text) && pa7.open === 'calf' && pa7.btn === '' && pa7.big === '' && pa7.stop === 'Start timer'
      && pd0.day === 'true' && /^Get into position: starts in (10|9) s \(zone 1 of 3\)$/.test(pd0.text)
      && pd1.day === 'true' && /^Paused: (10|9) s left to get into position \(zone 1 of 3\)$/.test(pd1.text) && pd1.btn === 'Resume' && /^prep:/.test(pd1.big) && pd1.open === 'sole'
      && pd2.day === 'true' && /^Side 1: \d+ s left \(zone 1 of 3\)$/.test(pd2.text) && pd2.btn === 'Pause' && pd2.open === 'sole'
      && pd3.day === 'false' && pd3.btn === '' && !pauseMissing.length,
      `before: button "${pa0.btn}" | 10 s in: "${pa1.text}", button "${pa1.btn}", big number ${pa1.big} | paused: "${pa2.text}", button "${pa2.btn}", big number ${pa2.big} | a minute later: "${pa3.text}" | resumed: "${pa4.text}", button "${pa4.btn}" | +21 s: "${pa5.text}", notice "${pa5.toast}" | paused on side 2: "${pa6.text}", then another zone opened: open ${pa7.open}, button "${pa7.btn}", "${pa7.stop}" | day run: "${pd0.text}" | paused 45 s: "${pd1.text}", day button pressed=${pd1.day} | resumed +11 s: "${pd2.text}" | stopped: pressed=${pd3.day}${pauseMissing.length ? ' | untranslated: ' + pauseMissing.join(', ') : ''}`);
  }
  {
    // A day's run can skip a zone (too sore today): the next zone opens at once with its
    // 10 seconds to get into position; a paused zone can be skipped too; skipping the last
    // zone ends the day, ticked as usual. One zone timed alone has no Skip button.
    await p.evaluate(() => { localStorage.removeItem('bd.massDone'); const b = document.querySelector('[data-tab="massage"]'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); await p.waitForTimeout(300);
    const tapK = async (sel, ms = 300) => { await p.evaluate((q) => document.querySelector('#sheet-body ' + q).click(), sel); await p.waitForTimeout(ms); };
    const kNow = () => p.evaluate(() => ({ text: document.querySelector('#zone-timer')?.textContent || '', skip: document.querySelector('#sheet-body [data-act="mz-skip"]')?.textContent || '', pause: document.querySelector('#sheet-body [data-act="mz-pause"]')?.textContent || '',
      toast: document.querySelector('#toast').hidden ? '' : document.querySelector('#toast').textContent, open: document.querySelector('#sheet-body .zone.open > [data-act="mz"]')?.dataset.id || '',
      day: document.querySelector('#sheet-body [data-act="mday-run"][data-i="0"]')?.getAttribute('aria-pressed') || '', ticked: document.querySelector('#sheet-body [data-act="mdone"][data-i="0"]')?.getAttribute('aria-pressed') || '',
      st: document.querySelectorAll('#sheet-body .day-st [data-act="stretch"]').length }));
    await tapK('[data-act="mwho"][data-v="self"]'); await tapK('[data-act="mzview"][data-v="zones"]');
    await p.evaluate(() => { if (!document.querySelector('#sheet-body .zone.open > [data-act="mz"][data-id="palm"]')) document.querySelector('#sheet-body [data-act="mz"][data-id="palm"]').click(); }); await p.waitForTimeout(900);
    await tapK('.zone.open [data-act="mz-timer"]', 150); const sk0 = await kNow(); await tapK('.zone.open [data-act="mz-timer"]', 150);
    await tapK('[data-act="mzview"][data-v="plan"]'); await tapK('[data-act="mday-run"][data-i="0"]', 150); const sk1 = await kNow();
    // the first skip with the keyboard: the focus is on Skip again in the new zone
    await p.focus('#sheet-body [data-act="mz-skip"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(900); const sk2 = await kNow();
    const sk2at = await p.evaluate(() => document.activeElement?.dataset?.act || document.activeElement?.id || 'BODY');
    await tapK('[data-act="mz-pause"]', 150); const sk2p = await kNow();
    await tapK('[data-act="mz-skip"]', 900); const sk3 = await kNow();
    await tapK('[data-act="mz-skip"]', 600); const sk4 = await kNow();
    const skipMissing = await p.evaluate('[...(globalThis.__i18nMissing || [])]');
    await p.evaluate(() => { localStorage.removeItem('bd.massDone'); localStorage.removeItem('bd.massWho'); document.querySelector('[data-act="showall"]').click(); }); await p.waitForTimeout(400);
    check("massage gun: a day's run can skip a zone",
      sk0.pause === 'Pause' && sk0.skip === '' && sk1.skip === 'Skip' && sk1.open === 'sole' && /\(zone 1 of 3\)$/.test(sk1.text)
      && sk2.open === 'calf' && /^Get into position: starts in (10|9) s \(zone 2 of 3\)$/.test(sk2.text) && /^Next zone: /.test(sk2.toast) && sk2.day === 'true' && sk2at === 'mz-skip'
      && /^Paused: /.test(sk2p.text) && sk3.open === 'shin' && /^Get into position: starts in (10|9) s \(zone 3 of 3\)$/.test(sk3.text) && sk3.pause === 'Pause'
      && sk4.toast === 'Day 1 is finished and ticked.' && sk4.day === 'false' && sk4.ticked === 'true' && sk4.skip === '' && sk4.open === '' && sk3.st === 0 && sk4.st === 4 && !skipMissing.length,
      `one zone alone: Skip button "${sk0.skip}" | day run: "${sk1.text}", button "${sk1.skip}" | skipped with Enter: zone ${sk2.open}, "${sk2.text}", notice "${sk2.toast}", focus on ${sk2at} | paused ("${sk2p.text}") then skipped: zone ${sk3.open}, "${sk3.text}" | last zone skipped: notice "${sk4.toast}", day button pressed=${sk4.day}, ticked=${sk4.ticked}, the day's stretches listed: ${sk4.st}${skipMissing.length ? ' | untranslated: ' + skipMissing.join(', ') : ''}`);
  }
  {
    // An activity (running…) also has a short run for just before it: 30 seconds a side
    // instead of the zone's own time, and at the end the warm-up, not the stretches.
    // A sore place has no such button, nor has a day at a desk (no exercise to warm up for).
    await p.evaluate(() => { const b = document.querySelector('[data-tab="massage"]'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); await p.waitForTimeout(300);
    const tapB = async (sel, ms = 300) => { await p.evaluate((q) => document.querySelector('#sheet-body ' + q).click(), sel); await p.waitForTimeout(ms); };
    const bNow = () => p.evaluate(() => { const b = document.querySelector('#sheet-body'); return {
      before: b.querySelector('[data-act="mpick-run"][data-before]')?.textContent.trim() || '', main: b.querySelector('[data-act="mpick-run"]:not([data-before])')?.textContent.trim() || '',
      text: document.querySelector('#zone-timer')?.textContent || '', open: b.querySelector('.zone.open > [data-act="mz"]')?.dataset.id || '',
      hints: [...b.querySelectorAll('[data-act="mpick-run"] ~ p.hint')].map((x) => x.textContent.trim()).join(' / '), list: b.querySelectorAll('.day-st [data-act="stretch"]').length }; });
    await tapB('[data-act="mwho"][data-v="self"]');
    // the basics point to it: a button under "Before exercise" opens the list of activities
    await tapB('[data-act="mzview"][data-v="how"]');
    const bfHow = await p.evaluate(() => document.querySelector('#sheet-body [data-act="mz-before"]')?.textContent.trim() || '');
    await tapB('[data-act="mz-before"]', 400);
    const bfGo = await p.evaluate(() => { const b = document.querySelector('#sheet-body'), a = document.activeElement, h = [...b.querySelectorAll('.h3')].find((x) => /just done or about to start/.test(x.textContent));
      // in sight: the heading and the focused item inside the panel (it may stay lower down when the panel cannot scroll further)
      const r = b.getBoundingClientRect(), hr = h?.getBoundingClientRect(), ar = a?.getBoundingClientRect();
      return { view: b.querySelector('[data-act="mzview"][aria-pressed="true"]')?.dataset.v || '', focus: a?.dataset?.id || '', head: h ? Math.round(hr.top - r.top) : null, seen: !!h && hr.top >= r.top - 2 && ar.bottom <= r.bottom + 1, top: Math.round(b.scrollTop) }; });
    await tapB('[data-act="mzview"][data-v="sore"]');
    await tapB('[data-act="mpick"][data-id="neck"]', 600); const bf0 = await bNow();
    await tapB('[data-act="mpick"][data-id="desk"]', 600); const bfDesk = await bNow();
    await tapB('[data-act="mpick"][data-id="run"]', 600); const bf1 = await bNow();
    await p.evaluate(() => { window.__bdTickMs = 100; });
    await tapB('[data-act="mpick-run"][data-before]', 0);
    const bf2side = await p.waitForFunction(() => /^Side 1: /.test(document.querySelector('#zone-timer')?.textContent || ''), null, { timeout: 15000 }).then(() => true).catch(() => false);
    const bf2 = await bNow();
    await p.evaluate(() => { window.__bdTickMs = 1000; });
    for (let k = 0; k < 7; k++) { if (!(await p.evaluate(() => !!document.querySelector('#sheet-body [data-act="mz-skip"]')))) break; await tapB('[data-act="mz-skip"]', 250); }
    const bf3 = await bNow();
    const bfMissing = await p.evaluate('[...(globalThis.__i18nMissing || [])]');
    await p.evaluate(() => { delete window.__bdTickMs; document.querySelector('#sheet-body [data-act="mpick"][aria-pressed="true"]')?.click(); localStorage.removeItem('bd.massWho'); document.querySelector('[data-act="showall"]').click(); }); await p.waitForTimeout(400);
    const left = +((bf2.text.match(/^Side 1: (\d+) s left/) || [])[1] || 0);
    check('massage gun: an activity has a short run for before exercise',
      bfHow === '▶ Time it: choose an activity (30 seconds a side before exercise)' && bfGo.view === 'sore' && bfGo.focus === 'run' && bfGo.seen
      && bf0.before === '' && bfDesk.before === '' && /^▶ Time these \d+ zones/.test(bfDesk.main) && bf1.before === '▶ Before exercise: 30 seconds a side, about 8 min' && bf1.main === '▶ Time these 7 zones one after another'
      && bf2side && bf2.open === 'calf' && left > 0 && left <= 30 && /\(before exercise, zone 1 of 7\)$/.test(bf2.text) && bf2.before === ''
      && bf3.open === '' && bf3.hints === '✓ All 7 zones done. Now your dynamic warm-up.' && bf3.list === 0 && !bfMissing.length,
      `Basics: "${bfHow}" → view ${bfGo.view}, the activities' heading ${bfGo.head} px from the panel's top (scrolled ${bfGo.top} px, heading and first item in sight: ${bfGo.seen}), focus on ${bfGo.focus} | neck (a sore place): "${bf0.before}" | desk: "${bfDesk.before}" beside "${bfDesk.main}" | running (an activity): "${bf1.before}" beside "${bf1.main}" | started: zone ${bf2.open}, "${bf2.text}" (the calf's own time is 90 s) | skipped to the end: "${bf3.hints}", stretches listed: ${bf3.list}${bfMissing.length ? ' | untranslated: ' + bfMissing.join(', ') : ''}`);
  }
  {
    // A sore place's zones go on the home sheet with one press (on your own, without the
    // zones out of reach; a zone already there is not added twice); pressed again, they come off.
    await p.evaluate(() => { localStorage.removeItem('bd.homeSheet'); const b = document.querySelector('[data-tab="massage"]'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); await p.waitForTimeout(300);
    const tapH = async (sel, ms = 300) => { await p.evaluate((q) => document.querySelector('#sheet-body ' + q).click(), sel); await p.waitForTimeout(ms); };
    const hNow = () => p.evaluate(() => ({ btn: document.querySelector('#sheet-body [data-act="mpick-sheet"]')?.textContent.trim() || '', pressed: document.querySelector('#sheet-body [data-act="mpick-sheet"]')?.getAttribute('aria-pressed') || '',
      sheet: JSON.parse(localStorage.getItem('bd.homeSheet') || '[]').map((x) => `${x.type}:${x.id}:${x.who || ''}`).join(',') }));
    await tapH('[data-act="mwho"][data-v="self"]'); await tapH('[data-act="mzview"][data-v="sore"]');
    await tapH('[data-act="mpick"][data-id="neck"]', 500); const hs0 = await hNow();
    await tapH('[data-act="mpick-sheet"]'); const hs1 = await hNow();
    await tapH('[data-act="mpick-sheet"]'); const hs2 = await hNow();
    // a zone already on the sheet (added alone, with a helper's wording) is kept, the others are added
    await p.evaluate(() => localStorage.setItem('bd.homeSheet', JSON.stringify([{ type: 'mz', id: 'pecs', who: 'partner' }])));
    await tapH('[data-act="mpick"][data-id="neck"]', 300); await tapH('[data-act="mpick"][data-id="neck"]', 500); await tapH('[data-act="mpick-sheet"]'); const hs3 = await hNow();
    const hsMissing = await p.evaluate('[...(globalThis.__i18nMissing || [])]');
    await p.evaluate(() => { localStorage.removeItem('bd.homeSheet'); localStorage.removeItem('bd.massWho'); document.querySelector('#sheet-body [data-act="mpick"][aria-pressed="true"]')?.click(); document.querySelector('[data-act="showall"]').click(); }); await p.waitForTimeout(400);
    check("massage gun: a sore place's zones go on the home sheet with one press",
      hs0.btn === 'Put these 3 zones on the home sheet' && hs0.pressed === 'false' && hs0.sheet === ''
      && hs1.sheet === 'mz:upper-trap:self,mz:pecs:self,mz:rear-shoulder:self' && hs1.pressed === 'true' && hs1.btn === 'These 3 zones are on the home sheet (tap to take them off)'
      && hs2.sheet === '' && hs2.pressed === 'false' && hs3.sheet === 'mz:pecs:partner,mz:upper-trap:self,mz:rear-shoulder:self' && hs3.pressed === 'true' && !hsMissing.length,
      `neck, on your own: "${hs0.btn}" | pressed: ${hs1.sheet} ("${hs1.btn}") | pressed again: "${hs2.sheet}" | with the chest zone already there: ${hs3.sheet}${hsMissing.length ? ' | untranslated: ' + hsMissing.join(', ') : ''}`);
  }
  {
    // Spoken cues: off unless chosen; on, the phone's voice says where to get into position,
    // "Start", "Now the other side" and "both sides done". The test replaces the voice with a recorder.
    await p.evaluate(() => { localStorage.removeItem('bd.massVoice'); window.__said = []; window.__cut = [];
      // the recorder "talks" for 50 ms by the clock; a sentence stopped before that is noted in __cut
      // (by the clock, not a timer: a busy page runs a late timer after the next tick, which would look like a cut)
      Object.defineProperty(window, 'speechSynthesis', { value: { speak: (u) => { window.__said.push(`${u.text}|${u.lang}`); window.__talking = { text: u.text, until: performance.now() + 50 }; },
        cancel: () => { if (window.__talking && performance.now() < window.__talking.until) window.__cut.push(window.__talking.text); window.__talking = null; } }, configurable: true });
      const b = document.querySelector('[data-tab="massage"]'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); await p.waitForTimeout(300);
    const tapV = async (sel, ms = 300) => { await p.evaluate((q) => document.querySelector('#sheet-body ' + q).click(), sel); await p.waitForTimeout(ms); };
    await tapV('[data-act="mzview"][data-v="zones"]');
    const v0 = await p.evaluate(() => ({ sw: document.querySelector('#sheet-body [data-act="mvoice"]')?.getAttribute('aria-checked') || '', how: false }));
    await p.evaluate(() => { window.__bdTickMs = 20; }); await p.evaluate(() => { if (!document.querySelector('#sheet-body .zone.open > [data-act="mz"][data-id="palm"]')) document.querySelector('#sheet-body [data-act="mz"][data-id="palm"]').click(); }); await p.waitForTimeout(700);
    await tapV('.zone.open [data-act="mz-timer"]', 0);
    await p.waitForFunction(() => /^Both sides done/.test(document.querySelector('#zone-timer')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
    const saidOff = await p.evaluate(() => window.__said.slice());
    await tapV('[data-act="mvoice"]'); const v1 = await p.evaluate(() => ({ sw: document.querySelector('#sheet-body [data-act="mvoice"]')?.getAttribute('aria-checked'), stored: localStorage.getItem('bd.massVoice'), said: window.__said.slice() }));
    await p.evaluate(() => { window.__said = []; });
    await tapV('.zone.open [data-act="mz-timer"]', 0);
    await p.waitForFunction(() => /^Both sides done/.test(document.querySelector('#zone-timer')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(100);
    const saidOn = await p.evaluate(() => window.__said.slice());
    // a day of the plan: where to be first, then each zone's start, side and the next zone, and the end
    await p.evaluate(() => { window.__said = []; localStorage.removeItem('bd.massDone'); }); await tapV('[data-act="mzview"][data-v="plan"]');
    await tapV('[data-act="mday-run"][data-i="0"]', 0);
    await p.waitForFunction(() => document.querySelector('#sheet-body [data-act="mdone"][data-i="0"]')?.getAttribute('aria-pressed') === 'true', null, { timeout: 20000 }).catch(() => {});
    const saidRun = await p.evaluate(() => window.__said.map((x) => x.split('|')[0]));
    const cutRun = await p.evaluate(() => window.__cut.join(' / ')); // "Next zone" must not be cut off by the zone it leaves
    await p.evaluate(() => localStorage.removeItem('bd.massDone'));
    // a name with a bracketed part is said with a pause instead of the brackets
    await p.evaluate(() => { window.__said = []; }); await tapV('[data-act="mzview"][data-v="zones"]');
    await p.evaluate(() => { if (!document.querySelector('#sheet-body .zone.open > [data-act="mz"][data-id="mid-back"]')) document.querySelector('#sheet-body [data-act="mz"][data-id="mid-back"]').click(); }); await p.waitForTimeout(600);
    await tapV('.zone.open [data-act="mz-timer"]', 200); await tapV('.zone.open [data-act="mz-timer"]', 100);
    const saidBracket = await p.evaluate(() => window.__said[0] || '');
    // Stop, Pause or the switch off while a cue is being said: the voice stops at once
    const cutBy = async (second) => p.evaluate((act) => {
      window.__cut = []; window.__talking = null;
      document.querySelector('#sheet-body .zone.open [data-act="mz-timer"]').click();
      document.querySelector(`#sheet-body [data-act="${act}"]`).click();
      const stop = document.querySelector('#sheet-body .zone.open [data-act="mz-timer"]');
      if (/Stop/.test(stop.textContent)) stop.click();
      return window.__cut.join(' / ');
    }, second);
    const cutStop = await cutBy('mz-timer'), cutPause = await cutBy('mz-pause');
    const cutOff = await p.evaluate(() => { window.__cut = []; window.__talking = null; const sw = () => document.querySelector('#sheet-body [data-act="mvoice"]'); sw().click(); sw().click(); sw().click(); return window.__cut.join(' / '); }); // on → off → on (said) → off
    await p.waitForTimeout(100);
    // a voice list the browser will not take (here plain objects): the cue is still spoken, in the browser's own voice
    await p.evaluate(() => { window.__said = []; window.speechSynthesis.getVoices = () => [{ lang: 'zh-HK', name: 'x' }, { lang: 'en-US', name: 'y' }]; });
    await tapV('[data-act="mvoice"]'); await tapV('[data-act="mvoice"]');
    const saidOddVoices = await p.evaluate(() => window.__said.join());
    // a device with no voice for the language: switched on, a message says so and nothing is spoken
    await p.evaluate(() => { document.querySelector('#sheet-body [data-act="mvoice"][aria-checked="true"]')?.click(); });
    await p.evaluate(() => { window.__said = []; window.speechSynthesis.getVoices = () => [{ lang: 'zh-TW', name: 'z' }]; document.querySelector('#toast').hidden = true; });
    await tapV('[data-act="mvoice"]');
    const noVoice = await p.evaluate(() => ({ toast: document.querySelector('#toast').hidden ? '' : document.querySelector('#toast').textContent, said: window.__said.length }));
    await tapV('[data-act="mvoice"]');
    const howHasIt = await p.evaluate(() => { document.querySelector('#sheet-body [data-act="mzview"][data-v="how"]').click(); return !!document.querySelector('#sheet-body [data-act="mvoice"]'); });
    await p.evaluate(() => { delete window.__bdTickMs; localStorage.removeItem('bd.massVoice'); delete window.speechSynthesis; }); await p.waitForTimeout(100);
    // a browser that cannot speak at all: switched on, a message says the countdown will only beep
    await p.evaluate(() => { document.querySelector('#sheet-body [data-act="mzview"][data-v="zones"]').click(); document.querySelector('#sheet-body [data-act="mvoice"][aria-checked="true"]')?.click(); document.querySelector('#toast').hidden = true; }); await p.waitForTimeout(200);
    await tapV('[data-act="mvoice"]');
    const noSpeech = await p.evaluate(() => (document.querySelector('#toast').hidden ? '' : document.querySelector('#toast').textContent));
    await p.evaluate(() => { document.querySelector('#sheet-body [data-act="mzview"][data-v="zones"]').click(); document.querySelector('#sheet-body [data-act="mvoice"][aria-checked="true"]')?.click(); document.querySelector('#sheet-body [data-act="mzview"][data-v="how"]').click(); document.querySelector('[data-act="showall"]').click(); }); await p.waitForTimeout(300);
    const vMissing = await p.evaluate('[...(globalThis.__i18nMissing || [])]');
    check('massage gun: spoken cues, off unless chosen',
      v0.sw === 'false' && saidOff.length === 0 && v1.sw === 'true' && v1.stored === 'true' && v1.said.join() === 'Spoken cues are on|en-US'
      && saidOn.join(' / ') === 'Start: Palm|en-US / Now the other side|en-US / Palm: both sides done|en-US' && !howHasIt && !vMissing.length
      && saidBracket === 'Start: Upper back, between the shoulder blades|en-US' && saidOddVoices === 'Spoken cues are on|en-US'
      && cutRun === '' && cutStop === 'Start: Upper back, between the shoulder blades' && cutPause === 'Start: Upper back, between the shoulder blades' && cutOff === 'Spoken cues are on'
      && noVoice.toast.startsWith('This device has no English voice') && noVoice.said === 0 && noSpeech.startsWith('This browser cannot speak') && saidRun.join(' / ') === 'Get into position: Sole of the foot / Start: Sole of the foot / Now the other side / Next zone: Calf / Start: Calf / Now the other side / Next zone: Front and outside of the shin / Start: Front and outside of the shin / Now the other side / Day 1 is finished and ticked.',
      `switch at first: ${v0.sw}, said with it off: ${saidOff.length} | switched on: ${v1.sw} (stored ${v1.stored}), said "${v1.said.join()}" | a zone timed: ${saidOn.join(' / ')} | day 1 run: ${saidRun.join(' / ')} | a bracketed name: "${saidBracket}" | with a voice list the browser refuses: "${saidOddVoices}" | cut off during the day's run: "${cutRun}" | cut off by Stop: "${cutStop}", by Pause: "${cutPause}", by the switch: "${cutOff}" | no English voice: "${noVoice.toast.slice(0, 40)}", said ${noVoice.said} | no speech at all: "${noSpeech.slice(0, 40)}" | switch in Basics: ${howHasIt}${vMissing.length ? ' | untranslated: ' + vMissing.join(', ') : ''}`);
  }
  {
    // The massage view chosen last comes back on the next visit (a new tab, same storage).
    await p.evaluate(() => { const b = document.querySelector('[data-tab="massage"]'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector('#sheet-body [data-act="mzview"][data-v="plan"]').click()); await p.waitForTimeout(200);
    const np = await p.context().newPage();
    await np.goto(`${base}?lang=en`); await np.waitForFunction('window.__bd && window.__bd.app.ready', null, { timeout: 120000 });
    await np.evaluate(() => document.querySelector('[data-tab="massage"]').click()); await np.waitForTimeout(300);
    const nextVisit = await np.evaluate(() => document.querySelector('#sheet-body [data-act="mzview"][aria-pressed="true"]')?.dataset.v || '');
    await np.close();
    await p.evaluate(() => document.querySelector('#sheet-body [data-act="mzview"][data-v="how"]').click()); await p.waitForTimeout(200);
    const backToHow = await p.evaluate(() => localStorage.getItem('bd.massView'));
    check('massage gun: the view chosen last comes back on the next visit', nextVisit === 'plan' && backToHow === '"how"', `5-day plan chosen, next visit opens on: ${nextVisit}; Basics chosen again, stored: ${backToHow}`);
  }
  {
    // A ticked day lists its stretches once, under its tick (during a day's run nobody
    // reaches the stretches inside each zone). Not while a zone is open: that zone's card
    // shows its own, and the same stretch card must not be in the panel twice.
    await p.evaluate(() => { localStorage.removeItem('bd.massDone'); const b = document.querySelector('[data-tab="massage"]'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); await p.waitForTimeout(300);
    const tapD = async (sel, ms = 300) => { await p.evaluate((q) => document.querySelector('#sheet-body ' + q).click(), sel); await p.waitForTimeout(ms); };
    const dNow = () => p.evaluate(() => ({
      btns: [...document.querySelectorAll('#sheet-body [data-act="mday-st"]')].map((x) => `${+x.dataset.i + 1}:${x.textContent.trim()}:${x.getAttribute('aria-expanded')}`).join(' / '),
      list: [...document.querySelectorAll('#sheet-body .day-st [data-act="stretch"] b')].map((x) => x.textContent.trim()).join(' | '),
      steps: document.querySelectorAll('#sheet-body .day-st ol.steps li').length, twice: (() => { const ids = [...document.querySelectorAll('#sheet-body [data-act="stretch"]')].map((x) => x.dataset.id); return ids.length - new Set(ids).size; })() }));
    await tapD('[data-act="mzview"][data-v="plan"]');
    const ds0 = await dNow();
    await tapD('[data-act="mdone"][data-i="3"]'); const ds1 = await dNow();
    await tapD('[data-act="mday-st"][data-i="3"]'); const ds2 = await dNow();
    await tapD('.day-st [data-act="stretch"]', 200);
    await p.waitForFunction(() => document.querySelectorAll('#sheet-body .day-st ol.steps li').length > 0, null, { timeout: 15000 }).catch(() => {});
    const ds3 = await dNow();
    // day 5 shares one stretch with day 4: opening its list closes day 4's, so no card is there twice
    await tapD('[data-act="mdone"][data-i="4"]'); await tapD('[data-act="mday-st"][data-i="4"]'); const ds4 = await dNow();
    await tapD('[data-act="mz"][data-id="lats"]', 900); const ds5 = await dNow();
    await tapD('[data-act="mz"][data-id="lats"]', 500); const ds6 = await dNow();
    await tapD('[data-act="mdone"][data-i="4"]'); const ds7 = await dNow();
    const dsMissing = await p.evaluate('[...(globalThis.__i18nMissing || [])]');
    await p.evaluate(() => { localStorage.removeItem('bd.massDone'); document.querySelector('[data-act="showall"]').click(); }); await p.waitForTimeout(400);
    check('massage gun: a ticked day lists its stretches under the tick',
      ds0.btns === '' && ds1.btns === '4:Stretch afterwards: the 6 stretches for this day:false' && ds1.list === ''
      && /:true$/.test(ds2.btns) && ds2.list.split(' | ').length === 6 && /^Upper trapezius stretch \| Levator scapulae stretch/.test(ds2.list) && ds3.steps > 0 && ds3.twice === 0
      && /^4:[^/]+:false \/ 5:Stretch afterwards: the 7 stretches for this day:true$/.test(ds4.btns) && ds4.list.split(' | ').length === 7 && /Cross-body shoulder stretch/.test(ds4.list) && ds4.twice === 0
      && ds5.btns === '' && ds5.list === '' && ds5.twice === 0 && /5:[^/]+:true$/.test(ds6.btns) && ds7.btns === '4:Stretch afterwards: the 6 stretches for this day:false' && !dsMissing.length,
      `nothing ticked: "${ds0.btns}" | day 4 ticked: "${ds1.btns}" | opened: ${ds2.list} | first stretch opened: ${ds3.steps} steps | day 5 ticked and opened: "${ds4.btns}", ${ds4.list.split(' | ').length} stretches, same card twice: ${ds4.twice} | a zone open: "${ds5.btns}" | zone closed: "${ds6.btns}" | day 5 unticked: "${ds7.btns}"${dsMissing.length ? ' | untranslated: ' + dsMissing.join(', ') : ''}`);
  }
  {
    // The zones listed for a sore place or an activity can be timed one after another,
    // like a day of the plan: zone by zone, with Skip; nothing is ticked at the end and
    // the panel goes back to the top of the list. On your own, a zone out of reach is left out.
    await p.evaluate(() => { localStorage.removeItem('bd.massDone'); const b = document.querySelector('[data-tab="massage"]'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); await p.waitForTimeout(300);
    const tapR = async (sel, ms = 300) => { await p.evaluate((q) => document.querySelector('#sheet-body ' + q).click(), sel); await p.waitForTimeout(ms); };
    const rNow = () => p.evaluate(() => { const b = document.querySelector('#sheet-body'), run = b.querySelector('[data-act="mpick-run"]'); return {
      btn: run ? `${run.textContent.trim()}:${run.getAttribute('aria-pressed')}` : '', hints: [...b.querySelectorAll('[data-act="mpick-run"] ~ p.hint')].map((x) => x.textContent.trim()).join(' / '),
      open: b.querySelector('.zone.open > [data-act="mz"]')?.dataset.id || '', text: document.querySelector('#zone-timer')?.textContent || '', skip: !!b.querySelector('[data-act="mz-skip"]'),
      toast: document.querySelector('#toast').hidden ? '' : document.querySelector('#toast').textContent, top: Math.round(b.scrollTop), stored: localStorage.getItem('bd.massDone') || '',
      lit: new Set(__bd.selectedParts().map((x) => x.key)).size, list: [...b.querySelectorAll('.day-st [data-act="stretch"] b')].map((x) => x.textContent.trim()).join(' | ') }; });
    await tapR('[data-act="mwho"][data-v="self"]'); await tapR('[data-act="mzview"][data-v="sore"]');
    const pr0 = await rNow();
    await tapR('[data-act="mpick"][data-id="wrist"]', 700); const pr1 = await rNow();
    await tapR('[data-act="mpick-run"]', 600); const pr2 = await rNow();
    await tapR('[data-act="mz-skip"]', 600); const pr3 = await rNow();
    await tapR('[data-act="mz-skip"]', 600); await tapR('[data-act="mz-skip"]', 600); const pr4 = await rNow();
    // after the run: every zone of the place lit again, and the stretches of its zones listed (not while a zone is open)
    await tapR('[data-act="mz"][data-id="palm"]', 700); const pr4z = await rNow();
    await tapR('[data-act="mz"][data-id="palm"]', 400); const pr4c = await rNow();
    await tapR('[data-act="mpick"][data-id="neck"]', 700); const pr5 = await rNow();
    // switching to "a helper" while a run is on keeps the run's own count (3), and its "out of reach" line
    await tapR('[data-act="mpick-run"]', 500); await tapR('[data-act="mwho"][data-v="partner"]'); const pr5w = await rNow();
    await tapR('[data-act="mpick-run"]', 300); const pr6 = await rNow();
    // choosing another sore place ends a run
    await tapR('[data-act="mpick-run"]', 500); const pr7 = await rNow();
    await tapR('[data-act="mpick"][data-id="foot"]', 700); await p.waitForTimeout(1200); const pr8 = await rNow();
    const prMissing = await p.evaluate('[...(globalThis.__i18nMissing || [])]');
    await tapR('[data-act="mwho"][data-v="self"]');
    // leave no place chosen: a later check presses a place only if it is not pressed yet
    await p.evaluate(() => { document.querySelector('#sheet-body [data-act="mpick"][aria-pressed="true"]')?.click(); localStorage.removeItem('bd.massDone'); localStorage.removeItem('bd.massWho'); document.querySelector('[data-act="showall"]').click(); }); await p.waitForTimeout(400);
    check('massage gun: the zones of a sore place can be timed one after another',
      pr0.btn === '' && pr1.btn === '▶ Time these 3 zones one after another:false' && pr1.hints === ''
      && pr2.btn === 'Stop the timer for these 3 zones:true' && pr2.open === 'forearm-flex' && /^Get into position: starts in (10|9) s \(zone 1 of 3\)$/.test(pr2.text) && pr2.skip
      && pr3.open === 'forearm-ext' && /\(zone 2 of 3\)$/.test(pr3.text) && /^Next zone: /.test(pr3.toast)
      && pr4.btn === '▶ Time these 3 zones one after another:false' && pr4.hints === '✓ All 3 zones done.' && pr4.open === '' && pr4.toast === 'Wrist and hand: all 3 zones done.' && pr4.top === 0 && pr4.stored === ''
      && pr1.lit > 10 && pr1.list === '' && pr3.lit < pr1.lit && pr4.lit === pr1.lit && pr4.list === 'Wrist flexor stretch | Wrist extensor stretch' && pr4z.list === '' && pr4z.hints === '✓ All 3 zones done.' && pr4c.list === pr4.list
      && pr5.btn === '▶ Time these 3 zones one after another:false' && pr5.hints === 'On your own, zones out of your reach are skipped.'
      && pr5w.btn === 'Stop the timer for these 3 zones:true' && /\(zone 1 of 3\)$/.test(pr5w.text) && pr6.btn === '▶ Time these 4 zones one after another:false' && pr6.hints === ''
      && pr7.btn === 'Stop the timer for these 4 zones:true' && pr7.open === 'upper-trap' && pr8.btn === '▶ Time these 3 zones one after another:false' && pr8.open === '' && pr8.text === '' && !prMissing.length,
      `no place chosen: "${pr0.btn}" | wrist: "${pr1.btn}" | started: "${pr2.btn}", zone ${pr2.open}, "${pr2.text}" | skipped: zone ${pr3.open}, "${pr3.text}" | ended: notice "${pr4.toast}", line "${pr4.hints}", zone open "${pr4.open}", scrolled to ${pr4.top}, ticks stored "${pr4.stored}", ${pr4.lit} structures lit (${pr1.lit} when chosen, ${pr3.lit} during a zone), stretches: ${pr4.list} (with a zone open: "${pr4z.list}") | neck on your own: "${pr5.btn}" (${pr5.hints}) | switched to a helper during its run: "${pr5w.btn}", "${pr5w.text}" | with a helper: "${pr6.btn}" | run started (${pr7.open}), another place chosen: "${pr8.btn}", zone open "${pr8.open}"${prMissing.length ? ' | untranslated: ' + prMissing.join(', ') : ''}`);
  }
  {
    // On a phone the next day of the plan is several screens down: with days 1 and 2 ticked,
    // a button under the progress line takes you to day 3's heading and its start button.
    await p.setViewportSize({ width: 390, height: 780 }); await p.waitForTimeout(500);
    await p.evaluate(() => { localStorage.removeItem('bd.massDone'); const b = document.querySelector('[data-tab="massage"]'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); await p.waitForTimeout(300);
    const tapG = async (sel, ms = 300) => { await p.evaluate((q) => document.querySelector('#sheet-body ' + q).click(), sel); await p.waitForTimeout(ms); };
    await tapG('[data-act="mzview"][data-v="plan"]');
    const go0 = await p.evaluate(() => document.querySelector('#sheet-body [data-act="mday-go"]')?.textContent.trim() || '');
    await tapG('[data-act="mdone"][data-i="0"]'); await tapG('[data-act="mdone"][data-i="1"]');
    await p.evaluate(() => { document.querySelector('#sheet-body').scrollTop = 0; });
    const go1 = await p.evaluate(() => { const b = document.querySelector('#sheet-body [data-act="mday-run"][data-i="2"]').getBoundingClientRect(), r = document.querySelector('#sheet-body').getBoundingClientRect(); return { label: document.querySelector('#sheet-body [data-act="mday-go"]')?.textContent.trim() || '', below: Math.round(b.top - r.bottom) }; });
    await tapG('[data-act="mday-go"]', 400);
    const go2 = await p.evaluate(() => { const run = document.querySelector('#sheet-body [data-act="mday-run"][data-i="2"]'), b = run.getBoundingClientRect(), h = run.previousElementSibling.getBoundingClientRect(), r = document.querySelector('#sheet-body').getBoundingClientRect();
      return { seen: b.top >= r.top && b.bottom <= r.bottom, head: Math.round(h.top - r.top), focus: document.activeElement === run, title: run.previousElementSibling.textContent.trim() }; });
    await p.evaluate(() => { localStorage.removeItem('bd.massDone'); document.querySelector('#sheet-body [data-act="mzview"][data-v="how"]').click(); document.querySelector('[data-act="showall"]').click(); }); await p.waitForTimeout(300);
    await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(400);
    check('massage gun: the plan has a button to the next day',
      go0 === '' && go1.label === '↓ Go to day 3' && go1.below > 300 && go2.seen && go2.head >= -2 && go2.head < 40 && go2.focus && /^Day 3/.test(go2.title),
      `nothing ticked: "${go0}" | days 1 and 2 ticked: "${go1.label}", day 3's start button ${go1.below} px below the panel | pressed: heading "${go2.title.slice(0, 30)}" ${go2.head} px from the panel's top, start button in sight: ${go2.seen}, focused: ${go2.focus}`);
  }
  {
    // On a phone the panel is short: when a day's run opens a zone, the timer row starts
    // below the panel's lower edge. While it counts the row is sticky, so the big number
    // is in sight when the zone opens, after Skip, and after scrolling on to the stretches.
    await p.setViewportSize({ width: 390, height: 780 }); await p.waitForTimeout(500);
    await p.evaluate(() => { localStorage.removeItem('bd.massDone'); const b = document.querySelector('[data-tab="massage"]'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); await p.waitForTimeout(300);
    const tapS = async (sel, ms = 300) => { await p.evaluate((q) => document.querySelector('#sheet-body ' + q).click(), sel); await p.waitForTimeout(ms); };
    const seen = () => p.evaluate(() => {
      const c = document.querySelector('#zone-count')?.getBoundingClientRect(), b = document.querySelector('#sheet-body').getBoundingClientRect(), z = document.querySelector('#sheet-body .zone.open')?.getBoundingClientRect();
      if (!c || !z) return { ok: false, at: 'no timer row' };
      const row = document.querySelector('.ztimer.on').getBoundingClientRect();
      // nothing of the panel's text may show under the stuck row
      return { ok: c.top >= b.top - 1 && c.bottom <= b.bottom + 1, at: `number y${Math.round(c.top)}..${Math.round(c.bottom)} in panel y${Math.round(b.top)}..${Math.round(b.bottom)}`, gap: Math.round(b.bottom - row.bottom), zoneTop: Math.round(z.top - b.top) };
    });
    await tapS('[data-act="mzview"][data-v="plan"]'); await tapS('[data-act="mday-run"][data-i="0"]', 700);
    const st1 = await seen();
    await tapS('[data-act="mz-skip"]', 700);
    const st2 = await seen();
    await p.evaluate(() => { document.querySelector('#sheet-body').scrollTop += 520; }); await p.waitForTimeout(200);
    const st3 = await seen();
    // Keyboard: going back with Shift+Tab the browser brings a control in at the very top,
    // where the stuck row lies. The control that takes the focus is scrolled clear of it.
    await p.evaluate(() => { const all = document.querySelectorAll('#sheet-body .zone.open .zone-body [data-act]'); all[all.length - 1].focus(); });
    const walked = []; let hid = 0;
    for (let i = 0; i < 7; i++) {
      await p.keyboard.press('Shift+Tab'); await p.waitForTimeout(120);
      const f = await p.evaluate(() => {
        const a = document.activeElement, row = document.querySelector('.ztimer.on');
        if (!row || !a?.closest?.('#sheet-body')) return null;
        const r = row.getBoundingClientRect(), q = a.getBoundingClientRect(), b = document.querySelector('#sheet-body').getBoundingClientRect();
        return { act: a.dataset.act || a.tagName, inRow: row.contains(a), under: !row.contains(a) && q.bottom > r.top + 1 && q.top < r.bottom - 1, seen: q.top >= b.top - 1 && q.bottom <= b.bottom + 1 };
      });
      if (!f) break;
      walked.push(f.act + (f.under ? ' UNDER THE ROW' : '') + (f.seen ? '' : ' OUT OF SIGHT')); if (f.under || !f.seen) hid++;
      if (f.inRow) break;
    }
    await tapS('[data-act="mz-timer"]');
    await p.evaluate(() => { localStorage.removeItem('bd.massDone'); document.querySelector('[data-act="showall"]').click(); }); await p.waitForTimeout(300);
    await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(400);
    check("massage gun: on a phone the countdown stays in sight during a day's run",
      st1.ok && st1.gap === 0 && Math.abs(st1.zoneTop) <= 2 && st2.ok && st2.gap === 0 && st3.ok && st3.zoneTop < -100 && walked.length >= 3 && hid === 0,
      `zone opened: ${st1.at}, row ${st1.gap} px above the panel's edge | after Skip: ${st2.at} | scrolled down 520 px (zone top ${st3.zoneTop}): ${st3.at} | Shift+Tab back from the zone's last control: ${walked.join(', ')}`);
  }
  {
    // Keyboard: pressing a button in the panel draws the panel again, which replaces
    // every button. The one just pressed must still hold the focus afterwards (found
    // again by what it does), or the next Tab would start from the top of the page.
    await p.evaluate(() => { const b = document.querySelector('[data-tab="massage"]'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector('#sheet-body [data-act="mzview"][data-v="zones"]').click()); await p.waitForTimeout(300);
    await p.evaluate(() => { if (!document.querySelector('#sheet-body .zone.open > [data-act="mz"][data-id="palm"]')) document.querySelector('#sheet-body [data-act="mz"][data-id="palm"]').click(); }); await p.waitForTimeout(900);
    const pressKey = async (sel) => {
      await p.focus('#sheet-body ' + sel); const old = await p.evaluateHandle(() => document.activeElement);
      await p.keyboard.press('Enter'); await p.waitForTimeout(350);
      return p.evaluate((was) => { const a = document.activeElement; return { act: a?.dataset?.act || a?.tagName || '', text: (a?.textContent || '').trim().slice(0, 30), redrawn: !was.isConnected, inPanel: !!a?.closest?.('#sheet-body') }; }, old);
    };
    const fk1 = await pressKey('.zone.open [data-act="mz-timer"]');
    const fk2 = await pressKey('[data-act="mz-pause"]');
    const fk3 = await pressKey('[data-act="mz-pause"]');
    const fk4 = await pressKey('.zone.open [data-act="mz-timer"]');
    const fk5 = await pressKey('[data-act="mzview"][data-v="plan"]');
    await p.evaluate(() => { document.activeElement?.blur?.(); document.querySelector('#sheet-body [data-act="mzview"][data-v="zones"]').click(); document.querySelector('[data-act="showall"]').click(); }); await p.waitForTimeout(400);
    check('keyboard: a button pressed in the panel keeps the focus when the panel is drawn again',
      fk1.redrawn && fk1.act === 'mz-timer' && fk1.text === 'Stop timer' && fk2.redrawn && fk2.act === 'mz-pause' && fk2.text === 'Resume'
      && fk3.act === 'mz-pause' && fk3.text === 'Pause' && fk4.act === 'mz-timer' && fk4.text === 'Start timer' && fk5.redrawn && fk5.act === 'mzview' && fk5.inPanel,
      `Start timer + Enter: focus on "${fk1.text}" (${fk1.act}, panel drawn again: ${fk1.redrawn}) | Pause + Enter: "${fk2.text}" (${fk2.act}) | Resume + Enter: "${fk3.text}" (${fk3.act}) | Stop + Enter: "${fk4.text}" (${fk4.act}) | view button + Enter: ${fk5.act}, in the panel: ${fk5.inPanel}`);
  }
  {
    // Keyboard, the rest of it: the focus never falls back to the page.
    // Selection bar: a toggle keeps it; when the bar goes away (Hide) it goes to the 3D picture.
    // A pressed card that is gone (the panel shows the exercise now): it stays in the panel.
    // A window: Tab stays inside, Escape closes it and the button that opened it has the focus again.
    // A search row opened with the arrow key and Enter: the focus goes to what it opened
    // (the panel; with no panel, as on a phone, the name on the selection bar).
    const act = () => p.evaluate(() => { const a = document.activeElement; return a === document.body ? 'BODY' : a.closest('.modal') ? 'window' : a.dataset?.act || a.id || a.tagName; });
    await p.evaluate(() => document.querySelector('#sheet-close')?.click()); await p.waitForTimeout(200);
    await p.focus('#q'); await p.fill('#q', 'femur'); await p.waitForTimeout(450); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.waitForTimeout(700);
    const kbS1 = await p.evaluate(() => { const a = document.activeElement; return `${a.closest('#selbar') ? 'selection bar' : a.id || a.tagName}${a.classList.contains('sel-name') ? ': name' : ''}`; });
    const kbS1want = await p.evaluate(() => (document.querySelector('#sheet').hidden ? 'selection bar: name' : 'sheet-body')); // a computer opens the description, a phone does not
    await p.evaluate(() => document.querySelector('[data-act="showall"]').click());
    await p.focus('#q'); await p.fill('#q', 'squat'); await p.waitForTimeout(450); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.waitForTimeout(700);
    const kbS2 = await act();
    await p.evaluate(() => { document.querySelector('#mode-exit')?.click(); document.querySelector('[data-act="showall"]').click(); }); await p.waitForTimeout(300);
    await p.fill('#q', 'biceps brachii'); await p.waitForTimeout(450); await p.evaluate(() => document.querySelector('#results .res').click()); await p.waitForTimeout(900);
    await p.evaluate(() => document.querySelector('#sheet-close')?.click()); await p.waitForTimeout(200);
    await p.focus('#selbar [data-act="multi"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(250);
    const kb1 = { at: await act(), on: await p.evaluate(() => document.querySelector('#selbar [data-act="multi"]')?.getAttribute('aria-pressed')) };
    // the names a screen reader gets for the bar and for the 3D picture (where the focus goes when the bar is gone)
    const kbNames = await p.evaluate(() => { const b = document.querySelector('#selbar'), c = document.querySelector('#gl'); return `${b.getAttribute('role')}: ${b.getAttribute('aria-label')} | ${c.getAttribute('role')}: ${c.getAttribute('aria-label')}`; });
    await p.keyboard.press('Enter'); await p.waitForTimeout(250);
    await p.focus('#selbar [data-act="hide"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    const kb2 = { at: await act(), bar: await p.evaluate(() => document.querySelector('#selbar').hidden) };
    await p.evaluate(() => { document.querySelector('[data-act="showall"]').click(); const b = document.querySelector('[data-tab="motions"]'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector('#sheet-body [data-act="mview"][data-v="exercise"]')?.click()); await p.waitForTimeout(300);
    await p.focus('#sheet-body [data-act="exercise"][data-id="squat"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
    const kb3 = { at: await act(), title: await p.evaluate(() => document.querySelector('#sheet-body h3, #sheet-body .h3, #sheet-body b')?.textContent || '') };
    await p.evaluate(() => { document.querySelector('#mode-exit')?.click(); const b = document.querySelector('[data-tab="tools"]'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); await p.waitForTimeout(400);
    await p.focus('#sheet-body [data-act="about"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    const kb4 = await act();
    const kbWin = await p.evaluate(() => { const d = document.querySelector('.modal [role="dialog"]'); return document.getElementById(d?.getAttribute('aria-labelledby') || '')?.textContent || ''; }); // the window's name for a screen reader
    for (let i = 0; i < 4; i++) await p.keyboard.press('Tab');
    const kb5 = await act();
    await p.keyboard.press('h'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    const kb6 = { at: await act(), open: await p.evaluate(() => !!document.querySelector('.modal')), panel: await p.evaluate(() => !document.querySelector('#sheet').hidden) };
    // A quiz: the choice just pressed is switched off, so the focus goes to "Next"; after "Next" it is in the panel.
    const kept = await p.evaluate(() => JSON.stringify(Object.entries(localStorage)));
    await p.evaluate(() => { const b = document.querySelector('[data-tab="quiz"]'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); await p.waitForTimeout(300);
    await p.evaluate(() => { for (const k of ['scope', 'area', 'kind']) document.querySelector(`#sheet-body [data-act="quiz-set"][data-k="${k}"]`)?.click(); }); await p.waitForTimeout(300);
    await p.focus('#sheet-body [data-act="quiz-start"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(600);
    const kbQask = await p.evaluate(() => document.querySelector('#sr-status').textContent); // the question is spoken too
    await p.focus('#sheet-body [data-act="quiz-pick"]:not([disabled])'); await p.keyboard.press('Enter'); await p.waitForTimeout(450);
    const kbQ1 = await act();
    // what a screen reader is told: the verdict, and the panel's name when the focus lands on it
    const kbQsaid = await p.evaluate(() => ({ live: document.querySelector('#sr-status').textContent, shown: document.querySelector('#sheet-body .feedback')?.textContent.trim() || '' }));
    await p.keyboard.press('Enter'); await p.waitForTimeout(600);
    const kbQname = await p.evaluate(() => { const a = document.activeElement; return `${a.getAttribute('role')}: ${document.getElementById(a.getAttribute('aria-labelledby'))?.textContent || ''}`; });
    const kbQ2 = { at: await act(), asked: await p.evaluate(() => document.querySelectorAll('#sheet-body [data-act="quiz-pick"]:not([disabled])').length) };
    await p.evaluate((k) => { document.querySelector('#mode-exit')?.click(); localStorage.clear(); for (const [a, b] of JSON.parse(k)) localStorage.setItem(a, b); }, kept); await p.waitForTimeout(400);
    await p.evaluate(() => { document.activeElement?.blur?.(); document.querySelector('[data-act="showall"]').click(); }); await p.waitForTimeout(300);
    check('keyboard: the focus stays put (search row, selection bar, a changed panel, a window opened and closed, a quiz answer)',
      kbQ1 === 'quiz-next' && kbQ2.at === 'sheet-body' && kbQ2.asked > 1 && kbQsaid.shown && kbQsaid.live === kbQsaid.shown && kbQname === 'region: Quiz' && /^Question 1 of \d+\. What is the yellow structure\? \S/.test(kbQask) && kbS1 === kbS1want && kbS2 === 'sheet-body' && kb1.at === 'multi' && kb1.on === 'true' && kbNames === 'group: Selected structure | img: 3D model of the human body' && kb2.at === 'gl' && kb2.bar && kb3.at === 'sheet-body' && kb4 === 'window' && kbWin === 'About' && kb5 === 'window' && kb6.at === 'about' && !kb6.open && kb6.panel,
      `search "femur" opened with the keyboard: focus on ${kbS1} (wanted ${kbS1want}) | search "squat": focus on ${kbS2} | Multi + Enter: focus on ${kb1.at} (pressed=${kb1.on}); names "${kbNames}" | Hide + Enter: bar gone ${kb2.bar}, focus on ${kb2.at} | an exercise card + Enter: focus on ${kb3.at} | About + Enter: ${kb4} named "${kbWin}"; after 4 Tabs: ${kb5} | H then Escape: window open ${kb6.open}, focus on ${kb6.at}, panel still open ${kb6.panel} | quiz: Start, spoken "${kbQask}"; a choice + Enter: focus on ${kbQ1}, spoken "${kbQsaid.live}" (shown "${kbQsaid.shown}"); Enter again: the focus is on "${kbQname}", focus on ${kbQ2.at}, next question with ${kbQ2.asked} choices`);
  }
  {
    // A zone the automatic view cannot show names its own camera direction: the sole
    // is looked at from below, the lower back from behind, the outer hip from the
    // side. A zone without one (the calf) keeps the automatic view.
    await p.evaluate(() => { const b = document.querySelector('[data-tab="massage"]'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector('#sheet-body [data-act="mzview"][data-v="zones"]').click()); await p.waitForTimeout(300);
    const lookAt = async (id) => {
      await p.evaluate((z) => { if (!document.querySelector(`#sheet-body .zone.open > [data-act="mz"][data-id="${z}"]`)) document.querySelector(`#sheet-body [data-act="mz"][data-id="${z}"]`).click(); }, id); await p.waitForTimeout(1300);
      return p.evaluate(() => { const a = __bd.app; return a.camera.position.clone().sub(a.controls.target).normalize().toArray().map((v) => +v.toFixed(2)); });
    };
    const vSole = await lookAt('sole'), vBack = await lookAt('low-back'), vHip = await lookAt('outer-hip'), vCalf = await lookAt('calf');
    const viewKeys = await p.evaluate(async () => { const cat = await import('./js/catalog.js'); const ids = new Set(cat.MASSAGE_ZONES.map((z) => z.id)); return { n: Object.keys(cat.MASSAGE_VIEWS).length, bad: Object.keys(cat.MASSAGE_VIEWS).filter((k) => !ids.has(k)) }; });
    await p.evaluate(() => { document.querySelector('#sheet-body .zone.open > [data-act="mz"]')?.click(); document.querySelector('[data-act="showall"]').click(); }); await p.waitForTimeout(400);
    check('massage gun: a zone that needs it has its own camera direction',
      vSole[1] < -0.8 && vBack[2] < -0.8 && Math.abs(vBack[0]) < 0.4 && vHip[0] < -0.8 && vCalf[2] < -0.8 && Math.abs(vCalf[1]) < 0.3 && viewKeys.n >= 4 && !viewKeys.bad.length,
      `sole: camera at ${vSole.join(', ')} (from below) | lower back: ${vBack.join(', ')} (from behind) | outer hip: ${vHip.join(', ')} (from the right side) | calf, automatic: ${vCalf.join(', ')} | ${viewKeys.n} zones with their own view${viewKeys.bad.length ? ', UNKNOWN: ' + viewKeys.bad.join(', ') : ''}`);
  }
  {
    // "Where is it sore": every zone of the row is lit. When the first one has its
    // own direction (sole and heel: the sole, from below) the camera goes halfway
    // to it, so the sole shows and the calf stays in sight. On a phone the lit
    // muscles must end above the selection bar, not behind it.
    await p.evaluate(() => document.querySelector('#sheet-body [data-act="mzview"][data-v="sore"]').click()); await p.waitForTimeout(300);
    const pick = async (id) => {
      await p.evaluate((x) => { const b = document.querySelector(`#sheet-body [data-act="mpick"][data-id="${x}"]`); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }, id); await p.waitForTimeout(1300);
      return p.evaluate(() => {
        const b = __bd, a = b.app, V = a.camera.position.constructor;
        let low = -1e9;
        for (const part of b.selectedParts()) for (const x of [part.box.min.x, part.box.max.x]) for (const y of [part.box.min.y, part.box.max.y]) for (const z of [part.box.min.z, part.box.max.z]) { const s = b.toScreen(new V(x, y, z)); if (s) low = Math.max(low, s.y); }
        return { dir: a.camera.position.clone().sub(a.controls.target).normalize().toArray().map((v) => +v.toFixed(2)), under: Math.round(low - document.querySelector('#selbar').getBoundingClientRect().top) };
      });
    };
    const pFoot = await pick('foot'), pCalf = await pick('calf');
    await p.setViewportSize({ width: 390, height: 780 }); await p.waitForTimeout(500);
    const phFoot = await pick('foot'), phBack = await pick('low-back');
    await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(400);
    await p.evaluate(() => { document.querySelector('#sheet-body [data-act="mpick"][aria-pressed="true"]')?.click(); document.querySelector('[data-act="showall"]').click(); }); await p.waitForTimeout(400);
    check('massage gun: a sore place is seen from where its first zone shows, and clear of the bar on a phone',
      pFoot.dir[1] < -0.3 && pFoot.dir[1] > -0.75 && pFoot.dir[2] < -0.5 && Math.abs(pCalf.dir[1]) < 0.3 && pCalf.dir[2] < -0.8 && phFoot.dir[1] < -0.3 && phFoot.under <= 14 && phBack.under <= 14,
      `sole and heel: camera at ${pFoot.dir.join(', ')} (from behind and below) | lower leg, automatic: ${pCalf.dir.join(', ')} | phone 390 px: sole and heel ${phFoot.under} px of the muscles' boxes behind the selection bar, lower back ${phBack.under} px (limit 14)`);
  }
  {
    // A search row that lights its structures and then opens a panel (a condition,
    // a spinal root): on a phone the camera was framed for the tall free area before
    // the panel came up and stayed that close, so the panel covered half of what was
    // lit. The flight in progress is now framed again for the smaller area.
    await p.setViewportSize({ width: 390, height: 780 }); await p.waitForTimeout(400);
    const lit = async (q) => {
      await p.evaluate(() => { document.querySelector('#sheet-close')?.click(); document.querySelector('[data-act="showall"]').click(); }); await p.waitForTimeout(900);
      await p.fill('#q', q); await p.waitForTimeout(400);
      await p.evaluate(() => document.querySelector('#results .res')?.click()); await p.waitForTimeout(1500);
      return p.evaluate(() => {
        const b = __bd, v = new b.app.camera.position.constructor();
        let top = 1e9, bottom = -1e9;
        for (const part of b.selectedParts()) { const a = part.mesh.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 21) { const s = b.toScreen(v.set(a[i], a[i + 1], a[i + 2])); if (s) { top = Math.min(top, s.y); bottom = Math.max(bottom, s.y); } } }
        const bar = document.querySelector('#selbar').getBoundingClientRect().top, box = document.querySelector('label.search').getBoundingClientRect().bottom;
        return { n: b.selectedParts().length, open: !document.querySelector('#sheet').hidden, under: Math.max(0, Math.round(bottom - bar)), above: Math.max(0, Math.round(box - top)), tall: Math.round(bottom - top), free: Math.round(bar - box) };
      });
    };
    const fElbow = await lit('tennis elbow'), fRoot = await lit('c5');
    await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('[data-act="showall"]').click()); await p.waitForTimeout(300);
    const okFit = (f) => f.n > 0 && f.open && f.under <= 4 && f.above <= 4 && f.tall > f.free * 0.5;
    check('phone: a search row that opens a panel leaves what it lit in sight',
      okFit(fElbow) && okFit(fRoot),
      [['tennis elbow', fElbow], ['c5', fRoot]].map(([q, f]) => `${q}: ${f.n} lit, panel open ${f.open}, ${f.tall} px tall in ${f.free} px free, ${f.under} px behind the bar, ${f.above} px behind the search box`).join(' | '));
  }
  {
    // A phone held sideways (wide and short): the panel stands at the left at full
    // height, and the search box and the selection bar start to the right of it.
    // (Rising from the bottom, it covered the whole model.) A large phone is wider
    // than 900 px sideways: it must not get the desktop rail, whose seven tabs
    // need 496 px of height.
    const sideways = async (w, h) => {
      await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(400);
      await p.evaluate(() => { const b = window.__bd; b.select([b.app.parts.find((x) => x.key === 'sartorius').id]); const t = document.querySelector('[data-tab="layers"]'); if (t.getAttribute('aria-pressed') !== 'true') t.click(); }); await p.waitForTimeout(500);
      return p.evaluate(() => {
        const r = (el) => { const x = el.getBoundingClientRect(); return { l: Math.round(x.left), t: Math.round(x.top), r: Math.round(x.right), b: Math.round(x.bottom) }; };
        const q = (s) => r(document.querySelector(s));
        const tabs = [...document.querySelectorAll('#tabs [data-tab]')].map(r);
        return { sheet: q('#sheet'), bar: q('#selbar'), search: q('label.search'), tabs: q('#tabs'), inset: window.__bd.app.insets, w: innerWidth, h: innerHeight, tabsIn: tabs.filter((x) => x.t >= 0 && x.b <= innerHeight && x.l >= 0 && x.r <= innerWidth).length, tabsN: tabs.length };
      });
    };
    const sw = [await sideways(844, 390), await sideways(932, 430)];
    // The same on a phone with a notch: 47 px unusable at both sides and 21 px at the
    // bottom (the page runs edge to edge, so it has to keep clear of them itself).
    await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(300);
    const notch = await p.evaluate(async () => {
      const st = document.documentElement.style;
      st.setProperty('--safe-l', '47px'); st.setProperty('--safe-r', '47px'); st.setProperty('--safe-b', '21px');
      window.dispatchEvent(new Event('resize')); await new Promise((r) => setTimeout(r, 300));
      const r = (q) => document.querySelector(q).getBoundingClientRect();
      const tabs = [...document.querySelectorAll('#tabs [data-tab]')].map((x) => x.getBoundingClientRect());
      const out = { title: Math.round(r('#sheet-title').left), lang: Math.round(innerWidth - r('#lang-btn').right), tabL: Math.round(tabs[0].left), tabR: Math.round(innerWidth - tabs.at(-1).right), tabB: Math.round(innerHeight - tabs[0].bottom),
        bar: Math.round(r('#selbar').left - r('#sheet').right), barR: Math.round(innerWidth - r('#selbar').right), sheetR: Math.round(r('#sheet').right), inset: { ...window.__bd.app.insets } };
      for (const k of ['--safe-l', '--safe-r', '--safe-b']) st.removeProperty(k);
      window.dispatchEvent(new Event('resize')); await new Promise((r) => setTimeout(r, 200));
      return out;
    });
    await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(400);
    await p.evaluate(() => { window.__bd.select([]); document.querySelector('[data-act="showall"]').click(); }); await p.waitForTimeout(300);
    const swOk = (x) => x.sheet.t === 0 && x.sheet.l === 0 && x.sheet.r <= x.w * 0.47 && x.sheet.b === x.tabs.t && x.bar.l >= x.sheet.r && x.search.l >= x.sheet.r && x.inset.left === x.sheet.r && x.inset.bottom === 58 && x.bar.b <= x.tabs.t && x.tabs.b === x.h && x.tabsIn === 7 && x.tabsN === 7;
    check('phone held sideways: the panel stands at the left, the model keeps the right',
      sw.every(swOk),
      sw.map((x) => `${x.w} x ${x.h}: panel x ${x.sheet.l}..${x.sheet.r}, y ${x.sheet.t}..${x.sheet.b} | selection bar from x ${x.bar.l}, search box from x ${x.search.l} | ${x.tabsIn} of ${x.tabsN} tabs on screen | camera keeps clear of left ${x.inset.left} px, bottom ${x.inset.bottom} px`).join(' || '));
    check('phone held sideways with a notch: nothing sits under the notch or the home indicator',
      notch.title >= 47 && notch.lang >= 47 && notch.tabL >= 47 && notch.tabR >= 47 && notch.tabB >= 21 && notch.bar >= 0 && notch.barR >= 47 && notch.inset.left === notch.sheetR && notch.inset.bottom === 79,
      `844 x 390, 47 px at each side and 21 px at the bottom: panel title starts at x ${notch.title} | language button ends ${notch.lang} px from the right edge, selection bar ${notch.barR} px | first tab starts at x ${notch.tabL}, last ends ${notch.tabR} px from the right, tabs end ${notch.tabB} px above the bottom | camera keeps clear of left ${notch.inset.left} px (panel ends at ${notch.sheetR}), bottom ${notch.inset.bottom} px`);
  }
  check('search finds exercises, stretches, joint movements and spinal roots',
    rowSquat === 'ex:Squat' && rowPush === 'ex:Push-up' && rowAbd === 'mo:Shoulder abduction' && rowC5 === 'root:C5' && /^st:Piriformis/.test(rowPiri) && piriCard === 'piriformis' && moOn.exit && /dorsiflexion/i.test(moOn.h),
    `${rowSquat}; ${rowPush}; ${rowAbd}; ${rowC5}; ${rowPiri} → card ${piriCard}; movement "${moOn.h}" on: ${moOn.exit}`);
  await p.click('[data-act="show-all"]').catch(() => {}); await p.waitForTimeout(300);
  // a muscle's card lists the landmarks it attaches to; a chip marks one
  await p.evaluate(() => { const b = window.__bd; b.select([b.app.parts.find((x) => x.key === 'sartorius').id]); });
  await p.evaluate(() => document.querySelector('#selbar [data-act="info"]')?.click());
  await p.waitForSelector('[data-act="landmark-goto"]', { timeout: 10000 }).catch(() => {});
  const mlm = await p.evaluate(() => [...document.querySelectorAll('[data-act="landmark-goto"]')].map((x) => x.textContent).join(' | '));
  const palp = await p.evaluate(() => [...document.querySelectorAll('#sheet-body dl.facts dt')].some((d) => /How to feel it/.test(d.textContent)) ? document.querySelector('#sheet-body dl.facts dt:last-of-type + dd')?.textContent || '' : '');
  const mtb = await p.evaluate(() => document.querySelector('#sheet-body [data-act="tour-start"][data-id^="m-"]')?.textContent || '');
  check('muscle card offers its muscle palpation tour', /Hip and thigh/.test(mtb), mtb);
  check('muscle card says how to feel it', /figure 4|ASIS/.test(palp), palp.slice(0, 80));
  await p.evaluate(() => document.querySelector('[data-act="landmark-goto"]')?.click()); await p.waitForTimeout(1000);
  const mdot = await p.evaluate(() => [...document.querySelectorAll('.label3d[data-cls="lm"]')].filter((x) => !x.hidden).map((x) => x.textContent).join(','));
  check('muscle card lists its landmarks and marks one', /ASIS/.test(mlm) && /ASIS/.test(mdot), `${mlm} → dot "${mdot}"`);
  // a bone's card lists palpable landmarks; a chip jumps to an attached muscle
  await p.evaluate(() => { const b = window.__bd; const bone = b.app.parts.find((x) => x.key === 'scapula'); b.select([bone.id]); });
  await p.evaluate(() => document.querySelector('#selbar [data-act="info"]')?.click());
  await p.waitForSelector('.landmark .chip', { timeout: 10000 }).catch(() => {});
  const lm = await p.evaluate(() => ({ n: document.querySelectorAll('.landmark').length, first: document.querySelector('.landmark b')?.textContent || '', chip: document.querySelector('.landmark .chip')?.textContent || '' }));
  await p.evaluate(() => document.querySelector('[data-act="landmark-all"]')?.click()); await p.waitForTimeout(900);
  const allDots = await p.evaluate(() => [...document.querySelectorAll('.label3d[data-cls="lm"]')].filter((x) => !x.hidden).map((x) => x.textContent).join(','));
  check('bone card: all landmarks numbered on the model', allDots === '1,2,3,4,5', `dots ${allDots}`);
  await p.shot('desktop-en-landmark-all');
  await p.evaluate(() => document.querySelector('.landmark [data-act="landmark-show"]')?.click()); await p.waitForTimeout(900);
  const dot = await p.evaluate(() => { const el = [...document.querySelectorAll('.label3d[data-cls="lm"]')].find((x) => !x.hidden); return el ? el.textContent : ''; });
  check('bone card: a landmark is marked on the model', /acromion/i.test(dot), `label "${dot}"`);
  await p.shot('desktop-en-landmark');
  const bare = await p.evaluate(async () => {
    const lm = await (await fetch('data/landmarks.json')).json(), at = await import('./js/attach.js'), b = window.__bd.app;
    let n = 0, placed = 0;
    // The camera for a landmark never looks from the body's midline side of a
    // paired bone, nor more than about 20 degrees from below.
    const badView = [];
    // A landmark marked 'mid' (the chin, the jugular notch, the median sacral
    // crest…) is on the body's midline: its dot is within 3 mm of the middle
    // of its bone. One marked 'out42' (the supraorbital notch) is within 3 mm
    // of 42 % of the way from the middle to the bone's right edge. Both words
    // are only used on a bone that has no left and right.
    const offMid = []; let mids = 0;
    // The dot is on the side of the bone the camera looks at (its surface does
    // not face away by more than 0.3), and no bone stands between the dot and
    // the camera. Two are known and left: the plantar surface of the cuboid
    // (under the foot; the camera never goes that low) and the pterygoid
    // process region (behind the upper jaw; felt from inside the mouth).
    const THREE = await import('./vendor/three.module.min.js');
    const ray = new THREE.Raycaster(), boneMeshes = b.parts.filter((x) => x.sys === 'bone').map((x) => x.mesh);
    const away = [], hidden = [];
    for (const [k, list] of Object.entries(lm)) {
      const bone = b.byKey.get(k)?.find((x) => x.side !== 'L');
      for (const x of list) {
        n++; const pt = bone && at.landmarkPoint(bone, x.attach, x.near); if (!pt) continue; placed++;
        const d = at.landmarkViewDir(pt, bone), h = Math.hypot(d.x, d.z);
        if ((bone.side === 'R' && d.x > 1e-6) || d.y < -0.36 * h - 1e-6) badView.push(x.en);
        if (pt.normal && pt.normal.dot(d) < -0.3) away.push(x.en);
        ray.set(pt.at.clone().add(bone.mesh.position).addScaledVector(d, 0.004), d); ray.far = 0.4;
        if (ray.intersectObjects(boneMeshes, false).length) hidden.push(x.en);
        const hints = (x.near || '').split(' '), outWord = hints.find((w) => /^out\d{1,2}$/.test(w));
        if (hints.includes('mid') || outWord) {
          // The body's right side is at -x.
          const want = (bone.box.min.x + bone.box.max.x) / 2 - (outWord ? Number(outWord.slice(3)) / 100 : 0) * (bone.box.max.x - bone.box.min.x) / 2;
          mids++; const off = Math.abs(pt.at.x - want) * 1000;
          if (bone.side || off > 3) offMid.push(`${x.en} ${bone.side ? 'on a paired bone' : off.toFixed(1) + ' mm off'}`);
        }
      }
    }
    return { n, placed, badView, offMid, mids, away, hidden };
  });
  check('every landmark can be placed on its bone', bare.n > 100 && bare.placed === bare.n, `${bare.placed}/${bare.n}`);
  check('landmark camera stays outside the body and above the shoulders', !bare.badView.length, bare.badView.length ? bare.badView.slice(0, 6).join(', ') : `${bare.placed} views`);
  check('landmark dots face the camera and are not behind bone', bare.away.join('|') === 'plantar surface of cuboid (fibularis longus groove)' && bare.hidden.join('|') === 'pterygoid process region (intraoral reference)',
    `facing away: ${bare.away.join(', ') || 'none'}; behind bone: ${bare.hidden.join(', ') || 'none'} (one of each is known)`);
  check('midline landmarks sit on the middle of their bone (or the set distance out)', bare.mids >= 8 && !bare.offMid.length, bare.offMid.length ? bare.offMid.join(', ') : `${bare.mids} landmarks within 3 mm`);
  await p.evaluate(() => document.querySelector('.landmark .chip')?.click()); await p.waitForTimeout(400);
  const jumped = await p.evaluate(() => window.__bd.selectedParts().map((x) => x.sys));
  check('bone card: palpable landmarks link to muscles', lm.n >= 2 && jumped.length > 0 && jumped.every((x) => x === 'muscle' || x === 'tendon'), `${lm.n} landmarks, first "${lm.first}", chip "${lm.chip}" -> ${jumped.join(',')}`);
  // a bone card starts the palpation tour at that bone
  await p.evaluate(() => { const b = window.__bd; b.select([b.app.parts.find((x) => x.key === 'scapula').id]); document.querySelector('#selbar [data-act="info"]')?.click(); });
  await p.waitForSelector('[data-act="tour-start"][data-from="scapula"]', { timeout: 10000 }).catch(() => {});
  await p.evaluate(() => document.querySelector('[data-act="tour-start"][data-from="scapula"]')?.click()); await p.waitForTimeout(900);
  const fromCard = await p.evaluate(() => ({ bar: document.querySelector('.quiz-bar span')?.textContent || '', tab: document.querySelector('[data-tab="regions"]')?.getAttribute('aria-pressed') }));
  check('bone card starts the palpation tour at that bone', /Shoulder\s+4 of 9/.test(fromCard.bar) && fromCard.tab === 'true', `${fromCard.bar} (regions tab ${fromCard.tab})`);
  if (await p.isVisible('#mode-exit')) { await p.click('#mode-exit'); await p.waitForTimeout(200); }
  // A saved view and a share link bring back X-ray, the section plane and the exploded view.
  {
    const openTools = () => p.evaluate(() => { const b = document.querySelector('[data-tab="tools"]'); if (b.getAttribute('aria-pressed') !== 'true' || document.querySelector('#sheet').hidden) b.click(); });
    const fx = () => p.evaluate(() => { const s = __bd.app.state; return `${s.xray ? 'x' : '-'} ${s.clip.on ? s.clip.axis + Math.round(s.clip.pos * 100) + (s.clip.flip ? 'f' : '') : '-'} ${Math.round(s.explode * 100)}`; });
    await p.evaluate(() => { const b = __bd, s = b.app.state; s.xray = true; Object.assign(s.clip, { on: true, axis: 'y', pos: 0.4, flip: true }); b.setExplode(0.6); b.refresh(); });
    await openTools(); await p.waitForTimeout(200);
    await p.click('#sheet-body [data-act="save-view"]'); await p.waitForTimeout(300);
    const saved = await fx();
    await p.click('[data-act="showall"]'); await p.waitForTimeout(300);
    const cleared = await fx();
    await openTools(); await p.waitForTimeout(200);
    await p.click('#sheet-body [data-act="load-view"]'); await p.waitForTimeout(900);
    const loaded = await fx();
    await p.click('#sheet-body [data-act="del-view"]'); await p.waitForTimeout(200);
    await p.click('[data-act="showall"]'); await p.waitForTimeout(300);
    const linked = await p.evaluate(async () => {
      const ui = await import('./js/ui.js'), cat = await import('./js/catalog.js');
      location.hash = '#g=' + cat.GROUPS.map((g) => (__bd.app.state.groups[g.id].on ? 1 : 0)).join('') + '&c=0,1,4,0,0.9,0&fx=x,cz25,e30';
      ui.applyHash();
      const s = __bd.app.state;
      const out = `${s.xray ? 'x' : '-'} ${s.clip.on ? s.clip.axis + Math.round(s.clip.pos * 100) + (s.clip.flip ? 'f' : '') : '-'} ${Math.round(s.explode * 100)}`;
      history.replaceState(null, '', location.pathname + location.search);
      return out;
    });
    await p.click('[data-act="showall"]'); await p.waitForTimeout(600);
    check('saved view and share link keep X-ray, section plane and exploded view', saved === 'x y40f 60' && cleared === '- - 0' && loaded === 'x y40f 60' && linked === 'x z25 30', `saved ${saved} | after Show all ${cleared} | loaded ${loaded} | from a link ${linked}`);
  }
  // Buttons no other check presses: screenshot, help, about, whole muscle, notes, the layer list's eye, clearing the recent list.
  {
    const tap = async (sel, n = 0) => { const ok = await p.evaluate(([q, i]) => { const el = document.querySelectorAll(q)[i]; if (!el) return false; el.click(); return true; }, [sel, n]); await p.waitForTimeout(300); return ok; };
    const openTab = async (name) => { await p.evaluate((n) => { const b = document.querySelector(`[data-tab="${n}"]`); if (b.getAttribute('aria-pressed') !== 'true' || document.querySelector('#sheet').hidden) b.click(); }, name); await p.waitForTimeout(300); };
    const type = (v) => p.evaluate((val) => { const el = document.querySelector('#sheet-body textarea[data-act="note"]'); if (!el) return false; el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; }, v);
    const r = {};
    await openTab('tools'); await tap('#sheet-body [data-act="shot"]'); await p.waitForTimeout(700);
    r.shot = await p.evaluate(async () => { const img = document.querySelector('img[alt]'); if (!img) return 0; if (!img.complete) await new Promise((res) => { img.onload = res; img.onerror = res; }); return document.querySelector('a[download]') ? img.naturalWidth : 0; });
    await tap('[data-close]');
    await openTab('tools'); await tap('#sheet-body [data-act="help"]'); r.help = await p.evaluate(() => /rotate/i.test(document.body.innerText)); await tap('[data-close]'); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    // About: both model sources are credited, each with a link to its licence.
    await openTab('tools'); await tap('#sheet-body [data-act="about"]'); r.about = await p.evaluate(() => /BodyParts3D/i.test(document.body.innerText) && /Z-Anatomy/.test(document.body.innerText) && document.querySelectorAll('.modal a[href*="creativecommons.org/licenses/by-sa"]').length === 2); await tap('[data-close]'); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    await pick(p, 'biceps brachii'); await tap('#selbar [data-act="info"]');
    const one = await p.evaluate(() => __bd.app.state.selection.size);
    await tap('#sheet-body [data-act="info-family"]'); await p.waitForTimeout(500);
    r.family = `${one}>${await p.evaluate(() => __bd.app.state.selection.size)}`;
    await pick(p, 'sartorius'); await tap('#selbar [data-act="info"]');
    await type('smoke note'); await p.waitForTimeout(400); await openTab('tools');
    r.noteListed = await p.evaluate(() => [...document.querySelectorAll('#sheet-body [data-act="tree-go"]')].some((x) => /sartorius/i.test(x.textContent)));
    await pick(p, 'sartorius'); await tap('#selbar [data-act="info"]');
    r.noteKept = await p.evaluate(() => document.querySelector('#sheet-body textarea[data-act="note"]')?.value);
    await type(''); await p.waitForTimeout(300);
    await tap('[data-act="showall"]'); await openTab('layers');
    await p.evaluate(() => { const d = document.querySelector('#sheet-body details.tree[data-sys="bone"]'); d.open = true; d.dispatchEvent(new Event('toggle', { bubbles: true })); });
    await p.waitForTimeout(500);
    r.eye = await p.evaluate(() => { const b = document.querySelector('#sheet-body [data-act="tree-eye"]'); if (!b) return 'no eye'; const n = () => __bd.app.byKey.get(b.dataset.key).filter((x) => x.shown).length; const a = n(); b.click(); const h = n(); b.click(); return `${a}>${h}>${n()}`; });
    await p.fill('#q', ''); await p.click('#q'); await p.waitForTimeout(300);
    const had = await p.evaluate(() => document.querySelectorAll('#results .res').length);
    await tap('#results [data-act="recent-clear"]'); await p.click('#q'); await p.waitForTimeout(300);
    r.recent = `${had > 0}>${await p.evaluate(() => (document.querySelector('#results').hidden ? 0 : document.querySelectorAll('#results .res').length))}`;
    await p.keyboard.press('Escape');
    check('rarely used buttons work (screenshot, help, about, whole muscle, note, layer-list eye, clear recent)',
      r.shot > 100 && r.help && r.about && r.family === '2>4' && r.noteListed && r.noteKept === 'smoke note' && /^([1-9]\d*)>0>\1$/.test(r.eye) && r.recent === 'true>0', JSON.stringify(r));
  }
  // After a quiz, a "review the ones you missed" chip opens that structure and the quiz is over.
  {
    const tap = async (sel) => { const ok = await p.evaluate((q) => { const el = document.querySelector(q); if (!el) return false; el.click(); return true; }, sel); await p.waitForTimeout(250); return ok; };
    await p.evaluate(() => { const b = document.querySelector('[data-tab="quiz"]'); if (b.getAttribute('aria-pressed') !== 'true' || document.querySelector('#sheet').hidden) b.click(); }); await p.waitForTimeout(300);
    await tap('[data-act="quiz-set"][data-k="kind"][data-v="name"]'); await tap('[data-act="quiz-set"][data-k="n"][data-v="5"]'); await tap('[data-act="quiz-start"]'); await p.waitForTimeout(500);
    for (let i = 0; i < 12 && (await p.evaluate(() => !!document.querySelector('#sheet-body .quiz-bar'))); i++) {
      // answer wrongly on purpose: any choice that is not the lit structure's own name
      await p.evaluate(() => { const o = [...document.querySelectorAll('#sheet-body [data-act="quiz-pick"]:not([disabled])')]; if (o.length) o[o.length - 1].click(); }); await p.waitForTimeout(300);
      await tap('#sheet-body [data-act="quiz-next"]');
    }
    const chips = await p.evaluate(() => document.querySelectorAll('#sheet-body [data-act="quiz-review"]').length);
    const first = await p.evaluate(() => document.querySelector('#sheet-body [data-act="quiz-review"]')?.textContent || '');
    await tap('#sheet-body [data-act="quiz-review"]'); await p.waitForTimeout(700);
    const rv = await p.evaluate(() => ({ sel: __bd.app.state.selection.size, inMode: !document.querySelector('#mode-exit').hidden, card: document.querySelector('#sheet-body .info h3')?.textContent || '' }));
    check('quiz: a review chip opens the missed structure', chips > 0 && rv.sel > 0 && !rv.inMode && rv.card.includes(first), `${chips} missed; "${first}" -> card "${rv.card}", ${rv.sel} selected`);
    await p.evaluate(() => { const b = document.querySelector('[data-tab="quiz"]'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); }); await p.waitForTimeout(200);
    await tap('[data-act="quiz-set"][data-k="n"][data-v="10"]');
    await tap('[data-act="showall"]');
  }
  // Section plane: "see the other side" flips the picture, a second press brings the first picture back.
  {
    const crypto = await import('node:crypto');
    const shotOf = async () => { await p.waitForTimeout(1200); return crypto.createHash('md5').update(await p.locator('#gl').screenshot()).digest('hex').slice(0, 8); };
    await p.evaluate(() => { const b = __bd; b.resetView(); Object.assign(b.app.state.clip, { on: true, axis: 'x', pos: 0.5, flip: false }); b.refresh(); });
    await p.evaluate(() => { const b = document.querySelector('[data-tab="tools"]'); if (b.getAttribute('aria-pressed') !== 'true' || document.querySelector('#sheet').hidden) b.click(); });
    await p.waitForTimeout(1500);
    const a1 = await shotOf();
    await p.evaluate(() => document.querySelector('#sheet-body [data-act="clip-flip"]').click()); const b1 = await shotOf();
    const flipped = await p.evaluate(() => __bd.app.state.clip.flip);
    await p.evaluate(() => document.querySelector('#sheet-body [data-act="clip-flip"]').click()); const c1 = await shotOf();
    check('section plane: flip shows the other side and back', flipped && a1 !== b1 && a1 === c1, `${a1} -> ${b1} -> ${c1}`);
    await p.click('[data-act="showall"]'); await p.waitForTimeout(400);
  }
  // The Share button's link opens the same picture in a fresh page, and a saved
  // view brings it back: faded and hidden parts, one side only, a layer's
  // opacity and "only this region". The model files arrive in a different
  // order on every visit, so the parts are compared by id.
  {
    const snap = (pg) => pg.evaluate(() => { const a = __bd.app; return { parts: a.parts.filter((x) => x.user).map((x) => x.id + ':' + x.user).sort().join(' '), side: a.state.side, op: Math.round(a.state.groups.bone.op * 100), sel: [...a.state.selection].sort().join('.'), region: [...(a.state.regionOnly || [])].sort().join(','), shown: a.parts.filter((x) => x.shown).length }; });
    const tools = async () => { await p.evaluate(() => { const b = document.querySelector('[data-tab="tools"]'); if (b.getAttribute('aria-pressed') !== 'true' || document.querySelector('#sheet').hidden) b.click(); }); await p.waitForTimeout(250); };
    await pick(p, 'biceps brachii');
    await p.evaluate(() => document.querySelector('[data-tab="regions"]').click()); await p.waitForTimeout(250);
    await p.evaluate(() => document.querySelector('#sheet-body [data-act="region"][data-id="shoulder"]').click()); await p.waitForTimeout(250);
    await p.evaluate(() => document.querySelector('#sheet-body [data-act="region-only"]').click()); await p.waitForTimeout(250);
    await p.evaluate(() => { const b = __bd, a = b.app; for (const x of a.byKey.get('scapula')) x.user = 2; a.state.side = 'R'; a.state.groups.bone.op = 0.4; b.refresh(); b.emit('groups'); });
    await p.evaluate(() => { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (u) => { window.__url = u; } }, configurable: true }); });
    await tools();
    await p.evaluate(() => document.querySelector('#sheet-body [data-act="share"]').click()); await p.waitForTimeout(300);
    const url = await p.evaluate(() => window.__url || '');
    const before = await snap(p);
    await p.click('#sheet-body [data-act="save-view"]'); await p.waitForTimeout(300);
    await p.evaluate(() => { const a = __bd.app; a.state.side = 'all'; a.state.groups.bone.op = 1; __bd.emit('groups'); });
    await p.click('[data-act="showall"]'); await p.waitForTimeout(400);
    const wiped = await snap(p);
    await tools();
    await p.click('#sheet-body [data-act="load-view"]'); await p.waitForTimeout(900);
    const loaded = await snap(p);
    const regionSwitch = await p.evaluate(() => { document.querySelector('[data-tab="regions"]').click(); return new Promise((r) => setTimeout(() => r(document.querySelector('#sheet-body [data-act="region-only"]')?.getAttribute('aria-checked')), 250)); });
    await tools();
    await p.click('#sheet-body [data-act="del-view"]'); await p.waitForTimeout(200);
    const sp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await sp.addInitScript(() => { try { localStorage.setItem('bd.seenHelp', 'true'); } catch { /* ignore */ } });
    await sp.goto(url || base);
    await sp.waitForFunction('window.__bd && window.__bd.app.ready', null, { timeout: 120000 });
    await sp.waitForTimeout(900);
    const after = await snap(sp);
    await sp.close();
    const n = (x, v) => (x.parts.match(new RegExp(':' + v + '\\b', 'g')) || []).length;
    const say = (x) => `${n(x, 1)} faded, ${n(x, 2)} hidden, side ${x.side}, bones ${x.op}%, region ${x.region || '-'}, ${x.shown} shown`;
    check('share link and saved view keep faded and hidden parts, one side, layer opacity and "only this region"', url.length > 100 && url.length < 700 && n(before, 1) > 500 && n(before, 2) === 2 && before.region && !wiped.region && wiped.shown > before.shown && regionSwitch === 'true' && JSON.stringify(before) === JSON.stringify(after) && JSON.stringify(before) === JSON.stringify(loaded),
      `link ${url.length} characters | made: ${say(before)} | link opened: ${say(after)} | after Show all: ${say(wiped)} | saved view loaded: ${say(loaded)} (switch ${regionSwitch})${before.parts === after.parts && before.parts === loaded.parts ? '' : ' | PARTS DIFFER'}`);
    await p.evaluate(() => { const a = __bd.app; a.state.side = 'all'; a.state.groups.bone.op = 1; __bd.emit('groups'); });
    await p.click('[data-act="showall"]'); await p.waitForTimeout(500);
  }
  // A window 900 to 1,040 px wide with a panel open: the search box and the
  // language button stop short of the Peel panel.
  {
    const gaps = [];
    for (const w of [900, 960, 1020]) {
      await p.setViewportSize({ width: w, height: 700 });
      await p.evaluate(() => { if (document.querySelector('#sheet').hidden) document.querySelector('[data-tab="layers"]').click(); }); await p.waitForTimeout(300);
      gaps.push(await p.evaluate(() => Math.round(document.querySelector('#peel').getBoundingClientRect().left - document.querySelector('#lang-btn').getBoundingClientRect().right)));
    }
    const searchW = await p.evaluate(() => Math.round(document.querySelector('#top .search').getBoundingClientRect().width));
    await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(300);
    check('narrow desktop window with a panel open: language button clear of the Peel panel', gaps.every((g) => g >= 8) && searchW >= 300, `gap at 900 / 960 / 1,020 px: ${gaps.join(' / ')} px; search box ${searchW} px at 1,020`);
  }
  check('no errors on desktop', !p.errors.length, p.errors.slice(0, 3).join(' | '));

  // a link to one exercise opens it directly
  const lp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  lp.errors = [];
  lp.on('pageerror', (e) => lp.errors.push('pageerror: ' + e.message));
  await lp.addInitScript(() => { try { localStorage.setItem('bd.seenHelp', 'true'); } catch { /* ignore */ } });
  await lp.goto(`${base}?lang=en#ex=squat`);
  await lp.waitForFunction('window.__bd && window.__bd.app.ready', null, { timeout: 120000 });
  await lp.waitForTimeout(1200);
  const opened = await lp.evaluate(() => document.querySelector('#sheet-body .info h3')?.textContent || '');
  check('link to one exercise opens it', /Squat/.test(opened), opened);
  // a video row on the how-to view opens the player in place
  await lp.evaluate(() => document.querySelector('#sheet-body [data-act="ex-view"][data-v="guide"]')?.click()); await lp.waitForTimeout(300);
  const rows = await lp.evaluate(() => document.querySelectorAll('#sheet-body [data-act="video"]').length);
  await lp.evaluate(() => document.querySelector('#sheet-body [data-act="video"]')?.click()); await lp.waitForTimeout(400);
  const player = await lp.evaluate(() => document.querySelector('#sheet-body iframe')?.src || '');
  check('exercise video opens inline', rows > 0 && /youtube(-nocookie)?\.com\/embed\//.test(player), `${rows} videos, ${player.slice(0, 70)}`);
  // A second link in the same tab changes only the part after "#" (no reload): it is applied all the same.
  {
    const look = () => lp.evaluate(() => { const a = __bd.app; return { title: document.querySelector('#sheet-body .info h3')?.textContent || '', exit: !document.querySelector('#mode-exit').hidden, side: a.state.side, hidden: a.parts.filter((x) => x.user === 2).length, lang: document.documentElement.lang, sel: a.state.selection.size }; });
    await lp.evaluate(() => { window.__same = true; location.hash = '#ex=deadlift&lang=en'; }); await lp.waitForTimeout(1200);
    const second = await look();
    await lp.evaluate(() => { location.hash = '#st=upper-trap&lang=en'; }); await lp.waitForTimeout(1200);
    const third = await look();
    await lp.evaluate(() => { for (const x of __bd.app.byKey.get('femur')) x.user = 2; __bd.refresh(); location.hash = '#g=011111000&c=0,1,4,0,0.9,0&side=L&lang=en'; }); await lp.waitForTimeout(1200);
    const picture = await look();
    const same = await lp.evaluate(() => window.__same === true);
    check('a second link in the same tab is applied without a reload', same && /Deadlift/.test(second.title) && third.title && third.title !== second.title && third.sel > 0 && !picture.exit && picture.side === 'L' && picture.hidden === 0,
      `exercise → "${second.title}" | stretch → "${third.title}" (${third.sel} selected) | picture link → side ${picture.side}, ${picture.hidden} hidden, mode ${picture.exit ? 'still on' : 'ended'} | page reloaded: ${!same}`);
  }
  // Share pressed while a joint movement or an exercise runs gives a link to that item, and the link opens it.
  {
    await lp.evaluate(() => { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (u) => { window.__url = u; } }, configurable: true }); });
    const shareNow = async () => { await lp.evaluate(() => { window.__url = ''; document.querySelector('[data-tab="tools"]').click(); }); await lp.waitForTimeout(300); await lp.evaluate(() => document.querySelector('#sheet-body [data-act="share"]')?.click()); await lp.waitForTimeout(300); return lp.evaluate(() => window.__url); };
    const state = () => lp.evaluate(() => ({ exit: document.querySelector('#modebar')?.textContent.trim() || '', on: !document.querySelector('#mode-exit').hidden || !document.querySelector('#modebar').hidden }));
    await lp.evaluate(() => { location.hash = '#mo=sh-flex&lang=en'; }); await lp.waitForTimeout(1500);
    const moOn = await state();
    const moUrl = await shareNow();
    // the movement's own "Share a link" button, with the left side chosen
    await lp.evaluate(() => document.querySelector('[data-tab="motions"]').click()); await lp.waitForTimeout(300);
    await lp.evaluate(() => document.querySelector('#sheet-body [data-act="motion-side"][data-v="L"]')?.click()); await lp.waitForTimeout(500);
    const moLabel = await lp.evaluate(() => document.querySelector('#sheet-body [data-act="share-item"][data-type="mo"]')?.textContent.trim() || '');
    await lp.evaluate(() => { window.__url = ''; document.querySelector('#sheet-body [data-act="share-item"][data-type="mo"]')?.click(); }); await lp.waitForTimeout(300);
    const leftUrl = await lp.evaluate(() => window.__url);
    await lp.evaluate(() => { location.hash = '#ex=bridge&lang=en'; }); await lp.waitForTimeout(1500);
    const exUrl = await shareNow();
    await lp.evaluate((u) => { location.hash = '#g=011111000&c=0,1,4,0,0.9,0&lang=en'; return new Promise((r) => setTimeout(() => { location.hash = new URL(u).hash; r(); }, 900)); }, moUrl); await lp.waitForTimeout(1500);
    const again = await state();
    const sideOf = () => lp.evaluate(() => document.querySelector('#sheet-body [data-act="motion-side"][aria-pressed="true"]')?.dataset.v || '');
    const sideRight = await sideOf();
    await lp.evaluate((u) => { location.hash = new URL(u).hash; }, leftUrl || moUrl); await lp.waitForTimeout(1500);
    const sideLeft = await sideOf();
    check('share during a joint movement or an exercise links to that item', /[#&]mo=sh-flex/.test(moUrl) && /[#&]ex=bridge/.test(exUrl) && moOn.on && /Shoulder flexion/.test(moOn.exit) && again.on && /Shoulder flexion/.test(again.exit) && /[#&]mo=sh-flex&side=L/.test(leftUrl) && sideRight === 'R' && sideLeft === 'L' && moLabel === 'Share a link to this movement',
      `movement link …${moUrl.split('#')[1]} | exercise link …${exUrl.split('#')[1]} | opened: "${moOn.exit.replace(/\s+/g, ' ').slice(0, 40)}", opened again from the shared link: "${again.exit.replace(/\s+/g, ' ').slice(0, 40)}" on side ${sideRight} | the panel's own button ("${moLabel}") with the left side: …${(leftUrl || '').split('#')[1]} → opens on side ${sideLeft}`);
  }
  check('no errors on the link page', !lp.errors?.length, (lp.errors || []).slice(0, 3).join(' | '));
  // A massage zone has its own link: it opens the Massage tab on that zone with the sender's wording
  // (myself / a helper), without changing the wording this device has saved.
  {
    const zoneNow = () => lp.evaluate(() => ({ tab: document.querySelector('[data-tab="massage"]').getAttribute('aria-pressed'), zone: document.querySelector('#sheet-body .zone.open > [data-act="mz"]')?.dataset.id || '', who: document.querySelector('#sheet-body [data-act="mwho"][aria-pressed="true"]')?.dataset.v || '',
      pose: document.querySelector('#sheet-body .zone.open ol.steps li')?.textContent || '', lit: __bd.selectedParts().map((x) => x.key), saved: localStorage.getItem('bd.massWho'), exit: !document.querySelector('#mode-exit').hidden || !document.querySelector('#modebar').hidden }));
    await lp.evaluate(() => { location.hash = '#mz=calf&who=partner&lang=en'; }); await lp.waitForTimeout(1500);
    const first = await zoneNow();
    const label = await lp.evaluate(() => document.querySelector('#sheet-body .zone.open [data-act="share-item"][data-type="mz"]')?.textContent.trim() || '');
    await lp.evaluate(() => { window.__url = ''; document.querySelector('#sheet-body .zone.open [data-act="share-item"][data-type="mz"]')?.click(); }); await lp.waitForTimeout(300);
    const url = await lp.evaluate(() => window.__url || '');
    await lp.evaluate(() => { location.hash = '#mz=glutes&who=self&lang=en'; }); await lp.waitForTimeout(1500);
    const second = await zoneNow();
    await lp.evaluate(() => { location.hash = '#mz=no-such-zone&lang=en'; }); await lp.waitForTimeout(800);
    const unknown = await zoneNow();
    check('a massage zone has its own share link', first.tab === 'true' && first.zone === 'calf' && first.who === 'partner' && /The person lies face down/.test(first.pose) && first.lit.includes('soleus') && !first.exit && first.saved === null
      && label === 'Share a link to this zone' && /[#&]mz=calf&who=partner&lang=en/.test(url) && second.zone === 'glutes' && second.who === 'self' && second.lit.includes('gluteus maximus') && !lp.errors.length && unknown.zone === 'glutes',
      `#mz=calf&who=partner → tab open: ${first.tab}, zone ${first.zone}, wording ${first.who} ("${first.pose.slice(0, 40)}…"), saved choice untouched: ${first.saved === null} | its button "${label}" copies …${url.split('#')[1] || ''} | a second link in the same tab → ${second.zone}, ${second.who} | unknown zone: stays on ${unknown.zone}${lp.errors.length ? ' | ERRORS ' + lp.errors.slice(0, 2).join(' | ') : ''}`);
  }
  // A sore place or an activity has a link too: it opens the "Sore?" view with that place
  // chosen and its zones lit, in the sender's wording; a second link in the same tab works.
  {
    const pickNow = () => lp.evaluate(() => ({ tab: document.querySelector('[data-tab="massage"]').getAttribute('aria-pressed'), view: document.querySelector('#sheet-body [data-act="mzview"][aria-pressed="true"]')?.dataset.v || '',
      pick: document.querySelector('#sheet-body [data-act="mpick"][aria-pressed="true"]')?.dataset.id || '', who: document.querySelector('#sheet-body [data-act="mwho"][aria-pressed="true"]')?.dataset.v || '',
      zones: document.querySelectorAll('#sheet-body .zone > [data-act="mz"]').length, run: document.querySelector('#sheet-body [data-act="mpick-run"]')?.textContent.trim() || '', lit: new Set(__bd.selectedParts().map((x) => x.key)).size, saved: localStorage.getItem('bd.massWho') }));
    await lp.evaluate(() => { location.hash = '#mp=neck&who=partner&lang=en'; }); await lp.waitForTimeout(1500);
    const pk1 = await pickNow();
    const pkLabel = await lp.evaluate(() => document.querySelector('#sheet-body [data-act="share-item"][data-type="mp"]')?.textContent.trim() || '');
    await lp.evaluate(() => { window.__url = ''; document.querySelector('#sheet-body [data-act="share-item"][data-type="mp"]')?.click(); }); await lp.waitForTimeout(300);
    const pkUrl = await lp.evaluate(() => window.__url || '');
    await lp.evaluate(() => { location.hash = '#mp=run&who=self&lang=en'; }); await lp.waitForTimeout(1500);
    const pk2 = await pickNow();
    await lp.evaluate(() => { location.hash = '#mp=no-such-place&lang=en'; }); await lp.waitForTimeout(800);
    const pk3 = await pickNow();
    // a view of the Massage tab by link (the installed app's shortcuts use it)
    await lp.evaluate(() => { location.hash = '#massage=plan&lang=en'; }); await lp.waitForTimeout(1200);
    const mv = await pickNow();
    await lp.evaluate(() => { location.hash = '#massage=nonsense&lang=en'; }); await lp.waitForTimeout(600);
    const mvBad = await pickNow();
    const shortcuts = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8')).shortcuts || [];
    check('a link opens a view of the Massage tab, as the app shortcuts do', mv.tab === 'true' && mv.view === 'plan' && mvBad.view === 'plan' && shortcuts.length === 2 && shortcuts.every((x) => /#massage=(plan|sore)$/.test(x.url)),
      `#massage=plan → tab open: ${mv.tab}, view ${mv.view} | an unknown view changes nothing: ${mvBad.view} | manifest shortcuts: ${shortcuts.map((x) => x.url).join(', ')}`);
    check('a sore place has its own share link', pk1.tab === 'true' && pk1.view === 'sore' && pk1.pick === 'neck' && pk1.who === 'partner' && pk1.zones === 4 && pk1.run === '▶ Time these 4 zones one after another' && pk1.lit > 5 && pk1.saved === null
      && pkLabel === 'Share a link to this list' && /[#&]mp=neck&who=partner&lang=en/.test(pkUrl) && pk2.pick === 'run' && pk2.who === 'self' && pk2.zones === 7 && pk3.pick === 'run' && !lp.errors.length,
      `#mp=neck&who=partner → tab open: ${pk1.tab}, view ${pk1.view}, place ${pk1.pick}, wording ${pk1.who}, ${pk1.zones} zones, "${pk1.run}", ${pk1.lit} structures lit, saved choice untouched: ${pk1.saved === null} | its button "${pkLabel}" copies …${pkUrl.split('#')[1] || ''} | a second link → ${pk2.pick} (${pk2.who}, ${pk2.zones} zones) | unknown place: stays on ${pk3.pick}${lp.errors.length ? ' | ERRORS ' + lp.errors.slice(0, 2).join(' | ') : ''}`);
  }
  await lp.close();

  // ---------- phone, Chinese: layout checks
  const m = await open('phone', 'zh');
  await m.tap('[data-tab="groups"]'); await m.waitForTimeout(200);
  await pick(m, '臀中肌');
  const overlap = await m.evaluate(() => {
    const r = (s) => { const e = document.querySelector(s); if (!e || e.hidden || getComputedStyle(e).display === 'none') return null; return e.getBoundingClientRect(); };
    const boxes = { views: r('#views'), peel: r('#peel'), selbar: r('#selbar'), sheet: r('#sheet') };
    const hit = (a, b) => a && b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const pairs = [['views', 'selbar'], ['peel', 'selbar'], ['selbar', 'sheet'], ['views', 'sheet']];
    return pairs.filter(([a, b]) => hit(boxes[a], boxes[b])).map((x) => x.join('/'));
  });
  check('phone: floating controls do not overlap', !overlap.length, overlap.join(', '));
  await m.tap('#selbar [data-act="train"]'); await m.waitForTimeout(300);
  check('phone: Train view opens', await m.evaluate(() => document.querySelectorAll('#sheet-body .card-btn').length > 0));
  await m.shot('phone-zh-train');
  // While the camera moves the picture is drawn at a lower resolution, then sharp again.
  const dpr = await m.evaluate(async () => {
    const b = window.__bd, wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const still = b.pixelRatioNow();
    const end = performance.now() + 400;
    while (performance.now() < end) { b.app.controls.dispatchEvent({ type: 'change' }); await new Promise((r) => requestAnimationFrame(r)); }
    const moving = b.pixelRatioNow();
    await wait(600);
    return { still, moving, after: b.pixelRatioNow() };
  });
  check('phone: lower resolution only while moving', dpr.still === 2 && dpr.moving === 1 && dpr.after === 2, JSON.stringify(dpr));
  // Seven tabs on the narrowest phone, in English (the longest labels): every label fits its button.
  {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const sp = await ctx.newPage();
    await sp.addInitScript(() => { try { localStorage.setItem('bd.seenHelp', 'true'); } catch { /* ignore */ } });
    await sp.goto(`${base}?lang=en`);
    await sp.waitForFunction('window.__bd && window.__bd.app.ready', null, { timeout: 120000 });
    await sp.tap('[data-tab="massage"]'); await sp.waitForTimeout(300);
    const fit = await sp.evaluate(() => ({
      tabs: [...document.querySelectorAll('#tabs button')].map((b) => { const t = b.querySelector('span'); return [t.textContent, Math.ceil(t.getBoundingClientRect().width), Math.floor(b.getBoundingClientRect().width)]; }),
      over: document.documentElement.scrollWidth - innerWidth,
      cut: [...document.querySelectorAll('#sheet-body .seg button')].filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent),
    }));
    const wide = fit.tabs.filter(([, w, bw]) => w > bw);
    check('small phone: seven tab labels fit and the massage panel is not cut off', fit.tabs.length === 7 && !wide.length && fit.over <= 0 && !fit.cut.length,
      `${fit.tabs.map(([n, w, bw]) => `${n} ${w}/${bw}`).join(', ')}${fit.over > 0 ? ` | page ${fit.over} px too wide` : ''}${fit.cut.length ? ' | cut buttons: ' + fit.cut.join(', ') : ''}`);
    await ctx.close();
  }
  check('no errors on phone', !m.errors.length, m.errors.slice(0, 3).join(' | '));

  // ---------- the support button: hidden until catalog.js carries an https address
  {
    // Open the Tools panel with catalog.js served with no address in
    // SUPPORT_URL, with an https address, and with something that is not one.
    // (The file's own value is replaced each time, so this check also holds
    // once the owner's real address is in the file.)
    const tools = async (address) => {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.addInitScript(() => { try { localStorage.setItem('bd.seenHelp', 'true'); } catch { /* ignore */ } });
      await page.route('**/js/catalog.js', async (route) => {
        const src = fs.readFileSync(path.join(root, 'js', 'catalog.js'), 'utf8'), line = /export const SUPPORT_URL = '[^']*';/;
        if (!line.test(src)) throw new Error('catalog.js: the SUPPORT_URL line was not found');
        await route.fulfill({ contentType: 'text/javascript', body: src.replace(line, `export const SUPPORT_URL = ${JSON.stringify(address)};`) });
      });
      await page.goto(`${base}?lang=en`);
      await page.waitForFunction('window.__bd && window.__bd.app.ready', null, { timeout: 120000 });
      await page.waitForTimeout(500);
      await page.evaluate(() => document.querySelector('[data-tab="tools"]').click());
      await page.waitForTimeout(400);
      const got = await page.evaluate(() => { const a = document.querySelector('#sheet-body a[data-support]'); return a ? { href: a.getAttribute('href'), text: a.textContent.trim(), target: a.target, rel: a.rel, about: !!document.querySelector('#sheet-body [data-act="about"]') } : { about: !!document.querySelector('#sheet-body [data-act="about"]') }; });
      await ctx.close();
      return { ...got, errors };
    };
    const none = await tools(''), set = await tools('https://example.org/support-me'), bad = await tools('javascript:alert(1)');
    check('support button: hidden with no address, shown with an https one, never for another kind',
      none.about && !none.href && set.href === 'https://example.org/support-me' && set.text === 'Support this project' && set.target === '_blank' && /noopener/.test(set.rel) && bad.about && !bad.href && !none.errors.length && !set.errors.length && !bad.errors.length,
      `no address: ${none.href || 'no button'} | https address: ${set.href || 'no button'} "${set.text || ''}" | javascript: address: ${bad.href || 'no button'}`);
  }
} catch (err) {
  const where = (err.message.match(/waiting for (locator\([^\n]*\))/) || [])[1] || '';
  check('test run finished', false, err.message.split('\n')[0] + (where ? ' ' + where : ''));
} finally {
  await browser.close();
  server.close();
}

// The review sheets for a therapist (docs/review-*.md) must say what the app says:
// after an edit of the texts they are made again with their script.
{
  const sheet = (script) => { try { return execFileSync('node', [path.join(root, 'tools', script), '--check'], { encoding: 'utf8' }).trim(); } catch (e) { return String(e.stdout || e.message).trim(); } };
  const palp = sheet('06-review-sheet.mjs'), mass = sheet('07-review-massage.mjs'), vids = sheet('08-review-videos.mjs');
  check('the review sheets match the texts in the app', /is current$/.test(palp) && /is current$/.test(mass) && /is current$/.test(vids), `${palp} | ${mass} | ${vids}`);
}

// Every text exists in both languages: each [Chinese, English] pair of the tables in
// js/catalog.js, each {zh, en} of the exercise and stretch guides, and each English
// word of js/i18n.js — not empty, Chinese characters on the Chinese side only (an
// English line may quote a Chinese search example that its key also has).
{
  const cjk = /[\u3400-\u9fff]/, probs = []; let pairs = 0;
  const pair = (where, zh, en) => {
    pairs++;
    if (!String(zh).trim() || !String(en).trim()) probs.push(`${where}: one side empty`);
    else if (!cjk.test(zh)) probs.push(`${where}: no Chinese on the Chinese side`);
    else if (cjk.test(en)) probs.push(`${where}: Chinese on the English side`);
  };
  const walk = (where, v) => {
    if (Array.isArray(v)) {
      if (v.length === 2 && typeof v[0] === 'string' && typeof v[1] === 'string' && (cjk.test(v[0]) || cjk.test(v[1]))) return pair(where, v[0], v[1]);
      v.forEach((x, i) => walk(`${where}[${i}]`, x));
    } else if (v && typeof v === 'object') {
      if (typeof v.zh === 'string' && typeof v.en === 'string') return pair(where, v.zh, v.en);
      if (Array.isArray(v.zh) && Array.isArray(v.en)) {
        if (v.zh.length !== v.en.length) probs.push(`${where}: ${v.zh.length} Chinese lines, ${v.en.length} English`);
        return v.zh.forEach((z, i) => pair(`${where}[${i}]`, z, v.en[i] ?? ''));
      }
      for (const [k, x] of Object.entries(v)) if (k !== 'videos') walk(`${where}.${k}`, x);
    }
  };
  const cat = await import(path.join(root, 'js', 'catalog.js'));
  for (const [name, v] of Object.entries(cat)) walk(name, v);
  for (const f of ['guides', 'stretches']) walk(f, JSON.parse(fs.readFileSync(path.join(root, 'data', f + '.json'), 'utf8')));
  // the structures: a Chinese name each, and the same description fields in data/text-zh.json and data/text-en.json
  const json = (f) => JSON.parse(fs.readFileSync(path.join(root, 'data', f), 'utf8'));
  const info = json('anatomy.json').info, tz = json('text-zh.json'), te = json('text-en.json');
  for (const [k, v] of Object.entries(info)) { pairs++; if (!cjk.test(v.zh || '')) probs.push(`structure ${k}: no Chinese name`); }
  for (const k of new Set([...Object.keys(tz), ...Object.keys(te)])) {
    const z = tz[k] || {}, e = te[k] || {};
    for (const f of new Set([...Object.keys(z), ...Object.keys(e)])) if (typeof (z[f] ?? e[f]) === 'string') pair(`text ${k}.${f}`, z[f] ?? '', e[f] ?? '');
  }
  // the bony landmarks: name and "how to find it"
  for (const [bone, list] of Object.entries(json('landmarks.json'))) list.forEach((x, i) => { pair(`landmark ${bone}[${i}]`, x.zh || '', x.en || ''); if (x.how) pair(`landmark ${bone}[${i}].how`, x.how.zh || '', x.how.en || ''); });
  const src = fs.readFileSync(path.join(root, 'js', 'i18n.js'), 'utf8'), at = src.indexOf('const EN = {');
  const EN = Function('return ' + src.slice(at + 'const EN = '.length, src.indexOf('\n};', at) + 2))();
  for (const [k, v] of Object.entries(EN)) {
    pairs++;
    const own = String(v).replace(/[\u3400-\u9fff]+/g, (m) => (k.includes(m) ? '' : m));
    if (!String(v).trim()) probs.push(`i18n "${k.slice(0, 20)}": empty`);
    else if (cjk.test(own)) probs.push(`i18n "${k.slice(0, 20)}": Chinese in the English`);
  }
  // every Chinese text the code shows has an English one, and no English one is left over
  const code = fs.readdirSync(path.join(root, 'js')).filter((f) => f.endsWith('.js') && f !== 'i18n.js').map((f) => fs.readFileSync(path.join(root, 'js', f), 'utf8')).join('\n');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const shown = new Set([...code.matchAll(/\bt\(\s*'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].replace(/\\'/g, "'")).filter((k) => cjk.test(k) && k !== '中文'));
  for (const m of html.matchAll(/data-t="([^"]+)"/g)) shown.add(m[1]);
  for (const m of html.matchAll(/data-t-attr="([^"]+)"/g)) for (const part of m[1].split('|')) shown.add(part.split('=').slice(1).join('='));
  for (const k of shown) if (!(k in EN) && !(k.replace(/@\w+$/, '') in EN)) probs.push(`no English for "${k.slice(0, 24)}"`);
  const everywhere = code + html + src.slice(0, at);
  for (const k of Object.keys(EN)) if (!everywhere.includes(k) && !everywhere.includes(k.replace(/@\w+$/, ''))) probs.push(`English left over for "${k.slice(0, 24)}"`);
  check('every text is there in both languages', pairs > 4000 && !probs.length, `${pairs} pairs${probs.length ? ' | ' + probs.slice(0, 5).join(' | ') : ', all in both languages'}`);
}

// The nickname tables of the search (js/ui.js) point at things that exist: a typo in a
// key would make its words quietly find nothing. And every "What's new" row has a handler.
{
  const src = fs.readFileSync(path.join(root, 'js', 'ui.js'), 'utf8');
  // a table may spread a plain list into one of its rows (PICK_ALIASES.desk: ...POSTURE_WORDS)
  const list = (name) => { const a = src.indexOf(`const ${name} = [`); return Function('return ' + src.slice(a + `const ${name} = `.length, src.indexOf('];', a) + 1))(); };
  const obj = (name) => { const a = src.indexOf(`const ${name} = {`); return Function('POSTURE_WORDS', 'return ' + src.slice(a + `const ${name} = `.length, src.indexOf('\n};', a) + 2))(list('POSTURE_WORDS')); };
  const cat = await import(path.join(root, 'js', 'catalog.js'));
  const info = JSON.parse(fs.readFileSync(path.join(root, 'data', 'anatomy.json'), 'utf8')).info;
  const tables = [
    ['ZONE_ALIASES', cat.MASSAGE_ZONES.map((z) => z.id)],
    ['PICK_ALIASES', cat.MASSAGE_PICKS.flatMap((g) => g.items.map((x) => x.id))],
    ['REGION_ALIASES', Array.isArray(cat.REGIONS) ? cat.REGIONS.map((r) => r.id) : Object.keys(cat.REGIONS)],
    ['GROUP_ALIASES', cat.MUSCLE_GROUPS.flatMap((c) => c.items.map((g) => g.name[1]))],
    ['EXERCISE_ALIASES', cat.EXERCISES.map((e) => e.name[1])],
    ['SEARCH_ALIASES', Object.keys(info)],
    ['EXACT_ALIASES', [...Object.keys(info), ...(Array.isArray(cat.REGIONS) ? cat.REGIONS.map((r) => r.id) : Object.keys(cat.REGIONS))]],
  ];
  let keys = 0; const unknown = [];
  for (const [name, valid] of tables) { const ok = new Set(valid); for (const k of Object.keys(obj(name))) { keys++; if (!ok.has(k)) unknown.push(`${name}: ${k}`); } }
  // the structures FALSE_FRIENDS keeps out of a search (大腦腳 for 「腳」, 二腹肌 for 「腹肌」) exist too
  const ff = src.slice(src.indexOf('const FALSE_FRIENDS'), src.indexOf('];', src.indexOf('const FALSE_FRIENDS')));
  for (const m of ff.matchAll(/keys: \[([^\]]*)\]/g)) for (const k of [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1])) { keys++; if (!(k in info)) unknown.push(`FALSE_FRIENDS: ${k}`); }
  const ns = src.indexOf('const NEW_THINGS'), rows = [...src.slice(ns, src.indexOf('];', ns)).matchAll(/\['([\w-]+)',/g)].map((m) => m[1]);
  const go = src.slice(src.indexOf("'new-go'"), src.indexOf("'new-go'") + 9000), noHandler = rows.filter((id) => !go.includes(`'${id}'`));
  check('the search nicknames and the What\'s new rows point at things that exist', keys > 100 && !unknown.length && rows.length > 10 && !noHandler.length,
    `${keys} nicknames in ${tables.length} tables${unknown.length ? ', unknown: ' + unknown.slice(0, 5).join(', ') : ', all known'} | ${rows.length} What's new rows${noHandler.length ? ', no handler: ' + noHandler.join(', ') : ', all handled'}`);
}

// Every reference between the tables finds something: the muscles of each exercise and
// joint movement (patterns), the targets of each stretch, the stretches and exercises of
// each massage zone, each root's skin point (a structure, or a bone and a landmark on it),
// and the conditions of each area of the conditions list.
{
  const c = await import(path.join(root, 'js', 'catalog.js'));
  const keys = Object.keys(JSON.parse(fs.readFileSync(path.join(root, 'data', 'anatomy.json'), 'utf8')).info);
  const lm = JSON.parse(fs.readFileSync(path.join(root, 'data', 'landmarks.json'), 'utf8'));
  let n = 0; const bad = [];
  const finds = (spec, strip) => { const re = new RegExp(spec.replace(strip, '')); return keys.some((k) => re.test(k)); };
  for (const ex of c.EXERCISES) for (const role of ['prime', 'assist', 'stab']) for (const sp of ex[role] || []) { n++; if (!finds(sp, /^[BO]:/)) bad.push(`exercise ${ex.id}: ${sp}`); }
  for (const g of c.MOTIONS) for (const m of g.items) for (const role of ['prime', 'assist']) for (const sp of m[role] || []) { n++; if (!finds(sp, /^[RL]:/)) bad.push(`movement: ${sp}`); }
  for (const st of c.STRETCHES) for (const sp of st.targets) { n++; if (!finds(sp, /^$/)) bad.push(`stretch ${st.id}: ${sp}`); }
  const stIds = new Set(c.STRETCHES.map((x) => x.id)), exIds = new Set(c.EXERCISES.map((x) => x.id)), condIds = new Set(c.CONDITIONS.map((x) => x.id));
  for (const z of c.MASSAGE_ZONES) { for (const id of z.st || []) { n++; if (!stIds.has(id)) bad.push(`zone ${z.id}: stretch ${id}`); } for (const id of z.ex || []) { n++; if (!exIds.has(id)) bad.push(`zone ${z.id}: exercise ${id}`); } }
  for (const [r, f] of Object.entries(c.ROOT_FACTS)) if (f.at) { n++; const ok = f.at.length === 1 ? keys.includes(f.at[0]) : (lm[f.at[0]] || []).some((l) => new RegExp(f.at[1], 'i').test(l.en)); if (!ok) bad.push(`root ${r}: skin point ${f.at.join(' / ')}`); }
  for (const a of c.CONDITION_AREAS) for (const id of a.ids) { n++; if (!condIds.has(id)) bad.push(`conditions list: ${id}`); }
  check('every reference between the tables finds something', n > 700 && !bad.length, `${n} references${bad.length ? ', finding nothing: ' + bad.slice(0, 5).join(', ') : ', all found'}`);
}

// The card a chat or a social site shows for the link: a title, a description
// and a picture of 1200 x 630 with a full address that points at a file in this
// repository; no og:url (a shared link to one exercise must stay that link).
{
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const og = (name) => (html.match(new RegExp(`<meta property="og:${name}" content="([^"]*)"`)) || [])[1] || '';
  const img = og('image'), site = 'https://ultralabed.github.io/Body-Decomposition-/';
  const file = img.startsWith(site) ? path.join(root, img.slice(site.length)) : '';
  let size = '';
  if (file && fs.existsSync(file)) {
    // Width and height from the JPEG's frame header.
    const d = fs.readFileSync(file);
    for (let i = 2; i + 9 < d.length && d[i] === 0xff;) {
      if ([0xc0, 0xc1, 0xc2].includes(d[i + 1])) { size = `${d.readUInt16BE(i + 7)}x${d.readUInt16BE(i + 5)}`; break; }
      i += 2 + d.readUInt16BE(i + 2);
    }
  }
  check('the link has a preview card (title, description, 1200 x 630 picture)',
    og('title').length > 10 && og('description').length > 30 && size === '1200x630' && og('image:width') === '1200' && og('image:height') === '630' && !og('url') && /name="twitter:card" content="summary_large_image"/.test(html),
    `"${og('title')}" | picture ${img.slice(site.length) || img || 'none'} ${size || 'not found'}${og('url') ? ' | og:url is set' : ''}`);
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
