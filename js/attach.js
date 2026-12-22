// Origin / insertion maps.
// For the chosen muscle(s) we look for bone surface that lies within a few
// millimetres of the muscle and paint it: red = origin, blue = insertion,
// purple = both ends sit on this bone. Which bone counts as origin or
// insertion comes from the `ob` / `ib` keywords in the content data.

import * as THREE from '../vendor/three.module.min.js';
import { app, refresh, viewDir } from './core.js';

const NEAR = 0.005; // metres
const TOUCH2 = 0.0012 * 0.0012;
const COLORS = { o: new THREE.Color('#ff3b30'), i: new THREE.Color('#2f7bff'), b: new THREE.Color('#b44dff') };
const painted = new Set();

function keywordMatch(boneKey, words) {
  if (!words) return false;
  return words.some((w) => {
    if (w === 'rib') return /\brib\b|costal cartilage/.test(boneKey);
    if (w === 'vertebra') return /vertebra|^atlas$|^axis$/.test(boneKey);
    if (w === 'sternum') return /sternum|manubrium|xiphoid/.test(boneKey);
    return boneKey.includes(w);
  });
}

// Sample points on the muscle surface (vertices, edge midpoints and face
// centres) into a hash grid so "is there muscle near this spot?" is fast.
function buildGrid(parts) {
  const grid = new Map();
  const pts = [];
  const add = (x, y, z) => {
    const k = `${Math.floor(x / NEAR)},${Math.floor(y / NEAR)},${Math.floor(z / NEAR)}`;
    let cell = grid.get(k);
    if (!cell) grid.set(k, (cell = []));
    cell.push(pts.length);
    pts.push(x, y, z);
  };
  for (const p of parts) {
    const a = p.mesh.geometry.attributes.position.array;
    const idx = p.mesh.geometry.index.array;
    for (let i = 0; i < a.length; i += 3) add(a[i], a[i + 1], a[i + 2]);
    for (let t = 0; t < idx.length; t += 3) {
      const i = idx[t] * 3, j = idx[t + 1] * 3, k = idx[t + 2] * 3;
      add((a[i] + a[j]) / 2, (a[i + 1] + a[j + 1]) / 2, (a[i + 2] + a[j + 2]) / 2);
      add((a[j] + a[k]) / 2, (a[j + 1] + a[k + 1]) / 2, (a[j + 2] + a[k + 2]) / 2);
      add((a[i] + a[j] + a[k]) / 3, (a[i + 1] + a[j + 1] + a[k + 1]) / 3, (a[i + 2] + a[j + 2] + a[k + 2]) / 3);
    }
  }
  return { grid, pts };
}

