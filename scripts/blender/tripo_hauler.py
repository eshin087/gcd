# Run by scripts/blender/build-tripo-hauler.mjs inside a headless Blender:
#   blender --background --factory-startup --python tripo_hauler.py -- <model.glb> <out tripoParts.js> [--report out.json]
#                                                                       [--render DIR]
#
# A rigged Tripo AI robot (docs/art/tripo/transformerbase.glb: one textured mesh skinned to a Mixamo-named skeleton,
# ~9.9 k faces, 1 m tall, facing glTF +Z, its clips walk / run / box_01..03 / front_kick_01..02) as the Hauler's robot
# form (`?haulerBody=tripo`, hauler/tripo.js). The glyph shaders do not skin and the Hauler is drawn as rigid plates in
# its rigid batch, so the mesh is cut the same way (as scripts/blender/tripo_hero.py does for the hero):
#   1. the mesh with its fingers closed into fists (the guard's fingers of box_01 frame 1; the rest at the bind pose),
#      its base-colour texture sampled per face;
#   2. GAME axes (x = its LEFT, y = up, z = the way it faces), file metres (the runtime scales it to the robot's height);
#   3. every face to the bone that carries most of its corners (fingers -> the hand, toes -> the foot, the head's end ->
#      the head), and a COPY of it onto the second bone where that one carries a good share (an overlap across every
#      bend, set in a little, so a bent knee or elbow shows plate, not a gap);
#   4. a material by its texture's colour (the Hauler's palette: rust, dark rust, graphite, black, yellow; the eyes'
#      bright yellow on the head burns as 'lamp', the heel discs as 'burn': the thrusters);
#   5. each bone x material written as one packed part in the bone's bind frame (identity turn, at its head);
#   6. the clips sampled frame by frame as each bone's local turn from the bind pose (all the bones' frames are the
#      world's axes at bind, so a clip's turn needs no retargeting) and the hips' offset.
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
GLB, OUT = argv[0], argv[1]
opt = lambda k, d=None: argv[argv.index(k) + 1] if k in argv else d
REPORT = opt('--report')
RENDER = opt('--render')
INSET = 0.0025  # m (file): how far an overlap copy sits inside the surface (~1 cm on the 4 m robot)
SPLITS = 2  # how many times a face on the edge of a yellow marking is split
SHARE = 0.3  # the second bone's share of a face's weight from which the face is copied onto it too

KEEP = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head']
for s in ('Left', 'Right'):
    KEEP += [s + n for n in ('Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase')]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
o = next(x for x in bpy.data.objects if x.type == 'MESH' and x.vertex_groups)  # (not the stray icosphere)
for x in list(bpy.data.objects):
    if x.type == 'MESH' and x is not o:
        bpy.data.objects.remove(x)
short = lambda n: n.split(':')[-1]
bone = {short(b.name): b for b in arm.data.bones}
pb_of = {short(p.name): p for p in arm.pose.bones}
AW = arm.matrix_world.copy()
A3 = AW.to_3x3().normalized()
CAX = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))  # Blender (x, y, z) -> game (x, z, -y)
G = lambda v: CAX @ v


def kept(n):
    """The kept bone a bone's weight goes to (fingers -> the hand, toes' end -> the toe, the head's end -> the head)."""
    n = short(n)
    while n not in KEEP:
        b = bone.get(n)
        if not b or not b.parent:
            return 'Hips'
        n = short(b.parent.name)
    return n


PARENT = {}
for n in KEEP:
    b = bone[n]
    PARENT[n] = kept(b.parent.name) if b.parent else None

# ------------------------------------------------------------------ 1. the mesh with closed fists
ad = arm.animation_data or arm.animation_data_create()
for t in ad.nla_tracks:
    t.mute = True


def use(act):
    ad.action = act
    try:
        if getattr(act, 'slots', None) and len(act.slots):
            ad.action_slot = act.slots[0]
    except Exception:
        pass


acts = {a.name.split('.')[0]: a for a in bpy.data.actions}
use(acts['box_01'])
bpy.context.scene.frame_set(1)
# (the fingers' skinning matrices in the guard's fists: pose x bind inverse, armature space; every other bone at bind)
basis = {p.name: p.matrix_basis.copy() for p in arm.pose.bones if 'Hand' in short(p.name) and short(p.name) not in KEEP}
ad.action = None
for p in arm.pose.bones:
    p.matrix_basis = basis.get(p.name, Matrix.Identity(4))
bpy.context.view_layer.update()
FIST = {short(p.name): p.matrix @ p.bone.matrix_local.inverted() for p in arm.pose.bones if p.name in basis}
for p in arm.pose.bones:
    p.matrix_basis = Matrix.Identity(4)
bpy.context.view_layer.update()

