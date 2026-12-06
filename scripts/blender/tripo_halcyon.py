# Run by scripts/blender/build-tripo-halcyon.mjs inside a headless Blender:
#   blender --background --factory-startup --python tripo_halcyon.py -- <dims.json> <model.glb> <out tripoParts.js>
#           [--render DIR] [--clips-from <another model.glb>]
#
# Halcyon from a rigged Tripo AI model (`?halModel=tripo`, src/entities/enemies/halcyon/tripo.js; ADR-hal-tripo). The
# model (docs/art/tripo/halycyon.glb, not committed: a navy suit edged in gold, a gold belt, a gold mantle and a cape to the
# ankles, blond hair, bare hands; one textured mesh of ~10.9 k triangles in ~1,850 loose pieces, skinned to a Mixamo
# skeleton, 1 m tall, facing glTF +Z) is drawn as ONE SKINNED BODY, not cut into rigid pieces: the hero's Tripo cut
# (tripo_hero.py) showed that a skinned mesh cut by joint opens at every bend, its loose pieces parting wherever two joints
# swing apart. The game's glyph shaders do not skin, so tripo.js blends each vertex on the CPU between up to four of the
# rig's joints, by the model's own skin weights:
#   1. the mesh at its bind pose, its base-colour texture sampled per face (the material, and the ink-line field);
#   2. scaled to 1.8 m into GAME coordinates (x = his LEFT, y = up, z = the way he faces), centred on its hips;
#   3. each Mixamo bone's weight given to a joint of the rig (Hips -> pelvis, Spine2 -> chest, ...); the hands' to the
#      forearms (the hands themselves are cut: the game draws his own bare fist and free hand, as the anchor's);
#   4. the CAPE found (the autorig hung it on the arms: a cut it would fly with every punch): a gold vertex far from the
#      bones its weights name is cape (`cape` 0..1, blended), and tripo.js hangs it on his own cape's spring joints;
#   5. each joint's map from the model's bind pose onto the rig's rest (a limb turned from the model's bone onto the
#      rig's and stretched along it within reason; the torso and the head where the model has them): a vertex is drawn
#      at sum_k w_k * joint_k * map_k(p), so at rest every piece meets its neighbours exactly as the model has it;
#   6. the model's own clips (walk, run) turned onto the rig's joints (tripo_hero.py's section 6), for tripoClip.js;
#      with `--clips-from <glb>`, another Tripo model's boxing and kicks (box_*, front_kick_*: Tian Lei's), turned onto
#      the rig from that model's own bind pose (`?halClips=a`); `--eff <file>` writes their hands' and feet's paths.
# --render DIR writes the classes (front, side, back).
import base64
import colorsys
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

HEIGHT = 1.8  # the crown of his hair, m (the rig's crown 1.775 under the hair)
# where the model's eyes are (Blender coordinates of the GLB, metres; measured from a front and a side render of the face:
# the pupils' centres, 2026-12-05): x from the hips' centre line, the front of the eyeball, height
EYE_MODEL = (0.0145, -0.079, 0.944)

# ------------------------------------------------------------------ 1. the mesh at its bind pose, its colours
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
o = next(x for x in bpy.data.objects if x.type == 'MESH' and x.vertex_groups)  # (not the stray icosphere)
names = [g.name.split(':')[-1] for g in o.vertex_groups]
MW = o.matrix_world.copy()
bm = bmesh.new()
bm.from_mesh(o.data)  # the raw mesh: its bind pose
dl = bm.verts.layers.deform.verify()
uvl = bm.loops.layers.uv.active
bmesh.ops.triangulate(bm, faces=bm.faces[:])
bm.faces.ensure_lookup_table()
bm.verts.ensure_lookup_table()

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

# ------------------------------------------------------------------ 2. game coordinates
W = [MW @ v.co for v in bm.verts]
zmin = min(w.z for w in W)
zmax = max(w.z for w in W)
K = HEIGHT / (zmax - zmin)
bone = {b.name.split(':')[-1]: b for b in arm.data.bones}
AW = arm.matrix_world
hip0 = AW @ bone['Hips'].head_local
G = lambda co: Vector(((co.x - hip0.x) * K, (co.z - zmin) * K, -(co.y - hip0.y) * K))
P = [G(w) for w in W]
BH = {n: G(AW @ b.head_local) for n, b in bone.items()}
BT = {n: G(AW @ b.tail_local) for n, b in bone.items()}
print(f'scale {K:.3f}, centred on the hips ({hip0.x:+.3f}, {hip0.y:+.3f})')

