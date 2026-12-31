// A BLOW THROUGH HIM, MEASURED (ADR-boss-anatomy, `?anatomy=react`): every reaction of the nine duelists played headless, and in
// each frame both of a boss's bodies read (duelist/drawnBody.js): the one the fight is played on (the figure before the overhaul)
// and the one that is drawn with `?anatomy=<look>`. One run, one seed, the same frames: what is printed is the old body → the new.
//
//   node scripts/bosses/reactMeter.mjs [level,level] [--cases=hitLight,break] [--phases=1] [--look=react] [--json=file]
//        [--trace=case] (every frame of that case, the new body; --of=A the old one) [--tail=0.5] (s that are read after it is over)
//        [--dump=file] (every joint of both bodies in every frame, one JSON line a case: to draw them without a browser)
//
// The cases: a landed cut by where it lands (hitLight, hitHead, hitLeg, hitSide, hitBack, hitHeavy, hitHeavySide), one on top of a
// blow of his own (hitStrike), his reactions by name, the lock (3 s of it, then lost), the break to its end, the execution out of
// it, the death; and as a fight has them: a break and a death that catch him at the contact of a blow of his own (breakMid,
// deathMid), a deathblow that kills him where he kneels (slain). What it reads (model metres; a foot at its own sole, soles.js; times in game seconds, no hit-stop):
//   slide   cm the worst foot is pulled over the floor while it stands (the least any point of its sole moves), in one stand
//   knee    cm the lowest knee's underside is off the floor at its lowest (only where a knee goes down)
//   under   cm the deepest anything is in the floor: soles, knees, hands, elbows, seat, head, the blade's point (Wen Yao's and Lu
//           Wusheng's soles are 4 cm under as they ship: the piece `feet` lifts them; --look=react,feet)
//   both    frames with neither a foot nor a knee nor a hand on the floor, his root on it
//   jump    joints that leave their way by over 14 cm in a frame (his own space; not in a guard's or a clash's first, nor his legs as
//           a blow shoves the root itself)
//   still   s the longest he is one picture (nothing of his chest, head, seat and hands over 1 cm or 1.5 degrees from where it was)
//   cross   cm his feet are apart across him at the least (under 0: crossed)
//   back    deg his trunk leans back at the most
//   out     s the longest his weight, as far as it still runs (its place + its pace × .3 s: what a foot has to be under for him not to
//           fall), is over 4 cm outside what bears him (soles, a knee, a hand, a planted blade)
//   fist    cm his right hand, which hangs in his body's space, comes off the end of its arm (not Lu Wusheng's: his steel is sheathed)
//   peaks   ms after the blow at which the chest, the head, the hands (off his hips) have gone furthest; how far (deg, deg, cm)
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2), opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const [k, ...v] = a.slice(2).split('='); return [k, v.join('=') || '1']; }));
const only = args.find((a) => !a.startsWith('--'))?.split(',') ?? null;
const ROOT = path.resolve(opt.root ?? '.');
const print = (...a) => process.stdout.write(a.join(' ') + '\n');
const u = new URL('http://localhost:5173/');
globalThis.location = { href: u.href, search: '', hash: '', host: u.host, hostname: u.hostname, port: u.port, origin: u.origin, pathname: '/', protocol: 'http:', assign() {}, replace() {}, reload() {} };
try { os.setPriority(5); } catch { /* (as it is) */ }
const said = new Set();
console.log = () => {};
console.warn = console.error = (...a) => { const s = a.map((x) => x?.stack ?? String(x)).join(' ').slice(0, 900); if (!said.has(s)) { said.add(s); if (said.size < 6) print('!!', s); } };
const imp = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
const { makeHarness } = await imp('tests/integration/moveHarness.mjs');
const { setLook } = await imp('src/entities/enemies/duelist/lookSwitch.js');
const { setContactMode } = await imp('src/combat/contact.js');
const { soleOf, outlineOf = (S) => [...S.aft].reverse().concat(S.fore) } = await imp('src/entities/enemies/duelist/soles.js');
const { styleOf } = await imp('src/entities/enemies/duelist/reactPoses.js');
const { LEVELS } = await imp('src/levels/index.js');
const H = await makeHarness(ROOT), DT = 1 / 60, TAIL = Math.round((opt.tail ?? 0.5) * 60);

// ---- a skeleton out of the joints' own numbers (no scene graph)
const rot = (q, x, y, z) => {
  const [a, b, c, w] = q, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x);
  return [x + w * tx + b * tz - c * ty, y + w * ty + c * tx - a * tz, z + w * tz + a * ty - b * tx];
};
const mul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a) => Math.hypot(a[0], a[1], a[2]);
const DEG = 180 / Math.PI;
/** deg between two turns. */
const apart = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))) * DEG;