me = o.data
MW = o.matrix_world.copy()
bm = bmesh.new()
bm.from_mesh(me)
dl = bm.verts.layers.deform.verify()
uvl = bm.loops.layers.uv.active
bmesh.ops.triangulate(bm, faces=bm.faces[:])
gname = {g.index: g.name for g in o.vertex_groups}

img = next(i for i in bpy.data.images if i.size[0] > 0)
S = 1024
im = img.copy()
im.scale(S, S)
TEX = np.empty(S * S * 4, np.float32)
im.pixels.foreach_get(TEX)
TEX = TEX.reshape(S, S, 4)
BARY = [(1, 0, 0), (0, 1, 0), (0, 0, 1), (1 / 3, 1 / 3, 1 / 3), (0.5, 0.5, 0), (0, 0.5, 0.5), (0.5, 0, 0.5)]
BARY21 = [(a / 5, b / 5, (5 - a - b) / 5) for a in range(6) for b in range(6 - a)]


def texel(u, v):
    return TEX[min(S - 1, max(0, int((v % 1.0) * S))), min(S - 1, max(0, int((u % 1.0) * S)))][:3]


def samples(f, bary):
    uv3 = [lp[uvl].uv for lp in f.loops]
    return [texel(a * uv3[0].x + b * uv3[1].x + d * uv3[2].x, a * uv3[0].y + b * uv3[1].y + d * uv3[2].y) for a, b, d in bary]


def colour(f):
    return sum(samples(f, BARY)) / len(BARY)


def rgb_hsv(c):
    r, g, b = (float(x) for x in c)
    mx, mn = max(r, g, b), min(r, g, b)
    d = mx - mn
    h = 0.0
    if d > 1e-6:
        if mx == r:
            h = ((g - b) / d) % 6
        elif mx == g:
            h = (b - r) / d + 2
        else:
            h = (r - g) / d + 4
        h *= 60
    return h, (d / mx if mx > 0 else 0), mx


def is_yellow(c):
    h, s_, v = rgb_hsv(c)
    return 38 <= h <= 70 and s_ > 0.45 and v > 0.35


# the yellow markings are painted inside big faces: a face the edge of a marking crosses is split (twice), so each piece
# takes its own material
for _ in range(SPLITS):
    mixed = []
    for f in bm.faces:
        k = sum(1 for c in samples(f, BARY21) if is_yellow(c)) / len(BARY21)
        if 0.1 < k < 0.9:
            mixed.append(f)
    edges = list({e for f in mixed for e in f.edges})
    print(f'split {len(mixed)} faces on the edge of a marking')
    if edges:
        bmesh.ops.subdivide_edges(bm, edges=edges, cuts=1, use_grid_fill=True)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
bm.faces.ensure_lookup_table()
bm.verts.ensure_lookup_table()
bm.verts.index_update()
AWI = AW.inverted()


def skin(v):
    """The vertex skinned by its weights: the fingers posed into the fist, every other bone where it is."""
    co = MW @ v.co
    acc, tot = Vector(), 0.0
    for gi, x in v[dl].items():
        M = FIST.get(short(gname.get(gi, '')))
        acc += (AW @ (M @ (AWI @ co)) if M is not None else co) * x
        tot += x
    return acc / tot if tot > 0 else co


POS = [G(skin(v)) for v in bm.verts]  # game axes, file metres


# ------------------------------------------------------------------ 2. the bones in game axes
HEAD = {n: G(AW @ bone[n].head_local) for n in KEEP}
zmin = min(p.y for p in POS)
zmax = max(p.y for p in POS)
HEIGHT = zmax - zmin
print(f'height {HEIGHT:.3f} m (file), feet at {zmin:+.3f}')


# ------------------------------------------------------------------ 3. each face's bones by the skin weights
def face_weights(f):
    w = {}
    for v in f.verts:
        for gi, x in v[dl].items():
            n = kept(gname.get(gi, 'Hips'))
            w[n] = w.get(n, 0) + x
    tot = sum(w.values()) or 1
    return sorted(((x / tot, n) for n, x in w.items()), reverse=True)


# ------------------------------------------------------------------ 4. a material by its colour
def mat_of(c, bn, centre):
    h, s, v = rgb_hsv(c)
    lum = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]
    yellow = is_yellow(c)
    if yellow and bn == 'Head':
        return 'lamp'  # the eyes
    if yellow and bn in ('LeftFoot', 'RightFoot') and centre.z < HEAD[bn].z - 0.01:
        return 'burn'  # the heel discs: the thrusters
    if yellow:
        return 'yellow'
    if v < 0.07:
        return 'dark'
    if s < 0.32 or v < 0.12:
        return 'graphite'
    if lum < 0.16:
        return 'rustDark'
    return 'rust'


