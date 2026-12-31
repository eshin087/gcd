import * as THREE from 'three';

// THE SCULPTURE'S SECOND SKIN (`?anatomy=wyrm`, ADR-boss-anatomy; body.js wears it, glbModel.js keeps the shipped one). The same
// vertices held by other bones, so that he can bend where an animal bends:
//
//   the neck   the export has one bone from the chest to the skull, stretched to three times its length: a bar with a head on
//              its end, its spines smeared into blades. Here NECK_N joints run up the middle of the neck, the skull the last:
//              every vertex goes by where it lies along that line, and a spine, a barb or a horn is held whole by the place
//              it grows from
//   the tail   its tip was held a tenth to a fifth by the export's root bone: dragged back toward him, and into the floor,
//              wherever the tail went. It is the tail's
//   the ribs   what two of the back's bones held goes to a bone on each of them that can swell (a bone that is scaled scales all that
//              hangs from it, and the legs, the wings and the neck hang from those)
//   the wings  the web under the elbow hung half on the arm, half on two fingers it does not touch: a loose stick, metres from the sail.
//              Its hem now runs from under the elbow to the sail's own inner edge, and what was open between that, the forearm and
//              the wrist (as sculpted the wing is folded: nothing shows there) is closed with a few triangles. The claw at the
//              wrist's front hung on the finger behind it: it is the hand's
//
// Everything is in the mesh's own space (the pose it was sculpted in; bindMatrix is the identity), in GLB units: 1 = 23.86 m.
// Built once, the first time the piece is on, and never with the game's Math.random (three.js draws an id for each object).

/** The joints of the neck: the base (bone_4) and NECK_N - 1 new ones; the skull (bone_6) comes after them. */
export const NECK_N = 7;
/** The middle of the neck as sculpted, base to skull: [y, z]. Read off the outline (the ridge between the spines, the throat). */
const LINE = [[0.226, 0.271], [0.2565, 0.2976], [0.2754, 0.3249], [0.2871, 0.3546], [0.2926, 0.3835]];
/** How high the backbone runs over the ribs, GLB units: they swell about it. */
const RIDGE = 0.262;
const NECK = {
  chest: [0.1, 0.42], // (along the neck) how far up the chest and the shoulders still hold its skin
  skull: 0.62, // a vertex the skull's front holds this much is the skull's
  spine: 0.0045, // GLB units: further off the neck's own surface than this it is a spine
};

/**
 * The wings. claw: GLB units from the wrist within which the claw on it is the hand's alone; web: of the way from the elbow to the hem,
 * where the web begins to go with its hem and where it all does; far: GLB units from the elbow and the wrist, further than which what the arm holds is web;
 * edge: how far from the wrist (GLB units) the sail's inner edge is taken, the first where the hem is hung on it.
 */
const WING = { claw: [0.042, 0.08], web: [0.35, 0.8], far: 0.055, edge: [0.2222, 0.1614, 0.1069], arm: [0.25, 0.5, 0.75] };

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Run `fn` with a private stream in Math.random's place: what three.js draws in it moves no fight. */
export function apart(fn) {
  const was = Math.random;
  let s = 0x9e3779b9;
  Math.random = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  try {
    return fn();
  } finally {
    Math.random = was;
  }
}

/** The neck's line, cut fine: { at(u, out), dir(u, out), near(x, y, z) -> u } with u 0 at the base, 1 at the skull. */
export function neckLine() {
  const c = new THREE.CatmullRomCurve3(LINE.map(([y, z]) => new THREE.Vector3(0, y, z)), false, 'centripetal');
  const N = 96, P = c.getSpacedPoints(N), L = c.getLength();
  return {
    length: L,
    at: (u, out) => out.lerpVectors(P[Math.min(N - 1, Math.max(0, Math.floor(u * N)))], P[Math.min(N, Math.max(0, Math.floor(u * N)) + 1)], Math.min(1, Math.max(0, u * N - Math.min(N - 1, Math.max(0, Math.floor(u * N)))))),
    dir: (u, out) => {
      const i = Math.min(N - 1, Math.max(0, Math.floor(u * N - 0.5)));
      return out.subVectors(P[i + 1], P[i]).normalize();
    },
    /** Where along it a point is nearest: past either end as far as the line would run on straight. */
    near(y, z) {
      let best = Infinity, u = 0;
      for (let i = 0; i < N; i++) {
        const a = P[i], b = P[i + 1], dy = b.y - a.y, dz = b.z - a.z, l2 = dy * dy + dz * dz;
        let t = ((y - a.y) * dy + (z - a.z) * dz) / l2;
        if (i > 0) t = Math.max(0, t);
        if (i < N - 1) t = Math.min(1, t);
        const d = (y - a.y - t * dy) ** 2 + (z - a.z - t * dz) ** 2;
        if (d < best - 1e-12) {
          best = d;
          u = (i + t) / N;
        }
      }
      return u;
    },
  };
}

