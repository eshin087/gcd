# Run by scripts/blender/build-tripo-hero.mjs inside a headless Blender:
#   blender --background --factory-startup --python tripo_hero.py -- <dims.json> <model.glb> <out tripoParts.js>
#           [--render DIR]
#
# A rigged Tripo AI model (docs/art/tripo/gcd.glb: one textured mesh skinned to a Mixamo-style skeleton, ~9.5 k faces,
# 1 m tall, facing glTF +Z, a sword in its right hand; its walk / run clips are not used) as the hero's body
# (`?heroLook=tripo`, gear/tripo.js). The game's glyph shaders do not skin, and the hero is rigid pieces hung on joints
# (model.js), so the mesh is cut the same way:
#   1. take the mesh at its bind pose, its base-colour texture sampled per face;
#   2. cut away the sword in its right hand (the game draws its own blade on the `sword` joint), and measure the grip's
#      frame from it (the fist closes round the game's grip there);
#   3. scale to the hero's 1.8 m, into GAME coordinates (x = his LEFT, y = up, z = the way he faces);
#   4. give every face to a joint by the rig's own skin weights (the bone that carries most of its corners: Hips ->
#      pelvis, Spine2 -> chest, RightHand -> the `sword` joint, LeftHand -> the free hand ...), cloth that the weights
#      hang on a leg or an arm but that falls clear of it to the body, and a material by its texture's colour;
#   5. turn each limb piece from the model's bone onto the rig's (and stretch it along it within reason), and write
#      each joint x material as one packed part, in that joint's rest space (heroParts.js's encoding).
# --render DIR writes the cut coloured by joint (as the model stands and on the rig at rest), front and side.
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
# --raw: the model as it is (the owner, 2026-12-05, of a new model: "i want to first see how the default new model does
# in game before we adjust it"): no thickening (3b), no copies across a bend and no skirt panels (4c)
RAW = '--raw' in argv
# --no-sword: the model's right hand may be empty (no sword island to cut; the grip measured from the hand)
ALLOW_NO_SWORD = '--no-sword' in argv
DIM, BODY = D['DIM'], D['BODY']

HEIGHT = 1.8  # the hero's height, crown of the hood (model.js: crown 1.775 under the hair)

# ------------------------------------------------------------------ 1. the mesh at its bind pose, its colours
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
o = next(x for x in bpy.data.objects if x.type == 'MESH' and x.vertex_groups)  # (not the stray icosphere)
me = o.data
names = [g.name for g in o.vertex_groups]
MW = o.matrix_world.copy()
bm = bmesh.new()
bm.from_mesh(me)  # the raw mesh: its bind pose (the armature only moves the evaluated one)
dl = bm.verts.layers.deform.verify()
uvl = bm.loops.layers.uv.active
bmesh.ops.triangulate(bm, faces=bm.faces[:])
bm.faces.ensure_lookup_table()
bm.verts.ensure_lookup_table()
bm.verts.index_update()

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
    # (the faces are large on the texture: seven samples across each, not its corners alone)
    uv3 = [lp[uvl].uv for lp in f.loops]
    c = np.zeros(4, np.float32)
    for a, b, d in BARY:
        u = a * uv3[0].x + b * uv3[1].x + d * uv3[2].x
        v = a * uv3[0].y + b * uv3[1].y + d * uv3[2].y
        c += TEX[min(S - 1, max(0, int((v % 1.0) * S))), min(S - 1, max(0, int((u % 1.0) * S)))]
    COL[f.index] = c / len(BARY)

# ------------------------------------------------------------------ 3. game coordinates
# glTF import: Blender (X, Y, Z) = glTF (X, -Z, Y); the model faces glTF +Z = the game's +Z, its right hand at -X. It is
# centred on its hips bone (the sword and the cloak make its box lopsided).
W = [MW @ v.co for v in bm.verts]
zmin = min(w.z for w in W)
zmax = max(w.z for w in W)
K = HEIGHT / (zmax - zmin)
bone = {b.name.split(':')[-1]: b for b in arm.data.bones}
AW = arm.matrix_world
hip0 = AW @ bone['Hips'].head_local
G = lambda co: Vector(((co.x - hip0.x) * K, (co.z - zmin) * K, -(co.y - hip0.y) * K))
P = [G(w) for w in W]
BH = {n: G(AW @ b.head_local) for n, b in bone.items()}  # the model's joints, game metres
print(f'scale {K:.3f}, centred on the hips ({hip0.x:+.3f}, {hip0.y:+.3f})')

# ------------------------------------------------------------------ the rig at rest (heroDims.js REST)
add = lambda a, b: Vector(a) + Vector(b)
body = Vector((0, DIM['pivot'] + 0.015, 0))
pelvis = add(body, DIM['pelvis'])
spine = add(pelvis, DIM['spine'])
chest = add(spine, DIM['chest'])
head = add(chest, DIM['neck'])
J = {'body': body, 'pelvis': pelvis, 'spine': spine, 'chest': chest, 'head': head}
END = {}  # where each limb bone of the rig ends at rest
for s, sx in (('R', -1), ('L', 1)):
    sh = DIM['shoulder']
    J[f'upper{s}'] = chest + Vector((sx * sh[0], sh[1], sh[2]))
    J[f'fore{s}'] = J[f'upper{s}'] + Vector((0, -DIM['upperArm'], 0))
    END[f'upper{s}'] = J[f'fore{s}']
    END[f'fore{s}'] = J[f'fore{s}'] + Vector((0, -DIM['foreArm'], 0))  # the grip centre / the hand
    hp = DIM['hip']
    J[f'thigh{s}'] = pelvis + Vector((sx * hp[0], hp[1], hp[2]))
    J[f'shin{s}'] = J[f'thigh{s}'] + Vector((0, -DIM['thigh'], 0))
    J[f'foot{s}'] = J[f'shin{s}'] + Vector((0, -DIM['shin'], 0))
    END[f'thigh{s}'] = J[f'shin{s}']
    END[f'shin{s}'] = J[f'foot{s}']

