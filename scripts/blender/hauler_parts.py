# Run by scripts/blender/build-hauler-parts.mjs inside a headless Blender:
#   blender --background --factory-startup --python hauler_parts.py -- <out haulerParts.js>
#
# Sculpts the Hauler's robot armour after the owner's sheet (docs/art/hauler-pit-viper/turnarounds-v2/01-robot.png;
# ADR-hauler-sheet-body): layered, chamfered plates (bmesh bevel: the sheet's faceted edges) on every joint of the
# robot that wears armour (the pelvis, the torso, the pads, the upper arms, the forearms, the fists, the thighs, the
# shins with their knees, the feet). The kits (the vehicles' parts) and the back plates stay hauler/body.js's.
#
# Every piece is modelled in the space of the joint it hangs on, in MODEL units (hauler.js draws them at
# HAULER_SCALE): x = the robot's LEFT, y = up, z = the way it faces, as hauler/body.js. Each part is one joint and one
# material (parts.js HAULER_ART: rust, rustDark, graphite, dark, yellow, burn), written as positions + triangles;
# body.js computes the flat normals. Paired joints are written for the left side ('L', x > 0) and mirrored there.
import base64
import json
import math
import struct
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

argv = sys.argv[sys.argv.index('--') + 1:]
OUT = argv[0]
PI = math.pi
H = PI / 2

PARTS = {}  # (joint, mat) -> [verts list, tris list]


def put(joint, mat, bm):
    """Append a triangulated bmesh to the part (joint, mat)."""
    key = (joint, mat)
    vs, ts = PARTS.setdefault(key, [[], []])
    base = len(vs)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.verts.index_update()
    for v in bm.verts:
        vs.append((v.co.x, v.co.y, v.co.z))
    for f in bm.faces:
        ts.append(tuple(base + v.index for v in f.verts))
    bm.free()


def xform(at=(0, 0, 0), rot=(0, 0, 0), scale=None):
    m = Matrix.Translation(Vector(at)) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
    if scale:
        m = m @ Matrix.Diagonal(Vector((*scale, 1)))
    return m


def plate(joint, mat, outline, depth, at=(0, 0, 0), rot=(0, 0, 0), bevel=0.05, taper=1.0):
    """An armour plate: the outline (x, y, counter-clockwise) extruded `depth` along z (centred), its front face
    shrunk by `taper` (a plate that slopes in to its face), every edge chamfered `bevel`; then turned and placed."""
    bm = bmesh.new()
    n = len(outline)
    cx = sum(p[0] for p in outline) / n
    cy = sum(p[1] for p in outline) / n
    back = [bm.verts.new((x, y, -depth / 2)) for x, y in outline]
    front = [bm.verts.new((cx + (x - cx) * taper, cy + (y - cy) * taper, depth / 2)) for x, y in outline]
    bm.faces.new(list(reversed(back)))
    bm.faces.new(front)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((back[i], back[j], front[j], front[i]))
    bm.normal_update()
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, offset_type='OFFSET', segments=1, affect='EDGES', clamp_overlap=True, profile=0.5)
    bm.transform(xform(at, rot))
    put(joint, mat, bm)


def rect(w, h, cut=0.0, cx=0.0, cy=0.0):
    x, y, c = w / 2, h / 2, min(cut, w / 2 * 0.9, h / 2 * 0.9)
    if c <= 0:
        return [(cx - x, cy - y), (cx + x, cy - y), (cx + x, cy + y), (cx - x, cy + y)]
    return [(cx - x + c, cy - y), (cx + x - c, cy - y), (cx + x, cy - y + c), (cx + x, cy + y - c), (cx + x - c, cy + y), (cx - x + c, cy + y), (cx - x, cy + y - c), (cx - x, cy - y + c)]


def block(joint, mat, w, h, d, at=(0, 0, 0), rot=(0, 0, 0), cut=0.0, bevel=0.04, taper=1.0):
    plate(joint, mat, rect(w, h, cut), d, at, rot, bevel, taper)


