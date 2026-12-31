// THE BOSSES' CLOTH, MEASURED (ADR-boss-anatomy, the piece `cloth`): every move of every phase, his footwork round a hero who
// moves, his reactions and his death, played headless, and every vertex of what hangs on him read in each frame. The same take
// twice, from the same seed: with the switch off (`0`, the bosses before the overhaul) and with `?anatomy=<look>`: old -> new.
//
//   node scripts/bosses/clothMeter.mjs [level,level] [--look=cloth] [--moves=a,b,break] [--phases=1,2] [--states=0] [--worst=6]
//        [--fps=60] [--old=0] [--why] [--trace=<label>:<piece>] [--json=file]
//
// What it counts (model metres and degrees, frames at 60 a second):
//   under   frames with cloth more than 2 cm below the floor (the deepest, cm)
//   inside  frames with a vertex of cloth more than 3 cm inside a thigh, a shin or the trunk for the third frame running (the
//           deepest, cm; the limbs' own drawn surface is the measure, and what lies inside it as he is built does not count)
//   level   frames after the first .2 s in which a piece hangs within 10 degrees of level (not in a leap, not in a spin, not lying
//           on the floor)
//   bend    frames with two stretches of a piece more than 45 degrees apart where it hangs free (the worst)
//   fold    the same where it lies on a limb, his trunk or the floor: over a raised knee or down on the street it has to
//   jump    frames in which a vertex goes more than .2 m, his own travel out of it, and as much of his turning as it goes with
//           (the worst, cm)
//   front   frames in which a piece that hangs from his back hangs in front of his hips and his shoulders (not in a somersault)
//   rest    frames in which some of it goes faster than .5 m/s though he himself has been still for .4 s (the fastest, m/s)
//   long    the most a piece is ever pulled over its own length (%)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2), opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const [k, ...v] = a.slice(2).split('='); return [k, v.join('=') || '1']; }));
const only = args.find((a) => !a.startsWith('--'))?.split(',') ?? null;
const ROOT = path.resolve(opt.root ?? '.'), LOOK = opt.look ?? 'cloth', FPS = Number(opt.fps ?? 60), DT = 1 / FPS;
const print = (...a) => process.stdout.write(a.join(' ') + '\n');
// (with the new figure alone the page is loaded with the switch on, as a player's is: some models load what mends them then)
const u = new URL('http://localhost:5173/?anatomy=' + (opt.old === '0' ? LOOK : '0'));
globalThis.location = { href: u.href, search: u.search, hash: '', host: u.host, hostname: u.hostname, port: u.port, origin: u.origin, pathname: '/', protocol: 'http:', assign() {}, replace() {}, reload() {} };
try { os.setPriority(5); } catch { /* (as it is) */ }
const said = new Set();
console.log = () => {};
console.warn = console.error = (...a) => { const s = a.map((x) => x?.stack ?? String(x)).join(' ').slice(0, 900); if (!said.has(s)) { said.add(s); if (said.size < 6) print('!!', s); } };
const imp = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
const { makeHarness } = await imp('tests/integration/moveHarness.mjs');
const { setLook } = await imp('src/entities/enemies/duelist/lookSwitch.js');
const { loose } = await imp('src/entities/enemies/duelist/clothBody.js').catch(() => ({}));
const { setContactMode } = await imp('src/combat/contact.js');
const { LEVELS } = await imp('src/levels/index.js');
const H = await makeHarness(ROOT), T = H.THREE;