/** The mesh's vertices welded where they share a place (the texture's seams split them), and who is next to whom. */
function weldOf(geo) {
  const pos = geo.attributes.position, idx = geo.index, N = pos.count, at = new Map(), weld = new Int32Array(N);
  for (let v = 0; v < N; v++) {
    const k = `${Math.round(pos.getX(v) * 1e5)},${Math.round(pos.getY(v) * 1e5)},${Math.round(pos.getZ(v) * 1e5)}`;
    if (!at.has(k)) at.set(k, v);
    weld[v] = at.get(k);
  }
  const adj = new Map();
  const link = (a, b) => {
    if (a === b) return;
    (adj.get(a) ?? adj.set(a, new Set()).get(a)).add(b);
    (adj.get(b) ?? adj.set(b, new Set()).get(b)).add(a);
  };
  const n = idx ? idx.count : N;
  for (let t = 0; t < n; t += 3) {
    const a = weld[idx ? idx.getX(t) : t], b = weld[idx ? idx.getX(t + 1) : t + 1], c = weld[idx ? idx.getX(t + 2) : t + 2];
    link(a, b);
    link(b, c);
    link(c, a);
  }
  return { weld, adj, own: [...at.values()] };
}

/**
 * Where every vertex of the neck and head lies along the neck: Float32Array u (NaN: not the neck's), 1 and more the skull's.
 * A spine (what stands off the neck's own surface, taken as the inner third of what lies round it there) goes whole by its root.
 */
export function neckPlaces(geo, held, W) {
  const pos = geo.attributes.position, line = neckLine(), N = pos.count, u = new Float32Array(N).fill(NaN);
  const P = [], c = new THREE.Vector3();
  for (const v of W.own) {
    const h = held(v);
    if (h.neck < 0.05) continue;
    const x = pos.getX(v), y = pos.getY(v), z = pos.getZ(v), q = line.near(y, z);
    line.at(q, c);
    P.push({ v, u: q, r: Math.hypot(x, y - c.y, z - c.z), th: Math.atan2(x, (y - c.y) * Math.sign(1) + 1e-9), skull: h.skull, spine: false });
  }
  const by = new Map(P.map((p) => [p.v, p]));
  for (const p of P) {
    const near = [];
    for (const q of P) {
      let d = Math.abs(q.th - p.th);
      if (d > Math.PI) d = 2 * Math.PI - d;
      if (Math.abs(q.u - p.u) < 0.13 && d < 0.5 && q.skull < NECK.skull) near.push(q.r);
    }
    near.sort((a, b) => a - b);
    p.spine = near.length > 3 && p.r > near[Math.floor(near.length * 0.34)] + NECK.spine;
  }
  // a spine's vertices hang together: one place for all of them, where they meet the neck
  const seen = new Set();
  for (const p of P) {
    if (seen.has(p.v) || !p.spine || p.skull >= NECK.skull) continue;
    const comp = [p], root = [];
    seen.add(p.v);
    for (let i = 0; i < comp.length; i++) {
      for (const n of W.adj.get(comp[i].v) ?? []) {
        const q = by.get(n);
        if (!q) continue;
        if (q.spine && q.skull < NECK.skull) {
          if (!seen.has(n)) {
            seen.add(n);
            comp.push(q);
          }
        } else root.push(q.skull >= NECK.skull ? 1 : q.u);
      }
    }
    if (!root.length) continue;
    const m = root.reduce((a, b) => a + b, 0) / root.length;
    for (const q of comp) q.to = m;
  }
  for (const p of P) u[p.v] = p.skull >= NECK.skull ? 2 : p.to ?? p.u;
  for (let v = 0; v < N; v++) u[v] = u[W.weld[v]];
  return { u, spine: P.filter((p) => p.spine).map((p) => p.v), line };
}