def rod(joint, mat, r, y0, y1, at=(0, 0, 0), sides=8, rot=(0, 0, 0), bevel=0.02):
    """A shaft along y from y0 to y1 (an n-gon prism)."""
    pts = [(math.cos(TAU * i / sides) * r, math.sin(TAU * i / sides) * r) for i in range(sides)]
    plate(joint, mat, pts, y1 - y0, (at[0], at[1] + (y0 + y1) / 2, at[2]), (rot[0] - H, rot[1], rot[2]), bevel)


TAU = 2 * PI


def mirror_x(outline):
    return [(-x, y) for x, y in reversed(outline)]


# ------------------------------------------------------------------ the pelvis (hips): a pointed codpiece, the belt,
# the hip skirts
def pelvis():
    block('hips', 'graphite', 0.9, 0.5, 0.76, (0, 0, 0), cut=0.12)
    block('hips', 'graphite', 1.1, 0.2, 0.86, (0, 0.3, 0), cut=0.05)
    plate('hips', 'rust', [(-0.48, 0.28), (0.48, 0.28), (0.36, -0.18), (0, -0.6), (-0.36, -0.18)], 0.3, (0, -0.05, 0.36), (-0.12, 0, 0), 0.05, 0.86)
    plate('hips', 'rustDark', [(-0.28, 0.1), (0.28, 0.1), (0, -0.36)], 0.12, (0, -0.06, 0.53), (-0.12, 0, 0), 0.03)
    for sx in (-1, 1):
        # the hip skirt: two layered plates flaring out over the top of each thigh
        plate('hips', 'rust', [(-0.22, 0.32), (0.22, 0.32), (0.26, -0.3), (0, -0.46), (-0.2, -0.3)], 0.62, (sx * 0.56, -0.04, 0.0), (0, sx * H, -sx * 0.32), 0.05, 0.88)
        plate('hips', 'rustDark', [(-0.16, 0.2), (0.16, 0.2), (0.18, -0.24), (-0.14, -0.24)], 0.4, (sx * 0.5, -0.1, 0.0), (0, sx * H, -sx * 0.25), 0.04)
    plate('hips', 'rust', [(-0.46, 0.25), (0.46, 0.25), (0.32, -0.22), (-0.32, -0.22)], 0.26, (0, -0.02, -0.38), (0.14, 0, 0), 0.05, 0.88)


