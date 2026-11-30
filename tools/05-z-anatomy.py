"""Step 5 of the pipeline: build models/extra.glb (ligaments, joint cartilage
and peripheral nerves) from Z-Anatomy and fit it onto this app's skeleton.

    node   04-dump-bones.mjs bones.json
    python3 05-z-anatomy.py bones.json <z-anatomy dir> <bodyparts3d-4 dir>

<z-anatomy dir>     data-sources/z-anatomy of github.com/mhaney93/body-atlas
                    (connective-tissue.obj.gz, nervous/nerves.json,
                    nervous/landmarks.json) - Z-Anatomy exports, CC BY-SA 4.0.
<bodyparts3d-4 dir> public/models of github.com/ashemag/human-atlas
                    (atlas.json + anatomy-*.bin) - the BodyParts3D 4.0 bones the
                    ligament export was registered onto.

The app's models come from BodyParts3D 3.0, whose limbs are posed and sized a
little differently from 4.0 and from Z-Anatomy. So nothing is copied across as
is: every source bone is matched rigidly to the same bone here (ICP), and each
ligament or nerve vertex follows the bones it lies next to.

Writes models/extra.glb, updates models/manifest.json and writes
data/src/za-names.json (mesh id -> English name). The Chinese and English
text for these structures is hand-written in data/src/muscles-5.json,
data/src/other-4.json and their data/src/en/ twins. Run 02-build-data.mjs after.

Needs numpy and scipy.
"""
import gzip, json, os, re, struct, sys
import numpy as np
from scipy.spatial import cKDTree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BONES, ZDIR, BP4 = sys.argv[1:4]

