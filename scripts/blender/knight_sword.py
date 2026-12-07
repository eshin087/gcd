# Run by scripts/blender/build-knight-sword.mjs inside a headless Blender:
#   blender --background --factory-startup --python knight_sword.py -- <sword.glb> <out knightSword.js>
#
# The owner's knight sword (docs/art/tripo/gcdknightsword.glb, 2026-12-07: "i created a new sword model
# gcdknightsword.glb. lets test this out with the production model"): one textured mesh, 1 unit long along glTF +Y
# (Blender +Z), the pommel at 0 and the point at 1, the blade's width on X and its flats facing +-Y. Laid in the game's
# sword space (gear/wanderer.js SWORD_DIMS: the origin at the grip's centre, the blade along +Z, width on X, flats +-Y),
# in model units: gear/knightSword.js scales it so its point meets the drawn point (DIM.drawnTip), so the hit reach and
# the trail keep the game's numbers.
# Its parts by where they are on the sword and by the texture's colour:
#   blade   the crystal's flats            (M.blade)     past the guard, faces turned to +-Y
#   edge    the crystal's edges            (M.bladeTip)  past the guard, faces turned to +-X
#   gem     the blue crystal in the guard  (M.bladeTip)  in the guard, blue
#   grip    the black grip                 (M.leather)   between the guard and the pommel, dark
#   guard   the silver guard, bands, pommel (M.trim)
# The texture's tone is each part's ink-line field (aPart), as tripo_hero.py does.
import base64
import struct
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
GLB, OUT = argv[0], argv[1]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
o = next(x for x in bpy.data.objects if x.type == 'MESH')
MW = o.matrix_world.copy()
bm = bmesh.new()
bm.from_mesh(o.data)
bmesh.ops.triangulate(bm, faces=bm.faces[:])
bm.faces.ensure_lookup_table()
bm.verts.ensure_lookup_table()
uvl = bm.loops.layers.uv.active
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
    for a, b, d in BARY:
        u = a * uv3[0].x + b * uv3[1].x + d * uv3[2].x
        v = a * uv3[0].y + b * uv3[1].y + d * uv3[2].y
        c += TEX[min(S - 1, max(0, int((v % 1.0) * S))), min(S - 1, max(0, int((u % 1.0) * S)))]
    COL[f.index] = c / len(BARY)

W = [MW @ v.co for v in bm.verts]
Z0 = min(w.z for w in W)
TIP = max(w.z for w in W) - Z0
L = lambda w: w.z - Z0  # along the sword, model units from the pommel's end


def width_at(z0, z1):
    s = [w for w in W if z0 <= L(w) < z1]
    return (max(w.x for w in s) - min(w.x for w in s)) if s else 0.0


# where the parts meet, measured along the sword (a 1 cm scan): the guard is where it first runs wider than 6 cm above
# the grip; the blade starts where the guard's last wide slice ends; the pommel's cage ends where the narrow grip starts
scan = [(i * 0.01, width_at(i * 0.01, i * 0.01 + 0.01)) for i in range(int(TIP / 0.01))]
GUARD_LO = next(z for z, w in scan if z > 0.12 and w > 0.06)
BLADE_LO = next(z for z, w in scan if z > GUARD_LO + 0.05 and w < 0.09) + 0.01
POMMEL_HI = next(z for z, w in scan if z > 0.04 and w < 0.045)
grip = [w for w in W if POMMEL_HI + 0.01 < L(w) < GUARD_LO - 0.01]
AX = (min(w.x for w in grip) + max(w.x for w in grip)) / 2
AY = (min(w.y for w in grip) + max(w.y for w in grip)) / 2
GRIP_C = (POMMEL_HI + GUARD_LO) / 2
print(f'pommel to {POMMEL_HI:.3f}, guard from {GUARD_LO:.3f}, blade from {BLADE_LO:.3f}, point at {TIP:.3f}; '
      f'grip centre {GRIP_C:.3f}, axis x {AX:+.4f} y {AY:+.4f}')
# sword space, model units: Blender's axes as they are (x across the blade, y through the flats, z along it; a turn, not
# a mirror, so the faces keep their winding)
SW = lambda w: Vector((w.x - AX, w.y - AY, L(w) - GRIP_C))


