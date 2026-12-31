# Run by scripts/blender/build-tripo-fox.mjs inside a headless Blender:
#   blender --background --factory-startup --python tripo_fox.py -- <dims.json> <model.glb> <out tripoParts.js>
#           [--render DIR] [--report]
#
# A rigged Tripo AI model of Wen Yao (`?foxModel=tripo`, thousandFox/tripo.js; ADR-fox-tripo): one textured mesh skinned
# to a Mixamo-style skeleton (~10 k faces, 1 m tall, facing glTF +Z), with ten clips (a walk, a run, three boxing combos,
# two kicks, three custom attacks). He and his paper selves are the hero's skeleton dressed in gear (thousandFox/gear.js)
# and drawn by the rigid batch (one bone per mesh, render/rigidBatch.js), whose glyph shaders do not skin. So the mesh is
# cut the way scripts/blender/tripo_hero.py cuts the hero's model (copied from it, not shared: the lead folds the two
# together later), with one thing more, the TWEENS:
#   1. the mesh at its bind pose, the fingers curled into fists (taken from a boxing clip's frame), its texture's colour
#      sampled per face;
#   2. scaled to the rig (its legs onto the rig's legs), into GAME coordinates (x = his LEFT, y = up, z = the way he faces);
#   3. every face to a joint by the rig's own skin weights (the bone that carries most of its corners; the hands ride on
#      their forearms), cloth that the weights hang on a limb but that falls clear of it to the body, and a material of
#      his (thousandFox/bodyArt.js FOX_INK) by its texture's colour;
#   4. THE TWEENS. A rigid cut of a skinned mesh opens at every bend (a face is on one bone or the next, never between).
#      A face whose weights SHARE it between two neighbouring joints of the rig (the shoulder, the elbow, the hip, the
#      knee, the ankle, the neck, the waist) goes to an in-between joint at that share (NB steps): tripo.js turns each
#      `t` of the way from its parent joint's turn to its child's, so the bend's skin is spread over NB+1 hinges, as
#      linear-blend skinning spreads it over the weights (a 120 deg knee parts by 30 deg steps, not at once). Its corners
#      at rest are the same blend of where the two joints' maps put them. A face between two steps is drawn on both, the
#      copy a hair inside, so the steps overlap instead of parting.
#   5. each limb piece turned from the model's bone onto the rig's (stretched along it within reason), the torso and the
#      head where the model has them; each joint x material written as one packed part in that joint's rest space
#      (heroParts.js's encoding);
#   6. the clips: each frame, each rig joint's local turn that puts its pieces where the posed model has them, and the
#      hips' offset; and per frame the hands' and feet's places (the attacks' contact frames are picked from them).
# --render DIR writes the cut (by material, by joint), as the model stands and on the rig at rest, front and side.
# --report prints each clip's reach per frame (the hands and feet ahead of the hips).
import base64
import json
import math
import os
import struct
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

argv = sys.argv[sys.argv.index('--') + 1:]
with open(argv[0], encoding='utf-8') as fh:
    D = json.load(fh)
GLB, OUT = argv[1], argv[2]
opt = lambda k, d=None: argv[argv.index(k) + 1] if k in argv else d
RENDER = opt('--render')
REPORT = '--report' in argv
DIM, BODY = D['DIM'], D['BODY']
NB = int(opt('--nb', '3'))  # tween steps per bend: hinges at 1/NB .. (NB-1)/NB
WIDE = float(opt('--wide', '1.0'))  # his girth over the model's (1 = as modelled)
FIST_CLIP, FIST_FRAME = 'box_01', 14  # the frame whose fingers make his fists (a jab's contact: both hands closed)

# ------------------------------------------------------------------ 1. the mesh at its bind pose, fists closed
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
o = next(x for x in bpy.data.objects if x.type == 'MESH' and x.vertex_groups)  # (not the stray icosphere)
me = o.data
names = [g.name for g in o.vertex_groups]
MW = o.matrix_world.copy()
AW = arm.matrix_world.copy()
ad = arm.animation_data
if ad:
    for t in ad.nla_tracks:
        t.mute = True
pb_of = {pb.name.split(':')[-1]: pb for pb in arm.pose.bones}
FINGER = ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky')
is_finger = lambda n: any(k in n for k in FINGER)


def use_action(act):
    ad.action = act
    try:
        if getattr(act, 'slots', None) and len(act.slots):
            ad.action_slot = act.slots[0]
    except Exception:
        pass


fist = next((a for a in bpy.data.actions if a.name.lower().startswith(FIST_CLIP)), None)
if fist:
    use_action(fist)
    bpy.context.scene.frame_set(FIST_FRAME)
    keep = {n: pb.matrix_basis.copy() for n, pb in pb_of.items() if is_finger(n)}
    ad.action = None
    for n, pb in pb_of.items():
        pb.matrix_basis = keep.get(n, Matrix.Identity(4))
else:
    ad.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
ev = o.evaluated_get(dg)
EVC = [v.co.copy() for v in ev.data.vertices]  # the mesh with fists (only finger-weighted corners moved)
for pb in arm.pose.bones:
    pb.matrix_basis = Matrix.Identity(4)
bpy.context.view_layer.update()

