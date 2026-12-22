// All DOM / interaction code. The 3D work happens in core.js, motion.js and
// attach.js; this file wires buttons and panels to them.
// Every visible string goes through t('中文') so it can be shown in English.

import * as THREE from '../vendor/three.module.min.js';
import * as core from './core.js';
import { app, on, NORMAL, GHOST, HIDDEN } from './core.js';
import { GROUPS, PEEL, SYS, LAYER, REGION, REGION_ORDER, REGIONS, MUSCLE_GROUPS, MOTIONS, OPPOSITE, NERVES, ROOTS, ROOT_FACTS, EXERCISES, EXERCISE_CATS, STRETCHES, TOURS, MUSCLE_TOURS, CONDITIONS, CONDITION_AREAS, MASSAGE_ZONES, MASSAGE_VIEWS, MASSAGE_DAYS, MASSAGE_PICKS, MASSAGE_HOW, SUPPORT_URL } from './catalog.js';
import * as motion from './motion.js';
import * as attach from './attach.js';
import { createQuiz } from './quiz.js';
import { t, L, getLang, setLang, keyName, keyAlt, applyStatic } from './i18n.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const icon = (n) => `<svg class="ic"><use href="#i-${n}"/></svg>`;
const store = {
  get(k, d) { try { const v = localStorage.getItem('bd.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('bd.' + k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
};

const root = document.documentElement;
const sheet = $('#sheet'), sheetBody = $('#sheet-body'), sheetTitle = $('#sheet-title');
const modeExitBtn = $('#mode-exit'), modeBar = $('#modebar'), fxBar = $('#fxbar');
const selbar = $('#selbar'), tabs = $('#tabs'), peelEl = $('#peel'), toastEl = $('#toast'), langBtn = $('#lang-btn');
// Where the keyboard focus goes when the control that had it is gone: the panel it
// was in, or the 3D picture. Neither is a Tab stop; the next Tab goes on from there.
const glCanvas = $('#gl');
sheetBody.tabIndex = -1; glCanvas.tabIndex = -1;
// With the focus on it, a screen reader names the panel by its title ("Quiz", "Massage"...).
sheetBody.setAttribute('role', 'region'); sheetBody.setAttribute('aria-labelledby', 'sheet-title');
// While a massage countdown runs, its row is stuck to the panel's upper or lower edge
// and can lie over the control the keyboard has just moved to (going back with
// Shift+Tab, the browser brings a control in at the very top, under the row).
// Scroll that control clear of the row.
sheetBody.addEventListener('focusin', (e) => {
  const row = sheetBody.querySelector('.ztimer.on'), el = e.target;
  if (!row || el === sheetBody || row.contains(el)) return;
  const r = row.getBoundingClientRect(), q = el.getBoundingClientRect();
  if (q.bottom <= r.top || q.top >= r.bottom) return;
  // Measured from the panel's edge, not from the row: near the end of its zone the row
  // is pushed part of the way out and comes back as the panel scrolls.
  const b = sheetBody.getBoundingClientRect(), atTop = r.top - b.top < b.bottom - r.bottom;
  sheetBody.scrollTop += atTop ? q.top - (b.top + r.height + 8) : q.bottom - (b.bottom - r.height - 8);
});
// Desktop: wide, and tall enough for the rail of seven tabs. (Both queries are in css/app.css too.)
const desktop = window.matchMedia('(min-width: 900px) and (min-height: 521px)');
// A phone held sideways (wide and short): the panel stands at the left, the tabs stay at the bottom.
const sideways = window.matchMedia('(min-width: 600px) and (max-height: 520px)');

const tabTitle = (name) => ({ layers: t('圖層'), regions: t('部位'), groups: t('肌群'), motions: t('關節動作'), massage: t('按摩槍'), quiz: t('測驗'), tools: t('工具'), info: t('說明') })[name];
const PRIME = new THREE.Color('#ffb703'), ASSIST = new THREE.Color('#36c5c0'), ANTAG = new THREE.Color('#a78bfa'), STAB = new THREE.Color('#5b9dff');
const isSoft = (p) => p.sys === 'muscle' || p.sys === 'tendon';
const isHard = (p) => p.sys === 'bone' || p.sys === 'joint';
const info = (key) => app.info[key];

let tab = null;          // open panel name or null
let mode = 'normal';     // normal | attach | motion | quiz
let regionOnly = false;
let activeRegion = 'all';
let searchIndex = [];
let quiz;

// ---------------------------------------------------------------- basics

let toastTimer;
// "Add to home screen": browsers that support it fire beforeinstallprompt;
// iPhone Safari does not, so there we show how to do it by hand.
let installEvent = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; if (tab === 'tools') render(); });
window.addEventListener('appinstalled', () => { installEvent = null; toast(t('已加到主畫面')); if (tab === 'tools') render(); });
const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// A button to the owner's support page: only when an https address is set in
// catalog.js, and not in the Claude card (the owner's own copy).
function supportHtml() {
  if (window.claude || !/^https:\/\/[^\s"'<>]+$/.test(SUPPORT_URL)) return '';
  return `<a class="btn wide" data-support href="${esc(SUPPORT_URL)}" target="_blank" rel="noopener" style="margin-bottom:6px">${icon('heart')}${t('贊助這個專案')}</a>
    <p class="hint" style="margin:0 0 10px">${t('這個 app 免費。覺得有幫助的話，可以請作者喝杯咖啡。')}</p>`;
}
function installHtml() {
  if (window.claude || standalone()) return '';
  if (installEvent) return `<button class="btn wide" data-act="install" style="margin-bottom:6px">${icon('bookmark')}${t('加到主畫面（可離線使用）')}</button>`;
  if (isIOS()) return `<p class="hint">${t('想加到主畫面：在 Safari 按下方的「分享」，再選「加入主畫面」。加入後沒有網路也能打開。')}</p>`;
  return '';
}

// Tell screen readers what just happened (the 3D view itself says nothing).
const srStatus = $('#sr-status');
let srTimer;
function announce(msg) {
  if (!srStatus) return;
  srStatus.textContent = '';
  clearTimeout(srTimer);
  srTimer = setTimeout(() => { srStatus.textContent = msg; }, 60); // re-set so the same text is read again
}

export function toast(msg, ms = 2600) {
  toastEl.textContent = msg; toastEl.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.hidden = true; }, ms);
}

function syncLayout() {
  const open = !sheet.hidden;
  root.classList.toggle('sheet-open', open);
  syncModeExit();
  if (desktop.matches) {
    root.style.setProperty('--panel-open', open ? '384px' : '0px');
    root.style.setProperty('--sheet-h', '0px');
    core.setInsets(76 + (open ? 384 : 0), 0);
  } else if (sideways.matches) {
    const w = open ? sheet.offsetWidth : 0;
    root.style.setProperty('--panel-open', w + 'px');
    root.style.setProperty('--sheet-h', '0px');
    core.setInsets(w, tabs.offsetHeight || 58);
  } else {
    const h = open ? sheet.offsetHeight : 0;
    root.style.setProperty('--panel-open', '0px');
    root.style.setProperty('--sheet-h', h + 'px');
    core.setInsets(0, h + (tabs.offsetHeight || 58)); // the tab bar is taller on a phone with a home indicator
  }
}

function openTab(name) {
  tab = name;
  sheet.hidden = false;
  sheetTitle.textContent = tabTitle(name);
  for (const b of tabs.children) b.setAttribute('aria-pressed', String(b.dataset.tab === name));
  render();
  sheetBody.scrollTop = 0;
  syncLayout();
}
function closeSheet() {
  tab = null; sheet.hidden = true;
  for (const b of tabs.children) b.setAttribute('aria-pressed', 'false');
  syncLayout();
}
// The way out of a movement, the origin / insertion view or a quiz must
// never be below the fold: it sits in the panel header, and floats at the
// top of the screen while the panel is closed.
function modeExitInfo() {
  if (mode === 'motion' && activeMotion) return { label: t('結束動作'), name: L(activeMotion.name) };
  if (mode === 'exercise' && activeExercise) return { label: t('結束動作'), name: L(activeExercise.name) };
  if (mode === 'attach') return { label: t('關閉起止點'), name: '' };
  if (mode === 'quiz') return { label: t('結束測驗'), name: '' };
  if (mode === 'tour' && tour) return { label: t('結束導覽'), name: L(tour.def.name) };
  return null;
}
function syncModeExit() {
  const m = modeExitInfo(), open = !sheet.hidden;
  modeExitBtn.hidden = !m || !open;
  modeBar.hidden = !m || open;
  root.classList.toggle('modebar-on', !modeBar.hidden);
  syncFx();
  if (!m) return;
  modeExitBtn.innerHTML = `${icon('x')}<span>${esc(m.label)}</span>`;
  modeBar.innerHTML = `${icon('x')}<span>${esc(m.label)}</span>${m.name ? `<small>${esc(m.name)}</small>` : ''}`;
  const full = m.name ? `${m.label}：${m.name}` : m.label;
  modeExitBtn.setAttribute('aria-label', full); modeBar.setAttribute('aria-label', full);
}
// X-ray, the section plane and the exploded view change the whole picture and
// their switches live far down the Tools panel, so while any of them is on
// (and Tools is not the open panel) a pill offers to turn them off.
function activeEffects() {
  const s = app.state, list = [];
  if (s.xray) list.push(t('X 光'));
  if (s.clip.on) list.push(t('切面'));
  if (s.explode > 0.001) list.push(t('分解圖'));
  return list;
}
function syncFx() {
  const list = app.ready ? activeEffects() : [];
  fxBar.hidden = !list.length || tab === 'tools';
  root.classList.toggle('fxbar-on', !fxBar.hidden);
  if (fxBar.hidden) return;
  const label = t('關掉：{list}', { list: list.join('・') });
  fxBar.innerHTML = `${icon('x')}<span>${esc(label)}</span>`;
  fxBar.setAttribute('aria-label', label);
}
function clearEffects() {
  const s = app.state;
  if (!s.xray && !s.clip.on && !(s.explode > 0.001)) return false;
  s.xray = false; s.clip.on = false;
  if (s.explode) core.setExplode(0);
  core.refresh();
  return true;
}
fxBar.addEventListener('click', () => { clearEffects(); render(); toast(t('畫面恢復正常了')); });

function exitMode() {
  if (mode === 'normal') return;
  setMode('normal');
  render();
  sheetBody.scrollTop = 0;
}
for (const b of [modeExitBtn, modeBar]) b.addEventListener('click', exitMode);

function render() {
  syncModeExit();
  if (!tab) return;
  if (tab === 'motions') sheetTitle.textContent = activeExercise || (motionView === 'exercise' && !activeMotion) ? t('訓練動作') : t('關節動作');
  const keep = sheetBody.scrollTop;
  // Drawing again replaces every control: the one that had the keyboard focus gets it
  // back (it is found again by what it does), so the next Tab does not start from the top.
  const at = document.activeElement, had = sheetBody.contains(at) ? focusKey(at) : '';
  const caret = had && at.matches('input, textarea') ? [at.selectionStart, at.selectionEnd] : null;
  sheetBody.innerHTML = ({ layers: layersHtml, regions: regionsHtml, groups: groupsHtml, motions: motionsHtml, massage: massageHtml, quiz: () => quiz.html(), tools: toolsHtml, info: infoHtml })[tab]();
  sheetBody.scrollTop = keep;
  if (had) {
    let again = [...sheetBody.querySelectorAll('[data-act]')].find((x) => focusKey(x) === had);
    // Switched off (a quiz choice once answered) is as good as gone. In a quiz the way on is
    // "Next", or the two flash-card buttons: the focus goes there.
    if (again?.disabled) again = sheetBody.querySelector('[data-act="quiz-next"]');
    else if (!again && tab === 'quiz') again = sheetBody.querySelector('[data-act="quiz-next"], [data-act="quiz-know"]');
    // Gone (the panel shows something else now): the focus stays in the panel, at its start.
    (again || sheetBody).focus({ preventScroll: true });
    try { if (again && caret && caret[0] != null) again.setSelectionRange(caret[0], caret[1]); } catch { /* a slider has no caret */ }
  }
  // A quiz speaks what has just appeared, once: the verdict ("Correct!", "The answer is ..."),
  // the back of a flash card, or the new question with its number. The focus is then on
  // "Next" or on the panel, and neither says any of that.
  const now = tab === 'quiz' ? quizSpeech() : '';
  if (now && now !== saidQuiz) announce(now);
  saidQuiz = now;
}
let saidQuiz = '';
function quizSpeech() {
  // sentences in a row: a full stop between them unless the first already ends in a mark
  const join = (list) => list.filter(Boolean).reduce((all, x) => (all ? all + (/[?？!！。.]$/.test(all) ? ' ' : t('。')) + x : x), '');
  const words = (sel) => { const el = sheetBody.querySelector(sel); return el ? join([...el.childNodes].map((n) => n.textContent.trim())) : ''; };
  const verdict = words('.feedback');
  if (verdict) return verdict;
  const back = join([...sheetBody.querySelectorAll('dl.facts dt')].map((dt) => `${dt.textContent}${t('：')}${dt.nextElementSibling?.textContent || ''}`));
  if (back) return back;
  const ask = words('.quiz-q');
  return ask ? join([words('.quiz-bar span'), ask, words('.quiz-q + .note')]) : '';
}
const focusKey = (el) => (el.dataset?.act ? Object.entries(el.dataset).map((kv) => kv.join('=')).sort().join('&') : '');

function setMode(m) {
  if (mode === m) return;
  if (mode === 'attach') attach.clearAttachments();
  if (mode === 'motion') { stopPlayer(); motion.stopMotion(); activeMotion = null; }
  if (mode === 'quiz') quiz.stop();
  if (mode === 'tour') tour = null;
  if (mode === 'exercise') { stopPlayer(); motion.stopMotion(); clearPulse(); activeExercise = null; }
  app.state.overlay = null;
  core.setExtraLabels([]);
  const left = mode;
  mode = m;
  core.refresh();
  updateSelbar();
  // The open panel may still show the controls of the mode just left (after a
  // peel button, Reset view, Hide...): draw it again once the caller is done.
  if (left !== 'normal') queueMicrotask(render);
}

// Direction to look from so the given parts face the camera: from the
// middle of the neighbouring bones outwards through the parts.
function outwardDir(parts) {
  // For a left + right pair, judge from the right-hand one and then look
  // straight from the front or the back.
  const pair = parts.some((p) => p.side === 'L') && parts.some((p) => p.side === 'R');
  const use = pair ? parts.filter((p) => p.side !== 'L') : parts;
  const box = core.boxOfParts(use);
  const c = box.getCenter(new THREE.Vector3());
  const ids = new Set(parts.map((p) => p.id));
  // middle of the bone surface that lies inside the parts' own box
  const mid = new THREE.Vector3(); let n = 0;
  const grown = box.clone().expandByScalar(0.01);
  for (const b of app.parts) {
    if (b.sys !== 'bone' || ids.has(b.id) || !b.box.intersectsBox(grown)) continue;
    const a = b.mesh.geometry.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) {
      if (a[i] < grown.min.x || a[i] > grown.max.x || a[i + 1] < grown.min.y || a[i + 1] > grown.max.y || a[i + 2] < grown.min.z || a[i + 2] > grown.max.z) continue;
      mid.x += a[i]; mid.y += a[i + 1]; mid.z += a[i + 2]; n++;
    }
  }
  let d = null;
  if (n) {
    d = c.clone().sub(mid.multiplyScalar(1 / n)); d.y = 0;
    if (d.length() < 0.012) d = null;
  }
  if (!d) {
    const dz = c.z - 0.075;
    d = new THREE.Vector3(c.x * 0.55, 0, Math.sign(dz || 1) * Math.max(Math.abs(dz), 0.05) * 1.7);
  }
  d.normalize();
  if (pair) { d.x *= 0.2; if (Math.abs(d.z) < 0.25) d.z = d.z < 0 ? -0.25 : 0.25; d.normalize(); }
  d.y = 0.1;
  return d.normalize();
}

// Select + reveal + fade everything else + fly there.
// `extra` parts are shown alongside in their own colour without being
// selected (the nerve itself, next to the muscles it supplies).
function spotlight(parts, focus, extra = []) {
  if (!parts.length) return;
  setMode('normal');
  core.pushUndo();
  core.reveal(parts.concat(extra));
  const ids = new Set(parts.map((p) => p.id));
  const keep = new Set(extra.map((p) => p.id));
  const soft = parts.every(isSoft);
  for (const p of app.parts) {
    if (ids.has(p.id) || keep.has(p.id)) p.user = NORMAL;
    else if (soft && isHard(p)) p.user = p.user === HIDDEN ? HIDDEN : NORMAL;
    else if (p.user !== HIDDEN) p.user = GHOST;
  }
  if (soft && !app.state.groups.bone.on) { app.state.groups.bone.on = true; core.emit('groups'); }
  core.select([...ids]);
  if (extra.length) core.setThrough(extra.map((p) => p.id));
  const f = focus || parts.filter((p) => p.side !== 'L');
  core.focusParts(f.length ? f : parts, outwardDir(f.length ? f : parts), { pad: 1.9 });
}
function spotlightKey(key) {
  const parts = app.byKey.get(key) || [];
  spotlight(parts);
  if (desktop.matches) openTab('info');
}

// "long head of biceps brachii" belongs to "biceps brachii"; a name like
// "ligament of head of femur" is a structure of its own, not a part of the femur.
const familySplit = (key) => { const m = /^(.*?)\b(?:head|part|belly) of (.+)$/.exec(key); return m && !/\bof $/.test(m[1]) ? m[2] : null; };
function familyKeys(key) {
  const base = familySplit(key) ?? key;
  const out = [...app.byKey.keys()].filter((k) => k === base || familySplit(k) === base);
  return out.length ? out : [key];
}
const familyBase = (key) => familySplit(key) ?? key;
function commonPrefix(list) {
  if (!list.length) return '';
  let p = list[0];
  for (const s of list) { let i = 0; while (i < p.length && i < s.length && p[i] === s[i]) i++; p = p.slice(0, i); }
  return p;
}
// Name of a whole muscle made of several heads / parts.
function familyName(keys) {
  const en = familyBase(keys[0]);
  const zh = commonPrefix(keys.map((k) => info(k).zh));
  const enCap = en.charAt(0).toUpperCase() + en.slice(1);
  if (getLang() === 'en') return { name: enCap, alt: zh.length >= 2 ? zh : '' };
  return zh.length >= 2 ? { name: zh, alt: en } : null;
}
function selectionTitle(parts) {
  if (!parts.length) return { name: '', alt: '' };
  if (parts.length === 1) return { name: parts[0].name, alt: parts[0].alt };
  const keys = [...new Set(parts.map((p) => p.key))];
  if (keys.length === 1) return { name: t('{name}（左右兩側）', { name: keyName(keys[0]) }), alt: keyAlt(keys[0]) };
  const fam = familyKeys(keys[0]);
  if (keys.every((k) => fam.includes(k))) {
    const f = familyName(keys);
    if (f) return { name: t('{name}（{n} 個部分）', { name: f.name, n: keys.length }), alt: f.alt };
  }
  return { name: t('已選 {n} 個構造', { n: parts.length }), alt: keys.slice(0, 3).map(keyName).join(t('、')) + (keys.length > 3 ? '…' : '') };
}

// ---------------------------------------------------------------- peel + views

const PEEL_SW = ['#dfae8f', '#c5483c', '#a8383a', '#8a2d38', '#e3d6b8'];
function buildPeel() {
  peelEl.innerHTML = `<div class="cap">${t('剝層')}</div>` + PEEL.map((n, i) => `<button data-peel="${i}" style="--sw:${PEEL_SW[i]}" aria-pressed="false">${L(n)}</button>`).join('');
  syncPeel();
}
peelEl.addEventListener('click', (e) => {
  const b = e.target.closest('[data-peel]'); if (!b) return;
  if (mode !== 'normal') setMode('normal');
  core.setPeel(Number(b.dataset.peel));
});
function syncPeel() {
  const lv = core.peelLevel();
  for (const b of peelEl.querySelectorAll('[data-peel]')) b.setAttribute('aria-pressed', String(Number(b.dataset.peel) === lv));
}

$('#views').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.view) core.setView(b.dataset.view);
  else if (b.dataset.act === 'reset') core.resetView();
  else if (b.dataset.act === 'undo') { if (mode !== 'normal') setMode('normal'); core.undo(); render(); }
  else if (b.dataset.act === 'showall') { setMode('normal'); core.showAll(); clearEffects(); core.select([]); regionOnly = false; render(); toast(t('全部都回來了')); }
});

// ---------------------------------------------------------------- search

