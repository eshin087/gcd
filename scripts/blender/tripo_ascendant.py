# Run by scripts/blender/build-tripo-ascendant.mjs inside a headless Blender:
#   blender --background --factory-startup --python tripo_ascendant.py -- <dims.json> <model.glb> <out.js> [--render DIR]
#
# Tian Lei from a rigged Tripo AI model (`?ascModel=tripo`, ascendant/tripo.js; ADR-tripo-tian-lei). The model is one
# textured mesh skinned to a Mixamo-named skeleton (65 joints), 1 m tall, facing glTF +Z, with seven clips (walk, run,
# three boxing strings, two kicks). The game's glyph shaders do not skin, so ascendant/tripo.js skins it on the CPU onto
# the duelist rig's own joints (one mesh per ink, no rigid cuts: nothing opens at a bend). This script:
#   1. scales the model so its shoulders sit at the rig's, its soles DIM.ankle under the rig's ankle joint;
#   2. RE-POSES it onto the rig at rest (every joint at identity: the arms and legs straight down, the bone heads on the
#      rig's joints: the torso stretched down to the rig's hips, the shins shortened so the boots stay on the floor),
#      the right hand closed into a fist (the fingers of a frame of box_02) and the left hand both open and closed; the
#      mesh is evaluated there by Blender's own skinning (smooth, as the rig made it);
#   3. hands every vertex the rig joints of its bones (the model's skin weights, summed per rig joint: Hips -> pelvis,
#      Spine / Spine1 -> spine, Spine2 + the shoulders -> chest, Neck / Head -> head, the right hand -> the `sword`
#      joint (the fist hangs on it: its frame measured from the curled fingers), the left -> the free wrist);
#   4. gives each face an ink by its texture's colour and where it is (the tunic, the sash, the trousers, the wraps,
#      the skin, the hair, the boots), its tone the ink-line field;
#   5. turns each clip, frame by frame, onto the rig's joints (each joint's turn from the re-posed rest, in the body's
#      axes; the hips' travel kept for the attacks, taken off the walk and run).
# --render DIR writes the re-posed mesh coloured by its first joint, front and side.
import base64
import json
import math
import os
import struct
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index('--') + 1:]
with open(argv[0], encoding='utf-8') as fh:
    D = json.load(fh)
GLB, OUT = argv[1], argv[2]
opt = lambda k, d=None: argv[argv.index(k) + 1] if k in argv else d
RENDER = opt('--render')
DIM = D['DIM']

# ------------------------------------------------------------------ the rig at rest (model.js buildHero, joints at identity)
add = lambda a, b: Vector(a) + Vector(b)
body = Vector((0, DIM['pivot'], 0))
pelvis = add(body, DIM['pelvis'])
spine = add(pelvis, DIM['spine'])
chest = add(spine, DIM['chest'])
head = add(chest, DIM['neck'])
RJ = {'body': body, 'pelvis': pelvis, 'spine': spine, 'chest': chest, 'head': head}
for s, sx in (('R', -1), ('L', 1)):
    sh = DIM['shoulder']
    RJ[f'upper{s}'] = chest + Vector((sx * sh[0], sh[1], sh[2]))
    RJ[f'fore{s}'] = RJ[f'upper{s}'] + Vector((0, -DIM['upperArm'], 0))
    RJ[f'grip{s}'] = RJ[f'fore{s}'] + Vector((0, -DIM['foreArm'], 0))
    hp = DIM['hip']
    RJ[f'thigh{s}'] = pelvis + Vector((sx * hp[0], hp[1], hp[2]))
    RJ[f'shin{s}'] = RJ[f'thigh{s}'] + Vector((0, -DIM['thigh'], 0))
    RJ[f'foot{s}'] = RJ[f'shin{s}'] + Vector((0, -DIM['shin'], 0))
RJ['wristL'] = RJ['foreL'] + Vector((0, -(DIM['foreArm'] - 0.03), 0))
SOLE = RJ['footR'].y - DIM['ankle']  # the soles at rest: the ankle joint DIM.ankle above them (planted: the floor)
FOOT_K = 0.85  # the boots a little smaller (the model's ankle sits high in them: 0.128 m at its scale)
ELBOW_UP = 0.0  # the drawn elbow this far above the rig's (0: on it)

# ------------------------------------------------------------------ 1. the model
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
o = next(x for x in bpy.data.objects if x.type == 'MESH' and x.vertex_groups)
for x in bpy.data.objects:
    if x.type == 'MESH' and x is not o:
        x.hide_render = True
me = o.data
names = [g.name.split(':')[-1] for g in o.vertex_groups]
AW = arm.matrix_world.copy()
A3 = AW.to_3x3().normalized()
AWi = AW.inverted()
bone = {b.name.split(':')[-1]: b for b in arm.data.bones}
pbn = {p.name.split(':')[-1]: p for p in arm.pose.bones}
ad = arm.animation_data
if ad:
    for t in ad.nla_tracks:
        t.mute = True
    ad.action = None