# ------------------------------------------------------------------ the torso (waist): the spine, six chevron ribs
# narrowing to the waist, the chest's layered pectoral plates (the stripe and the number plate), the collar, the back
def torso():
    rod('waist', 'graphite', 0.24, -0.05, 1.25, (0, 0, -0.1), 8)
    # (thin, with the dark spine showing between them: the sheet's open ribcage)
    for i in range(5):
        y = 0.12 + i * 0.2
        w = 0.24 + i * 0.06
        for sx in (-1, 1):
            plate('waist', 'rust', [(-w / 2, 0.04), (w / 2, 0.04), (w / 2 - 0.05, -0.04), (-w / 2 + 0.02, -0.04)], 0.36 + i * 0.04,
                  (sx * (w / 2 + 0.05), y, 0.12), (0.08, 0, sx * 0.2), 0.02, 0.9)
        plate('waist', 'rustDark', [(-0.09, 0.06), (0.09, 0.06), (0, -0.07)], 0.26, (0, y, 0.26), (0, 0, 0), 0.02)
    # the chest's core and its collar
    # (a V: broad under the collar, narrow where it meets the ribs)
    plate('waist', 'dark', [(-0.5, -0.62), (0.5, -0.62), (0.8, 0.0), (0.78, 0.6), (-0.78, 0.6), (-0.8, 0.0)], 1.0, (0, 1.7, -0.02), (0, 0, 0), 0.08)
    block('waist', 'graphite', 1.0, 0.26, 0.8, (0, 2.36, -0.02), cut=0.06)
    plate('waist', 'rust', [(-1.05, 0.12), (1.05, 0.12), (0.85, -0.12), (-0.85, -0.12)], 0.7, (0, 2.2, 0.08), (-0.25, 0, 0), 0.04, 0.9)
    # the pectorals: each side two layered plates sloping out from the sternum (the sheet's V chest)
    pec = [(0.06, 0.52), (1.05, 0.6), (1.22, 0.12), (0.8, -0.42), (0.16, -0.6)]
    pec_in = [(0.1, 0.36), (0.78, 0.42), (0.88, 0.05), (0.56, -0.3), (0.14, -0.42)]
    for sx in (-1, 1):
        o = pec if sx > 0 else mirror_x(pec)
        i2 = pec_in if sx > 0 else mirror_x(pec_in)
        plate('waist', 'rust', o, 0.3, (0, 1.72, 0.47), (-0.1, sx * 0.22, 0), 0.05, 0.92)
        plate('waist', 'rustDark', i2, 0.18, (sx * 0.02, 1.74, 0.62), (-0.1, sx * 0.22, 0), 0.03, 0.9)
        # the flank plates over the ribcage
        plate('waist', 'rust', [(-0.2, 0.42), (0.2, 0.5), (0.24, -0.4), (-0.18, -0.52)], 0.24, (sx * 1.08, 1.55, 0.0), (0, sx * H * 0.85, 0), 0.04, 0.9)
    # the sternum's point down the middle, over the top rib
    plate('waist', 'rust', [(-0.26, 0.2), (0.26, 0.2), (0, -0.42)], 0.32, (0, 1.12, 0.48), (-0.15, 0, 0), 0.04, 0.85)
    # the markings: the yellow stripe across the left pectoral, the number plate on the right
    plate('waist', 'yellow', [(-0.08, 0.5), (0.08, 0.5), (0.08, -0.5), (-0.08, -0.5)], 0.06, (0.6, 1.8, 0.8), (-0.12, 0.22, -0.48), 0.015)
    block('waist', 'dark', 0.62, 0.22, 0.05, (-0.52, 1.95, 0.8), (-0.12, -0.22, 0), bevel=0.015)
    for i in range(3):
        block('waist', 'yellow', 0.1, 0.12, 0.02, (-0.68 + i * 0.15, 1.95, 0.83), (-0.12, -0.22, 0), bevel=0.01)
    # the back: a broad armoured plate behind the shoulders, the spine's plates down it
    plate('waist', 'rust', [(-0.98, 0.45), (0.98, 0.45), (0.8, -0.2), (0.3, -0.62), (-0.3, -0.62), (-0.8, -0.2)], 0.3, (0, 1.85, -0.58), (0.08, 0, 0), 0.05, 0.9)
    for i in range(4):
        block('waist', 'rustDark', 0.34 - i * 0.04, 0.16, 0.18, (0, 1.2 - i * 0.24, -0.36), cut=0.04)