# ---------------------------------------------------------------- what to take
# Z-Anatomy object name(s) -> key used in this app (lower-case English name).
LIGAMENTS = {
    'anterior longitudinal ligament': ['Anterior longitudinal ligament'],
    'posterior longitudinal ligament': ['Posterior longitudinal ligament'],
    'ligamenta flava': ['Ligamenta flava'],
    'interspinous ligaments': ['Interspinous ligaments'],
    'supraspinous ligament': ['Supraspinous ligament'],
    'nuchal ligament': ['Nuchal ligament'],
    'iliolumbar ligament': ['Iliolumbar ligament'],
    'anterior sacro-iliac ligament': ['Anterior sacro-iliac ligament'],
    'posterior sacro-iliac ligament': ['Posterior sacro-iliac ligament'],
    'sacrospinous ligament': ['Sacrospinous ligament'],
    'sacrotuberous ligament': ['Sacrotuberous ligament'],
    'acromioclavicular ligament': ['Acromioclavicular ligament'],
    'coraco-acromial ligament': ['Coraco-acromial ligament'],
    'coracohumeral ligament': ['Coracohumeral ligament'],
    'coracoclavicular ligament': ['Conoid ligament', 'Trapezoid ligament'],
    'costoclavicular ligament': ['Costoclavicular ligament'],
    'sternoclavicular ligaments': ['Anterior sternoclavicular ligament', 'Posterior sternoclavicular ligament'],
    'glenohumeral ligaments': ['Superior glenohumeral ligament', 'Middle glenohumeral ligament', 'Inferior glenohumeral ligament'],
    'transverse humeral ligament': ['Transverse humeral ligament'],
    'superior transverse scapular ligament': ['Superior transverse scapular ligament'],
    'annular ligament of radius': ['Annular ligament of radius'],
    'radial collateral ligament of elbow': ['Radial collateral ligament'],
    'ulnar collateral ligament of elbow': ['Ulnar collateral ligament'],
    'distal radio-ulnar ligaments': ['Dorsal radio-ulnar ligament', 'Palmar radio-ulnar ligament'],
    'dorsal radiocarpal ligament': ['Dorsal radiocarpal ligament'],
    'scapholunate ligament': ['Scapholunate interosseous ligament'],
    'lunotriquetral ligament': ['Lunotriquetral interosseous ligament'],
    'extensor retinaculum of wrist': ['Extensor retinaculum of wrist'],
    'iliofemoral ligament': ['Descending part of iliofemoral ligament', 'Transverse part of iliofemoral ligament'],
    'pubofemoral ligament': ['Pubofemoral ligament'],
    'ischiofemoral ligament': ['Ischiofemoral ligament'],
    'ligament of head of femur': ['Ligament of head of femur'],
    'anterior cruciate ligament': ['Anterior cruciate ligament'],
    'posterior cruciate ligament': ['Posterior cruciate ligament'],
    'tibial collateral ligament': ['Superficial part of tibial collateral ligament', 'Deep part of tibial collateral ligament'],
    'fibular collateral ligament': ['Fibular collateral ligament'],
    'oblique popliteal ligament': ['Oblique popliteal ligament'],
    'medial patellar retinaculum': ['Medial patellar retinaculum'],
    'lateral patellar retinaculum': ['Lateral patellar retinaculum'],
    'anterior talofibular ligament': ['Anterior talofibular ligament'],
    'posterior talofibular ligament': ['Posterior talofibular ligament'],
    'calcaneofibular ligament': ['Calcaneofibular ligament'],
    'anterior tibiofibular ligament': ['Anterior tibiofibular ligament'],
    'posterior tibiofibular ligament': ['Posterior tibiofibular ligament'],
    'deltoid ligament of ankle': ['Tibionavicular ligament', 'Tibiocalcaneal ligament', 'Posterior tibiotalar ligament'],
    'plantar calcaneonavicular ligament': ['Plantar calcaneonavicular ligament'],
    'plantar aponeurosis': ['Plantar aponeurosis'],
    'talocalcaneal interosseous ligament': ['Talocalcaneal interosseous ligament'],
    'superior extensor retinaculum of ankle': ['Superior extensor retinaculum of ankle'],
    'inferior extensor retinaculum of ankle': ['Inferior extensor retinaculum of ankle'],
    'flexor retinaculum of ankle': ['Flexor retinaculum of ankle'],
    'superior fibular retinaculum': ['Superior fibular retinaculum'],
    'lateral temporomandibular ligament': ['Lateral temporomandibular ligament'],
    # cartilage and discs
    'medial meniscus': ['Medial meniscus'],
    'lateral meniscus': ['Lateral meniscus'],
    'glenoid labrum': ['Glenoid labrum'],
    'acetabular labrum': ['Acetabular labrum'],
    'articular disc of distal radio-ulnar joint': ['Articular disc of distal radio-ulnar joint'],
    'articular disc of temporomandibular joint': ['Articular disc of temporomandibular joint'],
    'articular disc of acromioclavicular joint': ['Articular disc of acromioclavicular joint'],
    'articular disc of sternoclavicular joint': ['Articular disc of sternoclavicular joint'],
    'interpubic disc': ['Interpubic disc'],
}
NERVES = {
    'median nerve': ['Median nerve', 'Communicating branch of median nerve with ulnar nerve', 'Common palmar digital branches of median nerve', 'Proper palmar digital branches of median nerve', 'Muscular branches of median nerve', 'Palmar branch of median nerve'],
    'anterior interosseous nerve': ['Anterior interosseous nerve of forearm'],
    'ulnar nerve': ['Ulnar nerve', 'Deep branch of ulnar nerve', 'Dorsal branch of ulnar nerve', 'Dorsal digital branches of ulnar nerve', 'Muscular branches of ulnar nerve', 'Palmar branch of ulnar nerve', 'Superficial branch of ulnar nerve', 'Common palmar digital branches of ulnar nerve', 'Proper palmar digital branches of ulnar nerve'],
    'radial nerve': ['Radial nerve', 'Muscular branches of radial nerve', 'Inferior lateral brachial cutaneous nerve', 'Posterior antebrachial cutaneous nerve'],
    'posterior interosseous nerve': ['Deep branch of radial nerve', 'Posterior interosseous nerve of forearm'],
    'superficial branch of radial nerve': ['Superficial branch of radial nerve', 'Dorsal digital branches of radial nerve'],
    'axillary nerve': ['Axillary nerve', 'Muscular branches of axillary nerve', 'Superior lateral brachial cutaneous nerve'],
    'musculocutaneous nerve': ['Musculocutaneous nerve', 'Lateral antebrachial cutaneous nerve'],
    'medial antebrachial cutaneous nerve': ['Medial antebrachial cutaneous nerve', 'Anterior branch of medial antebrachial cutaneous nerve', 'Posterior branch of medial antebrachial cutaneous nerve'],
    'medial brachial cutaneous nerve': ['Medial brachial cutaneous nerve'],
    'lateral pectoral nerve': ['Lateral pectoral nerve'],
    'medial pectoral nerve': ['Medial pectoral nerve'],
    'subscapular nerves': ['Inferior subscapular nerve', 'Superior subscapular nerve'],
    'thoracodorsal nerve': ['Thoracodorsal nerve'],
    'dorsal scapular nerve': ['Dorsal scapular nerve'],
    'long thoracic nerve': ['Long thoracic nerve'],
    'suprascapular nerve': ['Suprascapular nerve'],
    'nerve to subclavius': ['Subclavian nerve'],
    'brachial plexus': ['Roots of brachial plexus', 'Superior trunk of brachial plexus', 'Middle trunk of brachial plexus', 'Inferior trunk of brachial plexus',
                        'Anterior division of superior trunk of brachial plexus', 'Posterior division of superior trunk of brachial plexus',
                        'Anterior division of middle trunk of brachial plexus', 'Posterior division of middle trunk of brachial plexus',
                        'Anterior division of inferior trunk of brachial plexus', 'Posterior division of inferior trunk of brachial plexus', 'Posterior cord of brachial plexus'],
    'accessory nerve': ['Accessory nerve (XI)'],
    'iliohypogastric nerve': ['Iliohypogastric nerve'],
    'ilio-inguinal nerve': ['Ilio-inguinal nerve'],
    'genitofemoral nerve': ['Genitofemoral nerve', 'Femoral branch of genitofemoral nerve', 'Genital branch of genitofemoral nerve'],
    'obturator nerve': ['Obturator nerve', 'Anterior branch of obturator nerve', 'Posterior branch of obturator nerve'],
    'femoral nerve': ['Femoral nerve', 'Anterior cutaneous branches of femoral nerve'],
    'saphenous nerve': ['Saphenous nerve', 'Infrapatellar branch of saphenous nerve', 'Medial crural cutaneous branches of saphenous nerve'],
    'lateral femoral cutaneous nerve': ['Lateral femoral cutaneous nerve'],
    'sciatic nerve': ['Sciatic nerve'],
    'common fibular nerve': ['Common fibular nerve', 'Sural communicating branch of common fibular nerve'],
    'deep fibular nerve': ['Deep fibular nerve', 'Dorsal digital branches of deep fibular nerve', 'Muscular branches of deep fibular nerve'],
    'superficial fibular nerve': ['Superficial fibular nerve', 'Dorsal digital branches of superficial fibular nerve', 'Intermediate dorsal cutaneous nerve of foot', 'Medial dorsal cutaneous nerve of foot'],
    'tibial nerve': ['Tibial nerve'],
    'medial plantar nerve': ['Medial plantar nerve', 'Common plantar digital branches of medial plantar nerve', 'Proper plantar digital branches of medial plantar nerve'],
    'lateral plantar nerve': ['Lateral plantar nerve', 'Common plantar digital branches of lateral plantar nerve', 'Proper plantar digital branches of lateral plantar nerve'],
    'sural nerve': ['Sural nerve', 'Medial sural cutaneous nerve'],
    'posterior femoral cutaneous nerve': ['Posterior femoral cutaneous nerve', 'Anterior root of posterior femoral cutaneous nerve', 'Posterior root of posterior femoral cutaneous nerve'],
    'superior gluteal nerve': ['Superior gluteal nerve'],
    'pudendal nerve': ['Pudendal nerve'],
    'nerve to piriformis': ['Nerve to piriformis muscle'],
    'nerve to quadratus femoris': ['Nerve to quadratus femoris muscle'],
    'intercostal nerves': ['Intercostal nerves'],
    'cauda equina': ['Cauda equina'],
    'spinal nerve roots': ['Anterior root of spinal nerve', 'Posterior root of spinal nerve'],
}
# Tube radius in metres. The source gives centre lines only, so thickness is
# schematic: thick enough to see and tap, with the big trunks a little thicker.
def nerve_radius(z_name):
    low = z_name.lower()
    if low == 'sciatic nerve': return .0038
    if low in ('tibial nerve', 'common fibular nerve', 'femoral nerve', 'median nerve', 'ulnar nerve', 'radial nerve'): return .0023
    if 'brachial plexus' in low or low in ('axillary nerve', 'musculocutaneous nerve', 'obturator nerve', 'cauda equina'): return .0019
    if 'digital' in low or 'muscular' in low: return .0008
    return .0012