# ------------------------------------------------------------------ the rig at rest (heroDims.js), as buildHero builds it
add = lambda a, b: Vector(a) + Vector(b)
body = Vector((0, DIM['pivot'], 0))
pelvis = add(body, DIM['pelvis'])
spine = add(pelvis, DIM['spine'])
chest = add(spine, DIM['chest'])
head = add(chest, DIM['neck'])
J = {'pelvis': pelvis, 'spine': spine, 'chest': chest, 'head': head}
END = {}
WRIST = DIM['foreArm'] - 0.03  # the wrist down the forearm (model.js arms.L.wrist): the model's wrist lands here
for s, sx in (('R', -1), ('L', 1)):
    sh = DIM['shoulder']
    J[f'upper{s}'] = chest + Vector((sx * sh[0], sh[1], sh[2]))
    J[f'fore{s}'] = J[f'upper{s}'] + Vector((0, -DIM['upperArm'], 0))
    END[f'upper{s}'] = J[f'fore{s}']
    END[f'fore{s}'] = J[f'fore{s}'] + Vector((0, -WRIST, 0))
    hp = DIM['hip']
    J[f'thigh{s}'] = pelvis + Vector((sx * hp[0], hp[1], hp[2]))
    J[f'shin{s}'] = J[f'thigh{s}'] + Vector((0, -DIM['thigh'], 0))
    J[f'foot{s}'] = J[f'shin{s}'] + Vector((0, -DIM['shin'], 0))
    END[f'thigh{s}'] = J[f'shin{s}']
    END[f'shin{s}'] = J[f'foot{s}']

# the joints a vertex may hang on (tripo.js resolves them on the rig, in this order)
JOINTS = ['pelvis', 'spine', 'chest', 'head', 'upperR', 'foreR', 'upperL', 'foreL', 'thighR', 'shinR', 'footR',
          'thighL', 'shinL', 'footL']
JI = {j: i for i, j in enumerate(JOINTS)}

# ------------------------------------------------------------------ 3. each bone's weight to a joint of the rig
SIDE = {'Right': 'R', 'Left': 'L'}


def joint_of_bone(n):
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
        if r in ('ForeArm',) or r.startswith('Hand'):
            return f'fore{s}'  # (the hand: cut below; its weight on the wrist goes to the forearm)
        if r == 'UpLeg':
            return f'thigh{s}'
        if r == 'Leg':
            return f'shin{s}'
        if r.startswith(('Foot', 'Toe')):
            return f'foot{s}'
    return 'pelvis'


GJ = [joint_of_bone(n) for n in names]
VJ = []  # each vertex's joint weights {joint: w}, summing to 1
HAND = []  # each vertex's share on a hand bone
for v in bm.verts:
    w, hw = {}, 0.0
    for gi, x in v[dl].items():
        w[GJ[gi]] = w.get(GJ[gi], 0.0) + x
        if 'Hand' in names[gi]:
            hw += x
    tot = sum(w.values()) or 1.0
    VJ.append({k: x / tot for k, x in w.items()} if w else {'pelvis': 1.0})
    HAND.append(hw / tot)


# ------------------------------------------------------------------ 4. the cape
# the classes by the texture's colour (navy suit, gold, skin and hair), then the cape: a gold vertex far from the bones
# its weights name (in units of each bone's own girth) is the cape's; the mantle over the shoulders, the belt and the gold
# edges on the suit lie on their bones
def girth(n):
    if 'Hand' in n:
        return 0.02
    if n.endswith('ForeArm'):
        return 0.025
    if n.endswith('Arm'):
        return 0.03
    if n.endswith('UpLeg'):
        return 0.045
    if n.endswith('Leg'):
        return 0.035
    if 'Foot' in n or 'Toe' in n:
        return 0.03
    if n.startswith('Head') or n == 'Neck':
        return 0.06
    if 'Shoulder' in n:
        return 0.05
    return 0.08