// ---------------------------------------------------------------- what of him is cloth
const SEAT = 1.0; // (m: the belt; what hangs starts under it)
const TUCK = 0.13; // (m: the top of a piece lies under his belt or his collar)
/** The pieces of cloth he wears: { name, back, parts: [{ mesh | geo, idx, drop }] }: which vertices, and how far down the piece. */
function piecesOf(d) {
  const r = d.rig, out = [], m = new T.Matrix4(), v = new T.Vector3();
  const under = (o, j) => { for (let n = o; n; n = n.parent) if (n === j) return true; return false; };
  /** A mesh's vertices in `base`'s frame with every joint between at its rest (the segments straight). */
  const hang = (P, base, segs, strips, name, back) => {
    const parts = [];
    segs[0].traverse((o) => {
      if (!o.isMesh || o.userData.rigidBatch) return;
      m.identity();
      for (let n = o; n && n !== segs[0].parent; n = n.parent) {
        const S = strips?.find((q) => q.joint === n), M = new T.Matrix4();
        if (S) M.makeRotationY(S.rest).setPosition(n.position);
        else if (segs.includes(n)) M.makeTranslation(n.position.x, n.position.y, n.position.z);
        else M.compose(n.position, n.quaternion, n.scale);
        m.premultiply(M);
      }
      const G = o.geometry.attributes.position, n = G.count, drop = new Float32Array(n), rest = new Float32Array(n * 3);
      if (n < 4) return;
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(G, i).applyMatrix4(m);
        drop[i] = -v.y;
        rest.set([v.x, v.y, v.z], i * 3);
      }
      parts.push({ mesh: o, n, drop, rest, base });
    });
    if (!parts.length) return;
    // (ribbons side by side: a piece each)
    const lanes = [];
    if (name.startsWith('tail') && loose) for (const q of parts) {
      q.of = loose(q.rest, q.mesh.geometry.index?.array ?? Uint32Array.from({ length: q.n }, (_, i) => i));
      for (const b of new Set(q.of)) {
        const a = { lo: b.lo[0], hi: b.hi[0] };
        for (const l of lanes.filter((l) => l.lo < a.hi - 0.004 && a.lo < l.hi - 0.004)) (a.lo = Math.min(a.lo, l.lo)), (a.hi = Math.max(a.hi, l.hi)), lanes.splice(lanes.indexOf(l), 1);
        lanes.push(a);
      }
    }
    if (lanes.length < 2) return void out.push({ name, back, parts, from: base.parent });
    lanes.sort((a, b) => a.lo - b.lo).forEach((l, k) => {
      const own = parts.map((q) => {
        const idx = Array.from({ length: q.n }, (_, i) => i).filter((i) => q.of[i].lo[0] > l.lo - 0.001 && q.of[i].hi[0] < l.hi + 0.001);
        return { mesh: q.mesh, idx, n: idx.length, drop: idx.map((i) => q.drop[i]), rest: Float32Array.from(idx.flatMap((i) => [...q.rest.subarray(i * 3, i * 3 + 3)])), base };
      });
      out.push({ name: name + 'ab'[k], back, parts: own.filter((q) => q.n), from: base.parent });
    });
  };
  for (const [i, C] of (r.coat ?? []).entries()) hang(null, C.anchor, C.segs, C.strips, 'coat' + i, Math.abs(C.def.az) > 2);
  for (const [i, S] of (r.streamers ?? []).entries()) {
    const base = S.segs[0].parent, j = base.parent;
    hang(null, base, S.segs, null, (j === r.chest ? (S.w?.[2] > 0.3 ? 'cape' : 'tail') : j === r.head ? 'ribbon' : 'tassel') + i, j === r.chest);
  }
  // the models: which of their vertices hang
  const K = d.kit.id, A = r.root.userData.tripoSkin, C = r.root.userData.halSkin;
  const round = (name) => Array.from({ length: 6 }, (_, k) => ({ name: name + k, back: Math.abs(k - 2.5) > 2, parts: [] })); // (six ways round him: 0 and 5 his back)
  const way = (x, z) => Math.min(5, Math.floor((Math.atan2(x, z) / Math.PI + 1) * 3));
  const share = (pcs, at, drops, make) => {
    const L = pcs.map(() => ({ idx: [], drop: [] }));
    at.forEach(([i, x, z], k) => { const q = L[way(x, z)]; q.idx.push(i); q.drop.push(drops[k]); });
    L.forEach((q, k) => { if (q.idx.length > 5) pcs[k].parts.push(make(q)); });
  };
  if (A?.parts) {
    const pcs = round('tunic');
    for (const p of A.parts) {
      const ink = p.mesh.name.split('.')[1], bits = ink === 'pants' ? loose(p.rest, p.geo.index?.array ?? Uint32Array.from({ length: p.rest.length / 3 }, (_, i) => i)) : null;
      if (!bits && !['coat', 'leather', 'hem'].includes(ink)) continue;
      const n = p.rest.length / 3, at = [], drop = [];
      p.cloth = new Set(); // (his sash is partly of his trousers' ink: small loose pieces)
      for (let i = 0; i < n; i++) {
        if (bits && (bits[i].size > 40 || bits[i].lo[1] < 0.3)) continue;
        if (bits) p.cloth.add(i);
        const x = p.rest[i * 3], y = p.rest[i * 3 + 1], z = p.rest[i * 3 + 2];
        if (y < SEAT - 0.06 && y > 0.3 && Math.hypot(x, z) < 0.42 && !handLike(A, p, i)) at.push([i, x, z]), drop.push(SEAT - y);
      }
      share(pcs, at, drop, (q) => ({ geo: p.geo, ...q, n: q.idx.length, on: () => p.mesh.visible, bind: p.rest }));
    }
    out.push(...pcs.filter((p) => p.parts.length));
  }
  if (C?.parts) {
    const pc = { name: 'cape', back: true, parts: [], from: r.chest }, k0 = C.joints.length - 2; // (his chest, and the sheet's two halves after the body's)
    for (const p of C.parts) {
      const idx = [], drop = [];
      p.src.forEach((s, i) => {
        let w = 0;
        for (let k = C.off0[s]; k < C.off0[s + 1]; k++) if (C.jj0[k] >= k0) w += C.ww0[k];
        if (w > 0.6) idx.push(i), drop.push(1.45 - C.rest[s * 3 + 1]);
      });
      if (idx.length) pc.parts.push({ geo: p.geo, idx, drop, n: idx.length, on: () => true, bind: Float32Array.from({ length: p.src.length * 3 }, (_, k) => C.rest[p.src[(k / 3) | 0] * 3 + (k % 3)]) });
    }
    if (pc.parts.length) out.push(pc);
  }
  if (K === 'sheathed') {
    const pcs = round('robe'), mats = [r.materials.coat, r.materials.lining], of = r.pelvis.children.filter((o) => o.isMesh && mats.includes(o.material) && !o.userData.rigidBatch), all = [], tris = [], from = new Map();
    for (const o of of) {
      const G = o.geometry.attributes.position, X = o.geometry.index;
      from.set(o, all.length / 3);
      for (let i = 0; i < (X ? X.count : G.count); i++) tris.push(from.get(o) + (X ? X.getX(i) : i));
      for (let i = 0; i < G.count; i++) all.push(...v.fromBufferAttribute(G, i).applyMatrix4(m.compose(o.position, o.quaternion, o.scale)).toArray());
    }
    // (small loose pieces beside his knees are his trousers', cut out of them)
    const bits = loose?.(all, tris) ?? [], patch = ({ size, lo, hi } = {}) => size < 80 && hi[1] < -0.3 && Math.abs(Math.abs(Math.atan2(lo[0] + hi[0], lo[2] + hi[2]) * 180 / Math.PI) - 70) < 30;
    of.forEach((o) => {
      const k = from.get(o), n = o.geometry.attributes.position.count, at = [], drop = [], bind = Float32Array.from(all.slice(k * 3, (k + n) * 3));
      for (let i = 0; i < n; i++) if (all[(k + i) * 3 + 1] < 0.02 && !patch(bits[k + i])) at.push([i, all[(k + i) * 3], all[(k + i) * 3 + 2]]), drop.push(0.02 - all[(k + i) * 3 + 1]);
      share(pcs, at, drop, (q) => ({ mesh: o, ...q, n: q.idx.length, bind, hips: true }));
    });
    out.push(...pcs.filter((p) => p.parts.length));
  }
  for (const p of out) {
    p.len = 0;
    for (const q of p.parts) for (const x of q.drop) p.len = Math.max(p.len, x);
    // bands of a hand's width down it, for its line
    p.bands = Math.max(2, Math.round(p.len / 0.12));
    for (const q of p.parts) q.band = Array.from(q.drop, (x) => (x < 0.02 ? 0 : Math.min(p.bands, 1 + Math.floor((x / p.len) * (p.bands - 0.001)))));
    // (a model's cloth has folds of its own: how far its line bends as it is built)
    const L = bandsOf(p, (q, k) => q.bind?.subarray(q.idx[k] * 3, q.idx[k] * 3 + 3));
    p.own = L.map((_, k) => (k > 1 ? ang(L[k - 2], L[k - 1], L[k]) : 0));
  }
  return out;
}
/** The middle of each band of a piece that has any, from the top. */
function bandsOf(p, at) {
  const sum = Array.from({ length: p.bands + 1 }, () => [0, 0, 0, 0]);
  for (const q of p.parts) for (let k = 0; k < q.n; k++) {
    const v = at(q, k), b = sum[q.band[k]];
    if (v) (b[0] += v[0]), (b[1] += v[1]), (b[2] += v[2]), b[3]++;
  }
  return sum.filter((b) => b[3] > 0).map((b) => [b[0] / b[3], b[1] / b[3], b[2] / b[3]]);
}
/** A vertex of Tian Lei's that belongs to a hand or an arm (the wraps at his wrists hang below his belt). */
function handLike(A, p, i) {
  const x = Math.abs(p.rest[i * 3]), y = p.rest[i * 3 + 1];
  return x > 0.21 && y > 0.8;
}