/**
 * One wing (`o`: its first bone's number, 15 left, 20 right). Returns { hold(v, m), place(v, out), more } or null: `hold` changes the
 * weights `m` (bone -> weight) of vertex `v`, `place` its place, `more` is what is new: [{ p, uv, w }] and the triangles over them.
 */
function wingOf(geo, sk, ix, o, W) {
  const [up, arm, hand] = [1, 2, 3].map((k) => ix(`bone_${o + k}`)), fingers = [0, 1, 2, 3].map((k) => ix(`wyrmFinger_${o === 15 ? 'L' : 'R'}${k}`));
  if ([up, arm, hand, ...fingers].some((i) => i < 0)) return null;
  const pos = geo.attributes.position, uv = geo.attributes.uv, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, w = new THREE.Matrix4();
  const P = (v) => new THREE.Vector3().fromBufferAttribute(pos, v), U = (v) => new THREE.Vector2().fromBufferAttribute(uv, v);
  const at = (i) => new THREE.Vector3().setFromMatrixPosition(w.copy(sk.boneInverses[i]).invert()), elbow = at(arm), wrist = at(hand);
  const way = fingers.map((i) => new THREE.Vector3(0, 1, 0).transformDirection(w.copy(sk.boneInverses[i]).invert()));
  const its = (v) => {
    const m = new Map();
    for (let k = 0; k < 4; k++) if (sw.getComponent(v, k) > 0) m.set(si.getComponent(v, k), sw.getComponent(v, k));
    return m;
  };
  const mix = (a, b, t) => {
    const m = new Map();
    for (const [k, q] of a) m.set(k, q * (1 - t));
    for (const [k, q] of b) m.set(k, (m.get(k) ?? 0) + q * t);
    return m;
  };
  // who holds what: the arm's web, the fingers' sail
  const byArm = new Set(), byFinger = new Set(), across = new Map();
  for (const v of W.own) {
    const m = its(v), f = fingers.map((b) => m.get(b) ?? 0), n = f[0] + f[1] + f[2] + f[3];
    if ((m.get(up) ?? 0) + (m.get(arm) ?? 0) > 0.9) byArm.add(v);
    if (n > 0.9) byFinger.add(v);
    if (n > 0.5) across.set(v, (f[1] + 2 * f[2] + 3 * f[3]) / n);
  }
  // the end of the hem that hung on the fingers: a few of theirs that are joined to the arm's web and to nothing else
  let end = null;
  const seen = new Set();
  for (const s of byFinger) {
    if (seen.has(s)) continue;
    const comp = [s];
    let joined = false;
    seen.add(s);
    for (let i = 0; i < comp.length; i++) for (const n of W.adj.get(comp[i]) ?? []) {
      if (byArm.has(n)) joined = true;
      else if (byFinger.has(n) && !seen.has(n)) {
        seen.add(n);
        comp.push(n);
      }
    }
    if (joined && comp.length < 40) end = comp;
  }
  // the sail's inner edge: at each distance from the wrist, what is furthest on toward the last finger
  const edge = WING.edge.map((r) => {
    let best = -1, most = -Infinity;
    for (const [v, a] of across) {
      const p = P(v).sub(wrist), l = p.length(), x = a - Math.abs(l - r) / 0.03;
      if (Math.abs(l - r) < 0.01 && p.dot(way[3]) > 0.7 * l && x > most) {
        most = x;
        best = v;
      }
    }
    return best;
  });
  if (!end || edge.includes(-1)) return null;
  const mid = end.reduce((t, v) => t.add(P(v)), new THREE.Vector3()).divideScalar(end.length), axis = mid.clone().sub(elbow), l2 = axis.lengthSq();
  const deep = (p) => p.clone().sub(elbow).dot(axis) / l2;
  const web = [...byArm].filter((v) => {
    const p = P(v);
    return deep(p) > 0.6 && p.distanceTo(elbow) > WING.far && p.distanceTo(wrist) > WING.far && p.distanceTo(mid) < 0.16;
  });
  if (!web.length) return null;
  const far = (from, l) => l.reduce((a, b) => (P(b).distanceTo(from) > P(a).distanceTo(from) ? b : a));
  const c1 = far(web.reduce((t, v) => t.add(P(v)), new THREE.Vector3()).divideScalar(web.length), end), c0 = far(P(c1), web);
  const start = P(c0), hem = P(c1).sub(start), h2 = hem.lengthSq(), hung = new Set(end), root = [...(W.adj.get(c1) ?? [])].find((v) => byArm.has(v));
  const to = P(edge[0]), its0 = its(edge[0]), its1 = its(c0);
  /** How much of vertex `v` (at `p`) goes with the sail's edge: along the hem, and less toward the elbow. */
  const share = (v, p) => {
    const t = Math.min(1, Math.max(0, p.clone().sub(start).dot(hem) / h2));
    return hung.has(v) ? t : byArm.has(v) && p.distanceTo(mid) < 0.16 ? t * smooth(WING.web[0], WING.web[1], deep(p)) : 0;
  };
  // ---- what closes it: from the forearm across to the sail's edge
  const V3 = [], tris = [], big = [];
  if (root !== undefined) {
    // (its colour: out of the inside of the largest piece of the sail)
    let most = 0;
    const idx = geo.index, T = [0, 0, 0], own = new Set(across.keys());
    for (let t = 0; t < idx.count; t += 3) {
      for (let k = 0; k < 3; k++) T[k] = idx.getX(t + k);
      if (!T.every((v) => own.has(W.weld[v]) && byFinger.has(W.weld[v]))) continue;
      const area = P(T[1]).sub(P(T[0])).cross(P(T[2]).sub(P(T[0]))).length();
      if (area > most) {
        most = area;
        big.splice(0, 3, ...T);
      }
    }
    big.sort((a, b) => P(a).distanceTo(wrist) - P(b).distanceTo(wrist));
    const c = big.reduce((t, v) => t.add(U(v)), new THREE.Vector2()).divideScalar(3), [ua, ub, uc] = big.map((v) => U(v).lerp(c, 0.12));
    const put = (p, m, s, x) => V3.push({ p, w: m, uv: ua.clone().multiplyScalar(s).addScaledVector(ub, (1 - s) * (1 - x)).addScaledVector(uc, (1 - s) * x) }) - 1;
    const A = [put(P(root), its(root), 0, 0), ...WING.arm.map((t) => put(elbow.clone().lerp(wrist, t), new Map([[arm, 1]]), t, 0))];
    const B = [...edge.map((v, i) => put(P(v), its(v), 1 - WING.edge[i] / WING.edge[0], 1))];
    // (where the finger leaves the hand)
    let near = -1, least = Infinity;
    for (const v of W.own) {
      const m = its(v);
      if ((m.get(hand) ?? 0) < 0.7) continue;
      const p = P(v).sub(wrist), t = p.dot(way[3]), d = p.addScaledVector(way[3], -t).length() + Math.abs(t - 0.032) * 0.6;
      if (d < least) {
        least = d;
        near = v;
      }
    }
    if (near >= 0) B.push(put(P(near), its(near), 0.86, 1));
    const tip = put(wrist, new Map([[hand, 1]]), 1, 0);
    for (let i = 0; i < 3; i++) tris.push(A[i], B[i], A[i + 1], A[i + 1], B[i], B[i + 1]);
    if (B.length > 3) tris.push(A[3], B[2], B[3], A[3], B[3], tip);
    else tris.push(A[3], B[2], tip);
  }
  const p = new THREE.Vector3(), d = new THREE.Vector3();
  return {
    more: { V: V3, tris },
    place(v, out) {
      const t = share(W.weld[v], out);
      if (t > 0) out.lerp(to, t);
    },
    hold(v, m) {
      const r = W.weld[v], t = share(r, p.fromBufferAttribute(pos, v));
      if (hung.has(r) || t > 0) {
        const now = mix(hung.has(r) ? its1 : m, its0, t);
        m.clear();
        for (const [b, q] of now) m.set(b, q);
        return;
      }
      let f = 0;
      d.set(0, 0, 0);
      fingers.forEach((b, k) => {
        const q = m.get(b) ?? 0;
        f += q;
        d.addScaledVector(way[k], q);
      });
      // (what lies against the way its finger goes is no sail: the claw)
      if (!(f > 0) || p.sub(wrist).dot(d) > 0.1 * p.length() * d.length()) return;
      for (const b of fingers) m.delete(b);
      const own = smooth(WING.claw[0], WING.claw[1], p.length()), h = m.get(arm) ?? 0;
      m.set(arm, h * (1 - own));
      m.set(hand, (m.get(hand) ?? 0) + f + h * own);
    },
  };
}