# ---------------------------------------------------------------- fitting
rng = np.random.default_rng(7)
def surface_points(pos, tri, n=6000):
    a, b, c = pos[tri[:, 0]], pos[tri[:, 1]], pos[tri[:, 2]]
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1); pick = rng.choice(len(tri), n, p=area / area.sum())
    u, v = rng.random(n), rng.random(n); flip = u + v > 1; u[flip], v[flip] = 1 - u[flip], 1 - v[flip]
    return a[pick] + (b[pick] - a[pick]) * u[:, None] + (c[pick] - a[pick]) * v[:, None]
def kabsch(A, B):
    ca, cb = A.mean(0), B.mean(0); U, S, Vt = np.linalg.svd((A - ca).T @ (B - cb))
    d = np.sign(np.linalg.det(Vt.T @ U.T)); R = Vt.T @ np.diag([1, 1, d]) @ U.T
    return R, cb - R @ ca
def icp(src, dst):
    """Rigid fit of one bone onto the same bone here; trims the worst 20 % each round."""
    tree = cKDTree(dst); R = np.eye(3); t = dst.mean(0) - src.mean(0); rms = 1e9
    for _ in range(80):
        d, i = tree.query(src @ R.T + t); keep = np.argsort(d)[:int(np.ceil(len(d) * .8))]
        nxt = float(np.sqrt((d[keep] ** 2).mean())); R, t = kabsch(src[keep], dst[i[keep]])
        if abs(rms - nxt) < 1e-7: break
        rms = nxt
    return R, t, rms