// ---------------------------------------------------------------- his body's own surface
const RINGS = 12, SECT = 16;
/** Per limb the drawn surface as radii round the bone: R(how far along, which way). */
function bodyOf(d, cloth) {
  const r = d.rig, inv = new T.Matrix4(), m = new T.Matrix4(), v = new T.Vector3();
  const J = [['pelvis', r.pelvis, 0.22, -0.13], ['spine', r.spine, 0.2, 0], ['chest', r.chest, 0.26, 0]];
  for (const s of ['R', 'L']) J.push(['thigh' + s, r.legs[s].thigh, 0.02, r.legs[s].shin.position.y], ['shin' + s, r.legs[s].shin, 0, r.legs[s].foot.position.y + 0.03]);
  const of = new Map(J.map((j) => [j[1], j]));
  const L = J.map(([name, joint, top, end]) => ({ name, joint, top, end, pts: [], R: new Float32Array(RINGS * SECT), cx: new Float32Array(RINGS), cz: new Float32Array(RINGS) }));
  const byName = new Map(L.map((x) => [x.name, x]));
  const cl = new Set();
  for (const p of cloth) for (const q of p.parts) if (q.mesh) cl.add(q.mesh);
  r.root.updateMatrixWorld(true);
  /** A triangle of a limb's own surface, as points a centimetre and a half apart (his plates are larger than the bins). */
  const tri = (L, a, b, c) => {
    const m = Math.max(1, Math.min(24, Math.ceil(Math.max(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), Math.hypot(b[0] - c[0], b[1] - c[1], b[2] - c[2]), Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2])) / 0.015)));
    for (let u = 0; u <= m; u++) for (let v = 0; v <= m - u; v++) { const p = u / m, q = v / m, r = 1 - p - q; L.push([a[0] * r + b[0] * p + c[0] * q, a[1] * r + b[1] * p + c[1] * q, a[2] * r + b[2] * p + c[2] * q]); }
  };
  /** The triangles of a geometry whose corners all lie on one limb (`at`: a vertex's limb and place, or null). */
  const skin = (geo, n, at) => {
    const I = geo.index, c = I ? I.count : n, P = Array.from({ length: n }, (_, i) => at(i));
    for (let i = 0; i + 2 < c; i += 3) {
      const [x, y, z] = [0, 1, 2].map((k) => P[I ? I.getX(i + k) : i + k]);
      if (x && y && z && x.n === y.n && y.n === z.n) tri(byName.get(x.n).pts, x.p, y.p, z.p);
    }
  };
  const A = r.root.userData.tripoSkin, C = r.root.userData.halSkin;
  if (A?.parts) {
    const names = A.joints.map((j) => of.get(j)?.[0]);
    for (const p of A.parts) {
      if (p.mesh.name !== 'tripo.pants' && p.mesh.name !== 'tripo.skin' && p.mesh.name !== 'tripo.coat') continue;
      skin(p.geo, p.rest.length / 3, (i) => {
        let b = 0;
        for (let k = 1; k < 4; k++) if (p.jw[i * 4 + k] > p.jw[i * 4 + b]) b = k;
        const n = names[p.ji[i * 4 + b]];
        if (!n || p.cloth?.has(i) || p.jw[i * 4 + b] < 0.6 || (p.mesh.name === 'tripo.coat' && (p.rest[i * 3 + 1] < SEAT || !/chest|spine|pelvis/.test(n)))) return null;
        v.set(p.rest[i * 3], p.rest[i * 3 + 1], p.rest[i * 3 + 2]).applyMatrix4(A.binv[p.ji[i * 4 + b]]);
        return { n, p: [v.x, v.y, v.z] };
      });
    }
  } else if (C?.parts) {
    const names = C.joints.map((j) => of.get(j)?.[0]);
    for (const p of C.parts) {
      if (p.mat === 'cape') continue;
      skin(p.geo, p.src.length, (i) => {
        const s = p.src[i];
        let b = -1, w = 0;
        for (let k = C.off0[s]; k < C.off0[s + 1]; k++) if (C.ww0[k] > w) (w = C.ww0[k]), (b = C.jj0[k]);
        const n = names[b];
        if (!n || w < 0.6) return null;
        v.set(C.rest[s * 3], C.rest[s * 3 + 1], C.rest[s * 3 + 2]).applyMatrix4(C.maps[b]);
        return { n, p: [v.x, v.y, v.z] };
      });
    }
  } else {
    r.root.traverse((o) => {
      if (!o.isMesh || o.userData.rigidBatch || cl.has(o) || o.isInstancedMesh) return;
      if (/shoulder|belt|sheath/i.test(o.name)) return;
      for (let n = o; n && n !== r.root; n = n.parent) if (!n.visible) return;
      let j = o.parent;
      while (j && !of.has(j) && !Object.values(r.arms).some((a) => a.upper === j) && j !== r.head && j !== r.root) j = j.parent;
      if (!of.has(j)) return;
      inv.copy(j.matrixWorld).invert();
      m.multiplyMatrices(inv, o.matrixWorld);
      const P = o.geometry.attributes.position, n = of.get(j)[0];
      skin(o.geometry, P.count, (i) => ({ n, p: v.fromBufferAttribute(P, i).applyMatrix4(m).toArray() }));
    });
  }
  for (const b of L) {
    const h = b.end - b.top, bin = Array.from({ length: RINGS }, () => []);
    for (const p of b.pts) {
      const t = (p[1] - b.top) / h;
      if (t > -0.04 && t < 1.04) bin[Math.max(0, Math.min(RINGS - 1, Math.floor(t * RINGS)))].push(p);
    }
    for (let k = 0; k < RINGS; k++) {
      const q = bin[k];
      if (q.length < 3) continue;
      const lo = [9, 9], hi = [-9, -9];
      for (const p of q) for (const [i, a] of [[0, 0], [1, 2]]) { lo[i] = Math.min(lo[i], p[a]); hi[i] = Math.max(hi[i], p[a]); }
      b.cx[k] = (lo[0] + hi[0]) / 2;
      b.cz[k] = (lo[1] + hi[1]) / 2;
      const s = Array.from({ length: SECT }, () => []);
      for (const p of q) {
        const x = p[0] - b.cx[k], z = p[2] - b.cz[k];
        s[Math.floor(((Math.atan2(z, x) / (2 * Math.PI) + 1) % 1) * SECT)].push(Math.hypot(x, z));
      }
      for (let a = 0; a < SECT; a++) { const w = s[a].sort((x, y) => x - y); b.R[k * SECT + a] = w.length ? w[Math.floor((w.length - 1) * 0.6)] : 0; }
      // (a sector nothing falls in: between its neighbours)
      for (let pass = 0; pass < SECT; pass++) for (let a = 0; a < SECT; a++) if (!b.R[k * SECT + a]) { const x = b.R[k * SECT + (a + 1) % SECT], y = b.R[k * SECT + (a + SECT - 1) % SECT]; if (x || y) b.R[k * SECT + a] = x && y ? Math.min(x, y) : (x || y) * 0.9; }
    }
    b.h = h;
    b.far = Math.max(...b.R) + 0.05;
    b.inv = new Float64Array(12);
  }
  return L;
}
/** How deep (m) a point of the limb's own frame lies under its surface (negative: outside). */
function depth(b, x, y, z) {
  const t = (y - b.top) / b.h;
  if (t < 0 || t >= 1) return -1;
  const f = t * RINGS - 0.5, k0 = Math.max(0, Math.min(RINGS - 1, Math.floor(f))), k1 = Math.min(RINGS - 1, k0 + 1), w = Math.max(0, Math.min(1, f - k0));
  const dx = x - (b.cx[k0] * (1 - w) + b.cx[k1] * w), dz = z - (b.cz[k0] * (1 - w) + b.cz[k1] * w), q = dx * dx + dz * dz;
  if (q > b.far * b.far) return -1;
  const a = ((Math.atan2(dz, dx) / (2 * Math.PI) + 1) % 1) * SECT - 0.5, a0 = (Math.floor(a) + SECT) % SECT, a1 = (a0 + 1) % SECT, s = a - Math.floor(a);
  const R = (b.R[k0 * SECT + a0] * (1 - s) + b.R[k0 * SECT + a1] * s) * (1 - w) + (b.R[k1 * SECT + a0] * (1 - s) + b.R[k1 * SECT + a1] * s) * w;
  return R - Math.sqrt(q);
}

