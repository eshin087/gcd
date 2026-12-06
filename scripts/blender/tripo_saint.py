# Run by scripts/blender/build-tripo-saint.mjs inside a headless Blender:
#   blender --background --factory-startup --python tripo_saint.py -- <dims.json> <out tripoParts.js> <human.glb> <cyborg.glb>
#           [--render DIR]
#
# Anselm, the False Saint, on two rigged Tripo AI models (`?saintModel=tripo`, falseSaint/tripo.js; ADR-tripo-saint):
# the calm man (docs/art/tripo/False Saint.glb) and the machine under him (falsesaintcyborg.glb). Both are one textured
# mesh skinned to the same Mixamo-named skeleton, ~11 k triangles, 1 m tall, facing glTF +Z, with Tripo's own clips
# (walk, run, boxing, front kicks). The GLBs are not committed: only what this script bakes from them.
#
# The hero's Tripo pipeline (tripo_hero.py) cut its model into rigid pieces on the joints; every bend opened a seam. Here
# the whole mesh is SKINNED, on the CPU (the glyph shaders do not skin): each vertex keeps up to four of the rig's
# joints, taken from the model's own skin weights, and a bind map per joint takes the model's bind pose into that joint's
# rest space (falseSaint/tripo.js TripoBody bends it every frame). So:
#   1. the mesh at its bind pose, in GAME coordinates (x = his LEFT, y up, z the way he faces), scaled to the rig's 1.8 m;
#   2. each vertex's weights on the rig's 16 joints (Hips -> pelvis, Spine/Spine1 -> spine, Spine2 + clavicles -> chest,
#      Neck/Head -> head, Arm -> upper, ForeArm -> fore, Hand + fingers -> the right hand (the `sword` joint) / the left
#      wrist, UpLeg -> thigh, Leg -> shin, Foot/Toe -> foot);
#   3. each joint's bind map: the torso and the head where the model has them (its Spine2 sits far above the rig's
#      chest), each limb turned from the model's bone onto the rig's and stretched along it, the boots flat on the
#      ankle, the right hand in the sword joint's frame (fingers +Z, palm +X, thumb +Y: gear.js openHandR's), the left
#      on the wrist;
#   4. each triangle's material by its texture's colour and where it is; the texture's tone as the ink-line field;
#   5. a FIST for each hand (the fingers curled in Blender's pose and the mesh read back), as a morph of the hand's
#      vertices: the look's hand shapes (d.fsHandR / d.fsHandL) bend toward it;
#   6. every clip of the model turned onto the rig's joints, frame by frame (tripo_hero.py section 6's way): each
#      joint's local turn and the hips' offset.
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
OUT = argv[1]
GLBS = [a for a in argv[2:] if a.endswith('.glb')]
opt = lambda k, d=None: argv[argv.index(k) + 1] if k in argv else d
RENDER = opt('--render')
DIM = D['DIM']
HEIGHT = 1.8  # the rig's height (the hero's skeleton; the Saint's root scales it, TUNING.scale)

JOINTS = ['pelvis', 'spine', 'chest', 'head', 'upperR', 'foreR', 'handR', 'upperL', 'foreL', 'handL',
          'thighR', 'shinR', 'footR', 'thighL', 'shinL', 'footL']
JI = {j: i for i, j in enumerate(JOINTS)}
PARENT = {'spine': 'pelvis', 'chest': 'spine', 'head': 'chest', 'upperR': 'chest', 'foreR': 'upperR',
          'upperL': 'chest', 'foreL': 'upperL', 'handL': 'foreL', 'thighR': 'pelvis', 'shinR': 'thighR',
          'footR': 'shinR', 'thighL': 'pelvis', 'shinL': 'thighL', 'footL': 'shinL'}