// One word for what a part is. "Tendon / ligament / fascia" is a single
// category in the data, so pick the word that fits this part's name.
function sysWord(p) {
  const words = L(SYS[p.sys]).split(/[／/]/).map((w) => w.trim());
  if (p.sys !== 'tendon') return words[0];
  return /ligament/.test(p.key) ? words[1] : /retinaculum|aponeurosis|fascia|tract|linea/.test(p.key) ? words[2] : words[0];
}
// The short names clinicians actually type. Matched whole (or as the start of
// a longer alias), so "acl" finds the ACL but "a" does not.
const SEARCH_ALIASES = {
  'anterior cruciate ligament': ['acl'],
  'posterior cruciate ligament': ['pcl'],
  'tibial collateral ligament': ['mcl', 'medial collateral ligament'],
  'fibular collateral ligament': ['lcl', 'lateral collateral ligament'],
  'anterior talofibular ligament': ['atfl'],
  'calcaneofibular ligament': ['cfl'],
  'posterior talofibular ligament': ['ptfl'],
  'iliotibial tract': ['it band', 'itb', 'iliotibial band', 'it 束'],
  'flexor retinaculum of wrist': ['carpal tunnel', 'transverse carpal ligament', '腕隧道', '腕管'],
  'calcaneal tendon': ['achilles', 'achilles tendon'],
  'plantar aponeurosis': ['plantar fascia', '足底筋膜', '腳底'],
  'plantar calcaneonavicular ligament': ['spring ligament'],
  'ulnar collateral ligament of elbow': ['ucl'],
  'radial collateral ligament of elbow': ['rcl'],
  'anterior longitudinal ligament': ['all'],
  'posterior longitudinal ligament': ['pll'],
  'anterior interosseous nerve': ['ain'],
  'posterior interosseous nerve': ['pin'],
  // Everyday names.
  patella: ['kneecap', 'knee cap', '膝蓋', '膝蓋骨'],
  'occipital bone': ['後腦勺', '後腦'],
  'external oblique': ['obliques', 'oblique', '側腹肌'],
  'internal oblique': ['obliques', 'oblique', '側腹肌'],
  'temporal bone': ['太陽穴', 'temple'],
  'frontal bone': ['額頭', 'forehead'],
  clavicle: ['collarbone', 'collar bone'],
  scapula: ['shoulder blade'],
  calcaneus: ['heel', 'heel bone', '腳跟', '腳後跟'],
  tibia: ['shin', 'shin bone', 'shinbone', '小腿骨'],
  femur: ['thigh bone', 'thighbone', '大腿骨'],
  mandible: ['jaw bone', 'jawbone', 'lower jaw', '下巴'],
  'body of sternum': ['breastbone', 'breast bone'],
  'latissimus dorsi': ['lats', 'lat'],
  'ulnar nerve': ['funny bone'],
  'articular disc of temporomandibular joint': ['tmj'],
  'lateral temporomandibular ligament': ['tmj'],
  sternocleidomastoid: ['scm'],
  'quadratus lumborum': ['ql'],
  'vastus medialis': ['vmo'],
  'tensor fasciae latae': ['tfl'],
  'gluteus medius': ['glute med', 'glut med'],
  'gluteus maximus': ['glute max', 'glut max'],
  'gluteus minimus': ['glute min', 'glut min'],
  'tibialis anterior': ['tib ant'],
  'tibialis posterior': ['tib post'],
  'colon, nsn': ['large intestine', 'intestine', 'bowel', '大腸'],
  jejunum: ['small intestine', 'intestine', '小腸'],
  ileum: ['small intestine', '小腸'],
  'mitral valve': ['heart valve', '心臟瓣膜', '瓣膜'],
  'tricuspid valve': ['heart valve', '心臟瓣膜', '瓣膜'],
  'pulmonary valve': ['heart valve', '心臟瓣膜', '瓣膜'],
  'set of nasal cartilages': ['nose', '鼻子'],
  'hip bone': ['acetabulum', '髖臼', 'pelvic bone'],
};
// Everyday words for the quick jumps of the Regions tab (keyed by region id),
// so 「手腕」, 「脖子」 or "lower back" turn the camera to that part of the body.
// Phrases that count only when the whole search is the phrase: as ordinary nicknames, "back of head" or
// "armpit" would also be found by the start of "back" or "arm" ("back pain" would list the skull).
const EXACT_ALIASES = {
  'occipital bone': ['back of head', 'back of the head'],
  head: ['back of head', 'back of the head'],
  // a leg is both areas: "leg" and 「腿」 list knee & thigh and ankle, foot & lower leg
  knee: ['back of knee', 'back of the knee', 'leg', 'legs', '腿'],
  ankle: ['top of foot', 'top of the foot', 'leg', 'legs', '腿', 'lower leg'],
  abdomen: ['side of waist', 'side of the waist'],
  shoulder: ['armpit', 'armpits'],
  hand: ['little finger'],
};
const REGION_ALIASES = {
  head: ['頭', '臉', 'face', 'skull', '頭骨', '顱骨', '下巴', '下顎', '後腦勺', '後腦', '太陽穴', '額頭', 'forehead', 'temple'],
  neck: ['脖子', '頸', '頸椎', '頸部', '肩頸', '後頸'],
  shoulder: ['肩', '肩部', '肩膀後面', '後三角', 'shoulders', 'rear delt', 'rear delts', '腋下', 'axilla'],
  elbow: ['肘', 'upper arm', '上臂', '手臂', 'arm'],
  hand: ['wrist', 'hand', 'fingers', 'palm', '手腕', '手掌', '手', '手指', '虎口', '前臂', 'forearm', '手心', '小手臂', '大拇指', '小拇指', '小指', 'pinky'],
  chest: ['胸', 'thorax', '胸口'],
  abdomen: ['肚子', '腹', 'belly', 'tummy', 'stomach area', '肚臍', 'navel', 'belly button', '腰側', '側腹', 'flank', '腰內肉', '鮪魚肚', 'love handles', 'muffin top', 'beer belly'],
  back: ['背', '腰', '下背', '腰部', '後腰', '背部', '上背', '側背', '膏肓', 'lower back', 'low back', 'upper back', 'spine', '脊椎', 'vertebrae', 'spinal column'],
  hip: ['hip', 'pelvis', '骨盆', '髖', '髖關節', 'buttock', 'buttocks', 'butt', 'glutes', '大腿根'],
  knee: ['膝', '膝關節', 'thigh', '大腿', '大腿前面', '大腿後面', '大腿外側', '大腿內側', '大腿後肌', 'outer thigh', 'inner thigh', '膝窩', '膝蓋後面', '膝後', 'behind the knee'],
  ankle: ['ankle', 'foot', 'feet', 'sole', 'toes', 'arch', '腳踝', '腳', '腳掌', '腳趾', '足弓', '足部', '小腿', '小腿後面', '腳底板', '腳背', 'instep'],
};
// Everyday names for the muscle groups of the Groups tab (keyed by the group's
// English name), so "quads", "calf" or 「腹肌」 find the whole group.
const GROUP_ALIASES = {
  'Rotator cuff': ['肩袖', '旋轉袖'],
  'Knee ligaments': ['膝蓋韌帶'],
  'Ankle ligaments': ['腳踝韌帶'],
  'Shoulder ligaments': ['肩膀韌帶'],
  Deltoid: ['delts', 'delt'],
  Trapezius: ['traps'],
  'Pectoralis major': ['pecs', 'pec', 'chest', '胸肌'],
  'Abdominal wall': ['abs', 'abdominals', '腹肌', 'six pack', 'lower abs', 'upper abs', '人魚線', '馬甲線'],
  Gluteals: ['glutes', 'glute', '屁股', '臀部'],
  Iliopsoas: ['hip flexors', 'hip flexor', '髖屈肌'],
  'Quadriceps femoris': ['quads', 'quad'],
  Hamstrings: ['hams', 'hammies', '大腿後側'],
  'Triceps brachii': ['triceps', 'tricep', '蝴蝶袖'], // "triceps" alone means the arm, not the triceps surae of the calf
  'Hip adductors': ['adductors', 'groin', '鼠蹊'],
  'Triceps surae': ['calf', 'calves', 'calf muscles', '小腿肚', '小腿肌'],
  'Fibularis (peroneal) group': ['peroneals', 'peroneal'],
  'Muscles of mastication': ['chewing muscles', 'jaw muscles'],
};
// Other names for exercises (keyed by the exercise's English name).
const EXERCISE_ALIASES = {
  'Bulgarian split squat': ['lunge', 'lunges', 'split squat', '弓箭步', '分腿蹲'],
  'Crunch / curl-up': ['sit-up', 'situp', 'sit up', 'sit-ups', 'situps', 'sit ups', '仰臥起坐'],
  'Pull-up / lat pulldown': ['chin-up', 'chinup', 'chin up', 'pull-ups', 'pullups', 'pull ups', 'chin-ups', 'chinups', 'chin ups'],
  'Plank / dead bug': ['平板支撐'],
  'Calf raise': ['heel raise', '踮腳尖', '墊腳尖'],
  'Hip thrust / glute bridge': ['臀橋'],
  'Push-up': ['press-up', 'push-ups', 'pushups', 'push ups', 'pushup', 'press-ups', '俯臥撐'],
  Squat: ['蹲'],
};
// Is the word inside the name? A short Latin word (4 letters or fewer) must
// stand at the start of a word, so "acl" does not find "supraclavicular",
// "ear" not "forearm" and "rom" not "acromion".
const startsWord = (hay, q) => new RegExp('(^|[^a-z0-9])' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(hay);
const hasWord = (hay, q) => (q.length > 4 || /[^\x00-\x7f]/.test(q) ? hay.includes(q) : new RegExp('(^|[^a-z0-9])' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(hay));
// How well a search word fits a name: 0 the same, 1 starts with it, 2 has it
// inside, 3 has every word (or the same letters without spaces and dashes), -1 no.
function nameScore(q, zh, en, alias = []) {
  if (zh === q || en === q || alias.includes(q)) return 0;
  const long = q.length >= 3;
  if (zh.startsWith(q) || (long && (en.startsWith(q) || alias.some((a) => a.startsWith(q))))) return 1;
  if (zh.includes(q)) return 2;
  if (long && hasWord(en, q)) return startsWord(en, q) ? 2 : 3; // inside a longer word: after names where it starts one
  if (long && q.split(/\s+/).every((w) => hasWord(en, w))) return 3;
  if (q.length >= 4 && tightWords(en, q)) return 3;
  return -1;
}
// The same letters without spaces and dashes, starting and ending where words do: "push up" and "pushup" find
// push-up, "pull down" lat pulldown; "arms" is not "arm" + the s of "shoulder" in "single-arm shoulder press"
// (and "hamstrings" not "hamstring" + the s of "stretch").
function tightWords(hay, q) {
  const parts = hay.split(/[\s-]+/).filter(Boolean), t = q.replace(/[\s-]/g, '');
  for (let i = 0; i < parts.length; i++) {
    let acc = '';
    for (let j = i; j < parts.length && acc.length < t.length; j++) { acc += parts[j]; if (acc === t) return true; }
  }
  return false;
}
// Everyday words for the massage zones and for the "where is it sore" list, so
// 「按摩小腿」, "massage quads", 「脖子酸」, "sore neck" or 「游泳」 find them.
const ZONE_ALIASES = {
  sole: ['腳', '腳掌', '足底', '腳底板', 'foot', 'feet', 'sole', 'arch', 'plantar'],
  calf: ['小腿', '腿', '小腿肚', '小腿後面', 'calves', 'calf'],
  shin: ['小腿前側', '腿', '脛前', 'shin', 'shins'],
  quads: ['大腿', '腿', '大腿前面', '股四頭', '股四頭肌', 'quads', 'quad', 'quadriceps', 'thigh', 'thighs'],
  hams: ['大腿', '腿', '腿後', '腿後側', '大腿後面', '腿後肌', '膕旁肌', '大腿後肌', 'hamstrings', 'hamstring', 'hams', 'thigh', 'thighs'],
  adductors: ['大腿', '腿', '鼠蹊', '內收肌', 'adductors', 'adductor', 'groin', 'thigh', 'thighs'],
  glutes: ['屁股', '臀', '臀肌', 'glutes', 'glute', 'butt', 'buttock', 'bum'],
  'outer-hip': ['髖', '髖部', '大腿外側', '髂脛束', 'hip', 'hips', 'outer thigh', 'it band', 'itb', 'tfl'],
  'low-back': ['腰', '背', '腰部', '後腰', '下背', '豎脊肌', 'lower back', 'low back', 'back', 'erector spinae'],
  'upper-trap': ['脖子', '頸', '頸部', '肩頸', '斜方肌', 'neck', 'traps', 'trap', 'trapezius', 'upper traps'],
  'mid-back': ['上背', '背', '背部', '菱形肌', '膏肓', '肩胛', 'upper back', 'back', 'rhomboids', 'shoulder blade', 'shoulder blades'],
  lats: ['背闊肌', '側背', '背', '背部', 'lats', 'lat', 'latissimus', 'back'],
  'rear-shoulder': ['肩膀', '肩', '後三角', '旋轉肌', 'shoulder', 'shoulders', 'rear delt', 'rear delts', 'rotator cuff'],
  pecs: ['胸', '胸部', '胸肌', '胸大肌', 'chest', 'pecs', 'pec', 'pectorals'],
  delts: ['肩膀', '肩', '三角肌', 'shoulder', 'shoulders', 'delts', 'delt', 'deltoid', 'deltoids'],
  biceps: ['手臂', '上臂', '二頭', '二頭肌', 'arm', 'arms', 'upper arm', 'biceps', 'bicep'],
  triceps: ['手臂', '上臂', '三頭', '三頭肌', 'arm', 'arms', 'upper arm', 'triceps', 'tricep'],
  'forearm-flex': ['前臂', '手', '小手臂', 'forearm', 'forearms'],
  'forearm-ext': ['前臂', '手', '小手臂', 'forearm', 'forearms'],
  palm: ['手', '手心', 'hand', 'hands'],
};
// Posture words find the long day at a desk: its zones are the ones a slumped posture tightens.
// With a pain word they are read as the body part in them (「圓肩痛」 is the shoulder; see bodyWord).
const POSTURE_WORDS = ['駝背', '圓肩', '圓肩駝背', '烏龜頸', '頭前傾', '姿勢不良', 'slouching', 'slouch', 'hunched', 'hunched back', 'hunchback',
  'rounded shoulders', 'rounded shoulder', 'forward head', 'forward head posture', 'text neck', 'bad posture', 'poor posture', 'posture'];
const PICK_ALIASES = {
  neck: ['脖子', '頸', '頸部', 'neck'],
  shoulder: ['肩', 'shoulders'],
  'upper-back': ['上背', '背', '背部', '肩胛', '肩胛骨', '膏肓', 'upper back', 'back', 'shoulder blade', 'shoulder blades'],
  'low-back': ['腰', '背', '腰部', '後腰', '下背', 'low back', 'back'],
  elbow: ['手肘', '前臂', '手臂', 'elbow', 'forearm', 'forearms', 'arm', 'arms'],
  wrist: ['手腕', '手', '手掌', 'wrist', 'wrists', 'hand', 'hands'],
  hip: ['屁股', '臀', '臀部', '髖', '髖部', 'hip', 'hips', 'buttocks', 'butt', 'glutes', 'glute'],
  'thigh-front': ['大腿', '腿', '大腿前面', '膝蓋', '膝', '股四頭', '股四頭肌', 'thigh', 'thighs', 'quads', 'quad', 'knee', 'knees'],
  'thigh-back': ['大腿', '腿', '腿後', '大腿後面', '膕旁肌', 'thigh', 'thighs', 'hamstrings', 'hamstring'],
  'thigh-inner': ['大腿', '腿', '鼠蹊', '內收肌', 'thigh', 'thighs', 'groin', 'adductors'],
  calf: ['小腿肚', '小腿後面', '腿', 'calf', 'calves', 'shin', 'shins', 'leg', 'legs'],
  foot: ['腳', '腳掌', '足底', '腳底板', 'foot', 'feet', 'heel', 'arch'],
  'chest-arm': ['胸肌', '上臂', '手臂', '二頭肌', '三頭肌', 'pecs', 'upper arm', 'arm', 'arms', 'biceps', 'triceps'],
  run: ['跑步', '慢跑', '路跑', '馬拉松', '跑馬拉松', '跑馬', '健走', '走路', '爬山', '登山', '爬樓梯', '走樓梯', 'running', 'run', 'jogging', 'marathon', 'walking', 'hiking', 'hike', 'stairs', 'stair climbing'],
  cycle: ['騎車', '單車', '自行車', '腳踏車', '飛輪', 'cycling', 'bike', 'biking', 'spinning'],
  racket: ['打球', '羽球', '羽毛球', '網球', '桌球', '乒乓球', '匹克球', 'badminton', 'tennis', 'table tennis', 'ping pong', 'pickleball', 'squash'],
  jump: ['打球', '籃球', '排球', '跳繩', 'basketball', 'volleyball', 'jump rope', 'jumping rope'],
  swim: ['游泳', 'swimming', 'swim'],
  'gym-upper': ['重訓', '健身', '健身房', '上半身', 'weights', 'weight training', 'gym', 'lifting', 'upper body'],
  'gym-lower': ['重訓', '健身', '健身房', '下半身', '練腿', '練完腿', 'weights', 'weight training', 'gym', 'lifting', 'lower body', 'leg day'],
  // other long sitting too (driving, a phone, studying); no nickname that starts with an anatomy word ("long sitting" would answer "long")
  desk: ['久坐', '坐太久', '電腦', '辦公室', '上班', '坐一整天', '整天坐著', '一直坐著', '久坐不動', '坐辦公室', '上班族', '打電動', '開車', '長途開車', '滑手機', '低頭族', '讀書', '念書', '唸書',
    'desk', 'sitting', 'computer', 'office', 'desk job', 'sitting all day', 'sit all day', 'sitting too long', 'prolonged sitting', 'office worker', 'office job',
    'gaming', 'driving', 'laptop', 'studying', 'texting', 'phone neck', 'looking at phone', 'looking at my phone', ...POSTURE_WORDS],
};
// Does the search ask about massage (「按摩」, "massage") or soreness (「酸」,
// "sore", "tight")? Gives the other words, or null. "Pain" is left out on
// purpose: pain is a reason to look at the structure, not to reach for the gun.
const MASSAGE_WORD = /按摩槍|筋膜槍|按摩|massage gun|massager|massaging|massage|percussion|theragun/g;
const SORE_WORD = /酸痛|痠痛|[很好超]?[酸痠]+|[很好超]?緊(?:繃|緊的?)?|僵硬|\b(sore|soreness|tight|tightness|stiff|stiffness|achy|aching|aches?|knots?)\b/g; // not "pain": a pain is for a doctor first ("knee pain" finds no massage row)
const POSE_HINT = /chin to chest|knees? to (chest|opposite shoulder)|(straight|bent) knee|膝蓋(伸直|微彎)|抱膝到對側肩/g;
// Chinese names that hold an everyday word by chance: a search with the word does not find them unless it
// names them. 腳 (foot) is also the brain's "peduncle"; 二腹肌 (digastric, a jaw muscle) holds 腹肌 (abs);
// 頭狀骨 (capitate, a wrist bone) starts with 頭 (head); 背側 (dorsal) starts with 背 (back).
const FALSE_FRIENDS = [
  { word: '腳', unless: /大腦腳|腳間窩/, keys: ['peduncle of midbrain', 'interpeduncular fossa'] },
  { word: '腹肌', unless: /二腹/, keys: ['anterior belly of digastric', 'intermediate tendon', 'posterior belly of digastric'] },
  { word: '頭', unless: /頭狀|頭臂/, keys: ['capitate', 'brachiocephalic artery, nsn', 'brachiocephalic vein'] },
  // neck muscles named after the bone they start on: 胸骨 (sternum), 肩胛 (shoulder blade); and the 頭臂 (head-arm) vessels in the chest
  { word: '胸', unless: /胸骨|胸鎖/, keys: ['sternocleidomastoid', 'sternohyoid', 'sternothyroid'] },
  { word: '肩', unless: /肩胛舌/, keys: ['omohyoid'] },
  // 背側 is "dorsal": the dorsal radiocarpal ligament and Lister's tubercle (a landmark of the radius) are at the wrist
  { word: '背', unless: /背側|橈/, keys: ['dorsal radiocarpal ligament', 'radius'] },
  // the English "neck" (the body part) is also the "neck of" a bone: the lateral neck of talus is a landmark at the ankle
  { word: 'neck', unless: /talus|neck of/, keys: ['talus'] },
  // landmarks again: 舟狀骨腰部 is the "waist" of a wrist bone; the superciliary arches are the brow ridge, not the
  // foot's arch; "trap" (the gym word for trapezius) starts trapezium and trapezoid, wrist bones; "axilla" is inside maxilla
  { word: '腰', unless: /舟狀/, keys: ['scaphoid'] },
  { word: 'arch', unless: /superciliar|glabella|brow/, keys: ['frontal bone'] },
  { word: 'trap', unless: /trapezium|trapezoid|trapeziometacarpal|thumb/, keys: ['trapezium', 'trapezoid'] },
  { word: 'axilla', unless: /maxilla/, keys: ['maxilla'] },
  // whole English words inside unrelated names: the "bellies" of the digastric (a jaw muscle), the deltoid ligament of the ankle
  { word: 'belly', unless: /digastric|belly of|(anterior|posterior) belly/, keys: ['anterior belly of digastric', 'intermediate tendon', 'posterior belly of digastric'] },
  { word: 'delt', unless: /ankle|ligament/, keys: ['deltoid ligament of ankle'] },
];
// 「伸展」, 「拉筋」, "stretch": a stretch is asked for (see stretchRows in setupSearch)
// 「練」, 「強化」, 「復健」, "exercises", "workout", "strengthen": exercises are asked for (exerciseRows);
// no lookbehind in these patterns, older iPhones cannot read it
const TRAIN_WORD = /強化|鍛[鍊煉]|肌力|復健|訓練|練|\b(exercises?|workouts?|strengthen(ing)?|strength|rehab|training)\b/;
const CORE_WORD = /核心|腹肌|腹部|肚子|\b(core|abs?|abdominals?|six pack)\b/;
const CORE_EX = ['crunch', 'plank', 'side-plank', 'twist', 'bird-dog', 'back-ext'];
const STRETCH_WORD = /伸展|拉筋|拉一拉|\bstretch(es|ing)?\b/;
const PAIN_WORD = /痛|\b(pain|painful|hurts?|hurting|injur(y|ed|ies))\b/;
const ASK_FILLER = new Set(['my', 'the', 'a', 'an', 'for', 'how', 'to', 'after', 'in', 'of', 'on', 'is', 'are', 'with', 'use', 'using', 'gun', 'i', 'have', 'got', 'feel', 'feels', 'very', 'really', 'so', 'muscle', 'muscles', 'and']);
// 「跑完步」「爬山後」「打完球」, "after running": the activity without the "after".
const noAfter = (w) => w.replace(/\b(after|before|post|pre)\b\s*/g, '').replace(/^剛/, '').replace(/([^\x00-\x7f])完(?=[^\x00-\x7f])/, '$1')
  .replace(/(.)(之後|以後|後|完|之前|以前)$/, '$1').trim();
function massageAsk(q) {
  const massage = q.search(MASSAGE_WORD) >= 0, sore = q.search(SORE_WORD) >= 0;
  if (!massage && !sore) return null;
  const rest = q.replace(MASSAGE_WORD, ' ').replace(SORE_WORD, ' ').replace(/[的我]|怎麼|如何/g, ' ')
    .split(/\s+/).map((w) => w.replace(/(.)肌肉$/, '$1')).filter((w) => w && !ASK_FILLER.has(w)).join(' ')
    .replace(/([^\x00-\x7f])\s+(?=[^\x00-\x7f])/g, '$1');
  if (!rest) return null;
  // 「跑步後酸痛」「跑完步腿酸」: also without the "after".
  const short = noAfter(rest) || rest;
  return { rests: short === rest ? [rest] : [rest, short], massage, sore };
}
// 「久坐腰酸」「打電腦肩膀酸」, "tight hips from sitting": a sentence with a body part and
// maybe an activity in it. The everyday words found inside it (longest first; a one-character
// body part such as 「腳」 only at the end, so 「手機」 is not the hand) list the body part's
// rows first, then the activity's; the other words (「打」「開車」, "from") are only context.
// No guess at all when the sentence names an injury, an operation, swelling, numbness or a
// pregnancy: those are on the "keep off" list, and the "Sore?" view says so.
const RISK_WORD = /手術|開刀|骨折|受傷|扭傷|拉傷|發炎|紅腫|腫|麻|刺痛|沒力|無力|懷孕|孕|癌|血栓|靜脈曲張|抗凝血|發燒|感染|出血|骨質疏鬆|糖尿病|心律調節器|植入|傷口|瘀青|surgery|operation|fracture|broken|injur|sprain|strain|swollen|numb|tingl|weak|pregnan|cancer|clot|varicose|blood thinner|anticoagul|fever|infect|bleed|osteopor|diabet|pacemaker|implant|wound|bruis/; // the "keep off" and "ask a doctor first" lists of the Basics
function massagePartRows(w, ask) {
  if (!w || RISK_WORD.test(w)) return [];
  const sport = new Set(MASSAGE_PICKS.find((g) => g.id === 'after').items.map((x) => x.id));
  const all = [...new Set([...Object.values(PICK_ALIASES), ...Object.values(ZONE_ALIASES)].flat())];
  const isSport = (a) => Object.entries(PICK_ALIASES).some(([id, list]) => sport.has(id) && list.includes(a));
  const parts = [];
  if (/[\x00-\x7f]/.test(w)) {
    // English: two-word names first ("lower back", "desk job"), then single words
    const ws = w.split(/\s+/), used = new Set();
    for (let i = 0; i + 1 < ws.length; i++) { const two = ws[i] + ' ' + ws[i + 1]; if (!used.has(i) && all.includes(two)) { parts.push(two); used.add(i).add(i + 1); } }
    ws.forEach((x, i) => { if (!used.has(i) && all.includes(x)) parts.push(x); });
  } else {
    let left = w;
    for (const a of all.filter((x) => !/[\x00-\x7f]/.test(x)).sort((x, y) => y.length - x.length)) {
      if (a.length === 1 ? !left.endsWith(a) : !left.includes(a)) continue;
      parts.push(a); left = a.length === 1 ? left.slice(0, -1) + ' ' : left.split(a).join(' ');
    }
  }
  if (!parts.some((a) => !isSport(a)) || (parts.length < 2 && w.replace(/\s/g, '') === parts[0])) return [];
  return parts.sort((a, b) => isSport(a) - isSport(b) || w.indexOf(a) - w.indexOf(b))
    .flatMap((a, k) => massageRows(a, ask).map(([sc, e]) => [k * 10 + sc, e]));
}
// A muscle's own name finds the zone it lies in ("massage piriformis" → buttocks),
// but not through a word that many names share.
const SHARED_WORD = /^(head|part|long|short|medial|lateral|major|minor|muscle|hand|foot|of|上|下|內側|外側|長頭|短頭)$/;
// Words for the app's own features: [panel, view inside it or '', words].
// "quiz", 「觸診」 or "x-ray" open the panel that holds them.
const PANEL_WORDS = [
  ['layers', '', ['圖層', 'layers', 'layer', 'peel', '剝皮']],
  ['regions', '', ['部位', 'regions', 'tour', 'tours', '導覽', '觸診', '觸診導覽', 'palpation', 'palpate', 'landmarks', 'bony landmarks', '骨頭標記']],
  ['groups', 'func', ['肌群', 'groups', 'muscle groups']],
  ['groups', 'nerve', ['神經支配', 'innervation', 'nerve supply', 'nerves']],
  ['groups', 'root', ['神經根', 'nerve roots', 'roots', 'myotome', 'myotomes', 'dermatome', 'dermatomes', '肌節', '皮節']],
  ['groups', 'cond', ['常見問題', '病', '病名', '疾病', '傷害', '運動傷害', 'conditions', 'condition', 'common conditions', 'pathology', 'pathologies', 'disorders', 'sports injuries']],
  ['massage', 'how', ['按摩', '按摩槍', '筋膜槍', 'massage', 'massage gun', 'percussion', 'percussion massager', 'theragun']],
  ['massage', 'zones', ['按摩部位', '按哪裡', 'massage zones', 'zones']],
  ['massage', 'sore', ['酸痛', '痠痛', '哪裡酸', '哪裡痠', '肌肉酸痛', '肌肉痠痛', '運動後酸痛', '運動後痠痛', '運動完酸痛', '運動後肌肉酸痛', '延遲性肌肉酸痛', '運動之後', '運動以後', 'muscle soreness', 'post-workout soreness', 'soreness after exercise', 'post workout', 'post-workout', 'after workout', 'after a workout', 'after exercise', 'after exercising', 'post exercise', 'after training', '酸', '痠', '緊', '緊繃', '僵硬', 'sore', 'soreness', 'sore muscles', 'aches', 'doms', 'tight', 'tightness', 'stiffness']],
  ['massage', 'plan', ['按摩計畫', '五天計畫', '按摩菜單', 'massage plan', '5-day plan', 'weekly plan']],
  ['motions', 'joint', ['關節動作', 'joint movements', 'movements', 'motion', 'range of motion', 'rom', '活動度']],
  ['motions', 'exercise', ['訓練', '訓練動作', '運動', 'exercises', 'exercise', 'workout', 'training']],
  ['quiz', '', ['測驗', 'quiz', 'test', 'flashcards', 'flashcard', '考試', '練習', '閃卡', '字卡']],
  ['tools', '', ['工具', 'tools', 'x-ray', 'xray', 'x 光', 'x光', '透視', 'section', 'section plane', '切面', 'exploded view', 'explode', '分解圖', 'share', '分享', 'screenshot', 'snapshot', '截圖', 'notes', '筆記', 'help', '使用說明', 'settings', '設定', 'saved views', '存畫面', 'print', '列印']],
];
// Other ways to read a search that found nothing, most careful first: without
// the plural, without filler words ("muscle", "pain", 「訓練」), then both.
const FILLER = new Set(['the', 'my', 'a', 'an', 'of', 'in', 'for', 'and', 'muscle', 'muscles', 'bone', 'bones', 'pain', 'painful', 'ache', 'injury', 'injuries', 'tear', 'torn', 'tight', 'sore', 'strain', 'sprain', 'cramp', 'cramps', 'cramping', 'hurt', 'hurts', 'hurting', 'is', 'are', 'am', 'feels',
  'exercise', 'exercises', 'workout', 'workouts', 'training', 'anatomy', 'area', 'region',
  // a how-to question: "how to do a squat", "squat form", "plank tutorial"
  'how', 'to', 'do', 'does', 'i', 'fix', 'improve', 'form', 'technique', 'tutorial', 'proper', 'properly', 'correct', 'correctly', 'guide', 'demo', 'perform',
  // which muscles: "what muscles does squat work", "muscles used in push up", "muscle that bends the elbow"
  'what', 'which', 'that', 'work', 'works', 'worked', 'working', 'use', 'used', 'uses', 'help', 'helps']);
// Everyday Chinese for a joint movement (「彎手肘的肌肉」 → 肘屈曲), tried before the body part.
// 「手舉不高」「手抬不起來」「舉手會痛」, "can't raise my arm", "pain lifting arm": lifting the arm is the
// shoulder, not the elbow that "arm" means elsewhere in these tables (tried just before the body part).
const ARM_UP = /(手臂?|胳臂)(舉|抬)(不(高|起來|上去)|起來會?痛)|(舉|抬)不起手|舉手會?痛|\b(lift|lifting|raise|raising)\b.*\barms?\b|\barms?\b.*\b(up|overhead)\b/;
const ZH_MOVES = [ // tried late in looserWords
  [/彎曲?手肘|手肘彎|屈肘/, '肘屈曲'], [/伸直手肘|手肘伸直|伸肘/, '肘伸展'],
  [/彎曲?手腕|屈腕/, '腕屈曲'], [/手腕往上翹|伸腕/, '腕伸展'],
  [/彎曲?膝蓋|膝蓋彎|屈膝/, '膝屈曲'], [/伸直膝蓋|膝蓋伸直|伸膝|踢腿/, '膝伸展'],
  [/抬大?腿|屈髖/, '髖屈曲'], [/勾腳尖?/, '踝背屈'], [/[踮墊]腳尖?/, '踝蹠屈'],
  [/彎腰/, '軀幹前彎'], [/低頭/, '頸前屈'], [/轉頭/, '頸向左旋轉'], [/轉身|轉腰/, '軀幹向左旋轉'],
];
function looserWords(q) {
  const single = (w) => (w.length <= 3 ? w : /(ch|sh|x|ss)es$/.test(w) ? w.slice(0, -2) : /[^s]s$/.test(w) ? w.slice(0, -1) : w);
  const words = q.split(/\s+/);
  const noPlural = words.map(single).join(' ');
  const noFill = words.filter((w) => !FILLER.has(w)).join(' ');
  const zh = q.replace(/的/g, '').replace(/(肌肉|疼痛|酸痛|痠痛|痛|訓練|運動|拉傷|扭傷|受傷|緊繃|很緊|抽筋)$/, '').replace(/([^股脛腓肱橈尺髖髕跟距骰舟鎖])骨$/, '$1');
  // 「深蹲怎麼做」「硬舉的正確姿勢」「棒式教學」「深蹲練哪裡」「硬舉用到哪些肌肉」: without the how-to words
  const zhHow = q.replace(/(要|該)?(怎麼|如何|怎樣)(做|練|伸展|拉筋|拉|辦|改善|矯正)?|改善|矯正|教學|示範|正確|姿勢(?!不良)|做法|方法|要領|動作$|[練用]到?(哪裡|哪些|什麼)(肌肉|肌群)?/g, '').replace(/的/g, '');
  // "elbow flexors", "knee extensors", "muscle that bends the elbow": the joint movement
  const doers = noFill.replace(/\b(flex|extens|abduct|adduct|rotat|pronat|supinat)ors?\b/g, '$1ion').replace(/\bbends? (\w+)/, '$1 flexion').replace(/\bstraightens? (\w+)/, '$1 extension');
  const zhMove = (ZH_MOVES.find(([re]) => re.test(q)) || [])[1];
  // 「腰好痛」「我的手腕痛」「肩膀痛痛的」: without 「我的」, 「好／很」 and the pain at the end
  const zhSaid = q.replace(/^我的?|[的了]/g, '').replace(/(痛痛|疼痛|酸痛|痠痛|痛|疼)+$/, '').replace(/(好|很|超|有點|一直|非常|真的)$/, '');
  // a condition named in the words first ("what helps muscle cramp"); a movement verb after the how-to words
  // (「側躺抬腿怎麼做」 is the exercise) and never with a pain (「彎腰會痛」 is the back)
  return [...new Set([condWord(q), noPlural, noFill, noFill.split(/\s+/).map(single).join(' '), doers, q.replace(/的/g, '').replace(/肌肉$/, '肌'), zhHow, zh, zhSaid, PAIN_WORD.test(q) ? '' : zhMove, ARM_UP.test(q) ? (/[^\x00-\x7f]/.test(q) ? '肩膀' : 'shoulder') : '', bodyWord(q)])].filter((v) => v && v !== q);
}
// A common condition named inside a sentence (「半夜腳抽筋」, 「落枕怎麼辦」,
// "what helps sciatica"): its longest name or other name found in the words,
// before the body part. Chinese of two characters or more, English as whole words of three letters or more.
// The word lists of condWord and bodyWord come from fixed tables: built on first use, not on every keystroke.
let condNames = null, bodyLists = null;
function condWord(q) {
  if (!condNames) {
    const names = CONDITIONS.flatMap((c) => [...c.name, ...c.alias]).map((n) => searchNorm(n).replace(/\s*[（(].*[）)]$/, ''));
    const zh = names.filter((n) => !/[\x00-\x7f]/.test(n) && n.length >= 2);
    const en = names.filter((n) => /^[a-z' -]+$/.test(n) && n.length >= 3);
    condNames = [...zh, ...en].sort((a, b) => b.length - a.length);
  }
  return condNames.find((n) => (/[\x00-\x7f]/.test(n) ? ` ${q} `.includes(` ${n} `) : q.includes(n))) || '';
}
// Last try: the body part named somewhere in a sentence ("my wrist hurts when typing",
// 「打字的時候手腕痛」) — an everyday name of a body area, zone or sore place, never an activity;
// in Chinese the longest first, and a one-character one (「腰」) only at the end.
function bodyWord(q) {
  if (!bodyLists) {
    const sport = new Set(MASSAGE_PICKS.find((g) => g.id === 'after').items.map((x) => x.id));
    const sportWords = new Set(Object.entries(PICK_ALIASES).filter(([id]) => sport.has(id)).flatMap(([, l]) => l));
    const all = [...new Set([...Object.values(REGION_ALIASES), ...Object.values(ZONE_ALIASES), ...Object.entries(PICK_ALIASES).filter(([id]) => !sport.has(id)).map(([, l]) => l)].flat())].filter((a) => !sportWords.has(a));
    const sports = [...sportWords].filter((x) => x.length > 1).sort((x, y) => y.length - x.length);
    const zh = all.filter((a) => !/[\x00-\x7f]/.test(a)).sort((a, b) => b.length - a.length);
    // an activity or posture word that holds a body part: 「練腿」, "leg day", "phone neck", 「圓肩」
    const holdsBody = (x) => (/[\x00-\x7f]/.test(x) ? x.split(' ').some((w) => all.includes(w)) : zh.some((a) => (a.length > 1 ? x.includes(a) : x.endsWith(a))));
    bodyLists = { all, sports, painSports: sports.filter((x) => !POSTURE_WORDS.includes(x) && !holdsBody(x)), zh };
  }
  const { all, sports, painSports, zh } = bodyLists;
  // the activity's own words out first: 「練腿」 and "leg day" are not the leg, "when sitting" stays context;
  // a posture word too. With a pain word only those with no body part in them: 「跑步痛」 asks where,
  // 「練腿痛」 is the leg, 「圓肩痛」 the shoulder, "phone neck pain" the neck.
  for (const a of PAIN_WORD.test(q) ? painSports : sports) q = q.split(a).join(' ');
  q = q.replace(/\s+/g, ' ').trim();
  if (/[\x00-\x7f]/.test(q)) {
    const ws = q.split(/\s+/);
    for (let i = 0; i + 1 < ws.length; i++) if (all.includes(ws[i] + ' ' + ws[i + 1])) return ws[i] + ' ' + ws[i + 1];
    return ws.find((w) => all.includes(w)) || '';
  }
  // 「腰痛伸展」「脖子酸拉筋」: the stretch word after the pain first
  const t = q.replace(/(伸展|拉筋|拉一拉)$/, '').replace(/(痛痛|疼痛|酸痛|痠痛|痛|疼|酸|痠)+$/, '').replace(/(好|很|超|有點|一直|非常|真的)$/, '');
  return zh.find((a) => (a.length > 1 ? t.includes(a) : t.endsWith(a))) || '';
}
// What people look for that this model does not have: said plainly instead of
// only "nothing found".
const NOT_IN_MODEL = [
  [/arter|\bveins?\b|動脈|靜脈/, '這個模型只有軀幹的大血管，沒有四肢的血管。'],
  [/patellar (lig|tend)|髕韌帶|髕腱/, '這個模型沒有髕韌帶（髕腱）。'],
  [/^(抽筋|腳抽筋|cramps?|cramping|muscle cramps?)$/, '請加上哪裡抽筋，例如「小腿抽筋」。'],
  [/burs|滑囊|lymph|淋巴|tongue|舌頭|vagus|迷走|phrenic|膈神經|thoracolumbar|胸腰筋膜|coccyx|tailbone|尾椎|尾骨/, '這個模型沒有這個構造。'],
  // 「跑步痛」, "swimming pain": a pain with no place gets no "after this sport" advice, so ask for the place
  [/痛|疼|\b(pain|painful|hurts?|hurting|aches?|aching)\b/, '請說是哪裡痛，例如「跑步膝蓋痛」。'],
];
// Lower case, a plain apostrophe (phones type a curly one), one kind of dash, and "disc" spelt the way the data spells it.
const searchNorm = (s) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[‐-―−/]/g, '-').replace(/\s*-\s*/g, '-').replace(/\bdiscs?\b/g, 'disk');
function buildSearchIndex() {
  searchIndex = [...app.byKey.entries()].map(([key, parts]) => ({
    key, zh: searchNorm(parts[0].info.zh), en: searchNorm(key), alias: SEARCH_ALIASES[key] || [],
    sys: parts[0].sys, color: '#' + parts[0].color.getHexString(),
    tag: sysWord(parts[0]) + (parts[0].layer ? ' · ' + L(LAYER[parts[0].layer]) : ''),
  }));
}
// Things looked at recently (newest first), shown when the search box is
// empty: structure keys, 'ex:<id>' for exercises, 'st:<id>' for stretches and
// 'mz:<id>' for massage zones.
const RECENT_MAX = 8;
function rememberRecent(key) {
  const list = store.get('recent', []).filter((k) => k !== key);
  list.unshift(key);
  store.set('recent', list.slice(0, RECENT_MAX));
}
const resRow = (e) => `<button class="res" data-key="${esc(e.key)}"><i class="dot" style="background:${e.color}"></i><span><b>${esc(keyName(e.key))}</b><small>${esc(keyAlt(e.key))}</small></span><span class="tag">${esc(e.tag)}</span></button>`;
function recentRow(entry) {
  const m = /^(ex|st|mz):(.+)$/.exec(entry);
  if (!m) { const e = searchIndex.find((x) => x.key === entry); return e ? resRow(e) : ''; }
  if (m[1] === 'mz') { const z = MASSAGE_ZONES.find((x) => x.id === m[2]); return z ? zoneRow(z) : ''; }
  const def = m[1] === 'ex' ? EXERCISES.find((x) => x.id === m[2]) : STRETCHES.find((x) => x.id === m[2]);
  if (!def) return '';
  const other = getLang() === 'en' ? 0 : 1;
  return `<button class="res" data-${m[1]}="${esc(m[2])}"><i class="dot" style="background:${m[1] === 'ex' ? 'var(--warn)' : '#36c5c0'}"></i><span><b>${esc(L(def.name))}</b><small>${esc(def.name[other])}</small></span><span class="tag">${m[1] === 'ex' ? t('訓練動作@row') : t('伸展@row')}</span></button>`;
}

const mgRow = (e) => `<button class="res" data-mg="${e.c}:${e.i}"><i class="dot dot-group"></i><span><b>${esc(L(e.it.name))}</b><small>${esc(e.it.name[getLang() === 'en' ? 0 : 1])}</small></span><span class="tag">${t('群組')}</span></button>`;
const rgRow = (e) => `<button class="res" data-rg="${e.r.id}"><i class="dot dot-group dot-region"></i><span><b>${esc(L(e.r.name))}</b><small>${esc(e.r.name[getLang() === 'en' ? 0 : 1])}</small></span><span class="tag">${t('部位@row')}</span></button>`;
const moRow = (e) => `<button class="res" data-mo="${e.c}:${e.i}"><i class="dot" style="background:var(--accent)"></i><span><b>${esc(L(e.m.name))}</b><small>${esc(e.m.name[getLang() === 'en' ? 0 : 1])}</small></span><span class="tag">${t('關節動作@row')}</span></button>`;
// A common condition: a row lights up the structures usually involved.
// 「手麻」, "pins and needles", "numb fingers": numbness usually means a nerve. One line that says so and
// to see a doctor first, then the common conditions in the app where numbness is a usual complaint for
// that place (hand or leg; both when no place is said) — never one guess.
const NUMB_WORD = /麻|刺刺|\bnumb(ness)?\b|tingl(e|es|ing)|pins and needles/;
const NUMB_PLACES = [
  [/手|指|掌|腕|臂|肘|\b(hands?|fingers?|thumbs?|palms?|wrists?|forearms?|arms?|elbows?)\b/, ['carpal-tunnel', 'cubital-tunnel', 'thoracic-outlet']],
  [/腳|腿|足|臀|屁股|\b(legs?|feet|foot|toes?|thighs?|calf|calves|buttocks?|butt)\b/, ['sciatica', 'piriformis', 'disc']],
];
function numbRows(q) {
  if (!NUMB_WORD.test(q)) return [];
  const hit = NUMB_PLACES.filter(([re]) => re.test(q));
  const ids = (hit.length ? hit : NUMB_PLACES).flatMap(([, list]) => list);
  return [[-1, { row: `<div class="res-note" role="note">${esc(t('麻常和神經被壓到有關。一直麻、越來越麻或沒力，請先給醫師看。下面是 app 裡常見會麻的問題，只說位置，不是診斷。'))}</div>`, en: '' }],
    ...ids.map((id) => CONDITIONS.find((c) => c.id === id)).filter(Boolean).map((c) => [-0.9, { row: condRow(c), en: '' }])];
}
const condRow = (c) => `<button class="res" data-cond="${c.id}"><i class="dot dot-group" style="box-shadow:inset 0 0 0 3px #ff9f0a"></i><span><b>${esc(L(c.name))}</b><small>${esc(c.name[getLang() === 'en' ? 0 : 1])}</small></span><span class="tag">${t('常見問題')}</span></button>`;
// A massage zone, and a line of the "where is it sore / what have you just done" list.
const zoneRow = (z) => `<button class="res" data-mz="${z.id}"><i class="dot" style="background:#bf5af2"></i><span><b>${esc(L(z.name))}</b><small>${esc(z.name[getLang() === 'en' ? 0 : 1])}</small></span><span class="tag">${t('按摩槍')}</span></button>`;
const pickRow = (x, sport) => `<button class="res" data-mpick="${x.id}"><i class="dot dot-group" style="box-shadow:inset 0 0 0 3px #bf5af2"></i><span><b>${esc(L(x.name))}</b><small>${t(sport ? (x.id === 'desk' ? '坐久了建議按的部位' : '運動後建議按的部位') : '這裡酸時建議按的部位')}</small></span><span class="tag">${t('按摩槍')}</span></button>`;
// Rows from the massage tables. With a massage or soreness word (`ask`) they go
// first; without one, a body part or a sport lists them after everything else.
function massageRows(q, ask) {
  const out = [];
  // One Chinese character finds only a name or nickname that is it or starts with it:
  // 「腳」 is inside 「騎腳踏車」, 「胸」 starts 「胸最長肌」 (a back muscle), 「背」 is inside 「手背」.
  const one = /^[^\x00-\x7f]$/.test(q);
  const keyFits = (k) => {
    const e = searchIndex.find((x) => x.key === k); if (!e || SHARED_WORD.test(q)) return false;
    const s = nameScore(q, e.zh, e.en, e.alias);
    return one ? s === 0 : s === 0 || s === 1 || (s === 2 && q.length >= 3);
  };
  MASSAGE_ZONES.forEach((z, i) => {
    let s = nameScore(q, searchNorm(z.name[0]), searchNorm(z.name[1]), ZONE_ALIASES[z.id]);
    if (s < 0 && ask && z.keys.some(keyFits)) s = 2.5;
    if (s < 0 || (!ask && s > 1) || (one && s > 1 && s !== 2.5)) return;
    out.push([(ask ? -2 + (ask.sore ? 0.5 : 0) : 4.1) + s * 0.1 + i * 0.001, { row: zoneRow(z), en: '' }]);
  });
  for (const g of MASSAGE_PICKS) g.items.forEach((x, i) => {
    const sport = g.id === 'after';
    const s = nameScore(q, searchNorm(x.name[0]), searchNorm(x.name[1]), PICK_ALIASES[x.id]);
    // Without a massage word a body part lists its zones (above), not this list too; a sport has nothing else to show.
    if (s < 0 || s > 2 || (one && s > 1) || (!ask && (!sport || s > 1))) return;
    out.push([(ask ? -2 + (ask.sore ? 0 : 0.5) : 4.3) + s * 0.1 + i * 0.001, { row: pickRow(x, sport), en: '' }]);
  });
  return out;
}
const rootRow = (e) => `<button class="res" data-root="${e.id}"><i class="dot" style="background:#ffd60a"></i><span><b>${e.id}</b><small>${t('這個神經根支配的肌肉')}</small></span><span class="tag">${t('神經根')}</span></button>`;
const PANEL_NAME = { layers: '圖層', regions: '部位', groups: '肌群', motions: '動作@tab', massage: '按摩槍', quiz: '測驗', tools: '工具' };
const VIEW_NAME = { func: '功能肌群', nerve: '依神經', root: '依神經根', cond: '常見問題@list', joint: '關節動作', exercise: '訓練動作', how: '怎麼用', zones: '按哪裡', sore: '哪裡酸', plan: '五天計畫' };
const panelRow = (e) => `<button class="res" data-panel="${e.tab}" data-view="${e.view}"><i class="dot dot-group dot-region" style="box-shadow:inset 0 0 0 3px var(--dim)"></i><span><b>${t(PANEL_NAME[e.tab])}${e.view ? ' · ' + t(VIEW_NAME[e.view]) : ''}</b><small>${t('打開這個面板')}</small></span><span class="tag">${t('面板')}</span></button>`;
const lmRow = (e) => `<button class="res" data-lm="${esc(e.bone)}" data-i="${e.i}"><i class="dot" style="background:#ffd60a"></i><span><b>${esc(L([e.x.zh, e.x.en]))}</b><small>${esc(keyName(e.bone))}</small></span><span class="tag">${t('骨頭標記')}</span></button>`;
function setupSearch() {
  const input = $('#q'), results = $('#results'), clear = $('#q-clear');
  onLandmarks = () => { if (document.activeElement === input && input.value.trim()) run(); };
  const run = () => {
    const raw = input.value.trim();
    clear.hidden = !raw;
    if (!raw) {
      const recent = store.get('recent', []).map(recentRow).filter(Boolean);
      if (document.activeElement !== input) { results.hidden = true; return; }
      results.hidden = false;
      // One example of each kind of thing the search knows: a muscle, a group,
      // an exercise, a stretch, a part of the body, a root, a landmark, a common condition,
      // a sore place (massage gun), a panel.
      const tries = getLang() === 'en' ? ['biceps', 'quads', 'squat', 'stretch', 'wrist', 'C5', 'ASIS', 'tennis elbow', 'sore neck', 'quiz'] : ['二頭', '股四頭', '深蹲', '拉筋', '手腕', 'C5', '髂前上棘', '網球肘', '脖子酸', '測驗'];
      results.innerHTML = (recent.length ? `<div class="res-head">${t('最近看過')}</div>` + recent.join('') +
        `<button class="res-clear" data-act="recent-clear">${t('清除紀錄')}</button>` : '') +
        `<div class="res-head">${t('試試看')}</div><div class="res-try">${tries.map((w) => `<button class="res-chip" data-try="${esc(w)}">${esc(w)}</button>`).join('')}</div>`;
      return;
    }
    const q0 = searchNorm(raw).replace(/^[左右]|^(left|right)\s+/, '') || searchNorm(raw);
    const find = (q) => {
    const scored = [], oneZh = /^[^\x00-\x7f]$/.test(q);
    for (const e of searchIndex) {
      // an everyday word inside an unrelated Chinese name (「腳」 in 大腦腳, 「腹肌」 in 二腹肌): not found by that word
      if (FALSE_FRIENDS.some((f) => f.keys.includes(e.key) && q.includes(f.word) && !f.unless.test(q))) continue;
      let s = -1;
      if (e.zh === q || e.en === q || e.alias.includes(q) || EXACT_ALIASES[e.key]?.includes(q)) s = 0;
      else if (q.length >= 3 && e.alias.some((a) => a.startsWith(q))) s = 1;
      else if (e.zh.startsWith(q) || e.en.startsWith(q)) s = 1;
      // one Chinese character only at the start of a name: 「頭」 is not the long head (長頭) of biceps, 「膝」 not
      // the geniculate body (膝狀體), 「背」 not the dorsal interossei of the foot (足背側骨間肌)
      else if (e.zh.includes(q) && !oneZh) s = 2;
      // inside a longer word ("mastoid" in sternocleidomastoid) after the names where it starts a word:
      // "cobra" is only by chance inside coracobrachialis, after the cobra stretch
      else if (hasWord(e.en, q)) s = startsWord(e.en, q) ? 3 : 5;
      else if (q.split(/\s+/).every((w) => hasWord(e.en, w))) s = 4;
      if (s >= 0) scored.push([s + (e.sys === 'muscle' || e.sys === 'bone' ? 0 : 0.5), e]);
    }
    // Palpable bony landmarks ("ASIS", "髂前上棘", "Lister"): a row opens the
    // bone's card and marks the spot on the model.
    for (const [bone, list] of Object.entries(landmarks || {})) list.forEach((x, i) => {
      if (FALSE_FRIENDS.some((f) => f.keys.includes(bone) && q.includes(f.word) && !f.unless.test(q))) return; // 「頭」 not 頭狀骨背側
      const zh = searchNorm(x.zh), en = searchNorm(x.en);
      let s = -1;
      if (zh === q || en === q) s = 0;
      else if (zh.startsWith(q) || en.startsWith(q)) s = 1;
      else if ((zh.includes(q) && !oneZh) || (q.length >= 3 && hasWord(en, q))) s = 2;
      else if (q.length >= 3 && q.split(/\s+/).every((w) => hasWord(en, w))) s = 4;
      if (s >= 0) scored.push([s + 0.25, { lm: true, bone, i, x, en }]);
    });
    // Muscle groups of the Groups tab ("rotator cuff", "quads", 「股四頭」): a
    // row lights up the whole group.
    MUSCLE_GROUPS.forEach((cat, c) => cat.items.forEach((it, i) => {
      const zh = searchNorm(it.name[0]), en = searchNorm(it.name[1]), alias = GROUP_ALIASES[it.name[1]] || [];
      let s = -1;
      if (zh === q || en === q || alias.includes(q)) s = 0;
      else if (zh.startsWith(q) || (q.length >= 3 && (en.startsWith(q) || alias.some((a) => a.startsWith(q))))) s = 1;
      else if (zh.includes(q) || (q.length >= 3 && hasWord(en, q))) s = 2;
      if (s >= 0) scored.push([s + 0.1, { mg: true, c, i, it, en }]);
    }));
    // Quick jumps of the Regions tab (「手腕」, "lower back"): a row turns the
    // camera to that part of the body.
    for (const r of REGIONS) {
      if (!r.regions) continue;
      const zh = searchNorm(r.name[0]), en = searchNorm(r.name[1]), alias = REGION_ALIASES[r.id] || [];
      let s = -1;
      if (zh === q || en === q || alias.includes(q) || EXACT_ALIASES[r.id]?.includes(q)) s = 0;
      else if (zh.startsWith(q) || (q.length >= 3 && (en.startsWith(q) || alias.some((a) => a.startsWith(q))))) s = 1;
      else if (zh.includes(q) || (q.length >= 3 && hasWord(en, q))) s = 2;
      // a body area typed by its own name (「膝蓋」, "chest") comes before a part with that nickname (the kneecap);
      // by a nickname of the area ("glutes") it stays after a muscle group of that name
      if (s >= 0) scored.push([s === 0 && (zh === q || en === q) ? -0.05 : s + 0.2, { rg: true, r, en }]);
    }
    // Exercises, stretches (「拉筋」 is the everyday word), joint movements and
    // spinal roots ("C5", "L4 root").
    // A whole name ("squat") goes near the top; a part of one ("biceps" in
    // "biceps curl") goes after the structures, which are what the app is about.
    const after = (s, k) => (s === 0 ? k : s + 2.6 + k);
    for (const x of EXERCISES) {
      // "single-arm" says how many arms, not what it trains: "arm" or "arms" alone does not find the single-arm row
      if (/^arms?$/.test(q) && /single-arm/i.test(x.name[1])) continue;
      const s = nameScore(q, searchNorm(x.name[0]), searchNorm(x.name[1]), EXERCISE_ALIASES[x.name[1]]);
      if (s >= 0) scored.push([after(s, 0.3), { row: recentRow('ex:' + x.id), en: x.name[1] }]);
    }
    const qStretch = q.replace(/拉筋/, '伸展');
    for (const x of STRETCHES) {
      // a stretch of a false friend only (胸鎖乳突肌伸展 for 「胸」) is skipped like the muscle itself
      if (FALSE_FRIENDS.some((f) => q.includes(f.word) && !f.unless.test(q) && x.targets.every((spec) => f.keys.some((k) => new RegExp(spec).test(k))))) continue;
      // words in brackets that say how to hold the body ("chin to chest", 「膝蓋微彎」) are not what it stretches:
      // "chest" or 「膝蓋」 alone do not find them; the phrase itself typed ("knees to chest") still does
      const zhN = searchNorm(x.name[0]), enN = searchNorm(x.name[1]);
      let s = nameScore(qStretch, zhN.replace(POSE_HINT, ''), enN.replace(POSE_HINT, ''));
      if (s < 0 && (/\s/.test(qStretch) || (/[^\x00-\x7f]/.test(qStretch) && qStretch.length >= 4))) s = nameScore(qStretch, zhN, enN);
      if (s >= 0) scored.push([after(s, 0.35), { row: recentRow('st:' + x.id), en: x.name[1] }]);
    }
    MOTIONS.forEach((cat, c) => cat.items.forEach((m, i) => {
      if (EXERCISES.some((x) => x.name[1] === m.name[1])) return; // "Squat" is listed as an exercise
      const s = nameScore(q, searchNorm(m.name[0]), searchNorm(m.name[1]));
      if (s >= 0) scored.push([after(s, 0.3), { row: moRow({ c, i, m }), en: m.name[1] }]);
    }));
    // Common conditions by name (「網球肘」, "frozen shoulder"): the whole name goes
    // first, a part of it ("elbow") after the structures.
    for (const c of CONDITIONS) {
      const s = nameScore(q, searchNorm(c.name[0]), searchNorm(c.name[1]), c.alias.map(searchNorm));
      // Not the loosest match (every word somewhere): "knee pain" should fall through to the knee, not to one condition.
      if (s >= 0 && s <= 2) scored.push([after(s, 0.05), { row: condRow(c), en: c.name[1] }]);
    }
    const rootQ = /^([ctls]\d{1,2})(\s*(nerve\s+)?(root|myotome|dermatome|神經根|肌節|皮節))?$/.exec(q);
    if (rootQ && ROOTS.includes(rootQ[1].toUpperCase())) scored.push([-0.1, { row: rootRow({ id: rootQ[1].toUpperCase() }), en: '' }]);
    // The app's own panels ("quiz", 「觸診」, "x-ray"), after everything else that fits as well.
    const minLen = /[^\x00-\x7f]/.test(q) ? 2 : 3;
    for (const [tabName, view, words] of PANEL_WORDS) {
      const s = words.includes(q) ? 0 : q.length >= minLen && words.some((w) => w.startsWith(q)) ? 1 : -1;
      if (s >= 0) scored.push([s + 0.4, { row: panelRow({ tab: tabName, view }), en: '' }]);
    }
    scored.sort((a, b) => a[0] - b[0] || a[1].en.length - b[1].en.length);
    return scored;
    };
    // Nothing for the words as typed: try them the way people shorten them in
    // their head ("biceps muscle" → biceps, "squats" → squat, 「膝蓋痛」 → 膝蓋).
    // A body part or a sport also lists its massage zones, after everything else.
    const loose0 = (w) => {
      let got = find(w), used = w;
      const named = got.length > 0;
      if (!got.length) for (const v of looserWords(w)) { got = find(v); if (got.length) { used = v; break; } }
      // only a common condition by its name (「小腿抽筋」, or inside a sentence: 「搬東西閃到腰」):
      // the body part's own rows after it; with a pain word (「腳底痛」, 「鼠蹊痛」) no massage zone under them
      if (got.length && (named || used === condWord(w)) && got.every(([, e]) => /data-cond=/.test(e.row || ''))) {
        for (const v of looserWords(w)) {
          const more = find(v).filter(([, e]) => !/data-cond=/.test(e.row || ''));
          if (more.length) { got = [...got, ...more]; used = v; break; }
        }
        if (PAIN_WORD.test(w)) return got;
      }
      if (RISK_WORD.test(w)) return got; // 「手術後肩膀痛」: the shoulder, but no massage row under it
      let zones = massageRows(w, null);
      if (!zones.length && used !== w) zones = massageRows(used, null);
      // nothing else found at all: the zones of the looser words; with a pain word,
      // not the "after this sport" rows: that would be advice for a pain
      if (!got.length && !zones.length) for (const v of looserWords(w)) {
        zones = massageRows(v, null).filter(([, e]) => !(PAIN_WORD.test(w) && e.row.includes('data-mpick')));
        if (zones.length) break;
      }
      if (!zones.length && noAfter(w) && noAfter(w) !== w) zones = massageRows(noAfter(w), null); // 「跑完步」, "after running"
      return [...got, ...zones.sort((x, y) => x[0] - y[0])];
    };
    // A stretch asked for by place, muscle or activity (「伸展梨狀肌」, 「脖子伸展」, 「大腿後側拉筋」,
    // 「跑步伸展」, "stretch my calves", "chest stretch"): the stretch named after it, then the
    // stretches of the massage zones there, first; the other rows after them.
    const stretchRows = (w) => {
      // no stretch advice put first for a pain (「腰痛伸展」, "back pain stretch"), as for massage and exercises
      if (!STRETCH_WORD.test(w) || PAIN_WORD.test(w)) return [];
      const rest = w.replace(new RegExp(STRETCH_WORD.source, 'g'), ' ').replace(/(要|該)?(怎麼|如何|怎樣)做?|教學|示範|正確|姿勢(?!不良)|做法|方法|動作|的|\b(after|before|post|pre)\b/g, ' ')
        .split(/\s+/).filter((x) => x && !FILLER.has(x)).join(' ');
      if (!rest) return [];
      const en = /[\x00-\x7f]/.test(rest), ids = [];
      // the whole phrase in its name, not only every word somewhere ("chest stretch" is not "chin to chest")
      for (const [sc, e] of find(en ? rest + ' stretch' : rest + '伸展')) { const m = /data-st="([^"]+)"/.exec(e.row || ''); if (m && sc < 5.5) ids.push(m[1]); }
      ids.push(...zoneMoves(rest, en, 'st', ids.length > 0));
      return [...new Set(ids)].filter((id) => STRETCHES.some((x) => x.id === id)).map((id, i) => [i * 0.01, { row: recentRow('st:' + id), en: '' }]);
    };
    // The stretches (key 'st') or exercises ('ex') listed with the massage zones a place names. A zone row gives its
    // own; a sore place or an activity (「跑步伸展」, "desk stretch") those of its zones; if nothing was found by name
    // and the zones find nothing, the sore places too ("elbow stretch", "heel stretch"), then without a plural ("legs stretch"),
    // then without 「後」 / 「完」 (「跑步後伸展」).
    const zoneMoves = (rest, en, key, named) => {
      const fromRows = (rows) => {
        const got = [];
        for (const [, e] of [...rows].sort((a, b) => a[0] - b[0])) {
          const m = /data-mz="([^"]+)"/.exec(e.row || ''), pick = /data-mpick="([^"]+)"/.exec(e.row || '');
          const zs = m ? [m[1]] : pick ? (MASSAGE_PICKS.flatMap((g) => g.items).find((x) => x.id === pick[1])?.zones || []) : [];
          for (const id of zs) got.push(...(MASSAGE_ZONES.find((x) => x.id === id)?.[key] || []));
        }
        return got;
      };
      const one = en ? rest.replace(/\b(\w{3,}[^s])s\b/g, '$1') : rest;
      let ids = fromRows(massageRows(rest, null));
      if (!ids.length && !named) ids = fromRows(massageRows(rest, { sore: true }));
      if (!ids.length && !named && one !== rest) ids = fromRows(massageRows(one, { sore: true }));
      // 「跑步後伸展」, 「跑完步伸展」, 「重訓後伸展」: without the "after" only when nothing was found ( 「腿後」 is the back of the leg)
      const na = noAfter(rest);
      if (!ids.length && na && na !== rest) return zoneMoves(na, en, key, named);
      return ids;
    };
    // Exercises asked for by place (「練臀」, 「強化膝蓋」, 「練核心」, "glute exercises", "chest workout"): the core ones
    // for core or abs, then the exercises of the massage zones there; the other rows after them. Not by a word in an
    // exercise's name ("knee raise" trains the hips, "single-arm row" the back). 「練習」 (the quiz) and 「訓練動作」 (the panel) are not.
    const exerciseRows = (w) => {
      // not 「練哪裡」 (which muscles), and no exercise advice for a pain (as for massage)
      if (!TRAIN_WORD.test(w.replace(/[練用]到?(哪裡|哪些|什麼)(肌肉|肌群)?/g, '')) || /訓練動作|練習/.test(w) || PAIN_WORD.test(w)) return [];
      const rest = w.replace(new RegExp(TRAIN_WORD.source, 'g'), ' ').replace(/(要|該)?(怎麼|如何|怎樣)做?|教學|示範|正確|姿勢(?!不良)|做法|方法|動作|運動|的|\b(after|before|post|pre)\b/g, ' ')
        .split(/\s+/).filter((x) => x && !FILLER.has(x)).join(' ');
      if (!rest) return [];
      const en = /[\x00-\x7f]/.test(rest), ids = [];
      if (CORE_WORD.test(rest)) ids.push(...CORE_EX);
      ids.push(...zoneMoves(rest, en, 'ex', ids.length > 0));
      return [...new Set(ids)].filter((id) => EXERCISES.some((x) => x.id === id)).map((id, i) => [i * 0.01, { row: recentRow('ex:' + id), en: '' }]);
    };
    const loose = (w) => {
      const base = loose0(w);
      // 「腿伸展怎麼做」, 「背伸展」, 「膝伸展」: 伸展 is also "extension", and an exercise or joint movement found first stays first
      const st = base.length && /data-(ex|mo)=/.test(base[0][1].row || '') && /伸展/.test(w) ? [] : stretchRows(w);
      // an exercise found first already answers 「…訓練」 / "… exercise"
      const ex = base.length && /data-ex=/.test(base[0][1].row || '') ? [] : exerciseRows(w);
      const first = [...st, ...ex].filter(([, e], i, all) => all.findIndex(([, x]) => x.row === e.row) === i);
      if (!first.length) return base;
      const have = new Set(first.map(([, e]) => e.row));
      // 「練腿」, "weight training" are also activities: their "after this" massage row stays first
      if (base.length && /data-mpick=/.test(base[0][1].row || '')) return [...base, ...first.filter(([, e]) => !base.some(([, b]) => b.row === e.row))];
      return [...first, ...base.filter(([, e]) => !have.has(e.row || ''))];
    };
    const rowOf = (e) => e.row || (e.lm ? lmRow(e) : e.mg ? mgRow(e) : e.rg ? rgRow(e) : resRow(e));
    const ask = massageAsk(q0);
    let scored;
    if (ask) {
      // 「按摩小腿」, "sore neck": a thing with exactly this name first ("stiff neck" is a
      // condition), then the massage rows, then what the other words find.
      const whole = find(q0), seen = new Set(), named = condWord(q0);
      // "what helps stiff neck": a condition named inside the question still comes first
      if (!whole.length && named) whole.push(...find(named).filter(([, e]) => /data-cond=/.test(e.row || '')).map(([, e]) => [0, e]));
      let top = [], rest = ask.rests[0];
      for (const r of ask.rests) { top = massageRows(r, ask); if (top.length) { rest = r; break; } }
      if (!top.length) top = massagePartRows(ask.rests[ask.rests.length - 1], ask);
      // 「懷孕腰酸」: a warning in a sore-place question leaves only the "Sore?" view (its note says to see a doctor first)
      const risky = !top.length && RISK_WORD.test(q0);
      let others = risky ? [] : loose(rest);
      if (!risky && !top.length && !others.length && ask.rests[1]) others = loose(ask.rests[1]);
      scored = [...whole.filter(([s]) => s < 1), ...top.sort((x, y) => x[0] - y[0]), ...whole.filter(([s]) => s >= 1), ...others]
        .filter(([, e]) => { const h = rowOf(e); if (seen.has(h)) return false; seen.add(h); return true; });
      if (!scored.length) scored = [[0, { row: panelRow({ tab: 'massage', view: ask.sore ? 'sore' : 'zones' }), en: '' }]];
    } else scored = loose(q0);
    const numb = numbRows(q0);
    if (numb.length) { const have = new Set(numb.map(([, e]) => e.row)); scored = [...numb, ...scored.filter(([, e]) => !have.has(rowOf(e)))]; }
    const q = q0;
    results.hidden = false;
    const absent = scored.length ? null : NOT_IN_MODEL.find(([re]) => re.test(q));
    results.innerHTML = scored.length
      ? scored.slice(0, 40).map(([, e]) => rowOf(e)).join('')
      : `<div class="res-empty">${absent ? `<b>${t(absent[1])}</b><br>` : ''}${t('找不到，換個字試試（例如「二頭」或 biceps）')}</div>`;
  };
  input.addEventListener('input', run);
  input.addEventListener('focus', () => { loadLandmarks(); run(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { results.querySelector('.res')?.click(); }
    if (e.key === 'Escape') { results.hidden = true; input.blur(); }
    if (e.key === 'ArrowDown' && !results.hidden) { const first = results.querySelector('.res, .res-chip'); if (first) { e.preventDefault(); first.focus(); } }
  });
  // Arrow keys walk through the rows; up from the first row goes back to the box.
  results.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Escape') return;
    e.preventDefault(); e.stopPropagation();
    if (e.key === 'Escape') { input.focus(); return; } // back to the box; Escape there closes the list
    const rows = [...results.querySelectorAll('.res, .res-chip, .res-clear')];
    const at = rows.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1);
    if (at < 0) input.focus(); else rows[Math.min(at, rows.length - 1)].focus();
  });
  clear.addEventListener('click', () => { input.value = ''; run(); input.focus(); });
  results.addEventListener('click', (e) => {
    if (e.target.closest('[data-act="recent-clear"]')) { store.set('recent', []); input.focus(); run(); return; }
    const tr = e.target.closest('[data-try]');
    if (tr) { input.value = tr.dataset.try; clear.hidden = false; input.focus(); run(); return; }
    const b = e.target.closest('.res'); if (!b) return;
    if (b.dataset.lm) {
      results.hidden = true; input.value = ''; clear.hidden = true; input.blur();
      actions['landmark-goto']({ dataset: { key: b.dataset.lm, i: b.dataset.i } });
      return;
    }
    if (b.dataset.mg) {
      results.hidden = true; input.value = ''; clear.hidden = true; input.blur();
      const [c, i] = b.dataset.mg.split(':');
      actions.mgroup({ dataset: { c, i } });
      return;
    }
    if (b.dataset.rg) {
      results.hidden = true; input.value = ''; clear.hidden = true; input.blur();
      goRegion(b.dataset.rg);
      toast(t('鏡頭已轉到：{name}', { name: L(REGIONS.find((r) => r.id === b.dataset.rg).name) }));
      return;
    }
    if (b.dataset.panel) {
      results.hidden = true; input.value = ''; clear.hidden = true; input.blur();
      const v = b.dataset.view;
      if (b.dataset.panel === 'groups' && v) groupView = v;
      if (b.dataset.panel === 'motions' && v) motionView = v;
      if (b.dataset.panel === 'massage' && v) { massView = v; openZone = null; }
      openTab(b.dataset.panel);
      return;
    }
    if (b.dataset.mo || b.dataset.root) {
      results.hidden = true; input.value = ''; clear.hidden = true; input.blur();
      if (b.dataset.mo) { const [c, i] = b.dataset.mo.split(':'); motionView = 'joint'; actions.motion({ dataset: { c, i } }); openTab('motions'); }
      else { groupView = 'root'; actions.root({ dataset: { id: b.dataset.root } }); openTab('groups'); }
      return;
    }
    if (b.dataset.cond) {
      results.hidden = true; input.value = ''; clear.hidden = true; input.blur();
      showCondition(b.dataset.cond);
      return;
    }
    if (b.dataset.mz || b.dataset.mpick) {
      results.hidden = true; input.value = ''; clear.hidden = true; input.blur();
      if (b.dataset.mz) actions['mz-go']({ dataset: { id: b.dataset.mz } });
      else { massView = 'sore'; massPick = null; openTab('massage'); actions.mpick({ dataset: { id: b.dataset.mpick } }); }
      return;
    }
    if (b.dataset.ex || b.dataset.st) {
      results.hidden = true; input.value = ''; clear.hidden = true; input.blur();
      if (b.dataset.ex) actions.exercise({ dataset: { id: b.dataset.ex } }); else actions['sheet-open-stretch']({ dataset: { id: b.dataset.st } });
      return;
    }
    results.hidden = true; input.value = ''; clear.hidden = true; input.blur();
    spotlightKey(b.dataset.key);
    toast(t('其他構造已變淡。按左邊的「全部顯示」可以恢復'));
  });
  // A row was opened: the list is gone, and the keyboard focus with it. It goes to what the
  // row opened: the panel, else the selection bar (Enter there opens the description), else the 3D picture.
  results.addEventListener('click', () => {
    const at = document.activeElement;
    if (!results.hidden || (at !== document.body && !results.contains(at))) return;
    (!sheet.hidden ? sheetBody : !selbar.hidden ? selbar.querySelector('.sel-name') : glCanvas).focus({ preventScroll: true });
  });
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#top')) results.hidden = true; });
}