# ------------------------------------------------------------------ the arm: a layered pauldron (pad), a lean upper
# arm, an angular gauntlet flaring at the elbow, a blocky fist
def arm():
    j = 'padL'
    # three layered plates stepping down and out over the shoulder (the sheet's sloping pauldron), a spined edge
    plate(j, 'rust', [(-0.4, 0.2), (0.62, 0.12), (0.7, -0.14), (-0.36, -0.12)], 1.18, (0.18, 0.12, 0), (0, 0, -0.18), 0.06, 0.92)
    plate(j, 'rust', [(-0.3, 0.14), (0.42, 0.1), (0.48, -0.16), (-0.26, -0.12)], 1.04, (0.6, -0.12, 0.02), (0, 0, -0.62), 0.05, 0.92)
    plate(j, 'rustDark', [(-0.2, 0.1), (0.3, 0.06), (0.34, -0.12), (-0.18, -0.1)], 0.88, (0.86, -0.4, 0.02), (0, 0, -0.95), 0.04, 0.9)
    plate(j, 'rust', [(-0.06, 0.2), (0.06, 0.2), (0.08, -0.12), (-0.04, -0.12)], 0.9, (0.02, 0.32, -0.04), (0, 0, -0.1), 0.03)
    j = 'shL'
    rod(j, 'graphite', 0.17, -1.22, -0.1, (0, 0, 0), 8)
    plate(j, 'rust', [(-0.2, 0.36), (0.22, 0.36), (0.2, -0.34), (-0.16, -0.38)], 0.3, (0.06, -0.62, 0.1), (0, 0.3, 0), 0.04, 0.88)
    plate(j, 'rustDark', [(-0.12, 0.26), (0.12, 0.26), (0.1, -0.26), (-0.1, -0.26)], 0.2, (0.18, -0.56, -0.12), (0, 1.1, 0), 0.03)
    j = 'elL'
    block(j, 'graphite', 0.4, 0.4, 0.4, (0, 0, 0), cut=0.1)
    # the gauntlet: its outer plate flares into a fin at the elbow, a front plate, the inner plate
    plate(j, 'rust', [(0.1, 0.22), (0.34, 0.06), (0.3, -0.3), (0.24, -1.18), (-0.18, -1.18), (-0.24, -0.4), (-0.12, 0.1)], 0.58, (0.04, -0.06, 0), (0, H, 0), 0.05, 0.9)
    plate(j, 'rustDark', [(-0.06, 0.3), (0.1, 0.1), (0.1, -0.95), (-0.08, -1.0)], 0.18, (0.32, -0.15, 0), (0, H, 0.08), 0.03)
    plate(j, 'rust', [(-0.24, 0.0), (0.24, 0.0), (0.2, -0.9), (-0.2, -0.9)], 0.16, (0, -0.2, 0.28), (-0.05, 0, 0), 0.03, 0.88)
    plate(j, 'rustDark', [(-0.2, 0.0), (0.2, 0.0), (0.18, -0.85), (-0.18, -0.85)], 0.14, (0, -0.2, -0.28), (0.05, 0, 0), 0.03)
    j = 'fistL'
    block(j, 'graphite', 0.5, 0.44, 0.5, (0, -0.24, 0), cut=0.08)
    plate(j, 'rust', [(-0.24, 0.16), (0.24, 0.16), (0.22, -0.16), (-0.22, -0.16)], 0.12, (0, -0.2, -0.27), (0.1, 0, 0), 0.03)
    for i in range(4):
        block(j, 'graphite', 0.1, 0.16, 0.2, (-0.18 + i * 0.12, -0.46, 0.18), (0.3, 0, 0), cut=0.02, bevel=0.025)
        block(j, 'rust', 0.1, 0.06, 0.14, (-0.18 + i * 0.12, -0.34, 0.26), bevel=0.02)
    block(j, 'graphite', 0.12, 0.22, 0.14, (0.28, -0.3, 0.14), (0, 0, -0.4), bevel=0.025)


