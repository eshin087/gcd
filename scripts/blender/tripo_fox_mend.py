# Run by tripo_fox.py (`node scripts/blender/build-tripo-fox.mjs --mend`), at the end of its section 5 and in its place from
# there on: it writes src/entities/enemies/thousandFox/tripoMend.js and leaves tripoParts.js alone.
#
# WHAT IT MENDS (the drawn body's, `?anatomy=poses`; thousandFox/tripo.js hangs it):
#   his hands   the cut left each hand whole with its forearm, its fingers as flat as the clip's frame has them, and the four
#               finger ends (further than 0.1 m from the forearm's line: the rule meant for the scarf's tails) on the hips. Here
#               each hand is one piece of its own on a wrist, in four shapes made with the model's own finger bones and
#               weights: `open` (the hand that asks him in), `paw` (loose), `claw` and `fist`.
#   the charm   on a tail of his scarf (the tails are cut out for two on springs) stayed in the air behind his hip, and swung
#               with his right arm, twice (on two tweens): it hangs on the tail that took that one's place (gear.js backTripo).
#               The one at the front of his belt hung twice from his left thigh: once.
#   the scraps  a few triangles of the tails' that were left when they were cut: a spike in the air behind him: gone.
# TRIPO_DROP: which triangles of which TRIPO_PARTS these stand in for (their numbers there), so a rig can show either.

SHAPES = {  # each finger: degrees at its three joints from the line of the palm, and spread; the thumb's three bones: about the palm's line, its normal, the fingers' hinge
    'open': {'Index': (6, 14, 8, 5), 'Middle': (10, 20, 12, 1), 'Ring': (16, 26, 15, -4), 'Pinky': (22, 30, 18, -10), 'Thumb': ((0, -14, -4), (0, 0, 0), (0, 0, 6))},
    'paw': {'Index': (18, 26, 16, 2), 'Middle': (26, 33, 20, 0), 'Ring': (34, 38, 22, -2), 'Pinky': (40, 40, 24, -5), 'Thumb': ((0, -4, 0), (0, 0, 10), (0, 0, 15))},
    'claw': {'Index': (-8, 60, 46, 9), 'Middle': (-6, 60, 46, 2), 'Ring': (-4, 60, 46, -5), 'Pinky': (-2, 60, 46, -13), 'Thumb': ((0, -16, 0), (0, 0, 12), (0, 0, 46))},
    'fist': {'Index': (78, 95, 55, 0), 'Middle': (82, 98, 55, 0), 'Ring': (86, 98, 55, 0), 'Pinky': (88, 95, 50, 0), 'Thumb': ((0, 10, 22), (0, 45, 0), (0, 45, -35))},
}
FINGERS = ('Index', 'Middle', 'Ring', 'Pinky')
SIDES = {'R': 'Right', 'L': 'Left'}
TOG = lambda c: Vector((c.x, c.z, -c.y))

# ---------------------------------------------------------------- which faces
HAND_G = {s: {i for i, n in enumerate(names) if n.split(':')[-1].startswith(SIDES[s] + 'Hand')} for s in SIDES}


def hand_faces(s):
    out = []
    for f in bm.faces:
        if f.index in TAILS or FJ[f.index] != f'fore{s}':
            continue
        if sum(w for v in f.verts for gi, w in v[dl].items() if gi in HAND_G[s]) / 3 <= 0.5:
            continue
        if mat_of(f, sum((P[v.index] for v in f.verts), Vector()) / 3, f'fore{s}') == 'skin':
            out.append(f)
    return out


# (the mesh in pieces that touch: by where the corners are, its texture's seams have two)
_par = {}


def _find(a):
    while _par[a] != a:
        _par[a] = _par[_par[a]]
        a = _par[a]
    return a


_at = lambda v: tuple(round(c * 3000) for c in P[v.index])
for f in bm.faces:
    ks = [_at(v) for v in f.verts]
    for k_ in ks:
        _par.setdefault(k_, k_)
    _par[_find(ks[1])] = _find(ks[0])
    _par[_find(ks[2])] = _find(ks[0])
_isl = {}
for f in bm.faces:
    _isl.setdefault(_find(_at(f.verts[0])), []).append(f)
back, front, scraps = set(), set(), set()  # the two charms, with their cords and knots; what is left of the tails
for fs in _isl.values():
    if len(fs) > 400:
        continue
    if any(f.index in TAILS for f in fs):
        scraps.update(f.index for f in fs if f.index not in TAILS)
        continue
    ps = [P[v.index] for f in fs for v in f.verts]
    lo = [min(p[i] for p in ps) for i in range(3)]
    hi = [max(p[i] for p in ps) for i in range(3)]
    if hi[0] < -0.12 and hi[1] < 1.0 and hi[2] < -0.1:
        back.update(f.index for f in fs)
    elif lo[0] > 0.05 and hi[0] < 0.16 and hi[1] < 1.0 and lo[2] > 0.05:
        front.update(f.index for f in fs)
