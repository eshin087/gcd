# The Hauler's robot, modelled from scratch after the owner's sheet (ADR-hauler-sheet-body): the `?haulerBody=model`
# option (the owner picked the sculpted armour, hauler_parts.py, as the default).
#
#   blender --background --python scripts/blender/hauler_robot.py -- [--js OUT.js] [--blend OUT.blend] [--render DIR]
#   (or, in a running Blender: exec it with HAULER_ARGS set; node scripts/blender/build-hauler-model.mjs runs it)
#
# How it is modelled. Every big piece starts as the INTERSECTION of two silhouettes traced off the sheet
# (scripts/blender/hauler_outlines.py -> hauler_outlines.json): its outline seen from the front pushed along z, and
# its outline seen from the side pushed along x, cut with an exact boolean; so the piece fills the sheet's outline
# from both views. Its sharp edges are then chamfered (bevel), its big faces inset and lifted into armour panels with
# dark seams, and the sheet's details are built on it: the ribcage, the spine, the joints, the back's V plates, the
# eyes, the stripes and number plates (projected onto the surface they lie on), the heel thrusters.
#
# The model is built in the game's axes (y up, the robot facing +z, its LEFT at +x), in model units (the game draws
# it at HAULER_SCALE, 8 % taller), standing in its rest pose. It is cut at the rig's joints so that it still folds
# into every vehicle: each object names its joint (custom property 'joint'), and the export writes it in that joint's
# space using the same pose (POSE below, written out too, so fold.js poses the robot exactly as it was modelled).
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.environ.get('HAULER_DIR', '.')
OUTL = json.load(open(os.path.join(HERE, 'hauler_outlines.json'), encoding='utf-8'))['parts']

if 'HAULER_ARGS' in globals():
    ARGS = globals()['HAULER_ARGS']
else:
    ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def arg(name):
    return ARGS[ARGS.index(name) + 1] if name in ARGS else None


PI = math.pi
# ------------------------------------------------------------------------------------------------------- the pose
# The robot's rest pose (three.js conventions: p = position in the parent, r = Euler XYZ, s = scale). Its joints sit
# where the sheet's do: the shoulders, elbows, wrists, hips, knees and ankles read off its front and side views.
POSE = {
    'hips': {'parent': None, 'p': [0, 3.71, 0], 'r': [0, 0, 0]},
    'waist': {'parent': 'hips', 'p': [0, 0.31, 0], 'r': [0, 0, 0]},
    'neck': {'parent': 'waist', 'p': [0, 1.34, 0], 'r': [0, 0, 0]},
    'head': {'parent': 'neck', 'p': [0, 0.55, 0.02], 'r': [0, 0, 0], 'fixed': True},
    'visor': {'parent': 'head', 'p': [0, 0, 0], 'r': [0, 0, 0]},
    'shL': {'parent': 'waist', 'p': [1.26, 0.95, -0.1], 'r': [0, 0, 0.225]},
    'padL': {'parent': 'shL', 'p': [0, 0.15, 0], 'r': [0, 0, -0.5]},
    'elL': {'parent': 'shL', 'p': [0, -0.76, 0], 'r': [-0.5, 0, -0.137]},
    'fistL': {'parent': 'elL', 'p': [0, -0.913, 0], 'r': [0, 0, 0]},
    'hipL': {'parent': 'hips', 'p': [0.39, 0, 0], 'r': [-0.03, 0, 0.297]},
    'knL': {'parent': 'hipL', 'p': [0, -1.64, 0], 'r': [0.06, 0, -0.213]},
    'anL': {'parent': 'knL', 'p': [0, -1.305, 0], 'r': [-0.03, 0, -0.0844]},
}
for k in [k for k in POSE if k.endswith('L')]:
    v = POSE[k]
    par = v['parent']
    POSE[k[:-1] + 'R'] = {'parent': par[:-1] + 'R' if par.endswith('L') else par, 'p': [-v['p'][0], v['p'][1], v['p'][2]], 'r': [v['r'][0], -v['r'][1], -v['r'][2]]}


