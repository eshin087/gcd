import * as THREE from 'three';

// THE BODY SKINNED (`?tripoSkin=1`; ADR-tripo-body-skin; the owner, 2026-12-10: "yes, prototype the skinned hero behind a
// switch"). The Tripo hero's body is rigid pieces, one per joint (tripo_hero.py cuts gcd.glb by its skin weights), and
// they part wherever two joints swing apart: the seams at the elbows, knees, hips and shoulders that the fills, the
// linings and the copies across a bend (gear/tripo.js SEAL, SLEEVE, TRIPO_CLEAN) were made to hide. Here, once the hero is
// built exactly as today (every one of those fixes applied), the pieces hung on the body's joints are lifted off them
// into ONE mesh on the root and skinned on the CPU like the cloak (TripoSkin): every point follows its own joint and,
// near the joint above or below it, a smooth blend of both (by where it lies along the bone, the blend `r` m either
// side of the pivot), so the pieces' edges move as one surface. The hands, the sword, the hood's joint and the cloak are
// untouched. Off: the rigid pieces as before.

/** Each bend's half width (m): the blend runs from -r to +r along the bone about the pivot. `lat`: how far from the
 *  child bone's line (m) a point of the parent may still blend into it (the chest's middle never follows an arm, the
 *  belt never a thigh), fading out over `latK` x that. */
export const TRIPO_BODY_SKIN = Object.freeze({
  hip: 0.07, knee: 0.06, ankle: 0.045, shoulder: 0.06, elbow: 0.05, neck: 0.05, waist: 0.08, ribs: 0.08,
  lat: { hip: 0.13, shoulder: 0.11, neck: 0.16 }, latK: 1.6,
});