class Warp:
    """Each point follows the source bones it is close to (inverse-square
    weights that fade out 4 cm beyond the nearest bone)."""
    def __init__(self, pairs):  # pairs: name -> (source points, target points)
        self.bones = []
        for name, (src, dst) in pairs.items():
            R, t, rms = icp(src, dst); self.bones.append((name, R, t, rms, cKDTree(src)))
        worst = sorted(self.bones, key=lambda b: -b[3])[:4]
        print(f'  fitted {len(self.bones)} bones; worst RMS mm:', [(n, round(r * 1000, 2)) for n, _, _, r, _ in worst])
    def __call__(self, P):
        D = np.stack([b[4].query(P)[0] for b in self.bones], 1); dmin = D.min(1, keepdims=True)
        W = np.clip(1 - (D - dmin) / 0.04, 0, 1) ** 2 / np.maximum(D, 0.002) ** 2
        out = np.zeros_like(P)
        for k, b in enumerate(self.bones):
            if W[:, k].any(): out += W[:, k:k + 1] * (P @ b[1].T + b[2])
        return out / W.sum(1, keepdims=True)

# This app's bones (BodyParts3D 3.0; metres, x = body left, y = up, z = front).
here = {}
for name, m in json.load(open(BONES)).items():
    here[name] = surface_points(np.array(m['pos']).reshape(-1, 3), np.array(m['idx']).reshape(-1, 3))