// ---------------------------------------------------------------- a skinned body: its own triangles as they are drawn
/** The surface a skinned figure is drawn with, his cloth left out: how far behind it a point lies. Its limbs bend and stretch, so an
 *  outline on a bone is wrong round his hips; the nearest triangle is not. */
class Hide {
  constructor(d, cloth) {
    const r = d.rig, A = r.root.userData.tripoSkin, C = r.root.userData.halSkin, T = [];
    // (his trunk and his legs: what hangs lies on his shoulders and his arms go through it at will)
    const J = (A ?? C).joints, mine = J.map((j) => { for (let o = j; o; o = o.parent) if (o === r.head || o === r.arms.R.upper || o === r.arms.L.upper) return false; return true; });
    const on = A ? (p, i) => { let b = 0; for (let k = 1; k < 4; k++) if (p.jw[i * 4 + k] > p.jw[i * 4 + b]) b = k; return mine[p.ji[i * 4 + b]]; }
      : (p, i) => { const s = p.src[i]; let b = -1, w = 0; for (let k = C.off0[s]; k < C.off0[s + 1]; k++) if (C.ww0[k] > w) (w = C.ww0[k]), (b = C.jj0[k]); return mine[b]; };
    for (const p of A?.parts ?? C.parts) {
      const ink = A ? p.mesh.name.split('.')[1] : p.mat, G = p.geo, n = G.attributes.position.count, I = G.index?.array ?? Uint32Array.from({ length: n }, (_, i) => i), own = new Set();
      if (!(A ? ['pants', 'coat'] : ['suit', 'boot', 'skin']).includes(ink)) continue; // (his gold is thin plates, open behind)
      for (const q of cloth) for (const w of q.parts) if (w.geo === G) for (const i of w.idx) own.add(i);
      const rest = A ? p.rest : Float32Array.from({ length: n * 3 }, (_, k) => C.rest[p.src[(k / 3) | 0] * 3 + (k % 3)]);
      for (let i = 0; i + 2 < I.length; i += 3) if (!own.has(I[i]) && !own.has(I[i + 1]) && !own.has(I[i + 2]) && on(p, I[i]) && on(p, I[i + 1]) && on(p, I[i + 2])) T.push([G, I[i], I[i + 1], I[i + 2], rest]);
    }
    this.T = T;
    this.v = new Float64Array(T.length * 13); // a, b - a, c - a, its middle, how far its corners are
    this.n = new Float64Array(T.length * 3);
  }

  /** Where it is drawn now (`rest`: as he is built). */
  read(rest) {
    const { T, v, n } = this;
    for (let t = 0; t < T.length; t++) {
      const [G, i, j, k, R] = T[t], P = rest ? R : G.attributes.position.array, o = t * 13;
      for (let q = 0; q < 3; q++) {
        const a = P[i * 3 + q], b = P[j * 3 + q], c = P[k * 3 + q];
        v[o + q] = a;
        v[o + 3 + q] = b - a;
        v[o + 6 + q] = c - a;
        v[o + 9 + q] = (a + b + c) / 3;
      }
      let far = 0;
      for (const w of [i, j, k]) far = Math.max(far, Math.hypot(P[w * 3] - v[o + 9], P[w * 3 + 1] - v[o + 10], P[w * 3 + 2] - v[o + 11]));
      v[o + 12] = far;
      const x = v[o + 4] * v[o + 8] - v[o + 5] * v[o + 7], y = v[o + 5] * v[o + 6] - v[o + 3] * v[o + 8], z = v[o + 3] * v[o + 7] - v[o + 4] * v[o + 6], l = Math.hypot(x, y, z) || 1;
      n[t * 3] = x / l;
      n[t * 3 + 1] = y / l;
      n[t * 3 + 2] = z / l;
    }
  }

  depth(x, y, z) {
    const { v, n } = this;
    let best = 0.09, side = 1, sure = 0; // (deeper than half a thigh it is another surface's back: a model has none under a cape)
    for (let t = 0, o = 0; o < v.length; t++, o += 13) {
      const dx = x - v[o + 9], dy = y - v[o + 10], dz = z - v[o + 11], m = best + v[o + 12] + 1e-5;
      if (dx * dx + dy * dy + dz * dz > m * m) continue;
      // (the nearest point of the triangle)
      const px = x - v[o], py = y - v[o + 1], pz = z - v[o + 2], a = v[o + 3], b = v[o + 4], c = v[o + 5], e = v[o + 6], f = v[o + 7], g = v[o + 8];
      const d1 = a * px + b * py + c * pz, d2 = e * px + f * py + g * pz, aa = a * a + b * b + c * c, bb = e * e + f * f + g * g, ab = a * e + b * f + c * g;
      let u, w;
      const d3 = d1 - aa, d4 = d2 - ab, d5 = d1 - ab, d6 = d2 - bb, vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
      if (d1 <= 0 && d2 <= 0) (u = 0), (w = 0);
      else if (d3 >= 0 && d4 <= d3) (u = 1), (w = 0);
      else if (vc <= 0 && d1 >= 0 && d3 <= 0) (u = d1 / (d1 - d3)), (w = 0);
      else if (d6 >= 0 && d5 <= d6) (u = 0), (w = 1);
      else if (vb <= 0 && d2 >= 0 && d6 <= 0) (u = 0), (w = d2 / (d2 - d6));
      else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) (w = (d4 - d3) / (d4 - d3 + d5 - d6)), (u = 1 - w);
      else { const k = 1 / (va + vb + vc); (u = vb * k), (w = vc * k); }
      const qx = px - a * u - e * w, qy = py - b * u - f * w, qz = pz - c * u - g * w, l = Math.hypot(qx, qy, qz);
      if (l > best + 1e-6) continue;
      const cos = l > 1e-9 ? (qx * n[t * 3] + qy * n[t * 3 + 1] + qz * n[t * 3 + 2]) / l : 1;
      if (l > best - 1e-6 && Math.abs(cos) <= sure) continue; // (on an edge: the one it faces most squarely)
      best = Math.min(best, l);
      side = cos;
      sure = Math.abs(cos);
    }
    return side < -0.7 ? best : -best; // (past an open edge of his jacket: neither in nor out)
  }
}