def seg_d(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / max(1e-9, ab.length_squared)))
    return (p - (a + ab * t)).length


smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(max(0.0, min(1.0, (x - a) / (b - a))))
VD = []  # how far each vertex is from its bones, in their girths (the model's metres)
for v in bm.verts:
    p = MW @ v.co
    d = tot = 0.0
    for gi, x in v[dl].items():
        n = names[gi]
        d += x * seg_d(p, AW @ bone[n].head_local, AW @ bone[n].tail_local) / girth(n)
        tot += x
    VD.append(d / tot if tot else 0.0)


def hsv(f):
    r, g, b, _ = COL[f.index]
    return colorsys.rgb_to_hsv(r, g, b)


def dom(vj):
    return max(vj, key=vj.get)


LEGS = ('thigh', 'shin', 'foot')
CAPE_D = (1.5, 2.6)  # the cape's share rises over these girths
CAPE_LEG = (2.3, 3.3)  # (farther from a leg: the gold edges on the boots and the knees lie a girth and a half out)
CAPE = []
for v in bm.verts:
    j = dom(VJ[v.index])
    CAPE.append(0.0 if j == 'head' else smooth(*(CAPE_LEG if j.startswith(LEGS) else CAPE_D), VD[v.index]))
# (a cape vertex only if its faces are gold: a navy or skin piece never is)
gold_v = [False] * len(bm.verts)
FCLS = {}
for f in bm.faces:
    h, s_, v_ = hsv(f)
    if v_ < 0.3:
        k = 'navy'
    elif s_ > 0.4 and 0.06 < h < 0.17:
        k = 'gold'
    elif h < 0.08 or h > 0.9:
        k = 'skin'
    else:
        k = 'navy'  # (the few greens and greys: shading on the suit)
    FCLS[f.index] = k
    if k == 'gold':
        for v in f.verts:
            gold_v[v.index] = True
for i in range(len(CAPE)):
    if not gold_v[i]:
        CAPE[i] = 0.0
# the share smoothed over the surface (the gold vertices within CAPE_BLUR of each, the model's metres, twice): where the
# cape's edge lies over the arm, neighbours weighted to different bones jumped from 0 to 1 across one edge, and a punch
# pulled a thread of triangles between the arm and the flying sheet. (By distance, not by edges: the model's vertices
# are split along its texture's seams.)
from mathutils import kdtree
CAPE_BLUR = 0.035
GV = [v for v in bm.verts if gold_v[v.index]]
kd = kdtree.KDTree(len(GV))
for v in GV:
    kd.insert(MW @ v.co, v.index)
kd.balance()
for _ in range(2):
    nxt = CAPE[:]
    for v in GV:
        near = kd.find_range(MW @ v.co, CAPE_BLUR)
        if near:
            nxt[v.index] = sum(CAPE[i] for _, i, _ in near) / len(near)
    CAPE = nxt

KNEE_Y = (BH['RightLeg'].y + BH['LeftLeg'].y) / 2
CHIN_Y = 0.8975 * K  # (the chin's height: the face render)


def mat_of(f, c):
    k = FCLS[f.index]
    vj = {}
    for v in f.verts:
        for j, x in VJ[v.index].items():
            vj[j] = vj.get(j, 0.0) + x
    j = dom(vj)
    cape = sum(CAPE[v.index] for v in f.verts) / 3
    if k == 'gold':
        if cape > 0.5:
            return 'cape'
        if j == 'head' and c.y > CHIN_Y:
            return 'hair'
        return 'gold'
    if k == 'skin' and j == 'head':
        return 'skin'
    if j.startswith(('shin', 'foot')) and c.y < KNEE_Y - 0.08:
        return 'boot'
    return 'suit'