# ------------------------------------------------------------------ 4a. each face's bone, by the skin weights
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
        if r == 'ForeArm':
            return f'fore{s}'
        if r.startswith('Hand'):
            return 'sword' if s == 'R' else 'handL'
        if r == 'UpLeg':
            return f'thigh{s}'
        if r == 'Leg':
            return f'shin{s}'
        if r.startswith(('Foot', 'Toe')):
            return f'foot{s}'
    return 'pelvis'


GJ = [joint_of_bone(n) for n in names]


def weights(f):
    w = {}
    for v in f.verts:
        for gi, x in v[dl].items():
            w[GJ[gi]] = w.get(GJ[gi], 0.0) + x
    return w


FJ, FW = {}, {}
for f in bm.faces:
    w = weights(f)
    FJ[f.index] = max(w, key=w.get) if w else 'pelvis'
    tot = sum(w.values()) or 1.0
    FW[f.index] = {k: x / tot for k, x in w.items()}  # (its share on each joint: the overlap copies, 4c)

# ------------------------------------------------------------------ 2. the sword in the right hand
# its own mesh islands: pieces the weights hang on the right hand that reach well past the fist
hand_R = BH['RightHand']
seen, ISL = set(), []
for f in bm.faces:
    if f.index in seen:
        continue
    stack, isl = [f], []
    seen.add(f.index)
    while stack:
        g = stack.pop()
        isl.append(g)
        for e in g.edges:
            for h in e.link_faces:
                if h.index not in seen:
                    seen.add(h.index)
                    stack.append(h)
    ISL.append(isl)
SWORD = set()
for isl in ISL:
    on_hand = sum(1 for f in isl if FJ[f.index] == 'sword') / len(isl)
    reach = max((P[v.index] - hand_R).length for f in isl for v in f.verts)
    if on_hand > 0.5 and reach > 0.2:
        SWORD.update(f.index for f in isl)
        print(f'sword island: {len(isl)} faces, reaching {reach:.2f} m from the hand')
# (a model with no sword in its hand, gcd2.glb's open hand (`?tripoModel=gcd2`): nothing is cut, and the grip is measured
# from the hand alone, below)
NO_SWORD = not SWORD
if NO_SWORD and not ALLOW_NO_SWORD:
    raise SystemExit('no sword island found in the right hand (--no-sword: a model with an empty hand)')
fing = [BH[f'RightHand{k}1'] for k in ('Index', 'Middle', 'Ring', 'Pinky')]
knuck = sum(fing, Vector()) / 4
fist = (knuck + hand_R) / 2
if NO_SWORD:
    # the grip a fist would close round: across the palm's middle (the hand's root to the knuckles), the blade out of the
    # index finger's side (from the little finger's root to the index finger's), as a sword sits in a fist
    BD = (BH['RightHandIndex1'] - BH['RightHandPinky1']).normalized()
    GRIP = fist.copy()
    print('no sword in the right hand: the grip measured from the hand (the fist it would close into)')
else:
    spts = np.array([[*P[v.index]] for i in SWORD for v in bm.faces[i].verts])
    mean = spts.mean(axis=0)
    _, _, vt = np.linalg.svd(spts - mean)
    BD = Vector(vt[0])  # along the blade
    tip = max(SWORD, key=lambda i: (P[bm.faces[i].verts[0].index] - hand_R).length)
    if (P[bm.faces[tip].verts[0].index] - hand_R).dot(BD) < 0:
        BD = -BD  # toward the point
    # the grip centre: the fist's middle (the finger roots' and the thumb's), on the blade's line
    M0 = Vector(mean)
    GRIP = M0 + BD * (fist - M0).dot(BD)
# ... and the small pieces on its line beyond the fist (the crossguard's curls and its gem toward the blade, the pommel
# past the heel of the hand); the fingers round the grip lie on the same line, inside the fist's span (none with no sword:
# an open hand's fingers lie on that line too)
for isl in ([] if NO_SWORD else ISL):
    if len(isl) > 150 or isl[0].index in SWORD:
        continue
    if sum(1 for f in isl if FJ[f.index] == 'sword') / len(isl) <= 0.5:
        continue
    cm = sum((P[v.index] for f in isl for v in f.verts), Vector()) / (3 * len(isl))
    off = cm - GRIP
    t = off.dot(BD)
    if (off - BD * t).length < 0.06 and (t > 0.055 or t < -0.075):
        SWORD.update(f.index for f in isl)
        print(f'sword piece on the blade line: {len(isl)} faces, {t:+.3f} m along it')
gz = BD.copy()
gx = ((knuck - GRIP) - gz * (knuck - GRIP).dot(gz)).normalized()  # the knuckles' ridge
gy = gz.cross(gx)
if (BH['RightHandThumb2'] - GRIP).dot(gy) < 0:
    print('  (the thumb is on -Y: a mirrored grip; the fist is flipped round the blade)')
    gx, gy = -gx, -gy
