// Step 4 of the pipeline (only needed to rebuild models/extra.glb).
// Reads models/skeleton.glb back and writes every bone as plain world-space
// triangles, so tools/05-z-anatomy.py can fit the Z-Anatomy ligaments and
// nerves onto this skeleton.
//
//   node 04-dump-bones.mjs <out.json>
//
// Output: { "<english name>": { pos: [x, y, z, ...], idx: [a, b, c, ...] } }

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2];
if (!out) { console.error('usage: node 04-dump-bones.mjs <out.json>'); process.exit(1); }

const { parts, info } = JSON.parse(fs.readFileSync(path.join(root, 'data', 'anatomy.json'), 'utf8'));
const byId = new Map(parts.map((p) => [p.id, p]));

const glb = fs.readFileSync(path.join(root, 'models', 'skeleton.glb'));
const jsonLen = glb.readUInt32LE(12);
const gltf = JSON.parse(glb.subarray(20, 20 + jsonLen).toString('utf8'));
const bin = glb.subarray(20 + jsonLen + 8);

await MeshoptDecoder.ready;
const views = gltf.bufferViews.map((v) => {
  const m = v.extensions?.EXT_meshopt_compression;
  if (!m) return bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
  const target = new Uint8Array(m.count * m.byteStride);
  MeshoptDecoder.decodeGltfBuffer(target, m.count, m.byteStride, bin.subarray(m.byteOffset || 0, (m.byteOffset || 0) + m.byteLength), m.mode, m.filter);
  return target;
});
const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NORM = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };
const SIZE = { SCALAR: 1, VEC3: 3 };
function read(i) {
  const a = gltf.accessors[i], v = views[a.bufferView], T = TYPES[a.componentType], n = SIZE[a.type];
  const stride = gltf.bufferViews[a.bufferView].byteStride || gltf.bufferViews[a.bufferView].extensions?.EXT_meshopt_compression?.byteStride || T.BYTES_PER_ELEMENT * n;
  const dv = new DataView(v.buffer, v.byteOffset + (a.byteOffset || 0));
  const get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
  const res = new Float64Array(a.count * n);
  for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) {
    const raw = dv[get](k * stride + c * T.BYTES_PER_ELEMENT, true);
    res[k * n + c] = a.normalized ? raw / NORM[a.componentType] : raw;
  }
  return res;
}

const result = {};
for (const node of gltf.nodes) {
  const p = byId.get(node.name);
  if (!p || node.mesh === undefined || info[p.key].sys !== 'bone') continue;
  const prim = gltf.meshes[node.mesh].primitives[0];
  const pos = read(prim.attributes.POSITION), idx = read(prim.indices);
  const s = node.scale || [1, 1, 1], t = node.translation || [0, 0, 0];
  if (node.rotation && node.rotation.some((x, i) => Math.abs(x - [0, 0, 0, 1][i]) > 1e-9)) throw new Error('rotated node: ' + node.name);
  const w = new Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) for (let c = 0; c < 3; c++) w[i + c] = +(pos[i + c] * s[c] + t[c]).toFixed(5);
  result[p.en] = { pos: w, idx: Array.from(idx) };
}
fs.writeFileSync(out, JSON.stringify(result));
console.log(`${Object.keys(result).length} bones written to ${out}`);