HF = {s: hand_faces(s) for s in SIDES}
HANDS_ = {f.index for s in SIDES for f in HF[s]}
print(f"mend: hands {len(HF['R'])} + {len(HF['L'])} faces, charms back {len(back)} front {len(front)}, scraps {len(scraps)}")

# ---------------------------------------------------------------- what they stand in for
DROP = {}
for (key, mat), faces in sorted(groups.items()):
    out = []
    for i, (f, inset) in enumerate(faces):
        if f.index in HANDS_ or f.index in back or f.index in scraps or (f.index in front and key == 'tw1_pelvis_thighL'):
            out.append(i)
    if out:
        DROP[f'{key}.{mat}'] = out
        print(f'  of {key}.{mat}: {len(out)} of {len(faces)}')

# ---------------------------------------------------------------- the hands, posed by their own bones
ARM3 = AW.to_3x3().normalized()


def hand_pose(s, S):
    """matrix_basis of each finger bone of hand `s` in shape `S`."""
    h = lambda n: bone[f'{SIDES[s]}Hand{n}'].head_local.copy()
    w = h('')
    n = (h('Index1') - w).cross(h('Pinky1') - w).normalized()  # out of the palm
    if (TOG(ARM3 @ n).x > 0) != (s == 'R'):
        n.negate()
    palm = sum((h(f + '1') for f in FINGERS), Vector()) / 4 - w
    palm = (palm - n * palm.dot(n)).normalized()
    hinge = palm.cross(n).normalized()
    sg = 1 if s == 'R' else -1
    out = {}

    def turn(name, q):
        r = bone[name].matrix_local.to_quaternion()
        out[name] = (r.inverted() @ q @ r).to_matrix().to_4x4()

    for f in FINGERS:
        pts = [h(f + str(i)) for i in (1, 2, 3, 4)]
        a, want, was = S[f], 0.0, 0.0
        for i in range(3):
            d = (pts[i + 1] - pts[i]).normalized()
            want += a[i]
            go = want - math.degrees(math.atan2(d.dot(n), d.dot(palm)))
            q = Quaternion(hinge, math.radians(go - was))
            was = go
            turn(f'{SIDES[s]}Hand{f}{i + 1}', Quaternion(n, math.radians(a[3] * sg)) @ q if i == 0 else q)
    for i, (a, b, c) in enumerate(S['Thumb']):
        turn(f'{SIDES[s]}HandThumb{i + 1}', Quaternion(n, math.radians(b * sg)) @ Quaternion(palm, math.radians(a * sg)) @ Quaternion(hinge, math.radians(c)))
    return out


def posed(s, S):
    """Every corner of the model with hand `s` in shape `S` (game metres)."""
    B = hand_pose(s, S)
    for n, pb in pb_of.items():
        pb.matrix_basis = B.get(n, Matrix.Identity(4))
    bpy.context.view_layer.update()
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    out = [G(MW @ v.co) for v in e.data.vertices]
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()
    return out


tone = lambda f, mat: max(0.0, min(0.9, 0.45 - 0.45 * (0.3 * COL[f.index][0] + 0.59 * COL[f.index][1] + 0.11 * COL[f.index][2] - med[mat]) / spread[mat]))
pack_n = lambda N: b64(struct.pack(f'<{len(N)}b', *(max(-127, min(127, round(x * 127))) for x in N)))
pack_k = lambda K_: b64(struct.pack(f'<{len(K_)}B', *(max(0, min(200, round(x * 200))) for x in K_)))
pack_i = lambda I_: b64(struct.pack(f'<{len(I_)}H', *I_))
HAND = {}
for s in SIDES:
    j = f'fore{s}'
    vid, faces, tn = {}, [], {}
    for f in HF[s]:
        for v in f.verts:
            vid.setdefault(v.index, len(vid))
            tn.setdefault(v.index, []).append(tone(f, 'skin'))
        faces.append([vid[v.index] for v in f.verts])
    # the wrist: the middle of the edge the hand leaves its wraps by
    own = HANDS_
    edge = {v.index for f in HF[s] for e in f.edges for v in e.verts if any(g.index not in own for g in e.link_faces) or len(e.link_faces) < 2}
    top = [image(j, P[i]) - J[j] for i in edge]
    top = [p for p in top if p.y > -0.28]
    at = sum(top, Vector()) / len(top)
    uv, kk = [], []
    for i in vid:
        w = P[i] - J[j]
        uv += [math.atan2(w.x, w.z) * 0.14, P[i].y]
        kk.append(sum(tn[i]) / len(tn[i]))
    shapes = {}
    for name, S in SHAPES.items():
        PS = posed(s, S)
        pts = [image(j, PS[i]) - J[j] - at for i in vid]
        N = [Vector() for _ in pts]
        for a, b, c in faces:
            n = (pts[b] - pts[a]).cross(pts[c] - pts[a])
            for q in (a, b, c):
                N[q] += n
        N = [n.normalized() if n.length > 1e-12 else Vector((0, -1, 0)) for n in N]
        shapes[name] = {'p': b64(q16([c for p in pts for c in p])), 'nrm': pack_n([c for n in N for c in n])}
        print(f'  hand {s} {name}: {min(p.y for p in pts):+.3f} .. {max(p.y for p in pts):+.3f} m along, the middle ({sum(p.x for p in pts) / len(pts):+.3f} {sum(p.y for p in pts) / len(pts):+.3f} {sum(p.z for p in pts) / len(pts):+.3f})')
    HAND[s] = {'at': [round(x, 4) for x in at], 'n': len(vid), 'uv': b64(q16(uv)), 'k': pack_k(kk), 'i': pack_i([x for f in faces for x in f]), 'shapes': shapes}
    print(f'  hand {s}: {len(vid)} corners, {len(faces)} faces, wrist {HAND[s]["at"]}')