GRIP_M = Matrix((gx, gy, gz))  # rows: world -> grip (sword space: blade +Z, knuckles +X, thumb +Y)
print(f'grip at ({GRIP.x:+.3f}, {GRIP.y:.3f}, {GRIP.z:+.3f}), blade ({BD.x:+.2f}, {BD.y:+.2f}, {BD.z:+.2f})')

# ------------------------------------------------------------------ the MODEL's own skeleton (its bones' heads)
MJ, MEND = {}, {}
for s, side in (('R', 'Right'), ('L', 'Left')):
    MJ[f'upper{s}'] = BH[f'{side}Arm']
    MJ[f'fore{s}'] = BH[f'{side}ForeArm']
    MJ[f'thigh{s}'] = BH[f'{side}UpLeg']
    MJ[f'shin{s}'] = BH[f'{side}Leg']
    MJ[f'foot{s}'] = BH[f'{side}Foot']
    MEND[f'upper{s}'] = MJ[f'fore{s}']
    MEND[f'thigh{s}'] = MJ[f'shin{s}']
    MEND[f'shin{s}'] = MJ[f'foot{s}']
MEND['foreR'] = GRIP
MEND['foreL'] = BH['LeftHand']
HAND_L = (BH['LeftHand'] + sum((BH[f'LeftHand{k}1'] for k in ('Index', 'Middle', 'Ring', 'Pinky')), Vector()) / 4) / 2