# ---------------------------------------------------------------- ligaments
# The export is in BodyParts3D 4.0 millimetres (x left, -y front, z up).
def bp4_to_view(v): return np.stack([v[:, 0] * .001, v[:, 2] * .001, -v[:, 1] * .001], 1)
atlas = json.load(open(os.path.join(BP4, 'atlas.json')))
chunks = [open(os.path.join(BP4, c['url'].split('/')[-1]), 'rb').read() for c in atlas['chunks']]
pairs = {}
for p in atlas['parts']:
    name = p['name'].lower()
    if p['system'] != 'skeletal' or name not in here or name in pairs: continue
    buf = chunks[p['chunk']]
    pos = np.frombuffer(buf, np.float32, p['vertexCount'] * 3, p['positions']).reshape(-1, 3).astype(np.float64)
    tri = np.frombuffer(buf, np.uint32, p['indexCount'], p['indices']).reshape(-1, 3)
    pairs[name] = (surface_points(pos - [0, .0781112, -.1], tri, 4000), here[name])  # undo that project's stage offset
print('ligaments: BodyParts3D 4.0 -> this skeleton')
warp4 = Warp(pairs)

objs = {}; cur = None; allv = []
with gzip.open(os.path.join(ZDIR, 'connective-tissue.obj.gz'), 'rt') as fh:
    for line in fh:
        if line[:2] in ('o ', 'g '): cur = dict(v0=len(allv), f=[]); objs[line[2:].strip()] = cur
        elif line.startswith('v '): allv.append([float(x) for x in line.split()[1:4]])
        elif line.startswith('f '):
            ix = [int(x.split('/')[0]) - 1 for x in line.split()[1:]]
            for k in range(1, len(ix) - 1): cur['f'].append([ix[0], ix[k], ix[k + 1]])
allv = np.array(allv)

meshes = []  # (english name with side, positions, triangles)
def side_word(s): return {'L': 'left ', 'R': 'right ', '': ''}[s]
for key, sources in LIGAMENTS.items():
    for side, suffix in (('L', '.l'), ('R', '.r'), ('', '')):
        V, F, off = [], [], 0
        for z in sources:
            o = objs.get(z + suffix)
            if not o or not o['f']: continue
            f = np.array(o['f'], np.int64); used = np.unique(f); remap = -np.ones(len(allv), np.int64); remap[used] = np.arange(len(used))
            V.append(allv[used]); F.append(remap[f] + off); off += len(used)
        if not V: continue
        pos = warp4(bp4_to_view(np.concatenate(V)))
        s = side or ('L' if pos[:, 0].min() > 0.004 else 'R' if pos[:, 0].max() < -0.004 else '')
        meshes.append((side_word(s) + key, pos, np.concatenate(F)))
n_lig = len(meshes)

# ---------------------------------------------------------------- nerves
# Z-Anatomy centre lines (metres, x left, -y front, z up) -> fitted -> tubes.
def z_to_view(a): a = np.asarray(a, np.float64); return np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)
print('nerves: Z-Anatomy -> this skeleton')
warpz = Warp({name.lower(): (z_to_view(pts), here[name.lower()]) for name, pts in json.load(open(os.path.join(ZDIR, 'nervous', 'landmarks.json'))).items()})
def thin(P, tol):  # Ramer-Douglas-Peucker
    keep = np.zeros(len(P), bool); keep[0] = keep[-1] = True; stack = [(0, len(P) - 1)]
    while stack:
        a, c = stack.pop()
        if c - a < 2: continue
        seg = P[c] - P[a]; L = np.linalg.norm(seg); rel = P[a + 1:c] - P[a]
        d = np.linalg.norm(rel, axis=1) if L < 1e-9 else np.linalg.norm(np.cross(rel, seg / L), axis=1)
        k = int(d.argmax())
        if d[k] > tol: m = a + 1 + k; keep[m] = True; stack += [(a, m), (m, c)]
    return keep