// ---------------------------------------------------------------- one frame
const ARC = 6, QA = new T.Quaternion(), QB = new T.Quaternion();
const WHY = new Map(); // (--why: which piece goes into what of him, how far down it, in how many frames)
const zero = () => ({ frames: 0, under: 0, deep: 0, inside: 0, in: 0, level: 0, bend: 0, ang: 0, fold: 0, fang: 0, jump: 0, far: 0, front: 0, rest: 0, fast: 0, long: 0, at: {} });
class Reader {
  constructor(d) {
    this.d = d;
    this.P = piecesOf(d);
    const skin = d.rig.root.userData.tripoSkin?.parts || d.rig.root.userData.halSkin;
    this.hide = skin ? new Hide(d, this.P) : null;
    this.B = skin ? [] : bodyOf(d, this.P);
    this.m = new T.Matrix4();
    this.ri = new T.Matrix4();
    for (const p of this.P) for (const q of p.parts) {
      q.now = new Float32Array(q.n * 3);
      q.was = new Float32Array(q.n * 3);
      q.run = new Uint8Array(q.n);
      q.skip = new Uint8Array(q.n * Math.max(1, this.B.length));
      q.nth = this.hide ? Math.max(1, Math.round(q.n / 60)) : 1; // (of a model, some sixty a piece: each is held against all his triangles)
    }
    this.rest();
    this.fresh = true;
    this.why = new Set();
  }

  /** Which vertices lie inside him as he is built: not counted against that limb. */
  rest() {
    const r = this.d.rig, v = new T.Vector3(), m = new T.Matrix4(), i = new T.Matrix4();
    const st = (o) => { const M = new T.Matrix4(); for (let n = o; n && n !== r.pelvis; n = n.parent) M.premultiply(new T.Matrix4().makeTranslation(n.position.x, n.position.y, n.position.z)); return M; };
    // (in the pelvis's frame, every joint of his unturned)
    const up = new T.Matrix4();
    const A = r.root.userData.tripoSkin, C = r.root.userData.halSkin;
    if (this.hide) {
      this.hide.read(true);
      for (const p of this.P) for (const q of p.parts) for (let k = 0; k < q.n; k += q.nth) {
        v.fromArray(q.bind, q.idx[k] * 3);
        // (what is built between his thighs is between them still: a fold of the skirt nobody sees)
        if (this.hide.depth(v.x, v.y, v.z) > 0.004 || (A && Math.hypot(v.x, v.z) < 0.12)) q.skip[k] = 1;
      }
      return;
    }
    for (const p of this.P) for (const q of p.parts) {
      if (q.bind) {
        // (a model's: where the build has its joints)
        this.B.forEach((b, bi) => {
          if (q.hips) i.copy(st(b.joint)).invert();
          else if (A) i.copy(A.binv[A.joints.indexOf(b.joint)]);
          else i.copy(C.maps[C.joints.indexOf(b.joint)]);
          for (let k = 0; k < q.n; k++) {
            v.fromArray(q.bind, q.idx[k] * 3).applyMatrix4(i);
            if (depth(b, v.x, v.y, v.z) > 0.004) q.skip[k * this.B.length + bi] = 1;
          }
        });
        continue;
      }
      if (!q.rest) continue;
      const base = q.base;
      m.compose(base.position, base.quaternion, base.scale);
      for (let n = base.parent; n && n !== r.pelvis && n !== r.body; n = n.parent) m.premultiply(up.makeTranslation(n.position.x, n.position.y, n.position.z));
      this.B.forEach((b, bi) => {
        i.copy(st(b.joint)).invert();
        for (let k = 0; k < q.n; k++) {
          v.fromArray(q.rest, k * 3).applyMatrix4(m).applyMatrix4(i);
          if (depth(b, v.x, v.y, v.z) > 0.004) q.skip[k * this.B.length + bi] = 1;
        }
      });
    }
  }