def euler_xyz(r):
    # three.js 'XYZ': R = Rx * Ry * Rz
    return Matrix.Rotation(r[0], 4, 'X') @ Matrix.Rotation(r[1], 4, 'Y') @ Matrix.Rotation(r[2], 4, 'Z')


_W = {}


def world(j):
    if j not in _W:
        v = POSE[j]
        m = Matrix.Translation(Vector(v['p'])) @ euler_xyz(v['r'])
        _W[j] = (world(v['parent']) @ m) if v['parent'] else m
    return _W[j]


# ------------------------------------------------------------------------------------------------------ materials
COLORS = {
    'rust': (0.46, 0.17, 0.08), 'rustDark': (0.25, 0.09, 0.05), 'graphite': (0.13, 0.12, 0.13), 'dark': (0.04, 0.04, 0.045),
    'yellow': (0.95, 0.72, 0.05), 'lamp': (1.0, 0.85, 0.2), 'burn': (1.0, 0.5, 0.08),
}


def mat(name):
    m = bpy.data.materials.get('hv_' + name)
    if not m:
        m = bpy.data.materials.new('hv_' + name)
        m.diffuse_color = (*COLORS[name], 1)
        m['gameMat'] = name
    return m


COL = None


def new_obj(name, bm, joint, mats):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for mn in mats:
        me.materials.append(mat(mn))
    ob = bpy.data.objects.new(name, me)
    ob['joint'] = joint
    COL.objects.link(ob)
    return ob


# --------------------------------------------------------------------------------------------------- the hulls
def ccw(poly):
    a = sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1] for i in range(len(poly)))
    return poly if a > 0 else list(reversed(poly))


def prism(poly, lo, hi, axis):
    """The outline (u, v) pushed from lo to hi along `axis`: 'z' (u, v) = (x, y); 'x' (u, v) = (z, y); 'y' (u, v) = (x, z)."""
    poly = ccw([tuple(p) for p in poly])
    bm = bmesh.new()

    def P(u, v, w):
        return {'z': (u, v, w), 'x': (w, v, u), 'y': (u, w, v)}[axis]
    a = [bm.verts.new(P(u, v, lo)) for u, v in poly]
    b = [bm.verts.new(P(u, v, hi)) for u, v in poly]
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    n = len(poly)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], b[i], b[j], a[j]))
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def intersect(bms):
    """The exact boolean intersection of the bmeshes; returns a bmesh."""
    obs = []
    for i, bm in enumerate(bms):
        me = bpy.data.meshes.new('_tmp%d' % i)
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new('_tmp%d' % i, me)
        COL.objects.link(ob)
        obs.append(ob)
    a = obs[0]
    for b in obs[1:]:
        mod = a.modifiers.new('cut', 'BOOLEAN')
        mod.operation = 'INTERSECT'
        mod.solver = 'EXACT'
        mod.object = b
    dg = bpy.context.evaluated_depsgraph_get()
    ev = a.evaluated_get(dg)
    out = bmesh.new()
    out.from_mesh(ev.to_mesh())
    ev.to_mesh_clear()
    for ob in obs:
        me = ob.data
        bpy.data.objects.remove(ob)
        bpy.data.meshes.remove(me)
    bmesh.ops.remove_doubles(out, verts=out.verts[:], dist=1e-4)
    return out


def chamfer(bm, width, angle=0.5):
    """Chamfer every edge sharper than `angle` (rad): the sheet's faceted plate edges."""
    es = [e for e in bm.edges if e.is_manifold and e.calc_face_angle(0) > angle]
    if es:
        bmesh.ops.bevel(bm, geom=es, offset=width, offset_type='OFFSET', segments=1, affect='EDGES', clamp_overlap=True, profile=0.5)