// Returns { o, i, b } = number of bones painted per kind.
export function showAttachments(muscles) {
  clearAttachments();
  const count = { o: 0, i: 0, b: 0 };
  if (!muscles.length) return count;
  const box = new THREE.Box3();
  for (const m of muscles) box.union(m.box);
  box.expandByScalar(NEAR);
  const { grid, pts } = buildGrid(muscles);
  const ob = [...new Set(muscles.flatMap((m) => m.info.ob || []))];
  const ib = [...new Set(muscles.flatMap((m) => m.info.ib || []))];
  const near2 = NEAR * NEAR;

  for (const bone of app.parts) {
    if (bone.sys !== 'bone' && bone.sys !== 'joint') continue;
    if (!bone.box.intersectsBox(box)) continue;
    const isO = keywordMatch(bone.key, ob), isI = keywordMatch(bone.key, ib);
    if (!isO && !isI) continue;
    const kind = isO && isI ? 'b' : isO ? 'o' : 'i';
    const a = bone.mesh.geometry.attributes.position.array;
    const nrm = bone.mesh.geometry.attributes.normal.array;
    const n = a.length / 3;
    let colors = null;
    for (let v = 0; v < n; v++) {
      const x = a[v * 3], y = a[v * 3 + 1], z = a[v * 3 + 2];
      if (x < box.min.x || x > box.max.x || y < box.min.y || y > box.max.y || z < box.min.z || z > box.max.z) continue;
      const nx = nrm[v * 3], ny = nrm[v * 3 + 1], nz = nrm[v * 3 + 2];
      const cx = Math.floor(x / NEAR), cy = Math.floor(y / NEAR), cz = Math.floor(z / NEAR);
      let hit = false;
      for (let dx = -1; dx <= 1 && !hit; dx++) for (let dy = -1; dy <= 1 && !hit; dy++) for (let dz = -1; dz <= 1 && !hit; dz++) {
        const cell = grid.get(`${cx + dx},${cy + dy},${cz + dz}`);
        if (!cell) continue;
        for (const pi of cell) {
          const ex = pts[pi] - x, ey = pts[pi + 1] - y, ez = pts[pi + 2] - z;
          const d2 = ex * ex + ey * ey + ez * ez;
          if (d2 >= near2) continue;
          // The muscle must sit on the outside of this bone surface, so the
          // far side of a thin bone (e.g. the hip blade) is not painted.
          if (d2 < TOUCH2 || ex * nx + ey * ny + ez * nz > 0) { hit = true; break; }
        }
      }
      if (!hit) continue;
      if (!colors) {
        colors = new Float32Array(n * 3);
        for (let k = 0; k < n; k++) { colors[k * 3] = bone.color.r; colors[k * 3 + 1] = bone.color.g; colors[k * 3 + 2] = bone.color.b; }
      }
      const c = COLORS[kind];
      colors[v * 3] = c.r; colors[v * 3 + 1] = c.g; colors[v * 3 + 2] = c.b;
    }
    if (!colors) continue;
    bone.mesh.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = bone.mesh.material;
    mat.vertexColors = true; mat.color.setRGB(1, 1, 1); mat.emissive.setRGB(0, 0, 0); mat.needsUpdate = true;
    bone.painted = true;
    painted.add(bone);
    count[kind]++;
  }
  refresh();
  return count;
}

export function clearAttachments() {
  for (const bone of painted) {
    bone.mesh.geometry.deleteAttribute('color');
    bone.mesh.material.vertexColors = false;
    bone.mesh.material.needsUpdate = true;
    bone.painted = false;
  }
  const had = painted.size > 0;
  painted.clear();
  if (had) refresh();
}

export const paintedBones = () => [...painted];