# ------------------------------------------------------------------ 5. each joint's map: model bind pose -> rig rest
MJ, MEND = {}, {}
for s, side in (('R', 'Right'), ('L', 'Left')):
    MJ[f'upper{s}'] = BH[f'{side}Arm']
    MJ[f'fore{s}'] = BH[f'{side}ForeArm']
    MJ[f'thigh{s}'] = BH[f'{side}UpLeg']
    MJ[f'shin{s}'] = BH[f'{side}Leg']
    MJ[f'foot{s}'] = BH[f'{side}Foot']
    MEND[f'upper{s}'] = MJ[f'fore{s}']
    MEND[f'fore{s}'] = BH[f'{side}Hand']
    MEND[f'thigh{s}'] = MJ[f'shin{s}']
    MEND[f'shin{s}'] = MJ[f'foot{s}']


def bone_map(j):
    """(3x3 M, origin a, joint rest J) with local = M (p - a): a model point near bone j in the rig joint j's rest space."""
    if j in ('pelvis', 'spine', 'chest', 'head'):
        return Matrix.Identity(3), J[j]  # the torso and the head where the model has them
    if j.startswith('foot'):
        return Matrix.Identity(3), MJ[j]  # the boot stays flat: the model's ankle onto the rig's
    a, b = MJ[j], MEND[j]
    A, B = J[j], END[j]
    R = (b - a).normalized().rotation_difference((B - A).normalized()).to_matrix()
    k = max(0.85, min(1.2, (B - A).length / (b - a).length))  # stretch along the bone (within reason)
    u = (b - a).normalized()
    Sm = Matrix.Identity(3) + (k - 1) * Matrix((u * u.x, u * u.y, u * u.z))
    return R @ Sm, a


MAPS = {j: bone_map(j) for j in JOINTS}
for j in JOINTS:
    if j.startswith(('upper', 'fore', 'thigh', 'shin')):
        a, b = MJ[j], MEND[j]
        print(f'  {j}: model {(b - a).length:.3f} m -> rig {(END[j] - J[j]).length:.3f} m')

# ------------------------------------------------------------------ the faces kept, by material
NRM = lambda n: Vector((n.x, n.z, -n.y))  # Blender -> game axes (normals)
MATS = ['suit', 'boot', 'gold', 'cape', 'skin', 'hair']
groups = {m: [] for m in MATS}
cut = 0
for f in bm.faces:
    # the hands: cut (the game draws his own: tripo.js); a face is cut when its corners hang mostly on a hand
    if sum(HAND[v.index] for v in f.verts) / 3 > 0.5:
        cut += 1
        continue
    c = sum((P[v.index] for v in f.verts), Vector()) / 3
    groups[mat_of(f, c)].append(f)
print(f'hands: {cut} faces cut; ' + ', '.join(f'{m} {len(g)}' for m, g in groups.items()))

# the texture's tone as the ink-line field (tripo_hero.py: the pass draws a crease along its 0.5 contour)
lum_all = {}
for m, faces in groups.items():
    for f in faces:
        r, g, b, _ = COL[f.index]
        lum_all.setdefault(m, []).append(0.3 * r + 0.59 * g + 0.11 * b)
med = {m: float(np.median(v)) for m, v in lum_all.items() if v}
spread = {m: max(0.02, float(np.percentile(v, 80) - np.percentile(v, 20))) for m, v in lum_all.items() if v}


def q16(vals):
    return struct.pack(f'<{len(vals)}h', *(max(-32767, min(32767, round(x * 8192))) for x in vals))


b64 = lambda b: base64.b64encode(b).decode('ascii')
# the skinned vertices, once each (the parts below draw them, split where two faces' ink fields differ)
U_OF = {}  # bmesh vertex index -> its index in the skin
UP, UJ, UW, UC = [], [], [], []


def skin_index(v):
    i = U_OF.get(v.index)
    if i is None:
        i = U_OF[v.index] = len(UP) // 3
        p = P[v.index]
        UP.extend((p.x, p.y, p.z))
        ws = sorted(VJ[v.index].items(), key=lambda t: -t[1])[:4]
        tw = sum(x for _, x in ws) or 1.0
        q = [round(ws[k][1] / tw * 255) if k < len(ws) else 0 for k in range(4)]
        q[0] += 255 - sum(q)
        UJ.extend(JI[ws[k][0]] if k < len(ws) else 0 for k in range(4))
        UW.extend(q)
        UC.append(CAPE[v.index])
    return i