// ---------------------------------------------------------------- selection bar

function updateSelbar() {
  syncModeExit();
  const parts = core.selectedParts();
  // The bar is drawn again on every change: the button that had the keyboard focus gets it
  // back; when the bar goes away (Hide, Escape) the focus goes to the 3D picture.
  const had = selbar.contains(document.activeElement) ? document.activeElement.dataset.act : '';
  if (!parts.length || mode === 'quiz') { selbar.hidden = true; if (had) glCanvas.focus({ preventScroll: true }); return; }
  const s = selectionTitle(parts);
  const btn = (act, ic, label, pressed) => `<button data-act="${act}" title="${label}"${pressed !== undefined ? ` aria-pressed="${pressed}"` : ''}>${icon(ic)}<span>${label}</span></button>`;
  selbar.hidden = false;
  selbar.innerHTML = `<button class="sel-name" data-act="info"><b>${esc(s.name)}</b><small>${esc(s.alt)}</small><span class="more">${t('說明')}${icon('chev')}</span></button>
    <div class="sel-tools">
      ${parts.every(isSoft) ? btn('train', 'motion', t('動作訓練')) : ''}${btn('hide', 'eye-off', t('隱藏'))}${btn('ghost', 'ghost', t('變透明'))}${btn('isolate', 'target', t('只看這個'))}
      ${btn('fade-others', 'contrast', t('其他變淡'))}${btn('focus', 'pin', t('靠近看'))}${btn('multi', 'multi', t('多選'), app.state.multi)}
    </div>`;
  if (had) (selbar.querySelector(`[data-act="${had}"]`) || selbar.querySelector('button')).focus({ preventScroll: true });
  fitSubtitle();
}
// The second-language name beside the title is a bonus: when only a sliver of it
// would fit (a lone "右"), leave it out rather than show a misleading fragment.
function fitSubtitle() {
  const small = selbar.querySelector('.sel-name small');
  if (!small) return;
  small.style.display = '';
  if (small.clientWidth < 34) small.style.display = 'none';
}