for b in arm.data.bones:
    b.inherit_scale = 'NONE'  # (a stretched limb never shears its children)

BW = {n: AW @ b.head_local for n, b in bone.items()}  # bind heads, Blender world
zmin = min((o.matrix_world @ v.co).z for v in me.vertices)
sh_z = (BW['LeftArm'].z + BW['RightArm'].z) / 2
K = (RJ['upperR'].y - SOLE) / (sh_z - zmin)
hip0 = BW['Hips']
G = lambda w: Vector(((w.x - hip0.x) * K, (w.z - zmin) * K + SOLE, -(w.y - hip0.y) * K))  # Blender world -> game
Gi = lambda g: Vector((g.x / K + hip0.x, -g.z / K + hip0.y, (g.y - SOLE) / K + zmin))  # game -> Blender world
CAX = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))  # Blender directions -> game
dirW = lambda g: Vector((g.x, -g.z, g.y))  # game direction -> Blender world
MB = {n: G(w) for n, w in BW.items()}  # bind heads, game metres
print(f'scale {K:.3f}; the model at its scale: hips {MB["RightUpLeg"].y:.3f} (rig {RJ["thighR"].y:.3f}), shoulders '
      f'{MB["RightArm"].y:.3f} (rig {RJ["upperR"].y:.3f}), knee {MB["RightLeg"].y:.3f} (rig {RJ["shinR"].y:.3f}), ankle '
      f'{MB["RightFoot"].y:.3f} (rig {RJ["footR"].y:.3f})')

# ------------------------------------------------------------------ 2. the fist (box_02's fingers, closed)
FIST_ACT, FIST_FRAME = 'box_02', 40
FINGERS = [n for n in pbn if 'Hand' in n and n not in ('LeftHand', 'RightHand')]
FIST = {}
act = next((a for a in bpy.data.actions if a.name.startswith(FIST_ACT)), None)
if act and ad:
    ad.action = act
    try:
        ad.action_slot = act.slots[0]
    except Exception:
        pass
    bpy.context.scene.frame_set(FIST_FRAME)
    for n in FINGERS:
        FIST[n] = pbn[n].matrix_basis.copy()
    ad.action = None
for p in arm.pose.bones:
    p.matrix_basis = Matrix.Identity(4)
bpy.context.view_layer.update()

# ------------------------------------------------------------------ the re-pose's targets (game coords)
# the torso: each bone's head moved by an offset that ramps (by its bind height) from the hips' (down onto the rig's hip
# line, forward under the shoulders) to the shoulders' (on the rig's; the model's sit a little behind its hips)
hipY_m = (MB['RightUpLeg'].y + MB['LeftUpLeg'].y) / 2
shY_m = (MB['RightArm'].y + MB['LeftArm'].y) / 2
off_hip = Vector((0, RJ['thighR'].y - hipY_m, -(MB['RightUpLeg'].z + MB['LeftUpLeg'].z) / 2))
off_sh = Vector((0, RJ['upperR'].y - shY_m, -(MB['RightArm'].z + MB['LeftArm'].z) / 2))


def torso_off(y):
    t = max(0.0, min(1.0, (y - hipY_m) / (shY_m - hipY_m)))
    t = t * t * (3 - 2 * t)
    return off_hip.lerp(off_sh, t)


DOWN = Vector((0, -1, 0))
TGT = {}  # bone -> (head target (game), direction (game) or None = its bind direction, stretch to reach `tail` or None)
for s, side in (('R', 'Right'), ('L', 'Left')):
    sx = -1 if s == 'R' else 1
    TGT[f'{side}UpLeg'] = (RJ[f'thigh{s}'], DOWN, RJ[f'shin{s}'])
    TGT[f'{side}Leg'] = (RJ[f'shin{s}'], DOWN, None)  # (its end: the ankle, set below)
    TGT[f'{side}Arm'] = (RJ[f'upper{s}'], DOWN, RJ[f'fore{s}'] + Vector((0, ELBOW_UP, 0)))
    TGT[f'{side}ForeArm'] = (RJ[f'fore{s}'] + Vector((0, ELBOW_UP, 0)), DOWN, None)  # (its end: the wrist, below)
    TGT[f'{side}Hand'] = (None, DOWN, None)
# the ankle: high enough that the boot (FOOT_K of its size) stands on the soles' line
ank = {s: SOLE + (MB[f'{side}Foot'].y - SOLE) * FOOT_K for s, side in (('R', 'Right'), ('L', 'Left'))}