def seg_dist(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (p - (a + ab * t)).length, t


# ------------------------------------------------------------------ 3b. his build: thicker than the model is
# The model is slim, true to life: at the game camera (the hero ~34-80 px tall) he read thin beside costume 11, which is
# padded on purpose (hood 0.30 m wide to his 0.24, shoulders 0.54 to 0.43). Every corner is pushed out from the bone it
# hangs on, blended by its own skin weights (so the pieces still meet at rest): the limbs round their bone's line, the
# torso out from his middle, the hood and the hands about their centre, the boots across but not up.
# (the owner, 2026-12-05, of the new model: "a bit too lean still. i liked the old model's pants baggy look and overall
# 'thickness' of the old character": measured against costume 11 at rest, its thighs 0.255 m across, its trousers 0.27 m
# bloused below the knee, its forearms 0.17, its chest 0.33. The legs widen across more than front to back (`thighX` /
# `thighZ`, the trousers' cut), the shin's trousers most toward the boot (`shinX` at the knee to `cuffX` at the cuff: the
# blouse over the boot), the boots less (`boot`, the bright faces on a shin or a foot).)
WIDE = {'upper': 1.3, 'fore': 1.45, 'thighX': 1.42, 'thighZ': 1.1, 'shinX': 1.4, 'cuffX': 1.6, 'shinZ': 1.2, 'boot': 1.2,
        'torsoX': 1.3, 'torsoZ': 1.15, 'headXZ': 1.15, 'headY': 1.08, 'hand': 1.1, 'footXZ': 1.12}
if RAW:
    WIDE = {k: 1.0 for k in WIDE}
TORSO_Z = BH['Spine1'].z
# the boots' faces (bright, on a shin or a foot): every corner of one (a corner shared with the trousers is the trousers')
VBOOT = [False] * len(bm.verts)
for f in bm.faces:
    if FJ[f.index].startswith(('shin', 'foot')) and 0.3 * COL[f.index][0] + 0.59 * COL[f.index][1] + 0.11 * COL[f.index][2] > 0.34:
        for v in f.verts:
            VBOOT[v.index] = True
for f in bm.faces:
    if FJ[f.index].startswith(('thigh', 'shin')) and 0.3 * COL[f.index][0] + 0.59 * COL[f.index][1] + 0.11 * COL[f.index][2] <= 0.34:
        for v in f.verts:
            VBOOT[v.index] = False


# how far down each shin its boot's top is (0 the knee, 1 the ankle)
BOOT_T = {}
for sd in 'RL':
    ys = [P[i].y for i, b in enumerate(VBOOT) if b and abs(P[i].x - MJ[f'shin{sd}'].x) < 0.15 and P[i].y < MJ[f'shin{sd}'].y]
    if ys:
        BOOT_T[sd] = max(0.05, min(0.95, (MJ[f'shin{sd}'].y - max(ys)) / (MJ[f'shin{sd}'] - MEND[f'shin{sd}']).length))
print('boot tops (down the shin):', {k: round(v, 2) for k, v in BOOT_T.items()})


def widen_by(j, p, boot=False):
    if j.startswith(('upper', 'fore', 'thigh', 'shin')):
        a, b = MJ[j], MEND[j]
        ab = b - a
        t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
        q = a + ab * t
        d = p - q
        if j.startswith(('upper', 'fore')):
            return q + d * WIDE[j[:-1]]
        if boot:
            return q + d * WIDE['boot']
        if j.startswith('thigh'):
            fx = WIDE['thighX']
        else:
            tt = BOOT_T.get(j[-1], 0.45)  # (to the boot's top the blouse grows; inside the shaft, tucked in under it)
            fx = (WIDE['shinX'] + (WIDE['cuffX'] - WIDE['shinX']) * min(1.0, t / tt) if t <= tt + 0.04
                  else max(WIDE['boot'] - 0.1, WIDE['cuffX'] - (WIDE['cuffX'] - WIDE['boot'] + 0.1) * (t - tt - 0.04) / 0.08))
        fz = WIDE['thighZ'] if j.startswith('thigh') else WIDE['shinZ']
        return q + Vector((d.x * fx, d.y, d.z * fz))
    if j in ('sword', 'handL'):
        o_ = GRIP if j == 'sword' else HAND_L
        return o_ + (p - o_) * WIDE['hand']
    if j.startswith('foot'):
        o_ = MJ[j]
        return Vector((o_.x + (p.x - o_.x) * WIDE['footXZ'], p.y, o_.z + (p.z - o_.z) * WIDE['footXZ']))
    if j == 'head':
        o_ = BH['Neck']
        return Vector((o_.x + (p.x - o_.x) * WIDE['headXZ'], o_.y + (p.y - o_.y) * WIDE['headY'], o_.z + (p.z - o_.z) * WIDE['headXZ']))
    return Vector((p.x * WIDE['torsoX'], p.y, TORSO_Z + (p.z - TORSO_Z) * WIDE['torsoZ']))


PW = []
for v in bm.verts:
    p = P[v.index]
    w = {}
    for gi, x in v[dl].items():
        w[GJ[gi]] = w.get(GJ[gi], 0.0) + x
    tot = sum(w.values())
    if tot <= 0:
        PW.append(widen_by('pelvis', p))
        continue
    acc = Vector()
    for j, x in w.items():
        acc += widen_by(j, p, VBOOT[v.index]) * (x / tot)
    PW.append(acc)


# ------------------------------------------------------------------ 4b. cloth the weights hang on a limb
def joint_of(f, c):
    j = FJ[f.index]
    # the trousers' front and seat that the weights leave on the hips down the thighs: on the thigh they wrap
    if j == 'pelvis' and c.z > -0.12:
        for s in 'RL':
            d, t = seg_dist(c, MJ[f'thigh{s}'], MJ[f'shin{s}'])
            if d < 0.11 and c.y < MJ[f'thigh{s}'].y - 0.08:
                return f'thigh{s}'
    # the cloak's hem and skirts below the belt that hang clear of the legs: on the pelvis (a leg would fling them)
    if j.startswith(('thigh', 'shin')):
        s = j[-1]
        d, _ = seg_dist(c, MJ[f'thigh{s}'], MJ[f'foot{s}'])
        if d > 0.12 or c.z < -0.12:
            return 'pelvis'
    # the cloak beside the hands that the weights hang on them: the body (a fist would swing it round with the sword)
    # (an open hand, NO_SWORD: its fingers reach past 0.1 m; measured from the hand's lines, the root to the middle
    # finger's tip and to the thumb's, instead, so no finger is taken for cloak)
    if NO_SWORD and j in ('sword', 'handL'):
        sd = 'Right' if j == 'sword' else 'Left'
        tip = lambda k: BH.get(f'{sd}Hand{k}4', BH[f'{sd}Hand{k}3'])
        if min(seg_dist(c, BH[f'{sd}Hand'], tip(k))[0] for k in ('Middle', 'Thumb')) > 0.06:
            return 'chest' if c.y > BH['Spine1'].y else 'pelvis'
    elif j == 'sword' and (c - GRIP).length > 0.1 or j == 'handL' and (c - HAND_L).length > 0.1:
        return 'chest' if c.y > BH['Spine1'].y else 'pelvis'
    # the cloak beside the arms (its back, the drape past the elbows): the chest above the belt, the pelvis below
    if j.startswith(('upper', 'fore')):
        s = j[-1]
        d, _ = seg_dist(c, MJ[f'upper{s}'], MEND[f'fore{s}'])
        if d > 0.1 or c.z < -0.1:
            return 'chest' if c.y > BH['Spine1'].y else 'pelvis'
    return j


BELT_Y = None  # (set below: the belt's height, from the model)


def mat_of(f, c, j):
    r, g, b, _ = COL[f.index]
    lum = 0.3 * r + 0.59 * g + 0.11 * b
    if j in ('chest', 'spine') and b > r * 1.25 and b > 0.3:
        return 'gem'  # the crystal on the chest
    if j in ('sword', 'handL'):
        return 'metal'  # the gauntleted hands, whole (their darker plates fall under the cloth's brightness)
    if lum > 0.34:
        # the gauntlets, the hands, the boots; the belt round the waist (the cloth is a dark grey, below ~0.34)
        if j.startswith(('fore', 'hand', 'foot')) or j == 'sword' or (j.startswith('shin') and c.y < 0.45):
            return 'metal'
        if j in ('pelvis', 'spine') and abs(c.y - BELT_Y) < 0.06 and c.z > -0.15:
            return 'belt'
    if j.startswith(('thigh', 'shin', 'foot')):
        return 'pants'
    return 'cloth'


# the belt: the bright band round the waist, between the hips and the first spine bone
_bel = [sum((P[v.index] for v in f.verts), Vector()).y / 3 for f in bm.faces if FJ[f.index] in ('pelvis', 'spine') and f.index not in SWORD
        and 0.3 * COL[f.index][0] + 0.59 * COL[f.index][1] + 0.11 * COL[f.index][2] > 0.4]
BELT_Y = float(np.median(_bel)) if _bel else BH['Spine'].y
print(f'belt at {BELT_Y:.3f} m')
# ------------------------------------------------------------------ 4c. the skirts, and pieces that overlap at a bend
# The cloak below the hips was one rigid board on the pelvis: a leg swung out from under it (the black holes between the
# legs in a cut) and in the roll it stuck out behind him. Below the hip line it is three panels, each on a joint of its
# own at the hip that the animator turns with the thighs (model.js `follows`, `legs`): the front's halves with their
# thigh, the back with both. A rigid cut also opens at every bend (the knee, the elbow, the hip): the skin the model was
# made with stretches there. So a face whose weights share it with the next bone of the limb is drawn on both, the copy
# a hair inside (INSET) so at rest the piece it belongs to covers it, and in a bend it fills the gap.
INSET = 0.006
HIP_Y = (MJ['thighR'].y + MJ['thighL'].y) / 2
SKIRT_Y = HIP_Y - 0.04  # where the skirts part from the rigid hips
SIDE_Z = (MJ['thighR'].z + MJ['thighL'].z) / 2  # the side seam: the front panels before it, the back panel behind
BAND = 0.03  # the faces this near a panel's edge are on both sides of it (the copy inside)
# each panel's hinge, on the rig at rest (the torso is drawn where the model has it: model and rig share these axes)
PIV = {'skirtR': J['thighR'].copy(), 'skirtL': J['thighL'].copy(),
       'skirtB': Vector((0.0, J['thighR'].y, (J['thighR'].z + J['thighL'].z) / 2))}
# (j -> k): a face on j whose weights give k at least COPY_W is also drawn on k (inside)
COPY_W = 0.25
COPY_TO = {}
for s in 'RL':
    for a_, b_ in ((f'thigh{s}', f'shin{s}'), (f'shin{s}', f'foot{s}'), (f'upper{s}', f'fore{s}'),
                   (f'fore{s}', 'sword' if s == 'R' else 'handL')):
        COPY_TO.setdefault(a_, []).append(b_)
        COPY_TO.setdefault(b_, []).append(a_)
    COPY_TO.setdefault(f'thigh{s}', []).append('pelvis')  # the trousers' top stays at the hip as the leg lifts
    COPY_TO.setdefault(f'upper{s}', []).append('chest')  # the sleeve's top stays at the shoulder as the arm lifts


def skirt_of(c):
    if c.z < SIDE_Z:
        return 'skirtB'
    return 'skirtR' if c.x < 0 else 'skirtL'


groups = {}
# inset: False for the face itself, else the kind of copy (drawn a hair inside): 1 a limb's bend, 2 the hold at the hip /
# shoulder (the trousers' top on the pelvis, the sleeve's top on the chest), 3 the skirts' seams and hip line
put = lambda j, m, f, inset: groups.setdefault((j, m), []).append((f, inset))
n_copy = n_skirt = 0
for f in bm.faces:
    if f.index in SWORD:
        continue
    c = sum((P[v.index] for v in f.verts), Vector()) / 3
    j = joint_of(f, c)
    m = mat_of(f, c, j)
    if not RAW and j == 'pelvis' and m == 'cloth' and c.y < SKIRT_Y + BAND:
        if c.y < SKIRT_Y:
            k = skirt_of(c)
            put(k, m, f, False)
            n_skirt += 1
            if c.y > SKIRT_Y - BAND:
                put('pelvis', m, f, 3)  # (the hip line: the rigid hips hold a copy above the hinge)
        else:
            put('pelvis', m, f, False)
            k = skirt_of(c)
            put(k, m, f, 3)
        # the panels' own edges: the side seam and the front's middle
        k = skirt_of(c)
        if abs(c.z - SIDE_Z) < BAND:
            other = 'skirtB' if k != 'skirtB' else ('skirtR' if c.x < 0 else 'skirtL')
            put(other, m, f, 3)
        if k != 'skirtB' and abs(c.x) < BAND:
            put('skirtL' if k == 'skirtR' else 'skirtR', m, f, 3)
        continue
    put(j, m, f, False)
    for k in (() if RAW else COPY_TO.get(j, ())):
        if FW[f.index].get(k, 0.0) >= COPY_W:
            put(k, mat_of(f, c, k), f, 2 if k in ('pelvis', 'chest') else 1)
            n_copy += 1
print(f'sword: {len(SWORD)} faces cut; skirts: {n_skirt} faces below {SKIRT_Y:.3f} m; {n_copy} faces copied across a bend')


# ------------------------------------------------------------------ 5. into each joint's rest space
def bone_map(j):
    """(model origin, 3x3 matrix) taking a model point near bone j into the rig joint j's rest space."""
    if j == 'handL':
        return bone_map('foreL')  # the free hand: in the forearm's space (gear/tripo.js moves it to the wrist)
    if j == 'sword':
        return GRIP, GRIP_M
    if j in PIV:
        return PIV[j], Matrix.Identity(3)  # a skirt panel: on its hinge (gear/tripo.js hangs the hinge on the pelvis)
    if j in ('head', 'chest', 'spine', 'pelvis', 'body'):
        # the torso and the head stay where the model has them (scaled to his height they sit on the rig's own; its
        # chest bone is far higher than the rig's: mapped bone to bone, the hood floated off the shoulders)
        return J[j], Matrix.Identity(3)
    if j.startswith('foot'):
        return MJ[j], Matrix.Identity(3)  # the boot stays flat: the model's ankle onto the rig's
    a, b = MJ[j], MEND[j]
    A, B = J[j], END[j]
    R = (b - a).normalized().rotation_difference((B - A).normalized()).to_matrix()
    k = max(0.85, min(1.2, (B - A).length / (b - a).length))  # stretch along the bone (within reason)
    u = (b - a).normalized()
    Sm = Matrix.Identity(3) + (k - 1) * Matrix((u * u.x, u * u.y, u * u.z))
    return a, R @ Sm


MAPS = {}


def local(j, p):
    if j not in MAPS:
        MAPS[j] = bone_map(j)
    o_, M_ = MAPS[j]
    return M_ @ (p - o_)


def local_n(j, n):
    if j not in MAPS:
        MAPS[j] = bone_map(j)
    o_, M_ = MAPS[j]
    return (M_.inverted().transposed() @ n).normalized()


def q16(vals):
    return struct.pack(f'<{len(vals)}h', *(max(-32767, min(32767, round(x * 8192))) for x in vals))


b64 = lambda b: base64.b64encode(b).decode('ascii')
PARTS = {}
lum_all = {}
for (j, mat), faces in groups.items():
    for f, _ in faces:
        r, g, b, _ = COL[f.index]
        lum_all.setdefault(mat, []).append(0.3 * r + 0.59 * g + 0.11 * b)
med = {m: float(np.median(v)) for m, v in lum_all.items()}
spread = {m: max(0.02, float(np.percentile(v, 80) - np.percentile(v, 20))) for m, v in lum_all.items()}
NRM = lambda n: Vector((n.x, n.z, -n.y))  # Blender -> game axes (normals: no scale, no offset)

for (j, mat), faces in sorted(groups.items()):
    vid = {}
    Pp, N, UV, Kk, I = [], [], [], [], []
    axis = MJ.get('foreL' if j == 'handL' else j, BH['Hips'] if j in ('pelvis', 'spine', 'chest') or j in PIV else BH['Neck'] if j == 'head' else GRIP)
    for f, inset in faces:
        r, g, b, _ = COL[f.index]
        lum = 0.3 * r + 0.59 * g + 0.11 * b
        # the texture's tone as the ink-line field: the pass draws a crease along its 0.5 contour (the straps, the
        # seams, the torn edges the texture paints)
        kf = max(0.0, min(0.9, 0.45 + 0.45 * (lum - med[mat]) / spread[mat]))
        for v in f.verts:
            key = (v.index, round(kf, 1), bool(inset))
            if key not in vid:
                vid[key] = len(Pp) // 3
                pw = PW[v.index]
                if inset:
                    pw = pw - NRM(MW.to_3x3() @ v.normal).normalized() * INSET
                p = local(j, pw)
                n = local_n(j, (NRM(MW.to_3x3() @ v.normal) * 0.6 + NRM(MW.to_3x3() @ f.normal) * 0.4).normalized())
                Pp += [p.x, p.y, p.z]
                N += [n.x, n.y, n.z]
                w = P[v.index] - axis  # aGUV: roughly metric, x round the joint's axis, y up the body
                UV += [math.atan2(w.x, w.z) * 0.14, P[v.index].y]
                Kk.append(kf)
            I.append(vid[key])
    n = len(Pp) // 3
    if n > 65535:
        raise SystemExit(f'{j}.{mat}: {n} vertices, over Uint16')
    PARTS[f'{j}.{mat}'] = {
        'n': n,
        'p': b64(q16(Pp)),
        'nrm': b64(struct.pack(f'<{len(N)}b', *(max(-127, min(127, round(x * 127))) for x in N))),
        'uv': b64(q16(UV)),
        'k': b64(struct.pack(f'<{n}B', *(max(0, min(200, round(x * 200))) for x in Kk))),
        'i': b64(struct.pack(f'<{len(I)}H', *I)),
        'tris': len(I) // 3,
    }
    # (which triangles are copies, drawn a hair inside (4c), and of which kind: two bits each, in order (0 the face
    # itself, 1 a limb's bend, 2 the hold at the hip / shoulder, 3 the skirts' seams); gear/tripo.js `?tripoClean`)
    cb = bytearray((len(faces) + 3) // 4)
    for t_, (_f, inset_) in enumerate(faces):
        if inset_:
            cb[t_ >> 2] |= int(inset_) << ((t_ & 3) * 2)
    if any(cb):
        PARTS[f'{j}.{mat}']['c'] = b64(bytes(cb))

# ------------------------------------------------------------------ 6. the model's own clips (walk, run) on the rig
# Each clip sampled frame by frame and turned onto the rig's joints (gear/tripo.js, anim.js `?tripoAnim=`): a part cut
# from bone b sits in its joint's rest space as M_j (p - a_j) (bone_map), so the joint that puts it where the posed model
# has it turns by rotD_b . M_j^-1 (the bone's turn from the bind pose, then back off the rig's rest), in the body's
# axes; each joint's local turn is that over its parent's. The sword joint (posed in body space) takes the right hand's.
# The hips' offset from the bind pose is the body's bob; the clip's speed is its root travel per cycle, or (in place)
# twice a foot's sweep under the hips per cycle.
CLIP_J = ['pelvis', 'spine', 'chest', 'head', 'upperR', 'foreR', 'upperL', 'foreL', 'thighR', 'shinR', 'footR',
          'thighL', 'shinL', 'footL', 'sword']
CLIP_BONE = {'pelvis': 'Hips', 'spine': 'Spine1', 'chest': 'Spine2', 'head': 'Head', 'upperR': 'RightArm',
             'foreR': 'RightForeArm', 'upperL': 'LeftArm', 'foreL': 'LeftForeArm', 'thighR': 'RightUpLeg',
             'shinR': 'RightLeg', 'footR': 'RightFoot', 'thighL': 'LeftUpLeg', 'shinL': 'LeftLeg', 'footL': 'LeftFoot',
             'sword': 'RightHand'}
CLIP_PARENT = {'spine': 'pelvis', 'chest': 'spine', 'head': 'chest', 'upperR': 'chest', 'foreR': 'upperR',
               'upperL': 'chest', 'foreL': 'upperL', 'thighR': 'pelvis', 'shinR': 'thighR', 'footR': 'shinR',
               'thighL': 'pelvis', 'shinL': 'thighL', 'footL': 'shinL'}
CAX = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))  # Blender -> game axes