groups = {}
stats = {}
copies = 0
for f in bm.faces:
    ws = face_weights(f)
    c = colour(f)
    centre = sum((POS[v.index] for v in f.verts), Vector()) / 3
    b0 = ws[0][1]
    m = mat_of(c, b0, centre)
    stats[m] = stats.get(m, 0) + 1
    groups.setdefault((b0, m), []).append((f, False))
    if len(ws) > 1 and ws[1][0] >= SHARE:
        b1 = ws[1][1]
        # (only across a bend: a bone and its parent or child)
        if PARENT.get(b1) == b0 or PARENT.get(b0) == b1:
            groups.setdefault((b1, m), []).append((f, True))
            copies += 1
print('materials', stats, 'overlap copies', copies)

# ------------------------------------------------------------------ 5. the parts
q16 = lambda vals: struct.pack(f'<{len(vals)}h', *(max(-32767, min(32767, round(x * 16384))) for x in vals))
b64 = lambda b: base64.b64encode(b).decode('ascii')
PARTS = {}
tris = 0
for (bn, m), faces in sorted(groups.items()):
    vid = {}
    Pp, I = [], []
    h0 = HEAD[bn]
    for f, inset in faces:
        n = G(MW.to_3x3() @ f.normal).normalized()
        for v in f.verts:
            key = (v.index, inset)
            if key not in vid:
                vid[key] = len(Pp) // 3
                p = POS[v.index] - (n * INSET if inset else Vector()) - h0
                Pp += [p.x, p.y, p.z]
            I.append(vid[key])
    nv = len(Pp) // 3
    if nv > 65535:
        raise SystemExit(f'{bn}.{m}: {nv} vertices')
    PARTS[f'{bn}.{m}'] = {'bone': bn, 'mat': m, 'n': nv, 'p': b64(q16(Pp)), 'i': b64(struct.pack(f'<{len(I)}H', *I))}
    tris += len(I) // 3

# ------------------------------------------------------------------ 6. the clips
CLIPS = {}
REP = {}
LOOP = {'walk', 'run'}
fps = bpy.context.scene.render.fps / bpy.context.scene.render.fps_base
for name, act in sorted(acts.items()):
    use(act)
    f0, f1 = int(round(act.frame_range[0])), int(round(act.frame_range[1]))
    frames = list(range(f0, f1)) if name in LOOP else list(range(f0, f1 + 1))
    Q, HIP = [], []
    prev = {}
    rep = {'hand': [[], []], 'foot': [[], []], 'hips': []}
    for fr in frames:
        bpy.context.scene.frame_set(fr)
        Rg = {}
        for n in KEEP:
            pb = pb_of[n]
            D = (pb.matrix @ pb.bone.matrix_local.inverted()).to_3x3().normalized()
            Rg[n] = CAX @ (A3 @ D @ A3.inverted()) @ CAX.transposed()
        for n in KEEP:
            L = Rg[n] if PARENT[n] is None else Rg[PARENT[n]].inverted() @ Rg[n]
            q = L.to_quaternion()
            if n in prev and prev[n].dot(q) < 0:
                q.negate()
            prev[n] = q
            Q += [q.x, q.y, q.z, q.w]
        hp = pb_of['Hips']
        HIP.append(G((AW @ hp.head) - (AW @ hp.bone.head_local)))
        for i, s in enumerate(('Left', 'Right')):
            # (the fist's middle: the hand bone's tail end; the foot's ball)
            hb = pb_of[s + 'Hand']
            rep['hand'][i].append(list(G(AW @ (hb.tail + (hb.tail - hb.head) * 1.5))))
            fb = pb_of[s + 'ToeBase']
            rep['foot'][i].append(list(G(AW @ fb.head)))
        rep['hips'].append(list(G(AW @ hp.head)))
    n = len(frames)
    loop = name in LOOP
    speed = 0.0
    if loop:
        travel = (HIP[-1].z - HIP[0].z) * n / max(1, n - 1)
        speed = abs(travel) / (n / fps)
        HIP = [h - Vector((0, 0, travel * i / n)) for i, h in enumerate(HIP)]
        hz = sum(h.z for h in HIP) / n
        HIP = [Vector((h.x, h.y, h.z - hz)) for h in HIP]
    CLIPS[name] = {'n': n, 'loop': loop, 'speed': speed,
                   'q': b64(struct.pack(f'<{len(Q)}h', *(max(-32767, min(32767, round(x * 32767))) for x in Q))),
                   'hip': b64(q16([c for h in HIP for c in h]))}
    REP[name] = rep
    print(f'clip {name}: {n} frames ({n / fps:.2f} s), loop {loop}, speed {speed:.3f} m/s (file), hips travel '
          f'{HIP[-1].x - HIP[0].x:+.3f} {HIP[-1].y - HIP[0].y:+.3f} {HIP[-1].z - HIP[0].z:+.3f}')