  /** Every vertex where it is drawn now: his root's frame, model metres. */
  read() {
    const d = this.d, r = d.rig, S = d.drawn?.B?.cloth, soft = S?.on ? S : null;
    this.ri.copy(r.root.matrixWorld).invert();
    for (const p of this.P) for (const q of p.parts) {
      const t = q.was;
      q.was = q.now;
      q.now = t;
      let src, stride = null, v0 = 0;
      const R = soft && q.mesh ? soft.rangeOf(q.mesh) : null;
      if (q.mesh) { q.vis = true; for (let o = q.mesh; o && o !== r.root; o = o.parent) if (!o.visible) q.vis = false; } else q.vis = q.on();
      if (!q.vis) continue;
      if (R) (src = R.array), (v0 = R.v0);
      else src = (q.mesh ? q.mesh.geometry : q.geo).attributes.position.array;
      const e = q.mesh && !R ? this.m.multiplyMatrices(this.ri, q.mesh.matrixWorld).elements : null, o = q.now;
      for (let k = 0; k < q.n; k++) {
        const i = (v0 + (q.idx ? q.idx[k] : k)) * 3, x = src[i], y = src[i + 1], z = src[i + 2];
        if (e) {
          o[k * 3] = e[0] * x + e[4] * y + e[8] * z + e[12];
          o[k * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
          o[k * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        } else { o[k * 3] = x; o[k * 3 + 1] = y; o[k * 3 + 2] = z; }
      }
    }
  }

  /** Count this frame into `L`. */
  frame(L, S) {
    const d = this.d, r = d.rig, size = d.drawScale, floor = -d.position.y / size;
    this.read();
    L.frames++;
    const root = r.root.matrixWorld, at = (j) => { const e = this.m.multiplyMatrices(this.ri, j.matrixWorld).elements; return e; };
    const ce = at(r.chest).slice(), pe = at(r.pelvis).slice(), yaw = d.object3d.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw), hw = r.pelvis.matrixWorld.elements;
    void root;
    // (put somewhere else, or turned right round, between two frames: a blink's, not the cloth's)
    if (this.hw && (Math.hypot(hw[12] - this.hw[0], hw[13] - this.hw[1], hw[14] - this.hw[2]) > 0.6 * (60 / FPS) || Math.abs(Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw))) > 1.05 * (60 / FPS))) this.fresh = true;
    this.hw = [hw[12], hw[13], hw[14]];
    for (const b of this.B) {
      const e = this.m.multiplyMatrices(this.ri, b.joint.matrixWorld).invert().elements;
      for (let i = 0; i < 12; i++) b.inv[i] = e[[0, 4, 8, 12, 1, 5, 9, 13, 2, 6, 10, 14][i]];
    }
    const spin = Math.abs(Math.atan2(Math.sin(yaw - (this.yaw ?? yaw)), Math.cos(yaw - (this.yaw ?? yaw)))) / DT + Math.abs(this.twist(r)) / DT;
    const free = d.position.y > 0.08 || spin > 7 || pe[13] - floor > 1.25;
    this.free = free ? 0.25 : Math.max(0, (this.free ?? 0) - DT);
    this.hide?.read(false);
    // (how long he has been still: none of his joints faster than 12 cm a second)
    const J0 = [r.pelvis, r.chest, r.legs.R.thigh, r.legs.R.shin, r.legs.L.thigh, r.legs.L.shin].flatMap((j) => { const e = j.matrixWorld.elements; return [e[12], e[13], e[14], e[12] - 0.4 * e[4], e[13] - 0.4 * e[5], e[14] - 0.4 * e[6]]; });
    this.still = !this.fresh && this.J0 && J0.every((x, i) => Math.abs(x - this.J0[i]) < 0.12 * DT) ? (this.still ?? 0) + DT : 0;
    this.J0 = J0;
    let under = 0, inside = 0, level = false, bend = 0, fold = 0, jump = 0, front = false, fast = 0;
    const note = (k, v, p) => { if (v > (L.at[k]?.v ?? 0)) L.at[k] = { v, t: S.t, p: p.name }; };
    for (const p of this.P) {
      const sum = Array.from({ length: p.bands + 1 }, () => [0, 0, 0, 0, 0, 0, 0]); // (where, how many; how many looked at, how many of them on something, how many only just)
      {
        const e = this.m.multiplyMatrices(this.ri, (p.from ?? r.pelvis).matrixWorld).elements, t = p.was ?? new Float64Array(12);
        p.was = p.now ?? new Float64Array(12);
        p.now = t;
        for (let i = 0; i < 12; i++) t[i] = e[[0, 4, 8, 12, 1, 5, 9, 13, 2, 6, 10, 14][i]];
        // (how that joint turned since, on the axes of his root now: ARC steps of it)
        if (this.hip) {
          const O = this.hip, W = p.was, k = c * O.c + s * O.s, n = c * O.s - s * O.c, M = this.m.set(k * W[0] + n * W[8], k * W[1] + n * W[9], k * W[2] + n * W[10], 0, W[4], W[5], W[6], 0, -n * W[0] + k * W[8], -n * W[1] + k * W[9], -n * W[2] + k * W[10], 0, 0, 0, 0, 1);
          QA.setFromRotationMatrix(M);
          QB.setFromRotationMatrix(this.m.set(t[0], t[1], t[2], 0, t[4], t[5], t[6], 0, t[8], t[9], t[10], 0, 0, 0, 0, 1)).multiply(QA.invert());
          p.turn ??= Array.from({ length: ARC + 1 }, () => new Float64Array(9));
          for (let i = 0; i <= ARC; i++) {
            const e = this.m.makeRotationFromQuaternion(QA.identity().slerp(QB, i / ARC)).elements;
            p.turn[i].set([e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]]);
          }
        }
      }
      for (const q of p.parts) {
        if (!q.vis) continue;
        const P = q.now, W = q.was;
        for (let k = 0; k < q.n; k++) {
          const x = P[k * 3], y = P[k * 3 + 1], z = P[k * 3 + 2], bd = sum[q.band[k]];
          bd[0] += x; bd[1] += y; bd[2] += z; bd[3]++;
          if (floor - y > under) (under = floor - y), note('under', under, p);
          let deep = 0, who = null, off = y - floor - 0.02;
          if (this.hide && k % q.nth === 0) {
            const g = this.hide.depth(x, y, z);
            off = Math.min(off, -g);
            if (!q.skip[k] && q.drop[k] > 0.06) (deep = Math.max(0, g)), (who = this.hide);
          }
          for (let j = 0; j < this.B.length; j++) {
            const b = this.B[j], e = b.inv, h = e[4] * x + e[5] * y + e[6] * z + e[7];
            if (h > b.top || h < b.end) continue;
            const g = depth(b, e[0] * x + e[1] * y + e[2] * z + e[3], h, e[8] * x + e[9] * y + e[10] * z + e[11]);
            off = Math.min(off, -g);
            if (q.skip[k * this.B.length + j]) continue;
            if (q.drop[k] < TUCK && j < 3) continue; // (what is sewn under his belt or his collar)
            if (g > deep) (deep = g), (who = b);
          }
          if (!this.hide || k % q.nth === 0) (bd[4]++), (bd[5] += off < 0.035 ? 1 : 0), (bd[6] += Math.abs(off) < 0.035 ? 1 : 0);
          q.run[k] = deep > 0.03 ? Math.min(250, q.run[k] + 1) : 0;
          if (q.run[k] > 2) {
            if (deep > inside) (inside = deep), note('inside', deep, p);
            if (opt.why) this.why.add(`${p.name} in ${who.name ?? 'him'} band ${q.band[k]}/${p.bands}`);
          }
          if (this.still > 0.4 && q.seen) {
            const w = Math.hypot(x - W[k * 3], y - W[k * 3 + 1], z - W[k * 3 + 2]) / DT;
            if (w > fast) (fast = w), w > 0.5 && note('rest', w, p);
          }
          if (!this.fresh && q.seen) {
            // (his own travel out of it, about the joint it hangs from; staying behind as he turns, going round with him and
            // anything between is no jump)
            const O = this.hip, J = p.now, I = p.was, qx = x - J[3], qy = y - J[7], qz = z - J[11], a = W[k * 3] - I[3], ty = W[k * 3 + 1] - I[7], b = W[k * 3 + 2] - I[11];
            const cc = c * O.c + s * O.s, ss = c * O.s - s * O.c, tx = cc * a + ss * b, tz = cc * b - ss * a;
            let g = 9, lx, ly, lz;
            for (let i = 0; i <= ARC && g > jump; i++) {
              const M = p.turn[i], ux = M[0] * tx + M[1] * ty + M[2] * tz, uy = M[3] * tx + M[4] * ty + M[5] * tz, uz = M[6] * tx + M[7] * ty + M[8] * tz;
              if (i) {
                // (the nearest place on the way from the last to this)
                const dx = ux - lx, dy = uy - ly, dz = uz - lz, l = dx * dx + dy * dy + dz * dz, f = l > 1e-12 ? Math.max(0, Math.min(1, ((qx - lx) * dx + (qy - ly) * dy + (qz - lz) * dz) / l)) : 0;
                g = Math.min(g, Math.hypot(qx - lx - dx * f, qy - ly - dy * f, qz - lz - dz * f));
              } else g = Math.hypot(qx - ux, qy - uy, qz - uz);
              (lx = ux), (ly = uy), (lz = uz);
            }
            if (g > jump) (jump = g), note('jump', g, p);
          }
        }
        q.seen = true;
      }
      const line = sum.filter((b) => b[3] > 0).map((b) => [b[0] / b[3], b[1] / b[3], b[2] / b[3], b[5] > 0.12 * b[4], b[6] > 0.5 * b[4]]);
      if (line.length > 1) {
        const a = line[0], b = line[line.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        const lying = b[1] - floor < 0.14 || pe[13] - floor < 0.42, on = line.filter((q, k) => k && q[4]).length * 2 >= line.length - 1; // (on: it lies over a leg of his)
        p.lev = !this.free && !lying && !on && Math.abs(b[1] - a[1]) < 0.174 * l ? (p.lev ?? 0) + 1 : 0;
        if (p.lev > 0.2 * FPS) (level = true), note('level', p.lev / FPS, p);
        for (let k = 2; k < line.length; k++) {
          const g = ang(line[k - 2], line[k - 1], line[k]) - (p.own[k] ?? 0);
          if (line[k - 2][3] || line[k - 1][3] || line[k][3]) g > fold && ((fold = g), note('fold', g, p));
          else if (g > bend) (bend = g), note('bend', g, p);
        }
        let run = 0;
        for (let k = 1; k < line.length; k++) run += Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1], line[k][2] - line[k - 1][2]);
        p.run0 ??= run;
        // (ahead of his hips, and of his shoulders when he leans over them)
        const J = p.from === r.chest ? ce : pe, hl = Math.hypot(J[8], J[10]) || 1, hx = J[8] / hl, hz = J[10] / hl, fz = hx * (b[0] - pe[12]) + hz * (b[2] - pe[14]) - Math.max(0, hx * (ce[12] - pe[12]) + hz * (ce[14] - pe[14]));
        if (p.back && fz > 0.12 && !lying && pe[5] > 0.35) (front = true), note('front', fz, p);
        if (S.trace === p.name) print(`${S.t.toFixed(3)} ${p.name} hip ${(pe[13] - floor).toFixed(2)} y ${d.position.y.toFixed(2)} v ${Math.hypot(d.pilot.groundVel.x, d.pilot.groundVel.z).toFixed(1)} spin ${spin.toFixed(1)} | ` + line.map((q) => q.slice(0, 3).map((x) => x.toFixed(2)).join(',') + (q[3] ? '*' : '')).join('  '));
      }
    }
    this.hip = { x: pe[12], y: pe[13], z: pe[14], c, s };
    this.yaw = yaw;
    if (under > 0.02) L.under++;
    if (inside > 0) L.inside++;
    if (opt.why) { for (const w of this.why) WHY.set(w, (WHY.get(w) ?? 0) + 1); this.why.clear(); }
    if (level) L.level++;
    if (bend > 45) L.bend++;
    if (fold > 45) L.fold++;
    if (jump > 0.2 * (60 / FPS)) L.jump++;
    if (front) L.front++;
    if (fast > 0.5) L.rest++;
    L.fast = Math.max(L.fast, fast);
    L.deep = Math.max(L.deep, under);
    L.in = Math.max(L.in, inside);
    L.ang = Math.max(L.ang, bend);
    L.fang = Math.max(L.fang, fold);
    L.far = Math.max(L.far, jump);
    this.fresh = false;
  }

  /** How far his hips have turned in his own space since the last frame (rad about y). */
  twist(r) {
    const e = this.m.multiplyMatrices(this.ri, r.pelvis.matrixWorld).elements, a = Math.atan2(e[8], e[10]), w = this.tw ?? a;
    this.tw = a;
    return Math.atan2(Math.sin(a - w), Math.cos(a - w));
  }

  /** He was put somewhere else: nothing moved. */
  cut() {
    this.fresh = true;
    for (const p of this.P) {
      p.lev = 0;
      for (const q of p.parts) (q.seen = false), q.run.fill(0);
    }
  }
}
function ang(a, b, c) {
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], u = c[0] - b[0], v = c[1] - b[1], w = c[2] - b[2];
  const l = Math.hypot(x, y, z) * Math.hypot(u, v, w);
  return l < 1e-6 ? 0 : (Math.acos(Math.max(-1, Math.min(1, (x * u + y * v + z * w) / l))) * 180) / Math.PI;
}