selbar.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act;
  if (a === 'info') { infoView = 'about'; return openTab('info'); }
  if (a === 'train') { infoView = 'train'; return openTab('info'); }
  if (a === 'multi') { app.state.multi = !app.state.multi; updateSelbar(); toast(app.state.multi ? t('多選開啟：一個一個點，可以選很多個') : t('多選關閉')); return; }
  if (a === 'focus') { const p = core.selectedParts(); return core.focusParts(p, outwardDir(p), { pad: 1.8 }); }
  if (mode !== 'normal') setMode('normal');
  if (a === 'hide') { core.hideSelected(); toast(t('已隱藏。按左邊的復原箭頭可以叫回來')); }
  else if (a === 'ghost') core.ghostSelected();
  else if (a === 'isolate') core.isolateSelected(HIDDEN);
  else if (a === 'fade-others') core.isolateSelected(GHOST);
  render();
});

// ---------------------------------------------------------------- panel: layers

function layersHtml() {
  const g = app.state.groups;
  const rows = GROUPS.map((x) => {
    const s = g[x.id], name = L(x.name);
    return `<div class="layer" data-off="${!s.on}">
      <div class="row"><button class="switch" role="switch" aria-checked="${s.on}" aria-label="${esc(name)}" data-act="group-toggle" data-id="${x.id}"></button>
        <div class="txt"><b>${esc(name)}</b><small>${esc(L(x.hint))}</small></div></div>
      <div class="op"><input type="range" min="5" max="100" step="5" value="${Math.round(s.op * 100)}" data-act="group-op" data-id="${x.id}" aria-label="${esc(t('{name}透明度', { name }))}"><span>${Math.round(s.op * 100)}%</span></div>
    </div>`;
  }).join('');
  const side = app.state.side;
  const counts = {};
  for (const [, parts] of app.byKey) counts[parts[0].sys] = (counts[parts[0].sys] || 0) + 1;
  const tree = ['muscle', 'tendon', 'bone', 'joint', 'organ', 'vessel', 'nerve', 'skin'].map((sys) =>
    `<details class="tree" data-sys="${sys}"><summary>${icon('chev')}${esc(L(SYS[sys]))}<small>${t('{n} 種', { n: counts[sys] || 0 })}</small></summary><div class="tree-body"></div></details>`).join('');
  return `<p class="hint">${t('打開或關掉每一層，拉桿可以讓它變透明。右邊的「剝層」是一鍵版本。')}</p>
    ${rows}
    <div class="h3">${t('只看身體的一邊')}</div>
    <div class="seg">${[['all', t('兩邊')], ['R', t('只看右邊')], ['L', t('只看左邊')]].map(([v, label]) => `<button data-act="side" data-v="${v}" aria-pressed="${side === v}">${label}</button>`).join('')}</div>
    <div class="h3">${t('全部構造清單（點名字會帶你去看）')}</div>
    ${tree}`;
}

function treeBodyHtml(sys) {
  const byRegion = new Map();
  for (const [key, parts] of app.byKey) {
    if (parts[0].sys !== sys) continue;
    const r = parts[0].region;
    if (!byRegion.has(r)) byRegion.set(r, []);
    byRegion.get(r).push([key, parts]);
  }
  const locale = getLang() === 'en' ? 'en' : 'zh-Hant';
  let html = '';
  for (const r of REGION_ORDER) {
    const list = byRegion.get(r); if (!list) continue;
    list.sort((a, b) => keyName(a[0]).localeCompare(keyName(b[0]), locale));
    html += `<div class="tree-sub">${esc(L(REGION[r]))}</div>` + list.map(([key, parts]) => {
      const hidden = parts.every((p) => p.user === HIDDEN);
      return `<div class="tree-item" data-hidden="${hidden}"><button data-act="tree-go" data-key="${esc(key)}"><b>${esc(keyName(key))}</b><small>${esc(keyAlt(key))}</small></button>
        <button class="icon-btn" data-act="tree-eye" data-key="${esc(key)}" aria-label="${t('顯示或隱藏')}">${icon(hidden ? 'eye-off' : 'eye')}</button></div>`;
    }).join('');
  }
  return html;
}

// ---------------------------------------------------------------- panel: regions

function regionBox(r) {
  if (r.anchor) {
    const lm = motion.landmarks('R');
    if (lm) return new THREE.Box3().setFromCenterAndSize(lm[r.anchor], new THREE.Vector3(r.r * 2, r.r * 2, r.r * 2));
  }
  const want = r.frame || r.regions;
  if (!want) return app.bounds.clone();
  return core.boxOfParts(app.parts.filter((p) => want.includes(p.region) && p.sys !== 'skin' && (isSoft(p) || isHard(p))));
}
function goRegion(id) {
  const r = REGIONS.find((x) => x.id === id); if (!r) return;
  activeRegion = id;
  if (mode !== 'normal') setMode('normal');
  if (regionOnly || app.state.regionOnly) {
    core.pushUndo();
    app.state.regionOnly = regionOnly && r.regions ? new Set(r.regions) : null;
    core.refresh();
  }
  core.frameBox(regionBox(r), new THREE.Vector3(...r.dir), { pad: r.anchor ? 1.0 : 1.08 });
  render();
}
// ---- palpation tours (TOURS in catalog.js): one landmark after another
let tour = null; // { def, steps: [{ key, x }], i }
function tourSteps(def) {
  if (def.muscles) return def.items.map(([zh, en, keys]) => ({ name: [zh, en], keys: keys.filter((k) => app.byKey.has(k)) })).filter((s) => s.keys.length);
  return def.items.flatMap(([key, re]) => (landmarks?.[key] || []).filter((x) => !re || new RegExp(re, 'i').test(x.en)).map((x) => ({ key, x })));
}
function tourBone(key) { const ps = app.byKey.get(key) || []; return ps.find((p) => p.side !== 'L') || ps[0]; }
function showTourStep() {
  const st = tour.steps[tour.i];
  if (st.keys) return showMuscleStep(st);
  const bone = tourBone(st.key);
  if (!bone) return;
  app.state.overlay = (p) => (p === bone ? { visible: true, opacity: 1, pickable: false }
    : p.sys === 'bone' || p.sys === 'joint' ? { visible: true, opacity: 0.3, pickable: false }
    : p.sys === 'muscle' || p.sys === 'tendon' ? { visible: true, opacity: 0.06, pickable: false } : { visible: false });
  core.refresh();
  const pt = attach.landmarkPoint(bone, st.x.attach, st.x.near);
  core.setExtraLabels(pt ? [{ part: bone, at: pt.at, text: L([st.x.zh, st.x.en]), cls: 'lm' }] : []);
  if (pt) {
    const dir = attach.landmarkViewDir(pt, bone);
    core.frameBox(new THREE.Box3().setFromCenterAndSize(pt.at.clone().add(bone.mesh.position), new THREE.Vector3(0.18, 0.18, 0.18)), dir);
  } else core.focusParts([bone], outwardDir([bone]), { pad: 1.6 });
  announce(`${L([st.x.zh, st.x.en])}. ${st.x.how[getLang()] || st.x.how.zh}`);
}
// A muscle tour step: the muscle (right side) lit, the rest faint.
function showMuscleStep(st) {
  const parts = st.keys.flatMap((k) => app.byKey.get(k) || []).filter((p) => p.side !== 'L');
  const set = new Set(parts);
  app.state.overlay = (p) => (set.has(p) ? { visible: true, opacity: 1, tint: TOUR_TINT, pickable: false }
    : p.sys === 'bone' || p.sys === 'joint' ? { visible: true, opacity: 0.35, pickable: false }
    : p.sys === 'muscle' || p.sys === 'tendon' ? { visible: true, opacity: 0.08, pickable: false } : { visible: false });
  core.refresh(); core.setExtraLabels([]);
  core.focusParts(parts, outwardDir(parts), { pad: 1.6 });
  const tx = core.text(st.keys[0]);
  announce(`${L(st.name)}. ${tx.p || ''}`);
}
const TOUR_TINT = new THREE.Color('#ff9f0a');
function muscleTourHtml(st, n) {
  const tx = core.text(st.keys[0]);
  return `<div class="quiz-bar"><span>${esc(L(tour.def.name))}　${t('第 {a} / {b} 個', { a: tour.i + 1, b: n })}</span><div class="bar"><i style="width:${((tour.i + 1) / n) * 100}%"></i></div></div>
    <div class="quiz-q">${esc(L(st.name))}<small>${esc(st.name[getLang() === 'en' ? 0 : 1])}</small></div>
    <p>${esc(tx.p || '')}</p>
    ${tx.a ? `<dl class="facts"><dt>${t('動作')}</dt><dd>${esc(tx.a)}</dd></dl>` : ''}
    ${(() => { const lms = Object.entries(landmarks || {}).flatMap(([b, list]) => list.filter((x) => x.attach.some((k) => st.keys.includes(k))).map((x) => `<span class="chip"><i class="dot" style="background:#ffd60a;display:inline-block;margin-right:6px;vertical-align:middle"></i>${esc(L([x.zh, x.en]))}</span>`));
      return lms.length ? `<div class="chips"><span class="fine">${t('接在這些骨頭標記上：')}</span>${lms.join('')}</div>` : ''; })()}
    <div class="chips">${st.keys.map((k) => `<button class="chip" data-act="tree-go" data-key="${esc(k)}">${esc(keyName(k))}</button>`).join('')}</div>
    <div class="cta"><div class="grid2"><button class="btn" data-act="tour-step" data-d="-1" ${tour.i ? '' : 'disabled'}>${t('上一個')}</button>
      ${tour.i + 1 < n ? `<button class="btn primary" data-act="tour-step" data-d="1">${t('下一個')}</button>` : `<button class="btn primary" data-act="tour-end">${t('完成')}</button>`}</div></div>
    <p class="fine">${t('觸診方法依一般觸診教科書整理，尚未經治療師逐條審閱，僅供學習；按壓請輕柔，有疼痛就停。')}</p>`;
}
function tourHtml() {
  if (tour.steps[tour.i].keys) return muscleTourHtml(tour.steps[tour.i], tour.steps.length);
  const st = tour.steps[tour.i], bone = tourBone(st.key), n = tour.steps.length;
  return `<div class="quiz-bar"><span>${esc(L(tour.def.name))}　${t('第 {a} / {b} 個', { a: tour.i + 1, b: n })}</span><div class="bar"><i style="width:${((tour.i + 1) / n) * 100}%"></i></div></div>
    <div class="quiz-q">${esc(L([st.x.zh, st.x.en]))}<small>${esc(L([st.x.en, st.x.zh]))}　·　${esc(bone ? keyName(st.key) : st.key)}</small></div>
    <p>${esc(st.x.how[getLang()] || st.x.how.zh)}</p>
    ${st.x.attach.length ? `<div class="chips"><span class="fine">${t('接在這裡：')}</span>${st.x.attach.map((k) => `<span class="chip">${esc(keyName(k))}</span>`).join('')}</div>` : ''}
    <div class="cta"><div class="grid2"><button class="btn" data-act="tour-step" data-d="-1" ${tour.i ? '' : 'disabled'}>${t('上一個')}</button>
      ${tour.i + 1 < n ? `<button class="btn primary" data-act="tour-step" data-d="1">${t('下一個')}</button>` : `<button class="btn primary" data-act="tour-end">${t('完成')}</button>`}</div></div>
    <p class="fine">${t('黃點是依模型估算的位置，實際觸診以真人身體為準。')}</p>`;
}

function regionsHtml() {
  if (mode === 'tour' && tour) return tourHtml();
  loadLandmarks();
  return `<p class="hint">${t('點一下就飛過去看那個部位（手腳以右邊為主）。')}</p>
    <div class="grid3">${REGIONS.map((r) => `<button class="btn" data-act="region" data-id="${r.id}" aria-pressed="${activeRegion === r.id}">${esc(L(r.name))}</button>`).join('')}</div>
    <div class="opt" style="margin-top:10px"><div class="txt"><b>${t('只顯示這個部位')}</b><small>${t('把其他部位的肌肉骨頭先收起來，畫面比較乾淨')}</small></div>
      <button class="switch" role="switch" aria-checked="${regionOnly}" aria-label="${t('只顯示這個部位')}" data-act="region-only"></button></div>
    <div class="h3">${t('觸診導覽：一個一個摸骨頭標記')}</div><p class="hint">${t('數字是這一區有幾個標記。')}</p>
    ${landmarks ? `<div class="grid3">${TOURS.map((d) => `<button class="btn" data-act="tour-start" data-id="${d.id}">${esc(L(d.name))} · ${tourSteps(d).length}</button>`).join('')}</div>`
      : `<p class="hint">${landmarksFailed ? t('骨頭標記資料載入失敗。') : t('載入中…')}</p>`}
    <div class="h3">${t('肌肉觸診導覽：一塊一塊摸肌肉')}</div><p class="hint">${t('每一塊會亮起來，並告訴你請對方做什麼動作來摸到它。')}</p>
    <div class="grid3">${MUSCLE_TOURS.map((d) => `<button class="btn" data-act="tour-start" data-id="${d.id}" title="${esc(L(d.name))}">${esc(L(d.short || d.name))} · ${tourSteps({ ...d, muscles: true }).length}</button>`).join('')}</div>`;
}

// ---------------------------------------------------------------- panel: muscle groups

function groupParts(item) {
  const re = new RegExp(item.match);
  return app.parts.filter((p) => isSoft(p) && re.test(p.key));
}
let groupView = 'func'; // func | nerve | root | cond
const nerveParts = (id) => app.parts.filter((p) => p.info.nv?.includes(id));
const nervePaths = (id) => app.parts.filter((p) => p.info.np?.includes(id)); // the 3D nerve itself
const rootParts = (r) => app.parts.filter((p) => p.info.rt?.includes(r));
const countKeys = (parts) => new Set(parts.map((p) => p.key)).size;
const nerveById = (id) => NERVES.flatMap((c) => c.items).find((n) => n.id === id);

// The bedside facts for the chosen root: key skin point, key movement and
// its muscles, reflex (ROOT_FACTS in catalog.js).
let activeRoot = null;
function rootSkinMark(r) {
  const at = ROOT_FACTS[r]?.at; if (!at) return null;
  const part = tourBone(at[0]); if (!part) return null;
  const x = at[1] && landmarks?.[at[0]]?.find((l) => new RegExp(at[1], 'i').test(l.en));
  const pt = x && attach.landmarkPoint(part, x.attach, x.near);
  return { part, at: pt?.at, text: t('{root} 感覺點', { root: r }), cls: 'lm' };
}
function rootCardHtml() {
  loadLandmarks();
  const f = activeRoot && ROOT_FACTS[activeRoot];
  if (!activeRoot) return '';
  const row = (label, v) => (v ? `<dt>${label}</dt><dd>${esc(L(v))}</dd>` : '');
  return `<div class="note root-card" style="margin-bottom:10px"><b>${activeRoot}</b>
    ${f ? `<dl class="facts" style="margin:6px 0 0">${row(t('皮膚感覺點'), f.skin)}${row(t('代表動作'), f.move)}${row(t('反射'), f.reflex)}</dl>
      ${f.keys?.length ? `<div class="chips" style="margin-top:6px">${f.keys.filter((k) => app.byKey.has(k)).map((k) => `<button class="chip" data-act="tree-go" data-key="${esc(k)}">${esc(keyName(k))}</button>`).join('')}</div>` : ''}
      <p class="fine" style="margin:6px 0 0">${t('皮膚感覺點和代表動作依脊髓損傷國際分類標準（ISNCSCI）整理，是檢查這一節最常用的位置。')}${f.at ? ' ' + t('模型上的黃點是感覺點的大概位置。') : ''}</p>`
    : `<p class="fine" style="margin:6px 0 0">${t('這一節沒有常用的單一檢查點；亮起來的是說明文字裡寫到這一節的肌肉。')}</p>`}</div>`;
}
function groupsHtml() {
  const other = getLang() === 'en' ? 0 : 1; // show the other language as a small subtitle
  const seg = `<div class="seg" style="margin-bottom:10px">${[['func', t('功能肌群')], ['nerve', t('依神經')], ['root', t('依神經根')], ['cond', t('常見問題@list')]].map(([v, label]) => `<button data-act="gview" data-v="${v}" aria-pressed="${groupView === v}">${label}</button>`).join('')}</div>`;
  if (groupView === 'nerve') {
    return seg + `<p class="hint">${t('選一條神經，它管的肌肉會全部亮起來。這條神經受傷時，這些肌肉可能會沒力。')}</p>` +
      NERVES.map((c) => `<div class="h3">${esc(L(c.cat))}</div>` + c.items.map((n) => {
        const k = countKeys(nerveParts(n.id));
        return k ? `<button class="card-btn" data-act="nerve" data-id="${n.id}"><b>${esc(L(n.name))}</b><em>${t('{n} 條肌肉', { n: k })}</em><small>${esc(n.name[other])}</small></button>` : '';
      }).join('')).join('') + `<p class="fine">${t('黃色的線是這條神經走的路線（有 3D 形狀的才會出現），粗細只是示意，不是真實比例。')}</p>`;
  }
  if (groupView === 'cond') {
    // The picked one's sentence stays on top while the list is browsed.
    const row = (c) => `<button class="card-btn" data-act="cond" data-id="${c.id}" aria-pressed="${activeCondition?.id === c.id && activeCondition.sel === selText()}"><b>${esc(L(c.name))}</b><em>${c.keys.length === 1 ? t('1 個構造') : t('{n} 個構造', { n: c.keys.length })}</em><small>${esc(c.name[other])}</small></button>`;
    return seg + `<p class="hint">${t('選一個常見問題，通常跟它有關的構造會亮起來，並用一句話說明它在哪裡。只講位置，不是診斷。')}</p>` + conditionNote() +
      CONDITION_AREAS.map((a) => `<div class="h3">${esc(L(a.cat))}</div>` + a.ids.map((id) => row(CONDITIONS.find((c) => c.id === id))).join('')).join('');
  }
  if (groupView === 'root') {
    const chip = (r) => { const k = countKeys(rootParts(r)); return k ? `<button class="btn" data-act="root" data-id="${r}">${r}<em style="font-style:normal;opacity:.6;font-weight:500;margin-left:4px">${k}</em></button>` : ''; };
    const block = (title, re) => `<div class="h3">${title}</div><div class="grid3">${ROOTS.filter((r) => re.test(r)).map(chip).join('')}</div>`;
    return seg + `<p class="hint">${t('選一節神經根（例如 C5），由它支配的肌肉會亮起來，也就是這一節的「肌節」。數字是肌肉數量。')}</p>` +
      rootCardHtml() + block(t('頸神經（C）'), /^C/) + block(t('胸神經（T）'), /^T/) + block(t('腰神經（L）'), /^L/) + block(t('薦神經（S）'), /^S/) +
      `<p class="fine">${t('神經根節是照說明文字裡寫的節數整理的，各教科書略有出入。')}</p>`;
  }
  return seg + `<p class="hint">${t('常一起工作的肌肉。點一下，這群肌肉會亮起來，其他的會變淡。')}</p>` +
    MUSCLE_GROUPS.map((c, ci) => `<div class="h3">${esc(L(c.cat))}</div>` + c.items.map((it, ii) =>
      `<button class="card-btn" data-act="mgroup" data-c="${ci}" data-i="${ii}"><b>${esc(L(it.name))}</b><em>${esc(it.name[other])}</em><small>${esc(L(it.kid))}</small></button>`).join('')).join('');
}

// Which movements each muscle takes part in (built once the model is loaded).
let motionRoles = new Map(); // key -> [{ m, both, role }]
let motionKeys = new Map();  // motion id -> { m, both, prime:Set, assist:Set }
function buildMotionIndex() {
  motionRoles = new Map(); motionKeys = new Map();
  const softKeys = [...app.byKey.entries()].filter(([, parts]) => isSoft(parts[0])).map(([k]) => k);
  const resolve = (list) => { const out = new Set(); for (const spec of list) { const re = new RegExp(spec.replace(/^[RL]:/, '')); for (const k of softKeys) if (re.test(k)) out.add(k); } return out; };
  for (const c of MOTIONS) for (const m of c.items) {
    const prime = resolve(m.prime), assist = resolve(m.assist);
    for (const k of prime) assist.delete(k);
    motionKeys.set(m.id, { m, both: !!c.both, prime, assist });
    for (const [set, role] of [[prime, 'prime'], [assist, 'assist']]) for (const k of set) {
      if (!motionRoles.has(k)) motionRoles.set(k, []);
      motionRoles.get(k).push({ m, both: !!c.both, role });
    }
  }
}
// Helpers (synergists) and opponents (antagonists) of a muscle, worked out
// from the movement table.
function partnersOf(key) {
  const roles = motionRoles.get(key) || [];
  const mine = roles.some((r) => r.role === 'prime') ? roles.filter((r) => r.role === 'prime') : roles;
  const fam = new Set(familyKeys(key));
  const syn = new Set(), ant = new Set();
  for (const { m } of mine) {
    const mk = motionKeys.get(m.id);
    for (const k of mk.prime) syn.add(k);
    if (mine[0].role === 'prime') for (const k of mk.assist) syn.add(k);
    const opp = motionKeys.get(OPPOSITE[m.id]);
    if (opp) for (const k of opp.prime) ant.add(k);
  }
  for (const k of fam) { syn.delete(k); ant.delete(k); }
  for (const k of syn) ant.delete(k);
  return { roles, syn: [...syn].slice(0, 14), ant: [...ant].slice(0, 14) };
}

// ---------------------------------------------------------------- panel: motions

let activeMotion = null, motionBoth = false, motionSide = 'R', motionFocus = true;
let playing = false, playT = 0, playDir = 1, playHold = 0, primeSet = new Set(), assistSet = new Set(), antSet = new Set();

function motionOverlay(p) {
  if (p.sys === 'skin') return { visible: false };
  if (primeSet.has(p)) return { visible: true, opacity: 1, tint: PRIME };
  if (assistSet.has(p)) return { visible: true, opacity: 1, tint: ASSIST };
  if (antSet.has(p)) return { visible: true, opacity: 1, tint: ANTAG };
  if (motionFocus && isSoft(p)) return { opacity: 0.06, pickable: false };
  if (isHard(p)) return { visible: true };
  return null;
}
function motionBox(m, side) {
  const joint = m.steps[m.steps.length - 1].joint;
  if (m.planted) return app.bounds.clone();
  if (joint === 'trunk') { const b = app.bounds.clone(); b.min.y = 0.55; return b; }
  if (joint === 'neck') { const b = app.bounds.clone(); b.min.y = 1.22; b.min.x = -0.2; b.max.x = 0.2; return b; }
  const lm = motion.landmarks(side);
  const r = { shoulder: 0.42, elbow: 0.3, wrist: 0.2, hip: 0.6, knee: 0.48, ankle: 0.24 }[joint] || 0.4;
  const c = lm[joint].clone();
  if (joint === 'shoulder' || joint === 'hip') c.y -= r * 0.35;
  if (joint === 'elbow') c.y += 0.08;
  return new THREE.Box3().setFromCenterAndSize(c, new THREE.Vector3(r * 2, r * 2, r * 2));
}
function startMotion(m, both) {
  setMode('normal');
  mode = 'motion';
  activeMotion = m; motionBoth = !!both;
  core.select([], { silent: true }); updateSelbar();
  const sides = motionBoth ? ['R', 'L'] : [motionSide];
  const mm = motion.motionMuscles(m, sides, motionBoth);
  primeSet = new Set(mm.prime); assistSet = new Set(mm.assist);
  const opp = motionKeys.get(OPPOSITE[m.id]);
  antSet = new Set(opp ? motion.motionMuscles(opp.m, sides, motionBoth).prime.filter((p) => !primeSet.has(p) && !assistSet.has(p)) : []);
  app.state.overlay = motionOverlay;
  motion.startMotion(m, sides);
  core.refresh();
  const sx = motionSide === 'R' ? -1 : 1;
  const dir = m.view === 'side' ? new THREE.Vector3(sx, 0.08, 0.3) : m.view === 'top' ? new THREE.Vector3(sx * 0.25, 1, 0.75) : new THREE.Vector3(sx * 0.15, 0.06, 1);
  core.frameBox(motionBox(m, motionSide), dir, { pad: 1.0 });
  playT = 0; playDir = 1; playHold = 0.4;
  startPlayer();
  render();
  sheetBody.scrollTop = 0;
}
const easeInOut = (x) => x * x * (3 - 2 * x);
// Holds (plank, kegel…) and moves of joints the model cannot bend yet
// (shoulder blade, fingers, toes) show effort as a slow glow on the
// muscles doing the work instead of a joint turning.
let pulseClock = 0;
function pulseOn() { return mode === 'exercise' && activeExercise?.anim?.iso; }
function pulseTick(dt) {
  pulseClock += dt;
  const k = 0.5 - 0.5 * Math.cos(pulseClock * Math.PI * 2 / 1.6);
  for (const p of exSets.prime) {
    const mat = p.mesh.material; if (!mat.emissive) continue;
    mat.emissive.copy(PRIME).multiplyScalar(0.12 + 0.55 * k);
  }
  core.requestRender();
}
function clearPulse() { pulseClock = 0; }
function playerTick(dt) {
  if (!playing) return;
  if (pulseOn()) { pulseTick(dt); return; }
  if (playHold > 0) { playHold -= dt; return; }
  playT += playDir * dt / 1.7;
  if (playT >= 1) { playT = 1; playDir = -1; playHold = 0.7; }
  if (playT <= 0) { playT = 0; playDir = 1; playHold = 0.5; }
  motion.setMotionT(easeInOut(playT));
  const s = $('#motion-t'); if (s) { s.value = Math.round(playT * 100); const o = $('#motion-o'); if (o) o.textContent = Math.round(playT * 100) + '%'; }
}
function startPlayer() { playing = true; core.addFrameHook(playerTick); }
function stopPlayer() { playing = false; core.removeFrameHook(playerTick); motion.settleMotion(); if (pulseOn()) core.refresh(); }

// ---- training exercises (which muscles work in a lift)
let motionView = 'joint'; // joint | exercise
let activeExercise = null, exSide = 'R', exFocus = true, exSets = { prime: new Set(), assist: new Set(), stab: new Set() };

let activeBoth = false; // true while resolving a two-sided exercise
function resolveEx(list, side) {
  const other = side === 'R' ? 'L' : 'R', out = [];
  for (const spec of list) {
    const m = /^([BO]):(.*)$/.exec(spec);
    const re = new RegExp(m ? m[2] : spec);
    const sides = m ? (m[1] === 'B' ? ['R', 'L'] : [other]) : [side];
    if (activeBoth) sides.splice(0, sides.length, 'R', 'L');
    for (const p of app.parts) if (isSoft(p) && re.test(p.key) && (!p.side || sides.includes(p.side)) && !out.includes(p)) out.push(p);
  }
  return out;
}
function exerciseOverlay(p) {
  if (p.sys === 'skin') return { visible: false };
  if (exSets.prime.has(p)) return { visible: true, opacity: 1, tint: PRIME };
  if (exSets.assist.has(p)) return { visible: true, opacity: 1, tint: ASSIST };
  if (exSets.stab.has(p)) return { visible: true, opacity: 1, tint: STAB };
  if (exFocus && isSoft(p)) return { opacity: 0.06, pickable: false };
  if (isHard(p)) return { visible: true };
  return null;
}
function startExercise(ex) {
  rememberRecent('ex:' + ex.id);
  setMode('normal');
  mode = 'exercise';
  activeExercise = ex;
  core.select([], { silent: true }); updateSelbar();
  activeBoth = !!ex.both;
  const prime = resolveEx(ex.prime, exSide);
  const assist = resolveEx(ex.assist, exSide).filter((p) => !prime.includes(p));
  const stab = resolveEx(ex.stab, exSide).filter((p) => !prime.includes(p) && !assist.includes(p));
  exSets = { prime: new Set(prime), assist: new Set(assist), stab: new Set(stab) };
  app.state.overlay = exerciseOverlay;
  openVideo = null;
  loadGuides();
  const sides = ex.both ? ['R', 'L'] : [exSide];
  if (ex.anim) motion.startMotion(ex.anim, sides);
  core.refresh();
  const sx = exSide === 'R' ? -1 : 1;
  const pose = ex.anim?.pose;
  // Lying down, look square-on to the length of the body: from the side
  // for lying on the back or front, from the front for lying on one side.
  const view = ex.anim?.view || ex.view;
  const dir = pose === 'supine' || pose === 'prone' ? new THREE.Vector3(sx, 0.4, 0.06)
    : pose ? new THREE.Vector3(0.06, 0.45, 1)
    : view === 'side' ? new THREE.Vector3(sx, 0.08, 0.45) : view === 'back' ? new THREE.Vector3(sx * 0.45, 0.1, -1) : new THREE.Vector3(sx * 0.45, 0.1, 1);
  // Frame what moves over the whole exercise: the whole body when a big
  // joint moves or the body lies down, else the working muscles plus room
  // for the forearm, hand, foot or head that swings.
  const small = ex.anim && !pose && ex.anim.steps.every((st) => ['elbow', 'wrist', 'ankle', 'neck'].includes(st.joint));
  const whole = ex.anim && !small;
  let box = whole ? app.bounds.clone() : core.boxOfParts([...prime, ...assist]);
  if (small) box.expandByScalar(0.18);
  if (ex.anim) box = motion.sweptBox(box);
  if (!box.isEmpty()) core.frameBox(box, dir, { pad: whole ? 1.05 : 1.2 });
  if (ex.anim) { playT = 0; playDir = 1; playHold = 0.4; pulseClock = 0; startPlayer(); }
  render();
  sheetBody.scrollTop = 0;
}
const exerciseById = (id) => EXERCISES.find((x) => x.id === id);