def world_mat(head_g, dir_g, b, stretch=1.0, basis=None, rot_d=None):
    """The armature-space pose matrix: bone b's head at head_g (game), turned so it points along dir_g (game; None: its
    bind direction turned by rot_d, a 3x3 in Blender world), stretched `stretch` along itself."""
    R0 = b.matrix_local.to_3x3()
    rest_dir = (A3 @ (R0 @ Vector((0, 1, 0)))).normalized()  # world
    if dir_g is not None:
        Rw = rest_dir.rotation_difference(dirW(dir_g).normalized()).to_matrix()
    else:
        Rw = rot_d if rot_d is not None else Matrix.Identity(3)
    Ra = A3.inverted() @ Rw @ A3
    M3 = Ra @ R0
    if basis is not None:
        M3 = M3 @ basis.to_3x3()
    M3 = M3 @ Matrix.Diagonal((1, stretch, 1))
    M = M3.to_4x4()
    M.translation = AWi @ Gi(head_g)
    return M


# bones in hierarchy order
order = []
def walk(b):
    order.append(b)
    for c in b.children:
        walk(c)
walk(next(b for b in arm.data.bones if b.parent is None))

DM = {}  # bone name -> its armature-space pose matrix at the re-posed rest
DELTA = {}  # bone name -> D @ rest^-1 (armature space)
ROTD = {}  # bone name -> its turn from the bind (Blender world, 3x3)
wristT = {}
for b in order:
    n = b.name.split(':')[-1]
    par = b.parent.name.split(':')[-1] if b.parent else None
    if par is not None:
        hd = G(AW @ (DELTA[par] @ b.head_local))  # where its parent carries its head
        rd = ROTD[par]
    else:
        hd = MB[n] + torso_off(MB[n].y)
        rd = Matrix.Identity(3)
    stretch, direction, basis = 1.0, None, FIST.get(n)
    if n in ('Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'RightShoulder'):
        hd = MB[n] + torso_off(MB[n].y)
        rd = Matrix.Identity(3)
    if n in TGT:
        h, direction, tail = TGT[n]
        if h is not None:
            hd = h.copy()
        blen = b.length * K
        if tail is not None:
            stretch = (tail - hd).length / blen
        if n.endswith('Leg') and not n.endswith('UpLeg'):
            s = 'R' if n.startswith('Right') else 'L'
            stretch = (hd.y - ank[s]) / blen
        if n.endswith('ForeArm'):
            s = 'R' if n.startswith('Right') else 'L'
            wristT[s] = None  # (set after the hand is measured: second pass)
    if n.endswith('Foot') and not n.endswith('ToeBase'):
        s = 'R' if n.startswith('Right') else 'L'
        hd = Vector((RJ[f'foot{s}'].x, ank[s], MB[n].z))
        stretch = FOOT_K
    if n.endswith(('ToeBase', 'Toe_End')):
        stretch = FOOT_K
    if 'Hand' in n and n not in ('LeftHand', 'RightHand'):
        direction = None
    M = world_mat(hd, direction, b, stretch, basis, rd if direction is None else None)
    DM[n] = M
    DELTA[n] = M @ b.matrix_local.inverted()
    r3 = (A3 @ DELTA[n].to_3x3() @ A3.inverted())
    # (the turn without its stretch: orthonormalised)
    u, sv, vt = np.linalg.svd(np.array(r3))
    ROTD[n] = Matrix((u @ vt).tolist())


def apply_pose():
    for b in order:
        n = b.name.split(':')[-1]
        pbn[n].matrix = DM[n]
        bpy.context.view_layer.update()


apply_pose()


def posed_world(n, which='head'):
    p = pbn[n]
    return AW @ (p.head if which == 'head' else p.tail)


# the fist's middle and frame, measured on the posed right hand; the forearms re-stretched so the fist's middle lands on
# the rig's grip centre (and the left hand's on the free wrist's spot)
def fist_frame(side):
    fing = [G(posed_world(f'{side}Hand{k}1')) for k in ('Index', 'Middle', 'Ring', 'Pinky')]
    allf = [G(posed_world(f'{side}Hand{k}{i}')) for k in ('Index', 'Middle', 'Ring', 'Pinky') for i in (1, 2, 3)]
    knuck = sum(fing, Vector()) / 4
    mid = sum(allf, Vector()) / len(allf)
    gz = (fing[0] - fing[3]).normalized()  # little finger -> index: the "blade" through the fist
    gx = (knuck - mid) - gz * (knuck - mid).dot(gz)
    gx.normalize()
    gy = gz.cross(gx)
    th = G(posed_world(f'{side}HandThumb2'))
    if (th - mid).dot(gy) < 0:
        gx, gy = -gx, -gy
    return mid, Matrix((gx, gy, gz)).transposed()  # columns: the fist's axes in game coords


for it in range(2):
    for s, side in (('R', 'Right'), ('L', 'Left')):
        mid, _ = fist_frame(side)
        wrist = G(posed_world(f'{side}Hand'))
        want = RJ['gripR'] if s == 'R' else RJ['wristL'] + Vector((0, -0.03, 0))
        if s == 'L':
            want = RJ['gripL']
        err = want - mid  # move the wrist by this (along the forearm: it points straight down)
        fn = f'{side}ForeArm'
        b = bone[fn]
        hd = G(AW @ DM[fn].translation)
        new_wrist_y = wrist.y + err.y
        stretch = (hd.y - new_wrist_y) / (b.length * K)
        DM[fn] = world_mat(hd, DOWN, b, stretch)
        DELTA[fn] = DM[fn] @ b.matrix_local.inverted()
        # the hand and its fingers follow (recomputed down the chain)
        for c in order:
            cn = c.name.split(':')[-1]
            if not cn.startswith(f'{side}Hand'):
                continue
            par = c.parent.name.split(':')[-1]
            hd2 = G(AW @ (DELTA[par] @ c.head_local))
            direction = DOWN if cn == f'{side}Hand' else None
            rd = ROTD[par]
            DM[cn] = world_mat(hd2, direction, c, 1.0, FIST.get(cn), None if direction is not None else rd)
            DELTA[cn] = DM[cn] @ c.matrix_local.inverted()
            r3 = A3 @ DELTA[cn].to_3x3() @ A3.inverted()
            u, sv, vt = np.linalg.svd(np.array(r3))
            ROTD[cn] = Matrix((u @ vt).tolist())
        apply_pose()
FIST_R = fist_frame('Right')
mL, _ = fist_frame('Left')
print(f'right fist at ({FIST_R[0].x:+.3f}, {FIST_R[0].y:.3f}, {FIST_R[0].z:+.3f}) (rig grip {RJ["gripR"].y:.3f}); left {mL.y:.3f}')
for n in ('RightUpLeg', 'RightLeg', 'RightFoot', 'Hips', 'Spine2', 'RightArm', 'RightForeArm', 'RightHand', 'Head'):
    w = G(posed_world(n))
    print(f'  posed {n}: ({w.x:+.3f}, {w.y:.3f}, {w.z:+.3f})')


def evaluate():
    dg = bpy.context.evaluated_depsgraph_get()
    ev = o.evaluated_get(dg)
    m2 = ev.to_mesh()
    W = ev.matrix_world
    P = [G(W @ v.co) for v in m2.vertices]
    N3 = W.to_3x3()
    Nn = [(CAX @ (N3 @ v.normal)).normalized() for v in m2.vertices]
    ev.to_mesh_clear()
    return P, Nn


P_GRIP, N_GRIP = evaluate()  # both hands closed
# the left hand open: its fingers back at the bind
for n in FINGERS:
    if n.startswith('Left'):
        c = bone[n] if n in bone else None
        cb = next(b for b in order if b.name.split(':')[-1] == n)
        par = cb.parent.name.split(':')[-1]
        hd2 = G(AW @ (DELTA[par] @ cb.head_local))
        DM[n] = world_mat(hd2, None, cb, 1.0, None, ROTD[par])
        DELTA[n] = DM[n] @ cb.matrix_local.inverted()
        r3 = A3 @ DELTA[n].to_3x3() @ A3.inverted()
        u, sv, vt = np.linalg.svd(np.array(r3))
        ROTD[n] = Matrix((u @ vt).tolist())
apply_pose()
P_OPEN, N_OPEN = evaluate()
# (back to closed for the clips' rest: the left fingers' rest is never read, only the bones the clips map)

# ------------------------------------------------------------------ 3. the weights, per rig joint
JOINTS = ['pelvis', 'spine', 'chest', 'head', 'upperR', 'foreR', 'sword', 'upperL', 'foreL', 'wristL',
          'thighR', 'shinR', 'footR', 'thighL', 'shinL', 'footL']


def joint_of_bone(n):
    if n == 'Hips':
        return 'pelvis'
    if n in ('Spine', 'Spine1'):
        return 'spine'
    if n == 'Spine2' or n.endswith('Shoulder'):
        return 'chest'
    if n.startswith(('Neck', 'Head')):
        return 'head'
    for side, s in (('Right', 'R'), ('Left', 'L')):
        if not n.startswith(side):
            continue
        r = n[len(side):]
        if r == 'Arm':
            return f'upper{s}'
        if r == 'ForeArm':
            return f'fore{s}'
        if r.startswith('Hand'):
            return 'sword' if s == 'R' else 'wristL'
        if r == 'UpLeg':
            return f'thigh{s}'
        if r == 'Leg':
            return f'shin{s}'
        if r.startswith(('Foot', 'Toe')):
            return f'foot{s}'
    return 'pelvis'


GJ = [JOINTS.index(joint_of_bone(n)) for n in names]
bm = bmesh.new()
bm.from_mesh(me)
dl = bm.verts.layers.deform.verify()
uvl = bm.loops.layers.uv.active
bmesh.ops.triangulate(bm, faces=bm.faces[:])
bm.faces.ensure_lookup_table()
bm.verts.ensure_lookup_table()
VW = []  # per vertex: [(joint, w)] top 4, normalised
VH = []  # per vertex: its share on the left hand's bones (the hand faces are drawn open and closed)
for v in bm.verts:
    w = {}
    hl = 0.0
    for gi, x in v[dl].items():
        w[GJ[gi]] = w.get(GJ[gi], 0.0) + x
        if names[gi].startswith('LeftHand'):
            hl += x
    tot = sum(w.values()) or 1.0
    top = sorted(w.items(), key=lambda kv: -kv[1])[:4]
    t4 = sum(x for _, x in top) or 1.0
    VW.append([(j, x / t4) for j, x in top] or [(0, 1.0)])
    VH.append(hl / tot)

# ------------------------------------------------------------------ 4. each face's ink, by its texture colour
img = next(i for i in bpy.data.images if i.size[0] > 0)
S = 1024
im = img.copy()
im.scale(S, S)
TEX = np.empty(S * S * 4, np.float32)
im.pixels.foreach_get(TEX)
TEX = TEX.reshape(S, S, 4)
BARY = [(1, 0, 0), (0, 1, 0), (0, 0, 1), (1 / 3, 1 / 3, 1 / 3), (0.5, 0.5, 0), (0, 0.5, 0.5), (0.5, 0, 0.5)]
COL = {}
for f in bm.faces:
    uv3 = [lp[uvl].uv for lp in f.loops]
    c = np.zeros(4, np.float32)
    for a, b_, d in BARY:
        u = a * uv3[0].x + b_ * uv3[1].x + d * uv3[2].x
        v = a * uv3[0].y + b_ * uv3[1].y + d * uv3[2].y
        c += TEX[min(S - 1, max(0, int((v % 1.0) * S))), min(S - 1, max(0, int((u % 1.0) * S)))]
    COL[f.index] = c / len(BARY)

NECK_Y = RJ['head'].y - 0.04
# the model's loose pieces: the sash (black) and the trousers (grey) print the same grey face by face; a piece's median
# tone tells them apart (the sash's ~0.22, the trousers' ~0.3)
ISL = {}
seen = set()
for f in bm.faces:
    if f.index in seen:
        continue
    stack, isl = [f], []
    seen.add(f.index)
    while stack:
        g = stack.pop()
        isl.append(g.index)
        for e in g.edges:
            for h in e.link_faces:
                if h.index not in seen:
                    seen.add(h.index)
                    stack.append(h)
    L = sorted(0.3 * COL[i][0] + 0.59 * COL[i][1] + 0.11 * COL[i][2] for i in isl)
    m = L[len(L) // 2]
    for i in isl:
        ISL[i] = m
SASH_LUM = 0.243


def ink_of(f, c, j0):
    r, g, b, _ = COL[f.index]
    lum = 0.3 * r + 0.59 * g + 0.11 * b
    mx, mn = max(r, g, b), min(r, g, b)
    sat = (mx - mn) / (mx + 1e-4)
    jn = JOINTS[j0]
    if jn == 'head' and c.y > NECK_Y - 0.05:
        if lum < 0.16 or (sat < 0.25 and lum < 0.3):
            return 'hair'
        if sat < 0.3 and lum > 0.45:
            return 'hem'  # (the hair tie)
        return 'skin'
    if r > 0.12 and r > 1.6 * g and r > 1.4 * b:
        return 'coat'
    if r > g > b and (r - b) > 0.12 and lum > 0.3 and sat > 0.22:
        return 'skin'
    if sat < 0.25 and lum > 0.42:
        return 'hem'  # the wraps
    if jn.startswith('foot') and lum < 0.3:
        return 'collar'  # the soft boots
    if lum < 0.12:
        return 'hair' if c.y > NECK_Y else 'leather'  # the sash (black)
    if sat < 0.25 and lum < 0.4 and ISL[f.index] < SASH_LUM and c.y > 0.2:
        return 'leather'  # the sash and its tails
    if jn.startswith(('thigh', 'shin', 'foot')) or (jn == 'pelvis' and c.y < RJ['thighR'].y + 0.02):
        return 'pants'
    if lum < 0.2:
        return 'leather'
    return 'pants' if sat < 0.25 else 'coat'


groups = {}
inks = {}
for f in bm.faces:
    vs = [v.index for v in f.verts]
    c = sum((P_GRIP[i] for i in vs), Vector()) / 3
    # its main joint: the one carrying most of its corners
    acc = {}
    for i in vs:
        for j, x in VW[i]:
            acc[j] = acc.get(j, 0.0) + x
    j0 = max(acc, key=acc.get)
    ink = ink_of(f, c, j0)
    inks[ink] = inks.get(ink, 0) + 1
    hand = sum(VH[i] for i in vs) / 3 > 0.5
    if hand:
        groups.setdefault((ink, 'open'), []).append(f)
        groups.setdefault((ink, 'grip'), []).append(f)
    else:
        groups.setdefault((ink, None), []).append(f)
print('inks:', ', '.join(f'{k} {v}' for k, v in sorted(inks.items(), key=lambda kv: -kv[1])))

# ------------------------------------------------------------------ the packed mesh
med, spread = {}, {}
for (ink, _), fs in groups.items():
    L = [0.3 * COL[f.index][0] + 0.59 * COL[f.index][1] + 0.11 * COL[f.index][2] for f in fs]
    med[ink] = float(np.median(L))
    spread[ink] = max(0.02, float(np.percentile(L, 80) - np.percentile(L, 20)))

# the tone (the ink-line field) per vertex: the mean of its faces' in that ink (shared corners stay one vertex)
KF = {}
for (ink, var), fs in groups.items():
    for f in fs:
        r, g, b, _ = COL[f.index]
        lum = 0.3 * r + 0.59 * g + 0.11 * b
        kf = max(0.0, min(0.9, 0.45 + 0.45 * (lum - med[ink]) / spread[ink]))
        for v in f.verts:
            a = KF.setdefault((v.index, ink), [0.0, 0])
            a[0] += kf
            a[1] += 1
Pp, Nn, UV, TX, Kk, JI, JW = [], [], [], [], [], [], []
vid = {}
IDX = {}
for (ink, var), fs in sorted(groups.items(), key=lambda kv: (kv[0][0], kv[0][1] or '')):
    key = ink if var is None else f'{ink}.{var}'
    out = IDX.setdefault(key, [])
    PS, NS = (P_OPEN, N_OPEN) if var == 'open' else (P_GRIP, N_GRIP)
    for f in fs:
        for lp in f.loops:
            v = lp.vert
            a = KF[(v.index, ink)]
            kf = a[0] / a[1]
            # (a vertex on a seam of the texture is split: each side keeps its own place in the texture)
            tu, tv = lp[uvl].uv.x, lp[uvl].uv.y
            k = (v.index, ink, var == 'open', round(tu * 4096), round(tv * 4096))
            if k not in vid:
                vid[k] = len(Pp) // 3
                p, n = PS[v.index], NS[v.index]
                Pp += [p.x, p.y, p.z]
                Nn += [n.x, n.y, n.z]
                # aGUV: roughly metric, round the body's axis, up the body (the glyph pattern's coordinates)
                UV += [math.atan2(p.x, p.z) * 0.14, p.y]
                TX += [tu % 1.0, tv % 1.0]
                Kk.append(kf)
                ws = VW[v.index] + [(0, 0.0)] * (4 - len(VW[v.index]))
                q = [max(0, min(255, round(x * 255))) for _, x in ws]
                q[0] += 255 - sum(q)  # (they sum to 255 exactly)
                JI += [j for j, _ in ws]
                JW += q
            out.append(vid[k])
nv = len(Pp) // 3
if nv > 65535:
    raise SystemExit(f'{nv} vertices, over Uint16')


def q16(vals, s=8192):
    return struct.pack(f'<{len(vals)}h', *(max(-32767, min(32767, round(x * s))) for x in vals))


b64 = lambda b: base64.b64encode(b).decode('ascii')

# ------------------------------------------------------------------ 5. the clips on the rig's joints
CLIP_J = ['pelvis', 'spine', 'chest', 'head', 'upperR', 'foreR', 'sword', 'upperL', 'foreL', 'wristL',
          'thighR', 'shinR', 'footR', 'thighL', 'shinL', 'footL']
CLIP_BONE = {'pelvis': 'Hips', 'spine': 'Spine1', 'chest': 'Spine2', 'head': 'Head', 'upperR': 'RightArm',
             'foreR': 'RightForeArm', 'sword': 'RightHand', 'upperL': 'LeftArm', 'foreL': 'LeftForeArm',
             'wristL': 'LeftHand', 'thighR': 'RightUpLeg', 'shinR': 'RightLeg', 'footR': 'RightFoot',
             'thighL': 'LeftUpLeg', 'shinL': 'LeftLeg', 'footL': 'LeftFoot'}
CLIP_PARENT = {'spine': 'pelvis', 'chest': 'spine', 'head': 'chest', 'upperR': 'chest', 'foreR': 'upperR',
               'upperL': 'chest', 'foreL': 'upperL', 'wristL': 'foreL', 'thighR': 'pelvis', 'shinR': 'thighR',
               'footR': 'shinR', 'thighL': 'pelvis', 'shinL': 'thighL', 'footL': 'shinL'}
REST_R = {j: DM[CLIP_BONE[j]].to_3x3().normalized() for j in CLIP_J}
for j in CLIP_J:
    u, sv, vt = np.linalg.svd(np.array(DM[CLIP_BONE[j]].to_3x3()))
    REST_R[j] = Matrix((u @ vt).tolist())
F_ROT = FIST_R[1]  # the fist's frame at rest (game axes): the sword joint's turn at rest
LEG_K = (RJ['thighR'].y - SOLE) / (hipY_m - SOLE)  # the hips' travel and bob, at the rig's leg length
A3i = A3.inverted()
CLIPS = {}
fps = bpy.context.scene.render.fps / bpy.context.scene.render.fps_base
for act in list(bpy.data.actions):
    nm = act.name.split('.')[0]
    if not ad:
        break
    ad.action = act
    try:
        if getattr(act, 'slots', None) and len(act.slots):
            ad.action_slot = act.slots[0]
    except Exception:
        pass
    loop = nm in ('walk', 'run')
    f0, f1 = int(round(act.frame_range[0])), int(round(act.frame_range[1]))
    frames = list(range(f0, f1)) if loop else list(range(f0, f1 + 1))
    Q, HIP, FOOT, EFF = [], [], [], []
    prev = {}
    for fr in frames:
        bpy.context.scene.frame_set(fr)
        Gs = {}
        for j in CLIP_J:
            p = pbn[CLIP_BONE[j]]
            Rt = p.matrix.to_3x3().normalized()
            Ga = Rt @ REST_R[j].inverted()  # armature space: the bone's turn from the re-posed rest
            Gs[j] = CAX @ (A3 @ Ga @ A3i) @ CAX.transposed()
        for j in CLIP_J:
            if j == 'sword':
                L = Gs[j] @ F_ROT
            elif j in CLIP_PARENT:
                L = Gs[CLIP_PARENT[j]].inverted() @ Gs[j]
            else:
                L = Gs[j]
            q = L.to_quaternion()
            if j in prev and prev[j].dot(q) < 0:
                q.negate()
            prev[j] = q
            Q += [q.x, q.y, q.z, q.w]
        hp = pbn['Hips']
        h = CAX @ ((AW @ hp.head) - BW['Hips']) * K * LEG_K
        HIP.append(h)
        fl = CAX @ ((AW @ pbn['LeftFoot'].head) - (AW @ hp.head)) * K
        FOOT.append(fl.z)
        # (the striking ends, from the hips: for picking the contact frames)
        EFF.append({e: tuple(round(c, 2) for c in (CAX @ ((AW @ pbn[e].head) - (AW @ hp.head)) * K))
                    for e in ('RightHand', 'LeftHand', 'RightFoot', 'LeftFoot')})
    n = len(frames)
    dur = (n if loop else n - 1) / fps
    if loop:
        travel = (HIP[-1].z - HIP[0].z) * n / max(1, n - 1)
        if abs(travel) > 0.2:
            speed = abs(travel) / dur
            HIP = [h - Vector((0, 0, travel * i / n)) for i, h in enumerate(HIP)]
        else:
            speed = 2 * (max(FOOT) - min(FOOT)) / dur
        hz = sum(h.z for h in HIP) / n
        hx = sum(h.x for h in HIP) / n
        HIP = [Vector((h.x - hx, h.y, h.z - hz)) for h in HIP]
    else:
        speed = 0.0
    CLIPS[nm] = {'n': n, 'dur': dur, 'speed': speed, 'loop': loop,
                 'q': b64(struct.pack(f'<{len(Q)}h', *(max(-32767, min(32767, round(x * 32767))) for x in Q))),
                 'hip': b64(q16([c for h in HIP for c in h]))}
    print(f'clip {nm}: {n} frames, {dur:.2f} s, {speed:.2f} m/s, hip y {min(h.y for h in HIP):+.3f}..{max(h.y for h in HIP):+.3f}')
    if not loop:
        CLIPS[nm]['eff'] = EFF

# ------------------------------------------------------------------ the module
F_POS = FIST_R[0]
fq = F_ROT.to_quaternion()
lines = [
    f'// GENERATED by scripts/blender/build-tripo-ascendant.mjs (scripts/blender/tripo_ascendant.py, {bpy.app.version_string}). Do not edit.',
    f"// The rigged Tripo AI model {os.path.basename(GLB)!r} re-posed onto the duelist rig at rest and skinned to its joints",
    '// (ascendant/tripo.js, `?ascModel=tripo`; ADR-tripo-tian-lei). Base64 little-endian: p Int16 positions / 8192 m (root',
    '// space, every joint at identity), nrm Int8 normals / 127, uv Int16 aGUV / 8192, tex Uint16 the texture place / 65535',
    '// (tripoTex.js; origin bottom left), k Uint8 aPart / 200, ji Uint8 x4 joint',
    "// indices into `joints`, jw Uint8 x4 weights / 255; `groups` ink -> Uint16 triangle indices (`<ink>.open` / `.grip`: the",
    '// free hand open and closed). `fist`: the sword joint\'s frame at rest (the fist\'s middle and axes, root space).',
    'export const TRIPO_ASC = {',
    f"  joints: {json.dumps(JOINTS)},",
    f'  n: {nv},',
    f"  p: '{b64(q16(Pp))}',",
    f"  nrm: '{b64(struct.pack(f'<{len(Nn)}b', *(max(-127, min(127, round(x * 127))) for x in Nn)))}',",
    f"  uv: '{b64(q16(UV))}',",
    f"  tex: '{b64(struct.pack(f'<{len(TX)}H', *(max(0, min(65535, round(x * 65535))) for x in TX)))}',",
    f"  k: '{b64(struct.pack(f'<{nv}B', *(max(0, min(200, round(x * 200))) for x in Kk)))}',",
    f"  ji: '{b64(struct.pack(f'<{len(JI)}B', *JI))}',",
    f"  jw: '{b64(struct.pack(f'<{len(JW)}B', *JW))}',",
    '  groups: {',
]
tris = 0
for k in sorted(IDX):
    tris += len(IDX[k]) // 3
    lines.append(f"    '{k}': '{b64(struct.pack(f'<{len(IDX[k])}H', *IDX[k]))}',")
lines += [
    '  },',
    f'  fist: {{ p: [{F_POS.x:.4f}, {F_POS.y:.4f}, {F_POS.z:.4f}], q: [{fq.x:.5f}, {fq.y:.5f}, {fq.z:.5f}, {fq.w:.5f}] }},',
    '};',
    "// the model's clips on the rig's joints: per frame, each of TRIPO_ASC_CLIP_JOINTS' local turn (Int16 / 32767 x, y, z, w;",
    "// the sword joint's in body space, the fist's frame folded in) and the hips' offset (Int16 / 8192 m, game axes: travel",
    "// kept in the attacks, taken off the loops); `speed` m/s at which a loop's feet keep pace with the ground; `eff` (attacks):",
    '// the hands\' and feet\'s heads from the hips per frame (game axes, m), for picking contacts.',
    f'export const TRIPO_ASC_CLIP_JOINTS = {json.dumps(CLIP_J)};',
    'export const TRIPO_ASC_CLIPS = {',
]
for nm, C in sorted(CLIPS.items()):
    lines.append(f"  {nm}: {{ n: {C['n']}, dur: {C['dur']:.4f}, speed: {C['speed']:.4f}, loop: {str(C['loop']).lower()}, q: '{C['q']}', hip: '{C['hip']}' }},")
lines.append('};')
with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
    fh.write('\n'.join(lines) + '\n')
with open(OUT.replace('.js', '.eff.json'), 'w', encoding='utf-8') as fh:
    json.dump({nm: C['eff'] for nm, C in CLIPS.items() if 'eff' in C}, fh)
# the model's own texture, small (the runner turns it into tripoTex.js): the letters' source picture (?ascView=)
tex = img.copy()
tex.scale(512, 512)
tex.filepath_raw = OUT.replace('tripoModel.js', '.tripoTex.png')
tex.file_format = 'PNG'
tex.save()
print(f'TRIPO_ASC: {nv} vertices, {tris} triangles, {len(IDX)} groups -> {OUT}')
for k in sorted(IDX):
    print(f'  {k}: {len(IDX[k]) // 3}')

# ------------------------------------------------------------------ --render: the re-posed mesh by ink
if RENDER:
    os.makedirs(RENDER, exist_ok=True)
    pal = {'coat': (0.7, 0.1, 0.08, 1), 'leather': (0.1, 0.1, 0.1, 1), 'pants': (0.5, 0.5, 0.55, 1), 'hem': (0.9, 0.88, 0.8, 1),
           'skin': (0.9, 0.6, 0.45, 1), 'hair': (0.02, 0.02, 0.05, 1), 'collar': (0.3, 0.2, 0.1, 1)}
    me2 = bpy.data.meshes.new('posed')
    bm2 = bmesh.new()
    cl = bm2.loops.layers.float_color.new('c')
    vmap = {}
    for (ink, var), fs in groups.items():
        if var == 'open':
            continue
        for f in fs:
            vs = []
            for v in f.verts:
                if v.index not in vmap:
                    p = P_GRIP[v.index]
                    vmap[v.index] = bm2.verts.new((p.x, -p.z, p.y))
                vs.append(vmap[v.index])
            try:
                nf = bm2.faces.new(vs)
            except ValueError:
                continue
            for lp in nf.loops:
                lp[cl] = pal.get(ink, (1, 0, 1, 1))
    bm2.to_mesh(me2)
    me2.color_attributes.active_color = me2.color_attributes['c']
    me2.color_attributes.render_color_index = me2.color_attributes.active_color_index
    ob = bpy.data.objects.new('posed', me2)
    bpy.context.scene.collection.objects.link(ob)
    # the rig's joints as small spheres
    for k, v in RJ.items():
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.025, location=(v.x, -v.z, v.y))
    for x in bpy.data.objects:
        if x not in (ob,) and not x.name.startswith('Sphere'):
            x.hide_render = True
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.display.shading.color_type = 'VERTEX'
    sc.display.shading.light = 'STUDIO'
    sc.render.resolution_x, sc.render.resolution_y = 500, 1000
    cam = bpy.data.cameras.new('c')
    cam.type = 'ORTHO'
    cam.ortho_scale = 2.1
    co = bpy.data.objects.new('c', cam)
    sc.collection.objects.link(co)
    sc.camera = co
    for name, loc, rot in (('front', (0, -4, 0.95), (math.pi / 2, 0, 0)), ('side', (4, 0, 0.95), (math.pi / 2, 0, math.pi / 2))):
        co.location = loc
        co.rotation_euler = rot
        sc.render.filepath = os.path.join(RENDER, f'posed-{name}.png')
        bpy.ops.render.render(write_still=True)