def tube(P, r, sides=6):
    T = np.gradient(P, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-12)
    n1 = np.cross(T[0], [0, 1, 0] if abs(T[0][1]) < .9 else [1, 0, 0]); n1 /= np.linalg.norm(n1); V = []
    ang = np.arange(sides) * 2 * np.pi / sides
    for i in range(len(P)):
        n1 = n1 - T[i] * np.dot(n1, T[i]); n1 /= max(np.linalg.norm(n1), 1e-12); n2 = np.cross(T[i], n1)
        V.append(P[i] + (np.cos(ang)[:, None] * n1 + np.sin(ang)[:, None] * n2) * r)
    V.append(P[:1]); V.append(P[-1:])  # end caps
    F = []; n = len(P); c0, c1 = n * sides, n * sides + 1
    for i in range(n - 1):
        for j in range(sides):
            a, b = i * sides + j, i * sides + (j + 1) % sides; F += [[a, b, a + sides], [b, b + sides, a + sides]]
    for j in range(sides):
        F += [[c0, (j + 1) % sides, j], [c1, (n - 1) * sides + j, (n - 1) * sides + (j + 1) % sides]]
    return np.concatenate(V), np.array(F, np.int64)
zn = {}
for x in json.load(open(os.path.join(ZDIR, 'nervous', 'nerves.json'))):
    zn.setdefault((x['name'], {'Left': 'L', 'Right': 'R'}.get(x.get('side') or '', '')), []).extend(x['lines'])
for key, sources in NERVES.items():
    for side in ('L', 'R', ''):
        V, F, off = [], [], 0
        for z in sources:
            for line in zn.get((z, side), []):
                P = warpz(z_to_view(np.array(line)[:, :3])); P = P[thin(P, 0.0004)]
                if len(P) < 2: continue
                v, f = tube(P, nerve_radius(z)); V.append(v); F.append(f + off); off += len(v)
        if V: meshes.append((side_word(side) + key, np.concatenate(V), np.concatenate(F)))

# ---------------------------------------------------------------- write GLB
meshes.sort(key=lambda m: re.sub(r'^(left|right) ', '', m[0]) + ' ' + m[0])
names = {}; blob = bytearray(); views = []; accessors = []; gl_meshes = []; nodes = []; tris = 0
def add_view(data, target):
    while len(blob) % 4: blob.append(0)
    views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(data), target=target)); blob.extend(data); return len(views) - 1
for k, (en, pos, tri) in enumerate(meshes):
    mid = 'ZA%03d' % (k + 1); names[mid] = en; pos = pos.astype(np.float32); tris += len(tri)
    idx = tri.astype(np.uint16 if len(pos) <= 65535 else np.uint32).ravel()
    accessors.append(dict(bufferView=add_view(pos.tobytes(), 34962), componentType=5126, count=len(pos), type='VEC3', min=pos.min(0).tolist(), max=pos.max(0).tolist()))
    accessors.append(dict(bufferView=add_view(idx.tobytes(), 34963), componentType=5123 if idx.dtype == np.uint16 else 5125, count=len(idx), type='SCALAR'))
    gl_meshes.append(dict(name=mid, primitives=[dict(attributes=dict(POSITION=len(accessors) - 2), indices=len(accessors) - 1)]))
    nodes.append(dict(name=mid, mesh=k))
while len(blob) % 4: blob.append(0)
doc = dict(asset=dict(version='2.0', generator='tools/05-z-anatomy.py'), scene=0, scenes=[dict(name='extra', nodes=list(range(len(nodes))))],
           nodes=nodes, meshes=gl_meshes, accessors=accessors, bufferViews=views, buffers=[dict(byteLength=len(blob))])
js = json.dumps(doc, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
glb = struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(blob), b'BIN\0') + bytes(blob)
open(os.path.join(ROOT, 'models', 'extra.glb'), 'wb').write(glb)
mf_path = os.path.join(ROOT, 'models', 'manifest.json'); mf = json.load(open(mf_path))
mf['extra'] = dict(bytes=len(glb), parts=len(meshes), triangles=tris)
json.dump(mf, open(mf_path, 'w'), separators=(',', ':'))
json.dump(names, open(os.path.join(ROOT, 'data', 'src', 'za-names.json'), 'w'), indent=0, ensure_ascii=False)
print(f'extra.glb: {len(meshes)} parts ({n_lig} ligament / cartilage, {len(meshes) - n_lig} nerve), {tris} triangles, {len(glb) / 1e6:.2f} MB')
