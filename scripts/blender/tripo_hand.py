# Run by scripts/blender/build-tripo-hand.mjs inside a headless Blender:
#   blender --background --factory-startup --python tripo_hand.py -- <model.glb> <out tripoHand.js> <dims.json>
#
# The sword hand of the segmented Tripo model (docs/art/tripo/gcdsegmentApose.glb: ~34 skinned parts on a Mixamo-style
# skeleton with finger bones, 1 m tall, facing glTF +Z), for the Tripo hero's `sword` joint (gear/tripo.js, `?tripoHand=`).
# The hero's body is cut from gcd.glb (tripo_hero.py), where the sword is one mesh with the right hand: cutting it out
# left the glove in shards round where the sword was (the owner, 2026-12-06: "the right hand should look like this. its
# completely broken ... this is from your glbsegmented glb"). This model's right hand has no sword: a gloved fist curled
# round an empty grip. Its faces (tripo_part_1's, the ones its weights hang on RightHand*) are laid in sword space:
#   the grip axis along the finger roots (pinky -> index: the blade +Z out of the index side), its centre the middle of
#   the curl (circles fitted to each finger's joints, across the axis), the knuckles toward +X, the thumb on +Y; scaled to
#   the hero's height (x `HAND_K`, as tripo_hero.py's WIDE['hand']). The wrist (the RightHand bone's head) is written too:
#   gear/tripo.js turns the hand round the grip so its wrist meets the forearm.
# And the rest of the right ARM (`?tripoArm=`; the owner, 2026-12-06, of the hand alone on gcd.glb's arm: "the right hand
# itself is fixed now but everything above it it still broken ... lets restore the right arm to this model"): the model's
# arm segments (the sleeve, the bracer, the strap at the shoulder: those whose weights are all on the right arm and that
# lie along it) cut onto the rig's upper arm and forearm as tripo_hero.py cuts gcd.glb's (each face to the bone that
# carries most of it, turned from the model's bone onto the rig's, stretched along it within reason, widened as gcd.glb's
# arms are, the faces across the elbow copied onto both sides). The forearm ends at the grip's centre (the rig's forearm
# end is the sword joint), and the hand's rest turn in the forearm (TRIPO_ARM_WRIST) is the model's own: so at rest the
# hand meets the arm exactly as the model holds it.
import base64
import math
import os
import struct
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index('--') + 1:]
GLB, OUT = argv[0], argv[1]
import json
with open(argv[2], encoding='utf-8') as fh:
    DIM = json.load(fh)['DIM']
HEIGHT, HAND_K = 1.8, 1.1

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
AW = arm.matrix_world
B = {b.name.split(':')[-1]: AW @ b.head_local for b in arm.data.bones}
meshes = [o for o in bpy.data.objects if o.type == 'MESH' and o.vertex_groups]
zs = [(o.matrix_world @ v.co).z for o in meshes for v in o.data.vertices]
K = HEIGHT / (max(zs) - min(zs))

# ------------------------------------------------------------------ the hand's faces
o = bpy.data.objects['tripo_part_1']
names = [g.name.split(':')[-1] for g in o.vertex_groups]
bm = bmesh.new()
bm.from_mesh(o.data)
bmesh.ops.triangulate(bm, faces=bm.faces[:])
bm.faces.ensure_lookup_table()
dl = bm.verts.layers.deform.verify()
uvl = bm.loops.layers.uv.active
MW = o.matrix_world
N3 = MW.to_3x3().inverted().transposed()
img = next(n.image for m in o.data.materials if m and m.node_tree for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image)
SZ = 512
im = img.copy()
im.scale(SZ, SZ)
TEX = np.empty(SZ * SZ * 4, np.float32)
im.pixels.foreach_get(TEX)
TEX = TEX.reshape(SZ, SZ, 4)
faces, lum = [], {}
for f in bm.faces:
    w = {}
    for vv in f.verts:
        for gi, x in vv[dl].items():
            w[names[gi]] = w.get(names[gi], 0.0) + x
    if not w or not max(w, key=w.get).startswith('RightHand'):
        continue
    faces.append(f)
    c = np.zeros(4, np.float32)
    for lp in f.loops:
        uv = lp[uvl].uv
        c += TEX[min(SZ - 1, max(0, int((uv.y % 1.0) * SZ))), min(SZ - 1, max(0, int((uv.x % 1.0) * SZ)))]
    c /= 3
    lum[f.index] = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]