PARTS = {}
for m in MATS:
    faces = groups[m]
    if not faces:
        continue
    vid = {}
    SRC, N, Kk, I = [], [], [], []
    for f in faces:
        r, g, b, _ = COL[f.index]
        lum = 0.3 * r + 0.59 * g + 0.11 * b
        kf = max(0.0, min(0.9, 0.45 + 0.45 * (lum - med[m]) / spread[m]))
        for v in f.verts:
            key = (v.index, round(kf, 1))
            if key not in vid:
                vid[key] = len(SRC)
                SRC.append(skin_index(v))
                n = (NRM(MW.to_3x3() @ v.normal) * 0.6 + NRM(MW.to_3x3() @ f.normal) * 0.4).normalized()
                N += [n.x, n.y, n.z]
                Kk.append(kf)
            I.append(vid[key])
    n = len(SRC)
    if n > 65535:
        raise SystemExit(f'{m}: {n} vertices, over Uint16')
    PARTS[m] = {
        'n': n,
        'src': b64(struct.pack(f'<{n}H', *SRC)),
        'nrm': b64(struct.pack(f'<{len(N)}b', *(max(-127, min(127, round(x * 127))) for x in N))),
        'k': b64(struct.pack(f'<{n}B', *(max(0, min(200, round(x * 200))) for x in Kk))),
        'i': b64(struct.pack(f'<{len(I)}H', *I)),
        'tris': len(I) // 3,
    }
NU = len(UP) // 3
if NU > 65535:
    raise SystemExit(f'{NU} skinned vertices, over Uint16')
SKIN = {
    'n': NU,
    'p': b64(q16(UP)),
    'j': b64(struct.pack(f'<{len(UJ)}B', *UJ)),
    'w': b64(struct.pack(f'<{len(UW)}B', *UW)),
    'c': b64(struct.pack(f'<{NU}B', *(max(0, min(255, round(x * 255))) for x in UC))),
}

# ------------------------------------------------------------------ 6. the model's own clips (walk, run) on the rig
# tripo_hero.py section 6: each clip sampled frame by frame and turned onto the rig's joints. A vertex hung on joint j
# sits in its rest space as M_j (p - a_j), so the joint that puts it where the posed model has it turns by
# rotD_b . M_j^-1 (the bone's turn from the bind pose, then back off the rig's rest), in the body's axes; each joint's
# local turn is that over its parent's. The hips' offset from the bind pose is the body's bob.
CLIP_J = ['pelvis', 'spine', 'chest', 'head', 'upperR', 'foreR', 'upperL', 'foreL', 'thighR', 'shinR', 'footR',
          'thighL', 'shinL', 'footL']
CLIP_BONE = {'pelvis': 'Hips', 'spine': 'Spine1', 'chest': 'Spine2', 'head': 'Head', 'upperR': 'RightArm',
             'foreR': 'RightForeArm', 'upperL': 'LeftArm', 'foreL': 'LeftForeArm', 'thighR': 'RightUpLeg',
             'shinR': 'RightLeg', 'footR': 'RightFoot', 'thighL': 'LeftUpLeg', 'shinL': 'LeftLeg', 'footL': 'LeftFoot'}
CLIP_PARENT = {'spine': 'pelvis', 'chest': 'spine', 'head': 'chest', 'upperR': 'chest', 'foreR': 'upperR',
               'upperL': 'chest', 'foreL': 'upperL', 'thighR': 'pelvis', 'shinR': 'thighR', 'footR': 'shinR',
               'thighL': 'pelvis', 'shinL': 'thighL', 'footL': 'shinL'}
CAX = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))  # Blender -> game axes