def panel(bm, min_area=0.03, inset=0.035, lift=0.018, seam_mat=1):
    """Inset the big faces and lift them: armour panels with dark seams between them."""
    fs = [f for f in bm.faces if f.calc_area() > min_area]
    if not fs:
        return
    r = bmesh.ops.inset_individual(bm, faces=fs, thickness=inset, depth=lift, use_even_offset=True)
    for f in r['faces']:
        f.material_index = seam_mat


def cut(bm, step, tilt=0.55):
    """Split the piece across its height every `step`, each cut tilted the other way: its long faces become a stack of
    separate plates (the sheet's limbs are several plates each, never one slab)."""
    ys = [v.co.y for v in bm.verts]
    lo, hi = min(ys), max(ys)
    n = int((hi - lo) / step)
    for k in range(1, n + 1):
        y = lo + (hi - lo) * k / (n + 1)
        t = tilt if k % 2 else -tilt
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, y, 0), plane_no=(math.sin(t), math.cos(t), math.sin(t) * 0.4))
    # (and down its middle, slanted: the plates meet in chevrons, as the sheet's do)
    xs = [v.co.x for v in bm.verts]
    cx = (min(xs) + max(xs)) / 2
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(cx, (lo + hi) / 2, 0), plane_no=(1, 0.18, 0))


def hull(name, joint, part, mats=('rust', 'graphite'), xr=None, cham=0.08, inset=0.05, lift=0.03, mirror=False, plan=None, step=0.42, inner=None):
    o = OUTL[part]
    front = o['front']
    if mirror:
        front = [[-x, y] for x, y in front]
    xs = [p[0] for p in front]
    lo, hi = (min(xs) - 0.1, max(xs) + 0.1) if xr is None else xr
    zs = [p[0] for p in o['side']]
    bms = [prism(front, min(zs) - 0.1, max(zs) + 0.1, 'z'), prism(o['side'], lo, hi, 'x')]
    if plan:
        ys = [p[1] for p in front]
        bms.append(prism(plan, min(ys) - 0.1, max(ys) + 0.1, 'y'))
    bm = intersect(bms)
    if step:
        cut(bm, step)
    # (the chamfers are the dark under-structure between the plates; the big faces lift off it as plates)
    es = [e for e in bm.edges if e.is_manifold and e.calc_face_angle(0) > 0.5]
    if es:
        r = bmesh.ops.bevel(bm, geom=es, offset=cham, offset_type='OFFSET', segments=1, affect='EDGES', clamp_overlap=True, profile=0.5)
        for f in r['faces']:
            f.material_index = 1
    if inner:
        # (the sides facing the body's middle are its dark machinery, as on the sheet; the plates armour the outside)
        iv = Vector(inner).normalized()
        for f in bm.faces:
            if f.normal.dot(iv) > 0.55:
                f.material_index = 1
    fs = [f for f in bm.faces if f.material_index == 0 and f.calc_area() > 0.012]
    if fs:
        r = bmesh.ops.inset_individual(bm, faces=fs, thickness=inset, depth=lift, use_even_offset=True)
        for f in r['faces']:
            f.material_index = 1
    return new_obj(name, bm, joint, mats)


def octagon(cx, cz, hx, hz, cut=0.35):
    c = min(hx, hz) * cut
    return [(cx - hx + c, cz - hz), (cx + hx - c, cz - hz), (cx + hx, cz - hz + c), (cx + hx, cz + hz - c), (cx + hx - c, cz + hz), (cx - hx + c, cz + hz), (cx - hx, cz + hz - c), (cx - hx, cz - hz + c)]


# --------------------------------------------------------------------------------------------- simple solids
def block(name, joint, mn, size, at, rot=(0, 0, 0), cham=0.03):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    chamfer(bm, cham)
    bm.transform(Matrix.Translation(Vector(at)) @ euler_xyz(rot))
    return new_obj(name, bm, joint, [mn])