L = np.array(list(lum.values()))
med, spread = float(np.median(L)), max(0.02, float(np.percentile(L, 80) - np.percentile(L, 20)))
print(f'{len(faces)} faces on the hand, tone median {med:.3f} spread {spread:.3f}')

# ------------------------------------------------------------------ the grip frame from the finger bones
FING = ('Index', 'Middle', 'Ring', 'Pinky')
ax = sum(((B[f'RightHandIndex{i}'] - B[f'RightHandPinky{i}']) for i in (1, 2, 3)), Vector()).normalized()
u = ax.orthogonal().normalized()
v = ax.cross(u)
cs, ts = [], []
for fn in FING:
    pts = [B[f'RightHand{fn}{i}'] for i in (1, 2, 3, 4)]
    ts += [p.dot(ax) for p in pts]
    X = np.array([[p.dot(u), p.dot(v), 1.0] for p in pts])
    y = np.array([-(p.dot(u) ** 2 + p.dot(v) ** 2) for p in pts])
    a, b, c = np.linalg.lstsq(X, y, rcond=None)[0]
    cu, cv = -a / 2, -b / 2
    cs.append((cu, cv, math.sqrt(max(0.0, cu * cu + cv * cv - c))))
cu = sum(c[0] for c in cs) / 4
cv = sum(c[1] for c in cs) / 4
r = sum(c[2] for c in cs) / 4
t0 = sum(B[f'RightHand{fn}1'].dot(ax) for fn in FING) / 4
# the hole: the hand's faces seen along the axis, the largest empty circle inside their outline's hull (the curl is open
# to one side, so its middle is the empty space the fingers and the palm close round); the finger bones' circles only
# start the search (their centre lies on the fingers' own line, not in the hole)
RES, HALF = 0.0004, 0.05
PU = np.array([[(MW @ vv.co).dot(u), (MW @ vv.co).dot(v)] for f in faces for vv in f.verts]).reshape(-1, 3, 2)
gx_ = np.arange(-HALF, HALF, RES) + cu
gy_ = np.arange(-HALF, HALF, RES) + cv
X, Y = np.meshgrid(gx_, gy_)
fill = np.zeros(X.shape, bool)
for t in PU:
    (x0, y0), (x1, y1), (x2, y2) = t
    d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
    if abs(d) < 1e-12:
        continue
    i0, i1 = np.searchsorted(gx_, [min(x0, x1, x2), max(x0, x1, x2)])
    j0, j1 = np.searchsorted(gy_, [min(y0, y1, y2), max(y0, y1, y2)])
    xs, ys = X[j0:j1 + 1, i0:i1 + 1], Y[j0:j1 + 1, i0:i1 + 1]
    l1 = ((y1 - y2) * (xs - x2) + (x2 - x1) * (ys - y2)) / d
    l2 = ((y2 - y0) * (xs - x2) + (x0 - x2) * (ys - y2)) / d
    fill[j0:j1 + 1, i0:i1 + 1] |= (l1 >= 0) & (l2 >= 0) & (l1 + l2 <= 1)
pts = np.argwhere(fill)
def hull(P_):
    P_ = sorted(map(tuple, P_))
    cross = lambda o_, a_, b_: (a_[0] - o_[0]) * (b_[1] - o_[1]) - (a_[1] - o_[1]) * (b_[0] - o_[0])
    lo, hi = [], []
    for p_ in P_:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p_) <= 0: lo.pop()
        lo.append(p_)
    for p_ in reversed(P_):
        while len(hi) >= 2 and cross(hi[-2], hi[-1], p_) <= 0: hi.pop()
        hi.append(p_)
    return lo[:-1] + hi[:-1]