/** One of his bodies this frame, in his root's space (model m, y up from the floor). `of(joint)` → [px, py, pz, qx, qy, qz, qw]. */
function body(r, of, tip) {
  const at = (P, j) => {
    const n = of(j), v = rot(P.q, n[0], n[1], n[2]);
    return { p: [P.p[0] + v[0], P.p[1] + v[1], P.p[2] + v[2]], q: mul(P.q, [n[3], n[4], n[5], n[6]]) };
  };
  const o = { body: at({ p: [0, 0, 0], q: [0, 0, 0, 1] }, r.body) };
  o.pelvis = at(o.body, r.pelvis);
  o.spine = at(o.pelvis, r.spine);
  o.chest = at(o.spine, r.chest);
  o.head = at(o.chest, r.head);
  o.sword = at(o.body, r.sword);
  const t = rot(o.sword.q, 0, 0, tip);
  o.tip = { p: [o.sword.p[0] + t[0], o.sword.p[1] + t[1], o.sword.p[2] + t[2]], q: o.sword.q };
  for (const s of ['R', 'L']) {
    const U = (o['up' + s] = at(o.chest, r.arms[s].upper)), F = (o['el' + s] = at(U, r.arms[s].fore));
    const h = rot(F.q, 0, -0.27, 0);
    o['ha' + s] = { p: [F.p[0] + h[0], F.p[1] + h[1], F.p[2] + h[2]], q: F.q };
    const T = (o['th' + s] = at(o.pelvis, r.legs[s].thigh)), K = (o['kn' + s] = at(T, r.legs[s].shin));
    o['fo' + s] = at(K, r.legs[s].foot);
  }
  return o;
}

const HAND_R = 0.05; // (what is round a joint: a fist)

/** Where his weight is over the floor (x, z of his root's space). */
function weight(o) {
  let x = 0, z = 0;
  const add = (m, a, b = a) => { x += (m * (a[0] + b[0])) / 2; z += (m * (a[2] + b[2])) / 2; };
  const up = (n, y) => { const v = rot(n.q, 0, y, 0); return [n.p[0] + v[0], n.p[1] + v[1], n.p[2] + v[2]]; };
  add(0.08, up(o.head, 0.14));
  add(0.14, o.pelvis.p);
  add(0.14, o.spine.p);
  add(0.22, up(o.chest, 0.1));
  for (const s of ['R', 'L']) {
    add(0.028, o['up' + s].p, o['el' + s].p);
    add(0.022, o['el' + s].p, o['ha' + s].p);
    add(0.1, o['th' + s].p, o['kn' + s].p);
    add(0.0465, o['kn' + s].p, o['fo' + s].p);
    add(0.0135, o['fo' + s].p);
  }
  return [x, z];
}