def ball(name, joint, mn, r, at, seg=8):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(4, seg // 2 + 1), radius=r)
    bm.transform(Matrix.Translation(Vector(at)))
    return new_obj(name, bm, joint, [mn])


def tube(name, joint, mn, r, a, b, seg=8, r2=None):
    """A shaft from point a to point b."""
    a, b = Vector(a), Vector(b)
    d = b - a
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=d.length)
    # (create_cone runs along z: turn z onto the shaft, centre it between a and b)
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    bm.transform(Matrix.Translation((a + b) / 2) @ q.to_matrix().to_4x4())
    return new_obj(name, bm, joint, [mn])


# ---------------------------------------------------------------------------------------- projected plates
BVH = {}


def bvh_of(ob):
    if ob.name not in BVH:
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        BVH[ob.name] = BVHTree.FromBMesh(bm)
        bm.free()
    return BVH[ob.name]


def project(targets, x, y, side=1, axis='z'):
    """Where a ray from the front (side 1) or the back (-1) along `axis` first meets the targets: (point, normal)."""
    best = None
    for ob in targets:
        o = Vector((x, y, side * 9)) if axis == 'z' else Vector((side * 9, y, x))
        d = Vector((0, 0, -side)) if axis == 'z' else Vector((-side, 0, 0))
        hit = bvh_of(ob).ray_cast(o, d)
        if hit[0] is not None and (best is None or hit[3] < best[2]):
            best = (hit[0], hit[1], hit[3])
    return best