H_ = np.array(hull(pts))
inside = np.ones(X.shape, bool)
JJ, II = np.indices(X.shape)
for k_ in range(len(H_)):
    (a0, a1), (b0, b1) = H_[k_], H_[(k_ + 1) % len(H_)]
    inside &= (b0 - a0) * (II - a1) - (b1 - a1) * (JJ - a0) >= 0  # (the hull runs anticlockwise)
edge = fill & ~(np.roll(fill, 1, 0) & np.roll(fill, -1, 0) & np.roll(fill, 1, 1) & np.roll(fill, -1, 1))
E_ = np.argwhere(edge).astype(np.float32)
cand = np.argwhere(inside & ~fill)
print(f'(hole search: {int(fill.sum())} cells filled, {int(inside.sum())} in the hull, {len(cand)} empty in it, hull {len(H_)} corners)')
best, bj = -1.0, None
for k_ in range(0, len(cand), 4000):
    C_ = cand[k_:k_ + 4000].astype(np.float32)
    dd = np.sqrt(((C_[:, None, :] - E_[None, :, :]) ** 2).sum(-1)).min(1)
    m_ = int(dd.argmax())
    if dd[m_] > best:
        best, bj = float(dd[m_]), cand[k_ + m_]
hu, hv = gx_[bj[1]], gy_[bj[0]]
HOLE = (hu, hv, best * RES)
print(f'the hole: {HOLE[2] * K * HAND_K:.4f} m radius (game metres), {math.hypot(hu - cu, hv - cv) * K * HAND_K:.4f} m from the centre of the finger bones’ circles')
GRIP = u * hu + v * hv + ax * t0
knuck = sum((B[f'RightHand{fn}1'] for fn in FING), Vector()) / 4
gz = ax
gx = ((knuck - GRIP) - gz * (knuck - GRIP).dot(gz)).normalized()
gy = gz.cross(gx)
thumb_y = (B['RightHandThumb3'] - GRIP).dot(gy)
if thumb_y < 0:
    print('(the thumb on -Y: the fist turned round the grip)')
    gx, gy = -gx, -gy
GM = Matrix((gx, gy, gz))
S = K * HAND_K
loc = lambda p: (GM @ (p - GRIP)) * S
print(f'scale {K:.3f} (x{HAND_K}), the curl radius {r * S:.4f} m to the finger bones; grip at {tuple(round(x, 4) for x in GRIP)}')


q16 = lambda vals: struct.pack(f'<{len(vals)}h', *(max(-32767, min(32767, round(x * 8192))) for x in vals))
b64 = lambda b_: base64.b64encode(b_).decode('ascii')
vid, Pp, Nn, UV, Kk, I = {}, [], [], [], [], []
for f in faces:
    kf = max(0.0, min(0.9, 0.45 + 0.45 * (lum[f.index] - med) / spread))
    fn = (GM @ (N3 @ f.normal)).normalized()
    for vv in f.verts:
        key = (vv.index, round(kf, 1))
        if key not in vid:
            vid[key] = len(Pp) // 3
            p = loc(MW @ vv.co)
            n = ((GM @ (N3 @ vv.normal)).normalized() * 0.6 + fn * 0.4).normalized()
            Pp += [p.x, p.y, p.z]
            Nn += [n.x, n.y, n.z]
            UV += [math.atan2(p.x, p.y) * 0.14, p.z]
            Kk.append(kf)
        I.append(vid[key])
n = len(Pp) // 3
P = np.array(Pp).reshape(-1, 3)
print('box', P.min(axis=0).round(3), P.max(axis=0).round(3))
wrist = loc(B['RightHand'])
fist = loc((knuck + B['RightHand']) / 2)  # (tripo_hero.py's grip point: the middle of the fist, between the wrist and the finger roots)
elbow = loc(B['RightForeArm'])
print(f'wrist {tuple(round(x, 4) for x in wrist)}, forearm toward {tuple(round(x, 3) for x in (elbow - wrist).normalized())}')