# (handR is the sword joint, posed in the BODY's space; pelvis is the body's child)
CLIP_BONE = {'pelvis': 'Hips', 'spine': 'Spine1', 'chest': 'Spine2', 'head': 'Head', 'upperR': 'RightArm',
             'foreR': 'RightForeArm', 'handR': 'RightHand', 'upperL': 'LeftArm', 'foreL': 'LeftForeArm',
             'handL': 'LeftHand', 'thighR': 'RightUpLeg', 'shinR': 'RightLeg', 'footR': 'RightFoot',
             'thighL': 'LeftUpLeg', 'shinL': 'LeftLeg', 'footL': 'LeftFoot'}
CAX = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))  # Blender -> game axes (x, z, -y)

# ------------------------------------------------------------------ the rig at rest (heroDims.js REST)
body = Vector((0, DIM['pivot'] + 0.015, 0))
pelvis = body + Vector(DIM['pelvis'])
spine = pelvis + Vector(DIM['spine'])
chest = spine + Vector(DIM['chest'])
head = chest + Vector(DIM['neck'])
J = {'pelvis': pelvis, 'spine': spine, 'chest': chest, 'head': head}
END = {}
for s, sx in (('R', -1), ('L', 1)):
    sh = DIM['shoulder']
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
    for side, s in (('Right', 'R'), ('Left', 'L')):
        if not n.startswith(side):
            continue
        r = n[len(side):]
        if r == 'Arm':
            return f'upper{s}'
        if r == 'ForeArm':
            return f'fore{s}'
        if r.startswith('Hand'):
            return f'hand{s}'
        if r == 'UpLeg':
            return f'thigh{s}'
        if r == 'Leg':
            return f'shin{s}'
        if r.startswith(('Foot', 'Toe')):
            return f'foot{s}'
    return 'pelvis'


def q16(vals, k=8192):
    return struct.pack(f'<{len(vals)}h', *(max(-32767, min(32767, round(x * k))) for x in vals))


b64 = lambda b: base64.b64encode(b).decode('ascii')
lum_of = lambda c: 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]