// ---------------------------------------------------------------- the take
const STATES = ['stand', 'approach', 'circle', 'chase', 'pass', 'behind', 'crowd', 'struck', 'stagger', 'break'];
async function play(level, look) {
  setContactMode('b');
  setLook('anatomy', look);
  const G = H.build(level, { bossSeed: Number(opt.seed ?? 1) }), { game } = G, d = game.dragon, p = game.player;
  if (!d?.kit || !d.brain || !d.rig?.pelvis) return null;
  for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 5)); // (the models' halves come by import)
  const C = d.rig.root.userData.halSkin;
  if (C) (C.off0 = C.off), (C.jj0 = C.jj), (C.ww0 = C.ww);
  const tick = G.tick, upd = d.update.bind(d);
  d.update = (dt) => { upd(dt); d.stepEnd(); };
  G.tick = (dt) => { d.stepBegin(); tick(dt); };
  const R = new Reader(d), by = new Map(), K = d.kit;
  const took = [];
  let label = '', t = 0;
  const [trL, trP] = (opt.trace ?? '').split(':');
  const run = (n, each) => {
    for (let i = 0; i < n; i++) {
      if (each?.(i) === false) return;
      p.hp = p.maxHp;
      const S = d.drawn?.B?.cloth;
      if (S && !S.timed) {
        S.timed = true;
        const f = S.step;
        S.step = (...a) => { const t0 = performance.now(), r = f.apply(S, a); took.push(performance.now() - t0); return r; };
      }
      G.tick(DT);
      t += DT;
      if (!label) { R.read(); continue; }
      let L = by.get(label);
      if (!L) by.set(label, (L = zero()));
      R.frame(L, { t: d.brain.act?.t ?? t, trace: trL === label ? trP : null });
    }
  };
  run(12);
  game.flow.debug.toState('boss');
  d.debug.setAI(false);
  p.debug.god = true;
  run(40);
  const home = (dist, n = 30) => {
    d.position.x = d.position.z = 0;
    d.yaw = Math.PI;
    p.debug.teleport(0, -dist);
    const was = label;
    label = '';
    run(n, () => { p.debug.teleport(0, -dist); });
    label = was;
    t = 0;
    R.cut();
  };
  const names = K.MOVE_NAMES.filter((n) => !opt.moves || opt.moves.split(',').includes(n));
  const nPh = Math.max(1, K.maxPhase ?? 3), phases = opt.phases ? opt.phases.split(',').map(Number) : null;
  const calm = () => { const b = d.brain; b.gapT = 99; if (b.counter) b.counter.pending = false; };
  const foot = (name, dist, secs, hero) => {
    home(dist, 24);
    label = name;
    d.debug.setAI(true);
    run(Math.round(secs * FPS), (i) => { calm(); hero?.(i / FPS); });
    d.debug.setAI(false);
    label = '';
  };
  for (let ph = 1; ph <= nPh; ph++) {
    if (ph > 1) {
      label = '';
      if (d.debug.setForm) d.debug.setForm(ph); else { d.enterPhase(ph); d.phase = ph; }
      run(50);
    }
    if (phases && !phases.includes(ph)) continue;
    for (const name of names) {
      const def = K.MOVES[name], w = Array.isArray(def.weight) ? def.weight[ph - 1] ?? 0 : def.weight ?? 0;
      if (def.transition || def.terrain || ph < (def.phase ?? 1) || !(def.counter || def.manual || w > 0)) continue;
      const band = def.band ?? [0, 4], dist = Math.max(2, Math.min(6, (band[0] + Math.min(band[1], 8)) / 2));
      label = `${name} P${ph}`;
      home(dist, 24);
      if (!d.debug.trigger(name)) continue;
      const A = d.brain.act;
      run(8 * FPS, () => d.brain.act === A);
      run(Math.round(0.3 * FPS));
      label = '';
    }
    if (opt.states !== '0' && (!opt.moves || STATES.some((n) => opt.moves.split(',').includes(n)))) {
      const st = (n) => `${n} P${ph}`, at = (x, z) => p.debug.teleport(x, z), want = (n) => !opt.moves || opt.moves.split(',').includes(n);
      if (want('stand')) {
        label = st('stand');
        home(2, 20);
        run(1.5 * FPS);
        label = '';
      }
      if (want('approach')) foot(st('approach'), 9, 3.4);
      if (want('circle')) foot(st('circle'), 3.4, 3.4, (s) => at(d.position.x + Math.sin(s * 1.5 + Math.PI) * 3.4, d.position.z + Math.cos(s * 1.5 + Math.PI) * 3.4));
      if (want('chase')) foot(st('chase'), 6, 3.2, (s) => at(0, -6 - Math.min(1.8, s) * 5.4));
      if (want('pass')) foot(st('pass'), 8, 3, (s) => at(1.1, -8 + s * 6.4));
      if (want('behind')) foot(st('behind'), 3, 2.2, () => at(0.2, 3));
      if (want('crowd')) foot(st('crowd'), 4, 2.4, (s) => at(0, d.position.z - Math.max(0.95, 4 - s * 2.6)));
      if (want('struck')) {
        label = st('struck');
        home(1.9, 10);
        run(3 * FPS, (i) => { p.debug.teleport(0, -1.9); if (i % 23 === 0) G.input.click(0); });
      }
      if (want('stagger')) {
        label = st('stagger');
        home(3, 20);
        d.debug.stagger();
        run(2.4 * FPS);
      }
      if (want('break')) {
        label = st('break');
        home(3, 20);
        d.debug.postureBreak?.();
        run(5 * FPS);
      }
      label = '';
    }
  }
  if (opt.states !== '0' && (!opt.moves || opt.moves.split(',').includes('death'))) {
    label = 'death';
    home(3, 20);
    d.debug.kill();
    run(4.4 * FPS);
  }
  took.sort((a, b) => a - b); // (the middle one: the machine is shared)
  return { by, ms: took[took.length >> 1] ?? 0 };
}