def bake_clips(arm, AW, K, MJ, MEND, pick, CLIPS):
    """Each action of `arm` that pick(name) names (-> (clip name, loop)) sampled onto the rig's joints into CLIPS."""
    A3 = AW.to_3x3().normalized()
    pb_of = {pb.name.split(':')[-1]: pb for pb in arm.pose.bones}

    def off(j):
        if j in ('pelvis', 'spine', 'chest', 'head') or j.startswith('foot'):
            return Matrix.Identity(3)
        return (MEND[j] - MJ[j]).normalized().rotation_difference((END[j] - J[j]).normalized()).to_matrix()

    ad = arm.animation_data
    if not ad:
        return
    for t in ad.nla_tracks:
        t.mute = True
    hips_rest = AW @ pb_of['Hips'].bone.head_local
    leg_k = (J['thighR'].y - J['footR'].y) / max(0.1, (MJ['thighR'].y - MJ['footR'].y))  # the hips' travel at the rig's legs
    fps = bpy.context.scene.render.fps / bpy.context.scene.render.fps_base
    for act in list(bpy.data.actions):
        got = pick(act.name.split('.')[0].lower())
        if not got:
            continue
        name, loop = got
        ad.action = act
        try:
            if getattr(act, 'slots', None) and len(act.slots):
                ad.action_slot = act.slots[0]
        except Exception:
            pass
        f0, f1 = int(round(act.frame_range[0])), int(round(act.frame_range[1]))
        frames = list(range(f0, f1)) if loop else list(range(f0, f1 + 1))  # (a loop's last frame is its first again)
        Q, HIP, FOOT, EFF = [], [], [], []
        prev = {}
        for fr in frames:
            bpy.context.scene.frame_set(fr)
            Gs = {}
            for j in CLIP_J:
                pb = pb_of[CLIP_BONE[j]]
                Dm = (pb.matrix @ pb.bone.matrix_local.inverted()).to_3x3().normalized()
                Rg = CAX @ (A3 @ Dm @ A3.inverted()) @ CAX.transposed()
                Gs[j] = Rg @ off(j).inverted()
            for j in CLIP_J:
                L = Gs[j] if j not in CLIP_PARENT else Gs[CLIP_PARENT[j]].inverted() @ Gs[j]
                q = L.to_quaternion()
                if j in prev and prev[j].dot(q) < 0:
                    q.negate()
                prev[j] = q
                Q += [q.x, q.y, q.z, q.w]
            hp = pb_of['Hips']
            h = CAX @ ((AW @ hp.head) - hips_rest) * K
            if not loop:
                h = h * leg_k
            HIP.append(h)
            fl = CAX @ ((AW @ pb_of['LeftFoot'].head) - (AW @ hp.head)) * K
            FOOT.append(fl.z)
            EFF.append({e: tuple(round(c, 2) for c in (CAX @ ((AW @ pb_of[e].head) - (AW @ hp.head)) * K))
                        for e in ('RightHand', 'LeftHand', 'RightFoot', 'LeftFoot')})
        n = len(frames)
        if loop:
            dur = n / fps
            travel = (HIP[-1].z - HIP[0].z) * n / max(1, n - 1) if n > 1 else 0.0
            if abs(travel) > 0.2:
                speed = abs(travel) / dur
                HIP = [h - Vector((0, 0, travel * i / n)) for i, h in enumerate(HIP)]
            else:
                speed = 2 * (max(FOOT) - min(FOOT)) / dur
            hz = sum(h.z for h in HIP) / n
            HIP = [Vector((h.x, h.y, h.z - hz)) for h in HIP]
        else:
            dur, speed = (n - 1) / fps, 0.0  # (an attack keeps its travel: the step is drawn on the body)
        CLIPS[name] = {'n': n, 'dur': dur, 'speed': speed, 'loop': loop,
                       'q': b64(struct.pack(f'<{len(Q)}h', *(max(-32767, min(32767, round(x * 32767))) for x in Q))),
                       'hip': b64(q16([c for h in HIP for c in h]))}
        if not loop:
            CLIPS[name]['eff'] = EFF
        print(f'clip {name} ({act.name}): {n} frames, {dur:.2f} s, {speed:.2f} m/s, hips y {min(h.y for h in HIP):+.3f}..{max(h.y for h in HIP):+.3f} m')


CLIPS = {}
bake_clips(arm, AW, K, MJ, MEND,
           lambda nm: ('run', True) if nm.startswith('run') else ('walk', True) if nm.startswith('walk') else None, CLIPS)