lines = [
    f'// GENERATED by scripts/blender/build-tripo-hauler.mjs (scripts/blender/tripo_hauler.py, {bpy.app.version_string}). Do not edit.',
    f"// The rigged Tripo AI robot {os.path.basename(GLB)!r} cut into rigid parts on its own bones by its skin weights, for the",
    "// Hauler's robot form (`?haulerBody=tripo`, hauler/tripo.js). Game axes (x its left, y up, z its front), file metres",
    '// (the model is TRIPO_HEIGHT tall; the runtime scales it). TRIPO_BONES: [name, parent, head x, y, z]; every bone\'s',
    '// frame is the world\'s axes at bind. TRIPO_PARTS: per bone x material, n vertices; base64 little-endian p = Int16',
    '// positions / 16384 m from the bone\'s head, i = Uint16 triangles. TRIPO_CLIPS: per frame (24 fps), each bone\'s local',
    '// turn (Int16 / 32767 x, y, z, w, in TRIPO_BONES\' order) and the hips\' offset from bind (Int16 / 16384 m); a loop\'s',
    '// root travel is taken out (`speed`: file m/s at which its feet keep pace with the ground).',
    f'export const TRIPO_HEIGHT = {HEIGHT:.4f};',
    f'export const TRIPO_FEET = {zmin:.4f};',
    f'export const TRIPO_FPS = {fps:g};',
    'export const TRIPO_BONES = [',
]
for n in KEEP:
    h = HEAD[n]
    par = f"'{PARENT[n]}'" if PARENT[n] else 'null'
    lines.append(f"  ['{n}', {par}, {h.x:.4f}, {h.y:.4f}, {h.z:.4f}],")
lines.append('];')
lines.append('export const TRIPO_PARTS = {')
for k in sorted(PARTS):
    P = PARTS[k]
    lines.append(f"  '{k}': {{ bone: '{P['bone']}', mat: '{P['mat']}', n: {P['n']}, p: '{P['p']}', i: '{P['i']}' }},")
lines.append('};')
lines.append('export const TRIPO_CLIPS = {')
for k in sorted(CLIPS):
    C = CLIPS[k]
    lines.append(f"  {k}: {{ n: {C['n']}, loop: {str(C['loop']).lower()}, speed: {C['speed']:.4f}, q: '{C['q']}', hip: '{C['hip']}' }},")
lines.append('};')
with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
    fh.write('\n'.join(lines) + '\n')
print(f'TRIPO_PARTS: {len(PARTS)} parts, {tris} triangles -> {OUT}')
if REPORT:
    with open(REPORT, 'w', encoding='utf-8') as fh:
        json.dump({'fps': fps, 'height': HEIGHT, 'clips': REP, 'head': {n: list(v) for n, v in HEAD.items()}}, fh)

# ------------------------------------------------------------------ --render: the cut coloured by material, front and side
if RENDER:
    os.makedirs(RENDER, exist_ok=True)
    PAL = {'rust': (0.55, 0.22, 0.1), 'rustDark': (0.28, 0.1, 0.05), 'graphite': (0.35, 0.35, 0.4), 'dark': (0.05, 0.05, 0.05),
           'yellow': (0.95, 0.75, 0.05), 'lamp': (1, 1, 0.6), 'burn': (1, 0.4, 0.1)}
    nm = bpy.data.meshes.new('cut')
    verts, fcs, cols = [], [], []
    for (bn, m), faces in groups.items():
        for f, inset in faces:
            if inset:
                continue
            base = len(verts)
            for v in f.verts:
                p = POS[v.index]
                verts.append((p.x, -p.z, p.y))
            fcs.append((base, base + 1, base + 2))
            cols.append(PAL[m])
    nm.from_pydata(verts, [], fcs)
    ca = nm.color_attributes.new('c', 'FLOAT_COLOR', 'CORNER')
    for i, c in enumerate(cols):
        for k in range(3):
            ca.data[i * 3 + k].color = (*c, 1)
    ob = bpy.data.objects.new('cut', nm)
    bpy.context.scene.collection.objects.link(ob)
    o.hide_render = True
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.display.shading.color_type = 'VERTEX'
    sc.render.resolution_x, sc.render.resolution_y = 480, 640
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 1.15
    for nm_, az in (('front', 0), ('side', 90), ('back', 180)):
        a = math.radians(az)
        cam.location = (math.sin(a) * 4, -math.cos(a) * 4, 0.5)
        cam.rotation_euler = (math.radians(90), 0, a)
        sc.render.filepath = os.path.join(RENDER, f'cut-{nm_}.png')
        bpy.ops.render.render(write_still=True)