def part_of(f):
    c = sum((W[v.index] for v in f.verts), Vector()) / 3
    z = L(c)
    r, g, b, _ = COL[f.index]
    lum = 0.3 * r + 0.59 * g + 0.11 * b
    if z >= BLADE_LO:
        n = (MW.to_3x3() @ f.normal).normalized()
        return 'edge' if abs(n.x) > abs(n.y) else 'blade'
    if GUARD_LO - 0.02 <= z < BLADE_LO and b > r * 1.25 and b > 0.3:
        return 'gem'
    if POMMEL_HI <= z < GUARD_LO and lum < 0.3:
        return 'grip'
    return 'guard'


groups = {}
for f in bm.faces:
    groups.setdefault(part_of(f), []).append(f)

lum_of = lambda f: 0.3 * COL[f.index][0] + 0.59 * COL[f.index][1] + 0.11 * COL[f.index][2]


def q16(vals):
    return struct.pack(f'<{len(vals)}h', *(max(-32767, min(32767, round(x * 8192))) for x in vals))


b64 = lambda b: base64.b64encode(b).decode('ascii')
NRM = lambda n: Vector((n.x, n.y, n.z))
PARTS = {}
for name, faces in sorted(groups.items()):
    ls = [lum_of(f) for f in faces]
    med = float(np.median(ls))
    spread = max(0.02, float(np.percentile(ls, 80) - np.percentile(ls, 20)))
    vid = {}
    P, N, UV, K, I = [], [], [], [], []
    for f in faces:
        kf = max(0.0, min(0.9, 0.45 + 0.45 * (lum_of(f) - med) / spread))
        fn = NRM((MW.to_3x3() @ f.normal).normalized())
        for v in f.verts:
            key = (v.index, round(kf, 1))
            if key not in vid:
                vid[key] = len(P) // 3
                p = SW(W[v.index])
                n = (NRM((MW.to_3x3() @ v.normal).normalized()) * 0.6 + fn * 0.4).normalized()
                P += [p.x, p.y, p.z]
                N += [n.x, n.y, n.z]
                UV += [p.x, p.z]
                K.append(kf)
            I.append(vid[key])
    n = len(P) // 3
    PARTS[name] = {
        'n': n,
        'p': b64(q16(P)),
        'nrm': b64(struct.pack(f'<{len(N)}b', *(max(-127, min(127, round(x * 127))) for x in N))),
        'uv': b64(q16(UV)),
        'k': b64(struct.pack(f'<{n}B', *(max(0, min(200, round(x * 200))) for x in K))),
        'i': b64(struct.pack(f'<{len(I)}H', *I)),
        'tris': len(I) // 3,
    }
    print(f'{name}: {len(faces)} tris, {n} verts')

gem = [W[v.index] for f in groups.get('gem', []) for v in f.verts]
GEM = SW(sum(gem, Vector()) / len(gem)) if gem else Vector((0, 0, (GUARD_LO + BLADE_LO) / 2 - GRIP_C))
lines = [
    '// GENERATED by scripts/blender/build-knight-sword.mjs (scripts/blender/knight_sword.py) from the owner\'s knight sword,',
    '// docs/art/tripo/gcdknightsword.glb (not committed). Do not edit by hand.',
    '// Sword space in the model\'s units: the origin at the grip\'s centre, the blade along +Z, its width on X, its flats +-Y.',
    '// gear/knightSword.js scales it by DIM.drawnTip / KNIGHT_SWORD.tip.',
    f'export const KNIGHT_SWORD = Object.freeze({{ tip: {TIP - GRIP_C:.4f}, guard: {GUARD_LO - GRIP_C:.4f}, blade: {BLADE_LO - GRIP_C:.4f}, '
    f'pommel: {-GRIP_C:.4f}, pommelTop: {POMMEL_HI - GRIP_C:.4f}, gem: [{GEM.x:.4f}, {GEM.y:.4f}, {GEM.z:.4f}] }});',
    'export const KNIGHT_SWORD_PARTS = Object.freeze({',
]
for k, v in PARTS.items():
    lines.append(f"  {k}: {{ n: {v['n']}, tris: {v['tris']}, p: '{v['p']}', nrm: '{v['nrm']}', uv: '{v['uv']}', k: '{v['k']}', i: '{v['i']}' }},")
lines.append('});')
with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
    fh.write('\n'.join(lines) + '\n')
print('wrote', OUT)