# ------------------------------------------------------------------ the right arm (tripo_hero.py 3-5, for this arm only)
WIDE = {'upperR': 1.3, 'foreR': 1.45}  # (tripo_hero.py WIDE['upper'], ['fore']: the left arm, cut from gcd.glb, has them)
INSET = 0.006  # m: the copies across the elbow sunk this far under the surface (tripo_hero.py 4c)
SHARE = 0.25  # a face this much on the other bone is copied onto it too
zmin = min(zs)
hip0 = B['Hips']
G = lambda co: Vector(((co.x - hip0.x) * K, (co.z - zmin) * K, -(co.y - hip0.y) * K))  # Blender -> game metres
CAX = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))
MJ = {'upperR': G(B['RightArm']), 'foreR': G(B['RightForeArm'])}
MEND = {'upperR': MJ['foreR'], 'foreR': G(GRIP)}
chest = Vector((0, DIM['pivot'] + 0.015, 0)) + Vector(DIM['pelvis']) + Vector(DIM['spine']) + Vector(DIM['chest'])
sh = DIM['shoulder']
RJ = {'upperR': chest + Vector((-sh[0], sh[1], sh[2]))}
RJ['foreR'] = RJ['upperR'] + Vector((0, -DIM['upperArm'], 0))
REND = {'upperR': RJ['foreR'], 'foreR': RJ['foreR'] + Vector((0, -DIM['foreArm'], 0))}
MAP = {}
for j in ('upperR', 'foreR'):
    a_, b_ = MJ[j], MEND[j]
    A_, B_ = RJ[j], REND[j]
    R_ = (b_ - a_).normalized().rotation_difference((B_ - A_).normalized()).to_matrix()
    k_ = max(0.85, min(1.2, (B_ - A_).length / (b_ - a_).length))
    u_ = (b_ - a_).normalized()
    MAP[j] = (a_, R_ @ (Matrix.Identity(3) + (k_ - 1) * Matrix((u_ * u_.x, u_ * u_.y, u_ * u_.z))), R_)
    print(f'{j}: the model\'s bone {(b_ - a_).length:.3f} m onto the rig\'s {(B_ - A_).length:.3f} (stretch {k_:.2f})')
OVER = (MAP['foreR'][1] @ (MEND['foreR'] - MJ['foreR'])).length - (REND['foreR'] - RJ['foreR']).length
print(f'the forearm reaches {OVER:+.4f} m past the rig' + "'s (its stretch held to 0.85): the hand goes there")


def seg_q(p, j):
    a_, b_ = MJ[j], MEND[j]
    ab = b_ - a_
    t = max(0.0, min(1.0, (p - a_).dot(ab) / ab.length_squared))
    return a_ + ab * t


ARM_J = {'RightArm': 'upperR', 'RightForeArm': 'foreR'}
chainB = [B['RightArm'], B['RightForeArm'], B['RightHand']]


def dist_arm(p):
    best = 9.0
    for a_, b_ in zip(chainB, chainB[1:]):
        ab = b_ - a_
        t = max(0.0, min(1.0, (p - a_).dot(ab) / ab.length_squared))
        best = min(best, (p - (a_ + ab * t)).length)
    return best