bm = bmesh.new()
bm.from_mesh(me)
dl = bm.verts.layers.deform.verify()
uvl = bm.loops.layers.uv.active
bmesh.ops.triangulate(bm, faces=bm.faces[:])
bm.faces.ensure_lookup_table()
bm.verts.ensure_lookup_table()
bm.verts.index_update()
if len(EVC) == len(bm.verts):
    for v in bm.verts:
        v.co = EVC[v.index]
bm.normal_update()

img = next(i for i in bpy.data.images if i.size[0] > 0)
S = 1024
im = img.copy()
im.scale(S, S)
TEX = np.empty(S * S * 4, np.float32)
im.pixels.foreach_get(TEX)
TEX = TEX.reshape(S, S, 4)
COL = {}
BARY = [(1, 0, 0), (0, 1, 0), (0, 0, 1), (1 / 3, 1 / 3, 1 / 3), (0.5, 0.5, 0), (0, 0.5, 0.5), (0.5, 0, 0.5)]
for f in bm.faces:
    uv3 = [lp[uvl].uv for lp in f.loops]
    c = np.zeros(4, np.float32)
    for a, b, d in BARY:
        u = a * uv3[0].x + b * uv3[1].x + d * uv3[2].x
        v = a * uv3[0].y + b * uv3[1].y + d * uv3[2].y
        c += TEX[min(S - 1, max(0, int((v % 1.0) * S))), min(S - 1, max(0, int((u % 1.0) * S)))]
    COL[f.index] = c / len(BARY)

# ------------------------------------------------------------------ 2. game coordinates, scaled to the rig
bone = {b.name.split(':')[-1]: b for b in arm.data.bones}
W = [MW @ v.co for v in bm.verts]
zmin = min(w.z for w in W)
hip0 = AW @ bone['Hips'].head_local
add = lambda a, b: Vector(a) + Vector(b)
body = Vector((0, DIM['pivot'] + 0.015, 0))
pelvis = add(body, DIM['pelvis'])
spine = add(pelvis, DIM['spine'])
chest = add(spine, DIM['chest'])
head = add(chest, DIM['neck'])
# his legs onto the rig's (hip joint to ankle; the rig stands 0.015 bent at rest)
leg_rig = DIM['thigh'] + DIM['shin'] + DIM['ankle']
leg_model = ((AW @ bone['LeftUpLeg'].head_local).z - zmin + (AW @ bone['RightUpLeg'].head_local).z - zmin) / 2
K = (pelvis.y + DIM['hip'][1]) / leg_model
G0 = lambda co: Vector(((co.x - hip0.x) * K, (co.z - zmin) * K, -(co.y - hip0.y) * K))
# THE TORSO onto the rig's. The model is built long in the leg and short in the body (scaled by the legs, its shoulders
# stand 0.10 m under the rig's and its neck 0.13 m under): mapped as it is, every arm hung a hand's breadth above its
# own shoulder. So the rig's shoulders come down SH_DROP and in SH_IN for him (tripo.js moves this rig's joints:
# TRIPO_RIG; the arm's IK reads the joint where it is) and the model's body between the hips and the shoulders is drawn
# taller to meet them; above the shoulders it is lifted as it is (the neck and the head keep their size), and the head
# turns on the model's own neck (the rig's head joint comes down to it). Below the hips nothing moves.
SH_DROP, SH_IN = float(opt('--shDrop', '0.04')), float(opt('--shIn', '0.013'))
_hy = G0(AW @ bone['Hips'].head_local).y
_sy = (G0(AW @ bone['RightArm'].head_local).y + G0(AW @ bone['LeftArm'].head_local).y) / 2
SHOULDER_Y = chest.y + DIM['shoulder'][1] - SH_DROP
TORSO_K = (SHOULDER_Y - _hy) / (_sy - _hy)


def warp(v):
    if v.y <= _hy:
        return v
    if v.y <= _sy:
        return Vector((v.x, _hy + (v.y - _hy) * TORSO_K, v.z))
    return Vector((v.x, v.y + SHOULDER_Y - _sy, v.z))


G = lambda co: warp(G0(co))
P = [G(w) for w in W]
BH = {n: G(AW @ b.head_local) for n, b in bone.items()}
print(f'scale {K:.3f}, the torso x{TORSO_K:.3f} (the model {max(p.y for p in P):.3f} m tall on the rig)')

J = {'body': body, 'pelvis': pelvis, 'spine': spine, 'chest': chest}
J['head'] = Vector((0, BH['Neck'].y, BH['Neck'].z))
RIG = {'shoulder': [DIM['shoulder'][0] - SH_IN, DIM['shoulder'][1] - SH_DROP, DIM['shoulder'][2]],
       'neck': [0.0, J['head'].y - chest.y, J['head'].z - chest.z]}
END = {}
for s, sx in (('R', -1), ('L', 1)):
    sh = RIG['shoulder']
    J[f'upper{s}'] = chest + Vector((sx * sh[0], sh[1], sh[2]))
    J[f'fore{s}'] = J[f'upper{s}'] + Vector((0, -DIM['upperArm'], 0))
    END[f'upper{s}'] = J[f'fore{s}']
    END[f'fore{s}'] = J[f'fore{s}'] + Vector((0, -DIM['foreArm'], 0))
    hp = DIM['hip']
    J[f'thigh{s}'] = pelvis + Vector((sx * hp[0], hp[1], hp[2]))
    J[f'shin{s}'] = J[f'thigh{s}'] + Vector((0, -DIM['thigh'], 0))
    J[f'foot{s}'] = J[f'shin{s}'] + Vector((0, -DIM['shin'], 0))
    END[f'thigh{s}'] = J[f'shin{s}']
    END[f'shin{s}'] = J[f'foot{s}']