# (`--clips-from <glb>`: another Tripo model's fighting clips, the boxing and the kicks (box_*, front_kick_*), turned onto
# the same rig's joints from THAT model's own bind pose, so they fit Halcyon's skin as his own walk does: `?halClips=a`)
CLIPS_FROM = opt('--clips-from')
if CLIPS_FROM:
    have = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=CLIPS_FROM)
    arm2 = next(x for x in bpy.data.objects if x.type == 'ARMATURE' and x not in have)
    o2 = next(x for x in bpy.data.objects if x not in have and x.type == 'MESH' and x.vertex_groups)
    z2 = [(o2.matrix_world @ v.co).z for v in o2.data.vertices]
    K2 = HEIGHT / (max(z2) - min(z2))
    AW2 = arm2.matrix_world
    bone2 = {bb.name.split(':')[-1]: bb for bb in arm2.data.bones}
    h2 = AW2 @ bone2['Hips'].head_local
    G2 = lambda co: Vector(((co.x - h2.x) * K2, (co.z - min(z2)) * K2, -(co.y - h2.y) * K2))
    BH2 = {nn: G2(AW2 @ bb.head_local) for nn, bb in bone2.items()}
    MJ2, MEND2 = {}, {}
    for s_, side in (('R', 'Right'), ('L', 'Left')):
        MJ2[f'upper{s_}'], MJ2[f'fore{s_}'] = BH2[f'{side}Arm'], BH2[f'{side}ForeArm']
        MJ2[f'thigh{s_}'], MJ2[f'shin{s_}'], MJ2[f'foot{s_}'] = BH2[f'{side}UpLeg'], BH2[f'{side}Leg'], BH2[f'{side}Foot']
        MEND2[f'upper{s_}'], MEND2[f'fore{s_}'] = MJ2[f'fore{s_}'], BH2[f'{side}Hand']
        MEND2[f'thigh{s_}'], MEND2[f'shin{s_}'] = MJ2[f'shin{s_}'], MJ2[f'foot{s_}']
    print(f'clips from {os.path.basename(CLIPS_FROM)}: scale {K2:.3f}')
    bake_clips(arm2, AW2, K2, MJ2, MEND2,
               lambda nm: (nm, False) if nm.startswith(('box_', 'front_kick_')) else None, CLIPS)
    EFF_OUT = opt('--eff')  # (`--eff <file>`: the hands' and feet's paths, for picking contact frames; not committed)
    if EFF_OUT:
        with open(EFF_OUT, 'w', encoding='utf-8', newline='\n') as fh:
            json.dump({k: v['eff'] for k, v in CLIPS.items() if 'eff' in v}, fh)
        print(f'contacts (hands and feet from the hips, per frame) -> {EFF_OUT}')

# ------------------------------------------------------------------ the module
EYE = G(Vector((hip0.x + EYE_MODEL[0], EYE_MODEL[1], EYE_MODEL[2])))
EYE_L = EYE - J['head']
lines = [
    f'// GENERATED by scripts/blender/build-tripo-halcyon.mjs (scripts/blender/tripo_halcyon.py, {bpy.app.version_string}). Do not edit.',
    f"// The rigged Tripo AI model {os.path.basename(GLB)!r} as Halcyon's skinned body (tripo.js, `?halModel=tripo`; ADR-hal-tripo),",
    '// one part per material over one skin. HAL_TRIPO_SKIN: n vertices; base64 little-endian p = Int16 positions / 8192 m (his',
    '// rest, root space), j = 4 Uint8 joints (HAL_TRIPO_JOINTS), w = 4 Uint8 weights / 255, c = Uint8 the cape share / 255.',
    '// HAL_TRIPO_PARTS: n vertices, src = Uint16 skin vertex, nrm = Int8 normals / 127, k = Uint8 aPart / 200, i = Uint16 triangles.',
    f'export const HAL_TRIPO_JOINTS = {json.dumps(JOINTS)};',
    "// each joint's map from the model's rest to its own space: local = M (p - a); M row-major 3x3, then a",
    'export const HAL_TRIPO_MAPS = {',
]
for j in JOINTS:
    M_, a_ = MAPS[j]
    vals = [M_[r][c] for r in range(3) for c in range(3)] + [a_.x, a_.y, a_.z]
    lines.append(f"  {j}: [{', '.join(f'{x:.5f}' for x in vals)}],")