// ---- home-exercise sheet: exercises, stretches and massage zones collected for a patient
const sheetItems = () => store.get('homeSheet', []);
const inSheet = (type, id) => sheetItems().some((x) => x.type === type && x.id === id);
function toggleSheet(type, id) {
  const list = sheetItems(), i = list.findIndex((x) => x.type === type && x.id === id);
  if (i >= 0) list.splice(i, 1); else list.push(type === 'mz' ? { type, id, who: massWho } : { type, id }); // a zone keeps the wording it was added with
  store.set('homeSheet', list);
  toast(i >= 0 ? t('已從居家運動單移除') : t('已加入居家運動單（在「工具」裡）'));
}
// A sore place or an activity: all its zones on the home sheet with one press (on your own,
// without the zones out of reach), in the wording chosen now; pressed again, they all come off.
function togglePickSheet(p) {
  const zones = runZones(p), all = zones.every((id) => inSheet('mz', id));
  const list = sheetItems().filter((x) => !(all && x.type === 'mz' && zones.includes(x.id)));
  if (!all) for (const id of zones) if (!list.some((x) => x.type === 'mz' && x.id === id)) list.push({ type: 'mz', id, who: massWho });
  store.set('homeSheet', list);
  toast(all ? t('已從居家運動單移除') : t('已加入居家運動單（在「工具」裡）'));
}
const pickSheetBtn = (p) => { const zones = runZones(p), all = zones.length && zones.every((id) => inSheet('mz', id));
  return `<button class="btn wide" data-act="mpick-sheet" aria-pressed="${!!all}" style="margin:4px 0 0">${icon('bookmark')}${all ? t('這 {n} 區都在居家運動單（點一下移除）', { n: zones.length }) : t('這 {n} 區都加入居家運動單', { n: zones.length })}</button>`; };
const shareItemBtn = (type, id) => (window.claude ? '' : `<button class="btn wide" data-act="share-item" data-type="${type}" data-id="${id}" style="margin:0 0 8px">${icon('share')}${type === 'mz' ? t('分享這個按摩區的連結') : type === 'mp' ? t('分享這份清單的連結') : type === 'mo' ? t('分享這個動作的連結@mo') : type === 'st' ? t('分享這個動作的連結@st') : t('分享這個動作的連結')}</button>`);
const sheetBtn = (type, id) => `<button class="btn wide" data-act="sheet-toggle" data-type="${type}" data-id="${id}" aria-pressed="${inSheet(type, id)}" style="margin:8px 0">${icon('bookmark')}${inSheet(type, id) ? t('已在居家運動單（點一下移除）') : t('加入居家運動單')}</button>`;
async function sheetData() {
  const get = async (url) => { try { const r = await fetch(url); return r.ok ? r.json() : {}; } catch { return {}; } };
  const [g, st] = await Promise.all([guides || get('data/guides.json'), stretches || get('data/stretches.json')]);
  const lang = getLang();
  return sheetItems().map(({ type, id, who }) => {
    if (type === 'mz') {
      const z = zoneById(id); if (!z) return null;
      const partner = who === 'partner';
      return { type, id, who: partner ? 'partner' : 'self', name: L(z.name), alt: z.name[lang === 'en' ? 0 : 1],
        steps: [`${partner ? t('姿勢（別人幫忙）') : t('姿勢（自己按）')}${t('：')}${L(partner ? z.partner : z.self)}`, `${t('怎麼走')}${t('：')}${L(z.path)}`, `${t('按多久')}${t('：')}${zoneTimeText(z)}`],
        notes: [L(z.avoid)], easier: '', harder: '' };
    }
    const def = type === 'ex' ? exerciseById(id) : STRETCHES.find((x) => x.id === id);
    const d = (type === 'ex' ? g : st)[id];
    if (!def) return null;
    return { type, id, name: L(def.name), alt: def.name[lang === 'en' ? 0 : 1], steps: d?.steps?.[lang] || d?.steps?.zh || [],
      notes: (type === 'ex' ? d?.mistakes : d?.caution)?.[lang] || [],
      easier: d?.easier?.[lang] || '', harder: d?.harder?.[lang] || '' };
  }).filter(Boolean);
}
const sheetKind = (type) => (type === 'ex' ? t('訓練') : type === 'mz' ? t('按摩槍') : t('伸展'));
const sheetNoteLabel = (type) => (type === 'ex' ? t('常見錯誤') : type === 'mz' ? t('避開') : t('注意'));
const siteLink = () => location.origin + location.pathname + `?lang=${getLang()}`;
async function sheetText() {
  const items = await sheetData();
  const lines = [t('居家運動單'), new Date().toLocaleDateString(getLang() === 'en' ? 'en' : 'zh-TW'), ''];
  items.forEach((x, i) => {
    const kind = sheetKind(x.type);
    lines.push(`${i + 1}. ${x.name}${getLang() === 'en' ? ` (${kind})` : `（${kind}）`}`);
    x.steps.forEach((s, j) => lines.push(`   ${j + 1}) ${s}`));
    if (x.notes.length) lines.push(`   ${sheetNoteLabel(x.type)}${t('：')}${x.notes.join(' ')}`);
    if (x.easier) lines.push(`   ${t('簡單版')}${t('：')}${x.easier}`);
    if (x.harder) lines.push(`   ${t('進階版')}${t('：')}${x.harder}`);
    // A link that opens straight on this item (not inside the card: its address is not the site's).
    if (!window.claude) lines.push(`   ${t('看示範：{url}', { url: itemLink(x.type, x.id, x.who) })}`);
    lines.push('');
  });
  lines.push(t('動作示範與影片：{url}', { url: siteLink() }));
  lines.push(t('這是一般性的參考，請依照治療師給你的次數和強度做；有疼痛就停下來。'));
  return lines.join('\n');
}
async function printSheet() {
  const items = await sheetData();
  const box = $('#print-sheet');
  box.innerHTML = `<h1>${t('居家運動單')}</h1><p class="ps-date">${esc(new Date().toLocaleDateString(getLang() === 'en' ? 'en' : 'zh-TW'))}</p>` +
    items.map((x, i) => `<section><h2>${i + 1}. ${esc(x.name)} <small>${esc(x.alt)}</small></h2><ol>${x.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
      ${x.notes.length ? `<p><b>${sheetNoteLabel(x.type)}${t('：')}</b>${x.notes.map(esc).join(' ')}</p>` : ''}
      ${x.easier ? `<p><b>${t('簡單版')}${t('：')}</b>${esc(x.easier)}</p>` : ''}${x.harder ? `<p><b>${t('進階版')}${t('：')}</b>${esc(x.harder)}</p>` : ''}
      <p class="ps-dose">${x.type === 'mz' ? `${t('一週幾天：')}＿＿＿＿` : `${t('次數／組數：')}＿＿＿＿　${t('每天：')}＿＿＿＿`}</p></section>`).join('') +
    `<p class="ps-foot">${esc(t('動作示範與影片：{url}', { url: siteLink() }))}<br>${esc(t('這是一般性的參考，請依照治療師給你的次數和強度做；有疼痛就停下來。'))}</p>`;
  window.print();
}

// How-to text and YouTube videos for the exercises (data/guides.json),
// fetched the first time an exercise is opened.
let guides = null, guidesFailed = false, exView = 'muscles', openVideo = null;
function loadGuides() {
  if (guides || guidesFailed) return;
  fetch('data/guides.json').then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((g) => { guides = g; if (activeExercise) render(); })
    .catch(() => { guidesFailed = true; if (activeExercise) render(); });
}
const videoId = (url) => (/[?&]v=([\w-]{11})/.exec(url) || [])[1];
function guideHtml(ex) {
  const lang = getLang(), name = L(ex.name).split(/[／/]/)[0].trim();
  const search = `https://www.youtube.com/results?search_query=${encodeURIComponent(name + (lang === 'en' ? ' tutorial proper form' : ' 教學 正確姿勢'))}`;
  const searchBtn = `<a class="btn wide" href="${search}" target="_blank" rel="noopener">${icon('search')}${t('在 YouTube 搜尋更多影片')}</a>`;
  if (!guides) {
    return (guidesFailed ? `<p class="hint">${t('教學內容載入失敗，請檢查網路。')}</p>` : `<p class="hint">${t('正在載入教學…')}</p>`) + searchBtn;
  }
  const g = guides[ex.id];
  if (!g) return `<p class="hint">${t('這個動作還沒有教學內容。')}</p>` + searchBtn;
  const li = (list) => list.map((x) => `<li>${esc(x)}</li>`).join('');
  return `<div class="h3">${t('怎麼做')}</div><ol class="steps">${li(g.steps[lang] || g.steps.zh)}</ol>
    <div class="h3">${t('常見錯誤')}</div><ul class="steps">${li(g.mistakes[lang] || g.mistakes.zh)}</ul>
    ${g.easier || g.harder ? `<div class="h3">${t('太難或太簡單？')}</div>
      ${g.easier ? `<div class="note level"><b>${t('簡單版')}　</b>${esc(g.easier[lang] || g.easier.zh)}</div>` : ''}
      ${g.harder ? `<div class="note level"><b>${t('進階版')}　</b>${esc(g.harder[lang] || g.harder.zh)}</div>` : ''}` : ''}
    <div class="h3">${t('教學影片')}</div>
    ${g.videos.length ? videoList(g.videos) : `<p class="hint">${t('還沒有挑到合適的影片，可以用下面的按鈕自己搜尋。')}</p>`}
    <div style="margin-top:10px">${searchBtn}</div>
    <p class="fine">${t('影片是別人拍的 YouTube 內容，從搜尋結果挑選，不代表本站立場；影片可能被作者下架。')}</p>`;
}
// YouTube videos grouped by language (current language first). A tapped
// video plays inline, except in the Claude viewer, which cannot embed sites.
function videoList(videos) {
  const lang = getLang();
  const canEmbed = !window.claude;
  const row = (v) => {
    const id = videoId(v.url);
    if (canEmbed && openVideo === id) {
      return `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1" title="${esc(v.title)}" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
        <div class="video-under"><span>${esc(v.title)}</span><a href="${esc(v.url)}" target="_blank" rel="noopener">${t('在 YouTube 開啟')}</a></div>`;
    }
    return canEmbed
      ? `<button class="video-row" data-act="video" data-id="${id}">${icon('play')}<span>${esc(v.title)}</span></button>`
      : `<a class="video-row" href="${esc(v.url)}" target="_blank" rel="noopener">${icon('play')}<span>${esc(v.title)}</span></a>`;
  };
  const group = (code, title) => { const vs = videos.filter((v) => v.lang === code); return vs.length ? `<div class="tree-sub" style="padding-left:0">${title}</div>${vs.map(row).join('')}` : ''; };
  const order = lang === 'en' ? [['en', t('英文影片')], ['zh', t('中文影片')]] : [['zh', t('中文影片')], ['en', t('英文影片')]];
  return order.map(([c, title]) => group(c, title)).join('');
}

// ---- palpable bony landmarks (data/landmarks.json, loaded the first time a bone is opened)
let landmarks = null, landmarksFailed = false, shownLandmark = null; // { bone, i }
let onLandmarks = null; // the search box reruns when the landmarks arrive
function loadLandmarks() {
  if (landmarks || landmarksFailed) return;
  fetch('data/landmarks.json').then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((d) => { landmarks = d; if (tab === 'info' || tab === 'regions') render(); onLandmarks?.(); })
    .catch(() => { landmarksFailed = true; });
}
function landmarkHtml(key) {
  loadLandmarks();
  const list = landmarks?.[key];
  if (!list?.length) return '';
  const lang = getLang();
  const all = shownLandmark?.key === key && shownLandmark.i === 'all';
  return `<div class="h3">${t('可以摸到的骨頭標記（觸診）')}</div>
    ${TOURS.filter((d) => d.items.some(([k]) => k === key)).map((d) => `<button class="btn wide" data-act="tour-start" data-id="${d.id}" data-from="${esc(key)}" style="margin-bottom:8px">${icon('motion')}${t('從這裡開始觸診導覽：{name}', { name: L(d.name) })}</button>`).join('')}
    ${list.length > 1 ? `<button class="btn wide" data-act="landmark-all" data-key="${esc(key)}" aria-pressed="${all}" style="margin-bottom:8px">${icon('pin')}${all ? t('收起全部標記') : t('全部標出來（{n} 個）', { n: list.length })}</button>` : ''}
    <div class="landmarks">` + list.map((x, i) => `<div class="landmark">
      <b><span class="lm-no">${i + 1}</span>${esc(lang === 'en' ? x.en : x.zh)}</b> <small>${esc(lang === 'en' ? x.zh : x.en)}</small>
      <p>${esc(x.how[lang] || x.how.zh)}</p>
      ${x.attach.length || x.near ? `<button class="btn" data-act="landmark-show" data-key="${esc(key)}" data-i="${i}" aria-pressed="${shownLandmark?.key === key && shownLandmark.i === i}">${icon('pin')}${t('在模型上標出位置')}</button>` : ''}
      ${x.attach.length ? `<div class="chips"><span class="fine">${t('接在這裡：')}</span>${x.attach.map((k) => `<button class="chip" data-act="tree-go" data-key="${esc(k)}">${esc(keyName(k))}</button>`).join('')}</div>` : ''}
    </div>`).join('') + '</div>';
}

// On a muscle's card: start the muscle palpation tour that includes it, at it.
function muscleTourButtons(key) {
  return MUSCLE_TOURS.filter((d) => d.items.some(([, , keys]) => keys.includes(key)))
    .map((d) => `<button class="btn wide" data-act="tour-start" data-id="${d.id}" data-from="${esc(key)}" style="margin:8px 0 0">${icon('motion')}${t('從這裡開始肌肉觸診導覽：{name}', { name: L(d.name) })}</button>`).join('');
}
// On a muscle's (or tendon's) card: the palpable landmarks it attaches to,
// each a button that opens the bone and marks the spot.
function muscleLandmarksHtml(keys) {
  loadLandmarks();
  const hits = [];
  for (const [bone, list] of Object.entries(landmarks || {})) list.forEach((x, i) => { if (x.attach.some((k) => keys.includes(k))) hits.push({ bone, i, x }); });
  if (!hits.length) return '';
  return `<div class="h3">${t('接在這些摸得到的骨頭標記上')}</div><div class="chips">` +
    hits.map((h) => `<button class="chip" data-act="landmark-goto" data-key="${esc(h.bone)}" data-i="${h.i}"><i class="dot" style="background:#ffd60a;display:inline-block;margin-right:6px;vertical-align:middle"></i>${esc(L([h.x.zh, h.x.en]))}<span class="fine">　${esc(keyName(h.bone))}</span></button>`).join('') + '</div>';
}

// ---- stretches (data/stretches.json, loaded the first time it is needed)
let stretches = null, stretchesFailed = false, openStretch = null;
function loadStretches() {
  if (stretches || stretchesFailed) return;
  fetch('data/stretches.json').then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((d) => { stretches = d; if (tab === 'info' || tab === 'massage') render(); })
    .catch(() => { stretchesFailed = true; if (tab === 'info' || tab === 'massage') render(); });
}
const stretchesFor = (keys) => STRETCHES.filter((st) => st.targets.some((spec) => { const re = new RegExp(spec); return keys.some((k) => re.test(k)); }));
function stretchHtml(list) {
  if (!list.length) return `<p class="hint">${t('伸展清單裡沒有專門伸展它的動作。')}</p>`;
  loadStretches();
  const lang = getLang(), other = lang === 'en' ? 0 : 1;
  return list.map((st) => {
    const open = openStretch === st.id, d = stretches?.[st.id];
    let body = '';
    if (open) {
      const li = (xs) => xs.map((x) => `<li>${esc(x)}</li>`).join('');
      const search = `https://www.youtube.com/results?search_query=${encodeURIComponent(L(st.name).replace(/（.*?）|\(.*?\)/g, '') + (lang === 'en' ? ' how to' : ' 伸展 教學'))}`;
      body = !d ? `<p class="hint">${stretchesFailed ? t('教學內容載入失敗，請檢查網路。') : stretches ? t('這個伸展還沒有教學內容。') : t('正在載入教學…')}</p>`
        : `<ol class="steps">${li(d.steps[lang] || d.steps.zh)}</ol>
          <div class="note"><b>${t('注意')}　</b>${(d.caution[lang] || d.caution.zh).map(esc).join(' ')}</div>
          ${d.videos.length ? videoList(d.videos) : ''}
          ${sheetBtn('st', st.id)}
          ${shareItemBtn('st', st.id)}
          <a class="btn wide" href="${search}" target="_blank" rel="noopener" style="margin-bottom:8px">${icon('search')}${t('在 YouTube 搜尋更多影片')}</a>`;
    }
    return `<div class="stretch${open ? ' open' : ''}"><button class="card-btn" data-act="stretch" data-id="${st.id}" aria-expanded="${open}"><b>${esc(L(st.name))}</b><em>${esc(st.name[other])}</em></button>${body}</div>`;
  }).join('');
}
function exerciseCard(ex, role) {
  const other = getLang() === 'en' ? 0 : 1;
  return `<button class="card-btn${role ? ' role-' + role : ''}" data-act="exercise" data-id="${ex.id}"><b>${esc(L(ex.name))}</b><em>${esc(ex.name[other])}</em><small>${esc(L(ex.kid))}</small></button>`;
}
// Exercises that use a muscle, with the role it plays there.
function exercisesOf(key) {
  const out = [];
  for (const ex of EXERCISES) for (const role of ['prime', 'assist', 'stab']) {
    if (ex[role].some((spec) => new RegExp(spec.replace(/^[BO]:/, '')).test(key))) { out.push({ ex, role }); break; }
  }
  return out;
}
function exerciseHtml() {
  const ex = activeExercise, other = getLang() === 'en' ? 0 : 1;
  const seen = new Set();
  const chips = (set, cls) => [...set].filter((p) => !ex.both || (!seen.has(p.key) && seen.add(p.key))).map((p) => `<button class="chip ${cls}" data-act="ex-muscle" data-id="${p.id}">${esc(ex.both ? keyName(p.key) : p.name)}</button>`).join('');
  const joints = ex.joints.map((id) => motionKeys.get(id)).filter(Boolean);
  // Massage gun zones that hold this exercise's main movers, the fullest match first.
  const primeKeys = new Set([...exSets.prime].map((p) => p.key));
  const zones = MASSAGE_ZONES.map((z) => [z, z.keys.filter((k) => primeKeys.has(k)).length]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([z]) => z);
  const musclesBlock = `    ${ex.both ? '' : `<div class="h3">${t('出力的那一邊')}</div>
    <div class="seg" style="margin-bottom:10px">${[['R', t('右邊')], ['L', t('左邊')]].map(([v, s2]) => `<button data-act="ex-side" data-v="${v}" aria-pressed="${exSide === v}">${s2}</button>`).join('')}</div>`}
    <div class="h3">${t('主要出力的肌肉（金色）')}</div><div class="chips">${chips(exSets.prime, 'prime')}</div>
    ${exSets.assist.size ? `<div class="h3">${t('幫忙的肌肉（青色）')}</div><div class="chips">${chips(exSets.assist, 'assist')}</div>` : ''}
    ${exSets.stab.size ? `<div class="h3">${t('負責穩住身體的肌肉（藍色）')}</div><div class="chips">${chips(exSets.stab, 'stab')}</div>` : ''}
    ${ex.note ? `<div class="note"><b>${t('重點')}　</b>${esc(L(ex.note))}</div>` : ''}
    ${joints.length ? `<div class="h3">${t('裡面包含的關節動作（點一下看示範）')}</div><div class="chips">${joints.map((j) => `<button class="chip" data-act="ex-joint" data-id="${j.m.id}">▶ ${esc(L(j.m.name))}</button>`).join('')}</div>` : ''}
    ${zones.length ? `<div class="h3">${t('搭配按摩槍（點一下看怎麼按）')}</div><div class="chips">${zones.map((z) => `<button class="chip" data-act="mz-go" data-id="${z.id}">${esc(L(z.name))}</button>`).join('')}</div>
      <p class="hint" style="margin:6px 0 0">${t('運動前每區約 30 秒，運動後每區 1 到 2 分鐘。')}</p>` : ''}`;
  const an = ex.anim;
  const STILL = { scapula: t('肩胛骨'), fingers: t('手指'), toes: t('腳趾'), forearm: t('前臂旋轉'), foot: t('腳掌內外翻') };
  const player = !an ? '' : an.iso
    ? `<div class="player"><button class="btn primary" data-act="motion-play" aria-label="${playing ? t('暫停') : t('播放')}">${icon(playing ? 'pause' : 'play')}</button>
        <p class="hint" style="margin:0">${an.still ? t('這個動作主要是{part}在動，模型還不能動{part}，所以用肌肉一亮一暗表示正在出力。', { part: STILL[an.still] }) : t('這是「撐住不動」的動作：關節不動，亮起來的肌肉一直在出力。')}</p></div>`
    : `<div class="player"><button class="btn primary" data-act="motion-play" aria-label="${playing ? t('暫停') : t('播放')}">${icon(playing ? 'pause' : 'play')}</button>
        <input id="motion-t" type="range" min="0" max="100" value="${Math.round(playT * 100)}" data-act="motion-t" aria-label="${t('動作進度')}"><output id="motion-o">${Math.round(playT * 100)}%</output></div>`;
  return `<div class="info"><h3>${esc(L(ex.name))}</h3><div class="en">${esc(ex.name[other])}</div></div>
    <div class="kid" data-lead="${t('簡單說：')}">${esc(L(ex.kid))}</div>
    ${player}
    <div class="seg" style="margin:10px 0">${[['muscles', t('用到的肌肉')], ['guide', t('教學與影片')]].map(([v, label]) => `<button data-act="ex-view" data-v="${v}" aria-pressed="${exView === v}">${label}</button>`).join('')}</div>
    ${exView === 'guide' ? guideHtml(ex) : musclesBlock}
    ${sheetBtn('ex', ex.id)}
    ${shareItemBtn('ex', ex.id)}
    <div class="opt" style="margin-top:10px"><div class="txt"><b>${t('其他肌肉變淡')}</b><small>${t('只留下有出力的肌肉，比較好看清楚')}</small></div>
      <button class="switch" role="switch" aria-checked="${exFocus}" aria-label="${t('其他肌肉變淡')}" data-act="ex-focus"></button></div>
    <button class="btn wide" data-act="ex-exit" style="margin-top:12px">${t('結束這個動作')}</button>
    <p class="fine">${t('哪些肌肉出力是依一般肌動學和重量訓練教科書整理的，實際比例會隨姿勢、重量和個人差異改變。')}</p>`;
}

function motionsHtml() {
  if (activeExercise) return exerciseHtml();
  if (!activeMotion) {
    const seg = `<div class="seg" style="margin-bottom:10px">${[['joint', t('關節動作')], ['exercise', t('訓練動作')]].map(([v, label]) => `<button data-act="mview" data-v="${v}" aria-pressed="${motionView === v}">${label}</button>`).join('')}</div>`;
    if (motionView === 'exercise') {
      const other = getLang() === 'en' ? 0 : 1;
      return seg + `<p class="hint">${t('選一個訓練動作，用到的肌肉會亮起來：金色主要出力、青色幫忙、藍色負責穩住身體。')}</p>` +
        EXERCISE_CATS.map((c) => `<div class="h3">${esc(L(c.name))}</div>` + EXERCISES.filter((ex) => ex.cat === c.id).map((ex) => exerciseCard(ex)).join('')).join('');
    }
    return seg + `<p class="hint">${t('選一個動作：模型會動給你看，而且把「負責出力的肌肉」亮起來。')}</p>` +
      MOTIONS.map((c, ci) => `<div class="h3">${esc(L(c.cat))}</div><div class="grid2">` + c.items.map((m, mi) =>
        `<button class="btn" data-act="motion" data-c="${ci}" data-i="${mi}">${esc(L(m.name))}</button>`).join('') + '</div>').join('');
  }
  const m = activeMotion;
  const other = getLang() === 'en' ? 0 : 1;
  const label = (p) => (motionBoth ? keyName(p.key) : p.name);
  const chip = (p, cls) => `<button class="chip ${cls}" data-act="motion-muscle" data-id="${p.id}">${esc(label(p))}</button>`;
  const uniq = (set) => { const seen = new Set(); return [...set].filter((p) => (motionBoth ? !seen.has(p.key) && seen.add(p.key) : true)); };
  return `<div class="info"><h3>${esc(L(m.name))}</h3><div class="en">${esc(m.name[other])}</div></div>
    <div class="kid" data-lead="${t('簡單說：')}">${esc(L(m.kid))}</div>
    <dl class="facts"><dt>${t('正常角度')}</dt><dd>${esc(L(m.rom))}</dd></dl>
    <div class="player"><button class="btn primary" data-act="motion-play" aria-label="${playing ? t('暫停') : t('播放')}">${icon(playing ? 'pause' : 'play')}</button>
      <input id="motion-t" type="range" min="0" max="100" value="${Math.round(playT * 100)}" data-act="motion-t" aria-label="${t('動作進度')}"><output id="motion-o">${Math.round(playT * 100)}%</output></div>
    ${motionBoth ? '' : `<div class="seg" style="margin-bottom:10px">${[['R', t('右邊')], ['L', t('左邊')]].map(([v, s]) => `<button data-act="motion-side" data-v="${v}" aria-pressed="${motionSide === v}">${s}</button>`).join('')}</div>`}
    <div class="h3">${t('主要出力的肌肉（金色）')}</div><div class="chips">${uniq(primeSet).map((p) => chip(p, 'prime')).join('')}</div>
    ${assistSet.size ? `<div class="h3">${t('幫忙的肌肉（青色）')}</div><div class="chips">${uniq(assistSet).map((p) => chip(p, 'assist')).join('')}</div>` : ''}
    ${antSet.size ? `<div class="h3">${t('對手肌肉：做相反的動作，這時會被拉長（紫色）')}</div><div class="chips">${uniq(antSet).map((p) => chip(p, 'antag')).join('')}</div>` : ''}
    <div style="margin-top:10px">${shareItemBtn('mo', m.id)}</div>
    <div class="opt" style="margin-top:10px"><div class="txt"><b>${t('其他肌肉變淡')}</b><small>${t('只留下有出力的肌肉，比較好看清楚')}</small></div>
      <button class="switch" role="switch" aria-checked="${motionFocus}" aria-label="${t('其他肌肉變淡')}" data-act="motion-focus"></button></div>
    <button class="btn wide" data-act="motion-exit" style="margin-top:12px">${t('結束這個動作')}</button>
    <p class="fine">${t('動作是用「彎曲變形」模擬的示意動畫，肌肉在關節附近的形狀只是近似，不是精確的生物力學模擬。')}</p>`;
}

// ---------------------------------------------------------------- panel: info

let infoView = 'about'; // about | train
// A condition picked from the search: its structures are lit and the Info
// panel starts with one plain sentence about it. The note stays only while
// that selection stays (picking anything else drops it).
let activeCondition = null; // { id, sel }
const selText = () => [...app.state.selection].sort().join('.');
// From the search the Info panel opens; from the list in the Groups panel the
// list stays, with the sentence on top of it.
function showCondition(id, stay = false) {
  const c = CONDITIONS.find((x) => x.id === id); if (!c) return;
  const parts = c.keys.flatMap((k) => app.byKey.get(k) || []);
  if (!parts.length) return;
  spotlight(parts);
  activeCondition = { id, sel: selText() };
  if (stay) { render(); sheetBody.scrollTop = 0; return; }
  infoView = 'about';
  openTab('info');
}
function conditionNote() {
  if (!activeCondition) return '';
  if (activeCondition.sel !== selText()) { activeCondition = null; return ''; }
  const c = CONDITIONS.find((x) => x.id === activeCondition.id);
  return `<div class="kid cond" data-lead="${esc(L(c.name))}${t('：')}">${esc(L(c.where))}</div>
    <p class="fine" style="margin-top:-2px">${t('這裡只說明位置和常見相關的構造，不是診斷。有疼痛請給專業人員評估。')}</p>`;
}
function infoHtml() { return conditionNote() + infoBody(); }
function infoBody() {
  const sel = core.selectedParts();
  if (sel.length && sel.every(isSoft)) {
    const seg = `<div class="seg" style="margin-bottom:12px">${[['about', t('說明')], ['train', t('動作與訓練')]].map(([v, label]) => `<button data-act="iview" data-v="${v}" aria-pressed="${infoView === v}">${label}</button>`).join('')}</div>`;
    return seg + (infoView === 'train' ? trainHtml(sel) : aboutHtml());
  }
  return aboutHtml();
}

// "What does this muscle do, and how do I train it?" for the selection.
// A single head counts as its whole muscle (e.g. long head -> biceps brachii).
function trainHtml(sel) {
  const keys = [...new Set(sel.flatMap((p) => familyKeys(p.key)))];
  const title = selectionTitle(keys.length > 1 || sel.length > 1 ? keys.flatMap((k) => app.byKey.get(k)).filter((p) => sel.some((q) => q.side === p.side)) : sel);
  const rank = { prime: 0, assist: 1, stab: 2 };
  // joint movements
  const moves = new Map();
  for (const k of keys) for (const r of motionRoles.get(k) || []) {
    const cur = moves.get(r.m.id);
    if (!cur || rank[r.role] < rank[cur.role]) moves.set(r.m.id, r);
  }
  const moveList = [...moves.values()].sort((a, b) => rank[a.role] - rank[b.role]);
  // exercises
  const exs = new Map();
  for (const k of keys) for (const r of exercisesOf(k)) {
    const cur = exs.get(r.ex.id);
    if (!cur || rank[r.role] < rank[cur.role]) exs.set(r.ex.id, r);
  }
  const byRole = (role) => [...exs.values()].filter((r) => r.role === role).map((r) => exerciseCard(r.ex, role)).join('');
  const prime = byRole('prime'), assist = byRole('assist'), stab = byRole('stab');
  const partners = keys.length ? partnersOf(keys[0]) : { syn: [], ant: [] };
  const list = (ks) => ks.map((k) => `<button class="chip" data-act="tree-go" data-key="${esc(k)}">${esc(keyName(k))}</button>`).join('');
  // The massage zones this muscle lies in, the one that names the selected head first.
  // A muscle in no zone says so: the list leaves out what is deep, small or badly placed.
  const own = new Set(sel.map((p) => p.key));
  const zones = MASSAGE_ZONES.filter((z) => z.keys.some((k) => keys.includes(k)))
    .sort((a, b) => b.keys.some((k) => own.has(k)) - a.keys.some((k) => own.has(k)));
  const gun = zones.length
    ? `<div class="h3">${t('用按摩槍按它（點一下看怎麼按）')}</div><div class="chips">${zones.map((z) => `<button class="chip" data-act="mz-go" data-id="${z.id}">${esc(L(z.name))} · ${t('每邊 {time}', { time: secText(z.sec) })}</button>`).join('')}</div>`
    : sel.every((p) => p.sys === 'muscle') ? `<div class="h3">${t('用按摩槍按它')}</div><p class="hint">${t('按摩槍的 20 個按摩區沒有列這塊肌肉：太深、太小，或位置不適合用按摩槍的肌肉都沒有列。')}</p>` : '';
  return `<div class="info"><h3>${esc(title.name)}</h3><div class="en">${esc(title.alt)}</div></div>
    <div class="h3">${t('它參與哪些動作（點一下看示範）')}</div>
    ${moveList.length ? `<div class="chips">${moveList.map(({ m, role }) => `<button class="chip ${role}" data-act="info-motion" data-id="${m.id}">▶ ${esc(L(m.name))} · ${role === 'prime' ? t('主要') : t('幫忙')}</button>`).join('')}</div>`
      : `<p class="hint">${t('這塊肌肉不在 app 的 29 個關節動作示範裡。它的動作請看「說明」分頁的文字。')}</p>`}
    <div class="h3">${t('想練它，做這些最直接')}</div>
    ${prime || `<p class="hint">${t('動作庫裡沒有專門練它的動作。')}</p>`}
    ${assist ? `<div class="h3">${t('這些動作也會練到它')}</div>${assist}` : ''}
    ${stab ? `<div class="h3">${t('這些動作裡它負責穩定')}</div>${stab}` : ''}
    ${partners.syn.length ? `<div class="h3">${t('一起出力的夥伴（協同肌）')}</div><div class="chips">${list(partners.syn)}</div>` : ''}
    ${partners.ant.length ? `<div class="h3">${t('做相反動作的對手（拮抗肌）')}</div><div class="chips">${list(partners.ant)}</div>` : ''}
    <div class="h3">${t('怎麼伸展它（點一下看步驟）')}</div>
    ${stretchHtml(stretchesFor(keys))}
    ${gun}
    <p class="fine">${t('訓練動作是一般性的參考，不是個人化的運動處方。有傷或疼痛時請先給專業人員評估。')}</p>`;
}