export const TRIPO_SKIN = (() => {
  try {
    return typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoSkin') === '1';
  } catch {
    return false;
  }
})();

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Lift the body's rigid pieces into one skinned mesh. `Skin`: gear/tripo.js TripoSkin. Returns { skins, keep }. */
export function skinBody(ctx, Skin, slots = ['head', 'chest', 'arms', 'legs', 'waist']) {
  const { root, mesh, pelvis, spine, chest, head, arms, legs } = ctx;
  const C = TRIPO_BODY_SKIN;
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const rel = (o) => new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
  const at = (o) => new THREE.Vector3().setFromMatrixPosition(rel(o));

  // the body's joints: each one's pivot, the way into it, the bend at its pivot (to its parent), its children
  const J = [];
  const node = (joint, name, parent, bend, lat = null) => {
    const n = { joint, name, parent, bend, lat, kids: [], piv: at(joint), dir: null, i: J.length };
    J.push(n);
    if (parent) parent.kids.push(n);
    return n;
  };
  const nP = node(pelvis, 'pelvis', null, null);
  const nS = node(spine, 'spine', nP, 'waist');
  const nC = node(chest, 'chest', nS, 'ribs');
  node(head, 'head', nC, 'neck', 'neck');
  for (const s of ['R', 'L']) {
    const u = node(arms[s].upper, `upper${s}`, nC, 'shoulder', 'shoulder');
    node(arms[s].fore, `fore${s}`, u, 'elbow');
    const t = node(legs[s].thigh, `thigh${s}`, nP, 'hip', 'hip');
    const k = node(legs[s].shin, `shin${s}`, t, 'knee');
    node(legs[s].foot, `foot${s}`, k, 'ankle');
  }
  for (const n of J) {
    const c = n.kids.find((k) => !k.lat) ?? n.kids[0];
    n.dir = c ? c.piv.clone().sub(n.piv).normalize() : n.parent ? n.parent.dir.clone() : new THREE.Vector3(0, 1, 0);
  }
  // (a limb's own way runs to its child; the forearm and the foot keep their parent's)

  // the pieces: meshes the gear hung straight on a body joint, static (not toggled, not already bending)
  const take = [];
  for (const n of J) {
    for (const m of n.joint.children) {
      if (!m.isMesh || !slots.includes(m.userData.slot) || m.userData.noBatch || !m.visible) continue;
      const g = m.geometry, P = g?.attributes.position;
      if (!P || P.usage === THREE.DynamicDrawUsage || !g.attributes.normal) continue;
      take.push({ m, n });
    }
  }
  if (!take.length) return { skins: [], keep: [] };

  // one entry per geometry and place (the lining draws the same geometry again in its own material)
  const entries = new Map(); // key -> { g, n, W, base }
  const keyOf = (t) => `${t.m.geometry.uuid}|${t.n.i}|${t.m.position.x},${t.m.position.y},${t.m.position.z}|${t.m.quaternion.x},${t.m.quaternion.y},${t.m.quaternion.z},${t.m.quaternion.w}|${t.m.scale.x}`;
  const names = new Set();
  let total = 0;
  for (const t of take) {
    const k = keyOf(t);
    t.key = k;
    if (entries.has(k)) continue;
    entries.set(k, { g: t.m.geometry, n: t.n, W: rel(t.m), base: total });
    total += t.m.geometry.attributes.position.count;
    for (const a of Object.keys(t.m.geometry.attributes)) names.add(a);
  }
  const extra = [...names].filter((a) => a !== 'position' && a !== 'normal');
  const sizeOf = {};
  for (const e of entries.values()) for (const a of extra) if (e.g.attributes[a]) sizeOf[a] ??= e.g.attributes[a].itemSize;

  const P = new Float32Array(total * 3), N = new Float32Array(total * 3);
  const X = Object.fromEntries(extra.map((a) => [a, new Float32Array(total * sizeOf[a])]));
  const IDX = new Uint16Array(total * 4), WTS = new Float32Array(total * 4), OWN = new Uint8Array(total);
  const v = new THREE.Vector3(), nv = new THREE.Vector3(), nm = new THREE.Matrix3(), d = new THREE.Vector3();
  const ws = [];
  // a point of joint n's piece at v (root space, at rest): its joints and weights
  const weigh = (n, p) => {
    ws.length = 0;
    let rest = 1;
    // into the parent, behind the pivot
    if (n.parent) {
      const r = C[n.bend];
      const s = d.copy(p).sub(n.piv).dot(n.dir);
      const w = 1 - smooth(-r, r, s);
      if (w > 1e-3) ws.push([n.parent.i, w]);
    }
    // into a child, past its pivot (a side child only near its line: the arms from the chest, the thighs from the hips)
    for (const c of n.kids) {
      const r = C[c.bend];
      d.copy(p).sub(c.piv);
      const s = d.dot(c.dir);
      let w = smooth(-r, r, s);
      if (w <= 1e-3) continue;
      if (c.lat) {
        const L = C.lat[c.lat], lat = d.addScaledVector(c.dir, -s).length();
        w *= 1 - smooth(L, L * C.latK, lat);
      }
      if (w > 1e-3) ws.push([c.i, w]);
    }
    let sum = 0;
    for (const w of ws) sum += w[1];
    if (sum > 1) for (const w of ws) w[1] /= sum, sum = 1;
    rest = 1 - Math.min(1, sum);
    ws.push([n.i, rest]);
    ws.sort((a, b) => b[1] - a[1]);
    return ws;
  };
  for (const e of entries.values()) {
    const { g, n, W, base } = e;
    nm.getNormalMatrix(W);
    const gp = g.attributes.position, gn = g.attributes.normal;
    for (let i = 0; i < gp.count; i++) {
      const o = base + i;
      v.fromBufferAttribute(gp, i).applyMatrix4(W);
      nv.fromBufferAttribute(gn, i).applyMatrix3(nm).normalize();
      P[o * 3] = v.x; P[o * 3 + 1] = v.y; P[o * 3 + 2] = v.z;
      N[o * 3] = nv.x; N[o * 3 + 1] = nv.y; N[o * 3 + 2] = nv.z;
      OWN[o] = n.i;
      const w = weigh(n, v);
      let tw = 0;
      for (let k = 0; k < 4 && k < w.length; k++) tw += w[k][1];
      for (let k = 0; k < 4; k++) {
        IDX[o * 4 + k] = w[k] ? w[k][0] : 0;
        WTS[o * 4 + k] = w[k] ? w[k][1] / tw : 0;
      }
      for (const a of extra) {
        const A = g.attributes[a], k = sizeOf[a];
        if (!A) continue;
        for (let c = 0; c < k; c++) X[a][o * k + c] = A.array[i * A.itemSize + c];
      }
    }
  }
  // the shared buffers, and one mesh per material, each its own triangles
  const pos = new THREE.BufferAttribute(new Float32Array(P), 3).setUsage(THREE.DynamicDrawUsage);
  const nrm = new THREE.BufferAttribute(new Float32Array(N), 3).setUsage(THREE.DynamicDrawUsage);
  const attrs = Object.fromEntries(extra.map((a) => [a, new THREE.BufferAttribute(X[a], sizeOf[a])]));
  const tris = new Map(); // material -> [indices]
  const seen = new Set();
  for (const t of take) {
    const e = entries.get(t.key), g = t.m.geometry, mat = t.m.material;
    const sk = `${t.key}|${mat.uuid}`;
    if (seen.has(sk)) continue;
    seen.add(sk);
    const list = tris.get(mat) ?? [];
    if (g.index) for (let q = 0; q < g.index.count; q++) list.push(e.base + g.index.array[q]);
    else for (let q = 0; q < g.attributes.position.count; q++) list.push(e.base + q);
    tris.set(mat, list);
  }
  // off the joints, every piece taken (its geometry, unless another place still draws it)
  const used = new Set(take.map((t) => t.m.geometry));
  for (const t of take) t.m.parent?.remove(t.m);
  for (const g of used) g.dispose();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', pos);
  geo.setAttribute('normal', nrm);
  for (const [a, A] of Object.entries(attrs)) geo.setAttribute(a, A);
  const keep = [];
  for (const [mat, list] of tris) {
    const g = geo.clone();
    // (clone copies the attributes: share them instead, so the skin writes them once)
    g.setAttribute('position', pos);
    g.setAttribute('normal', nrm);
    for (const [a, A] of Object.entries(attrs)) g.setAttribute(a, A);
    g.setIndex(new THREE.BufferAttribute(total > 65535 ? new Uint32Array(list) : new Uint16Array(list), 1));
    g.computeBoundingSphere();
    const m = mesh(root, g, mat);
    if (m) {
      m.frustumCulled = false;
      m.userData.noBatch = true;
      keep.push(m);
    }
  }
  const joints = J.map((n) => n.joint);
  const binv = J.map((n) => rel(n.joint).invert());
  geo.dispose();
  const skin = new Skin(root, { attributes: { position: pos, normal: nrm } }, P, N, IDX, WTS, joints, binv);
  // (for the checks: each point's own joint, the rigid piece it came from)
  skin.bodySkin = { joints: J.length, verts: total, pieces: take.length, mats: tris.size, own: OWN, names: J.map((n) => n.name) };
  return { skins: [skin], keep };
}