/**
 * The second skin of `mesh`: { geometry, skeleton, neck: [NECK_N bones, the base first], ribs: [bones that may be scaled], line }. The shipped geometry and
 * skeleton stay as they are: the caller puts one or the other on the mesh.
 */
export function buildSkin(mesh) {
  return apart(() => {
    const geo = mesh.geometry, sk = mesh.skeleton, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
    const ix = (n) => sk.bones.findIndex((b) => b.name === n || b.name === 'tripo' + n || b.name === 'tripo::' + n);
    const b4 = ix('bone_4'), b5 = ix('bone_5'), b6 = ix('bone_6'), jaw = ix('wyrmJaw');
    if (b4 < 0 || b5 < 0 || b6 < 0) throw new Error('no neck in the sculpture');
    const root = ix('Root'), tail = new Set(sk.bones.flatMap((b, i) => (b.name.startsWith('wyrmTail_') ? [i] : [])));
    // ---- the new bones, laid along the neck's line, axis-aligned as sculpted
    const line = neckLine(), bones = sk.bones.slice(), invs = sk.boneInverses.map((m) => m.clone()), neck = [sk.bones[b4]];
    const w = new THREE.Matrix4(), pw = new THREE.Matrix4();
    for (let i = 1; i < NECK_N; i++) {
      const b = new THREE.Bone();
      b.name = `wyrmNeck_${i}`;
      w.makeTranslation(line.at(i / NECK_N, new THREE.Vector3()));
      pw.copy(invs[bones.indexOf(neck[i - 1])]).multiply(w).decompose(b.position, b.quaternion, b.scale);
      neck[i - 1].add(b);
      neck.push(b);
      bones.push(b);
      invs.push(w.clone().invert());
    }
    const ni = neck.map((b) => bones.indexOf(b));
    // (they open about the backbone: the keel goes down and the sides out, the ridge stays)
    const ribs = [], rib = new Map();
    for (const [n, z] of [['Spine_1', 0.131], ['Spine_2', 0.177]]) {
      const i = ix(n), b = new THREE.Bone();
      if (i < 0) throw new Error('no ribs in the sculpture');
      b.name = `wyrmRibs_${ribs.length}`;
      w.makeTranslation(0, RIDGE, z);
      pw.copy(invs[i]).multiply(w).decompose(b.position, b.quaternion, b.scale);
      sk.bones[i].add(b);
      rib.set(i, bones.length);
      ribs.push(b);
      bones.push(b);
      invs.push(w.clone().invert());
    }
    // ---- the weights
    const held = (v) => {
      let n = 0, s = 0;
      for (let k = 0; k < 4; k++) {
        const b = si.getComponent(v, k), q = sw.getComponent(v, k);
        if (b === b4 || b === b5 || b === b6 || b === jaw) n += q;
        if (b === b6 || b === jaw) s += q;
      }
      return { neck: n, skull: s };
    };
    const W = weldOf(geo), { u } = neckPlaces(geo, held, W), wings = [15, 20].map((o) => wingOf(geo, sk, ix, o, W)).filter(Boolean);
    const N = si.count, more = wings.reduce((n, f) => n + f.more.V.length, 0);
    const I = new Uint16Array((N + more) * 4), Q = new Float32Array((N + more) * 4), m = new Map();
    const put = (v) => {
      const top = [...m].filter(([, q]) => q > 1e-5).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((t, [, q]) => t + q, 0) || 1;
      for (let k = 0; k < 4; k++) {
        I[v * 4 + k] = top[k]?.[0] ?? 0;
        Q[v * 4 + k] = (top[k]?.[1] ?? 0) / sum;
      }
    };
    const add = (b, q) => { if (q > 0) m.set(b, (m.get(b) ?? 0) + q); };
    for (let v = 0; v < N; v++) {
      m.clear();
      for (let k = 0; k < 4; k++) add(rib.get(si.getComponent(v, k)) ?? si.getComponent(v, k), sw.getComponent(v, k));
      if (m.has(root) && [...m].some(([b, q]) => q > 0.3 && tail.has(b))) m.delete(root); // (made up to a whole below)
      for (const f of wings) f.hold(v, m);
      if (Number.isFinite(u[v])) {
        const j = m.get(jaw) ?? 0, n = (m.get(b4) ?? 0) + (m.get(b5) ?? 0) + (m.get(b6) ?? 0) + j, x = u[v];
        for (const b of [b4, b5, b6, jaw]) m.delete(b);
        // the chest lets go of the neck on the way up
        const keep = x >= 2 ? 1 : 1 - smooth(NECK.chest[0], NECK.chest[1], x);
        let own = n;
        if (keep < 1) for (const [b, q] of [...m]) {
          m.set(b, q * keep);
          own += q * (1 - keep);
        }
        const skull = (q) => {
          add(jaw, j > 0 && n > 0 ? (q * j) / n : 0);
          add(b6, j > 0 && n > 0 ? q * (1 - j / n) : q);
        };
        if (x >= 1) skull(own);
        else {
          const t = Math.max(0, x) * NECK_N, i = Math.min(NECK_N - 1, Math.floor(t)), f = t - i;
          add(ni[i], own * (1 - f));
          if (i + 1 < NECK_N) add(ni[i + 1], own * f);
          else skull(own * f);
        }
      }
      put(v);
    }
    // ---- its own copy of what else a vertex has, with the wings' new ones after the sculpture's
    const g2 = new THREE.BufferGeometry(), tris = [], p = new THREE.Vector3();
    for (const k in geo.attributes) {
      const a = geo.attributes[k], n = a.itemSize, A = new Float32Array((N + more) * n);
      for (let v = 0; v < N; v++) for (let c = 0; c < n; c++) A[v * n + c] = a.getComponent(v, c);
      g2.setAttribute(k, new THREE.BufferAttribute(A, n));
    }
    const pos = g2.attributes.position;
    for (let v = 0; v < N; v++) {
      p.fromBufferAttribute(pos, v);
      for (const f of wings) f.place(v, p);
      pos.setXYZ(v, p.x, p.y, p.z);
    }
    let at = N;
    for (const f of wings) {
      for (const t of f.more.tris) tris.push(at + t);
      for (const x of f.more.V) {
        pos.setXYZ(at, x.p.x, x.p.y, x.p.z);
        g2.attributes.normal?.setXYZ(at, 0, 1, 0);
        g2.attributes.uv?.setXY(at, x.uv.x, x.uv.y);
        g2.attributes.aEmber?.setXY(at, 0, 1); // (the sail's: glbModel.js emberMask)
        m.clear();
        for (const [b, q] of x.w) m.set(b, q);
        put(at++);
      }
    }
    g2.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4));
    g2.setAttribute('skinWeight', new THREE.BufferAttribute(Q, 4));
    const was = geo.index.array, J = new (at > 65535 ? Uint32Array : was.constructor)(was.length + tris.length);
    J.set(was);
    J.set(tris, was.length);
    g2.setIndex(new THREE.BufferAttribute(J, 1));
    geo.groups.forEach((x, i) => g2.addGroup(x.start, x.count + (i === geo.groups.length - 1 ? tris.length : 0), x.materialIndex));
    const skeleton = new THREE.Skeleton(bones, invs);
    skeleton.computeBoneTexture?.();
    return { geometry: g2, skeleton, neck, ribs, line, places: u };
  });
}

