// Quiz mode: "what is this?" (4 choices), "find it" (tap the model),
// "which nerve supplies it?" and "what movement does it produce?".

import * as THREE from '../vendor/three.module.min.js';
import { app, refresh, focusParts, frameBox, boxOfParts, viewDir, setExtraLabels, text } from './core.js';
import { landmarkPoint, landmarkViewDir } from './attach.js';
import { SYS, NERVES, MOTIONS, MUSCLE_TOURS, ROOT_FACTS } from './catalog.js';
import { t, L, keyName, keyAlt, getLang } from './i18n.js';

const ASK = new THREE.Color('#ffd23f');
const GOOD = new THREE.Color('#3ddc97');
const BAD = new THREE.Color('#ff6b6b');

const SCOPES = [
  { id: 'm1', name: ['淺層肌肉', 'Superficial'], test: (p) => p.sys === 'muscle' && p.layer === 1 },
  { id: 'mall', name: ['全部肌肉', 'All muscles'], test: (p) => p.sys === 'muscle' },
  { id: 'bone', name: ['骨骼', 'Bones'], test: (p) => p.sys === 'bone' && !/tooth/.test(p.key) },
  { id: 'organ', name: ['內臟血管', 'Organs'], test: (p) => p.sys === 'organ' || (p.sys === 'vessel' && !/coronary|papillary|cardiac|ventricle/.test(p.key)) },
  { id: 'missed', name: ['答錯過的', 'My misses'], test: (p, missed) => p.key in missed },
];
const AREAS = [
  { id: 'all', name: ['全身', 'All'], regions: null },
  { id: 'upper', name: ['上肢', 'Arm'], regions: ['shoulder', 'arm', 'forearm', 'hand'] },
  { id: 'lower', name: ['下肢', 'Leg'], regions: ['hip', 'thigh', 'leg', 'foot'] },
  { id: 'trunk', name: ['軀幹', 'Trunk'], regions: ['chest', 'abdomen', 'back', 'pelvis'] },
  { id: 'head', name: ['頭頸', 'Head'], regions: ['head', 'neck'] },
];
const KINDS = [
  { id: 'name', name: ['看圖選名字', 'Name it'] }, { id: 'find', name: ['在模型上找', 'Find it'] },
  { id: 'nerve', name: ['神經支配', 'Nerve'] }, { id: 'action', name: ['負責動作', 'Action'] }, { id: 'mix', name: ['混合', 'Mixed'] },
  { id: 'card', name: ['翻面字卡', 'Flashcards'] }, { id: 'landmark', name: ['骨頭標記', 'Landmarks'] }, { id: 'spot', name: ['點出標記', 'Tap the landmark'] },
  { id: 'attach', name: ['附著在這裡', 'Attached here'] }, { id: 'palp', name: ['摸摸看是誰', 'Feel and guess'] }, { id: 'root', name: ['神經根', 'Roots'] },
];
// Palpable bony landmarks (data/landmarks.json), loaded when that kind is chosen.
let landmarks = null, landmarksLoading = false;
const LM_KINDS = ['landmark', 'spot', 'attach'];
// "Feel and guess": the muscle palpation tour items (one muscle or group each,
// asked through the first key of the item).
const PALP_ITEMS = MUSCLE_TOURS.flatMap((d) => d.items.map(([zh, en, keys]) => ({ name: [zh, en], keys, tour: d.id })));
const palpItem = (key) => PALP_ITEMS.find((it) => it.keys[0] === key);
// "Roots": the ten key movements of the spinal cord injury examination, each
// asked through its first key muscle (the diaphragm levels are left out: C3 and
// C4 share it).
const ROOT_ITEMS = Object.entries(ROOT_FACTS).filter(([, f]) => f.move && f.keys?.length && f.keys[0] !== 'diaphragm').map(([root, f]) => ({ root, ...f }));
const rootItem = (key) => ROOT_ITEMS.find((it) => it.keys[0] === key);
const NO_SCOPE = ['palp', 'root']; // kinds with their own question list
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Hide the muscle's own names in its "how to feel it" sentence.
function maskNames(textIn, item) {
  const names = new Set([item.name[0], item.name[1]]);
  for (const k of item.keys) {
    const zh = app.byKey.get(k)?.[0]?.info.zh || '';
    names.add(zh); if (zh.includes('肌')) names.add(zh.slice(0, zh.lastIndexOf('肌') + 1));
    names.add(k); names.add(k.replace(/^.*?\b(?:head|part|belly) of /, ''));
  }
  let out = textIn;
  for (const n of [...names].filter((n) => n && n.length > 1).sort((a, b) => b.length - a.length)) out = out.replace(new RegExp(reEsc(n), 'gi'), '＿＿');
  return out;
}
// The muscles and their tendons listed at a landmark (the 'tendon' system also
// holds ligaments, retinacula and fascia: those are left out of the answers).
const NOT_MUSCLE = /ligament|retinacul|fascia|aponeuros|membrane|menisc|labrum|capsule|tract|band|sheath|bursa|linea/;
const softAt = (x) => x.attach.filter((k) => { const s = app.byKey.get(k)?.[0]?.sys; return s === 'muscle' || (s === 'tendon' && !NOT_MUSCLE.test(k)); });
const NERVE_LIST = NERVES.flatMap((c) => c.items.map((n) => ({ ...n, cat: c.cat[1] })));
const nerveOf = (id) => NERVE_LIST.find((n) => n.id === id);
const MOTION_LIST = MOTIONS.flatMap((c) => c.items);
// key -> ids of the movements where that muscle is a prime mover
let primeIndex = null;
function primeOf(key) {
  if (!primeIndex || !primeIndex.ready) {
    primeIndex = new Map();
    primeIndex.ready = app.ready; // rebuild once the model has loaded
    const keys = [...app.byKey.keys()];
    for (const m of MOTION_LIST) for (const spec of m.prime) {
      const re = new RegExp(spec.replace(/^[RL]:/, ''));
      for (const k of keys) if (re.test(k)) { if (!primeIndex.has(k)) primeIndex.set(k, new Set()); primeIndex.get(k).add(m.id); }
    }
  }
  return [...(primeIndex.get(key) || [])];
}
const canAsk = {
  name: () => true,
  find: (p) => (p.sys === 'muscle' && p.layer === 1) || p.sys === 'bone',
  nerve: (p) => p.sys === 'muscle' && !!p.info.nv?.length,
  action: (p) => p.sys === 'muscle' && primeOf(p.key).length > 0,
  card: () => true,
  landmark: (p) => p.sys === 'bone' && !!landmarks?.[p.key]?.length,
  spot: (p) => p.sys === 'bone' && !!landmarks?.[p.key]?.length,
  palp: (p) => !!palpItem(p.key) && !!text(p.key).p,
  root: (p) => !!rootItem(p.key),
  attach: (p) => p.sys === 'bone' && !!landmarks?.[p.key]?.some((x) => softAt(x).length),
};

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function createQuiz(api) {
  const cfg = api.store.get('quizCfg', { scope: 'm1', area: 'all', kind: 'mix', n: 10 });
  let st = { phase: 'setup' };

  const scope = () => SCOPES.find((s) => s.id === cfg.scope) || SCOPES[0];
  const area = () => AREAS.find((a) => a.id === cfg.area) || AREAS[0];

  function pool() {
    const sc = scope(), ar = area();
    const missed = api.store.get('quizMissed', {});
    const keys = new Map();
    for (const p of app.parts) {
      if (LM_KINDS.includes(cfg.kind) || NO_SCOPE.includes(cfg.kind) ? (cfg.scope === 'missed' && !(p.key in missed)) : !sc.test(p, missed)) continue;
      if (canAsk[cfg.kind] && !canAsk[cfg.kind](p)) continue;
      if (ar.regions && !ar.regions.includes(p.region)) continue;
      if (!keys.has(p.key) || p.side === 'R') keys.set(p.key, p);
    }
    return [...keys.values()];
  }

  function start() {
    const all = pool();
    if (all.length < 4) { api.toast(cfg.scope === 'missed' ? t('答錯過的題目還不到 4 個，先去考別的範圍吧') : t('這個範圍的題目太少，換一個範圍試試')); return; }
    api.enter();
    st = { phase: 'run', i: 0, score: 0, wrong: [], order: shuffle(all.slice()).slice(0, Math.min(cfg.n, all.length)), all };
    const box = boxOfParts(all);
    frameBox(box.isEmpty() ? app.bounds : box, viewDir('front'), { pad: 1.05 });
    next();
  }

  function next() {
    if (st.i >= st.order.length) return finish();
    const target = st.order[st.i];
    let kind = cfg.kind;
    if (kind === 'mix') {
      const options = ['name', 'name', 'find', 'nerve', 'action'].filter((k) => canAsk[k](target));
      kind = options[Math.floor(Math.random() * options.length)];
    } else if (!canAsk[kind]?.(target)) kind = 'name';
    const q = { target, kind, answered: false, tapped: null };
    if (kind === 'nerve' || kind === 'action') {
      // q.right: every correct answer; q.opts: one correct + three wrong ones
      const right = kind === 'nerve' ? target.info.nv : primeOf(target.key);
      const all = kind === 'nerve' ? NERVE_LIST : MOTION_LIST;
      // Pick the shown right answer once: a random index inside find() was
      // re-rolled for every item and could miss them all (1 start in ~50).
      const pick = right[Math.floor(Math.random() * right.length)];
      const mine = all.find((x) => x.id === pick);
      const wrong = all.filter((x) => !right.includes(x.id));
      // prefer distractors from the same body area so the question is not too easy
      const near = shuffle(wrong.filter((x) => (kind === 'nerve' ? x.cat === mine.cat : MOTIONS.find((c) => c.items.includes(x)) === MOTIONS.find((c) => c.items.includes(mine)))));
      const far = shuffle(wrong.filter((x) => !near.includes(x)));
      q.right = right;
      q.opts = shuffle([mine, ...near.concat(far).slice(0, 3)]).map((x) => ({ id: x.id, name: x.name }));
    }
    if (kind === 'landmark') {
      // One landmark of this bone, shown as a dot; three other landmark names,
      // first from the same bone, then from bones of the same region.
      const list = landmarks[target.key], i = Math.floor(Math.random() * list.length), id = (k, j) => `${k}#${j}`;
      const others = (keys) => shuffle(keys.flatMap((k) => landmarks[k].map((x, j) => ({ id: id(k, j), name: [x.zh, x.en] }))));
      const sameBone = shuffle(list.map((x, j) => ({ id: id(target.key, j), name: [x.zh, x.en] })).filter((o) => o.id !== id(target.key, i)));
      const region = others(st.all.filter((p) => p.key !== target.key && p.region === target.region).map((p) => p.key));
      const rest = others(st.all.filter((p) => p.key !== target.key && p.region !== target.region).map((p) => p.key));
      q.right = [id(target.key, i)];
      q.opts = shuffle([{ id: id(target.key, i), name: [list[i].zh, list[i].en] }, ...sameBone.concat(region, rest).slice(0, 3)]);
      q.lm = list[i];
      q.pt = landmarkPoint(target, list[i].attach, list[i].near);
    }
    if (kind === 'attach') {
      // A named landmark on the bone: which muscle or tendon attaches there?
      // Wrong options come first from the other landmarks of the same bone,
      // then from muscles of the same region.
      const list = landmarks[target.key].filter((x) => softAt(x).length);
      const x = list[Math.floor(Math.random() * list.length)], soft = softAt(x);
      const pick = soft[Math.floor(Math.random() * soft.length)];
      const sameBone = shuffle([...new Set(landmarks[target.key].flatMap(softAt))].filter((k) => !x.attach.includes(k)));
      const muscles = [...app.byKey.entries()].filter(([k, ps]) => ps[0].sys === 'muscle' && !x.attach.includes(k) && !sameBone.includes(k));
      const near = shuffle(muscles.filter(([, ps]) => ps[0].region === target.region).map(([k]) => k));
      const far = shuffle(muscles.filter(([, ps]) => ps[0].region !== target.region).map(([k]) => k));
      q.right = soft;
      q.opts = shuffle([pick, ...sameBone.concat(near, far).slice(0, 3)]).map((k) => ({ id: k }));
      q.lm = x;
      q.pt = landmarkPoint(target, x.attach, x.near);
    }
    if (kind === 'root') {
      // A key movement with its muscles lit: which root does it test? Wrong
      // options come first from the same limb.
      const item = rootItem(target.key), limb = (r) => r[0] === 'C' || r[0] === 'T';
      const others = ROOT_ITEMS.filter((it) => it !== item);
      const near = shuffle(others.filter((it) => limb(it.root) === limb(item.root))), far = shuffle(others.filter((it) => limb(it.root) !== limb(item.root)));
      q.item = item; q.right = [item.root];
      q.opts = shuffle([item, ...near.concat(far).slice(0, 3)]).map((it) => ({ id: it.root }));
    }
    if (kind === 'palp') {
      // The masked "how to feel it" sentence; pick the muscle. Wrong options
      // come first from the same muscle tour (same body area).
      const item = palpItem(target.key);
      const others = PALP_ITEMS.filter((it) => it !== item);
      const near = shuffle(others.filter((it) => it.tour === item.tour)), far = shuffle(others.filter((it) => it.tour !== item.tour));
      q.item = item; q.how = maskNames(text(target.key).p, item);
      q.right = [item.keys[0]];
      q.opts = shuffle([item, ...near.concat(far).slice(0, 3)]).map((it) => ({ id: it.keys[0], name: it.name }));
    }
    if (kind === 'spot') {
      // Show a landmark's name; the user taps the spot on the bone. Right when
      // the tap is within 2.5 cm of the estimated point (a third of the bone's
      // size on small bones such as the carpals).
      const list = landmarks[target.key];
      q.lm = list[Math.floor(Math.random() * list.length)];
      q.pt = landmarkPoint(target, q.lm.attach, q.lm.near);
      const size = target.box.getSize(new THREE.Vector3()).length();
      q.radius = Math.min(0.025, Math.max(0.008, size / 3));
    }
    if (kind === 'name') {
      const same = st.all.filter((p) => p.key !== target.key);
      const near = shuffle(same.filter((p) => p.region === target.region));
      const far = shuffle(same.filter((p) => p.region !== target.region));
      q.choices = shuffle([target, ...near.concat(far).slice(0, 3)]);
    }
    st.q = q;
    applyOverlay();
    if ((kind === 'landmark' || kind === 'attach') && q.pt) {
      const dir = landmarkViewDir(q.pt, q.target);
      frameBox(new THREE.Box3().setFromCenterAndSize(q.pt.at.clone().add(target.mesh.position), new THREE.Vector3(0.16, 0.16, 0.16)), dir);
    } else if (kind === 'spot' && q.pt?.normal) {
      // Look at the whole bone from the side the landmark faces (blended with
      // the usual outward view), so it is in sight without giving away the spot.
      const dir = api.outwardDir([target]).clone().normalize().add(q.pt.normal.clone().multiplyScalar(1.2)).normalize();
      focusParts([target], dir, { pad: 2.1 });
    } else if (kind !== 'find') focusParts([target], api.outwardDir([target]), { pad: 2.1 });
    api.rerender();
  }

  function applyOverlay() {
    const q = st.q; if (!q) return;
    const tg = q.target;
    const softT = tg.sys === 'muscle' || tg.sys === 'tendon';
    app.state.overlay = (p) => {
      const soft = p.sys === 'muscle' || p.sys === 'tendon', hard = p.sys === 'bone' || p.sys === 'joint';
      if (q.kind === 'find') {
        if (q.answered && p.key === tg.key) return { visible: true, opacity: 1, tint: GOOD };
        if (q.answered && q.tapped && p === q.tapped && p.key !== tg.key) return { visible: true, opacity: 1, tint: BAD };
        if (p.sys === 'skin') return { visible: false };
        if (softT) return soft ? { visible: true, opacity: 1, pickable: !q.answered } : hard ? { visible: true, opacity: 1, pickable: false } : { visible: false };
        return hard ? { visible: true, opacity: 1, pickable: !q.answered && p.sys === 'bone' } : { visible: false };
      }
      if (q.kind === 'spot') return p === tg ? { visible: true, opacity: 1, pickable: !q.answered } : p.sys === 'skin' ? { visible: false } : { visible: p.sys === 'bone' || p.sys === 'joint' || p.sys === 'muscle', opacity: p.sys === 'muscle' ? 0.06 : 0.25, pickable: false };
      if (q.kind === 'root') {
        if (q.item.keys.includes(p.key) && p.side !== 'L') return { visible: true, opacity: 1, tint: q.answered ? GOOD : ASK, pickable: false };
        return p.sys === 'skin' ? { visible: false } : { visible: p.sys === 'bone' || p.sys === 'joint' || p.sys === 'muscle', opacity: p.sys === 'muscle' ? 0.1 : 0.35, pickable: false };
      }
      if (q.kind === 'palp') {
        if (q.answered && q.item.keys.includes(p.key) && p.side !== 'L') return { visible: true, opacity: 1, tint: GOOD, pickable: false };
        return p.sys === 'skin' ? { visible: false } : { visible: p.sys === 'bone' || p.sys === 'joint' || p.sys === 'muscle', opacity: p.sys === 'muscle' ? 0.12 : 0.3, pickable: false };
      }
      if (q.kind === 'attach') return p === tg ? { visible: true, opacity: 1, pickable: false }
        : q.answered && q.right.includes(p.key) && (!p.side || p.side === tg.side || !tg.side) ? { visible: true, opacity: 1, tint: GOOD, pickable: false }
        : p.sys === 'skin' ? { visible: false } : { visible: p.sys === 'bone' || p.sys === 'joint' || p.sys === 'muscle', opacity: p.sys === 'muscle' ? 0.06 : 0.25, pickable: false };
      if (q.kind === 'landmark') return p === tg ? { visible: true, opacity: 1, pickable: false } : p.sys === 'skin' ? { visible: false } : { visible: p.sys === 'bone' || p.sys === 'joint' || p.sys === 'muscle', opacity: p.sys === 'muscle' ? 0.06 : 0.25, pickable: false };
      if (p.key === tg.key && (p === tg || !tg.side)) return { visible: true, opacity: 1, tint: q.answered ? GOOD : ASK, pickable: false };
      if (p.sys === 'skin') return { visible: false };
      if (softT) return soft ? { visible: true, opacity: 0.07, pickable: false } : hard ? { visible: true, opacity: 1, pickable: false } : { visible: false };
      if (tg.sys === 'bone') return hard ? { visible: true, opacity: 0.2, pickable: false } : { visible: false };
      return p.sys === tg.sys ? { visible: true, opacity: 0.16, pickable: false } : hard ? { visible: true, opacity: 0.12, pickable: false } : { visible: false };
    };
    if (q.kind === 'spot') {
      const marks = [];
      if (q.answered && q.pt) marks.push({ part: tg, at: q.pt.at, text: L([q.lm.zh, q.lm.en]), cls: 'lm' });
      if (q.answered && q.tapAt) marks.push({ part: tg, at: q.tapAt, text: t('你點的'), cls: q.correct ? 'good' : 'warn' });
      setExtraLabels(marks);
    } else if (q.kind === 'attach') setExtraLabels(q.pt ? [{ part: tg, at: q.pt.at, text: L([q.lm.zh, q.lm.en]), cls: 'lm' }] : []);
    else if (q.kind === 'landmark') setExtraLabels(q.pt ? [{ part: tg, at: q.pt.at, text: q.answered ? L([q.lm.zh, q.lm.en]) : '?', cls: 'lm' }] : []);
    else setExtraLabels(q.answered ? [{ part: tg, cls: 'good' }] : []);
    refresh();
  }

  function answer(correct, tapped) {
    const q = st.q; if (!q || q.answered) return;
    q.answered = true; q.correct = correct; q.tapped = tapped || null;
    if (correct) st.score++; else st.wrong.push(q.target);
    // "My misses" notebook: a wrong answer adds the structure, two right
    // answers in a row take it out again.
    const missed = api.store.get('quizMissed', {}), k = q.target.key;
    if (!correct) missed[k] = 2; else if (k in missed) { missed[k] -= 1; if (missed[k] <= 0) delete missed[k]; }
    api.store.set('quizMissed', missed);
    applyOverlay();
    if (q.kind === 'find') focusParts([q.target], api.outwardDir([q.target]), { pad: 2.2 });
    if (q.kind === 'palp') { const ps = q.item.keys.flatMap((k) => app.byKey.get(k) || []).filter((p) => p.side !== 'L'); focusParts(ps, api.outwardDir(ps), { pad: 1.8 }); }
    if (q.kind === 'spot' && q.pt && !q.tapAt) {
      const dir = landmarkViewDir(q.pt, q.target);
      frameBox(new THREE.Box3().setFromCenterAndSize(q.pt.at.clone().add(q.target.mesh.position), new THREE.Vector3(0.16, 0.16, 0.16)), dir);
    }
    api.rerender();
  }

  function finish() {
    st.phase = 'done';
    const id = `${cfg.scope}.${cfg.area}`;
    const best = api.store.get('quizBest', {});
    const pct = Math.round((st.score / st.order.length) * 100);
    st.pct = pct; st.isBest = !(id in best) || pct > best[id];
    if (st.isBest) { best[id] = pct; api.store.set('quizBest', best); }
    app.state.overlay = null; setExtraLabels([]); refresh();
    api.rerender();
  }

  function html() {
    const seg = (name, list, cur) => `<div class="seg" style="margin-bottom:8px">${list.map((o) => `<button data-act="quiz-set" data-k="${name}" data-v="${o.id}" aria-pressed="${o.id === cur}">${esc(L(o.name))}</button>`).join('')}</div>`;
    if (st.phase === 'setup') {
      if (LM_KINDS.includes(cfg.kind) && !landmarks && !landmarksLoading) {
        landmarksLoading = true;
        fetch('data/landmarks.json').then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
          .then((d) => { landmarks = d; }).catch(() => { landmarks = {}; }).finally(() => { landmarksLoading = false; api.rerender(); });
      }
      const best = api.store.get('quizBest', {})[`${cfg.scope}.${cfg.area}`];
      return `<p class="hint">${t('選好範圍就開始。答錯沒關係，答完會告訴你正確答案在哪裡。')}</p>
        <div class="h3">${t('考什麼')}</div>${seg('scope', SCOPES, cfg.scope)}
        <div class="h3">${t('哪個部位')}</div>${seg('area', AREAS, cfg.area)}
        <div class="h3">${t('怎麼考')}</div>${seg('kind', KINDS, cfg.kind).replace('class="seg"', 'class="seg seg-3"')}
        <div class="h3">${t('幾題')}</div>${seg('n', [5, 10, 20].map((n) => ({ id: n, name: [n + ' 題', String(n)] })), cfg.n)}
        ${LM_KINDS.includes(cfg.kind) ? `<p class="hint">${t('骨頭標記測驗只考骨頭（「考什麼」只看「答錯過的」）。')}</p>` : ''}
        ${cfg.kind === 'root' ? `<p class="hint">${t('考檢查神經根常用的 10 個代表動作（上肢 5 個、下肢 5 個；「考什麼」只看「答錯過的」）。')}</p>` : ''}
        ${cfg.kind === 'palp' ? `<p class="hint">${t('只考有「怎麼摸到它」說明的肌肉（「考什麼」只看「答錯過的」）。')}</p>` : ''}
        <p class="hint" style="margin-top:10px">${t('這個範圍共有 {n} 個構造', { n: pool().length })}${best !== undefined ? '　·　' + t('你的最高紀錄 {n} 分', { n: best }) : ''}</p>
        <div class="cta"><button class="btn primary wide" data-act="quiz-start">${t('開始測驗')}</button></div>`;
    }
    if (st.phase === 'done') {
      return `<div class="score-big">${t('{n} 分', { n: st.pct })}</div>
        <div class="score-sub">${t('答對 {a} / {b} 題', { a: st.score, b: st.order.length })}${st.isBest ? '　·　' + t('新紀錄！') : ''}</div>
        ${st.wrong.length ? `<div class="h3">${t('答錯的再看一次（點一下就會帶你去看）')}</div><div class="chips" style="margin-bottom:14px">${st.wrong.map((p) => `<button class="chip" data-act="quiz-review" data-key="${esc(p.key)}">${esc(keyName(p.key))}</button>`).join('')}</div>` : `<p class="hint" style="text-align:center">${t('全部答對，太厲害了！')}</p>`}
        <div class="cta"><div class="grid2"><button class="btn primary" data-act="quiz-start">${t('再考一次')}</button><button class="btn" data-act="quiz-exit">${t('換範圍')}</button></div></div>`;
    }
    const q = st.q, tg = q.target;
    const kid = text(tg.key).kid;
    const head = `<div class="quiz-bar"><span>${t('第 {a} / {b} 題', { a: st.i + 1, b: st.order.length })}</span><div class="bar"><i style="width:${(st.i / st.order.length) * 100}%"></i></div><span>${t('答對 {n}', { n: st.score })}</span></div>`;
    // The verdict rides with the Next button so both stay in sight on a small phone.
    const after = q.answered ? `${kid ? `<div class="kid" data-lead="${t('簡單說：')}" style="margin-top:10px">${esc(kid)}</div>` : ''}
      <div class="cta"><div class="feedback ${q.correct ? 'good' : 'bad'}">${q.correct ? t('答對了！') : t('答案是「{name}」', { name: esc(tg.name) })}</div><button class="btn primary wide" data-act="quiz-next">${st.i + 1 >= st.order.length ? t('看成績') : t('下一題')}</button></div>` : '';
    if (q.kind === 'card') {
      const tx = text(tg.key), soft = tg.sys === 'muscle' || tg.sys === 'tendon';
      const rows = soft ? [[t('起點'), tx.o], [t('止點'), tx.i], [t('動作'), tx.a], [t('神經支配'), tx.n]] : [[t('簡單說：').replace(/[：:]\s*$/, ''), tx.kid], [t('重點'), tx.d]];
      return `${head}<div class="quiz-q">${esc(tg.name)}<small>${esc(tg.alt)}</small></div>
        ${q.flipped ? `<dl class="facts">${rows.filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
          <div class="cta"><div class="grid2"><button class="btn" data-act="quiz-know" data-v="0">${t('還不熟')}</button><button class="btn primary" data-act="quiz-know" data-v="1">${t('記得了')}</button></div></div>`
        : `<p class="hint">${soft ? t('先想想它的起點、止點、動作和神經，再翻面對答案。') : t('先想想它是什麼、在哪裡，再翻面對答案。')}</p>
          <div class="cta"><button class="btn primary wide" data-act="quiz-flip">${t('翻面看答案')}</button></div>`}`;
    }
    if (q.kind === 'spot') {
      const cm = q.dist != null ? (q.dist * 100).toFixed(1) : null;
      const verdict = q.correct ? t('答對了！') + (cm ? ' ' + t('離標記 {n} 公分', { n: cm }) : '')
        : cm ? t('差了 {n} 公分，黃點才是它', { n: cm }) : t('黃點才是它');
      return `${head}<div class="quiz-q">${t('請在骨頭上點出：{name}', { name: esc(L([q.lm.zh, q.lm.en])) })}<small>${esc(tg.name)}　·　${t('可以轉動、放大模型來找')}</small></div>
        ${q.answered ? `<p class="hint" style="margin-top:8px">${esc(q.lm.how[getLang()] || q.lm.how.zh)}</p><div class="cta"><div class="feedback ${q.correct ? 'good' : 'bad'}">${esc(verdict)}</div><button class="btn primary wide" data-act="quiz-next">${st.i + 1 >= st.order.length ? t('看成績') : t('下一題')}</button></div>`
          : `<button class="btn wide" data-act="quiz-skip">${t('不知道，看答案')}</button>`}`;
    }
    if (q.kind === 'root') {
      const f = q.item, verdict = q.correct ? t('答對了！') : t('答案是「{name}」', { name: f.root });
      return `${head}<div class="quiz-q">${t('這個動作主要檢查哪一節神經根？')}<small>${esc(L(f.move))}　·　${esc(f.keys.map((k) => keyName(k)).join(t('、')))}</small></div>
        <div class="grid2">${q.opts.map((o) => {
          const cls = q.answered ? (q.right.includes(o.id) ? 'right' : o.id === q.picked ? 'wrong' : '') : '';
          return `<button class="choice ${cls}" data-act="quiz-opt" data-id="${o.id}" ${q.answered ? 'disabled' : ''}><b>${o.id}</b></button>`;
        }).join('')}</div>${q.answered ? `<p class="hint" style="margin-top:8px">${esc(f.root)}${t('：')}${t('皮膚感覺點')} ${esc(L(f.skin))}${f.reflex ? (getLang() === 'en' ? '; ' : '；') + t('反射') + ' ' + esc(L(f.reflex)) : ''}</p><div class="cta"><div class="feedback ${q.correct ? 'good' : 'bad'}">${esc(verdict)}</div><button class="btn primary wide" data-act="quiz-next">${st.i + 1 >= st.order.length ? t('看成績') : t('下一題')}</button></div>` : ''}`;
    }
    if (q.kind === 'palp') {
      const verdict = q.correct ? t('答對了！') : t('答案是「{name}」', { name: L(q.item.name) });
      return `${head}<div class="quiz-q">${t('這樣摸到的是哪一塊肌肉？')}</div><p class="note">${esc(q.how)}</p>
        ${q.opts.map((o) => {
          const cls = q.answered ? (q.right.includes(o.id) ? 'right' : o.id === q.picked ? 'wrong' : '') : '';
          return `<button class="choice ${cls}" data-act="quiz-opt" data-id="${esc(o.id)}" ${q.answered ? 'disabled' : ''}><b>${esc(L(o.name))}</b><small>${esc(o.name[getLang() === 'en' ? 0 : 1])}</small></button>`;
        }).join('')}${q.answered ? `<div class="cta"><div class="feedback ${q.correct ? 'good' : 'bad'}">${esc(verdict)}</div><button class="btn primary wide" data-act="quiz-next">${st.i + 1 >= st.order.length ? t('看成績') : t('下一題')}</button></div>` : ''}`;
    }
    if (q.kind === 'attach') {
      const names = q.right.map((k) => keyName(k));
      const verdict = q.correct ? t('答對了！') + (names.length > 1 ? ' ' + t('（也可以是：{list}）', { list: names.filter((n) => n !== keyName(q.picked)).join(t('、')) }) : '')
        : t('答案是「{name}」', { name: names.join(t('、')) });
      return `${head}<div class="quiz-q">${t('哪一個附著在「{name}」？', { name: esc(L([q.lm.zh, q.lm.en])) })}<small>${esc(tg.name)}　·　${esc(tg.alt)}</small></div>
        ${q.opts.map((o) => {
          const cls = q.answered ? (q.right.includes(o.id) ? 'right' : o.id === q.picked ? 'wrong' : '') : '';
          return `<button class="choice ${cls}" data-act="quiz-opt" data-id="${esc(o.id)}" ${q.answered ? 'disabled' : ''}><b>${esc(keyName(o.id))}</b><small>${esc(keyAlt(o.id))}</small></button>`;
        }).join('')}${q.answered ? `<p class="hint" style="margin-top:8px">${esc(t('附著在這裡的：{list}', { list: q.lm.attach.map((k) => keyName(k)).join(t('、')) }))}</p><div class="cta"><div class="feedback ${q.correct ? 'good' : 'bad'}">${esc(verdict)}</div><button class="btn primary wide" data-act="quiz-next">${st.i + 1 >= st.order.length ? t('看成績') : t('下一題')}</button></div>` : ''}`;
    }
    if (q.kind === 'landmark') {
      const verdict = q.correct ? t('答對了！') : t('答案是「{name}」', { name: L([q.lm.zh, q.lm.en]) });
      return `${head}<div class="quiz-q">${t('黃點是哪一個骨頭標記？')}<small>${esc(tg.name)}　·　${esc(tg.alt)}</small></div>
        ${q.opts.map((o) => {
          const cls = q.answered ? (q.right.includes(o.id) ? 'right' : o.id === q.picked ? 'wrong' : '') : '';
          return `<button class="choice ${cls}" data-act="quiz-opt" data-id="${esc(o.id)}" ${q.answered ? 'disabled' : ''}><b>${esc(L(o.name))}</b><small>${esc(o.name[getLang() === 'en' ? 0 : 1])}</small></button>`;
        }).join('')}${q.answered ? `<p class="hint" style="margin-top:8px">${esc(q.lm.how[getLang()] || q.lm.how.zh)}</p><div class="cta"><div class="feedback ${q.correct ? 'good' : 'bad'}">${esc(verdict)}</div><button class="btn primary wide" data-act="quiz-next">${st.i + 1 >= st.order.length ? t('看成績') : t('下一題')}</button></div>` : ''}`;
    }
    if (q.kind === 'nerve' || q.kind === 'action') {
      const rightNames = q.right.map((id) => L((q.kind === 'nerve' ? nerveOf(id) : MOTION_LIST.find((m) => m.id === id)).name));
      const verdict = q.correct ? t('答對了！') + (rightNames.length > 1 ? ' ' + t('（也可以是：{list}）', { list: rightNames.join(t('、')) }) : '')
        : t('答案是「{name}」', { name: rightNames.join(t('、')) });
      const afterOpt = q.answered ? `<div class="cta"><div class="feedback ${q.correct ? 'good' : 'bad'}">${esc(verdict)}</div><button class="btn primary wide" data-act="quiz-next">${st.i + 1 >= st.order.length ? t('看成績') : t('下一題')}</button></div>` : '';
      return `${head}<div class="quiz-q">${q.kind === 'nerve' ? t('黃色的肌肉由哪一條神經支配？') : t('黃色的肌肉主要負責哪一個動作？')}<small>${esc(tg.name)}　·　${esc(tg.alt)}</small></div>
        ${q.opts.map((o) => {
          const cls = q.answered ? (q.right.includes(o.id) ? 'right' : o.id === q.picked ? 'wrong' : '') : '';
          return `<button class="choice ${cls}" data-act="quiz-opt" data-id="${esc(o.id)}" ${q.answered ? 'disabled' : ''}><b>${esc(L(o.name))}</b><small>${esc(o.name[getLang() === 'en' ? 0 : 1])}</small></button>`;
        }).join('')}${afterOpt}`;
    }
    if (q.kind === 'find') {
      return `${head}<div class="quiz-q">${t('請在模型上點出：{name}', { name: esc(keyName(tg.key)) })}<small>${esc(keyAlt(tg.key))}　·　${t('可以轉動、放大模型來找（左右邊都算對）')}</small></div>
        ${q.answered ? after : `<button class="btn wide" data-act="quiz-skip">${t('不知道，看答案')}</button>`}`;
    }
    return `${head}<div class="quiz-q">${t('黃色亮起來的是什麼？')}<small>${esc(L(SYS[tg.sys]) || '')}</small></div>
      ${q.choices.map((c) => {
        const cls = q.answered ? (c.key === tg.key ? 'right' : c === q.tapped ? 'wrong' : '') : '';
        return `<button class="choice ${cls}" data-act="quiz-pick" data-key="${esc(c.key)}" ${q.answered ? 'disabled' : ''}><b>${esc(keyName(c.key))}</b><small>${esc(keyAlt(c.key))}</small></button>`;
      }).join('')}${after}`;
  }

  function act(name, el) {
    if (name === 'quiz-set') {
      const v = el.dataset.v;
      cfg[el.dataset.k] = el.dataset.k === 'n' ? Number(v) : v;
      api.store.set('quizCfg', cfg); api.rerender();
    } else if (name === 'quiz-start') start();
    else if (name === 'quiz-pick') {
      const q = st.q; const c = q.choices.find((p) => p.key === el.dataset.key);
      answer(c.key === q.target.key, c);
    } else if (name === 'quiz-opt') {
      const q = st.q; q.picked = el.dataset.id;
      answer(q.right.includes(el.dataset.id), null);
    } else if (name === 'quiz-flip') { st.q.flipped = true; api.rerender(); }
    else if (name === 'quiz-know') { answer(el.dataset.v === '1', null); st.i++; next(); }
    else if (name === 'quiz-skip') answer(false, null);
    else if (name === 'quiz-next') { st.i++; next(); }
    else if (name === 'quiz-exit') { stop(); api.leave(); api.rerender(); }
    else if (name === 'quiz-review') { const key = el.dataset.key; stop(); api.leave(); api.spotlightKey(key); }
  }

  function tap(part, point) {
    const q = st.q;
    if (st.phase !== 'run' || !q || q.answered || !part) return;
    if (q.kind === 'spot') {
      if (part !== q.target || !point || !q.pt) return;
      q.tapAt = point.clone().sub(part.mesh.position);
      q.dist = q.tapAt.distanceTo(q.pt.at);
      // A midline bone (jaw, sternum, skull…) has the landmark on both sides:
      // the mirror image across the bone's middle counts too.
      if (!part.side) {
        const cx = (part.box.min.x + part.box.max.x) / 2;
        q.dist = Math.min(q.dist, q.tapAt.distanceTo(q.pt.at.clone().setX(2 * cx - q.pt.at.x)));
      }
      answer(q.dist <= q.radius, null);
      return;
    }
    if (q.kind !== 'find') return;
    answer(part.key === q.target.key, part);
  }

  function stop() {
    st = { phase: 'setup' };
    app.state.overlay = null; setExtraLabels([]); refresh();
  }

  return { html, act, tap, stop, running: () => st.phase === 'run' };
}