// Where on a bone a landmark sits, estimated from the structures attached
// there: the bone surface touched by the most of them (within REACH).
// `near` ('top', 'bottom', 'front', 'back', 'medial', 'lateral', or two of
// them such as 'bottom back': end first, then side) picks the matching end of that surface: in this
// model a muscle and its tendon are one piece, so the quadriceps, for example,
// touch the kneecap at both ends. With nothing attached, `near` alone puts the
// point at that end of the bone. A midline bone (jaw, sternum, skull…) uses
// the right-side structures, so a spot that is on the body's midline (the chin,
// the jugular notch, the median sacral crest) comes out a centimetre to the
// right: the extra word 'mid' moves it onto the bone's middle (see below).
// 'out40' instead puts it 40 % of the way from the middle to the bone's right
// edge (the supraorbital notch, the frontal eminence): the direction words
// alone cannot say "a third of the way out".
// Returns a vertex of the bone (geometry coordinates) and its normal, or null.
const REACH = 0.006; // metres
const MID_PULL = 3; // for a 'mid' landmark: how much more a millimetre sideways counts than one up or back
export function landmarkPoint(bone, keys, near) {
  const side = bone.side || 'R';
  const groups = keys.map((k) => (app.byKey.get(k) || []).filter((p) => !p.side || p.side === side)).filter((g) => g.length);
  const a = bone.mesh.geometry.attributes.position.array, nrm = bone.mesh.geometry.attributes.normal.array;
  const n = a.length / 3, hits = new Uint8Array(n), r2 = REACH * REACH;
  // The body's right side is at -x, so "lateral" is -x on the right.
  const lat = side === 'R' ? -1 : 1;
  const AXES = { top: [0, 1, 0], bottom: [0, -1, 0], front: [0, 0, 1], back: [0, 0, -1], medial: [-lat, 0, 0], lateral: [lat, 0, 0] };
  const words = (near || '').split(' ').filter((w) => AXES[w]);
  // How far across a midline bone the spot is: 0 for 'mid', 0.4 for 'out40'; null when not said.
  const outWord = (near || '').split(' ').find((w) => /^out\d{1,2}$/.test(w));
  const across = bone.side ? null : (near || '').split(' ').includes('mid') ? 0 : outWord ? Number(outWord.slice(3)) / 100 : null;
  const mid = across !== null;
  const hint = words.length > 0, dir = new THREE.Vector3();
  for (const w of words) dir.add(new THREE.Vector3(...AXES[w]));
  if (hint) dir.normalize();
  if (!groups.length && !hint && !mid) return null;
  const box = bone.box.clone().expandByScalar(REACH);
  for (const g of groups) {
    const { grid, pts } = buildGrid(g.filter((p) => p.box.intersectsBox(box)));
    if (!pts.length) continue;
    for (let v = 0; v < n; v++) {
      const x = a[v * 3], y = a[v * 3 + 1], z = a[v * 3 + 2];
      const cx = Math.floor(x / NEAR), cy = Math.floor(y / NEAR), cz = Math.floor(z / NEAR);
      let hit = false;
      for (let dx = -1; dx <= 1 && !hit; dx++) for (let dy = -1; dy <= 1 && !hit; dy++) for (let dz = -1; dz <= 1 && !hit; dz++) {
        const cell = grid.get(`${cx + dx},${cy + dy},${cz + dz}`);
        if (cell) for (const pi of cell) { const ex = pts[pi] - x, ey = pts[pi + 1] - y, ez = pts[pi + 2] - z; if (ex * ex + ey * ey + ez * ez < r2) { hit = true; break; } }
      }
      if (hit) hits[v]++;
    }
  }
  let best = 0, bare = false;
  for (let v = 0; v < n; v++) if (hits[v] > best) best = hits[v];
  if (!best) {
    if (!hint && !mid) return null;
    hits.fill(1); best = 1; bare = true; // nothing attached nearby: use the whole bone
  }
  if (hint) {
    // Keep the vertices touched by at least half of the structures, then the
    // part nearest the hinted end: the first word picks the end of the bone
    // (15 % of its extent that way when guided by attachments, 8 % for the
    // bare bone), a second word the side of that end (the outer 30 %).
    const min = Math.ceil(best / 2);
    words.forEach((w, k) => {
      const ax = AXES[w], proj = (v) => a[v * 3] * ax[0] + a[v * 3 + 1] * ax[1] + a[v * 3 + 2] * ax[2];
      let hi = -Infinity, lo = Infinity, top = -Infinity, low = Infinity;
      for (let v = 0; v < n; v++) {
        const q = proj(v); top = Math.max(top, q); low = Math.min(low, q);
        if (hits[v] >= min) { hi = Math.max(hi, q); lo = Math.min(lo, q); }
      }
      const keep = k === 0 ? (bare ? 0.08 : 0.15) * (top - low) : 0.3 * (hi - lo);
      for (let v = 0; v < n; v++) hits[v] = hits[v] >= min && proj(v) >= hi - keep ? best : 0;
    });
  }
  const c = new THREE.Vector3(), nm = new THREE.Vector3();
  let m = 0;
  for (let v = 0; v < n; v++) if (hits[v] === best) { c.x += a[v * 3]; c.y += a[v * 3 + 1]; c.z += a[v * 3 + 2]; nm.x += nrm[v * 3]; nm.y += nrm[v * 3 + 1]; nm.z += nrm[v * 3 + 2]; m++; }
  c.divideScalar(m);
  // Snap to the nearest of those vertices so the dot sits on the bone.
  let pick = -1, pd = Infinity;
  for (let v = 0; v < n; v++) if (hits[v] === best) { const q = (a[v * 3] - c.x) ** 2 + (a[v * 3 + 1] - c.y) ** 2 + (a[v * 3 + 2] - c.z) ** 2; if (q < pd) { pd = q; pick = v; } }
  let normal = nm.lengthSq() ? nm.normalize() : (hint ? dir.clone() : null);
  if (mid) {
    // On the midline (or a set part of the way out): from the spot found
    // above, go sideways to the middle of the bone (or that far out to the
    // right) and take the surface there that faces the same way (not the far
    // side of a thin bone: the back of the sternum, the inside of the chin).
    // The way it faces is the hint when there is one ('front mid'), or else
    // the way the spot found above faces; never sideways.
    const cx = (bone.box.min.x + bone.box.max.x) / 2 + lat * across * (bone.box.max.x - bone.box.min.x) / 2;
    let face = hint ? dir.clone().setX(0) : new THREE.Vector3();
    if (face.lengthSq() < 1e-6 && normal) face = normal.clone().setX(0);
    const faces = face.lengthSq() > 1e-6;
    if (faces) face.normalize();
    // Each vertex facing that way: how far it is from the line through the
    // middle point along that direction (a step sideways counts MID_PULL times
    // as far, so a vertex close to the middle wins without needing one exactly
    // on it: the meshes are coarse), and how far out along the line it is.
    const off = (v) => {
      const ex = MID_PULL * (a[v * 3] - cx), ey = a[v * 3 + 1] - c.y, ez = a[v * 3 + 2] - c.z;
      const along = faces ? ey * face.y + ez * face.z : 0;
      return [Math.sqrt(Math.max(0, ex * ex + ey * ey + ez * ez - along * along)), along];
    };
    const ok = (v) => !faces || nrm[v * 3 + 1] * face.y + nrm[v * 3 + 2] * face.z >= 0.5;
    let least = Infinity;
    for (let v = 0; v < n; v++) if (ok(v)) least = Math.min(least, off(v)[0]);
    // Of the vertices about as near to the line as the nearest (2 mm), the
    // outermost: the surface a finger would meet first.
    let mp = -1, out = -Infinity;
    for (let v = 0; v < n; v++) if (ok(v)) { const [d, along] = off(v); if (d <= least + 0.002 && along > out) { out = along; mp = v; } }
    if (mp >= 0) {
      pick = mp;
      const own = new THREE.Vector3(0, nrm[mp * 3 + 1], nrm[mp * 3 + 2]);
      normal = own.lengthSq() > 1e-6 ? own.normalize() : (faces ? face : normal);
    }
  }
  return { at: new THREE.Vector3(a[pick * 3], a[pick * 3 + 1], a[pick * 3 + 2]), normal, count: bare ? 0 : best, of: groups.length };
}