function aboutHtml() {
  const parts = core.selectedParts();
  if (!parts.length) return `<p class="hint">${t('還沒選東西。在模型上點一塊肌肉或骨頭，這裡就會出現它的說明。')}</p>`;
  const keys = [...new Set(parts.map((p) => p.key))];
  const lead = t('簡單說：');
  if (keys.length === 2) {
    // Two different structures: compare them side by side.
    const [a, b] = keys, ta = core.text(a), tb = core.text(b);
    const soft = isSoft(app.byKey.get(a)[0]) && isSoft(app.byKey.get(b)[0]);
    const rows = soft
      ? [[t('起點'), 'o'], [t('止點'), 'i'], [t('動作'), 'a'], [t('神經支配'), 'n'], [t('血液供應'), 'b']]
      : [[t('簡單說：').replace(/[：:]\s*$/, ''), 'kid'], [t('重點'), 'd']];
    const cell = (tx, f) => esc(tx[f] || '—');
    return `<div class="compare"><table>
      <thead><tr><th></th><th>${esc(keyName(a))}<small>${esc(keyAlt(a))}</small></th><th>${esc(keyName(b))}<small>${esc(keyAlt(b))}</small></th></tr></thead>
      <tbody>${rows.map(([label, f]) => `<tr><th scope="row">${label}</th><td>${cell(ta, f)}</td><td>${cell(tb, f)}</td></tr>`).join('')}</tbody></table></div>
      <div class="grid2" style="margin:8px 0">${keys.map((k) => `<button class="btn" data-act="info-one" data-key="${esc(k)}">${esc(keyName(k))}</button>`).join('')}</div>
      ${soft ? `<button class="btn wide" data-act="attach" aria-pressed="${mode === 'attach'}">${icon('pin')}${mode === 'attach' ? t('關閉起點／止點') : t('在骨頭上顯示起點／止點')}</button>${mode === 'attach' ? attachLegend() : ''}` : ''}`;
  }
  if (keys.length > 1) {
    return `<p class="hint">${t('你選了 {n} 個構造。點名字看單一個的說明。', { n: parts.length })}</p>` +
      keys.map((k) => `<button class="card-btn" data-act="info-one" data-key="${esc(k)}"><b>${esc(keyName(k))}</b><em>${esc(keyAlt(k))}</em><small>${esc(core.text(k).kid || '')}</small></button>`).join('') +
      (parts.every(isSoft) ? `<button class="btn wide" data-act="attach" aria-pressed="${mode === 'attach'}">${icon('pin')}${mode === 'attach' ? t('關閉起點／止點') : t('在骨頭上顯示起點／止點')}</button>${mode === 'attach' ? attachLegend() : ''}` : '');
  }
  const p = parts[0], key = p.key, tx = core.text(key);
  const title = parts.length === 1 ? p.name : keyName(key);
  const alt = parts.length === 1 ? p.alt : keyAlt(key);
  const chips = [L(SYS[p.sys]), p.layer ? L(LAYER[p.layer]) : null, L(REGION[p.region]), parts.length > 1 ? t('左右兩側') : p.side === 'R' ? t('右側') : p.side === 'L' ? t('左側') : null]
    .filter(Boolean).map((c) => `<span class="chip">${esc(c)}</span>`).join('');
  const fact = (label, value, dot) => (value ? `<dt>${dot ? `<i style="background:var(--${dot})"></i>` : ''}${label}</dt><dd>${esc(value)}</dd>` : '');
  const facts = isSoft(p)
    ? `<dl class="facts">${fact(t('起點'), tx.o, 'origin')}${fact(t('止點'), tx.i, 'insert')}${fact(t('動作'), tx.a)}${fact(t('神經支配'), tx.n)}${fact(t('血液供應'), tx.b)}${fact(t('怎麼摸到它'), tx.p)}</dl>`
    : '';
  const fam = familyKeys(key);
  const both = app.byKey.get(key).length > 1;
  const note = store.get('notes', {})[key] || '';
  const actions = [
    both ? `<button class="btn" data-act="info-both">${parts.length > 1 ? t('只選右邊') : t('左右一起選')}</button>` : '',
    fam.length > 1 ? `<button class="btn" data-act="info-family" data-key="${esc(key)}">${t('選整塊肌肉（{n} 部分）', { n: fam.length })}</button>` : '',
    `<button class="btn" data-act="info-focus">${icon('target')}${t('靠近看')}</button>`,
    `<button class="btn" data-act="compare-start">${icon('multi')}${t('跟另一個比較')}</button>`,
  ].filter(Boolean).join('');
  return `<div class="info">
    <h3>${esc(title)}</h3>
    <div class="en">${esc(alt)}<button class="icon-btn" data-act="speak" data-text="${esc(getLang() === 'en' ? keyName(key) : keyAlt(key))}" aria-label="${t('唸出英文名稱')}" title="${t('唸出英文名稱')}">${icon('speak')}</button></div>
    <div class="chips">${chips}</div>
    ${tx.kid ? `<div class="kid" data-lead="${lead}">${esc(tx.kid)}</div>` : ''}
    ${facts}
    ${isSoft(p) ? `<button class="btn wide attach-btn" data-act="attach" aria-pressed="${mode === 'attach'}">${icon('pin')}${mode === 'attach' ? t('關閉起止點') : t('在骨頭上看起點／止點')}</button>${mode === 'attach' ? attachLegend() : ''}` : ''}
    ${isSoft(p) ? relatedHtml(p) : ''}
    ${p.info.np?.length ? suppliesHtml(p) : ''}
    ${isSoft(p) ? muscleTourButtons(key) : ''}
    ${isSoft(p) ? muscleLandmarksHtml(fam) : ''}
    ${p.sys === 'bone' ? landmarkHtml(key) : ''}
    ${tx.d ? `<div class="note">${esc(tx.d)}</div>` : ''}
    ${tx.c ? `<div class="note"><b>${t('臨床重點')}　</b>${esc(tx.c)}</div>` : ''}
    <div class="grid2" style="margin:10px 0">${actions}</div>
    <div class="h3">${t('我的筆記（只存在這台裝置）')}</div>
    <textarea data-act="note" data-key="${esc(key)}" placeholder="${t('例如：觸診位置、牽拉方式、上課重點…')}">${esc(note)}</textarea>
    <p class="fine">${t('模型編號')} ${parts.map((x) => x.id).join(', ')}</p>
  </div>`;
}
// Extra blocks on a muscle's card: same-nerve muscles, movements it does,
// helpers and opponents.
function relatedHtml(p) {
  const inf = p.info, key = p.key;
  let html = '';
  if (inf.nv?.length || inf.rt?.length) {
    html += `<div class="h3">${t('同一條神經管的肌肉（點一下全部亮起來）')}</div><div class="chips">` +
      (inf.nv || []).map((id) => `<button class="chip" data-act="nerve" data-id="${id}">${esc(L(nerveById(id).name))} · ${countKeys(nerveParts(id))}</button>`).join('') +
      (inf.rt || []).map((r) => `<button class="chip" data-act="root" data-id="${r}">${r}</button>`).join('') + '</div>';
  }
  // Ligaments and other passive tissue take part in no movement demo.
  if (p.sys === 'muscle' || motionRoles.has(key)) html += `<button class="btn wide" data-act="iview" data-v="train" style="margin-top:12px">${icon('motion')}${t('看它參與的動作和怎麼鍛鍊')}</button>`;
  return html;
}
// On a nerve's card: jump to the muscles it supplies.
function suppliesHtml(p) {
  const chips = p.info.np.filter((id) => nerveParts(id).length).map((id) =>
    `<button class="chip" data-act="nerve" data-id="${id}">${esc(L(nerveById(id).name))} · ${countKeys(nerveParts(id))}</button>`).join('');
  return chips ? `<div class="h3">${t('這條神經管的肌肉（點一下全部亮起來）')}</div><div class="chips">${chips}</div>` : '';
}
function attachLegend() {
  return `<div class="legend"><span><i style="background:var(--origin)"></i>${t('紅色＝起點')}</span><span><i style="background:var(--insert)"></i>${t('藍色＝止點')}</span><span><i style="background:var(--both)"></i>${t('紫色＝兩端都在這塊骨頭')}</span></div>
    <p class="fine">${t('顏色是用「肌肉離骨頭表面夠近的地方」自動算出來的，是大概位置；附在筋膜或其他肌肉上的部分不會顯示。')}</p>`;
}
function toggleAttach() {
  if (mode === 'attach') { setMode('normal'); render(); return; }
  const muscles = core.selectedParts().filter(isSoft);
  if (!muscles.length) return;
  setMode('normal');
  mode = 'attach';
  const ids = new Set(muscles.map((p) => p.id));
  app.state.overlay = (p) => {
    if (p.sys === 'skin') return { visible: false };
    if (isHard(p)) return { visible: true, opacity: 1 };
    if (isSoft(p)) return ids.has(p.id) ? { visible: true, opacity: 0.38 } : { visible: false };
    return { visible: false };
  };
  const n = attach.showAttachments(muscles);
  const total = n.o + n.i + n.b;
  toast(total ? t('在 {n} 塊骨頭上標出了附著位置', { n: total }) : t('這條肌肉沒有貼在骨頭上的部分（或模型上離骨頭太遠），所以沒有顏色'));
  const right = (list) => { const r = list.filter((p) => p.side !== 'L'); return r.length ? r : list; };
  const m = right(muscles), bones = right(attach.paintedBones());
  core.focusParts(m, outwardDir(m), { pad: bones.length ? 1.7 : 1.5 });
  render();
}

// ---------------------------------------------------------------- panel: tools

