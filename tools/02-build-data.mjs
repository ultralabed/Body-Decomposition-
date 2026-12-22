// Step 2 of the pipeline: merge the hand-written content files in
// data/src/*.json into one file the viewer loads: data/anatomy.json
//
//   node 02-build-data.mjs
//
// Output:
//   data/anatomy.json  { parts: [ { id, en, key, side } ],            one per 3D mesh
//                        info:  { [key]: { zh, sys, layer, region, ob, ib } } }
//                        (nerves also carry np = ids of the nerve views they belong to,
//                        and soft = bends with the limb in the movement demos)
//   data/text-zh.json  { [key]: { kid, o, i, a, n, b, c, d } }        Chinese text
//   data/text-en.json  same fields in English (from data/src/en/*.json)
// "key" is the English name without left/right, so both sides share text.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NERVES, ROOTS, EXERCISES, STRETCHES } from '../js/catalog.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'data', 'src');
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

// Mesh id -> English name. BodyParts3D meshes, plus the ligaments, joint
// cartilage and nerves taken from Z-Anatomy (written by 05-z-anatomy.py).
const names = { ...readJson(path.join(src, 'bp3d-names.json')) };
const zaFile = path.join(src, 'za-names.json');
if (fs.existsSync(zaFile)) Object.assign(names, readJson(zaFile));
const canon = (n) => n.replace(/\b(left|right)\b/g, '').replace(/\s+/g, ' ').trim();

const REGIONS = ['head', 'neck', 'chest', 'abdomen', 'back', 'pelvis', 'shoulder', 'arm', 'forearm', 'hand', 'hip', 'thigh', 'leg', 'foot'];
const SYSTEMS = ['bone', 'joint', 'organ', 'vessel', 'nerve', 'skin'];

const info = {};
const problems = [];
for (const f of fs.readdirSync(src).sort()) {
  const m = /^(muscles|other)-\d+\.json$/.exec(f);
  if (!m) continue;
  const data = readJson(path.join(src, f));
  for (const [key, raw] of Object.entries(data)) {
    const e = { ...raw };
    if (m[1] === 'muscles') {
      e.sys = e.type === 'tendon' ? 'tendon' : 'muscle';
      delete e.type;
      if (![1, 2, 3].includes(e.layer)) { problems.push(`${key}: bad layer`); e.layer = 2; }
      for (const k of ['ob', 'ib']) if (!Array.isArray(e[k])) e[k] = [];
    } else if (!SYSTEMS.includes(e.sys)) {
      problems.push(`${key}: bad sys ${e.sys}`); e.sys = 'organ';
    }
    if (!REGIONS.includes(e.region)) { problems.push(`${key}: bad region ${e.region}`); e.region = 'chest'; }
    if (!e.zh) problems.push(`${key}: no zh`);
    for (const k of Object.keys(e)) if (e[k] === '' || (Array.isArray(e[k]) && !e[k].length)) delete e[k];
    info[key] = e;
  }
}

// Placeholder used only when a structure has no hand-written content yet.
const fallback = (key) => ({ zh: key, sys: 'organ', region: 'chest' });

const parts = [];
for (const [id, en] of Object.entries(names)) {
  const key = canon(en);
  const side = /\bright\b/.test(en) ? 'R' : /\bleft\b/.test(en) ? 'L' : '';
  if (!info[key]) {
    problems.push(`${key}: missing content`);
    info[key] = fallback(key);
  }
  parts.push({ id, en, key, side });
}
for (const key of Object.keys(info)) {
  if (!parts.some((p) => p.key === key)) { problems.push(`${key}: content without mesh`); delete info[key]; }
}