def decal(name, joint, mn, poly, targets, side=1, lift=0.02, thick=0.03, axis='z', sub=3):
    """A plate lying on the targets' surface: `poly` (u, y) seen along `axis`, each point dropped onto the surface,
    pushed out `lift`, `thick` deep (the stripes, the number plates, the back's plates)."""
    pts = []
    n = len(poly)
    for i in range(n):
        a, b = poly[i], poly[(i + 1) % n]
        for k in range(sub):
            t = k / sub
            pts.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    pts = ccw(pts) if side * (1 if axis == 'z' else -1) > 0 else list(reversed(ccw(pts)))
    bm = bmesh.new()
    top, bot = [], []
    for u, y in pts:
        h = project(targets, u, y, side, axis)
        if h is None:
            bm.free()
            return None
        p, nrm = h[0], h[1]
        top.append(bm.verts.new(p + nrm * lift))
        bot.append(bm.verts.new(p - nrm * thick))
    bm.faces.new(top)
    bm.faces.new(list(reversed(bot)))
    for i in range(len(pts)):
        j = (i + 1) % len(pts)
        bm.faces.new((bot[i], bot[j], top[j], top[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return new_obj(name, bm, joint, [mn])


def mirror_obj(ob, name=None, joint=None):
    me = ob.data.copy()
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.transform(Matrix.Scale(-1, 4, Vector((1, 0, 0))))
    bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    o2 = bpy.data.objects.new(name or (ob.name[:-1] + 'R' if ob.name.endswith('L') else ob.name + '_R'), me)
    o2['joint'] = joint or (ob['joint'][:-1] + 'R' if ob['joint'].endswith('L') else ob['joint'])
    COL.objects.link(o2)
    return o2


# ---------------------------------------------------------------------------------------------------- the build
def build():
    global COL
    # (a fresh Blender's default cube would stand in the review renders)
    cube = bpy.data.objects.get('Cube')
    if cube and cube.type == 'MESH' and len(cube.data.vertices) == 8:
        bpy.data.objects.remove(cube)
    COL = bpy.data.collections.get('Hauler')
    if COL:
        for ob in list(COL.objects):
            bpy.data.objects.remove(ob)
    else:
        COL = bpy.data.collections.new('Hauler')
        bpy.context.scene.collection.children.link(COL)
    BVH.clear()
    _W.clear()
    L = []  # the left side's limb pieces, mirrored at the end

    # ---- the head: the narrow helmet, the swept blade crests (both from the sheet's outlines), the eyes
    head = hull('head', 'head', 'head', cham=0.04, inset=0.025, lift=0.012, step=0)
    for sx in (-1, 1):
        # the eye slits: low, slanting DOWN to the middle, in the dark mask
        p = project([head], sx * 0.12, 5.73, 1)
        z = p[0].z if p else 0.6
        block('eye_%d' % sx, 'visor', 'lamp', (0.2, 0.05, 0.05), (sx * 0.12, 5.73, z + 0.01), (0, 0, sx * 0.4), 0.01)
    decal('mask', 'head', 'dark', [(-0.14, 5.82), (0.14, 5.82), (0.1, 5.64), (0, 5.52), (-0.1, 5.64)], [head], 1, 0.004, 0.02)

    # ---- the chest: its hull, the pectoral plates over it, the stripe, the number plate, the collar, the back's V
    chest = hull('chest', 'waist', 'chest', cham=0.1, step=0.3)
    decal('stripe', 'waist', 'yellow', [(0.46, 5.16), (0.72, 5.16), (0.3, 4.64), (0.06, 4.64)], [chest], 1, 0.03, 0.02)
    decal('plate', 'waist', 'dark', [(-0.86, 4.98), (-0.1, 4.98), (-0.1, 4.74), (-0.86, 4.74)], [chest], 1, 0.03, 0.02)
    for i in range(4):
        decal('plate_n%d' % i, 'waist', 'yellow', [(-0.76 + i * 0.16, 4.92), (-0.66 + i * 0.16, 4.92), (-0.66 + i * 0.16, 4.8), (-0.76 + i * 0.16, 4.8)], [chest], 1, 0.045, 0.01, sub=1)
    tube('collar', 'waist', 'graphite', 0.3, (0, 5.18, -0.05), (0, 5.44, -0.05), 8, 0.22)
    # the back: two broad plates meeting in a V down the spine (the sheet's rear), the spine's ridge between them
    for sx in (-1, 1):
        decal('back_%d' % sx, 'waist', 'rust', [(sx * 0.08, 5.3), (sx * 1.0, 5.22), (sx * 0.9, 4.72), (sx * 0.12, 4.3)], [chest], -1, 0.05, 0.04)
    decal('back_spine', 'waist', 'graphite', [(-0.07, 5.4), (0.07, 5.4), (0.06, 4.3), (-0.06, 4.3)], [chest], -1, 0.09, 0.03, sub=4)

    # ---- the ribcage: a dark spine, thin chevron ribs narrowing down to the waist (open between them)
    tube('spine', 'waist', 'graphite', 0.16, (0, 3.95, -0.16), (0, 4.75, -0.16), 8)
    for i in range(5):
        y = 4.55 - i * 0.13
        w = 0.72 - i * 0.055
        chev = [(-w, y + 0.03), (0, y - 0.07), (w, y + 0.03), (w - 0.02, y + 0.09), (0, y - 0.01), (-w + 0.02, y + 0.09)]
        plan = octagon(0, 0.14, w + 0.02, 0.5 - i * 0.02, 0.5)
        bm = intersect([prism(chev, -0.4, 0.7, 'z'), prism(plan, y - 0.2, y + 0.2, 'y')])
        chamfer(bm, 0.015)
        new_obj('rib%d' % i, bm, 'waist', ['rust'])

    # ---- the pelvis: its hull (the codpiece's point), the belt
    pelvis = hull('pelvis', 'hips', 'pelvis', cham=0.08, step=0, inner=(0, -1, 0))
    tube('belt', 'hips', 'graphite', 0.45, (0, 3.9, -0.02), (0, 4.04, -0.02), 8, 0.4)

    # ---- the left arm: the pauldron, the upper arm, the gauntlet, the fist; the joints between them
    L.append(hull('padL', 'padL', 'pad', cham=0.08, step=0.3, inner=(-1, -0.6, 0)))
    L.append(hull('upperarmL', 'shL', 'upperarm', cham=0.07, step=0, inner=(-1, 0, -0.5), plan=octagon(1.36, -0.1, 0.24, 0.24)))
    L.append(hull('forearmL', 'elL', 'forearm', cham=0.08, step=0.3, inner=(-1, 0, 0)))
    L.append(hull('fistL', 'fistL', 'fist', cham=0.04, inset=0.02, lift=0.01, step=0))
    sh = world('shL').translation
    el = world('elL').translation
    wr = world('fistL').translation
    L.append(ball('shoulderL', 'shL', 'graphite', 0.24, sh))
    L.append(ball('elbowL', 'elL', 'graphite', 0.17, el))
    L.append(ball('wristL', 'fistL', 'graphite', 0.12, wr))
    L.append(decal('armMarkL', 'elL', 'yellow', [(0.02, 4.2), (0.1, 4.2), (0.1, 3.9), (0.02, 3.9)], [L[2]], 1, 0.02, 0.01, axis='x', sub=1))

    # ---- the left leg: the thigh (its shield), the knee, the shin, the boot and its heel thruster
    thigh = hull('thighL', 'hipL', 'thigh', cham=0.1, step=0.36, inner=(-1, 0, -0.3))
    L.append(thigh)
    L.append(hull('shinL', 'knL', 'shin', cham=0.09, step=0.36, inner=(-1, 0, -0.6)))
    boot = hull('bootL', 'anL', 'boot', cham=0.07, step=0.3)
    L.append(boot)
    hp, kn, an = world('hipL').translation, world('knL').translation, world('anL').translation
    L.append(ball('hipBallL', 'hipL', 'graphite', 0.24, hp))
    L.append(ball('kneeL', 'knL', 'graphite', 0.2, kn))
    L.append(ball('ankleL', 'anL', 'graphite', 0.16, an))
    L.append(tube('thrusterL', 'anL', 'graphite', 0.13, (an.x, 0.26, -0.36), (an.x, 0.26, -0.58), 10))
    L.append(tube('burnL', 'anL', 'burn', 0.09, (an.x, 0.26, -0.585), (an.x, 0.26, -0.6), 10))
    # the stripe down the left thigh's outer shield (the sheet's)
    L.append(decal('thighStripeL', 'hipL', 'yellow', [(0.62, 3.45), (0.74, 3.45), (0.78, 2.8), (0.66, 2.8)], [thigh], 1, 0.03, 0.02))

    for ob in L:
        if ob is not None:
            mirror_obj(ob)
    # the right thigh's broad stripe and its marked plate (the sheet's: the right side carries the big one)
    tr = bpy.data.objects.get('thighR')
    if tr:
        decal('thighStripeR', 'hipR', 'yellow', [(-0.82, 3.5), (-0.62, 3.5), (-0.4, 2.62), (-0.6, 2.62)], [tr], 1, 0.035, 0.02)
        decal('thighPlateR', 'hipR', 'dark', [(-0.62, 2.95), (-0.3, 2.95), (-0.3, 2.75), (-0.62, 2.75)], [tr], 1, 0.035, 0.02)
    return COL


# --------------------------------------------------------------------------------------------- review renders
def look(cam, at, frm):
    f = (Vector(at) - Vector(frm)).normalized()
    r = f.cross(Vector((0, 1, 0))).normalized()
    u = r.cross(f)
    m = Matrix((r, u, -f)).transposed().to_4x4()
    m.translation = Vector(frm)
    cam.matrix_world = m


def render(outdir):
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.display.shading.light = 'MATCAP'
    sc.display.shading.studio_light = 'metal_anisotropic.exr' if 'metal_anisotropic.exr' in [l.name for l in bpy.context.preferences.studio_lights] else sc.display.shading.studio_light
    sc.display.shading.color_type = 'MATERIAL'
    sc.display.shading.show_cavity = True
    sc.display.shading.show_shadows = False
    sc.render.resolution_x = sc.render.resolution_y = 500
    sc.render.film_transparent = False
    sc.world = sc.world or bpy.data.worlds.new('W')
    cam = bpy.data.objects.get('hv_cam')
    if not cam:
        cam = bpy.data.objects.new('hv_cam', bpy.data.cameras.new('hv_cam'))
        sc.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 7.0
    sc.camera = cam
    os.makedirs(outdir, exist_ok=True)
    for nm, frm in (('front', (0, 3.15, 20)), ('side', (20, 3.15, 0)), ('back', (0, 3.15, -20)), ('q34', (14, 5.5, 14))):
        look(cam, (0, 3.15, 0), frm)
        sc.render.filepath = os.path.join(outdir, nm + '.png')
        bpy.ops.render.render(write_still=True)


# ------------------------------------------------------------------------------------------------------- export
def export_js(path):
    import base64
    import struct
    dg = bpy.context.evaluated_depsgraph_get()
    parts = {}
    for ob in COL.objects:
        j = ob.get('joint')
        if not j:
            continue
        inv = world(j).inverted()
        ev = ob.evaluated_get(dg)
        me = ev.to_mesh()
        bm = bmesh.new()
        bm.from_mesh(me)
        ev.to_mesh_clear()
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
        mats = [m.get('gameMat', 'rust') if m else 'rust' for m in ob.data.materials] or ['rust']
        for f in bm.faces:
            mn = mats[min(f.material_index, len(mats) - 1)]
            vs, ts = parts.setdefault((j, mn), [[], []])
            base = len(vs)
            for v in f.verts:
                p = inv @ (ob.matrix_world @ v.co)
                vs.append((p.x, p.y, p.z))
            ts.append((base, base + 1, base + 2))
        bm.free()
    lines, tv, tt = [], 0, 0
    for (j, mn), (vs, ts) in sorted(parts.items()):
        # (weld the shared corners back: the game computes flat normals per triangle)
        key, uv, idx = {}, [], []
        for t in ts:
            for i in t:
                k = tuple(round(c, 4) for c in vs[i])
                if k not in key:
                    key[k] = len(uv)
                    uv.append(k)
                idx.append(key[k])
        tv += len(uv)
        tt += len(idx) // 3
        p = base64.b64encode(struct.pack('<%df' % (len(uv) * 3), *[c for v in uv for c in v])).decode('ascii')
        i = base64.b64encode(struct.pack('<%dH' % len(idx), *idx)).decode('ascii')
        lines.append(f"  '{j}.{mn}': {{ joint: '{j}', mat: '{mn}', n: {len(uv)}, p: '{p}', i: '{i}' }},")
    pose = {k: {'p': [round(c, 4) for c in v['p']], 'r': [round(c, 4) for c in v['r']]} for k, v in POSE.items() if not v.get('fixed')}
    head = [
        f'// GENERATED by scripts/blender/build-hauler-model.mjs (scripts/blender/hauler_robot.py, Blender {bpy.app.version_string}). Do not edit.',
        "// The Hauler's robot modelled from scratch after the owner's sheet (ADR-hauler-sheet-body): per joint and material,",
        "// n vertices; base64 little-endian p = Float32 positions (model units, the joint's space), i = Uint16 triangles.",
        '// Hung on the rig by hauler/body.js modelArmour(); HAULER_MODEL_POSE is the rest pose it was modelled in (fold.js).',
        'export const HAULER_MODEL_POSE = ' + json.dumps(pose, separators=(', ', ': ')) + ';',
        'export const HAULER_MODEL_PARTS = {',
    ]
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write('\n'.join(head + lines + ['};', '']))
    print(f'HAULER_PARTS: {len(parts)} parts, {tv} vertices, {tt} triangles -> {path}')
    return {'parts': len(parts), 'verts': tv, 'tris': tt}


RESULT = {}
build()
if arg('--render'):
    render(arg('--render'))
if arg('--js'):
    RESULT = export_js(arg('--js'))
if arg('--blend'):
    bpy.ops.wm.save_as_mainfile(filepath=arg('--blend'), compress=True)