def bake(glb, kind):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb)
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    o = next(x for x in bpy.data.objects if x.type == 'MESH' and x.vertex_groups)
    me = o.data
    names = [g.name for g in o.vertex_groups]
    MW = o.matrix_world.copy()
    ad = arm.animation_data
    acts = list(bpy.data.actions)
    if ad:
        for t in ad.nla_tracks:
            t.mute = True
        ad.action = None
    arm.data.pose_position = 'REST'
    bm = bmesh.new()
    bm.from_mesh(me)
    dl = bm.verts.layers.deform.verify()
    uvl = bm.loops.layers.uv.active
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.faces.ensure_lookup_table()
    bm.verts.ensure_lookup_table()
    bm.verts.index_update()
    nv = len(bm.verts)

    # ---- 1. the texture's colour per face (seven samples across each)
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
    # each vertex's texture point (the import keeps the glTF's split vertices: one per vertex) and the texture itself,
    # beside the GLB (not committed, as the GLBs): the lighter print (tripo.js `?tripoView`) prints from them
    TUV = [0.0] * (2 * nv)
    for f in bm.faces:
        for lp in f.loops:
            TUV[lp.vert.index * 2] = lp[uvl].uv.x
            TUV[lp.vert.index * 2 + 1] = lp[uvl].uv.y
    im.filepath_raw = os.path.join(os.path.dirname(glb), f'saint-{kind}.png')
    im.file_format = 'PNG'
    im.save()

    # ---- game coordinates
    W = [MW @ v.co for v in bm.verts]
    zmin = min(w.z for w in W)
    zmax = max(w.z for w in W)
    K = HEIGHT / (zmax - zmin)
    bone = {b.name.split(':')[-1]: b for b in arm.data.bones}
    AW = arm.matrix_world
    hip0 = AW @ bone['Hips'].head_local
    G = lambda co: Vector(((co.x - hip0.x) * K, (co.z - zmin) * K, -(co.y - hip0.y) * K))
    P = [G(w) for w in W]
    NRM = [(CAX @ (MW.to_3x3() @ v.normal)).normalized() for v in bm.verts]
    BH = {n: G(AW @ b.head_local) for n, b in bone.items()}
    print(f'[{kind}] scale {K:.3f}; hips at {BH["Hips"].y:.3f} m (the rig\'s pelvis {pelvis.y:.3f})')

    # ---- 2. weights on the rig's joints
    GJ = [joint_of_bone(n) for n in names]
    WI, WW = [], []
    for v in bm.verts:
        w = {}
        for gi, x in v[dl].items():
            if x > 0:
                w[GJ[gi]] = w.get(GJ[gi], 0.0) + x
        top = sorted(w.items(), key=lambda kv: -kv[1])[:4] or [('pelvis', 1.0)]
        tot = sum(x for _, x in top) or 1.0
        q = [round(255 * x / tot) for _, x in top]
        q[0] += 255 - sum(q)  # (they sum to 255 exactly)
        for i in range(4):
            WI.append(JI[top[i][0]] if i < len(top) else 0)
            WW.append(q[i] if i < len(top) else 0)

    # ---- 3. the bind maps
    def palm(side):
        fing = [BH[f'{side}Hand{k}1'] for k in ('Index', 'Middle', 'Ring', 'Pinky')]
        kn = sum(fing, Vector()) / 4
        return (BH[f'{side}Hand'] + kn) / 2, kn

    PALM = {s: palm(side) for s, side in (('R', 'Right'), ('L', 'Left'))}
    MJ, MEND = {}, {}
    for s, side in (('R', 'Right'), ('L', 'Left')):
        MJ[f'upper{s}'] = BH[f'{side}Arm']
        MJ[f'fore{s}'] = BH[f'{side}ForeArm']
        MJ[f'thigh{s}'] = BH[f'{side}UpLeg']
        MJ[f'shin{s}'] = BH[f'{side}Leg']
        MJ[f'foot{s}'] = BH[f'{side}Foot']
        MEND[f'upper{s}'] = MJ[f'fore{s}']
        MEND[f'fore{s}'] = PALM[s][0]  # (the rig's forearm ends at the grip centre: the palm's middle)
        MEND[f'thigh{s}'] = MJ[f'shin{s}']
        MEND[f'shin{s}'] = MJ[f'foot{s}']

    def limb_rot(j):
        a, b = MJ[j], MEND[j]
        A, B = J[j], END[j]
        return (b - a).normalized().rotation_difference((B - A).normalized()).to_matrix()

    # the right hand's frame (sword space: fingers +Z, thumb +Y, palm +X)
    pR, knR = PALM['R']
    hz = (knR - BH['RightHand']).normalized()
    th = BH['RightHandThumb2'] - BH['RightHand']
    hy = (th - hz * th.dot(hz)).normalized()
    hx = hy.cross(hz)
    HAND_R = Matrix((hx, hy, hz))  # rows: model -> sword space

    # THE PROPORTIONS. The model has long legs and a short body (its hips 12 cm above the rig's, its shoulders 3 cm
    # above, its ankles 8 cm above the rig's 5.5 cm), and the rig's lengths are fixed (the animator's leg and arm reach
    # read DIM). So: each limb is turned and stretched onto its rig bone (the legs come out ~10 % shorter); the torso
    # is stretched upright (TORSO_S) between the rig's hips and its shoulders, so the hips and the shoulders sit where
    # the rig's are; the head rides on the shoulders' line unstretched; the boot below the ankle is squashed a little
    # (its drawn ankle ANK_D m up, the rig's ankle joint below it), so the sole stays on the ground.
    hipM = (MJ['thighR'].y + MJ['thighL'].y) / 2
    shM = (MJ['upperR'].y + MJ['upperL'].y) / 2
    hipR, shR = J['thighR'].y, J['upperR'].y
    TORSO_S = (shR - hipR) / (shM - hipM)
    ankM = (MJ['footR'].y + MJ['footL'].y) / 2
    ANK_D = 0.115
    FOOT_S = ANK_D / ankM
    print(f'[{kind}] proportions: torso x{TORSO_S:.2f} upright, boots x{FOOT_S:.2f} (ankle {ankM:.3f} -> {ANK_D})')
    END_ = dict(END)
    for s_ in 'RL':
        END_[f'shin{s_}'] = Vector((J[f'shin{s_}'].x, ANK_D, J[f'shin{s_}'].z))

    def limb_rot2(j):
        a, b = MJ[j], MEND[j]
        return (b - a).normalized().rotation_difference((END_[j] - J[j]).normalized()).to_matrix()

    BIND, ROT, STRETCH = {}, {}, {}
    for j in JOINTS:
        if j in ('pelvis', 'spine', 'chest'):
            # local = (x, hipR + S (y - hipM), z) - J[j]
            BIND[j] = (Matrix(((1, 0, 0), (0, TORSO_S, 0), (0, 0, 1))), Vector((0, hipM, 0)), Vector((0, hipR, 0)) - J[j])
            ROT[j] = Matrix.Identity(3)
        elif j == 'head':
            BIND[j] = (Matrix.Identity(3), Vector((0, shM, 0)), Vector((0, shR, 0)) - J[j])
            ROT[j] = Matrix.Identity(3)
        elif j.startswith('foot'):
            # local = (x, F (y - ankM), z) about the model's ankle, the drawn ankle ANK_D - the joint's height above it
            BIND[j] = (Matrix(((1, 0, 0), (0, FOOT_S, 0), (0, 0, 1))), MJ[j], Vector((0, ANK_D - J[j].y, 0)))
            ROT[j] = Matrix.Identity(3)
        elif j == 'handR':
            BIND[j] = (HAND_R, pR, Vector())
            ROT[j] = HAND_R
        elif j == 'handL':
            Rf = limb_rot2('foreL')
            BIND[j] = (Rf, PALM['L'][0], Vector((0, -0.03, 0)))  # (the wrist sits 3 cm above the fore's end)
            ROT[j] = Rf
        else:
            Rl = limb_rot2(j)
            a, b = MJ[j], MEND[j]
            k = max(0.7, min(1.4, (END_[j] - J[j]).length / (b - a).length))
            STRETCH[j] = k
            u = (b - a).normalized()
            Sm = Matrix.Identity(3) + (k - 1) * Matrix((u * u.x, u * u.y, u * u.z))
            BIND[j] = (Rl @ Sm, a, Vector())
            ROT[j] = Rl
    # (as 3x4 rows: local = M (p - o) + t)
    BIND34 = {}
    for j, (M3, o_, t_) in BIND.items():
        tt = -(M3 @ o_) + t_
        BIND34[j] = [M3[0][0], M3[0][1], M3[0][2], tt.x, M3[1][0], M3[1][1], M3[1][2], tt.y, M3[2][0], M3[2][1], M3[2][2], tt.z]
    print(f'[{kind}] limb stretch: ' + ', '.join(f'{j} {k:.2f}' for j, k in STRETCH.items()))

    # ---- 4. materials
    VJ = [JOINTS[WI[i * 4]] for i in range(nv)]  # each vertex's main joint

    def face_joint(f):
        w = {}
        for v in f.verts:
            for k_ in range(4):
                jj = JOINTS[WI[v.index * 4 + k_]]
                w[jj] = w.get(jj, 0) + WW[v.index * 4 + k_]
        return max(w, key=w.get)

    FJ = {f.index: face_joint(f) for f in bm.faces}
    neck_y = BH['Neck'].y
    head_y = BH['Head'].y

    def mat_human(f, c, j):
        r, g, b, _ = COL[f.index]
        lum = lum_of(COL[f.index])
        sat = max(r, g, b) - min(r, g, b)
        if j == 'head':
            front = c.z > BH['Head'].z + 0.02 and c.y < head_y + 0.12
            if front and lum > 0.3 and sat < 0.1:
                return 'armor'  # the chrome at the right cheek and temple (the model's own wound)
            if r > b * 1.18 and lum > 0.07:
                return 'skin'
            if c.y < neck_y + 0.03:
                return 'coat'  # the collar
            return 'hair'
        if j in ('handR', 'handL'):
            return 'skin' if r > b * 1.08 else 'armor'
        if r > 0.3 and r > b * 1.5 and sat > 0.15:
            return 'piping'  # the orange seam over the shoulders
        if lum > 0.36 and sat < 0.1 and j in ('foreR', 'handR', 'upperR'):
            return 'armor'  # the bare chrome forearm (the model's own wound)
        if j.startswith('foot') or (j.startswith('shin') and c.y < 0.2):
            return 'welt'  # the boots
        if j.startswith(('thigh', 'shin')) or (j == 'pelvis' and c.y < BH['Hips'].y - 0.08):
            return 'pants'
        if j in ('chest', 'spine') and lum > 0.2 and abs(c.x) < 0.06 and c.z > 0:
            return 'shirt'  # the pale shirt at the collar
        return 'coat'

    def mat_cyborg(f, c, j):
        r, g, b, _ = COL[f.index]
        lum = lum_of(COL[f.index])
        if r > 0.35 and r > b * 1.5:
            return 'piping'  # the gold marks on the shoulders
        if j == 'head' and lum < 0.08 and c.z > BH['Head'].z + 0.03:
            return 'eye'  # the visor's slit
        if lum > 0.32:
            return 'armor'  # the pale plates
        if lum > 0.16:
            return 'spike'  # the mid-grey plates
        return 'lining'  # the dark woven suit between

    MAT = mat_human if kind == 'human' else mat_cyborg
    groups = {}
    for f in bm.faces:
        c = sum((P[v.index] for v in f.verts), Vector()) / 3
        m = MAT(f, c, FJ[f.index])
        groups.setdefault(m, []).append(f)
    # the ink-line field: each vertex's tone against its material's spread
    lums = {m: [lum_of(COL[f.index]) for f in fs] for m, fs in groups.items()}
    med = {m: float(np.median(v)) for m, v in lums.items()}
    spread = {m: max(0.02, float(np.percentile(v, 80) - np.percentile(v, 20))) for m, v in lums.items()}
    TONE = np.zeros(nv)
    TN = np.zeros(nv)
    for m, fs in groups.items():
        for f in fs:
            kf = max(0.0, min(0.9, 0.45 + 0.45 * (lum_of(COL[f.index]) - med[m]) / spread[m]))
            for v in f.verts:
                TONE[v.index] += kf
                TN[v.index] += 1
    TONE = TONE / np.maximum(TN, 1)
    # aGUV: roughly metric, x round the main joint's axis, y up the body
    UV = []
    for i in range(nv):
        j = VJ[i]
        ax = J.get(j, None)
        if j in MJ:
            ax = MJ[j]
        elif j == 'handR':
            ax = PALM['R'][0]
        elif j == 'handL':
            ax = PALM['L'][0]
        elif j == 'head':
            ax = BH['Neck']
        else:
            ax = BH['Hips']
        w = P[i] - ax
        UV += [math.atan2(w.x, w.z) * 0.14, P[i].y]

    # ---- 5. the fists: the fingers curled in the pose, the hand's vertices read back in the hand's own frame
    arm.data.pose_position = 'POSE'
    pb_of = {pb.name.split(':')[-1]: pb for pb in arm.pose.bones}
    for pb in arm.pose.bones:
        pb.rotation_mode = 'XYZ'
        pb.rotation_euler = (0, 0, 0)
        pb.location = (0, 0, 0)
        pb.scale = (1, 1, 1)
    CURL = {'1': 1.35, '2': 1.6, '3': 1.2}
    for side in ('Right', 'Left'):
        for fn in ('Index', 'Middle', 'Ring', 'Pinky'):
            for k_, a in CURL.items():
                pb_of[f'{side}Hand{fn}{k_}'].rotation_euler = (a, 0, 0)
        pb_of[f'{side}HandThumb1'].rotation_euler = (0.25, 0, 0.35 if side == 'Right' else -0.35)
        pb_of[f'{side}HandThumb2'].rotation_euler = (0.6, 0, 0)
        pb_of[f'{side}HandThumb3'].rotation_euler = (0.6, 0, 0)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    ev = o.evaluated_get(dg)
    em = ev.to_mesh()
    FIST = []  # vertex, dx, dy, dz (model space, game metres)
    if len(em.vertices) == len(me.vertices):
        for i in range(nv):
            hw = 0
            for k_ in range(4):
                if JOINTS[WI[i * 4 + k_]] in ('handR', 'handL'):
                    hw += WW[i * 4 + k_]
            if hw < 8:
                continue
            p1 = G(ev.matrix_world @ em.vertices[i].co)
            dlt = p1 - P[i]
            if dlt.length > 0.0015:
                FIST.append((i, dlt))
    else:
        print(f'[{kind}] (the evaluated mesh has another vertex count: no fist)')
    ev.to_mesh_clear()
    for pb in arm.pose.bones:
        pb.rotation_euler = (0, 0, 0)
        # (back to the quaternions the clips are keyed in: in XYZ mode an action's rotation_quaternion curves do nothing)
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = (1, 0, 0, 0)
    bpy.context.view_layer.update()
    print(f'[{kind}] fist: {len(FIST)} vertices move')

    # ---- 6. the clips on the rig's joints
    A3 = AW.to_3x3().normalized()
    CLIPS = {}
    for act in acts:
        name = act.name.split('.')[0].lower()
        if not ad:
            break
        ad.action = act
        try:
            if getattr(act, 'slots', None) and len(act.slots):
                ad.action_slot = act.slots[0]
        except Exception:
            pass
        f0, f1 = int(round(act.frame_range[0])), int(round(act.frame_range[1]))
        fps = bpy.context.scene.render.fps / bpy.context.scene.render.fps_base
        loop = name in ('walk', 'run')
        frames = list(range(f0, f1 if loop else f1 + 1))  # (a loop's last frame is its first again)
        Q, HIP = [], []
        prev = {}
        for fr in frames:
            bpy.context.scene.frame_set(fr)
            Gs = {}
            for j in JOINTS:
                pb = pb_of[CLIP_BONE[j]]
                Dm = (pb.matrix @ pb.bone.matrix_local.inverted()).to_3x3().normalized()
                Rg = CAX @ (A3 @ Dm @ A3.inverted()) @ CAX.transposed()
                Gs[j] = Rg @ ROT[j].inverted()
            for j in JOINTS:
                L = Gs[j] if j not in PARENT else Gs[PARENT[j]].inverted() @ Gs[j]
                q = L.to_quaternion()
                if j in prev and prev[j].dot(q) < 0:
                    q.negate()
                prev[j] = q
                Q += [q.x, q.y, q.z, q.w]
            hp = pb_of['Hips']
            HIP.append(CAX @ ((AW @ hp.head) - (AW @ hp.bone.head_local)) * K)
        n = len(frames)
        dur = (n if loop else n - 1) / fps
        travel = HIP[-1].z - HIP[0].z
        if loop:
            travel = travel * n / max(1, n - 1)
            if abs(travel) > 0.2:
                HIP = [h - Vector((0, 0, travel * i / n)) for i, h in enumerate(HIP)]
            hz = sum(h.z for h in HIP) / n
            HIP = [Vector((h.x, h.y, h.z - hz)) for h in HIP]
        CLIPS[name] = {'n': n, 'dur': dur, 'fps': fps, 'loop': loop, 'travel': travel,
                       'q': b64(q16(Q, 32767)), 'hip': b64(q16([c for h in HIP for c in h]))}
        print(f'[{kind}] clip {name} ({act.name}): {n} frames, {dur:.2f} s, travel {travel:+.2f} m, '
              f'bob {min(h.y for h in HIP):+.3f}..{max(h.y for h in HIP):+.3f}')

    # ---- pack
    pos = [c for p in P for c in p]
    nrm = [c for n_ in NRM for c in n_]
    tris = {}
    for m, fs in groups.items():
        tris[m] = [v.index for f in fs for v in f.verts]
    out = {
        'n': nv,
        'p': b64(q16(pos)),
        'nrm': b64(struct.pack(f'<{len(nrm)}b', *(max(-127, min(127, round(x * 127))) for x in nrm))),
        'uv': b64(q16(UV)),
        'tuv': b64(struct.pack(f'<{2 * nv}H', *(max(0, min(65535, round(x * 65535))) for x in TUV))),
        'k': b64(struct.pack(f'<{nv}B', *(max(0, min(200, round(x * 200))) for x in TONE))),
        'wi': b64(struct.pack(f'<{len(WI)}B', *WI)),
        'ww': b64(struct.pack(f'<{len(WW)}B', *WW)),
        'tris': {m: b64(struct.pack(f'<{len(t)}H', *t)) for m, t in tris.items()},
        'bind': {j: [round(x, 6) for x in BIND34[j]] for j in JOINTS},
        'fist': {'i': b64(struct.pack(f'<{len(FIST)}H', *(i for i, _ in FIST))),
                 'd': b64(q16([c for _, d_ in FIST for c in d_]))},
        'clips': CLIPS,
        # (the model's palms and toes at rest, game metres: the clip player's reach and the tests)
        'pts': {'palmR': list(PALM['R'][0]), 'palmL': list(PALM['L'][0]), 'toeR': list(BH['RightToeBase']),
                'toeL': list(BH['LeftToeBase']), 'head': list(BH['Head'])},
    }
    print(f'[{kind}] {nv} vertices, ' + ', '.join(f'{m} {len(t) // 3}' for m, t in sorted(tris.items())))
    view = {m: [tuple(v.index for v in f.verts) for f in fs] for m, fs in groups.items()}
    # each vertex on the rig at rest (through its joints' bind maps; the hands following their forearms)
    REST = {j: (Matrix.Identity(3), J[j] if j in J else None) for j in JOINTS}
    REST['handR'] = (Matrix.Identity(3) @ (ROT['foreR'] @ ROT['handR'].inverted()), END['foreR'])
    REST['handL'] = (Matrix.Identity(3), END['foreL'] + Vector((0, 0.03, 0)))
    PR = []
    for i in range(nv):
        acc = Vector()
        for k_ in range(4):
            w = WW[i * 4 + k_] / 255
            if not w:
                continue
            j = JOINTS[WI[i * 4 + k_]]
            b_ = BIND34[j]
            p_ = P[i]
            loc = Vector((b_[0] * p_.x + b_[1] * p_.y + b_[2] * p_.z + b_[3], b_[4] * p_.x + b_[5] * p_.y + b_[6] * p_.z + b_[7],
                          b_[8] * p_.x + b_[9] * p_.y + b_[10] * p_.z + b_[11]))
            R_, o_ = REST[j]
            acc += (o_ + R_ @ loc) * w
        PR.append(acc)
    return out, (PR, view, VJ)