// Split: structure facts the 3D code needs (anatomy.json) and the
// descriptive text, one file per language (text-zh.json, text-en.json).
const TEXT_FIELDS = ['kid', 'o', 'i', 'a', 'n', 'b', 'c', 'd'];
const core = {}, zh = {}, en = {};
const enSrc = {};
const enDir = path.join(src, 'en');
if (fs.existsSync(enDir)) for (const f of fs.readdirSync(enDir)) if (f.endsWith('.json')) Object.assign(enSrc, readJson(path.join(enDir, f)));
// Which peripheral nerves and spinal roots supply a muscle, read from the
// English innervation text. Clauses about sensation are ignored.
const nerveList = NERVES.flatMap((c) => c.items).map((n) => ({ id: n.id, re: new RegExp(n.match, 'i') }));
function nerveFacts(text) {
  const clauses = text.split(';').filter((c) => !/proprioception|sensation/i.test(c)).join(';');
  const nv = nerveList.filter((n) => n.re.test(clauses)).map((n) => n.id);
  const rt = new Set();
  for (const m of clauses.matchAll(/\b([CTLS])(\d{1,2})(?:\s*[–-]\s*([CTLS])?(\d{1,2}))?/g)) {
    const a = ROOTS.indexOf(m[1] + m[2]);
    const b = m[4] ? ROOTS.indexOf((m[3] || m[1]) + m[4]) : a;
    if (a < 0 || b < a) continue;
    for (let i = a; i <= b; i++) rt.add(ROOTS[i]);
  }
  return { nv, rt: ROOTS.filter((r) => rt.has(r)) };
}
const noNerve = [];
for (const [key, e] of Object.entries(info)) {
  core[key] = {}; zh[key] = {}; en[key] = {};
  if (e.sys === 'muscle' && enSrc[key]?.n) {
    const f = nerveFacts(enSrc[key].n);
    if (f.nv.length) e.nv = f.nv; else noNerve.push(`${key}: ${enSrc[key].n}`);
    if (f.rt.length) e.rt = f.rt;
  }
  for (const [k, v] of Object.entries(e)) (TEXT_FIELDS.includes(k) ? zh[key] : core[key])[k] = v;
  for (const k of TEXT_FIELDS) {
    const v = enSrc[key]?.[k];
    if (v) en[key][k] = v;
    else if (zh[key][k]) problems.push(`${key}: no English for "${k}"`);
  }
  // The nerve field must name the same spinal levels in both languages
  // (a correction made in one file only would otherwise go unnoticed).
  const lv = (t) => [...(t || '').matchAll(/(?<![A-Za-z])[CTLS]\d{1,2}(?:\s?[–-]\s?[CTLS]?\d{1,2})?/g)].map((m) => m[0].replace(/\s/g, '')).sort().join(' ');
  if (zh[key].n && en[key].n && lv(zh[key].n) !== lv(en[key].n)) problems.push(`${key}: nerve levels differ between languages (${lv(zh[key].n)} / ${lv(en[key].n)})`);
}
// How to feel a muscle contract (data/src/palpation.json): one sentence per
// language, shared by the heads listed in `keys`; stored as text field "p".
const palpFile = path.join(src, 'palpation.json');
let palpCount = 0;
if (fs.existsSync(palpFile)) for (const e of readJson(palpFile)) {
  if (!e.zh || !e.en) { problems.push(`palpation ${e.keys}: text missing`); continue; }
  for (const key of e.keys) {
    if (!info[key] || info[key].sys !== 'muscle') { problems.push(`palpation: ${key} is not a muscle`); continue; }
    zh[key].p = e.zh; en[key].p = e.en; palpCount++;
  }
}
console.log(`${palpCount} muscles with palpation text`);
fs.writeFileSync(path.join(root, 'data', 'anatomy.json'), JSON.stringify({ parts, info: core }));
fs.writeFileSync(path.join(root, 'data', 'text-zh.json'), JSON.stringify(zh));
fs.writeFileSync(path.join(root, 'data', 'text-en.json'), JSON.stringify(en));
// Exercise how-to text and YouTube links: data/src/guides/*.json -> data/guides.json
const guides = {};
const guideDir = path.join(src, 'guides');
if (fs.existsSync(guideDir)) {
  const seen = new Set();
  for (const f of fs.readdirSync(guideDir).sort()) {
    if (!f.endsWith('.json')) continue;
    for (const [id, g] of Object.entries(readJson(path.join(guideDir, f)))) {
      if (!EXERCISES.some((x) => x.id === id)) { problems.push(`guide ${id}: no such exercise`); continue; }
      const videos = [];
      for (const v of g.videos || []) {
        const m = /^https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})$/.exec(v.url || '');
        if (!m || !v.title || !['zh', 'en'].includes(v.lang)) { problems.push(`guide ${id}: bad video ${v.url}`); continue; }
        if (seen.has(id + m[1])) continue;
        seen.add(id + m[1]);
        videos.push({ url: v.url, title: v.title.replace(/\s*-\s*YouTube\s*$/, '').trim(), lang: v.lang });
      }
      guides[id] = { steps: g.steps, mistakes: g.mistakes, videos };
    }
  }
  // easier / harder versions: data/src/progressions/*.json
  const progDir = path.join(src, 'progressions');
  if (fs.existsSync(progDir)) {
    for (const f of fs.readdirSync(progDir).sort()) {
      if (!f.endsWith('.json')) continue;
      for (const [id, p] of Object.entries(readJson(path.join(progDir, f)))) {
        if (!guides[id]) { problems.push(`progression ${id}: no such exercise guide`); continue; }
        if (p.easier) guides[id].easier = p.easier;
        if (p.harder) guides[id].harder = p.harder;
      }
    }
  }
  for (const x of EXERCISES) if (!guides[x.id]) problems.push(`exercise ${x.id}: no guide`);
  for (const x of EXERCISES) if (guides[x.id] && !(guides[x.id].easier && guides[x.id].harder)) problems.push(`exercise ${x.id}: no easier / harder version`);
  fs.writeFileSync(path.join(root, 'data', 'guides.json'), JSON.stringify(guides));
  console.log(`${Object.keys(guides).length} exercise guides, ${Object.values(guides).reduce((n, g) => n + g.videos.length, 0)} videos`);
}