H_M = max(zs) - min(zs)
ARMP = {}  # (joint, mat) -> [(world points, normals, tone, inset)]
tones = {}
for ob in meshes:
    nm_ = [g.name.split(':')[-1] for g in ob.vertex_groups]
    bm2 = bmesh.new()
    bm2.from_mesh(ob.data)
    bmesh.ops.triangulate(bm2, faces=bm2.faces[:])
    dl2 = bm2.verts.layers.deform.verify()
    uv2 = bm2.loops.layers.uv.active
    W2 = ob.matrix_world
    tops, on_arm, dsum = [], 0, 0.0
    for f in bm2.faces:
        w = {}
        for vv in f.verts:
            for gi, x in vv[dl2].items():
                w[nm_[gi]] = w.get(nm_[gi], 0.0) + x
        top = max(w, key=w.get) if w else ''
        tops.append((f, w, top))
        on_arm += top in ARM_J or top.startswith('RightHand')
        dsum += dist_arm(W2 @ f.calc_center_median())
    nf = len(tops)
    if not nf or on_arm / nf < 0.8 or dsum / nf > 0.06 * H_M:
        continue
    img2 = next((nd.image for m in ob.data.materials if m and m.node_tree for nd in m.node_tree.nodes if nd.type == 'TEX_IMAGE' and nd.image), None)
    im2 = img2.copy()
    im2.scale(256, 256)
    T2 = np.empty(256 * 256 * 4, np.float32)
    im2.pixels.foreach_get(T2)
    T2 = T2.reshape(256, 256, 4)
    mat = 'metal' if ob.name == 'tripo_part_1' else 'cloth'  # (the glove and its bracer; the sleeve and the shoulder strap)
    N2 = W2.to_3x3().inverted().transposed()
    kept = 0
    for f, w, top in tops:
        if top.startswith('RightHand'):
            continue  # (the hand: the sword joint's part above)
        c = np.zeros(4, np.float32)
        for lp in f.loops:
            uvv = lp[uv2].uv
            c += T2[min(255, max(0, int((uvv.y % 1.0) * 256))), min(255, max(0, int((uvv.x % 1.0) * 256)))]
        lum_ = float(0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 3
        tones.setdefault(mat, []).append(lum_)
        # widened about the arm's bones by its own weights (the sleeve's corners blended between the two)
        pts = []
        for vv in f.verts:
            pg = G(W2 @ vv.co)
            ws = {ARM_J[nm_[gi]]: x for gi, x in vv[dl2].items() if nm_[gi] in ARM_J}
            tot = sum(ws.values())
            if tot <= 0:
                ws, tot = {('foreR' if top == 'RightForeArm' else 'upperR'): 1.0}, 1.0
            out = Vector()
            for jj, x in ws.items():
                q = seg_q(pg, jj)
                out += (q + (pg - q) * WIDE[jj]) * (x / tot)
            pts.append((out, CAX @ (N2 @ vv.normal).normalized()))
        fn_ = CAX @ (N2 @ f.normal).normalized()
        tot = sum(w.get(b_, 0.0) for b_ in ARM_J) or 1.0
        for b_, jj in ARM_J.items():
            share = w.get(b_, 0.0) / tot
            if b_ == top or (top in ARM_J and share >= SHARE):
                ARMP.setdefault((jj, mat), []).append((pts, fn_, lum_, b_ != top))
                kept += 1
            elif top not in ARM_J and jj == 'upperR':
                ARMP.setdefault((jj, mat), []).append((pts, fn_, lum_, False))  # (a corner on the shoulder: the upper arm)
                kept += 1
    print(f'arm segment {ob.name}: {nf} faces ({mat}), {kept} kept on the arm')
TONE = {m: (float(np.median(v)), max(0.02, float(np.percentile(v, 80) - np.percentile(v, 20)))) for m, v in tones.items()}


def pack(entries, j):
    a_, M_, R_ = MAP[j]
    vid_, Pq, Nq, Uq, Kq, Iq = {}, [], [], [], [], []
    for pts, fn_, lum_, inset in entries:
        med_, spr_ = TONE[entries_mat[0]]
        kf = max(0.0, min(0.9, 0.45 + 0.45 * (lum_ - med_) / spr_))
        for pg, nv in pts:
            if inset:
                pg = pg - nv * INSET
            p_ = M_ @ (pg - a_)
            n_ = (R_ @ (nv * 0.6 + fn_ * 0.4)).normalized()
            Pq += [p_.x, p_.y, p_.z]
            Nq += [n_.x, n_.y, n_.z]
            wv = pg - a_
            Uq += [math.atan2(wv.x, wv.z) * 0.14, pg.y]
            Kq.append(kf)
            Iq.append(len(Pq) // 3 - 1)
    nq = len(Pq) // 3
    return (f"{{ n: {nq}, p: '{b64(q16(Pq))}', nrm: '{b64(struct.pack(f'<{len(Nq)}b', *(max(-127, min(127, round(x * 127))) for x in Nq)))}', "
            f"uv: '{b64(q16(Uq))}', k: '{b64(struct.pack(f'<{nq}B', *(max(0, min(200, round(x * 200))) for x in Kq)))}', i: '{b64(struct.pack(f'<{len(Iq)}H', *Iq))}' }}", len(Iq) // 3)


ARM_OUT = []
for (j, mat), entries in sorted(ARMP.items()):
    entries_mat = [mat]
    txt, nt = pack(entries, j)
    ARM_OUT.append(f"  '{j}.{mat}': {txt},")
    print(f'  {j}.{mat}: {nt} triangles')
# the hand at rest in the forearm, as the model holds it: the sword frame's axes (GM's rows, Blender) in the forearm's rest
# frame (the cut's turn R of the forearm, in game axes) -- three.js's (x, y, z, w)
Mw = MAP['foreR'][2] @ CAX @ GM.transposed()
qw = Mw.to_quaternion()
print(f'the hand in the forearm at rest: ({qw.x:.3f}, {qw.y:.3f}, {qw.z:.3f}, {qw.w:.3f})')

lines = [
    f'// GENERATED by scripts/blender/build-tripo-hand.mjs (scripts/blender/tripo_hand.py, {bpy.app.version_string}). Do not edit.',
    f"// The sword hand of the segmented Tripo model {os.path.basename(GLB)!r} (its own gloved fist round an empty grip), in",
    '// sword space (the grip along Z through the origin, the blade +Z, the knuckles +X, the thumb +Y), for gear/tripo.js',
    "// `?tripoHand=`. heroParts.js's encoding, decoded by heroGeo.js partGeometry(key, TRIPO_HAND_PARTS).",
    'export const TRIPO_HAND_PARTS = {',
    f"  'sword.glove': {{ n: {n}, p: '{b64(q16(Pp))}', nrm: '{b64(struct.pack(f'<{len(Nn)}b', *(max(-127, min(127, round(x * 127))) for x in Nn)))}', "
    f"uv: '{b64(q16(UV))}', k: '{b64(struct.pack(f'<{n}B', *(max(0, min(200, round(x * 200))) for x in Kk)))}', i: '{b64(struct.pack(f'<{len(I)}H', *I))}' }},",
    '};',
    '// where the hand meets the forearm (the RightHand bone\'s head) and the way the forearm runs from it, in the same space',
    f'export const TRIPO_HAND_WRIST = [{wrist.x:.4f}, {wrist.y:.4f}, {wrist.z:.4f}];',
    '// the middle of the fist (as tripo_hero.py measures the grip on gcd.glb: where its forearm ends), its anchor on the arm',
    f'export const TRIPO_HAND_FIST = [{fist.x:.4f}, {fist.y:.4f}, {fist.z:.4f}];',
    f'export const TRIPO_HAND_FORE = [{(elbow - wrist).normalized().x:.4f}, {(elbow - wrist).normalized().y:.4f}, {(elbow - wrist).normalized().z:.4f}];',
    "// the right arm's sleeve and bracer on the rig's upper arm / forearm (each in its joint's rest space; `?tripoArm=`), the",
    "// forearm ending at the grip's centre",
    'export const TRIPO_ARM_PARTS = {',
    *ARM_OUT,
    '};',
    "// the hand (sword space before the grip's turn) in the forearm's frame at rest, as the model holds it (x, y, z, w)",
    f'export const TRIPO_ARM_WRIST = [{qw.x:.4f}, {qw.y:.4f}, {qw.z:.4f}, {qw.w:.4f}];',
    "// m: how far the cut forearm's end (the grip's centre) lies past the rig's forearm end, along it (its stretch held to 0.85)",
    f'export const TRIPO_ARM_OVER = {OVER:.4f};',
]
with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
    fh.write('\n'.join(lines) + '\n')
print(f'TRIPO_HAND_PARTS: {n} vertices, {len(I) // 3} triangles -> {OUT}')