function savedViews() { return store.get('views', []); }
// X-ray, the section plane and the exploded view as a short text ("x,cy40f,e60";
// empty when all three are off), kept in saved views and share links so the
// picture comes back as it was. Views saved before this have none: all off.
function fxText() {
  const s = app.state, c = s.clip;
  return [s.xray ? 'x' : '', c.on ? `c${c.axis}${Math.round(c.pos * 100)}${c.flip ? 'f' : ''}` : '', s.explode > 0.001 ? `e${Math.round(s.explode * 100)}` : ''].filter(Boolean).join(',');
}
function applyFx(text) {
  const s = app.state;
  let xray = false, explode = 0;
  s.clip.on = false;
  for (const w of String(text || '').split(',')) {
    const m = /^c([xyz])(\d{1,3})(f?)$/.exec(w);
    if (w === 'x') xray = true;
    else if (m) Object.assign(s.clip, { on: true, axis: m[1], pos: Math.min(100, Number(m[2])) / 100, flip: !!m[3] });
    else if (/^e\d{1,3}$/.test(w)) explode = Math.min(100, Number(w.slice(1))) / 100;
  }
  s.xray = xray;
  if (Math.abs((s.explode || 0) - explode) > 0.001) core.setExplode(explode);
  core.refresh();
  syncFx();
}
function captureView(name) {
  const s = app.state;
  return {
    name, cam: core.cameraState(), groups: JSON.parse(JSON.stringify(s.groups)), side: s.side, fx: fxText(),
    hidden: app.parts.filter((p) => p.user === HIDDEN).map((p) => p.id),
    ghost: app.parts.filter((p) => p.user === GHOST).map((p) => p.id),
    sel: [...s.selection],
    region: s.regionOnly ? activeRegion : null,
  };
}
// "Only this region" as a saved view or a link had it (off when it had none).
function setRegionOnly(id) {
  const r = REGIONS.find((x) => x.id === id);
  if (r?.regions) { regionOnly = true; activeRegion = id; app.state.regionOnly = new Set(r.regions); }
  else { regionOnly = false; app.state.regionOnly = null; }
}
function applyView(v) {
  setMode('normal');
  core.pushUndo();
  const hidden = new Set(v.hidden), ghost = new Set(v.ghost);
  for (const p of app.parts) p.user = hidden.has(p.id) ? HIDDEN : ghost.has(p.id) ? GHOST : NORMAL;
  for (const id of Object.keys(app.state.groups)) if (v.groups[id]) Object.assign(app.state.groups[id], v.groups[id]);
  app.state.side = v.side || 'all'; setRegionOnly(v.region);
  core.select((v.sel || []).filter((id) => app.byId.has(id)));
  applyFx(v.fx);
  core.applyCameraState(v.cam);
  core.emit('groups');
}
// Each part's own state for a link (0 as it is, 1 faded, 2 hidden): two bits a
// part, with the number of parts in front so a link made with another version
// of the model is not misread. The parts are counted in the order of their
// ids: the model files arrive in any order, so the order of app.parts changes
// from one visit to the next.
let partOrder = null;
const orderedParts = () => (partOrder ||= [...app.parts].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)));
function partsText() {
  if (!app.parts.some((p) => p.user !== NORMAL)) return '';
  const list = orderedParts();
  const bytes = new Uint8Array(Math.ceil(list.length / 4));
  list.forEach((p, i) => { bytes[i >> 2] |= (p.user & 3) << ((i & 3) * 2); });
  return list.length + '.' + btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function applyParts(text) {
  const [n, b64] = String(text).split('.');
  const list = orderedParts();
  if (+n !== list.length || !b64) return;
  let raw; try { raw = atob(b64.replace(/-/g, '+').replace(/_/g, '/')); } catch { return; }
  list.forEach((p, i) => { const v = (raw.charCodeAt(i >> 2) >> ((i & 3) * 2)) & 3; p.user = v === HIDDEN ? HIDDEN : v === GHOST ? GHOST : NORMAL; });
}
function shareLink() {
  // While an exercise or a joint movement is running, the picture is that item.
  if (mode === 'exercise' && activeExercise) return itemLink('ex', activeExercise.id);
  if (mode === 'motion' && activeMotion) return itemLink('mo', activeMotion.id);
  const s = app.state, c = core.cameraState();
  const q = new URLSearchParams({
    g: GROUPS.map((x) => (s.groups[x.id].on ? 1 : 0)).join(''),
    c: [...c.p, ...c.t].map((n) => n.toFixed(3)).join(','),
    lang: getLang(),
  });
  if (s.selection.size) q.set('s', [...s.selection].slice(0, 30).join('.'));
  if (fxText()) q.set('fx', fxText());
  // What a saved view keeps too: layer opacity, one side only, hidden and faded parts, "only this region".
  if (GROUPS.some((x) => s.groups[x.id].op < 0.995)) q.set('o', GROUPS.map((x) => Math.round(s.groups[x.id].op * 100)).join('.'));
  if (s.side && s.side !== 'all') q.set('side', s.side);
  if (partsText()) q.set('p', partsText());
  if (s.regionOnly) q.set('r', activeRegion);
  return location.origin + location.pathname + '#' + q.toString();
}
// Link that opens one exercise or stretch directly (for a patient).
// A joint movement shown on the left side says so; the right side is what a link opens by default.
const itemLink = (type, id, who) => location.origin + location.pathname + '#' + new URLSearchParams({ [type]: id, ...(type === 'mo' && motionSide === 'L' && !motionBoth ? { side: 'L' } : {}), ...(type === 'mz' || type === 'mp' ? { who: who || massWho } : {}), lang: getLang() }).toString();
async function shareItem(type, id, name) {
  const url = itemLink(type, id);
  try {
    if (navigator.share) { await navigator.share({ title: name, url }); return; }
    await navigator.clipboard.writeText(url); toast(type === 'mz' ? t('連結已複製，對方打開就會看到這個按摩區') : type === 'mp' ? t('連結已複製，對方打開就會看到這幾個按摩區') : type === 'mo' ? t('連結已複製，傳給病人就能直接打開這個動作@mo') : type === 'st' ? t('連結已複製，傳給病人就能直接打開這個動作@st') : t('連結已複製，傳給病人就能直接打開這個動作'));
  } catch (err) {
    if (err?.name === 'AbortError') return;
    modal(`<h2>${esc(name)}</h2><p class="hint">${t('複製這個連結傳給病人：')}</p><input readonly value="${esc(url)}" style="width:100%;padding:8px;border-radius:8px;border:1px solid var(--line);background:var(--raise);color:var(--text)"><button class="btn primary wide" data-close style="margin-top:10px">${t('關閉')}</button>`);
  }
}

export function applyHash() {
  if (location.hash.length < 3) return false;
  const q = new URLSearchParams(location.hash.slice(1));
  if (q.get('ex') && exerciseById(q.get('ex'))) { actions.exercise({ dataset: { id: q.get('ex') } }); return true; }
  if (q.get('st') && STRETCHES.some((x) => x.id === q.get('st'))) { actions['sheet-open-stretch']({ dataset: { id: q.get('st') } }); return true; }
  if (q.get('mz') && zoneById(q.get('mz'))) {
    // The sender's wording (myself / a helper) for this visit only: the saved choice stays.
    if (['self', 'partner'].includes(q.get('who'))) massWho = q.get('who');
    massView = 'zones'; openZone = null; openTab('massage'); openMassZone(q.get('mz'));
    return true;
  }
  if (q.get('mp') && pickById(q.get('mp'))) {
    // A sore place or an activity: its zones listed and lit, in the sender's wording (for this visit).
    if (['self', 'partner'].includes(q.get('who'))) massWho = q.get('who');
    stopZoneTimer(); massView = 'sore'; massPick = null; openTab('massage'); actions.mpick({ dataset: { id: q.get('mp') } });
    return true;
  }
  // A view of the Massage tab (the installed app's shortcuts open the 5-day plan this way).
  if (MASS_VIEWS.includes(q.get('massage'))) {
    stopZoneTimer(); massView = q.get('massage'); openZone = null; openTab('massage');
    return true;
  }
  for (const cat of q.get('mo') ? MOTIONS : []) {
    const m = cat.items.find((x) => x.id === q.get('mo'));
    if (m) { motionView = 'joint'; motionSide = q.get('side') === 'L' ? 'L' : 'R'; startMotion(m, cat.both); openTab('motions'); return true; }
  }
  const g = q.get('g'), c = q.get('c'), s = q.get('s');
  if (g && g.length === GROUPS.length) GROUPS.forEach((x, i) => { app.state.groups[x.id].on = g[i] === '1'; });
  // Bring the selected parts into view first (an older link says nothing more),
  // then put side, opacity and each part's own state exactly as the link has them.
  const picked = s ? s.split('.').map((id) => app.byId.get(id)).filter(Boolean) : [];
  if (picked.length) core.reveal(picked);
  const o = (q.get('o') || '').split('.').map(Number);
  if (o.length === GROUPS.length && o.every((v) => v >= 0 && v <= 100)) GROUPS.forEach((x, i) => { app.state.groups[x.id].op = o[i] / 100; });
  if (['L', 'R'].includes(q.get('side'))) app.state.side = q.get('side');
  if (q.get('p')) applyParts(q.get('p'));
  if (q.get('r')) setRegionOnly(q.get('r'));
  core.refresh(); core.emit('groups');
  if (picked.length) core.select(picked.map((p) => p.id));
  if (q.get('fx')) applyFx(q.get('fx'));
  const n = c ? c.split(',').map(Number) : [];
  if (n.length === 6 && n.every(Number.isFinite)) { core.applyCameraState({ p: n.slice(0, 3), t: n.slice(3) }, 0); return true; }
  return false;
}

// Light when chosen here, otherwise whatever the device / host page uses.
function isLight() {
  const th = root.dataset.theme;
  return th ? th === 'light' : window.matchMedia('(prefers-color-scheme: light)').matches;
}

// ---------------------------------------------------------------- massage gun

// Four views: the basics, the zones, "where is it sore" and a 5-day plan.
// Each zone is written twice: for doing it yourself and for a helper.
// The massage view chosen last comes back on the next visit (someone doing the 5-day plan
// opens the tab on the plan, not on the basics again).
const MASS_VIEWS = ['how', 'zones', 'sore', 'plan'];
let massView = MASS_VIEWS.includes(store.get('massView', 'how')) ? store.get('massView', 'how') : 'how', massWho = store.get('massWho', 'self') === 'partner' ? 'partner' : 'self';
let openZone = null; // the zone whose card is open: its muscles are lit
let massPick = null; // picked row of "where is it sore" / "what have you just done"
const zoneById = (id) => MASSAGE_ZONES.find((z) => z.id === id);
const zoneParts = (ids) => [...new Set(ids.flatMap((id) => zoneById(id).keys))].flatMap((k) => app.byKey.get(k) || []);
const pickById = (id) => MASSAGE_PICKS.flatMap((g) => g.items).find((x) => x.id === id);
const HEAD_NAME = { ball: '圓球頭@use', flat: '平頭@use', soft: '軟頭@use', small: '小圓頭@use' };
const secText = (s) => (s % 60 ? t('{n} 秒', { n: s }) : t('{n} 分鐘', { n: s / 60 }));
const zoneTimeText = (z) => t('每邊約 {time}（運動前暖身只要約 30 秒），用{head}。左右兩邊都要按。', { time: secText(z.sec), head: t(HEAD_NAME[z.head]) });
const dayMinutes = (d) => Math.round(d.zones.reduce((n, id) => n + zoneById(id).sec, 0) * 2 / 60);
// The ticks of the plan start again every Monday.
function weekStart() { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
function massDone() { const d = store.get('massDone', null); return d && d.week === weekStart() && Array.isArray(d.days) ? d.days : []; }
// A countdown for the open zone: one side, a beep, the other side, two beeps.
// It runs on while the panel is closed (eyes on the muscle, not the screen)
// and stops when another zone, view or tab is opened.
let zoneTimer = null; // { id, side, left, end, paused, shown, tick, handle }; side 0 is the few seconds to get into position during a day's run; `end` is the clock time the side ends; `paused` is the time left (ms) while it is paused, else null
let zoneDone = null;  // the zone whose countdown has just finished
// A day of the plan in one go: { day, zones, at }. Each zone gets PREP_SEC to get
// into position, its two sides, then the next zone opens by itself; after the
// last one the day is ticked. Opening anything else, or "stop", ends the run.
let dayRun = null;
let planStretch = null; // the ticked day whose stretches are listed in the plan
let pickDone = null;    // { id, n }: the sore place or activity whose run has just finished
const PREP_SEC = 10;
let beepCtx = null, wakeLock = null;
// Spoken cues (off unless chosen): with a gun in one hand the screen is out of sight, and
// a beep says that something changed but not what. The phone's own voice says it.
let massVoice = store.get('massVoice', false) === true;
// The voice itself, not only the language: a phone without a Taiwan voice could read
// Chinese with any voice it has. Taiwan Mandarin first, then other Mandarin; never a
// Cantonese voice (yue, zh-HK) for this Mandarin text. English: US, then any English.
function pickVoice(voices, en) {
  const tag = (v) => String(v.lang || '').toLowerCase().replace(/_/g, '-');
  if (en) return voices.find((v) => tag(v) === 'en-us') || voices.find((v) => tag(v).startsWith('en')) || null;
  const mandarin = voices.filter((v) => /^(zh|cmn)\b/.test(tag(v)) && !/(yue|hk|mo)\b/.test(tag(v)));
  return mandarin.find((v) => /\b(tw|hant)\b/.test(tag(v))) || mandarin.find((v) => /\b(cn|hans)\b/.test(tag(v)) || tag(v) === 'zh' || tag(v) === 'cmn') || mandarin[0] || null;
}
// Whether the device has a voice for the language: null while the browser has not listed its voices.
function hasVoice() {
  try { const v = window.speechSynthesis?.getVoices?.() || []; return v.length ? !!pickVoice(v, getLang() === 'en') : null; } catch { return null; }
}
// Stop the voice mid-sentence: the countdown was stopped or paused by hand, or the cues were switched off.
function hush() { try { window.speechSynthesis?.cancel(); } catch { /* nothing to stop */ } }
function say(text) {
  if (!massVoice || !text) return;
  try {
    const s = window.speechSynthesis; if (!s) return;
    s.cancel();
    // A name's bracketed part is said as a pause and an aside ("Upper back, between the shoulder blades"),
    // not left to each voice to read the brackets its own way.
    const en = getLang() === 'en', spoken = text.replace(/\s*[（(]\s*/g, en ? ', ' : '，').replace(/\s*[）)]/g, '');
    const u = new SpeechSynthesisUtterance(spoken); u.lang = en ? 'en-US' : 'zh-TW';
    try { const v = pickVoice(s.getVoices?.() || [], en); if (v) u.voice = v; } catch { /* the browser's own choice */ }
    s.speak(u);
  } catch { /* no voice */ }
}
function beep(times) {
  try {
    for (let i = 0; i < times; i++) {
      const o = beepCtx.createOscillator(), g = beepCtx.createGain(), at = beepCtx.currentTime + i * 0.3;
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.25, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
      o.connect(g); g.connect(beepCtx.destination); o.start(at); o.stop(at + 0.24);
    }
  } catch { /* no sound on this device */ }
  try { navigator.vibrate?.(times > 2 ? [200, 120, 200, 120, 400] : times > 1 ? [200, 120, 200] : 200); } catch { /* no vibration */ }
}
function stopZoneTimer() {
  if (!zoneTimer) return;
  clearInterval(zoneTimer.handle); zoneTimer = null; dayRun = null;
  if (massVoice) hush(); // a cue still being said stops with the countdown (the next one is said after this)
  try { wakeLock?.release(); } catch { /* ignore */ }
  wakeLock = null;
}
const timerText = (z) => {
  const tm = zoneTimer;
  if (tm?.id !== z.id) return zoneDone === z.id ? t('兩邊都按完了。') : t('每邊 {time}。時間到會嗶一聲，提醒你換邊。', { time: secText(z.sec) });
  const now = tm.paused != null
    ? (tm.side ? t('已暫停：第 {side} 邊還剩 {n} 秒', { side: tm.side, n: tm.left }) : t('已暫停：擺姿勢還剩 {n} 秒', { n: tm.left }))
    : (tm.side ? t('第 {side} 邊：剩 {n} 秒', { side: tm.side, n: tm.left }) : t('擺好姿勢，{n} 秒後開始', { n: tm.left }));
  return now + (dayRun ? t(dayRun.sec ? '（運動前，第 {i} 區，共 {n} 區）' : '（第 {i} 區，共 {n} 區）', { i: dayRun.at + 1, n: dayRun.zones.length }) : '');
};
// The big number is grey while nothing is being massaged: getting into position, or paused.
const countClass = (tm) => (tm.side && tm.paused == null ? '' : 'prep');
// The screen stays on while it counts. A browser drops the lock whenever the page
// is hidden, so it is asked for again on coming back.
function holdScreen() {
  try {
    navigator.wakeLock?.request('screen').then((l) => {
      if (!zoneTimer || zoneTimer.paused != null) { l.release(); return; }
      try { wakeLock?.release(); } catch { /* ignore */ }
      wakeLock = l;
    }).catch(() => {});
  } catch { /* ignore */ }
}
function startZoneTimer(id, run = null) {
  const z = zoneById(id);
  stopZoneTimer(); zoneDone = null; dayRun = run;
  // Sound has to be unlocked by the press itself (the voice too: the first zone of a run says where to be).
  try { beepCtx ||= new (window.AudioContext || window.webkitAudioContext)(); beepCtx.resume?.(); } catch { /* no sound */ }
  // (one zone timed alone starts on side 1 at once; a run first gives 10 seconds to get into position)
  if (!run || run.at === 0) say(run ? t('擺好姿勢：{name}', { name: L(z.name) }) : t('開始：{name}', { name: L(z.name) }));
  holdScreen();
  // It counts by the clock, not by ticks: a browser stops the ticks while the screen
  // is off or another app is in front, and the time on the muscle has passed all the
  // same. Back on the page, an overdue phase ends at once and the next starts from now.
  const unit = globalThis.__bdTickMs || 1000; // the smoke test shortens the second
  const phase = (side, secs) => { const tm = zoneTimer; tm.side = side; tm.left = secs; tm.end = Date.now() + secs * unit; };
  const tick = () => {
    const tm = zoneTimer;
    if (!tm || openZone !== tm.id || (tab && tab !== 'massage')) { stopZoneTimer(); if (tab === 'massage') render(); return; }
    if (tm.paused == null) tm.left = Math.max(0, Math.ceil((tm.end - Date.now()) / unit));
    if (tm.paused == null && tm.left <= 0) {
      if (tm.side === 0) { phase(1, run?.sec || z.sec); beep(1); const msg = t('開始：{name}', { name: L(z.name) }); toast(msg); announce(msg); say(msg); }
      else if (tm.side === 1) { phase(2, run?.sec || z.sec); beep(1); toast(t('換另一邊')); announce(t('換另一邊')); say(t('換另一邊')); }
      else if (dayRun && dayRun.at + 1 < dayRun.zones.length) {
        // The day goes on: the next zone opens (its muscles light up) and gets its own countdown.
        const next = { ...dayRun, at: dayRun.at + 1 }, nextId = next.zones[next.at];
        const msg = t('下一區：{name}', { name: L(zoneById(nextId).name) });
        beep(2); toast(msg); announce(msg);
        // Pause or Skip had the keyboard focus: it is on the same button of the new zone afterwards.
        const held = sheetBody.contains(document.activeElement) ? document.activeElement.dataset.act : '';
        openMassZone(nextId); startZoneTimer(nextId, next); render();
        say(msg); // after the old countdown has stopped, which silences the voice
        if (held === 'mz-skip' || held === 'mz-pause') sheetBody.querySelector(`[data-act="${held}"]`)?.focus({ preventScroll: true });
        return;
      } else {
        const run = dayRun;
        let msg = t('{name}：兩邊都按完了', { name: L(z.name) });
        if (run?.day != null) {
          const days = massDone();
          if (!days.includes(run.day)) store.set('massDone', { week: weekStart(), days: [...days, run.day].sort() });
          msg = t('第 {n} 天全部按完了，已經打勾。', { n: run.day + 1 });
        } else if (run) msg = t('{name}：{n} 區都按完了。', { name: L(pickById(run.pick).name), n: run.zones.length });
        stopZoneTimer(); zoneDone = id; beep(run ? 3 : 2); toast(msg); announce(msg); say(msg);
        // A day's run is over: the last zone closes and the panel shows the day's tick with
        // the day's stretches listed under it (on a phone the open zone hid the tick).
        const plan = run?.day != null && tab === 'massage' && massView === 'plan';
        if (plan) { openZone = null; planStretch = run.day; openStretch = null; }
        // The run of a sore place is over: back to the top, where its zones are listed, all of
        // them lit again as when the place was chosen, with the stretches for the zones just treated.
        const sore = run?.pick && tab === 'massage' && massView === 'sore' && massPick === run.pick;
        if (sore) { openZone = null; openStretch = null; pickDone = { id: run.pick, n: run.zones.length, zones: run.zones, before: !!run.sec }; lightPick(run.pick); }
        render();
        if (plan) sheetBody.querySelector(`[data-act="mdone"][data-i="${run.day}"]`)?.scrollIntoView({ block: 'center' });
        if (sore) sheetBody.scrollTop = 0;
        return;
      }
    }
    const text = timerText(z);
    if (text === tm.shown) return;
    tm.shown = text;
    const o = $('#zone-timer'); if (o) o.textContent = text;
    // The seconds again as a big number: the phone is usually an arm's length away.
    const c = $('#zone-count'); if (c) { c.textContent = tm.left; c.className = countClass(tm); }
  };
  // Several looks a second, so the number changes on time; the text is only touched when it changes.
  zoneTimer = { id, side: 0, left: 0, end: 0, paused: null, shown: '', tick, handle: setInterval(tick, Math.min(unit, 250)) };
  phase(run ? 0 : 1, run ? PREP_SEC : z.sec);
}
// Pause keeps the time left on this side and stops counting (the phone rings, the
// gun needs another head); the same button goes on from there. A day's run stays
// where it is. The screen may go dark while it waits.
function pauseZoneTimer() {
  const tm = zoneTimer; if (!tm) return;
  if (tm.paused == null) {
    tm.paused = Math.max(0, tm.end - Date.now());
    if (massVoice) hush();
    try { wakeLock?.release(); } catch { /* ignore */ }
    wakeLock = null;
  } else {
    tm.end = Date.now() + tm.paused; tm.paused = null;
    try { beepCtx?.resume?.(); } catch { /* no sound */ }
    holdScreen();
  }
  tm.tick();
}
// A day's run: leave this zone now (too sore today, done already) and go on with the
// next one. On the last zone this ends the day, which is ticked as usual.
function skipZone() {
  const tm = zoneTimer; if (!tm || !dayRun) return;
  tm.paused = null; tm.side = 2; tm.end = Date.now();
  tm.tick();
}
// Back from another app or a dark screen: look at the clock at once.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && zoneTimer) { if (zoneTimer.paused == null) holdScreen(); zoneTimer.tick(); } });
// The zones of a day's run: on your own, the ones out of reach are left out.
const runZones = (d) => d.zones.filter((id) => !(massWho === 'self' && zoneById(id).reach === 'no'));
function openMassZone(id) {
  openZone = openZone === id ? null : id;
  stopZoneTimer(); zoneDone = null;
  openStretch = null; openVideo = null;
  if (openZone) {
    const parts = zoneParts([id]), view = MASSAGE_VIEWS[id];
    spotlight(parts); rememberRecent('mz:' + id);
    // A zone the automatic view cannot show (the sole from below, the lower back from behind) names its own.
    if (view) { const f = parts.filter((p) => p.side !== 'L'); core.focusParts(f.length ? f : parts, new THREE.Vector3(...view).normalize(), { pad: 1.9 }); }
  }
  render();
  if (openZone) sheetBody.querySelector('.zone.open')?.scrollIntoView({ block: 'start' });
}
function zoneBody(z, next) {
  const partner = massWho === 'partner';
  const fams = new Map();
  for (const k of z.keys) { const b = familyBase(k); if (!fams.has(b)) fams.set(b, []); fams.get(b).push(k); }
  const names = [...fams.values()].map((ks) => (ks.length > 1 ? familyName(ks)?.name : null) || keyName(ks[0]));
  const sts = z.st.map((id) => STRETCHES.find((s) => s.id === id)).filter(Boolean);
  const exs = z.ex.map(exerciseById).filter(Boolean);
  return `<div class="zone-body">
    <div class="kid" data-lead="${t('在哪裡：')}">${esc(L(z.where))}</div>
    <div class="chips" style="margin:-2px 0 8px">${names.map((n) => `<span class="chip">${esc(n)}</span>`).join('')}</div>
    <ol class="steps">
      <li><b>${partner ? t('姿勢（別人幫忙）') : t('姿勢（自己按）')}</b>${t('：')}${esc(L(partner ? z.partner : z.self))}</li>
      <li><b>${t('怎麼走')}</b>${t('：')}${esc(L(z.path))}</li>
      <li><b>${t('按多久')}</b>${t('：')}${zoneTimeText(z)}</li>
    </ol>
    <div class="note"><b>${t('避開')}　</b>${esc(L(z.avoid))}</div>
    <div class="ztimer${zoneTimer?.id === z.id ? ' on' : ''}"><button class="btn${zoneTimer?.id === z.id ? '' : ' primary'}" data-act="mz-timer" data-id="${z.id}">${zoneTimer?.id === z.id ? t('停止計時') : t('開始計時')}</button>${zoneTimer?.id === z.id ? `<button class="btn${zoneTimer.paused != null ? ' primary' : ''}" data-act="mz-pause">${zoneTimer.paused != null ? t('繼續計時') : t('暫停')}</button>${dayRun ? `<button class="btn" data-act="mz-skip">${t('跳過')}</button>` : ''}<b id="zone-count" class="${countClass(zoneTimer)}" aria-hidden="true">${zoneTimer.left}</b>` : ''}<span id="zone-timer" role="timer">${timerText(z)}</span></div>
    <div class="h3">${t('按完接著伸展')}</div>${stretchHtml(sts)}
    <div class="h3">${t('練這裡的動作（點一下看示範）')}</div>${exs.map((ex) => exerciseCard(ex)).join('')}
    ${sheetBtn('mz', z.id).replace('margin:8px 0', 'margin:10px 0 0')}
    ${shareItemBtn('mz', z.id).replace('margin:0 0 8px', 'margin:6px 0 0')}
    ${next ? `<button class="btn wide" data-act="mz" data-id="${next.id}" style="margin-top:6px">${t('下一區：{name}', { name: esc(L(next.name)) })}</button>` : ''}
  </div>`;
}
// One zone as a row that opens in place. `first` marks the one to start with.
function zoneCard(z, { first = false, next = null } = {}) {
  const open = openZone === z.id, other = getLang() === 'en' ? 0 : 1;
  const reach = massWho === 'self' && z.reach !== 'easy' ? (z.reach === 'no' ? t('自己按不到') : t('自己比較難按到')) : t('每邊 {time}', { time: secText(z.sec) });
  return `<div class="zone${open ? ' open' : ''}"><button class="card-btn${first ? ' role-prime' : ''}" data-act="mz" data-id="${z.id}" aria-expanded="${open}"><b>${esc(L(z.name))}</b><em>${reach}</em><small>${first ? t('先按這裡') + ' · ' : ''}${esc(z.name[other])}</small></button>${open ? zoneBody(z, next) : ''}</div>`;
}
// The 5-day plan on paper: one row per zone (time for one side, head, what to
// keep off) and four weeks of tick boxes per day. Positions and paths stay in
// the app; the sheet is the thing on the fridge door.
const HEAD_CELL = { ball: '圓球頭@cell', flat: '平頭@cell', soft: '軟頭@cell', small: '小圓頭@cell' };
function planData() {
  return MASSAGE_DAYS.map((d, i) => ({
    title: `${t('第 {n} 天', { n: i + 1 })}　${L(d.area)}`, minutes: t('約 {n} 分鐘', { n: dayMinutes(d) }),
    stretches: dayStretches(d).map((x) => L(x.name)),
    zones: d.zones.map((id) => {
      const z = zoneById(id);
      return { name: L(z.name), time: secText(z.sec), head: t(HEAD_CELL[z.head]), avoid: L(z.avoid), far: massWho === 'self' && z.reach === 'no' };
    }),
  }));
}
const planTitle = () => `${t('按摩槍五天計畫')}${massWho === 'partner' ? t('（別人幫忙）') : t('（自己按）')}`;
const PLAN_LEAD = ['一天按一組，五天按完全身，另外兩天休息。', '寫的時間是一邊的時間，左右兩邊都要按。', '先開最低速，讓按摩槍浮在肌肉上慢慢移動；感覺是舒服的酸，10 分裡不超過 6 分。會刺痛、會麻就停。'];
function printPlan() {
  const box = $('#print-sheet'), weeks = [1, 2, 3, 4];
  box.innerHTML = `<h1 class="ps-h1">${esc(planTitle())}</h1><p class="ps-date">${esc(new Date().toLocaleDateString(getLang() === 'en' ? 'en' : 'zh-TW'))}</p>
    <p class="ps-lead">${PLAN_LEAD.map((x) => t(x)).join(' ')}</p>
    <table class="ps-plan"><thead><tr><th>${t('按摩區')}</th><th>${t('每邊@col')}</th><th>${t('按摩頭@col')}</th><th>${t('避開')}</th></tr></thead>` +
    planData().map((d) => `<tbody><tr class="ps-day"><th colspan="3">${esc(d.title)}　·　${d.minutes}</th><td>${t('按完打勾，第幾週：')}${weeks.map((w) => `<span class="ps-box">${w}</span>`).join('')}</td></tr>` +
      d.zones.map((z) => `<tr><td>${esc(z.name)}${z.far ? `<small>${t('自己按不到，請人幫忙')}</small>` : ''}</td><td>${z.time}</td><td>${z.head}</td><td>${esc(z.avoid)}</td></tr>`).join('') +
      `<tr class="ps-st"><td colspan="4"><b>${t('按完接著伸展')}${t('：')}</b>${esc(d.stretches.join(t('、')))}</td></tr></tbody>`).join('') +
    `</table><p class="ps-never"><b>${t('這些地方不要按')}${t('：')}</b>${MASSAGE_HOW.never.map((x) => esc(L(x))).join(t('；'))}${t('。')}</p>
    <p class="ps-foot">${esc(t('姿勢和路線請看：{url}', { url: siteLink() }))}<br>${t('這些是一般的保健建議，不是治療。會痛、會麻，或不確定能不能按，請先問醫師或物理治療師。')}</p>`;
  window.print();
}
function planText() {
  const lines = [planTitle(), new Date().toLocaleDateString(getLang() === 'en' ? 'en' : 'zh-TW'), '', PLAN_LEAD.map((x) => t(x)).join(' '), ''];
  for (const d of planData()) {
    lines.push(`${d.title}　·　${d.minutes}`);
    for (const z of d.zones) lines.push(`   [ ] ${z.name}${t('：')}${t('每邊 {time}', { time: z.time })}${t('，')}${z.head}${z.far ? `${t('，')}${t('自己按不到，請人幫忙')}` : ''}`, `       ${t('避開')}${t('：')}${z.avoid}`);
    lines.push(`   ${t('按完接著伸展')}${t('：')}${d.stretches.join(t('、'))}`, '');
  }
  lines.push(`${t('這些地方不要按')}${t('：')}${MASSAGE_HOW.never.map((x) => L(x)).join(t('；'))}${t('。')}`, '');
  if (!window.claude) lines.push(t('姿勢和路線請看：{url}', { url: siteLink() }));
  lines.push(t('這些是一般的保健建議，不是治療。會痛、會麻，或不確定能不能按，請先問醫師或物理治療師。'));
  return lines.join('\n');
}
function massageHowHtml() {
  const H = MASSAGE_HOW, li = (xs) => xs.map((x) => `<li>${esc(L(x))}</li>`).join('');
  return `<p class="hint">${t('按摩槍用很快的小敲打讓肌肉放鬆。先看這六步，再到「按哪裡」看每個地方怎麼按。')}</p>
    <ol class="steps">${li(H.steps)}</ol>
    <div class="h3">${massWho === 'partner' ? t('別人幫忙按的時候') : t('自己按的時候')}</div>
    <ul class="steps">${li(H[massWho])}</ul>
    <div class="h3">${t('搭配運動')}</div>
    ${H.when.map(([k, v]) => `<div class="note level"><b>${esc(L(k))}　</b>${esc(L(v))}</div>`).join('')}
    <button class="btn wide" style="margin:2px 0 8px" data-act="mz-before">${t('▶ 選一種運動來計時（運動前每邊 30 秒）')}</button>
    <div class="h3">${t('按摩頭怎麼選')}</div>
    <ul class="steps">${H.heads.map(([k, v]) => `<li><b>${esc(L(k))}</b>${t('：')}${esc(L(v))}</li>`).join('')}</ul>
    <div class="h3">${t('這些地方不要按')}</div>
    <ul class="steps">${li(H.never)}</ul>
    <div class="h3">${t('有這些情況，先問醫師再用')}</div>
    <ul class="steps">${li(H.ask)}</ul>`;
}
// A sore place or an activity: every zone lit, seen from the side of the one to
// start with. Where that zone names a direction of its own (the sole, from below),
// from halfway to it: the first zone shows and the others stay in sight.
function lightPick(id) {
  const zones = pickById(id).zones, all = zoneParts(zones), own = MASSAGE_VIEWS[zones[0]];
  spotlight(all);
  const dir = outwardDir(zoneParts([zones[0]]));
  if (own) dir.add(new THREE.Vector3(...own).normalize()).normalize();
  // On a phone the search box and the selection bar cover the top and the bottom of the picture: leave more room.
  core.focusParts(all, dir, { pad: desktop.matches ? 1.35 : 1.7 });
}
// During a day's run nobody reaches the stretches listed in each zone, and afterwards
// they are folded away in the zone cards. A ticked day lists them once, under its tick.
// Not while a zone is open: its card shows its own stretches, and a stretch card must
// not be in the panel twice (one id, one open card).
const dayStretches = (d) => [...new Set(d.zones.flatMap((id) => zoneById(id).st))].map((id) => STRETCHES.find((x) => x.id === id)).filter(Boolean);
function dayStretchHtml(d, i, ok) {
  if (!ok || openZone) return '';
  const sts = dayStretches(d), open = planStretch === i;
  return `<button class="btn wide" style="margin-top:6px" data-act="mday-st" data-i="${i}" aria-expanded="${open}">${t('接著伸展：這一天的 {n} 個伸展', { n: sts.length })}</button>` +
    (open ? `<div class="day-st" style="margin-top:8px">${stretchHtml(sts)}</div>` : '');
}
function massageHtml() {
  const who = `<div class="who"><span id="who-l">${t('誰來按')}</span><div class="seg" role="group" aria-labelledby="who-l">${[['self', t('自己按')], ['partner', t('別人幫忙按')]].map(([v, label]) => `<button data-act="mwho" data-v="${v}" aria-pressed="${massWho === v}">${label}</button>`).join('')}</div></div>`;
  const seg = `<div class="seg" style="margin-bottom:10px">${[['how', t('怎麼用')], ['zones', t('按哪裡')], ['sore', t('哪裡酸')], ['plan', t('五天計畫')]].map(([v, label]) => `<button data-act="mzview" data-v="${v}" aria-pressed="${massView === v}">${label}</button>`).join('')}</div>`;
  const fine = `<p class="fine">${t('這些是一般的保健建議，不是治療。會痛、會麻，或不確定能不能按，請先問醫師或物理治療師。')}</p>`;
  // Spoken cues, for the three views that time zones.
  const voice = `<div class="opt" style="margin:-2px 0 10px"><div class="txt"><b>${t('語音提示')}</b><small>${t('計時的時候說出「開始」「換另一邊」「下一區」（用手機內建的語音）')}</small></div><button class="switch" role="switch" aria-checked="${massVoice}" aria-label="${esc(t('語音提示'))}" data-act="mvoice"></button></div>`;
  if (massView === 'zones') {
    return who + seg + voice + `<p class="hint">${t('全身分成 20 區。點一區，那裡的肌肉會亮起來，並告訴你姿勢、怎麼走、按多久、要避開哪裡。')}</p>` +
      MASSAGE_DAYS.map((d) => `<div class="h3">${esc(L(d.area))}</div>` + d.zones.map((id) => zoneCard(zoneById(id))).join('')).join('') + fine;
  }
  if (massView === 'sore') {
    const p = massPick && pickById(massPick);
    // The listed zones can be timed one after another, like a day of the plan (no tick at the end).
    // While it runs, the count is the run's own: switching "who" midway does not change the zones being timed.
    const running = !!p && dayRun?.pick === p.id && !!zoneTimer, run = running ? dayRun.zones : p ? runZones(p) : [];
    // An activity is also what you would treat just before it: about 30 seconds a side (the basics), then the warm-up.
    // Not a day at a desk: that is no exercise to warm up for.
    const activity = !!p && p.id !== 'desk' && MASSAGE_PICKS.find((g) => g.id === 'after')?.items.some((x) => x.id === p.id);
    const runBtn = run.length < 2 ? '' : `<button class="btn wide${running ? '' : ' primary'}" style="margin-bottom:8px" data-act="mpick-run" aria-pressed="${running}">${running ? t('停止這 {n} 區的計時', { n: run.length }) : t('▶ 這 {n} 區一區接一區自動計時', { n: run.length })}</button>` +
      (activity && !running ? `<button class="btn wide" style="margin-bottom:8px" data-act="mpick-run" data-before="1">${t('▶ 運動前快速版：每邊 30 秒，約 {n} 分鐘', { n: Math.round(run.length * (10 + 60) / 60) })}</button>` : '') +
      (run.length < p.zones.length ? `<p class="hint" style="margin-top:-2px">${t('自己按的時候會跳過按不到的區。')}</p>` : '') +
      // after a run: a line that says so and the stretches of the zones just treated
      // (not while a zone is open: its card shows its own, and no stretch card may be there twice)
      // (after the short run before exercise: no stretches, the warm-up comes next, as the basics say)
      (pickDone?.id === p.id && !running ? (pickDone.before ? `<p class="hint" style="margin-top:-2px">${t('✓ {n} 區都按完了，接著做動態熱身。', { n: pickDone.n })}</p>`
        : `<p class="hint" style="margin-top:-2px">${t('✓ {n} 區都按完了。', { n: pickDone.n })}</p>` +
        (openZone ? '' : `<div class="h3" style="margin-top:6px">${t('按完接著伸展')}</div><div class="day-st" style="margin-bottom:12px">${stretchHtml(dayStretches(pickDone))}</div>`)) : '');
    const result = !p ? '' : `<div class="kid" data-lead="${esc(L(p.name))}${t('：')}">${esc(p.tip ? L(p.tip) : t('運動後每一區按 1 到 2 分鐘；運動前想用的話，每一區 30 秒就好。'))}</div>
      ${runBtn}
      ${p.zones.map((id, i) => zoneCard(zoneById(id), { first: i === 0 })).join('')}
      ${pickSheetBtn(p)}
      ${shareItemBtn('mp', p.id).replace('margin:0 0 8px', 'margin:6px 0 10px')}
      <div class="note"><b>${t('先不要按')}　</b>${t('刺痛、紅腫發熱、會麻或沒力、跌倒或受傷之後才開始痛、晚上痛到醒過來：這些不是按摩能處理的，請先給醫師或物理治療師看。')}</div>`;
    return who + seg + voice + `<p class="hint">${t('選一個酸的地方，或一種運動（剛做完或準備要做），就會列出建議按的部位。第一個先按，後面是附近一起按會更好的地方。')}</p>` + result +
      MASSAGE_PICKS.map((g) => `<div class="h3">${esc(L(g.cat))}</div><div class="chips">${g.items.map((x) => `<button class="chip" data-act="mpick" data-id="${x.id}" aria-pressed="${massPick === x.id}">${esc(L(x.name))}</button>`).join('')}</div>`).join('') + fine;
  }
  if (massView === 'plan') {
    const done = massDone(), nextDay = MASSAGE_DAYS.findIndex((_, i) => !done.includes(i));
    const status = nextDay < 0 ? t('這一週五天都按完了，剩下的日子讓身體休息。') : t('這一週按完 {n} / 5 天。接下來：第 {d} 天。', { n: done.length, d: nextDay + 1 });
    return who + seg + voice + `<p class="hint">${t('一週五天、每天一組，五天按完全身，另外兩天休息。寫的時間是一邊的時間，左右兩邊都要按。')}</p>
      <p class="hint">${t('按「開始第 N 天」會一區接一區自動計時：每一區先給 10 秒擺姿勢，嗶一聲開始，再嗶一聲換邊，嗶兩聲換下一區，全部按完嗶三聲並自動打勾。')}${massWho === 'self' ? t('自己按的時候會跳過按不到的區。') : ''}${t('計時中可以按「暫停」，或按「跳過」直接換下一區。')}</p>
      <div class="kid" data-lead="${t('進度：')}">${status}</div>` +
      // The next day can be several screens down on a phone: a button takes you to it.
      (nextDay > 0 ? `<button class="btn wide" style="margin-bottom:8px" data-act="mday-go" data-i="${nextDay}">${t('↓ 跳到第 {d} 天', { d: nextDay + 1 })}</button>` : '') +
      MASSAGE_DAYS.map((d, i) => {
        const ok = done.includes(i);
        const running = dayRun?.day === i && !!zoneTimer;
        return `<div class="h3">${ok ? '✓ ' : ''}${t('第 {n} 天', { n: i + 1 })}　${esc(L(d.area))}　·　${t('約 {n} 分鐘', { n: dayMinutes(d) })}</div>
          <button class="btn wide${running ? '' : ' primary'}" style="margin-bottom:8px" data-act="mday-run" data-i="${i}" aria-pressed="${running}">${running ? t('停止第 {n} 天的計時', { n: i + 1 }) : t('▶ 開始第 {n} 天：一區接一區自動計時', { n: i + 1 })}</button>` +
          d.zones.map((id, j) => zoneCard(zoneById(id), { next: d.zones[j + 1] ? zoneById(d.zones[j + 1]) : null })).join('') +
          `<button class="btn wide" data-act="mdone" data-i="${i}" aria-pressed="${ok}">${ok ? t('✓ 第 {n} 天按完了（再點一下取消）', { n: i + 1 }) : t('第 {n} 天按完了', { n: i + 1 })}</button>` + dayStretchHtml(d, i, ok);
      }).join('') + `<p class="fine">${t('打勾的紀錄只存在這台裝置上，每個星期一會重新開始。')}</p>
        <div class="h3">${t('帶著走')}</div>
        <p class="hint">${t('整份計畫印成一張表：每一區按多久、用哪個頭、要避開哪裡、每天按完接著做的伸展，還有四個星期的打勾格。')}</p>
        <div class="grid2">${window.claude ? '' : `<button class="btn" data-act="plan-print">${icon('help')}${t('列印這張計畫')}</button>`}<button class="btn" data-act="plan-copy">${icon('share')}${t('複製文字')}</button></div>` + fine;
  }
  return who + seg + massageHowHtml() + fine;
}

function toolsHtml() {
  const s = app.state, c = s.clip;
  const sw = (act, on, label) => `<button class="switch" role="switch" aria-checked="${on}" aria-label="${esc(label)}" data-act="${act}"></button>`;
  const opt = (act, on, title, sub) => `<div class="opt"><div class="txt"><b>${title}</b><small>${sub}</small></div>${sw(act, on, title)}</div>`;
  const views = savedViews();
  const notes = Object.entries(store.get('notes', {})).filter(([k, v]) => v && app.info[k]);
  return `
    <div class="h3" style="margin-top:4px">語言 · Language</div>
    <div class="seg">${[['zh', '繁體中文'], ['en', 'English']].map(([v, label]) => `<button data-act="lang" data-v="${v}" aria-pressed="${getLang() === v}">${label}</button>`).join('')}</div>

    <div class="h3">${t('最近新增')}</div>
    ${(newOpen ? NEW_THINGS : NEW_THINGS.slice(0, 2)).map(([id, title, sub]) => `<button class="card-btn" data-act="new-go" data-id="${id}"><b>${t(title)}</b><small>${t(sub)}</small></button>`).join('')}
    <button class="btn wide" data-act="new-toggle" aria-expanded="${newOpen}">${newOpen ? t('收起') : t('全部顯示（{n} 項）', { n: NEW_THINGS.length })}</button>

    <div class="h3">${t('顯示')}</div>
    ${opt('xray', s.xray, t('X 光模式'), t('全部變成半透明，一次看穿裡面'))}
    ${opt('labels', s.labels, t('名稱標籤'), t('選到的構造旁邊顯示名字'))}
    ${opt('autorotate', app.controls.autoRotate, t('自動旋轉'), t('模型自己慢慢轉'))}
    ${opt('theme', isLight(), t('淺色背景'), t('白天或投影時比較清楚'))}

    <div class="h3">${t('切開來看（切面）')}</div>
    <div class="opt"><div class="txt"><b>${t('打開切面')}</b><small>${t('像切蛋糕一樣把身體切開，看裡面一層一層')}</small></div>${sw('clip-on', c.on, t('打開切面'))}</div>
    <div ${c.on ? '' : 'style="opacity:.4;pointer-events:none"'}>
      <div class="seg" style="margin:8px 0">${[['x', t('左右切')], ['y', t('上下切')], ['z', t('前後切')]].map(([v, label]) => `<button data-act="clip-axis" data-v="${v}" aria-pressed="${c.axis === v}">${label}</button>`).join('')}</div>
      <input type="range" min="0" max="100" value="${Math.round(c.pos * 100)}" data-act="clip-pos" aria-label="${t('切面位置')}">
      <button class="btn wide" data-act="clip-flip">${t('換看另一邊')}</button>
    </div>

    <div class="h3">${t('分解圖（把零件散開）')}</div>
    <input type="range" min="0" max="100" value="${Math.round(s.explode * 100)}" data-act="explode" aria-label="${t('分解程度')}">

    <div class="h3">${t('居家運動單')}（${sheetItems().length}）</div>
    ${sheetItems().length ? sheetItems().map((x, i) => { const def = x.type === 'ex' ? exerciseById(x.id) : x.type === 'mz' ? zoneById(x.id) : STRETCHES.find((s) => s.id === x.id); return def ? `<div class="saved"><button data-act="${x.type === 'ex' ? 'exercise' : x.type === 'mz' ? 'mz-go' : 'sheet-open-stretch'}" data-id="${x.id}"${x.type === 'mz' ? ` data-who="${x.who === 'partner' ? 'partner' : 'self'}"` : ''}>${i + 1}. ${x.type === 'mz' ? t('按摩槍') + t('：') : ''}${esc(L(def.name))}${x.type === 'mz' ? (x.who === 'partner' ? t('（別人幫忙）') : t('（自己按）')) : ''}</button><button class="icon-btn" data-act="sheet-toggle" data-type="${x.type}" data-id="${x.id}" aria-label="${t('刪除')}">${icon('x')}</button></div>` : ''; }).join('')
      + `<div class="grid2" style="margin-top:6px">${window.claude ? '' : `<button class="btn" data-act="sheet-print">${icon('help')}${t('列印')}</button>`}<button class="btn" data-act="sheet-copy">${icon('share')}${t('複製文字')}</button></div>`
      : `<p class="hint">${t('在訓練動作、伸展或按摩區的說明裡按「加入居家運動單」，就可以把它們整理成一張單子列印或複製給病人。')}</p>`}

    <div class="h3">${t('儲存與分享')}</div>
    <div class="grid3">
      <button class="btn" data-act="shot">${icon('camera')}${t('截圖')}</button>
      ${window.claude ? '' : `<button class="btn" data-act="share">${icon('share')}${t('分享')}</button>`}
      <button class="btn" data-act="save-view">${icon('bookmark')}${t('存畫面')}</button>
    </div>
    ${views.length ? `<div class="h3">${t('我存的畫面')}</div>` + views.map((v, i) => `<div class="saved"><button data-act="load-view" data-i="${i}">${esc(v.name)}</button><button class="icon-btn" data-act="del-view" data-i="${i}" aria-label="${t('刪除')}">${icon('x')}</button></div>`).join('') : ''}
    ${notes.length ? `<div class="h3">${t('我寫過筆記的構造')}</div><div class="chips">${notes.map(([k]) => `<button class="chip" data-act="tree-go" data-key="${esc(k)}">${esc(keyName(k))}</button>`).join('')}</div>` : ''}

    <div class="h3">${t('其他')}</div>
    ${supportHtml()}${installHtml()}
    <div class="grid2"><button class="btn" data-act="help">${icon('help')}${t('操作教學')}</button><button class="btn" data-act="about">${icon('info')}${t('關於與授權')}</button></div>`;
}

function showHelp() {
  modal(`<h2>${t('怎麼玩')}</h2>
    <div class="gesture">
      <b>${t('一根手指')}</b><span>${t('在模型上滑：轉動模型')}</span>
      <b>${t('兩根手指')}</b><span>${t('張開或捏合：放大縮小；一起移動：搬動模型')}</span>
      <b>${t('點一下')}</b><span>${t('選一塊肌肉或骨頭，它會變亮藍色')}</span>
      <b>${t('點兩下')}</b><span>${t('飛過去靠近看')}</span>
      <b>${t('右邊剝層')}</b><span>${t('像剝洋蔥，一層一層往裡面看')}</span>
      <b>${t('滑鼠')}</b><span>${t('左鍵轉、右鍵搬、滾輪放大縮小')}</span>
    </div>
    <p class="hint">${t('選到東西後，下面會出現工具：隱藏、變透明、只看這個、其他變淡。左邊的箭頭可以復原上一步。')}</p>
    <p class="hint">${t('七個分頁（手機在最下面，電腦在左邊）：圖層、部位、肌群、動作、按摩、測驗、工具。不知道從哪裡開始，就在最上面的搜尋框打一個詞，例如「膝蓋」或「肩頸酸」。')}</p>
    <div class="grid2"><button class="btn" data-act-lang="${getLang() === 'en' ? 'zh' : 'en'}">${getLang() === 'en' ? '繁體中文' : 'English'}</button><button class="btn primary" data-close>${t('開始')}</button></div>`);
}
function showAbout() {
  // Both model sources are share-alike: each is credited by name with a link to
  // its licence and a line on what was changed (the licences ask for all three).
  const licence = (href) => ` <a href="${href}" target="_blank" rel="noopener">${t('授權條款')}</a>`;
  modal(`<h2>${t('關於')}</h2>
    <p>${t('Body Decomposition 是給物理治療學習用的 3D 肌肉骨骼分層圖，共 {n} 個可以點選的構造。', { n: app.parts.length })}</p>
    <p class="hint"><b>${t('3D 模型')}</b>${t('：')}${t('BodyParts3D, © The Database Center for Life Science（日本生命科學資料庫中心），以 CC 姓名標示-相同方式分享 2.1 日本 授權。本專案將原始模型簡化、壓縮後使用，衍生的模型檔沿用相同授權。')}${licence('https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en')}</p>
    <p class="hint"><b>${t('韌帶、關節軟骨與神經')}</b>${t('：')}${t('Z-Anatomy（「The libre 3D atlas of anatomy」，z-anatomy.com），以 CC 姓名標示-相同方式分享 4.0 國際 授權。本專案挑選其中一部分構造，對到同一副骨架上，神經改畫成管子；衍生的模型檔沿用相同授權。')}${licence('https://creativecommons.org/licenses/by-sa/4.0/')}</p>
    <p class="hint"><b>${t('文字說明')}</b>${t('：')}${t('依一般解剖學教科書內容整理，僅供學習參考，不能取代專業醫療判斷。神經根節與附著點細節各教科書略有出入。')}</p>
    <p class="hint"><b>${t('程式')}</b>${t('：')}${t('使用 three.js（MIT 授權）。')}</p>
    <button class="btn primary wide" data-close>${t('關閉')}</button>`);
}
function modal(html) {
  const el = document.createElement('div');
  el.className = 'modal';
  el.innerHTML = `<div class="modal-card" role="dialog" aria-modal="true">${html}</div>`;
  // A screen reader names the window by its heading ("About", "Snapshot"...).
  const head = el.querySelector('h2');
  if (head) { head.id = 'modal-title'; el.firstElementChild.setAttribute('aria-labelledby', 'modal-title'); }
  // Closing gives the keyboard focus back to the button that opened the window
  // (or, if the panel was drawn again meanwhile, to the same button in the new drawing).
  const opener = document.activeElement, key = sheetBody.contains(opener) ? focusKey(opener) : '';
  const close = () => {
    el.remove();
    const back = opener?.isConnected ? opener : key ? [...sheetBody.querySelectorAll('[data-act]')].find((x) => focusKey(x) === key) || sheetBody : null;
    if (back && back !== document.body && !(sheet.hidden && sheet.contains(back))) back.focus({ preventScroll: true });
  };
  el.closeWindow = close; // Escape (the page's key handler) closes it
  el.addEventListener('click', (e) => {
    const lb = e.target.closest('[data-act-lang]');
    if (lb) { el.remove(); changeLang(lb.dataset.actLang).then(showHelp); return; }
    if (e.target === el || e.target.closest('[data-close]')) close();
  });
  // Tab goes round inside it and never to the page behind.
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const stops = [...el.querySelectorAll('button, a[href], input, select, textarea')].filter((x) => !x.disabled && x.offsetParent);
    if (!stops.length) return;
    const first = stops[0], last = stops[stops.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  document.body.appendChild(el);
  // The focus goes to the window's own button without scrolling: on a small phone the
  // window is taller than the screen and would open scrolled down, its title out of sight.
  el.querySelector('[data-close]')?.focus({ preventScroll: true });
}

let rotateHook = null;
function setAutoRotate(v) {
  app.controls.autoRotate = v; app.controls.autoRotateSpeed = 1.2;
  if (v && !rotateHook) { rotateHook = () => core.requestRender(); core.addFrameHook(rotateHook); }
  if (!v && rotateHook) { core.removeFrameHook(rotateHook); rotateHook = null; }
}

// ---------------------------------------------------------------- language

function applyLangToPage() {
  root.lang = getLang() === 'en' ? 'en' : 'zh-Hant';
  applyStatic();
  langBtn.textContent = getLang() === 'en' ? '中' : 'EN';
  langBtn.setAttribute('aria-label', getLang() === 'en' ? '切換成繁體中文' : 'Switch to English');
  buildPeel();
  if (app.ready) buildSearchIndex();
  if (tab) sheetTitle.textContent = tabTitle(tab);
  render();
  updateSelbar();
  core.requestRender();
}
async function changeLang(l, save = true) {
  if (l === getLang()) return;
  try { await core.loadText(l); } catch { toast(l === 'en' ? 'Could not load the English text. Check your connection.' : '中文說明載入失敗，請檢查網路。'); return; }
  setLang(l);
  if (save) store.set('lang', l);
  applyLangToPage();
}
langBtn.addEventListener('click', () => changeLang(getLang() === 'en' ? 'zh' : 'en'));

// ---------------------------------------------------------------- actions

// "What's new" in Tools: each row takes you to the feature.
const NEW_THINGS = [
  ['cond4', '四種新的常見問題', '退化性膝關節炎、腿後肌拉傷、閃到腰、小腿抽筋：點一下看第一個'],
  ['sorewords', '搜尋看得懂平常的說法', '「脖子緊」「深蹲怎麼做」「彎手肘的肌肉」，整句話也行'],
  ['mvoice', '按摩槍語音提示', '計時的時候用手機的聲音說「開始」「換另一邊」「下一區」，不用看螢幕'],
  ['massrun', '按摩槍自動計時', '一區接一區自動倒數，可以暫停、跳過；清單能傳給幫你按的人'],
  ['searchall', '搜尋找得到更多東西', '訓練動作、伸展、身體部位、肌群、神經根、常見問題（網球肘、五十肩）都可以搜：點搜尋框看範例'],
  ['massage', '按摩槍怎麼用', '20 個按摩區、哪裡酸按哪裡、五天按完全身；自己按和別人幫忙按都有'],
  ['cond', '常見問題清單', '網球肘、五十肩、媽媽手…共 33 種：選一個，相關的構造會亮起來'],
  ['rootcard', '神經根小卡', '點一節神經根，看它的皮膚感覺點、代表動作和反射'],
  ['root', '測驗：神經根', '看代表動作，選出它檢查的是哪一節'],
  ['mtour', '肌肉觸診導覽', '一塊一塊亮起來，告訴你怎麼摸到它（8 個部位）'],
  ['ltour', '骨頭標記觸診導覽', '一個一個摸骨頭上的標記（11 個部位）'],
  ['palp', '測驗：摸摸看是誰', '看「怎麼摸到它」的說明，猜是哪塊肌肉'],
  ['attach', '測驗：附著在這裡', '看骨頭標記，選出接在那裡的肌肉'],
  ['feel', '說明卡：怎麼摸到它', '123 塊肌肉的說明卡多了觸診方法（例：縫匠肌）'],
  ['search', '搜尋骨頭標記', '在搜尋框打「髂前上棘」或 ASIS'],
];
let newOpen = false; // "What's new" shows two rows until opened, so the settings below stay near the top
const actions = {
  'new-toggle': () => { newOpen = !newOpen; render(); },
  'new-go': (el) => {
    const id = el.dataset.id;
    if (id === 'mtour' || id === 'ltour') {
      openTab('regions');
      const head = [...sheetBody.querySelectorAll('.h3')].find((h) => (id === 'mtour' ? /肌肉觸診|Muscle palpation/ : /觸診導覽：一個|Palpation tours/).test(h.textContent));
      head?.scrollIntoView({ block: 'start' });
    } else if (id === 'massage') {
      massView = 'how'; openZone = null; openTab('massage');
    } else if (id === 'massrun') {
      massView = 'plan'; openZone = null; openTab('massage');
    } else if (id === 'mvoice') {
      massView = 'plan'; openZone = null; openTab('massage');
      sheetBody.querySelector('[data-act="mvoice"]')?.focus({ preventScroll: true });
    } else if (id === 'cond') {
      groupView = 'cond'; openTab('groups');
    } else if (id === 'cond4') {
      groupView = 'cond'; openTab('groups'); showCondition('knee-oa', true);
    } else if (id === 'rootcard') {
      groupView = 'root'; openTab('groups');
    } else if (id === 'palp' || id === 'attach' || id === 'root') {
      openTab('quiz');
      sheetBody.querySelector(`[data-act="quiz-set"][data-k="kind"][data-v="${id}"]`)?.click();
    } else if (id === 'feel') {
      spotlightKey('sartorius'); infoView = 'about'; openTab('info');
      setTimeout(() => [...sheetBody.querySelectorAll('dl.facts dt')].pop()?.scrollIntoView({ block: 'center' }), 50);
    } else if (id === 'searchall') {
      closeSheet(); const q = $('#q'); q.value = ''; q.focus(); // the empty box shows the example words
    } else if (id === 'sorewords') {
      closeSheet(); const q = $('#q'); q.value = getLang() === 'en' ? 'tight neck' : '脖子緊'; q.focus(); q.dispatchEvent(new Event('input'));
    } else if (id === 'search') {
      closeSheet(); const q = $('#q'); q.value = getLang() === 'en' ? 'ASIS' : '髂前上棘'; q.focus(); q.dispatchEvent(new Event('input'));
    }
  },
  'group-toggle': (el) => { if (mode !== 'normal') setMode('normal'); core.setGroup(el.dataset.id, { on: el.getAttribute('aria-checked') !== 'true' }); },
  // Like the layer switches above it: a mode draws its own parts on both sides, so leave it first.
  side: (el) => { if (mode !== 'normal') setMode('normal'); core.pushUndo(); app.state.side = el.dataset.v; core.refresh(); render(); },
  'tree-go': (el) => spotlightKey(el.dataset.key),
  'tour-start': (el) => {
    const m = MUSCLE_TOURS.find((d) => d.id === el.dataset.id);
    const def = m ? { ...m, muscles: true } : TOURS.find((d) => d.id === el.dataset.id); if (!def || (!m && !landmarks)) return;
    const steps = tourSteps(def); if (!steps.length) return;
    // From a bone card: start at that bone's first landmark, in the Regions panel.
    const from = el.dataset.from ? steps.findIndex((s) => (s.keys ? s.keys.includes(el.dataset.from) : s.key === el.dataset.from)) : 0;
    setMode('tour'); tour = { def, steps, i: Math.max(0, from) };
    if (el.dataset.from) { core.select([]); if (tab !== 'regions') openTab('regions'); }
    showTourStep(); render(); updateSelbar();
  },
  'tour-step': (el) => {
    if (!tour) return;
    tour.i = Math.max(0, Math.min(tour.steps.length - 1, tour.i + Number(el.dataset.d)));
    showTourStep(); render(); sheetBody.scrollTop = 0;
  },
  'tour-end': () => exitMode(),
  'landmark-all': (el) => {
    const key = el.dataset.key, list = landmarks?.[key];
    const bone = core.selectedParts().find((p) => p.key === key) || app.byKey.get(key)?.[0];
    if (!list || !bone) return;
    if (shownLandmark?.key === key && shownLandmark.i === 'all') { shownLandmark = null; core.setExtraLabels([]); render(); return; }
    // Numbered dots (the numbers match the list on the card): names would cover each other.
    const marks = list.map((x, i) => { const pt = attach.landmarkPoint(bone, x.attach, x.near); return pt && { part: bone, at: pt.at, text: String(i + 1), cls: 'lm' }; }).filter(Boolean);
    shownLandmark = { key, i: 'all', bone: bone.id };
    core.setExtraLabels(marks);
    core.focusParts([bone], outwardDir([bone]), { pad: 1.6 });
    announce(t('已在模型上標出 {n} 個骨頭標記', { n: marks.length }));
    render();
  },
  // Open a bone's card and mark one of its landmarks (from search or a muscle's card).
  'landmark-goto': (el) => {
    spotlight(app.byKey.get(el.dataset.key) || []);
    infoView = 'about'; openTab('info');
    shownLandmark = null;
    actions['landmark-show']({ dataset: { key: el.dataset.key, i: el.dataset.i } });
  },
  'landmark-show': (el) => {
    const key = el.dataset.key, i = +el.dataset.i, x = landmarks?.[key]?.[i];
    const bone = core.selectedParts().find((p) => p.key === key) || app.byKey.get(key)?.[0];
    if (!x || !bone) return;
    if (shownLandmark?.key === key && shownLandmark.i === i) { shownLandmark = null; core.setExtraLabels([]); render(); return; }
    const pt = attach.landmarkPoint(bone, x.attach, x.near);
    if (!pt) { announce(t('這個標記附近找不到接在它上面的構造，模型上標不出來。')); return; }
    const name = getLang() === 'en' ? x.en : x.zh;
    shownLandmark = { key, i, bone: bone.id };
    core.setExtraLabels([{ part: bone, at: pt.at, text: name, cls: 'lm' }]);
    // Look at the spot from outside the bone, a little from the front.
    const dir = attach.landmarkViewDir(pt, bone);
    core.frameBox(new THREE.Box3().setFromCenterAndSize(pt.at.clone().add(bone.mesh.position), new THREE.Vector3(0.14, 0.14, 0.14)), dir);
    announce(t('已在模型上標出：{name}', { name }));
    render();
  },
  'tree-eye': (el) => {
    const parts = app.byKey.get(el.dataset.key) || [];
    const hidden = parts.every((p) => p.user === HIDDEN);
    core.setUser(parts, hidden ? NORMAL : HIDDEN);
    if (hidden) core.reveal(parts);
    const item = el.closest('.tree-item');
    item.dataset.hidden = String(!hidden);
    el.innerHTML = icon(hidden ? 'eye' : 'eye-off');
  },
  region: (el) => goRegion(el.dataset.id),
  'region-only': () => { regionOnly = !regionOnly; goRegion(activeRegion); },
  mgroup: (el) => {
    const it = MUSCLE_GROUPS[el.dataset.c].items[el.dataset.i];
    const parts = groupParts(it);
    spotlight(parts);
    const msg = parts.every((p) => p.sys === 'tendon') ? '{name}：亮起來的就是（共 {n} 種）' : '{name}：亮起來的就是（共 {n} 條）';
    toast(t(msg, { name: L(it.name), n: new Set(parts.map((p) => p.key)).size }));
  },
  gview: (el) => { groupView = el.dataset.v; render(); sheetBody.scrollTop = 0; },
  mzview: (el) => { massView = el.dataset.v; store.set('massView', massView); openZone = null; render(); sheetBody.scrollTop = 0; },
  mwho: (el) => { massWho = el.dataset.v; store.set('massWho', massWho); render(); },
  mvoice: () => {
    massVoice = !massVoice; store.set('massVoice', massVoice); render();
    if (!massVoice) { hush(); return; }
    // Switched on and nothing to be heard: say why, so nobody waits for a voice that never comes.
    const why = !window.speechSynthesis ? t('這個瀏覽器不能說話，計時的時候只會嗶聲。')
      : hasVoice() === false ? t('這台裝置沒有國語的語音，可能聽不到提示。可以到手機設定的「文字轉語音」加裝；嗶聲照常會響。') : '';
    if (why) { toast(why, 7000); announce(why); } else say(t('語音提示打開了'));
  },
  mz: (el) => openMassZone(el.dataset.id),
  'mz-timer': (el) => { if (zoneTimer?.id === el.dataset.id) stopZoneTimer(); else startZoneTimer(el.dataset.id); render(); },
  // Pause and Skip carry no zone id (only one countdown runs), so in a day's run the focus stays on them from zone to zone.
  'mz-pause': () => { if (!zoneTimer) return; pauseZoneTimer(); render(); announce(timerText(zoneById(zoneTimer.id))); },
  'mz-skip': () => skipZone(),
  'mday-run': (el) => {
    const i = +el.dataset.i, zones = runZones(MASSAGE_DAYS[i]);
    if (dayRun?.day === i && zoneTimer) { stopZoneTimer(); render(); return; }
    openZone = null; openMassZone(zones[0]); startZoneTimer(zones[0], { day: i, zones, at: 0 }); render();
    sheetBody.querySelector('.zone.open')?.scrollIntoView({ block: 'start' });
  },
  'mz-go': (el) => { if (el.dataset.who) massWho = el.dataset.who; massView = 'zones'; openZone = null; openTab('massage'); openMassZone(el.dataset.id); }, // from the home sheet: the wording it was added with, for this visit
  'mpick-run': (el) => {
    const p = massPick && pickById(massPick); if (!p) return;
    if (dayRun?.pick === p.id && zoneTimer) { stopZoneTimer(); render(); return; }
    const zones = runZones(p); if (zones.length < 2) return;
    pickDone = null; openZone = null; openMassZone(zones[0]); startZoneTimer(zones[0], { pick: p.id, zones, at: 0, ...(el?.dataset?.before ? { sec: 30 } : {}) }); render();
    sheetBody.querySelector('.zone.open')?.scrollIntoView({ block: 'start' });
  },
  mpick: (el) => {
    massPick = massPick === el.dataset.id ? null : el.dataset.id; openZone = null; pickDone = null;
    if (massPick) lightPick(massPick);
    render(); sheetBody.scrollTop = 0;
  },
  mdone: (el) => {
    const i = +el.dataset.i, days = massDone();
    store.set('massDone', { week: weekStart(), days: days.includes(i) ? days.filter((x) => x !== i) : [...days, i].sort() });
    if (planStretch === i) planStretch = null;
    render();
  },
  // From the basics to the list of activities, whose zones can be timed before exercise.
  'mz-before': () => {
    massView = 'sore'; openZone = null; render();
    const name = L(MASSAGE_PICKS.find((g) => g.id === 'after').cat), head = [...sheetBody.querySelectorAll('.h3')].find((h) => h.textContent === name);
    head?.scrollIntoView({ block: 'start' });
    head?.nextElementSibling?.querySelector('button')?.focus({ preventScroll: true });
  },
  'mday-go': (el) => {
    const run = sheetBody.querySelector(`[data-act="mday-run"][data-i="${el.dataset.i}"]`); if (!run) return;
    (run.previousElementSibling || run).scrollIntoView({ block: 'start' }); // the day's heading at the top, its start button under it
    run.focus({ preventScroll: true });
  },
  'mday-st': (el) => { const i = +el.dataset.i; planStretch = planStretch === i ? null : i; openStretch = null; openVideo = null; render(); },
  cond: (el) => showCondition(el.dataset.id, true),
  nerve: (el) => {
    const n = nerveById(el.dataset.id), parts = nerveParts(n.id);
    spotlight(parts, null, nervePaths(n.id));
    toast(t('{name}：亮起來的就是（共 {n} 條）', { name: L(n.name), n: countKeys(parts) }));
  },
  root: (el) => {
    const parts = rootParts(el.dataset.id);
    activeRoot = el.dataset.id;
    spotlight(parts);
    // A yellow dot roughly where this root's skin point is (cleared with the selection).
    const mark = rootSkinMark(activeRoot);
    if (mark && parts.length) { core.setExtraLabels([mark]); shownLandmark = { key: 'root', i: -1, bone: parts[0].id }; }
    if (tab === 'groups' && groupView === 'root') { render(); sheetBody.scrollTop = 0; }
    toast(t('{name}：亮起來的就是（共 {n} 條）', { name: el.dataset.id, n: countKeys(parts) }));
  },
  'info-motion': (el) => {
    const mk = motionKeys.get(el.dataset.id); if (!mk) return;
    const side = core.selectedParts()[0]?.side;
    if (side === 'L' || side === 'R') motionSide = side;
    startMotion(mk.m, mk.both);
    openTab('motions');
  },
  iview: (el) => { infoView = el.dataset.v; render(); sheetBody.scrollTop = 0; },
  mview: (el) => { motionView = el.dataset.v; render(); sheetBody.scrollTop = 0; },
  exercise: (el) => {
    const ex = exerciseById(el.dataset.id); if (!ex) return;
    const side = core.selectedParts()[0]?.side;
    if (side === 'L' || side === 'R') exSide = side;
    motionView = 'exercise';
    startExercise(ex);
    openTab('motions');
  },
  'ex-side': (el) => { exSide = el.dataset.v; startExercise(activeExercise); },
  'ex-view': (el) => { exView = el.dataset.v; openVideo = null; render(); },
  video: (el) => { openVideo = el.dataset.id; render(); },
  stretch: (el) => { openStretch = openStretch === el.dataset.id ? null : el.dataset.id; if (openStretch) rememberRecent('st:' + openStretch); openVideo = null; render(); },
  'ex-focus': () => { exFocus = !exFocus; core.refresh(); render(); },
  'ex-exit': exitMode,
  'ex-muscle': (el) => { const p = app.byId.get(el.dataset.id); const both = activeExercise?.both; setMode('normal'); spotlight(both ? app.byKey.get(p.key) : [p]); openTab('info'); },
  'ex-joint': (el) => { const mk = motionKeys.get(el.dataset.id); if (!mk) return; motionSide = exSide; motionView = 'joint'; startMotion(mk.m, mk.both); render(); sheetBody.scrollTop = 0; },
  motion: (el) => { const c = MOTIONS[el.dataset.c]; startMotion(c.items[el.dataset.i], c.both); },
  'motion-play': () => { if (playing) stopPlayer(); else startPlayer(); render(); },
  'motion-side': (el) => { motionSide = el.dataset.v; if (activeMotion) startMotion(activeMotion, motionBoth); else render(); },
  'motion-focus': () => { motionFocus = !motionFocus; core.refresh(); render(); },
  'motion-exit': exitMode,
  'motion-muscle': (el) => { const p = app.byId.get(el.dataset.id); const both = motionBoth; setMode('normal'); spotlight(both ? app.byKey.get(p.key) : [p]); openTab('info'); },
  info: () => openTab('info'),
  'info-one': (el) => { core.select((app.byKey.get(el.dataset.key) || []).filter((p) => app.state.selection.has(p.id)).map((p) => p.id)); },
  'info-both': () => {
    const parts = core.selectedParts(); const all = app.byKey.get(parts[0].key);
    core.select(parts.length > 1 ? [(all.find((p) => p.side === 'R') || all[0]).id] : all.map((p) => p.id));
  },
  'info-family': (el) => {
    const sel = core.selectedParts(); const sides = new Set(sel.map((p) => p.side));
    const parts = familyKeys(el.dataset.key).flatMap((k) => app.byKey.get(k)).filter((p) => sides.has(p.side));
    core.select(parts.map((p) => p.id));
    core.focusParts(parts, outwardDir(parts), { pad: 1.7 });
  },
  'compare-start': () => {
    app.state.multi = true; updateSelbar();
    toast(t('再點模型上另一個構造，就會並排比較'));
  },
  'info-focus': () => { const p = core.selectedParts(); core.focusParts(p, outwardDir(p), { pad: 1.8 }); },
  attach: () => toggleAttach(),
  speak: (el) => {
    if (!('speechSynthesis' in window)) return toast(t('這個瀏覽器不支援朗讀'));
    const u = new SpeechSynthesisUtterance(el.dataset.text); u.lang = 'en-US'; u.rate = 0.9;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  },
  lang: (el) => changeLang(el.dataset.v),
  xray: () => { app.state.xray = !app.state.xray; core.refresh(); render(); },
  labels: () => { app.state.labels = !app.state.labels; core.requestRender(); render(); },
  autorotate: () => { setAutoRotate(!app.controls.autoRotate); render(); },
  theme: () => { const th = isLight() ? 'dark' : 'light'; root.dataset.theme = th; store.set('theme', th); render(); },
  'clip-on': () => { app.state.clip.on = !app.state.clip.on; core.refresh(); render(); },
  'clip-axis': (el) => { app.state.clip.axis = el.dataset.v; app.state.clip.pos = 0.5; core.refresh(); render(); },
  'clip-flip': () => { app.state.clip.flip = !app.state.clip.flip; core.refresh(); },
  shot: async () => {
    const blob = await core.screenshot(getComputedStyle(root).getPropertyValue('--bg0').trim());
    const url = URL.createObjectURL(blob);
    modal(`<h2>${t('截圖')}</h2><img src="${url}" alt="${t('目前畫面的截圖')}" style="max-width:100%;max-height:52vh;border-radius:10px;display:block;margin:10px auto">
      <p class="hint">${t('手機：長按圖片就能儲存或分享。電腦：按下面的按鈕下載。')}</p>
      <div class="grid2"><a class="btn primary" href="${url}" download="body-decomposition-${Date.now()}.png">${t('下載圖片')}</a><button class="btn" data-close>${t('關閉')}</button></div>`);
  },
  share: async () => {
    const url = shareLink();
    try {
      if (navigator.share) await navigator.share({ title: 'Body Decomposition', url });
      else { await navigator.clipboard.writeText(url); toast(t('連結已複製，貼給別人就能看到同一個畫面')); }
    } catch { history.replaceState(null, '', url); toast(t('連結已放到網址列，可以直接複製')); }
  },
  'sheet-toggle': (el) => { toggleSheet(el.dataset.type, el.dataset.id); render(); },
  'mpick-sheet': () => { const p = massPick && pickById(massPick); if (p) { togglePickSheet(p); render(); } },
  'sheet-print': () => printSheet(),
  'plan-print': () => printPlan(),
  'plan-copy': async () => {
    const text = planText();
    try { await navigator.clipboard.writeText(text); toast(t('已複製，可以貼到訊息或文件裡')); }
    catch { modal(`<h2>${esc(planTitle())}</h2><textarea readonly style="width:100%;min-height:50vh">${esc(text)}</textarea><button class="btn primary wide" data-close>${t('關閉')}</button>`); }
  },
  'share-item': (el) => {
    const type = ['ex', 'mo', 'mz', 'mp'].includes(el.dataset.type) ? el.dataset.type : 'st', id = el.dataset.id;
    const def = type === 'ex' ? exerciseById(id) : type === 'mz' ? zoneById(id) : type === 'mp' ? pickById(id) : type === 'mo' ? MOTIONS.flatMap((c) => c.items).find((x) => x.id === id) : STRETCHES.find((x) => x.id === id);
    if (def) shareItem(type, id, L(def.name));
  },
  'sheet-copy': async () => {
    const text = await sheetText();
    try { await navigator.clipboard.writeText(text); toast(t('已複製，可以貼到訊息或文件裡')); }
    catch { modal(`<h2>${t('居家運動單')}</h2><textarea readonly style="width:100%;min-height:50vh">${esc(text)}</textarea><button class="btn primary wide" data-close>${t('關閉')}</button>`); }
  },
  'sheet-open-stretch': (el) => {
    const st = STRETCHES.find((x) => x.id === el.dataset.id); if (!st) return;
    // The first target named is the stretch's main muscle (piriformis before the small rotators under it).
    let part = null;
    for (const sp of st.targets) { const re = new RegExp(sp); part = app.parts.find((p) => isSoft(p) && re.test(p.key) && p.side !== 'L'); if (part) break; }
    if (!part) return;
    spotlight([part]); infoView = 'train'; openStretch = st.id; openTab('info');
  },
  install: async () => {
    if (!installEvent) return;
    installEvent.prompt();
    try { await installEvent.userChoice; } catch { /* dismissed */ }
    installEvent = null; render();
  },
  'save-view': () => {
    const views = savedViews();
    const name = selectionTitle(core.selectedParts()).name || L(REGIONS.find((r) => r.id === activeRegion)?.name || ['畫面', 'View']);
    const when = new Date().toLocaleString(getLang() === 'en' ? 'en' : 'zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    views.unshift(captureView(`${name} · ${when}`));
    store.set('views', views.slice(0, 30)); render(); toast(t('畫面存好了，在下面的清單裡'));
  },
  'load-view': (el) => { const v = savedViews()[el.dataset.i]; if (v) { applyView(v); render(); } },
  'del-view': (el) => { const views = savedViews(); views.splice(el.dataset.i, 1); store.set('views', views); render(); },
  help: showHelp,
  about: showAbout,
};

sheetBody.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]'); if (!el || el.matches('input, textarea')) return;
  const a = el.dataset.act;
  if (a.startsWith('quiz-')) return quiz.act(a, el);
  actions[a]?.(el, e);
});
sheetBody.addEventListener('input', (e) => {
  const el = e.target; const a = el.dataset?.act;
  if (a === 'group-op') {
    core.setGroup(el.dataset.id, { op: el.value / 100 }, { undoable: false });
    el.nextElementSibling.textContent = el.value + '%';
  } else if (a === 'clip-pos') { app.state.clip.pos = el.value / 100; core.refresh(); }
  else if (a === 'explode') core.setExplode(el.value / 100);
  else if (a === 'motion-t') {
    if (playing) { stopPlayer(); render(); }
    playT = el.value / 100; motion.setMotionT(playT);
    const o = $('#motion-o'); if (o) o.textContent = el.value + '%';
  } else if (a === 'note') {
    const notes = store.get('notes', {});
    if (el.value.trim()) notes[el.dataset.key] = el.value; else delete notes[el.dataset.key];
    store.set('notes', notes);
  }
});
sheetBody.addEventListener('change', (e) => { if (e.target.dataset?.act === 'motion-t') motion.settleMotion(); });
sheetBody.addEventListener('toggle', (e) => {
  const d = e.target;
  if (d.matches?.('details.tree') && d.open) d.querySelector('.tree-body').innerHTML = treeBodyHtml(d.dataset.sys);
}, true);

tabs.addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  if (tab === b.dataset.tab) closeSheet(); else openTab(b.dataset.tab);
});
$('#sheet-close').addEventListener('click', closeSheet);
desktop.addEventListener('change', syncLayout);
sideways.addEventListener('change', syncLayout);
window.addEventListener('resize', () => { syncLayout(); fitSubtitle(); });