def rig_off(j):
    """The 3x3 that turns the model's bind pose onto the rig's rest for joint j (bone_map's, without its stretch)."""
    if j == 'sword':
        return GRIP_M
    if j in ('pelvis', 'spine', 'chest', 'head') or j.startswith('foot'):
        return Matrix.Identity(3)
    a, b = MJ[j], MEND[j]
    A, B = J[j], END[j]
    return (b - a).normalized().rotation_difference((B - A).normalized()).to_matrix()


CLIPS = {}
A3 = AW.to_3x3().normalized()
pb_of = {pb.name.split(':')[-1]: pb for pb in arm.pose.bones}
ad = arm.animation_data
if ad:
    for t in ad.nla_tracks:
        t.mute = True
for act in list(bpy.data.actions):
    # (by its name alone, `walk` / `run` and Blender's `.001`: a model with Tripo's 19 presets also has `run_upstairs`)
    base = act.name.lower().split('|')[-1].split('.')[0]
    name = base if base in ('walk', 'run') else None
    if not name and not any(a.name.lower().split('|')[-1].split('.')[0] in ('walk', 'run') for a in bpy.data.actions):
        name = 'run' if act.name.lower().startswith('run') else 'walk' if act.name.lower().startswith('walk') else None
    if not name or not ad:
        continue
    ad.action = act
    try:
        if getattr(act, 'slots', None) and len(act.slots):
            ad.action_slot = act.slots[0]
    except Exception:
        pass
    f0, f1 = int(round(act.frame_range[0])), int(round(act.frame_range[1]))
    fps = bpy.context.scene.render.fps / bpy.context.scene.render.fps_base
    frames = list(range(f0, f1))  # (the last frame is the first again)
    Q, HIP, FOOT = [], [], []
    prev = {}
    for fr in frames:
        bpy.context.scene.frame_set(fr)
        Gs = {}
        for j in CLIP_J:
            pb = pb_of[CLIP_BONE[j]]
            D = (pb.matrix @ pb.bone.matrix_local.inverted()).to_3x3().normalized()
            Rg = CAX @ (A3 @ D @ A3.inverted()) @ CAX.transposed()
            Gs[j] = Rg @ rig_off(j).inverted()
        for j in CLIP_J:
            L = Gs[j] if j not in CLIP_PARENT else Gs[CLIP_PARENT[j]].inverted() @ Gs[j]
            q = L.to_quaternion()
            if j in prev and prev[j].dot(q) < 0:
                q.negate()
            prev[j] = q
            Q += [q.x, q.y, q.z, q.w]
        hp = pb_of['Hips']
        h = CAX @ ((AW @ hp.head) - (AW @ hp.bone.head_local)) * K
        HIP.append(h)
        fl = CAX @ ((AW @ pb_of['LeftFoot'].head) - (AW @ hp.head)) * K
        FOOT.append(fl.z)
    n = len(frames)
    dur = n / fps
    travel = HIP[-1].z - HIP[0].z if n > 1 else 0.0
    travel = travel * n / max(1, n - 1)
    if abs(travel) > 0.2:
        speed = abs(travel) / dur
        HIP = [h - Vector((0, 0, travel * i / n)) for i, h in enumerate(HIP)]
    else:
        speed = 2 * (max(FOOT) - min(FOOT)) / dur
    hz = sum(h.z for h in HIP) / n
    HIP = [Vector((h.x, h.y, h.z - hz)) for h in HIP]
    # (where the left foot is furthest ahead, as the game's gait phase: two gait cycles a clip, so 2u; tripoClip.js GAIT_C)
    gait_c = (2 * max(range(n), key=lambda i: FOOT[i]) / n) % 1.0
    CLIPS[name] = {'n': n, 'dur': dur, 'speed': speed, 'gaitC': gait_c, 'q': b64(struct.pack(f'<{len(Q)}h', *(max(-32767, min(32767, round(x * 32767))) for x in Q))),
                   'hip': b64(q16([c for h in HIP for c in h]))}
    print(f'clip {name} ({act.name}): gait {gait_c:.3f}, {n} frames, {dur:.2f} s, {speed:.2f} m/s ({"root travel" if abs(travel) > 0.2 else "in place"}), bob {min(h.y for h in HIP):+.3f}..{max(h.y for h in HIP):+.3f} m')