/** m the point `q` lies outside the hull of the points `P` (0: over it). */
function outside(q, P) {
  const S = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), x3 = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (L) => { const h = []; for (const p of L) { while (h.length > 1 && x3(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  const H = half(S).concat(half(S.reverse()));
  if (!H.length) return P.length ? Math.hypot(q[0] - P[0][0], q[1] - P[0][1]) : 9;
  let far = 9, inn = H.length > 2;
  for (let i = 0; i < H.length; i++) {
    const a = H[i], b = H[(i + 1) % H.length], ex = b[0] - a[0], ez = b[1] - a[1], l2 = ex * ex + ez * ez || 1e-9, u = Math.max(0, Math.min(1, ((q[0] - a[0]) * ex + (q[1] - a[1]) * ez) / l2));
    far = Math.min(far, Math.hypot(q[0] - a[0] - u * ex, q[1] - a[1] - u * ez));
    if (x3(a, b, q) < 0) inn = false;
  }
  return inn ? 0 : far;
}

class Reader {
  /** `rest`: m his soles are over the floor as he stands (some ship with them under it: soles.js, the piece `feet`). */
  constructor(S, steel, rest = 0, knee = 0.07) {
    this.pts = [0, 1].map((i) => outlineOf(S, i, true)); // R, L
    this.rest = rest;
    this.kneeR = knee; // (its flesh, his plates: reactPoses.js STYLE)
    this.steel = steel;
    this.T = { slide: 0, slideAt: 0, knee: 99, under: 0, underAt: 0, underOf: '', both: 0, jump: 0, jumpAt: '', still: 0, stillAt: 0, cross: 99, back: 0, backAt: 0, swap: 0, out: 0, outAt: 0, outBy: 0, fist: 0, fistAt: 0, frames: 0 };
    this.f = [0, 1].map(() => ({ run: 0, w: null }));
    this.h = [];
    this.pic = null;
    this.track = []; // (chest, head, hands off where they were before the blow)
  }

  read(o, root, t, first) {
    const T = this.T, c = Math.cos(root.yaw), s = Math.sin(root.yaw), Z = root.size;
    const world = (p) => [root.x + Z * (p[0] * c + p[2] * s), root.y + Z * p[1], root.z + Z * (p[2] * c - p[0] * s)];
    const grounded = root.y < 0.03;
    T.frames++;
    const deep = (y, who) => { if (grounded && -y > T.under) { T.under = -y; T.underAt = t; T.underOf = who; } };
    let down = false, lies = false;
    const on = []; // (what bears him; lying on it, the floor does)
    for (let i = 0; i < 2; i++) {
      const k = i ? 'L' : 'R', A = o['fo' + k], F = this.f[i];
      const P = this.pts[i].map((q) => { const v = rot(A.q, 0, q[1], q[0]); return [A.p[0] + v[0], A.p[1] + v[1], A.p[2] + v[2]]; });
      const sole = Math.min(...P.map((v) => v[1])), low = sole - this.rest;
      deep(sole, 'foot' + k);
      const w = P.map(world);
      if (low < 0.03) {
        down = true;
        const x = rot(A.q, 0.045, 0, 0);
        for (const v of P) if (v[1] < this.rest + 0.03) on.push([v[0] + x[0], v[2] + x[2]], [v[0] - x[0], v[2] - x[2]]);
      }
      // (pulled: the least any point on the floor in both frames moved: a foot that rolls or turns has one that stays)
      if (F.w && low < 0.012 && F.low < 0.012 && grounded) {
        let m = 9;
        for (let j = 0; j < P.length; j++) if (P[j][1] < this.rest + 0.02 && F.p[j][1] < this.rest + 0.02) m = Math.min(m, Math.hypot(w[j][0] - F.w[j][0], w[j][2] - F.w[j][2]) / Z);
        if (m < 9) F.run += m;
        if (F.run > T.slide) { T.slide = F.run; T.slideAt = t; }
      } else if (low > 0.015) F.run = 0;
      F.w = w;
      F.p = P;
      F.low = low;
      const K = o['kn' + k].p[1] - this.kneeR;
      if (K < 0.12) T.knee = Math.min(T.knee, K);
      if (K < 0.03) (down = true), on.push([o['kn' + k].p[0], o['kn' + k].p[2]]);
      deep(K, 'knee' + k);
      const h = o['ha' + k].p[1] - HAND_R;
      if (h < 0.04) (down = true), on.push([o['ha' + k].p[0], o['ha' + k].p[2]]);
      deep(h, 'hand' + k);
      deep(o['el' + k].p[1] - HAND_R, 'elbow' + k);
    }
    deep(o.pelvis.p[1] - 0.1, 'seat');
    const loose = len(sub(o.sword.p, o.haR.p));
    if (loose > T.fist) { T.fist = loose; T.fistAt = t; }
    { const v = rot(o.head.q, 0, 0.14, 0); deep(o.head.p[1] + v[1] - 0.1, 'head'); if (o.head.p[1] + v[1] - 0.1 < 0.04 || o.pelvis.p[1] - 0.1 < 0.04) (down = true), (on.length = 0), (lies = true); }
    if (this.steel) deep(o.tip.p[1], 'blade');
    if (grounded && !down) T.both++;
    // (a blade planted in the stones bears him as well)
    if (!lies && this.steel && o.tip.p[1] < 0.04 && o.sword.p[1] < 0.95) on.push([o.tip.p[0], o.tip.p[2]]);
    const m = weight(o), X = root.x / Z + m[0] * c + m[1] * s, Y = root.z / Z + m[1] * c - m[0] * s, q = this.com;
    if (q) (q.vx += ((X - q.x) / DT - q.vx) * 0.4), (q.vz += ((Y - q.z) / DT - q.vz) * 0.4), (q.x = X), (q.z = Y);
    else this.com = { x: X, z: Y, vx: 0, vz: 0 };
    const vx = this.com.vx * 0.3, vz = this.com.vz * 0.3;
    const by = grounded && on.length ? outside([m[0] + vx * c - vz * s, m[1] + vx * s + vz * c], on) : 0;
    this.by = by;
    if (by > 0.04) {
      this.outOf ??= t;
      if (t - this.outOf > T.out) (T.out = t - this.outOf), (T.outAt = this.outOf);
      T.outBy = Math.max(T.outBy, by);
    } else this.outOf = undefined;
    // (across him: his feet on the line of his hips)
    const px = rot(o.pelvis.q, 1, 0, 0), pl = Math.hypot(px[0], px[2]) || 1, gap = ((o.foL.p[0] - o.foR.p[0]) * px[0] + (o.foL.p[2] - o.foR.p[2]) * px[2]) / pl;
    T.cross = Math.min(T.cross, gap);
    const fr = o.foR.p[2] - o.foL.p[2] > 0.05 ? 1 : o.foR.p[2] - o.foL.p[2] < -0.05 ? -1 : 0;
    if (fr && this.front && fr !== this.front) T.swap++;
    if (fr) this.front = fr;
    const tr = sub(o.head.p, o.pelvis.p), lean = Math.atan2(-tr[2], tr[1]) * DEG;
    if (lean > T.back) { T.back = lean; T.backAt = t; }
    const J = ['elR', 'haR', 'elL', 'haL', 'knR', 'foR', 'knL', 'foL'].map((k) => {
      const v = sub(o[k].p, o.pelvis.p), q = o.pelvis.q;
      return rot([-q[0], -q[1], -q[2], q[3]], v[0], v[1], v[2]);
    });
    const [b, a] = this.h;
    if (a && b) for (let i = first === 'arms' ? 0 : first ? 99 : 0; i < (first === 'arms' ? 4 : J.length); i++) {
      const by = Math.hypot(J[i][0] - 2 * b[i][0] + a[i][0], J[i][1] - 2 * b[i][1] + a[i][1], J[i][2] - 2 * b[i][2] + a[i][2]);
      if (by > 0.14) { T.jump++; T.jumpAt += ` ${['elR', 'haR', 'elL', 'haL', 'knR', 'foR', 'knL', 'foL'][i]}@${t.toFixed(2)}`; }
    }
    this.h = [J, b];
    const S = [o.pelvis.p, o.chest.p, o.head.p, o.haR.p, o.haL.p], I = this.pic;
    if (I && Math.max(...S.map((p, i) => len(sub(p, I.S[i])))) < 0.01 && Math.max(apart(o.chest.q, I.Q[0]), apart(o.head.q, I.Q[1])) < 1.5) { if (t - I.t > T.still) { T.still = t - I.t; T.stillAt = I.t; } } else this.pic = { S, Q: [o.chest.q, o.head.q], t };
    if (!this.from) this.from = o;
    // (the hands off his hips: the blow shoves his root in one frame, and what of him stays behind it is not a hand that moved)
    const f = this.from, off = (k) => len(sub(sub(o[k].p, o.pelvis.p), sub(f[k].p, f.pelvis.p)));
    this.track.push({ t, chest: apart(o.chest.q, f.chest.q), head: apart(o.head.q, f.head.q), haR: off('haR'), haL: off('haL'), hips: apart(o.pelvis.q, f.pelvis.q), chestAt: len(sub(o.chest.p, f.chest.p)), hipsAt: len(sub(o.pelvis.p, f.pelvis.p)) });
  }

  /** ms and size of the first swing of each part (its furthest in the first .3 s). */
  peaks() {
    const o = {};
    for (const k of ['chest', 'head', 'haR', 'haL', 'hips']) {
      let best = null;
      for (const r of this.track) if (r.t <= 0.32 && (!best || r[k] > best[k] + 1e-6)) best = r;
      o[k] = best ? [Math.round(best.t * 1000), +(k.startsWith('ha') ? best[k] * 100 : best[k]).toFixed(1)] : [0, 0];
    }
    return o;
  }
}

const HITS = {
  hitLight: { h: 1.25 }, hitHead: { h: 1.62, part: 'head' }, hitLeg: { h: 0.4, part: 'leg', x: 0.12 }, hitSide: { h: 1.25, from: Math.PI / 2, x: 0.16 }, hitBack: { h: 1.25, from: Math.PI },
  hitHeavy: { h: 1.2, heavy: true }, hitHeavySide: { h: 1.2, heavy: true, from: -Math.PI / 2, x: -0.16 },
};
const REACTS = ['ward', 'wardR', 'wardHigh', 'clash', 'deflect', 'flinch', 'backstep', 'sidestep', 'stagger', 'recoil', 'reeling', 'trampled', 'caught', 'surprised', 'blinded', 'crashed', 'bend', 'stop'];
const ALL = [...Object.keys(HITS), 'hitStrike', ...REACTS, 'lock', 'break', 'breakMid', 'executed', 'fall', 'death', 'deathMid', 'slain'];
const FIRST = new Set(['ward', 'wardR', 'wardHigh', 'clash', 'deflect', 'lock']);

function play(level, ph) {
  setContactMode('b');
  setLook('anatomy', opt.look ?? 'react');
  const G = H.build(level, { bossSeed: Number(opt.seed ?? 1) }), { game } = G, d = game.dragon, p = game.player;
  if (!d?.kit || !d.brain || !d.rig?.pelvis) return null;
  const tick = G.tick, upd = d.update.bind(d);
  d.update = (dt) => { upd(dt); d.stepEnd(); };
  G.tick = (dt) => { d.stepBegin(); tick(dt); };
  const S = soleOf(d.kit.id), rows = [];
  const steel = ['ashDisciple', 'starlessLord', 'sheathed'].includes(d.kit.id);
  const tip = d.kit.blade?.tip ?? 0.93, knee = styleOf(d.kit.id).knee;
  let R = null, t = 0;
  const of = (which) => (o) => {
    if (which === 'A') return d.drawn.byNode.get(o).a;
    const P = o.position, Q = o.quaternion;
    return [P.x, P.y, P.z, Q.x, Q.y, Q.z, Q.w];
  };
  // (as they are drawn: the old one's soles where they ship)
  const step = (first = false, only = null) => {
    p.hp = p.maxHp;
    G.tick(DT);
    if (!R || !d.drawn?.on || (only && !only())) return;
    // (what he does next is not this reaction's: a move of his own, but for the change into his next form that it began)
    if (d.mode === 'act' && !d.brain.act?.def?.transition) over = true;
    if (over) return;
    t += DT;
    const both = opt.dump ? {} : null;
    for (const k of ['A', 'B']) {
      const o = body(d.rig, of(k), tip);
      const root = { x: d.position.x, y: d.position.y, z: d.position.z, yaw: k === 'A' ? d.drawn.turn.a : d.object3d.rotation.y, size: d.drawScale };
      if (both) both[k] = o;
      R[k].read(o, root, t, first);
      if (opt.trace && label === opt.trace && k === (opt.of ?? 'B')) trace(o, root, t);
      if (both && k === 'B') dump(t, root, both);
    }
  };
  let label = '', zero = null, over = false;
  const trace = (o, root, tt) => {
    zero ??= [root.x, root.z];
    const f = (v) => v.map((x) => (x * 100).toFixed(0).padStart(4)).join(' '), c = Math.cos(root.yaw), s = Math.sin(root.yaw);
    const pts = { R: outlineOf(S, 0, true), L: outlineOf(S, 1, true) }, low = (k) => Math.min(...pts[k].map((q) => o['fo' + k].p[1] + rot(o['fo' + k].q, 0, q[1], q[0])[1]));
    const e = (q) => { const v = rot(q, 0, 0, 1), up = rot(q, 0, 1, 0); return [Math.atan2(v[0], v[2]) * DEG, Math.atan2(up[2], up[1]) * DEG].map((x) => x.toFixed(0).padStart(4)).join(' '); };
    // (where the lowest point of a sole is in the world, model cm, and the pitch of the foot: + its heel up)
    const on = (k) => {
      const A = o['fo' + k], P = pts[k].map((q) => rot(A.q, 0, q[1], q[0]).map((x, i) => x + A.p[i])), m = P.reduce((a, b) => (b[1] < a[1] - 1e-4 ? b : a)), z = rot(A.q, 0, 0, 1), Z = root.size;
      return `at ${[(root.x - zero[0]) / Z + m[0] * c + m[2] * s, (root.z - zero[1]) / Z + m[2] * c - m[0] * s].map((x) => (x * 100).toFixed(1).padStart(6)).join(' ')} pitch ${(Math.asin(Math.max(-1, Math.min(1, -z[1]))) * DEG).toFixed(0).padStart(3)}`;
    };
    print(`${tt.toFixed(3)} out ${(R[opt.of ?? 'B'].by * 100).toFixed(1).padStart(4)} root ${(((root.x - zero[0]) * Math.sin(root.yaw) + (root.z - zero[1]) * Math.cos(root.yaw)) * 100 / root.size).toFixed(0).padStart(4)} | pelvis ${f(o.pelvis.p)} yaw,lean ${e(o.pelvis.q)} | chest ${e(o.chest.q)} | head ${f(o.head.p)} ${e(o.head.q)} | R foot ${f(o.foR.p)} ${on('R')} low ${(low('R') * 100).toFixed(1).padStart(5)} slid ${(R[opt.of ?? 'B'].f[0].run * 100).toFixed(1).padStart(4)} knee ${f(o.knR.p)} elbow ${f(o.elR.p)} hand ${f(o.haR.p)} | L foot ${f(o.foL.p)} ${on('L')} low ${(low('L') * 100).toFixed(1).padStart(5)} slid ${(R[opt.of ?? 'B'].f[1].run * 100).toFixed(1).padStart(4)} knee ${f(o.knL.p)} elbow ${f(o.elL.p)} hand ${f(o.haL.p)}`);
  };
  const run = (n, each, only) => { for (let i = 0; i < n; i++) { if (each?.(i) === false) return; step(false, only); } };
  const settle = (dist = 2, n = 45) => {
    R = null;
    d.debug.setAI(false);
    for (let i = 0; i < 300 && (d.mode !== 'foot' || d.brain.act); i++) step();
    d.position.x = d.position.z = 0;
    d.position.y = 0;
    d.yaw = Math.PI;
    d.hp = d.maxHp ?? d.hp;
    if ('posture' in d) d.posture = 0;
    for (let i = 0; i < n; i++) { p.debug.teleport(0, -dist); step(); }
  };
  const took = { frames: [] }, cm = (v) => v.map((x) => +(x * 100).toFixed(1));
  const dump = (t, root, bodies) => {
    const one = (o) => {
      const sole = (k) => [S.aft[S.aft.length - 1], S.fore[0], S.fore[S.fore.length - 1]].map((q) => { const v = rot(o['fo' + k].q, 0, q[1], q[0]); return cm([v[0] + o['fo' + k].p[0], v[1] + o['fo' + k].p[1], v[2] + o['fo' + k].p[2]]); });
      const at = (j, x, y, z) => { const v = rot(o[j].q, x, y, z); return cm([v[0] + o[j].p[0], v[1] + o[j].p[1], v[2] + o[j].p[2]]); };
      const q = { solR: sole('R'), solL: sole('L'), top: at('head', 0, 0.26, 0), nose: at('head', 0, 0.14, 0.13), neck: at('chest', 0, 0.31, 0), hipR: at('pelvis', -0.105, -0.05, 0), hipL: at('pelvis', 0.105, -0.05, 0) };
      for (const k of ['pelvis', 'spine', 'chest', 'head', 'upR', 'elR', 'haR', 'upL', 'elL', 'haL', 'thR', 'knR', 'foR', 'thL', 'knL', 'foL', 'sword', 'tip']) q[k] = cm(o[k].p);
      return q;
    };
    took.frames.push({ t: +t.toFixed(3), x: +(root.x / root.size * 100).toFixed(1), z: +(root.z / root.size * 100).toFixed(1), y: +(root.y * 100).toFixed(1), yaw: +root.yaw.toFixed(3), A: one(bodies.A), B: one(bodies.B) });
  };
  const begin = (name) => { label = name; t = 0; zero = null; over = false; R = { A: new Reader(S, steel, -S.raise, knee), B: new Reader(S, steel, d.drawn.B.pieces.feet ? 0 : -S.raise, knee) }; readNow(); };
  // (the pose he is in as it happens)
  const readNow = () => {
    for (const k of ['A', 'B']) {
      const root = { x: d.position.x, y: d.position.y, z: d.position.z, yaw: k === 'A' ? d.drawn.turn.a : d.object3d.rotation.y, size: d.drawScale };
      const o = body(d.rig, of(k), tip);
      R[k].read(o, root, 0, true);
      if (opt.trace && label === opt.trace && k === (opt.of ?? 'B')) trace(o, root, 0);
    }
  };
  const done = (name) => {
    if (opt.dump) fs.appendFileSync(opt.dump, JSON.stringify({ level, ph, name, steel: steel ? tip : 0, frames: took.frames.splice(0) }) + '\n');
    rows.push({ level, ph, name, A: { ...R.A.T, peaks: R.A.peaks() }, B: { ...R.B.T, peaks: R.B.peaks() } });
    R = null;
  };
  const cut = (q) => {
    const S0 = d.drawScale, a = d.yaw + (q.from ?? 0), dx = -Math.sin(a), dz = -Math.cos(a); // (the blow comes from `from` round him)
    const c = Math.cos(d.yaw), s = Math.sin(d.yaw), x = (q.x ?? 0.04) * S0, z = Math.cos(q.from ?? 0) * 0.12 * S0;
    d.takeHit({ damage: 1, posture: 0, part: q.part ?? 'body', point: { x: d.position.x + x * c + z * s, y: d.position.y + q.h * S0, z: d.position.z + z * c - x * s }, dir: { x: dx, z: dz }, cut: { x: dx * 0.5 + dz * 0.85, z: dz * 0.5 - dx * 0.85 }, heavy: !!q.heavy, exact: true, swing: true });
  };
  const wake = () => {
    run(12);
    game.flow.debug.toState('boss');
    d.debug.setAI(false);
    p.debug.god = true;
    run(40);
    if (ph > 1) {
      if (d.debug.setForm) d.debug.setForm(ph); else { d.enterPhase(ph); d.phase = ph; }
      run(50);
    }
  };
  wake();
  const want = (n) => !opt.cases || opt.cases.split(',').includes(n);
  const busy = () => d.mode === 'react' || d.mode === 'broken';
  for (const name of ALL) {
    if (!want(name)) continue;
    if (d.mode === 'dying' || d.mode === 'dead') { d.reset(); wake(); }
    if (HITS[name]) {
      settle(2);
      begin(name);
      cut(HITS[name]);
      step('arms');
      step('arms');
      run(HITS[name].heavy ? 75 : 45);
      done(name);
    } else if (name === 'hitStrike') {
      const one = strike(name);
      if (one) rows.push(one);
    } else if (REACTS.includes(name)) {
      const C = d.brain.C?.[name];
      if (!C) continue;
      settle(2);
      begin(name);
      if (!d.brain.startReact(name)) { R = null; continue; }
      const jar = { ward: 0.2, wardR: 0.2, wardHigh: 0.2, deflect: 0.2, clash: 0.7, recoil: 0.6, reeling: 0.75, stagger: 1 }[name];
      if (jar) d.jolt = Math.max(d.jolt, jar);
      step(FIRST.has(name));
      step(FIRST.has(name));
      run(400, () => d.mode === 'react');
      run(TAIL);
      done(name);
    } else if (name === 'lock') {
      if (!d.brain.C?.lock) continue;
      settle(1.7);
      begin(name);
      if (d.brain.startLock?.() === false || d.brain.react?.kind !== 'lock') { R = null; continue; }
      const on = () => d.mode === 'react' && d.brain.react?.kind === 'lock';
      step(true, on);
      step(true, on);
      run(170, on, on);
      done(name);
      d.onLockEnd(false);
      run(40);
    } else if (name === 'break') {
      settle(2);
      begin(name);
      d.debug.postureBreak();
      run(500, (i) => i < 6 || busy());
      run(TAIL);
      done(name);
    } else if (name === 'executed') {
      settle(1.6);
      d.debug.postureBreak();
      run(70);
      if (!d.broken) continue;
      begin(name);
      d.onExecute({ damage: 1 });
      if (d.mode !== 'react') { R = null; continue; } // (his last form's: `slain`)
      run(400, () => d.mode === 'react');
      run(TAIL);
      done(name);
    } else if (name === 'breakMid' || name === 'deathMid') {
      if (!midBlow()) continue;
      begin(name);
      if (name === 'breakMid') {
        d.debug.postureBreak();
        run(500, (i) => i < 6 || busy());
        run(TAIL);
      } else {
        d.debug.kill();
        run(260, () => d.mode === 'dying');
      }
      done(name);
    } else if (name === 'slain') {
      settle(1.6);
      d.debug.postureBreak();
      run(70);
      if (!d.broken) continue;
      d.hp = Math.min(d.hp, 1);
      begin(name);
      d.onExecute({ damage: 99 });
      if (d.mode !== 'dying') { R = null; continue; } // (a form that ends, not he)
      run(260, () => d.mode === 'dying');
      done(name);
    } else if (name === 'fall') {
      // (a deathblow that takes him flat into his next form: Xin Yi's, with the rise after it)
      if (!d.debug.fallAndRise || ph !== 2) continue;
      settle(1.6);
      d.debug.postureBreak();
      run(70);
      begin(name);
      d.debug.fallAndRise();
      run(400, () => d.mode === 'react' || (d.mode === 'act' && d.brain.act?.def.transition));
      run(TAIL);
      done(name);
    } else if (name === 'death') {
      settle(2);
      begin(name);
      d.debug.kill();
      run(260, () => d.mode === 'dying');
      done(name);
    }
  }
  function firstBlow() {
    const K = d.kit;
    return K.MOVE_NAMES.find((n) => { const q = K.MOVES[n], w = Array.isArray(q.weight) ? q.weight[ph - 1] ?? 0 : q.weight ?? 0; return !q.transition && !q.terrain && ph >= (q.phase ?? 1) && w > 0 && !q.beats?.[0]?.pick; });
  }
  /** A blow of his own up to its contact: the first of his moves that strikes. */
  function midBlow() {
    settle(2.4);
    const m = firstBlow();
    if (!m || d.debug.trigger(m) === false || !d.brain.act) return false;
    const act = d.brain.act, b = act.beats.find((x) => !x.feint);
    for (let i = 0; i < 400 && d.brain.act === act && act.t < b.impact; i++) step();
    return d.brain.act === act;
  }
  // ---- a cut that lands on a blow of his own, .16 to .02 s before it does: where the hand that strikes is at the contact, with it
  // and without it (the same blow, the same seed)
  function strike(name) {
    const m = firstBlow();
    if (!m) return null;
    // (his hands from .1 s before the contact to two frames after it, by the blow's own clock: a freeze puts the frames elsewhere)
    const once = (at) => {
      settle(2.4);
      if (d.debug.trigger(m) === false || !d.brain.act) return null;
      const act = d.brain.act, b = act.beats.find((x) => !x.feint), way = [];
      let hit = false;
      for (let i = 0, more = 0; i < 400 && d.brain.act === act && more < 3; i++) {
        if (at !== null && !hit && act.t >= b.impact - at) { hit = true; cut({ h: 1.25 }); }
        step();
        if (act.t >= b.impact - 0.1) way.push({ t: act.t, A: hands('A'), B: hands('B') });
        if (act.t >= b.impact) more++;
      }
      return { way, T: b.impact };
    };
    // (in his own space, and over the floor: a blow that is shoved back from the hero still reaches for him)
    const hands = (k) => {
      const o = body(d.rig, of(k), tip), yaw = k === 'A' ? d.drawn.turn.a : d.object3d.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw), Z = d.drawScale;
      const w = (p) => [d.position.x / Z + p[0] * c + p[2] * s, p[1], d.position.z / Z + p[2] * c - p[0] * s];
      return [o.haR.p, o.haL.p, w(o.haR.p), w(o.haL.p)];
    };
    const atT = (w, k) => {
      const i = w.way.findIndex((q) => q.t >= w.T), q = w.way[i], p0 = w.way[i - 1];
      if (!q || !p0) return null;
      const u = (w.T - p0.t) / (q.t - p0.t || 1);
      return q[k].map((v, h) => v.map((x, j) => p0[k][h][j] + (x - p0[k][h][j]) * u));
    };
    // (a blow can be over in one frame: whether that is the frame of the contact or the one after it is a matter of the clock's last digit)
    const past = (w, k) => w.way.find((q) => q.t > w.T + 1e-4)?.[k];
    const was = once(null);
    if (!was) return null;
    const r = { level, ph, name: `hitStrike (${m})`, strike: {} };
    for (const at of [0.16, 0.1, 0.05]) {
      const now = once(at);
      if (!now) continue;
      r.strike[at] = ['A', 'B'].map((k) => {
        // (the one with the steel in it, or the one that is ahead of him as it lands: the other one may give)
        const free = atT(was, k) ?? past(was, k), h = steel || !free || free[0][2] >= free[1][2] ? 0 : 1, off = (x, y, i) => len(sub(x[i + h], y[i + h]));
        const apart = [atT, past].map((f) => [f(now, k), f(was, k)]).filter(([x, y]) => x && y).map(([x, y]) => Math.min(off(x, y, 0), off(x, y, 2)));
        return apart.length ? +(Math.min(...apart) * 100).toFixed(1) : NaN;
      });
    }
    return r;
  }
  return rows;
}

const BAR = { slide: 3, under: 3, both: 0, jump: 0, still: 0.5 };
const cm = (x) => (x * 100).toFixed(1);
const all = [];
for (const L of LEVELS.map((x) => x.id)) {
  if (only && !only.includes(L)) continue;
  for (const ph of (opt.phases ?? '1').split(',').map(Number)) {
    const t0 = performance.now();
    let rows = null;
    try { rows = play(L, ph); } catch (e) { print('!!', L, 'P' + ph, e.stack?.slice(0, 700)); continue; }
    if (!rows) continue;
    all.push(...rows);
    if (opt.trace) continue;
    print(`\n${L} P${ph}  (${((performance.now() - t0) / 1000).toFixed(0)} s)   old → new`);
    for (const r of rows) {
      if (r.strike) { print(`  ${r.name.padEnd(13).slice(0, 40)}  hands off at the contact, cm, struck .16 / .10 / .05 s before: ${Object.values(r.strike).map((v) => v.join('→')).join(' / ')}`); continue; }
      const { A, B } = r, hit = r.name.startsWith('hit');
      const pk = (T) => ['chest', 'head', 'haR', 'haL'].map((k) => `${T.peaks[k][0]}`).join('/') + ' ms ' + `${T.peaks.chest[1]}° ${T.peaks.head[1]}° ${T.peaks.haR[1]} ${T.peaks.haL[1]} cm`;
      print(`  ${r.name.padEnd(13)} slide ${cm(A.slide)}→${cm(B.slide)}${B.slide > 0.03 ? `!@${B.slideAt.toFixed(2)}` : ''}  under ${cm(A.under)}→${cm(B.under)}${B.under > 0.03 ? `! ${B.underOf}@${B.underAt.toFixed(2)}` : ''}  both ${A.both}→${B.both}  jump ${A.jump}→${B.jump}${B.jump ? '!' + B.jumpAt.slice(0, 60) : ''}  still ${A.still.toFixed(2)}→${B.still.toFixed(2)}  cross ${cm(A.cross)}→${cm(B.cross)}  back ${A.back.toFixed(0)}→${B.back.toFixed(0)}°  out ${A.out.toFixed(2)}→${B.out.toFixed(2)}${B.out > 0.3 ? `!@${B.outAt.toFixed(2)} by ${cm(B.outBy)}` : ''}  swap ${A.swap}→${B.swap}${L !== 'grove' && Math.max(A.fist, B.fist) > 0.015 ? `  fist ${cm(A.fist)}→${cm(B.fist)}!@${B.fistAt.toFixed(2)}` : ''}${A.knee < 9 || B.knee < 9 ? `  knee ${A.knee < 9 ? cm(A.knee) : '-'}→${B.knee < 9 ? cm(B.knee) : '-'}` : ''}${hit ? `\n${' '.repeat(16)}peaks ${pk(A)}  →  ${pk(B)}` : ''}`);
    }
    void BAR;
  }
}
if (opt.json) fs.writeFileSync(opt.json, JSON.stringify(all));
process.exit(0);