# ------------------------------------------------------------------ the leg: an armoured thigh (the right one marked),
# a pointed knee, a long tapering shin of layered plates, an armoured boot with its heel thruster
def leg(side):
    L = 'L' if side > 0 else 'R'
    j = 'hip' + L
    block(j, 'graphite', 0.56, 0.56, 0.56, (0, 0, 0), cut=0.12)
    rod(j, 'graphite', 0.22, -1.3, -0.2, (0, 0, 0), 8)
    # the thigh's armour: a big front plate tapering to the knee, the outer plate, the back plate
    thigh = [(-0.3, 0.02), (0.42, 0.12), (0.4, -0.7), (0.26, -1.12), (0.04, -1.28), (-0.28, -1.04)]
    plate(j, 'rust', thigh if side > 0 else mirror_x(thigh), 0.34, (0, -0.12, 0.17), (0.04, 0, 0), 0.05, 0.9)
    # the outer shield (the sheet's big thigh plate, standing out to the side and turned toward the front)
    plate(j, 'rust', [(-0.36, 0.12), (0.34, 0.04), (0.3, -0.9), (0.0, -1.14), (-0.3, -0.96)], 0.22, (side * 0.4, -0.3, 0.04), (0, side * H * 0.62, -side * 0.06), 0.05, 0.9)
    plate(j, 'rustDark', [(-0.24, 0.0), (0.24, 0.0), (0.2, -0.9), (-0.2, -0.9)], 0.22, (0, -0.2, -0.26), (-0.04, 0, 0), 0.04)
    if side < 0:
        # the right thigh's yellow stripe and its plate (the sheet's)
        plate(j, 'yellow', [(-0.09, 0.52), (0.09, 0.52), (0.09, -0.52), (-0.09, -0.52)], 0.05, (-0.06, -0.62, 0.36), (0, 0, 0.3), 0.015)
        plate(j, 'yellow', [(-0.08, 0.4), (0.08, 0.4), (0.08, -0.4), (-0.08, -0.4)], 0.04, (-0.5, -0.66, 0.2), (0, -H * 0.62, 0.3), 0.015)
        block(j, 'dark', 0.22, 0.16, 0.05, (0.12, -0.92, 0.35), bevel=0.012)
    j = 'kn' + L
    block(j, 'graphite', 0.48, 0.48, 0.48, (0, 0, 0), cut=0.12)
    rod(j, 'graphite', 0.22, -1.45, -0.2, (0, 0, -0.02), 8)
    # the pointed knee guard, then the shin: a long front plate tapering down, its two side plates, the calf
    plate(j, 'rust', [(0.0, 0.42), (0.4, 0.06), (0.3, -0.34), (-0.12, -0.3), (-0.2, 0.1)], 0.6, (0, 0.04, 0.3), (0, -H, 0), 0.05, 0.9)
    shin = [(-0.32, -0.18), (0.32, -0.18), (0.27, -1.36), (0.16, -1.5), (-0.16, -1.5), (-0.27, -1.36)]
    plate(j, 'rust', shin, 0.3, (0, -0.1, 0.2), (0.03, 0, 0), 0.05, 0.9)
    for sx in (-1, 1):
        plate(j, 'rust' if sx == side else 'rustDark', [(-0.24, -0.2), (0.24, -0.2), (0.2, -1.36), (-0.2, -1.36)], 0.12, (sx * 0.3, -0.1, -0.02), (0, sx * H, 0), 0.03, 0.92)
    plate(j, 'rustDark', [(-0.24, -0.1), (0.24, -0.1), (0.2, -1.2), (-0.2, -1.2)], 0.2, (0, -0.15, -0.3), (-0.04, 0, 0), 0.03)
    j = 'an' + L
    block(j, 'graphite', 0.44, 0.44, 0.44, (0, 0, 0), cut=0.1)
    # the boot: an instep plate sloping down to a pointed toe cap, the sole, the heel and its thruster
    plate(j, 'rust', [(-0.4, 0.0), (0.4, 0.0), (0.34, 0.7), (0.0, 0.92), (-0.34, 0.7)], 0.32, (0, -0.18, 0.08), (-H + 0.32, 0, 0), 0.05, 0.86)
    plate(j, 'rustDark', [(-0.42, -0.5), (0.42, -0.5), (0.4, 0.62), (0, 0.85), (-0.4, 0.62)], 0.16, (0, -0.36, 0.2), (-H, 0, 0), 0.04)
    block(j, 'rust', 0.6, 0.36, 0.34, (0, -0.2, -0.36), cut=0.08, bevel=0.04)
    rod(j, 'graphite', 0.24, -0.16, 0.16, (0, -0.14, -0.56), 10, (H, 0, 0))
    rod(j, 'burn', 0.17, -0.025, 0.025, (0, -0.14, -0.73), 10, (H, 0, 0), bevel=0.0)


pelvis()
torso()
arm()
leg(1)
leg(-1)

# ------------------------------------------------------------------ write
q = lambda f: struct.pack('<%df' % len(f), *f)
lines = []
tv = tt = 0
for (joint, mat), (vs, ts) in sorted(PARTS.items()):
    flat = [c for v in vs for c in v]
    idx = [i for t in ts for i in t]
    tv += len(vs)
    tt += len(ts)
    p = base64.b64encode(q(flat)).decode('ascii')
    i = base64.b64encode(struct.pack('<%dH' % len(idx), *idx)).decode('ascii')
    lines.append(f"  '{joint}.{mat}': {{ joint: '{joint}', mat: '{mat}', n: {len(vs)}, p: '{p}', i: '{i}' }},")
head = [
    f'// GENERATED by scripts/blender/build-hauler-parts.mjs (scripts/blender/hauler_parts.py, Blender {bpy.app.version_string}). Do not edit.',
    '// The Hauler\'s sculpted robot armour after the owner\'s sheet (ADR-hauler-sheet-body): per joint and material, n',
    '// vertices; base64 little-endian p = Float32 positions (model units, the joint\'s space), i = Uint16 triangles.',
    '// Decoded by hauler/body.js sheetArmour(). The paired joints are written for the left side and mirrored there.',
    'export const HAULER_PARTS = {',
]
with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
    fh.write('\n'.join(head + lines + ['};', '']))
print(f'HAULER_PARTS: {len(PARTS)} parts, {tv} vertices, {tt} triangles -> {OUT}')