lines = [
    f'// GENERATED by scripts/blender/build-tripo-hero.mjs (scripts/blender/tripo_hero.py, {bpy.app.version_string}). Do not edit.',
    f"// The rigged Tripo AI model {os.path.basename(GLB)!r} cut into rigid parts on the hero's joints by its skin weights",
    "// (gear/tripo.js, `?heroLook=tripo`), keyed `<joint>.<material>`. heroParts.js's encoding: n vertices; base64",
    '// little-endian p = Int16 positions / 8192 m, nrm = Int8 normals / 127, uv = Int16 aGUV / 8192, k = Uint8 aPart / 200,',
    '// i = Uint16 triangle indices, c = two bits a triangle: 0 the face, else a copy (1 a bend, 2 the hip / shoulder hold, 3 a',
    '// skirt seam; gear/tripo.js `?tripoClean`).',
    '// Decoded by heroGeo.js partGeometry(key, TRIPO_PARTS).',
    'export const TRIPO_PARTS = {',
]
tv = tt = 0
for name in sorted(PARTS):
    Q = PARTS[name]
    tv += Q['n']
    tt += Q['tris']
    cc = f", c: '{Q['c']}'" if 'c' in Q else ''
    lines.append(f"  '{name}': {{ n: {Q['n']}, p: '{Q['p']}', nrm: '{Q['nrm']}', uv: '{Q['uv']}', k: '{Q['k']}', i: '{Q['i']}'{cc} }},")