RES = {}
VIEW = {}
for glb, kind in zip(GLBS, ('human', 'cyborg')):
    RES[kind], VIEW[kind] = bake(glb, kind)

lines = [
    f'// GENERATED by scripts/blender/build-tripo-saint.mjs (scripts/blender/tripo_saint.py, Blender {bpy.app.version_string}). Do not edit.',
    "// The False Saint's two rigged Tripo AI models (the calm man, the machine), skinned on the rig's joints",
    '// (falseSaint/tripo.js, `?saintModel=tripo`). Per model: n vertices; base64 little-endian p = Int16 positions / 8192 m',
    '// (the model at its bind pose, root space at rest), nrm = Int8 / 127, uv = Int16 aGUV / 8192, tuv = Uint16 / 65535 the',
    '// texture point (docs/art/tripo/saint-<kind>.png), k = Uint8 aPart / 200,',
    '// wi / ww = 4 x Uint8 joint indices (TRIPO_JOINTS) / weights (/ 255); tris = Uint16 indices per material; bind = per',
    '// joint the 3x4 rows taking a bind-pose point into that joint\'s rest space; fist = the hands\' vertices (Uint16) and',
    '// their move into a fist (Int16 / 8192 m); clips: per frame each joint\'s local turn (Int16 / 32767 x y z w; handR in',
    '// the body\'s space) and the hips\' offset (Int16 / 8192 m).',
    f'export const TRIPO_JOINTS = {json.dumps(JOINTS)};',
]
for kind, R in RES.items():
    lines.append(f'export const TRIPO_{kind.upper()} = {json.dumps(R, separators=(",", ":"))};')