document.addEventListener('keydown', (e) => {
  // A window is open: Escape closes it, and the page's own shortcuts stay quiet.
  const win = $('.modal');
  if (win) { if (e.key === 'Escape') win.closeWindow(); return; }
  if (e.target.matches('input, textarea')) return;
  const k = e.key.toLowerCase();
  if (k === '/') { e.preventDefault(); $('#q').focus(); }
  else if (k === 'escape') { if (app.state.selection.size) core.select([]); else closeSheet(); }
  else if (k === 'z' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); core.undo(); render(); }
  else if (mode === 'normal' && app.state.selection.size) {
    if (k === 'h') core.hideSelected();
    else if (k === 't') core.ghostSelected();
    else if (k === 'i') core.isolateSelected(HIDDEN);
    else if (k === 'f') { const p = core.selectedParts(); core.focusParts(p, outwardDir(p), { pad: 1.8 }); }
  }
});

// ---------------------------------------------------------------- start

// Language to start in: a shared link, then the saved choice, then the
// browser's own language.
export function initialLang() {
  const fromUrl = new URLSearchParams(location.hash.slice(1)).get('lang') || new URLSearchParams(location.search).get('lang');
  const saved = store.get('lang', null);
  const pick = fromUrl || saved || ((navigator.language || 'zh').toLowerCase().startsWith('zh') ? 'zh' : 'en');
  return pick === 'en' ? 'en' : 'zh';
}

export function initUI() {
  const savedTheme = store.get('theme', null);
  if (savedTheme === 'light' || savedTheme === 'dark') root.dataset.theme = savedTheme;
  applyLangToPage();
  setupSearch();
  quiz = createQuiz({
    store, toast, outwardDir, spotlightKey,
    rerender: () => { if (tab === 'quiz') render(); },
    enter: () => { setMode('normal'); mode = 'quiz'; core.select([], { silent: true }); updateSelbar(); },
    leave: () => { mode = 'normal'; updateSelbar(); },
  });

  on('tap', ({ part, point, shift }) => {
    if (mode === 'quiz') { if (quiz.running()) quiz.tap(part, point); return; }
    if (!part) { if (!app.state.multi) core.select([]); return; }
    if (app.state.multi || shift) core.toggleSelect(part.id);
    else core.select([part.id]);
  });
  on('selection', () => {
    if (mode === 'attach') { attach.clearAttachments(); app.state.overlay = null; mode = 'normal'; core.refresh(); }
    if (shownLandmark && !app.state.selection.has(shownLandmark.bone)) { shownLandmark = null; if (mode === 'normal') core.setExtraLabels([]); }
    updateSelbar();
    const sel = core.selectedParts();
    const selKeys = new Set(sel.map((p) => p.key));
    if (selKeys.size === 1) rememberRecent(sel[0].key);
    if (sel.length) {
      const s = selectionTitle(sel), kid = sel.length === 1 ? core.text(sel[0].key).kid : '';
      announce(t('已選：{name}', { name: s.name }) + (kid ? t('。') + kid : ''));
    } else announce(t('沒有選取任何構造'));
    if (tab === 'info') render();
    else if (desktop.matches && app.state.selection.size && (tab === null || tab === 'layers') && mode === 'normal') openTab('info');
  });
  on('groups', () => { syncPeel(); if (tab === 'layers') render(); });
  const tip = $('#tip');
  on('hover', ({ part, x, y }) => {
    if (mode === 'quiz' || !part) { core.setHover(null); tip.hidden = true; return; }
    core.setHover(part.id);
    tip.textContent = part.name; tip.hidden = false;
    tip.style.transform = `translate(${x + 14}px, ${y + 16}px)`;
  });
  on('undo', (n) => { $('#views [data-act="undo"]').disabled = !n; });
  on('ready', () => {
    buildSearchIndex();
    buildMotionIndex();
    syncPeel();
    const fromLink = applyHash();
    if (!fromLink) core.resetView();
    if (desktop.matches && !tab) openTab('layers');
    if (!store.get('seenHelp', false)) { showHelp(); store.set('seenHelp', true); }
  });
  // A second link opened in the same tab, or in the installed app, changes only
  // the part after "#": the page is not loaded again, so the link is applied here.
  window.addEventListener('hashchange', async () => {
    if (!app.ready) return;
    const q = new URLSearchParams(location.hash.slice(1));
    const item = q.get('ex') || q.get('st') || q.get('mo') || q.get('mz') || q.get('mp') || q.get('massage');
    if (!item && !q.get('g') && !q.get('c')) return;
    if (['en', 'zh'].includes(q.get('lang'))) await changeLang(q.get('lang'), false); // as at start-up: the link's language, the saved choice untouched
    if (!item) {
      // A picture link says only what differs from a fresh start.
      setMode('normal'); core.showAll(); clearEffects(); core.select([]); regionOnly = false;
      for (const g of GROUPS) app.state.groups[g.id].op = 1;
    }
    applyHash();
    render();
  });
  syncLayout();
}