const COLS = ['under', 'inside', 'level', 'bend', 'fold', 'jump', 'front', 'rest'], DEEP = { rest: ['fast', 1, ' m/s'], under: ['deep', 100, ' cm'], inside: ['in', 100, ' cm'], bend: ['ang', 1, ' deg'], fold: ['fang', 1, ' deg'], jump: ['far', 100, ' cm'] };
const table = [];
const total = (by) => {
  const all = zero();
  for (const L of by.values()) {
    for (const c of COLS) all[c] += L[c];
    all.frames += L.frames;
    for (const k of ['deep', 'in', 'ang', 'fang', 'far', 'fast']) all[k] = Math.max(all[k], L[k]);
  }
  return all;
};
for (const L of LEVELS.map((x) => x.id)) {
  if (only && !only.includes(L)) continue;
  const t0 = performance.now(), a = opt.old === '0' ? null : await play(L, '0'), b = LOOK === '0' ? null : await play(L, LOOK);
  if (!a && !b) continue;
  const A = a && total(a.by), B = b && total(b.by), two = (f) => (A ? f(A) : '') + (A && B ? ' -> ' : '') + (B ? f(B) : '');
  print(`${L} (${(A ?? B).frames} frames, ${((performance.now() - t0) / 1000).toFixed(0)} s${b?.ms ? `, ${b.ms.toFixed(3)} ms a frame` : ''})`);
  for (const c of COLS) {
    const D = DEEP[c];
    print(`  ${c.padEnd(7)} ${two((X) => String(X[c]))}${D ? `   worst ${two((X) => (X[D[0]] * D[1]).toFixed(D[1] > 1 || c === 'rest' ? 1 : 0))}${D[2]}` : ''}`);
    const n = Number(opt.worst ?? 0), M = b?.by ?? a.by;
    if (!n) continue;
    const top = [...M].filter(([, x]) => x[c] > 0).sort((x, y) => y[1][c] - x[1][c]).slice(0, n);
    if (top.length) print('            ' + top.map(([k, x]) => `${k} ${a && b ? (a.by.get(k)?.[c] ?? 0) + '->' : ''}${x[c]} (${x.at[c]?.p ?? '?'} ${D ? (x[D[0]] * D[1]).toFixed(c === 'rest' ? 1 : 0) + D[2] : ''} @${x.at[c]?.t?.toFixed(2)})`).join(' · '));
  }
  if (opt.why) { print('  ' + [...WHY].sort((a, b) => b[1] - a[1]).slice(0, 18).map(([k, n]) => `${k}: ${n}`).join('\n  ')); WHY.clear(); }
  table.push({ level: L, old: a && Object.fromEntries(a.by), new: b && Object.fromEntries(b.by), ms: b?.ms });
}
if (opt.json) fs.writeFileSync(opt.json, JSON.stringify(table));
process.exit(0);