/**
 * What of the bones `names` can touch the floor: the vertices (m, as sculpted; `K` metres in a GLB unit) that hang lowest in one of the
 * ways they are ever turned, nose-down `pitch` and rolled `roll` (degrees: from, to, step).
 */
export function hang(skin, names, K, pitch = [-60, 100, 10], roll = [-75, 75, 15]) {
  const { position: P, skinIndex: I, skinWeight: W } = skin.geometry.attributes, own = [], out = new Set(), DEG = Math.PI / 180;
  const is = skin.skeleton.bones.map((b) => names.includes(b.name.replace(/^tripo/, '')));
  for (let i = 0; i < P.count; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (is[I.getComponent(i, k)]) w += W.getComponent(i, k);
    if (w > 0.6) own.push(i);
  }
  for (let a = pitch[0]; a <= pitch[1]; a += pitch[2]) for (let r = roll[0]; r <= roll[1]; r += roll[2]) {
    const ca = Math.cos(a * DEG), sa = Math.sin(a * DEG), cr = Math.cos(r * DEG), sr = Math.sin(r * DEG);
    let best = -1, least = Infinity;
    for (const i of own) {
      const h = P.getX(i) * sr + P.getY(i) * cr * ca - P.getZ(i) * cr * sa;
      if (h < least) least = h, best = i;
    }
    if (best >= 0) out.add(best);
  }
  // (two of them within a few centimetres are one)
  const list = [];
  for (const i of out) {
    const v = new THREE.Vector3().fromBufferAttribute(P, i).multiplyScalar(K);
    v.i = i;
    if (!list.some((u) => u.distanceToSquared(v) < 0.0036)) list.push(v);
  }
  return list;
}