with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
    fh.write('\n'.join(lines) + '\n')
print(f'-> {OUT} ({os.path.getsize(OUT) // 1024} KB)')

# ------------------------------------------------------------------ --render: each model coloured by its main joint, on
# the rig at rest (every vertex through its main joint's bind map, then the rig's rest)
if RENDER:
    import colorsys
    os.makedirs(RENDER, exist_ok=True)
    pal = {j: colorsys.hsv_to_rgb((i * 0.618) % 1, 0.75, 0.95) + (1,) for i, j in enumerate(JOINTS)}
    BYMAT = '--by-mat' in argv
    MATCOL = {'skin': (0.9, 0.6, 0.4, 1), 'hair': (0.1, 0.1, 0.1, 1), 'coat': (0.3, 0.3, 0.45, 1), 'pants': (0.2, 0.35, 0.2, 1),
              'welt': (0.5, 0.3, 0.1, 1), 'piping': (1, 0.5, 0, 1), 'armor': (0.9, 0.9, 1, 1), 'shirt': (0.9, 0.9, 0.6, 1),
              'spike': (0.5, 0.5, 0.6, 1), 'lining': (0.15, 0.15, 0.2, 1), 'eye': (0, 1, 0, 1)}
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for k_, (kind, (P, groups, VJ)) in enumerate(VIEW.items()):
        me2 = bpy.data.meshes.new(kind)
        bm2 = bmesh.new()
        cl = bm2.loops.layers.float_color.new('c')
        vs = [bm2.verts.new((p.x + k_ * 0.8, -p.z, p.y)) for p in P]
        for m, fs in groups.items():
            for f in fs:
                try:
                    nf = bm2.faces.new([vs[i] for i in f])
                except ValueError:
                    continue
                for lp in nf.loops:
                    lp[cl] = MATCOL.get(m, (1, 0, 1, 1)) if BYMAT else ((1, 1, 1, 1) if m in ('armor', 'skin') else pal[VJ[f[0]]])
        bm2.to_mesh(me2)
        me2.color_attributes.active_color = me2.color_attributes['c']
        me2.color_attributes.render_color_index = me2.color_attributes.active_color_index
        ob = bpy.data.objects.new(kind, me2)
        bpy.context.scene.collection.objects.link(ob)
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.display.shading.color_type = 'VERTEX'
    sc.display.shading.light = 'STUDIO'
    sc.render.resolution_x, sc.render.resolution_y = 900, 900
    cam = bpy.data.cameras.new('c')
    cam.type = 'ORTHO'
    cam.ortho_scale = 2.0
    co = bpy.data.objects.new('c', cam)
    sc.collection.objects.link(co)
    sc.camera = co
    for name, loc, rot in (('front', (0.4, -4, 0.9), (math.pi / 2, 0, 0)), ('back', (0.4, 4, 0.9), (math.pi / 2, 0, math.pi)), ('side', (4, 0, 0.9), (math.pi / 2, 0, math.pi / 2))):
        co.location = loc
        co.rotation_euler = rot
        sc.render.filepath = os.path.join(RENDER, f'joints-{name}.png')
        bpy.ops.render.render(write_still=True)