lines.append('};')
lines.append(f"export const HAL_TRIPO_SKIN = {{ n: {SKIN['n']}, p: '{SKIN['p']}', j: '{SKIN['j']}', w: '{SKIN['w']}', c: '{SKIN['c']}' }};")
lines.append('export const HAL_TRIPO_PARTS = {')
tv, tt = NU, 0
for m in MATS:
    if m not in PARTS:
        continue
    Q_ = PARTS[m]
    tt += Q_['tris']
    lines.append(f"  {m}: {{ n: {Q_['n']}, src: '{Q_['src']}', nrm: '{Q_['nrm']}', k: '{Q_['k']}', i: '{Q_['i']}' }},")
lines.append('};')
lines.append("// the model's clips on the rig (6): per frame each of HAL_TRIPO_JOINTS' local turn (Int16 / 32767 x, y, z, w) and the")
lines.append("// hips' offset (Int16 / 8192 m); `speed` m/s at which the feet keep pace with the ground; `loop: false` an attack")
lines.append("// (another model's: --clips-from), its hips' travel kept")
lines.append('export const HAL_TRIPO_CLIPS = {')
for nm_, C_ in sorted(CLIPS.items()):
    lp = '' if C_['loop'] else ', loop: false'
    lines.append(f"  {nm_}: {{ n: {C_['n']}, dur: {C_['dur']:.4f}, speed: {C_['speed']:.4f}{lp}, q: '{C_['q']}', hip: '{C_['hip']}' }},")
lines.append('};')
lines.append("// his eyes (the model's pupils), in the head joint's space at rest, m: the beams start between them")
lines.append(f'export const HAL_TRIPO_EYES = {{ x: {abs(EYE_L.x):.4f}, y: {EYE_L.y:.4f}, z: {EYE_L.z:.4f} }};')
with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
    fh.write('\n'.join(lines) + '\n')
print(f'HAL_TRIPO_PARTS: {len(PARTS)} parts, {tv} vertices, {tt} triangles -> {OUT}')
print(f'eyes at ({EYE.x:+.3f}, {EYE.y:.3f}, {EYE.z:+.3f}) m: head space ({EYE_L.x:+.3f}, {EYE_L.y:.3f}, {EYE_L.z:+.3f})')

# ------------------------------------------------------------------ --render: the classes
if RENDER:
    os.makedirs(RENDER, exist_ok=True)
    pal = {'suit': (0.1, 0.15, 0.6, 1), 'boot': (0.3, 0.1, 0.6, 1), 'gold': (1, 0.8, 0.1, 1), 'cape': (0.9, 0.1, 0.1, 1),
           'skin': (1, 0.6, 0.5, 1), 'hair': (1, 1, 0.5, 1)}
    me2 = bpy.data.meshes.new('cls')
    bm2 = bmesh.new()
    cl = bm2.loops.layers.float_color.new('c')
    for m, faces in groups.items():
        for f in faces:
            vs = [bm2.verts.new(P[v.index]) for v in f.verts]
            try:
                nf = bm2.faces.new(vs)
            except ValueError:
                continue
            for lp in nf.loops:
                lp[cl] = pal[m]
    bm2.to_mesh(me2)
    me2.color_attributes.active_color = me2.color_attributes['c']
    me2.color_attributes.render_color_index = me2.color_attributes.active_color_index
    ob = bpy.data.objects.new('cls', me2)
    bpy.context.scene.collection.objects.link(ob)
    for x in bpy.data.objects:
        if x is not ob:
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
    for name, loc, rot in (('front', (0, 0.9, 4), (0, 0, 0)), ('side', (4, 0.9, 0), (0, math.pi / 2, 0)), ('back', (0, 0.9, -4), (0, math.pi, 0))):
        co.location = loc
        co.rotation_euler = rot
        sc.render.filepath = os.path.join(RENDER, f'cls-{name}.png')
        bpy.ops.render.render(write_still=True)