for n in ('Hips', 'Spine1', 'Spine2', 'Neck', 'Head', 'RightArm', 'RightForeArm', 'RightHand', 'RightUpLeg', 'RightLeg', 'RightFoot'):
    print(f'  model {n:13s} ({BH[n].x:+.3f}, {BH[n].y:.3f}, {BH[n].z:+.3f})')
for n in ('pelvis', 'spine', 'chest', 'head', 'upperR', 'foreR', 'thighR', 'shinR', 'footR'):
    print(f'  rig   {n:13s} ({J[n].x:+.3f}, {J[n].y:.3f}, {J[n].z:+.3f})')

# ------------------------------------------------------------------ 3a. each face's joint, by the skin weights
SIDE = {'Right': 'R', 'Left': 'L'}


def joint_of_bone(n):
    n = n.split(':')[-1]
    if n == 'Hips':
        return 'pelvis'
    if n in ('Spine', 'Spine1'):
        return 'spine'
    if n == 'Spine2' or n.endswith('Shoulder'):
        return 'chest'
    if n.startswith(('Neck', 'Head')):
        return 'head'
    for side, s in SIDE.items():
        if not n.startswith(side):
            continue
        r = n[len(side):]
        if r == 'Arm':
            return f'upper{s}'
        if r.startswith(('ForeArm', 'Hand')):
            return f'fore{s}'  # (the hand rides on its forearm: tripo.js)
        if r == 'UpLeg':
            return f'thigh{s}'
        if r == 'Leg':
            return f'shin{s}'
        if r.startswith(('Foot', 'Toe')):
            return f'foot{s}'
    return 'pelvis'


GJ = [joint_of_bone(n) for n in names]


def vweights(v):
    w = {}
    for gi, x in v[dl].items():
        w[GJ[gi]] = w.get(GJ[gi], 0.0) + x
    tot = sum(w.values()) or 1.0
    return {k: x / tot for k, x in w.items()}


VW = [vweights(v) for v in bm.verts]
FW = {}
for f in bm.faces:
    w = {}
    for v in f.verts:
        for k, x in VW[v.index].items():
            w[k] = w.get(k, 0.0) + x / 3
    FW[f.index] = w
FJ = {i: max(w, key=w.get) if w else 'pelvis' for i, w in FW.items()}

# the model's own skeleton (its bones' heads), game metres
MJ, MEND = {}, {}
for s, side in (('R', 'Right'), ('L', 'Left')):
    MJ[f'upper{s}'] = BH[f'{side}Arm']
    MJ[f'fore{s}'] = BH[f'{side}ForeArm']
    MJ[f'thigh{s}'] = BH[f'{side}UpLeg']
    MJ[f'shin{s}'] = BH[f'{side}Leg']
    MJ[f'foot{s}'] = BH[f'{side}Foot']
    MEND[f'upper{s}'] = MJ[f'fore{s}']
    MEND[f'fore{s}'] = (BH[f'{side}Hand'] + sum((BH[f'{side}Hand{k}1'] for k in ('Index', 'Middle', 'Ring', 'Pinky')), Vector()) / 4) / 2
    MEND[f'thigh{s}'] = MJ[f'shin{s}']
    MEND[f'shin{s}'] = MJ[f'foot{s}']
# the torso's own pivots (a tween's hinge sits on the rig's joint; the model's is only for the record)
MJ['spine'], MJ['chest'], MJ['head'] = BH['Spine1'], BH['Spine2'], BH['Neck']