# ---------------------------------------------------------------- the charm, as it hangs on the tail
CHARM = {}
bygrp = {}
ps = [P[v.index] for f in bm.faces if f.index in back for v in f.verts]
hang = Vector((sum(min(p[i] for p in ps) + max(p[i] for p in ps) for i in (0,)) / 2, max(p.y for p in ps), (min(p.z for p in ps) + max(p.z for p in ps)) / 2))
half = Matrix.Rotation(math.pi, 3, 'Y')  # (a tail's joint looks behind him: gear.js tails)
for f in bm.faces:
    if f.index in back:
        c = sum((P[v.index] for v in f.verts), Vector()) / 3
        bygrp.setdefault(mat_of(f, c, 'pelvis'), []).append(f)
for mat, faces in sorted(bygrp.items()):
    vid, Pp, N, UV, Kk, I = {}, [], [], [], [], []
    for f in faces:
        kf = tone(f, mat)
        for v in f.verts:
            vk = (v.index, round(kf, 1))
            if vk not in vid:
                vid[vk] = len(vid)
                nw = half @ (NRM(MW.to_3x3() @ v.normal).normalized() * 0.6 + NRM(MW.to_3x3() @ f.normal).normalized() * 0.4).normalized()
                w = half @ (P[v.index] - hang)
                Pp += [w.x, w.y, w.z]
                N += [nw.x, nw.y, nw.z]
                UV += [math.atan2(w.x, w.z) * 0.14, P[v.index].y]
                Kk.append(kf)
            I.append(vid[vk])
    CHARM[mat] = {'n': len(vid), 'p': b64(q16(Pp)), 'nrm': pack_n(N), 'uv': b64(q16(UV)), 'k': pack_k(Kk), 'i': pack_i(I)}

# ---------------------------------------------------------------- the module
part = lambda Q_: '{ ' + ', '.join(f"{k}: '{v}'" if isinstance(v, str) else f'{k}: {v}' for k, v in Q_.items()) + ' }'
out = [
    f'// GENERATED by scripts/blender/build-tripo-fox.mjs --mend (scripts/blender/tripo_fox_mend.py, Blender {bpy.app.version_string}). Do not edit.',
    "// Wen Yao's model mended (thousandFox/tripo.js, `?anatomy=poses`): his hands, each on a wrist (`at`, m from the elbow, the forearm's",
    '// space) in four shapes, and the charm on a tail of his scarf, by material, from its ring down in the tail\'s own space. tripoParts.js\'s',
    '// encoding; `i`, `uv` and `k` are one for a hand\'s shapes. TRIPO_DROP: the triangles of each TRIPO_PARTS part these stand in for',
    '// (Uint16 numbers), and the scraps of the tails that were cut.',
    'export const TRIPO_HANDS = {',
]
for s in SIDES:
    H = HAND[s]
    out.append(f"  {s}: {{\n    at: {json.dumps(H['at'])}, n: {H['n']}, uv: '{H['uv']}', k: '{H['k']}', i: '{H['i']}',\n    shapes: {{")
    for name, Q_ in H['shapes'].items():
        out.append(f'      {name}: {part(Q_)},')
    out.append('    },\n  },')
out += ['};', 'export const TRIPO_CHARM = {']
out += [f'  {k}: {part(Q_)},' for k, Q_ in CHARM.items()]
out += ['};', 'export const TRIPO_DROP = {']
out += [f"  '{k}': '{pack_i(v)}'," for k, v in DROP.items()]
out += ['};']
MEND = os.path.join(os.path.dirname(OUT), 'tripoMend.js')
with open(MEND, 'w', encoding='utf-8', newline='\n') as fh:
    fh.write('\n'.join(out) + '\n')
print(f'-> {MEND} ({os.path.getsize(MEND) / 1024:.0f} KB)')