lines.append('};')
lines.append("// the model's own clips on the rig (tripo_hero.py 6): per frame, each of TRIPO_CLIP_JOINTS' local turn (Int16 / 32767")
lines.append('// x, y, z, w; the sword joint in body space) and the hips\' offset (Int16 / 8192 m); `speed` m/s at which the feet keep')
lines.append(f"export const TRIPO_CLIP_JOINTS = {json.dumps(CLIP_J)};")
lines.append('export const TRIPO_CLIPS = {')
for nm_, C_ in sorted(CLIPS.items()):
    lines.append(f"  {nm_}: {{ n: {C_['n']}, dur: {C_['dur']:.4f}, speed: {C_['speed']:.4f}, gaitC: {C_['gaitC']:.3f}, q: '{C_['q']}', hip: '{C_['hip']}' }},")
lines.append('};')
lines.append("// the skirt panels' hinges, from the pelvis joint at rest (m): gear/tripo.js hangs a joint there for each")
piv = ', '.join(f"{k}: [{(v - J['pelvis']).x:.4f}, {(v - J['pelvis']).y:.4f}, {(v - J['pelvis']).z:.4f}]" for k, v in sorted(PIV.items()))
lines.append(f'export const TRIPO_PIVOTS = {{ {piv} }};')
# the sword hand (gear/tripo.js, ADR-tripo-model-fist): open when the model holds no sword (--no-sword), so the game
# closes it into a fist round the grip
lines.append("// the sword hand: open (the model holds no sword): the game draws a fist round the grip in its place")
lines.append(f'export const TRIPO_SWORD_HAND = {{ open: {"true" if NO_SWORD else "false"} }};')
with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
    fh.write('\n'.join(lines) + '\n')