def seg_dist(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (p - (a + ab * t)).length, t


# ------------------------------------------------------------------ 3b. his girth (WIDE; 1 = as modelled)
TORSO_Z = BH['Spine1'].z


def widen_by(j, p):
    if WIDE == 1.0:
        return p
    if j.startswith(('upper', 'fore', 'thigh', 'shin')):
        d, t = seg_dist(p, MJ[j], MEND[j])
        q = MJ[j] + (MEND[j] - MJ[j]) * t
        return q + (p - q) * WIDE
    if j.startswith('foot'):
        o_ = MJ[j]
        return Vector((o_.x + (p.x - o_.x) * WIDE, p.y, o_.z + (p.z - o_.z) * WIDE))
    if j == 'head':
        return p
    return Vector((p.x * WIDE, p.y, TORSO_Z + (p.z - TORSO_Z) * WIDE))


PW = []
for v in bm.verts:
    acc = Vector()
    for j, x in VW[v.index].items():
        acc += widen_by(j, P[v.index]) * x
    PW.append(acc if VW[v.index] else P[v.index])


# ------------------------------------------------------------------ 3c. cloth the weights hang on a limb
def joint_of(f, c):
    j = FJ[f.index]
    # the trousers that the weights leave on the hips down the thighs: on the thigh they wrap
    if j == 'pelvis':
        for s in 'RL':
            d, t = seg_dist(c, MJ[f'thigh{s}'], MJ[f'shin{s}'])
            if d < 0.1 and c.y < MJ[f'thigh{s}'].y - 0.1:
                return f'thigh{s}'
    # the scarf's tails and the jacket's skirts hanging clear of the legs: on the pelvis (a leg would fling them)
    if j.startswith(('thigh', 'shin')):
        s = j[-1]
        d, _ = seg_dist(c, MJ[f'thigh{s}'], MJ[f'foot{s}'])
        if d > 0.13:
            return 'pelvis'
    # the scarf's tails beside the arms: the chest above the belt, the pelvis below
    if j.startswith(('upper', 'fore')):
        s = j[-1]
        d, _ = seg_dist(c, MJ[f'upper{s}'], MEND[f'fore{s}'])
        if d > 0.1:
            return 'chest' if c.y > BH['Spine1'].y else 'pelvis'
    return j


# his materials (bodyArt.js FOX_INK: welt the russet crest, hem the pale wraps, coat the jacket, shirt the shirt / belt /
# shoes, pants, facing the scarf, skin), by the texture's colour and where the face is
def hsv(c):
    import colorsys
    return colorsys.rgb_to_hsv(float(c[0]), float(c[1]), float(c[2]))


def mat_of(f, c, j):
    r, g, b, _ = COL[f.index]
    h, s, v = hsv((r, g, b))
    red = s > 0.5 and (h < 0.025 or h > 0.95) and v > 0.3
    skin = 0.035 < h < 0.075 and 0.28 < s < 0.5 and v > 0.62
    if j == 'head':
        brow = BH['Head'].y + 0.07
        if c.y > brow or c.z < BH['Head'].z - 0.04:
            return 'hem' if v > 0.72 and s < 0.45 else 'welt'  # the crest of hair, its pale tips
        if skin:
            return 'skin'
        if red and c.y < BH['Head'].y - 0.03:
            return 'facing'  # the scarf round the neck
        return 'welt'
    if red:
        return 'facing'  # the scarf, the sash
    if skin:
        return 'skin'  # the bare arms, the hands
    if s < 0.28 and v > 0.6:
        return 'hem'  # the pale wraps
    if 0.05 < h < 0.13 and s > 0.5 and v > 0.36:
        return 'coat'  # the leather jacket, its skirts
    if j.startswith(('thigh', 'shin')) or (j == 'pelvis' and c.y < BH['Hips'].y - 0.05):
        return 'pants'
    return 'shirt'  # the shirt, the belt, the shoes, the darks


# ------------------------------------------------------------------ 3d. the scarf's tails: left out (the game hangs its own)
# The model's tails are a few long thin triangles each (a strip ~0.9 m in 15-20 faces): rigid, they read as lines edge-on
# and swing with the chest. They are cut out here; gear.js hangs the h1 scarf's two broad tails on the streamers'
# springs in their place (the owner, 2026-12-05: "hang and swing"). A tail: an island of scarf faces (joined by edges)
# reaching more than TAIL_SPAN down, below the collar. `--keepTails` keeps them; `--tails` prints the islands.
TAIL_SPAN, TAIL_TOP, TAIL_END = 0.25, BH['Spine2'].y - 0.02, 0.62
red = set()
for f in bm.faces:
    c = sum((P[v.index] for v in f.verts), Vector()) / 3
    if mat_of(f, c, joint_of(f, c)) == 'facing':
        red.add(f)
seen, isl = set(), []
for f0 in red:
    if f0 in seen:
        continue
    st, cur = [f0], []
    seen.add(f0)
    while st:
        f = st.pop()
        cur.append(f)
        for e in f.edges:
            for g in e.link_faces:
                if g in red and g not in seen:
                    seen.add(g)
                    st.append(g)
    isl.append(cur)
TAILS = set()
for fs in isl:
    ys = [P[v.index].y for f in fs for v in f.verts]
    # (and the tails' loose ends: scarf pieces that hang no higher than the knee)
    if (max(ys) - min(ys) > TAIL_SPAN and min(ys) < TAIL_TOP) or max(ys) < TAIL_END:
        TAILS.update(f.index for f in fs)
if '--keepTails' in argv:
    TAILS = set()
print(f'scarf tails cut out: {len(TAILS)} faces')
if '--tails' in argv:
    isl.sort(key=len, reverse=True)
    for i, fs in enumerate(isl[:24]):
        ps = [P[v.index] for f in fs for v in f.verts]
        print(i, len(fs), 'tail' if fs[0].index in TAILS else '', 'x', round(min(p.x for p in ps), 2), round(max(p.x for p in ps), 2),
              'y', round(min(p.y for p in ps), 2), round(max(p.y for p in ps), 2), 'z', round(min(p.z for p in ps), 2), round(max(p.z for p in ps), 2))


# ------------------------------------------------------------------ 4. the tweens
PAIRS = [('pelvis', 'spine'), ('spine', 'chest'), ('chest', 'head')]
for s in 'RL':
    PAIRS += [('chest', f'upper{s}'), (f'upper{s}', f'fore{s}'), ('pelvis', f'thigh{s}'), (f'thigh{s}', f'shin{s}'), (f'shin{s}', f'foot{s}')]
NEIGH = {}
for a_, b_ in PAIRS:
    NEIGH.setdefault(a_, []).append((a_, b_))
    NEIGH.setdefault(b_, []).append((a_, b_))
MIN_SHARE = 0.06  # a face with less than this of the other joint stays rigid on its own
INSET = 0.004
tw_key = lambda a_, b_, k: f'tw{k}_{a_}_{b_}'


def band(f, j):
    """[(joint key, inset)] for face f whose own joint is j: rigid, or on a tween (and the next step, inside)."""
    w = FW[f.index]
    best, share = None, 0.0
    for pr in NEIGH.get(j, ()):
        other = pr[1] if pr[0] == j else pr[0]
        x = w.get(other, 0.0)
        if x > share:
            best, share = pr, x
    if not best or share < MIN_SHARE:
        return [(j, False)]
    a_, b_ = best
    t = w.get(b_, 0.0) / max(1e-6, w.get(a_, 0.0) + w.get(b_, 0.0))
    x = t * NB
    k = int(round(x))
    name = lambda kk: a_ if kk <= 0 else b_ if kk >= NB else tw_key(a_, b_, kk)
    out = [(name(k), False)]
    if x - k > 0.15 and k < NB:
        out.append((name(k + 1), True))
    elif k - x > 0.15 and k > 0:
        out.append((name(k - 1), True))
    return out


# ------------------------------------------------------------------ 5. into each joint's rest space
def bone_map(j):
    """(model origin, 3x3, rig origin): a model point p near bone j is at rig + M (p - origin), rig rest."""
    if j in ('head', 'chest', 'spine', 'pelvis', 'body'):
        return J[j], Matrix.Identity(3), J[j]
    if j.startswith('foot'):
        return MJ[j], Matrix.Identity(3), J[j]
    a, b = MJ[j], MEND[j]
    A, B = J[j], END[j]
    R = (b - a).normalized().rotation_difference((B - A).normalized()).to_matrix()
    k = max(0.85, min(1.3, (B - A).length / (b - a).length))
    u = (b - a).normalized()
    Sm = Matrix.Identity(3) + (k - 1) * Matrix((u * u.x, u * u.y, u * u.z))
    return a, R @ Sm, A


MAPS = {}


def mp(j):
    if j not in MAPS:
        MAPS[j] = bone_map(j)
    return MAPS[j]


def image(j, p):
    """Where joint j's map puts model point p on the rig at rest (rig metres)."""
    o_, M_, A_ = mp(j)
    return A_ + M_ @ (p - o_)


def parse(key):
    if key.startswith('tw'):
        k, a_, b_ = key[2:].split('_')
        return int(k) / NB, a_, b_
    return None


def rest_of(key, p):
    """(point in joint `key`'s rest space, its pivot on the rig)."""
    tw = parse(key)
    if not tw:
        return image(key, p) - mp(key)[2], mp(key)[2]
    t, a_, b_ = tw
    piv = J[b_]
    return image(a_, p).lerp(image(b_, p), t) - piv, piv


def normal_of(key, n):
    tw = parse(key)
    if not tw:
        return (mp(key)[1].inverted().transposed() @ n).normalized()
    t, a_, b_ = tw
    na = (mp(a_)[1].inverted().transposed() @ n).normalized()
    nb = (mp(b_)[1].inverted().transposed() @ n).normalized()
    return na.lerp(nb, t).normalized()


NRM = lambda n: Vector((n.x, n.z, -n.y))
groups = {}
n_tw = n_copy = 0
for f in bm.faces:
    if f.index in TAILS:
        continue
    c = sum((P[v.index] for v in f.verts), Vector()) / 3
    j = joint_of(f, c)
    m = mat_of(f, c, j)
    for key, inset in (band(f, j) if j == FJ[f.index] else [(j, False)]):
        groups.setdefault((key, m), []).append((f, inset))
        if key.startswith('tw'):
            n_tw += 1
        if inset:
            n_copy += 1
if '--colours' in argv:
    import colorsys
    for jn in ('head', 'upperR', 'foreR', 'shinR', 'chest', 'footR'):
        hs = [colorsys.rgb_to_hsv(*map(float, COL[f.index][:3])) for f in bm.faces if FJ[f.index] == jn]
        hs.sort(key=lambda x: x[2])
        print(jn, ' '.join(f'({h:.2f},{s_:.2f},{v:.2f})' for h, s_, v in hs[::max(1, len(hs) // 24)]))
    far = [f for f in bm.faces if any(abs(rest_of(k, P[f.verts[0].index])[0].x + rest_of(k, P[f.verts[0].index])[1].x) > 0.33 for k, _ in band(f, FJ[f.index]))]
    print('far faces', len(far), {FJ[f.index] for f in far}, [tuple(round(x, 2) for x in P[f.verts[0].index]) for f in far[:6]], [band(f, FJ[f.index]) for f in far[:4]])
print(f'{n_tw} faces on tweens ({NB} steps a bend), {n_copy} copies inside')


def q16(vals):
    return struct.pack(f'<{len(vals)}h', *(max(-32767, min(32767, round(x * 8192))) for x in vals))


b64 = lambda b: base64.b64encode(b).decode('ascii')
lum_all = {}
for (j, mat), faces in groups.items():
    for f, _ in faces:
        r, g, b, _ = COL[f.index]
        lum_all.setdefault(mat, []).append(0.3 * r + 0.59 * g + 0.11 * b)
med = {m: float(np.median(v)) for m, v in lum_all.items()}
spread = {m: max(0.02, float(np.percentile(v, 80) - np.percentile(v, 20))) for m, v in lum_all.items()}
PARTS = {}
for (key, mat), faces in sorted(groups.items()):
    vid = {}
    Pp, N, UV, Kk, I = [], [], [], [], []
    for f, inset in faces:
        r, g, b, _ = COL[f.index]
        lum = 0.3 * r + 0.59 * g + 0.11 * b
        # the texture's tone as the ink-line field: the pass draws a crease along its 0.5 contour; low where the paint is
        # light (the pass lifts a field's low side and shades its high side: look.js FOX_PRINT ridge / sub)
        kf = max(0.0, min(0.9, 0.45 - 0.45 * (lum - med[mat]) / spread[mat]))
        for v in f.verts:
            vk = (v.index, round(kf, 1), inset)
            if vk not in vid:
                vid[vk] = len(Pp) // 3
                nw = NRM(MW.to_3x3() @ v.normal).normalized()
                pw = PW[v.index] - nw * INSET if inset else PW[v.index]
                p, piv = rest_of(key, pw)
                n = normal_of(key, (nw * 0.6 + NRM(MW.to_3x3() @ f.normal).normalized() * 0.4).normalized())
                Pp += [p.x, p.y, p.z]
                N += [n.x, n.y, n.z]
                w = P[v.index] - piv
                UV += [math.atan2(w.x, w.z) * 0.14, P[v.index].y]
                Kk.append(kf)
            I.append(vid[vk])
    n = len(Pp) // 3
    if n > 65535:
        raise SystemExit(f'{key}.{mat}: {n} vertices, over Uint16')
    PARTS[f'{key}.{mat}'] = {
        'n': n, 'p': b64(q16(Pp)),
        'nrm': b64(struct.pack(f'<{len(N)}b', *(max(-127, min(127, round(x * 127))) for x in N))),
        'uv': b64(q16(UV)), 'k': b64(struct.pack(f'<{n}B', *(max(0, min(200, round(x * 200))) for x in Kk))),
        'i': b64(struct.pack(f'<{len(I)}H', *I)), 'tris': len(I) // 3,
    }

# ------------------------------------------------------------------ --mend: his hands and what hangs on the wrong joint
# (tripo_fox_mend.py writes tripoMend.js from here and the run ends: tripoParts.js stays as it is)
if '--mend' in argv:
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tripo_fox_mend.py'), encoding='utf-8') as fh:
        exec(compile(fh.read(), 'tripo_fox_mend.py', 'exec'))
    raise SystemExit(0)

# ------------------------------------------------------------------ 6. the clips on the rig
CLIP_J = ['pelvis', 'spine', 'chest', 'head', 'upperR', 'foreR', 'upperL', 'foreL', 'thighR', 'shinR', 'footR',
          'thighL', 'shinL', 'footL']
CLIP_BONE = {'pelvis': 'Hips', 'spine': 'Spine1', 'chest': 'Spine2', 'head': 'Head', 'upperR': 'RightArm',
             'foreR': 'RightForeArm', 'upperL': 'LeftArm', 'foreL': 'LeftForeArm', 'thighR': 'RightUpLeg',
             'shinR': 'RightLeg', 'footR': 'RightFoot', 'thighL': 'LeftUpLeg', 'shinL': 'LeftLeg', 'footL': 'LeftFoot'}
CLIP_PARENT = {'spine': 'pelvis', 'chest': 'spine', 'head': 'chest', 'upperR': 'chest', 'foreR': 'upperR',
               'upperL': 'chest', 'foreL': 'upperL', 'thighR': 'pelvis', 'shinR': 'thighR', 'footR': 'shinR',
               'thighL': 'pelvis', 'shinL': 'thighL', 'footL': 'shinL'}
CAX = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))


def rig_off(j):
    if j in ('pelvis', 'spine', 'chest', 'head') or j.startswith('foot'):
        return Matrix.Identity(3)
    a, b = MJ[j], MEND[j]
    A, B = J[j], END[j]
    return (b - a).normalized().rotation_difference((B - A).normalized()).to_matrix()


def clip_name(act):
    n = act.name.lower()
    if n.startswith('walk'):
        return 'walk'
    if n.startswith('run'):
        return 'run'
    for k in ('box_01', 'box_02', 'box_03', 'front_kick_01', 'front_kick_02'):
        if n.startswith(k):
            return k.replace('front_', '').replace('_0', '')  # box1 .. box3, kick1, kick2
    if n.startswith('from a left-foot-forward guard'):
        return 'snap'  # weight onto the left leg, the right knee up and a snap kick
    if n.startswith('from fighting guard, pivot'):
        return 'round'  # pivot on the left foot, the hips turned: a roundhouse
    if n.startswith('start in a left-foot-forward'):
        return 'cross'  # the right hand drawn back and thrown
    return None


A3 = AW.to_3x3().normalized()
CLIPS = {}
fps = bpy.context.scene.render.fps / bpy.context.scene.render.fps_base
LOCO = ('walk', 'run')
for act in sorted(bpy.data.actions, key=lambda a: a.name):
    name = clip_name(act)
    if not name or not ad:
        continue
    use_action(act)
    f0, f1 = int(round(act.frame_range[0])), int(round(act.frame_range[1]))
    frames = list(range(f0, f1)) if name in LOCO else list(range(f0, f1 + 1))
    Q, HIP, FOOT, REACH = [], [], [], []
    prev = {}
    for fr in frames:
        bpy.context.scene.frame_set(fr)
        Gs = {}
        for j in CLIP_J:
            pb = pb_of[CLIP_BONE[j]]
            Dm = (pb.matrix @ pb.bone.matrix_local.inverted()).to_3x3().normalized()
            Rg = CAX @ (A3 @ Dm @ A3.inverted()) @ CAX.transposed()
            Gs[j] = Rg @ rig_off(j).inverted()
        for j in CLIP_J:
            L = Gs[j] if j not in CLIP_PARENT else Gs[CLIP_PARENT[j]].inverted() @ Gs[j]
            q = L.to_quaternion()
            if j in prev and prev[j].dot(q) < 0:
                q.negate()
            prev[j] = q
            Q += [q.x, q.y, q.z, q.w]
        hp = pb_of['Hips']
        hpos = (AW @ hp.head)
        HIP.append(CAX @ (hpos - (AW @ hp.bone.head_local)) * K)
        FOOT.append((CAX @ ((AW @ pb_of['LeftFoot'].head) - hpos) * K).z)
        # the reach: hands and feet relative to the hips' ground point (game metres; z = ahead of the bind's facing)
        rr = {}
        for k_, bn in (('hR', 'RightHand'), ('hL', 'LeftHand'), ('fR', 'RightToeBase'), ('fL', 'LeftToeBase')):
            pw_ = G(AW @ pb_of[bn].head)
            hg = G(hpos)
            rr[k_] = (pw_.x - hg.x, pw_.y, pw_.z - hg.z)
        REACH.append(rr)
    n = len(frames)
    dur = (n if name in LOCO else n - 1) / fps
    if name in LOCO:
        travel = HIP[-1].z - HIP[0].z if n > 1 else 0.0
        travel = travel * n / max(1, n - 1)
        if abs(travel) > 0.2:
            speed = abs(travel) / dur
            HIP = [h - Vector((0, 0, travel * i / n)) for i, h in enumerate(HIP)]
        else:
            speed = 2 * (max(FOOT) - min(FOOT)) / dur
        hz = sum(h.z for h in HIP) / n
        HIP = [Vector((h.x, h.y, h.z - hz)) for h in HIP]
    else:
        speed = 0.0
    CLIPS[name] = {'n': n, 'dur': dur, 'speed': speed, 'src': act.name,
                   'q': b64(struct.pack(f'<{len(Q)}h', *(max(-32767, min(32767, round(x * 32767))) for x in Q))),
                   'hip': b64(q16([c for h in HIP for c in h])),
                   'reach': b64(q16([c for rr in REACH for k_ in ('hR', 'hL', 'fR', 'fL') for c in rr[k_]]))}
    print(f'clip {name} ({act.name[:40]}): {n} frames, {dur:.2f} s, {speed:.2f} m/s, hips x {min(h.x for h in HIP):+.2f}..{max(h.x for h in HIP):+.2f} y {min(h.y for h in HIP):+.2f}..{max(h.y for h in HIP):+.2f} z {min(h.z for h in HIP):+.2f}..{max(h.z for h in HIP):+.2f}')
    if REPORT and name not in LOCO:
        for i in range(0, n, 2):
            rr = REACH[i]
            print(f'   f{i:3d} {i / fps:5.2f}s ' + ' '.join(f'{k_} ({rr[k_][0]:+.2f} {rr[k_][1]:.2f} {rr[k_][2]:+.2f})' for k_ in ('hR', 'hL', 'fR', 'fL')) + f'  hip ({HIP[i].x:+.2f} {HIP[i].y:+.2f} {HIP[i].z:+.2f})')

# ------------------------------------------------------------------ the module
lines = [
    f'// GENERATED by scripts/blender/build-tripo-fox.mjs (scripts/blender/tripo_fox.py, Blender {bpy.app.version_string}). Do not edit.',
    "// Wen Yao's rigged Tripo AI model cut into rigid parts on the hero's joints by its skin weights (thousandFox/tripo.js,",
    "// `?foxModel=tripo`), keyed `<joint>.<material>`; a joint `tw<k>_<parent>_<child>` is the bend's k-th tween (k / NB of",
    '// the way from the parent\'s turn to the child\'s). heroParts.js\'s encoding: n vertices; base64 little-endian p = Int16',
    '// positions / 8192 m, nrm = Int8 normals / 127, uv = Int16 aGUV / 8192, k = Uint8 aPart / 200, i = Uint16 indices.',
    f'export const TRIPO_NB = {NB};',
    'export const TRIPO_PARTS = {',
]
tv = tt = 0
for name in sorted(PARTS):
    Qp = PARTS[name]
    tv += Qp['n']
    tt += Qp['tris']
    lines.append(f"  '{name}': {{ n: {Qp['n']}, p: '{Qp['p']}', nrm: '{Qp['nrm']}', uv: '{Qp['uv']}', k: '{Qp['k']}', i: '{Qp['i']}' }},")
lines.append('};')
lines.append("// the model's clips on the rig (tripo_fox.py 6): per frame, each of TRIPO_CLIP_JOINTS' local turn (Int16 / 32767 x, y,")
lines.append("// z, w), the hips' offset from the bind pose (Int16 / 8192 m; the walk and run's travel taken out), and `reach`: the right")
lines.append("// and left hand, the right and left toes (x, y, z m from the hips' ground point; Int16 / 8192). `speed`: m/s the feet keep.")
lines.append("// this rig's joints moved to the model (tripo_fox.py 2): the shoulders' and the head's offsets from the chest joint (m)")
lines.append(f'export const TRIPO_RIG = {json.dumps({k: [round(x, 4) for x in v] for k, v in RIG.items()})};')
lines.append(f'export const TRIPO_CLIP_JOINTS = {json.dumps(CLIP_J)};')
lines.append(f'export const TRIPO_FPS = {fps:g};')
lines.append('export const TRIPO_CLIPS = {')
for nm_, C_ in sorted(CLIPS.items()):
    lines.append(f"  {nm_}: {{ n: {C_['n']}, dur: {C_['dur']:.4f}, speed: {C_['speed']:.4f}, q: '{C_['q']}', hip: '{C_['hip']}', reach: '{C_['reach']}' }},")
lines.append('};')
with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
    fh.write('\n'.join(lines) + '\n')
print(f'TRIPO_PARTS: {len(PARTS)} parts, {tv} vertices, {tt} triangles -> {OUT}')
by_joint = {}
for name in PARTS:
    by_joint[name.split('.')[0]] = by_joint.get(name.split('.')[0], 0) + PARTS[name]['tris']
print('  ' + ', '.join(f'{k} {v}' for k, v in sorted(by_joint.items())))
by_mat = {}
for name in PARTS:
    by_mat[name.split('.')[1]] = by_mat.get(name.split('.')[1], 0) + PARTS[name]['tris']
print('  ' + ', '.join(f'{k} {v}' for k, v in sorted(by_mat.items())))

# ------------------------------------------------------------------ --render: the cut, by material and by joint
if RENDER:
    import colorsys
    os.makedirs(RENDER, exist_ok=True)
    MATC = {'welt': (0.6, 0.2, 0.1, 1), 'hem': (0.9, 0.88, 0.8, 1), 'coat': (0.75, 0.45, 0.15, 1), 'shirt': (0.2, 0.2, 0.22, 1),
            'pants': (0.08, 0.08, 0.1, 1), 'facing': (0.85, 0.1, 0.08, 1), 'skin': (0.95, 0.75, 0.6, 1)}
    keys = sorted({k for k, _ in groups})
    pal = {h: colorsys.hsv_to_rgb((i * 0.618) % 1, 0.75 if not h.startswith('tw') else 0.3, 0.95) + (1,) for i, h in enumerate(keys)}

    def make(name, at, by):
        me2 = bpy.data.meshes.new(name)
        bm2 = bmesh.new()
        cl = bm2.loops.layers.float_color.new('c')
        for (j, mat), faces in groups.items():
            for f, inset in faces:
                if inset:
                    continue
                vs = [bm2.verts.new(at(j, PW[v.index])) for v in f.verts]
                try:
                    nf = bm2.faces.new(vs)
                except ValueError:
                    continue
                c = MATC.get(mat, (1, 0, 1, 1)) if by == 'mat' else pal[j]
                for lp in nf.loops:
                    lp[cl] = c
        bm2.to_mesh(me2)
        me2.color_attributes.active_color = me2.color_attributes['c']
        me2.color_attributes.render_color_index = me2.color_attributes.active_color_index
        ob = bpy.data.objects.new(name, me2)
        bpy.context.scene.collection.objects.link(ob)
        return ob

    def at_rest(j, p):
        q, piv = rest_of(j, p)
        return piv + q

    obs = {'mat': make('mat', lambda j, p: p, 'mat'), 'joint': make('joint', at_rest, 'joint')}
    for x in bpy.data.objects:
        if x.name not in obs:
            x.hide_render = True
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.display.shading.color_type = 'VERTEX'
    sc.display.shading.light = 'STUDIO'
    sc.render.resolution_x, sc.render.resolution_y = 500, 900
    cam = bpy.data.cameras.new('c')
    cam.type = 'ORTHO'
    cam.ortho_scale = 2.0
    co = bpy.data.objects.new('c', cam)
    sc.collection.objects.link(co)
    sc.camera = co
    for which, ob in obs.items():
        for other in obs.values():
            other.hide_render = other is not ob
        for name, loc, rot in (('front', (0, 0.95, 4), (0, 0, 0)), ('side', (4, 0.95, 0), (0, math.pi / 2, 0)), ('back', (0, 0.95, -4), (0, math.pi, 0))):
            co.location = loc
            co.rotation_euler = rot
            sc.render.filepath = os.path.join(RENDER, f'{which}-{name}.png')
            bpy.ops.render.render(write_still=True)