// Which way to look at a landmark from: out of the bone surface, a little from
// the front (from behind on the spine and sacrum). Never from the body's midline side of a paired bone (limbs,
// scapula, ribs) or of a spot on one half of a midline bone (skull, jaw), where
// the trunk, the other leg or the skull itself would be in the way; never more
// than about 20 degrees from below (the shoulders, the other foot, the floor)
// and, on paired bones, not more than 45 degrees from above (through the thigh).
// If a bone still blocks that view, a few other directions are tried.
export function landmarkViewDir(pt, bone) {
  // A little from the front; from behind for the spine, the sacrum and the
  // back of the shoulder blade, which are felt from the back.
  const fromBack = bone.region === 'back' || bone.key === 'sacrum' || (bone.key === 'scapula' && pt.at.z < (bone.box.min.z + bone.box.max.z) / 2);
  const front = viewDir(fromBack ? 'back' : 'front');
  const d = (pt.normal || front).clone().add(front.clone().multiplyScalar(0.35));
  let side = bone.side;
  if (!side) {
    const c = (bone.box.min.x + bone.box.max.x) / 2, w = bone.box.max.x - bone.box.min.x;
    if (pt.at.x < c - 0.1 * w) side = 'R'; else if (pt.at.x > c + 0.1 * w) side = 'L';
  }
  // On the head and neck, lean the view out to that side so a spot on the jaw
  // or the side of the skull is seen from the side, not through the skull. (On
  // the trunk the arm and the hip are at the side: spine spots are seen from
  // behind.)
  // (Not for a spot on the inner half of a paired head bone, such as the
  // frontal process of the maxilla beside the nose: that is seen from the front.)
  const w = bone.box.max.x - bone.box.min.x, inner = bone.side && w > 0 && (bone.side === 'R' ? pt.at.x - bone.box.min.x : bone.box.max.x - pt.at.x) > 0.5 * w;
  if (side && !inner && (bone.region === 'head' || bone.region === 'neck')) d.x = side === 'R' ? Math.min(d.x, -0.7) : Math.max(d.x, 0.7);
  else if (side && !bone.side) d.x *= 0.4; // spine and sternum: mostly from behind or in front
  const first = clampView(d, pt, bone, side, front);
  // If another bone (or this one) is in the way, try a few other directions
  // and take the first clear one; if none is clear, keep the first.
  if (!blocked(pt, bone, first)) return first;
  const up = new THREE.Vector3(0, 1, 0), out = new THREE.Vector3(side === 'L' ? 1 : -1, 0, 0);
  // (From the front and a little below comes before "from behind": the hyoid
  // sits inside the arch of the jaw and is only clear from under the chin.)
  const tries = [first.clone().add(front), front.clone().add(up.clone().multiplyScalar(0.6)), first.clone().add(up),
    front.clone().add(out), first.clone().add(out), front.clone().add(up.clone().multiplyScalar(-0.35)),
    front.clone().negate().add(out.clone().multiplyScalar(0.5)), front.clone()];
  for (const t of tries) { const c = clampView(t, pt, bone, side, front); if (!blocked(pt, bone, c)) return c; }
  return first;
}
function clampView(v, pt, bone, side, front) {
  const d = v.clone();
  if (side) { const inward = side === 'R' ? 1 : -1; if (d.x * inward > 0) d.x = 0; }
  if (d.lengthSq() < 1e-6) d.copy(front);
  d.normalize();
  const h = Math.hypot(d.x, d.z);
  const lim = d.y < 0 ? 0.35 * h : bone.side ? h : Infinity;
  if (Math.abs(d.y) > lim) {
    if (h < 1e-3) { d.z = pt.at.z < (bone.box.min.z + bone.box.max.z) / 2 ? -1 : 1; d.y = Math.sign(d.y) * Math.min(Math.abs(d.y), d.y < 0 ? 0.35 : 1); }
    else d.y = Math.sign(d.y) * lim;
    d.normalize();
  }
  return d;
}
// Is a bone between the landmark and a camera 40 cm away in direction `dir`?
const ray = new THREE.Raycaster(), wbox = new THREE.Box3();
function blocked(pt, bone, dir) {
  const origin = pt.at.clone().add(bone.mesh.position).addScaledVector(dir, 0.004);
  ray.set(origin, dir); ray.far = 0.4;
  const near = [];
  for (const p of app.parts) {
    if (p.sys !== 'bone') continue;
    wbox.copy(p.box).translate(p.mesh.position);
    if (ray.ray.intersectsBox(wbox)) near.push(p.mesh);
  }
  return ray.intersectObjects(near, false).length > 0;
}