// Stretch how-to text and YouTube links: data/src/stretches/*.json -> data/stretches.json
const stretchDir = path.join(src, 'stretches');
if (fs.existsSync(stretchDir)) {
  const out = {};
  for (const f of fs.readdirSync(stretchDir).sort()) {
    if (!f.endsWith('.json')) continue;
    for (const [id, g] of Object.entries(readJson(path.join(stretchDir, f)))) {
      if (!STRETCHES.some((x) => x.id === id)) { problems.push(`stretch ${id}: not in STRETCHES`); continue; }
      const videos = (g.videos || []).filter((v) => /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/.test(v.url || '') && v.title && ['zh', 'en'].includes(v.lang))
        .map((v) => ({ url: v.url, title: v.title.replace(/\s*-\s*YouTube\s*$/, '').trim(), lang: v.lang }));
      out[id] = { steps: g.steps, caution: g.caution, videos };
    }
  }
  for (const x of STRETCHES) if (!out[x.id]) problems.push(`stretch ${x.id}: no how-to`);
  fs.writeFileSync(path.join(root, 'data', 'stretches.json'), JSON.stringify(out));
  console.log(`${Object.keys(out).length} stretches, ${Object.values(out).reduce((n, g) => n + g.videos.length, 0)} videos`);
}

// Palpable bony landmarks: data/src/landmarks.json -> data/landmarks.json
const landmarkFile = path.join(src, 'landmarks.json');
if (fs.existsSync(landmarkFile)) {
  const out = {};
  for (const [bone, list] of Object.entries(readJson(landmarkFile))) {
    if (!info[bone] || info[bone].sys !== 'bone') { problems.push(`landmarks: ${bone} is not a bone`); continue; }
    out[bone] = list.map((x) => {
      const attach = (x.attach || []).filter((k) => { const ok = info[k] && ['muscle', 'tendon'].includes(info[k].sys); if (!ok) problems.push(`landmark ${bone} / ${x.en}: unknown ${k}`); return ok; });
      if (!(x.zh && x.en && x.how?.zh && x.how?.en)) problems.push(`landmark ${bone} / ${x.en}: missing text`);
      if (x.near && !x.near.split(' ').every((w) => ['top', 'bottom', 'front', 'back', 'medial', 'lateral', 'mid'].includes(w) || /^out\d{1,2}$/.test(w))) problems.push(`landmark ${bone} / ${x.en}: bad near ${x.near}`);
      return { zh: x.zh, en: x.en, how: x.how, attach, ...(x.near ? { near: x.near } : {}) };
    });
  }
  fs.writeFileSync(path.join(root, 'data', 'landmarks.json'), JSON.stringify(out));
  console.log(`${Object.keys(out).length} bones with ${Object.values(out).reduce((n, l) => n + l.length, 0)} palpable landmarks`);
}

const count = {};
for (const p of parts) count[info[p.key].sys] = (count[info[p.key].sys] || 0) + 1;
console.log(`${parts.length} meshes, ${Object.keys(info).length} structures`, count);
if (noNerve.length) console.log(`${noNerve.length} muscles without a nerve group:\n  ` + noNerve.join('\n  '));
if (problems.length) console.log(`${problems.length} problems:\n  ` + problems.slice(0, 40).join('\n  '));