print(f'TRIPO_PARTS: {len(PARTS)} parts, {tv} vertices, {tt} triangles -> {OUT}')
for name in sorted(PARTS):
    print(f'  {name}: {PARTS[name]["tris"]}')

# ------------------------------------------------------------------ --render: the cut, coloured by joint
if RENDER:
    import colorsys
    os.makedirs(RENDER, exist_ok=True)
    hues = ['head', 'chest', 'spine', 'pelvis', 'upperR', 'foreR', 'upperL', 'foreL', 'thighR', 'shinR', 'footR',
            'thighL', 'shinL', 'footL', 'sword', 'handL', 'skirtR', 'skirtL', 'skirtB']
    pal = {h: colorsys.hsv_to_rgb((i * 0.618) % 1, 0.75, 0.95) + (1,) for i, h in enumerate(hues)}

    def rest_of(j, p):
        if j == 'sword':
            return END['foreR'] + local(j, p)  # (in the grip's frame, unturned: a check of the fist's shape only)
        if j in PIV:
            return PIV[j] + local(j, p)
        return J['foreL' if j == 'handL' else j] + local(j, p)

    def make(name, at):
        me2 = bpy.data.meshes.new(name)
        bm2 = bmesh.new()
        cl = bm2.loops.layers.float_color.new('c')
        for (j, mat), faces in groups.items():
            for f, inset in faces:
                if inset:
                    continue
                vs = [bm2.verts.new(at(j, PW[v.index])) for v in f.verts]
                nf = bm2.faces.new(vs)
                c = (1, 1, 1, 1) if mat in ('gem', 'metal', 'belt') else pal[j]
                for lp in nf.loops:
                    lp[cl] = c
        bm2.to_mesh(me2)
        me2.color_attributes.active_color = me2.color_attributes['c']
        me2.color_attributes.render_color_index = me2.color_attributes.active_color_index
        ob = bpy.data.objects.new(name, me2)
        bpy.context.scene.collection.objects.link(ob)
        return ob

    obs = {'cut': make('cut', lambda j, p: p), 'rest': make('rest', rest_of)}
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
    # (the parts are built in game axes; Blender's camera looks down its -Z)
    for which, ob in obs.items():
        for other in obs.values():
            other.hide_render = other is not ob
        for name, loc, rot in (('front', (0, 0.9, 4), (0, 0, 0)), ('side', (4, 0.9, 0), (0, math.pi / 2, 0)), ('back', (0, 0.9, -4), (0, math.pi, 0))):
            co.location = loc
            co.rotation_euler = rot
            sc.render.filepath = os.path.join(RENDER, f'{which}-{name}.png')
            bpy.ops.render.render(write_still=True)
