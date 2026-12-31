// THE BOSSES' BODIES, MEASURED (ADR-boss-anatomy): every move of every phase of the nine duelists played headless with the hero in
// reach (struck, so the contact's hold is in it), and in each frame both of a boss's bodies read (duelist/drawnBody.js): the one
// the fight is played on (the figure before the overhaul) and the one that is drawn with `?anatomy=<look>`. One run, one seed,
// the same frames: what is printed is the old body → the new one.
//
//   node scripts/bosses/meter.mjs [level,level] [--moves=a,b] [--phases=1,2] [--look=a] [--states=0] [--worst=6] [--json=file]
//                                 [--jumps] which limb jumps, in which moves   [--why] why a foot was up at a hit
//                                 [--at=jump,fast] when (s from the take's start): each of these faults on the new body, with what does it
//                                 [--rows=1.2,1.8] both bodies' feet (--rows=1.2,1.8,arms: their hands) frame by frame between those seconds of each take
//                                 [--walk] his footwork alone (film.js's situations: he comes in, goes round, follows, is passed ...)
//                                 [--tables=folder] every take's joints on both bodies, picture by picture, as the lab's own recordings hold them (record.mjs)
//                                 [--real] in the real arena, with the moves that need a piece of it (stage/<level>.js sets them up)
//
// What it counts (model metres; a foot is read at its own sole, soles.js):
//   air    a blow lands (not a leap) with a foot he does not strike with over 3.5 cm off the floor     / blows
//   both   frames with neither foot on the floor while his root is on it and slower than 4.5 m/s
//   tap    steps that go nowhere: a foot leaves the floor and comes down within 7 cm of where it was
//   steps  how often a foot leaves the floor
//   skate  m a sole slides on the floor (no point of it that touches stays where it is: a foot turned on its ball does not slide)
//   drag   … how much of that is the toe of a foot whose heel is up by over 25 degrees: the one left behind in a lunge, drawn after him
//   slip   … and how much a foot slides, its heel not up, while his root stands (under 1 m/s): not a skid, not a toe drawn after him
//   under  frames with a sole over 1.2 cm in the floor (the deepest, cm)
//   fast   frames in which a foot goes over 12 m/s faster than he does
//   twist  frames in which a standing foot's knee points over 35 degrees off its toes (the worst)
//   ankle  frames in which a standing foot is bent over 50 degrees up against its shin
//   kneel  frames with a knee under 20 cm
//   bal    frames in which he holds still with his weight outside his feet: over 5 cm for 0.4 s, or 12 for 0.25 (longer than a step takes; the most, cm)
//   fold / lock   frames with an elbow under 38 degrees / over 172
//   strike how far what he strikes with (hand, blade, foot) is from where the fight has it as a blow lands: over 7 cm / blows, and which (without the piece `contact`: with it, contactMeter.mjs)
//   thru   frames with an elbow, the middle of a forearm or a hand inside his own trunk or head (by over 1.5 cm)
//   jump   how often an elbow, a hand, a knee or a foot leaves its way by over 14 cm in one frame (his own space): a fast blow does too
//   pop    … how often one of them is gone and back again (over 7 cm a frame, and the next frame against it), or goes in one frame
//          what the frames beside it do not (over 15 cm, two and a half times theirs): what no body does, however fast. Both round
//          where he stands and over the ground: where a dash stops dead, a foot that stands only seems to jump in his own space.
//          A blow held where it met him goes on at the speed it came with: that is none, up to 1.75 times it. One marked `into` is
//          the last of the way into a blow's contact: a whip that ends there, not a limb gone and back
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const args = process.argv.slice(2), opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const [k, ...v] = a.slice(2).split('='); return [k, v.join('=') || '1']; }));
const only = args.find((a) => !a.startsWith('--'))?.split(',') ?? null;
const ROOT = path.resolve(opt.root ?? '.');
const print = (...a) => process.stdout.write(a.join(' ') + '\n');
const u = new URL('http://localhost:5173/');
globalThis.location = { href: u.href, search: '', hash: '', host: u.host, hostname: u.hostname, port: u.port, origin: u.origin, pathname: '/', protocol: 'http:', assign() {}, replace() {}, reload() {} };
try { os.setPriority(5); } catch { /* (as it is) */ }
const said = new Set();
console.log = () => {};
console.warn = console.error = (...a) => { const s = a.map((x) => x?.stack ?? String(x)).join(' ').slice(0, 600); if (!said.has(s)) { said.add(s); if (said.size < 6) print('!!', s); } };
const imp = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
const { makeHarness } = await imp('tests/integration/moveHarness.mjs');
const { setLook } = await imp('src/entities/enemies/duelist/lookSwitch.js');
const { setContactMode } = await imp('src/combat/contact.js');
const { kickGoes = () => 0 } = await imp('src/entities/enemies/duelist/react.js');
const { soleOf, outlineOf = (S) => [...S.aft].reverse().concat(S.fore) } = await imp('src/entities/enemies/duelist/soles.js'); // (a checkout from before each foot had its own)
const { LEVELS } = await imp('src/levels/index.js');
const H = await makeHarness(ROOT), DT = 1 / 60;

// ---- a skeleton out of the joints' own numbers (no scene graph)
const rot = (q, x, y, z, o) => {
  const [a, b, c, w] = q, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x);
  o[0] = x + w * tx + b * tz - c * ty;
  o[1] = y + w * ty + c * tx - a * tz;
  o[2] = z + w * tz + a * ty - b * tx;
  return o;
};
const mul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(a[0], a[1], a[2]);
const angle = (a, b) => (Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (len(a) * len(b) || 1)))) * 180) / Math.PI;

/** One of his bodies this frame, in his own space (model m, y up from the floor). `of(joint)` → [px, py, pz, qx, qy, qz, qw]. */
function body(r, of) {
  const at = (P, j) => {
    const n = of(j), v = rot(P.q, n[0], n[1], n[2], [0, 0, 0]);
    return { p: [P.p[0] + v[0], P.p[1] + v[1], P.p[2] + v[2]], q: mul(P.q, [n[3], n[4], n[5], n[6]]) };
  };
  const o = { body: at({ p: [0, 0, 0], q: [0, 0, 0, 1] }, r.body) };
  o.pelvis = at(o.body, r.pelvis);
  o.spine = at(o.pelvis, r.spine);
  o.chest = at(o.spine, r.chest);
  o.head = at(o.chest, r.head);
  o.sword = at(o.body, r.sword);
  for (const s of ['R', 'L']) {
    const U = (o['up' + s] = at(o.chest, r.arms[s].upper)), F = (o['el' + s] = at(U, r.arms[s].fore));
    const h = rot(F.q, 0, -0.27, 0, [0, 0, 0]);
    o['ha' + s] = { p: [F.p[0] + h[0], F.p[1] + h[1], F.p[2] + h[2]], q: F.q };
    const T = (o['th' + s] = at(o.pelvis, r.legs[s].thigh)), K = (o['kn' + s] = at(T, r.legs[s].shin));
    o['fo' + s] = at(K, r.legs[s].foot);
  }
  return o;
}

const COUNTS = ['air', 'blows', 'both', 'tap', 'steps', 'skate', 'drag', 'slip', 'under', 'fast', 'twist', 'ankle', 'kneel', 'bal', 'fold', 'lock', 'thru', 'jump', 'pop'];
const LIMB = ['elR', 'haR', 'elL', 'haL', 'knR', 'foR', 'knL', 'foL'];
const AT = new Set((opt.at ?? '').split(',').filter(Boolean));
/** A fault at this frame, for `--at`. */
const note = (T, c, s) => { if (AT.has(c)) (T.ev ??= []).push(`${c} ${(T.frames * DT).toFixed(2)}${s ? ' ' + s : ''}`); };
const ROWS = opt.rows ? opt.rows.split(',').map((v, i) => (i < 2 ? Number(v) : v)) : null;
let PLAN = ['', '']; // (for `--rows=…`: what the planner of the new body has each foot do)
let CLOCKS = ''; // (for `--rows=…,arms`: the clip's moment, and the one the new body is shown at)
/** Counted once a leg or an arm: two in one picture count twice. `<key>1`: the pictures with one or more; `stood`: a foot that stands, each time. */
const PER = ['under', 'kneel', 'twist', 'ankle', 'fold', 'lock'];
const zero = () => ({ ...Object.fromEntries([...COUNTS, ...PER.map((k) => k + '1'), 'stood'].map((k) => [k, 0])), deep: 0, worst: 0, off: 0, frames: 0 });

/** Where his weight is (his own space): the parts of a man's body by what they weigh. */
function weight(o) {
  const c = [0, 0], add = (m, a, b, t) => { c[0] += m * (a[0] + (b[0] - a[0]) * t); c[1] += m * (a[2] + (b[2] - a[2]) * t); };
  add(0.08, o.head.p, o.head.p, 0);
  add(0.5, o.pelvis.p, o.head.p, 0.42);
  for (const s of ['R', 'L']) {
    add(0.028, o['up' + s].p, o['el' + s].p, 0.45);
    add(0.022, o['el' + s].p, o['ha' + s].p, 0.6);
    add(0.1, o['th' + s].p, o['kn' + s].p, 0.43);
    add(0.06, o['kn' + s].p, o['fo' + s].p, 0.6);
  }
  return c;
}
/** How far (x, z) is outside the ground these points stand on (0: over it). */
function outside(x, z, P) {
  if (P.length < 3) return 0;
  const S = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (L) => { const h = []; for (const p of L) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  const H = [...half(S), ...half(S.reverse())];
  let inIt = true, d = Infinity;
  for (let i = 0; i < H.length; i++) {
    const a = H[i], b = H[(i + 1) % H.length], ex = b[0] - a[0], ez = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1)));
    if (turn(a, b, [x, z]) < 0) inIt = false;
    d = Math.min(d, Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t));
  }
  return inIt ? 0 : d;
}

/** `--tables`: where his joints are in the world this frame, by the names the lab's recordings have for them. */
function joints(o, root, pts, blade) {
  const c = Math.cos(root.yaw), s = Math.sin(root.yaw), Z = root.size, P = { root: [root.x, root.y, root.z] };
  const put = (k, p) => { P[k] = [root.x + Z * (p[0] * c + p[2] * s), root.y + Z * p[1], root.z + Z * (p[2] * c - p[0] * s)].map((v) => Math.round(v * 1e4) / 1e4); };
  const on = (j, x, y, z) => { const v = rot(j.q, x, y, z, [0, 0, 0]); return [j.p[0] + v[0], j.p[1] + v[1], j.p[2] + v[2]]; };
  for (const k of ['pelvis', 'spine', 'chest', 'head']) put(k, o[k].p);
  put('tip', on(o.sword, 0, 0, blade ? 0.9 : 0));
  for (const k of ['R', 'L']) {
    for (const [name, j] of [['shoulder', 'up'], ['elbow', 'el'], ['palm', 'ha'], ['hip', 'th'], ['knee', 'kn'], ['ankle', 'fo']]) put(name + k, o[j + k].p);
    put('sole' + k, on(o['fo' + k], 0, -0.07, 0));
    put('bootLow' + k, pts[k === 'L' ? 1 : 0].map((q) => on(o['fo' + k], 0, q[1], q[0])).reduce((a, b) => (b[1] < a[1] ? b : a)));
  }
  return P;
}

class Meter {
  constructor(S) {
    this.pts = [0, 1].map((i) => outlineOf(S, i, true)); // R, L
    this.floor = S.floor ?? 0;
    this.f = [0, 1].map(() => ({ up: false, x: 0, z: 0, yaw: 0, m: null, a: null }));
    this.h = [];
    this.w = [];
    this.g = [];
    this.way = [];
    this.last = null;
    this.com = null;
    this.still = 0;
  }

  /** `root`: { x, y, z, yaw, size, v (m/s) }; `hit`: { kick } on the frame a blow lands; `T`: where it is counted. */
  read(o, root, hit, T) {
    const c = Math.cos(root.yaw), s = Math.sin(root.yaw), Z = root.size;
    const world = (p) => [root.x + Z * (p[0] * c + p[2] * s), root.y + Z * p[1], root.z + Z * (p[2] * c - p[0] * s)];
    const grounded = root.y + (root.air || 0) < 0.03, up = [], stand = [];
    T.frames++;
    const was = PER.map((k) => T[k]);
    for (let i = 0; i < 2; i++) {
      const k = i ? 'L' : 'R', A = o['fo' + k], F = this.f[i];
      let low = Infinity;
      const pt = (q) => { const v = rot(A.q, 0, q[1], q[0], [0, 0, 0]); return [A.p[0] + v[0], A.p[1] + v[1], A.p[2] + v[2]]; };
      const now = this.pts[i].map(pt), on = now.map(world);
      for (const v of now) if (v[1] < low) low = v[1];
      if (low < 0.02) {
        const sx = rot(A.q, 0.045, 0, 0, [0, 0, 0]);
        for (const v of now) if (v[1] < low + 0.02) stand.push([v[0] + sx[0], v[2] + sx[2]], [v[0] - sx[0], v[2] - sx[2]]);
      }
      up[i] = low;
      const an = world(A.p), fw = rot(A.q, 0, 0, 1, [0, 0, 0]), yaw = root.yaw + Math.atan2(fw[0], fw[2]);
      if (ROWS && !ROWS[2] && T.frames * DT >= ROWS[0] && T.frames * DT <= ROWS[1]) {
        const deg = (r) => String(Math.round((Math.atan2(Math.sin(r), Math.cos(r)) * 180) / Math.PI)).padStart(4), K = sub(o['kn' + k].p, A.p);
        (T.rows ??= []).push(`${i ? '' : `${(T.frames * DT).toFixed(2)} v${root.v.toFixed(1)} yaw${deg(root.yaw)} hip ${o.pelvis.p[1].toFixed(2)}`} | ${k} at ${A.p.map((v) => v.toFixed(2).padStart(5)).join(' ')} low ${(100 * low).toFixed(1).padStart(4)} toe ${deg(yaw)} (${deg(yaw - root.yaw)}) pitch ${deg(-Math.asin(fw[1]))} knee ${deg(Math.atan2(K[0], K[2]) + root.yaw - yaw)} went ${F.a ? (Math.hypot(an[0] - F.a[0], an[2] - F.a[2]) / DT).toFixed(1).padStart(4) : '   -'}${PLAN[i]}`);
      }
      if (low < -0.012 && grounded) { T.under++; T.deep = Math.max(T.deep, -low); }
      if (F.a) {
        const v = Math.hypot(an[0] - F.a[0], an[1] - F.a[1], an[2] - F.a[2]) / DT;
        if (v - root.v > 12) { T.fast++; note(T, 'fast', `fo${k} ${v.toFixed(0)}m/s`); }
        // (of the points it stands on, the one that stays most: a foot turned on its ball does not slide)
        if (low < 0.012 && F.low < 0.012 && grounded && root.v < 25) { // (faster: he is gone and there again)
          let d = Infinity;
          for (let q = 0; q < now.length; q++) if (now[q][1] < low + 0.02 && F.now[q][1] < F.low + 0.02) d = Math.min(d, Math.hypot(on[q][0] - F.w[q][0], on[q][2] - F.w[q][2]));
          if (d < 1e3 && d / DT > 0.12) { const toe = fw[1] < -0.42; const slip = !toe && root.v < 1; T.skate += d; if (toe) T.drag += d; if (slip) T.slip += d; if (d / DT > 0.4) note(T, toe ? 'drag' : slip ? 'slip' : 'skate', `fo${k} ${(d / DT).toFixed(1)}m/s`); }
        }
      }
      if (!F.up && low > 0.03) { F.up = true; F.x = F.a?.[0] ?? an[0]; F.z = F.a?.[2] ?? an[2]; F.yaw0 = F.yaw; T.steps++; F.root = [root.x, root.z]; }
      else if (F.up && low < 0.015) {
        F.up = false;
        let dy = yaw - F.yaw0;
        dy = Math.abs(Math.atan2(Math.sin(dy), Math.cos(dy)));
        if (Math.hypot(an[0] - F.x, an[2] - F.z) < 0.07 * Z && dy < 0.35 && !(hit?.kick === i) && !F.kick) T.tap++;
        F.kick = false;
      }
      if (hit?.kick === i) F.kick = true;
      F.a = an;
      F.yaw = yaw;
      F.low = low;
      F.now = now;
      F.w = on;
      // the leg over a foot that stands
      const K = o['kn' + k].p, sh = sub(K, A.p), H = o['th' + k].p;
      if (K[1] < 0.2 && grounded) T.kneel++;
      if (low < 0.012 && grounded) {
        T.stood++;
        const e = rot(A.q, 0, 1, 0, [0, 0, 0]), fwd = [fw[0], 0, fw[2]];
        // (the way its knee goes off the line from hip to ankle, level)
        const l = sub(H, A.p), t = dot(sh, l) / (dot(l, l) || 1), n = [sh[0] - l[0] * t, 0, sh[2] - l[2] * t];
        if (Math.hypot(n[0], n[2]) > 0.05) {
          const a = angle(n, fwd);
          if (a > 35) { T.twist++; note(T, 'twist', `kn${k} ${a.toFixed(0)}`); }
          if (a > T.worst) T.worst = a;
        }
        if (dot(sh, fw) > 0 && angle(sh, e) > 50) { T.ankle++; note(T, 'ankle', `fo${k} ${angle(sh, e).toFixed(0)}`); }
      }
    }
    const W = weight(o), at = world([W[0], 0, W[1]]), went = this.com ? Math.hypot(at[0] - this.com[0], at[2] - this.com[2]) / DT : 9;
    this.com = at;
    const out = grounded && went < 0.5 ? outside(W[0], W[1], stand) : 0;
    this.still = out > 0.12 ? this.still + 1 : 0;
    this.hold = out > 0.05 && went < 0.25 ? (this.hold ?? 0) + 1 : 0;
    if (this.still > 14 || this.hold > 23) { T.bal++; T.off = Math.max(T.off, out); if (Math.max(this.still, this.hold) % 24 === 15) note(T, 'bal', `${(100 * out).toFixed(0)}cm ${went.toFixed(2)}m/s`); }
    if (grounded && root.v < 4.5 && up[0] > 0.03 && up[1] > 0.03) { T.both++; note(T, 'both', `${(100 * up[0]).toFixed(0)} ${(100 * up[1]).toFixed(0)}cm ${root.v.toFixed(1)}m/s`); }
    if (hit) {
      T.blows++;
      for (let i = 0; i < 2; i++) if (i !== hit.kick && up[i] > 0.035) { T.air++; (T.airs ??= []).push(`${hit.name}${i ? 'L' : 'R'}`); if (why && hit.why) why(hit, i, up[i], this); break; }
    }
    // arms
    for (const k of ['R', 'L']) {
      const E = o['el' + k].p, a = angle(sub(o['up' + k].p, E), sub(o['ha' + k].p, E));
      if (a < 38) T.fold++;
      if (a > 172) T.lock++;
    }
    PER.forEach((k, i) => { if (T[k] > was[i]) T[k + '1']++; });
    const inv = (n) => [-n.q[0], -n.q[1], -n.q[2], n.q[3]], inIt = (p, n) => { const v = sub(p, n.p); return rot(inv(n), v[0], v[1], v[2], [0, 0, 0]); };
    let thru = false;
    for (const k of ['R', 'L']) {
      const E = o['el' + k].p, H = o['ha' + k].p, M = [0, 1, 2].map((i) => (E[i] + H[i]) / 2);
      for (const p of [E, M, H]) {
        const c = inIt(p, o.chest), h = inIt(p, o.head);
        if (c[1] > -0.4 && c[1] < 0.17 && Math.hypot(c[0] / 0.175, c[2] / 0.135) < 0.9) thru = true;
        if (Math.hypot(h[0], h[1] - 0.15, h[2]) < 0.125) thru = true;
      }
    }
    if (thru) { T.thru++; note(T, 'thru', ''); }
    const J = LIMB.map((k) => {
      // (his own space: what his body does is taken out, or a spin is a jump)
      const v = sub(o[k].p, o.pelvis.p), q = o.pelvis.q;
      return rot([-q[0], -q[1], -q[2], q[3]], v[0], v[1], v[2], [0, 0, 0]);
    });
    const [b, a] = this.h;
    if (ROWS?.[2] && T.frames * DT >= ROWS[0] && T.frames * DT <= ROWS[1]) for (const i of [0, 2]) (T.rows ??= []).push(`${i ? '' : (T.frames * DT).toFixed(2)} | ${i ? 'L' : 'R'} elbow ${J[i].map((v) => v.toFixed(2).padStart(5)).join(' ')} hand ${J[i + 1].map((v) => v.toFixed(2).padStart(5)).join(' ')} bend ${angle(sub(o[i ? 'upL' : 'upR'].p, o[i ? 'elL' : 'elR'].p), sub(o[i ? 'haL' : 'haR'].p, o[i ? 'elL' : 'elR'].p)).toFixed(0).padStart(4)} went ${b ? (100 * len(sub(J[i + 1], b[i + 1]))).toFixed(0).padStart(3) : '  -'}cm${i ? CLOCKS : ''}`);
    if (a && b) for (let i = 0; i < J.length; i++) if (Math.hypot(J[i][0] - 2 * b[i][0] + a[i][0], J[i][1] - 2 * b[i][1] + a[i][1], J[i][2] - 2 * b[i][2] + a[i][2]) > 0.14) { T.jump++; note(T, 'jump', `${LIMB[i]} ${(100 * Math.hypot(J[i][0] - 2 * b[i][0] + a[i][0], J[i][1] - 2 * b[i][1] + a[i][1], J[i][2] - 2 * b[i][2] + a[i][2])).toFixed(0)}cm`); const L = (T.by ??= {}); L[LIMB[i]] = (L[LIMB[i]] ?? 0) + 1; if (this.on) this.on(LIMB[i], J[i], b[i], a[i]); }
    this.h = [J, b];
    // (as he is seen: round where he stands, the way he is turned in it)
    const W3 = LIMB.map((k) => { const p = o[k].p; return [p[0] * c + p[2] * s, p[1], p[2] * c - p[0] * s]; }), [w1, w2, w3] = this.w;
    if (root.v >= 25) this.gone = 3; // (gone and there again: not his limbs')
    else if (this.gone) this.gone--;
    // (… and over the ground too: a foot that stands while he stops dead under it goes nowhere, nor does a hand he carries along)
    const G3 = LIMB.map((k) => world(o[k].p)), [g1, g2, g3] = this.g;
    if (w1 && w2 && w3 && !this.gone) for (let i = 0; i < W3.length; i++) {
      const odd = (a, b, c, d) => {
        const d2 = sub(a[i], b[i]), d1 = sub(b[i], c[i]), d0 = sub(c[i], d[i]), n2 = len(d2), n1 = len(d1), n0 = len(d0);
        return { n0, n1, n2, zig: n1 > 0.07 && n2 > 0.07 && dot(d1, d2) < -0.3 * n1 * n2, lone: n1 > 0.15 && n1 > 2.5 * Math.max(n0, n2) };
      };
      const X = odd(W3, w1, w2, w3), Y = odd(G3, g1, g2, g3), { n0, n1, n2 } = X, on = Y.zig || Y.lone, zig = on && X.zig, lone = on && X.lone && !(n1 <= 1.75 * this.came(i));
      if (zig || lone) { T.pop++; note(T, 'pop', `${LIMB[i]} ${(100 * n0).toFixed(0)}>${(100 * n1).toFixed(0)}>${(100 * n2).toFixed(0)}cm${zig ? ' back' : ''}${lone && !zig && this.s > root.tc - 0.08 && this.s < root.tc + 0.02 ? ' into' : ''}`); }
    }
    this.w = [W3, w1, w2];
    this.g = [G3, g1, g2];
    // (each step and how much of his clip it showed: `came`)
    this.way.push({ ds: root.s - (this.s ?? root.s), n: w1 ? W3.map((p, i) => len(sub(p, w1[i]))) : null });
    if (this.way.length > 24) this.way.shift();
    this.s = root.s;
  }
  /** How fast limb `i` went before his blow was held, if the step before this one is the first after that hold; else 0 (m a frame). */
  came(i) {
    const L = this.way, still = (q) => q && Math.abs(q.ds) < 0.002;
    let k = L.length - 2; // (the last one written is the step in question)
    if (still(L[k + 1]) || !still(L[k])) return 0;
    while (k >= 0 && still(L[k])) k--;
    return Math.max(0, ...[0, 1, 2].map((q) => L[k - q]?.n?.[i] ?? 0));
  }
}

const table = [], reasons = new Map();
let why = null;
if (opt.why) {
  why = (hit, i, up, M) => {
    const F = hit.feet[i], rear = hit.rear === i ? 'rear' : 'front', k = `${hit.who} ${rear} mode${F.mode}${F.told ? ' told' : ''}${F.down ? ' down' : ''}${F.mode === 1 ? (F.s < 0.5 ? ' early' : ' late') : ''}${hit.off ? ' off' : ''}`;
    const L = reasons.get(k) ?? { n: 0, ex: [] };
    L.n++;
    if (L.ex.length < 7) L.ex.push(`${hit.name}(${(up * 100).toFixed(0)}cm,s${F.s.toFixed(2)})`);
    reasons.set(k, L);
  };
}
/** Where the hero is while he goes about on foot (he starts at the middle, facing -z). */
const WALKS = {
  stand: { secs: 2.6, dist: 3 },
  approach: { secs: 4, dist: 9 },
  circle: { secs: 4, dist: 3.4, hero: (t, o) => [o.x + 3.4 * Math.sin(t * 1.5), o.z - 3.4 * Math.cos(t * 1.5)] },
  chase: { secs: 3.4, dist: 6, hero: (t) => [0, -3 - Math.min(t, 1.83) * 5.4] },
  pass: { secs: 3, dist: 8, hero: (t) => [1.1, -4 + t * 6.4] },
  behind: { secs: 2.4, dist: 3, hero: () => [0.2, 3] },
  crowd: { secs: 2.6, dist: 4, hero: (t, o) => [0, o.z - Math.max(0.95, 4 - t * 2.6)] },
  // (from side to side before him, turning round every .45 s at 6 m/s, now nearer and now farther)
  weave: { secs: 4, dist: 3.6, hero: (t) => [1.35 * saw(t / 0.9), -3.1 - 0.9 * saw(t / 1.36 + 0.3)] },
  // (a wall at his back: the hero walks into him, runs past close to the wall, waits, and comes back the same way)
  wall: { secs: 5.4, dist: 3, wall: 1.2, hero: (t, o) => (t < 1 ? [0, o.z - Math.max(0.95, 3 - t * 2.4)] : [along(t - 1), -1]) },
};
/** A saw between -1 and 1, one there and back per unit. */
function saw(u) { const k = (((u + 0.25) % 1) + 1) % 1; return 1 - Math.abs(k * 2 - 1) * 2; }
/** Along the wall: 6 m at 3.4 m/s, .5 s there, 9 m back. */
function along(t) { const s = t * 3.4; return s < 6 ? s : t < 6 / 3.4 + 0.5 ? 6 : 6 - (t - 6 / 3.4 - 0.5) * 3.4; }
let STAGE = {}; // (scripts/bosses/stage/<level>.js: what a move that needs a piece of the arena is set up with)
async function play(level) {
  setContactMode('b');
  setLook('anatomy', opt.look ?? 'a');
  const G = H.build(level, { bossSeed: Number(opt.seed ?? 1), real: !!opt.real }), { game } = G, d = game.dragon, p = game.player;
  if (!d?.kit || !d.brain || !d.rig?.pelvis) return;
  const tick = G.tick, upd = d.update.bind(d);
  // (the animator puts his guard in the place of a pose that is not a number: he snaps upright, and stands there. Nothing else tells it)
  const broken = new Map(), watch = (an, who) => {
    if (!an || an.watched) return;
    const feet = an._feet;
    an.watched = true;
    an._feet = function (dt) {
      feet.call(this, dt);
      if (this.cur.every(Number.isFinite)) return;
      const at = `${label || 'between two'} ${who}${this.pieces?.look ? ' (looked at)' : ''}`;
      if (!broken.has(at)) broken.set(at, { n: 0, t: d.brain.act?.t ?? 0 });
      broken.get(at).n++;
    };
  };
  d.update = (dt) => { watch(d.anim, 'A'); watch(d.drawn?.B, 'B'); upd(dt); d.stepEnd(); };
  G.tick = (dt) => { d.stepBegin(); tick(dt); };
  const S = soleOf(d.kit.id), K = d.kit, flat = { ...S };
  const mA = new Meter(flat), mB = new Meter(flat), all = { A: zero(), B: zero() }, by = new Map();
  let label = '', pos = null;
  const tables = opt.tables ? new Map() : null;
  // what strikes (the fastest of his hands, his blade's end and his feet on the way in, on the body the fight is played on)
  const strikes = { n: 0, off: [], was: null }, PART = ['blade', 'right hand', 'left hand', 'right foot', 'left foot'], trail = [];
  const ends = (o, yaw) => {
    const t = rot(o.sword.q, 0, 0, (d.kit.blade?.tip ?? 0) > 0.3 ? 0.9 : 0, [0, 0, 0]), c = Math.cos(yaw), s = Math.sin(yaw);
    return [[o.sword.p[0] + t[0], o.sword.p[1] + t[1], o.sword.p[2] + t[2]], o.haR.p, o.haL.p, o.foR.p, o.foL.p].map((p) => [p[0] * c + p[2] * s, p[1], p[2] * c - p[0] * s]);
  };
  const of = (which) => (o) => {
    if (which === 'A') return d.drawn.byNode.get(o).a;
    const P = o.position, Q = o.quaternion;
    return [P.x, P.y, P.z, Q.x, Q.y, Q.z, Q.w];
  };
  const run = (n, each) => {
    for (let i = 0; i < n; i++) {
      if (each?.(i) === false) return;
      p.hp = p.maxHp;
      const act = d.brain.act, t0 = act?.t ?? 0;
      G.tick(DT);
      if (!d.drawn?.on) continue;
      let hit = null;
      if (d.mode === 'act' && d.brain.act === act && act) {
        act.beats.forEach((b, i) => {
          if (b.feint || !b.def.zone || !(b.def.damage > 0) || b.def.leap || b.def.lift || !(t0 < b.impact && act.t >= b.impact)) return;
          const L = d.bossBody.lunge, own = d.drawn.body.sig[i];
          hit = { kick: [L.of === b ? L.kick : -1, own?.foot, { footR: 0, footL: 1 }[b.def.part]].find((k) => k >= 0) ?? -1, name: `${label}#${i}`, ring: b.def.zone.kind === 'ring', left: !!b.def.left || b.def.part === 'hand' };
        });
      }
      const x = d.position.x, z = d.position.z, v = pos ? Math.hypot(x - pos[0], z - pos[1]) / DT : 0;
      pos = [x, z];
      if (!label) continue;
      let L = by.get(label);
      if (!L) by.set(label, (L = { A: zero(), B: zero() }));
      let ea = null;
      for (const [k, M] of [['A', mA], ['B', mB]]) {
        const o = body(d.rig, of(k));
        if (tables) {
          if (!tables.has(label)) tables.set(label, { A: [], B: [], beats: act?.beats.filter((b) => !b.feint).map((b) => ({ impact: b.impact })) ?? [] });
          tables.get(label)[k].push({ boss: { points: joints(o, { x, y: k === 'A' && d.drawn.high ? d.drawn.high.a : d.position.y, z, yaw: k === 'A' ? d.drawn.turn.a : d.object3d.rotation.y, size: d.drawScale }, M.pts, (d.kit.blade?.tip ?? 0) > 0.3) } });
        }
        if (k === 'A') {
          ea = ends(o, d.drawn.turn.a);
          trail.push(ea);
          if (trail.length > 8) trail.shift();
        } else if (!hit || hit.ring || trail.length < 6 || d.drawn.clock) strikes.was = ends(o, d.object3d.rotation.y); // (a blow all round him has no place; on a clock of his own, drawnClock.js, it meets him elsewhere on its way: contactMeter.mjs)
        else {
          const eb = ends(o, d.object3d.rotation.y), E = d.drawn.react, go = E.legsGo && E.reaching ? E.reach : null, yw = d.object3d.rotation.y;
          // (a kick's foot is drawn on toward the hero with the reach, react.js: that much of it is not a fault)
          if (go) for (const q of [3, 4]) { const w = kickGoes(d.position.y + d.drawScale * eb[q][1]); eb[q] = sub(eb[q], [w * (go[0] * Math.cos(yw) + go[2] * Math.sin(yw)), 0, w * (go[2] * Math.cos(yw) - go[0] * Math.sin(yw))]); }
          const way = PART.map((_, j) => { let m = 0; for (let q = trail.length - 6; q < trail.length - 1; q++) m = Math.max(m, len(sub(trail[q + 1][j], trail[q][j]))); return (j === 0 && !d.kit.blade) || (j > 2 && hit.kick !== j - 3) ? 0 : m; });
          // (`left`: the second blade's cut, or the left fist's, or what the Starless Lord's left hand casts: that hand)
          const j = hit.kick >= 0 ? hit.kick + 3 : hit.left ? 2 : way.indexOf(Math.max(...way)), far = Math.min(len(sub(eb[j], ea[j])), strikes.was ? len(sub(strikes.was[j], trail[trail.length - 2][j])) : 9); // (the frames round the contact)
          strikes.was = eb;
          strikes.n++;
          if (far > 0.07) strikes.off.push([far, `${hit.name.replace(/ P\d#/, '#')} ${PART[j]} ${(far * 100).toFixed(0)}`]);
        }
        // (the shipped figure's soles: as they are drawn, raise and all)
        if (hit && why) { const an = k === 'A' ? d.anim : d.drawn.B, V = d.pilot.groundVel; Object.assign(hit, { why: true, who: k, feet: an.feet, off: Math.hypot(V.x, V.z) > 9, rear: o.foR.p[2] < o.foL.p[2] ? 0 : 1 }); }
        if (ROWS && !ROWS[2]) PLAN = [0, 1].map((q) => { if (k === 'A') return ''; const F = d.drawn.B.feet[q], S = d.pilot.stride?.[q]; return `  ${F.lock ? 'stands' : F.mode === 1 ? `steps ${F.s.toFixed(2)}/${(F.dur ?? 0).toFixed(2)}` : `mode ${F.mode}`}${S?.go ? ' go' : ''}${S?.hold ? ' hold' : ''}${S?.down ? ' down' : ''}${S?.hop ? ' hop' : ''}${S?.place ? ' place' : ''}${q ? `  clip ${(d.brain.clipT ?? 0).toFixed(3)} shown ${(d.drawn.clock?.s ?? d.brain.clipT ?? 0).toFixed(3)}${d.position.y > 1e-3 || d.drawn.B.air ? `  up ${d.position.y.toFixed(2)} air ${(d.drawn.B.air ?? 0).toFixed(2)}` : ''}` : ''}`; });
        if (ROWS?.[2]) CLOCKS = `  clip ${(d.brain.clipT ?? 0).toFixed(3)}${k === 'B' ? ` shown ${(d.drawn.clock?.s ?? d.brain.clipT ?? 0).toFixed(3)}` : ''}${hit ? ' HIT' : ''}`;
        M.read(o, { x, y: k === 'A' && d.drawn.high ? d.drawn.high.a : d.position.y, z, yaw: k === 'A' ? d.drawn.turn.a : d.object3d.rotation.y, size: d.drawScale, v, air: k === 'A' ? 0 : (d.drawn.B.air || 0) * d.drawScale, tc: (k === 'B' && d.drawn.clock?.tc) || (act?.beats?.reduce((m, b) => (Math.abs(b.impact - act.t) < Math.abs(m - act.t) ? b.impact : m), 99) ?? 99), s: (k === 'B' && d.drawn.clock ? d.drawn.clock.s : (d.brain.clipT ?? 0) - (d.brain.pin?.pin ? d.brain.pin.show : 0)) }, hit, L[k]); // (`air`: a leap the drawn body takes on its own, trunk.js)
      }
    }
  };
  run(12);
  await new Promise((r) => setTimeout(r, 30)); // (a model's own clips come in by import(): nothing here lets one through)
  game.flow.debug.toState('boss');
  d.debug.setAI(false);
  p.debug.god = true;
  run(40);
  const home = (dist, n = 30) => {
    d.position.x = d.position.z = 0;
    d.yaw = Math.PI;
    d.anim.teleported?.(); // (as the fight tells it of a blink: no foot is on its way from where the take before left it)
    p.debug.teleport(0, -dist);
    const was = label;
    label = '';
    run(n, () => { p.debug.teleport(0, -dist); });
    label = was;
    mA.h = [];
    mB.h = [];
    mA.w = [];
    mA.g = [];
    mB.w = [];
    mB.g = [];
    for (const M of [mA, mB]) for (const F of M.f) F.a = null, (F.up = false);
  };
  // (`changes`: the moves that change his phase, each played in the phase it opens)
  const names = K.MOVE_NAMES.filter((n) => !opt.moves || (opt.moves === 'changes' ? K.MOVES[n].transition : opt.moves.split(',').includes(n)));
  const nPh = Math.max(1, K.maxPhase ?? 3), phases = opt.phases ? opt.phases.split(',').map(Number) : null;
  for (let ph = 1; ph <= nPh; ph++) {
    const enter = (n) => {
      if (d.debug.setForm) d.debug.setForm(n); else { d.enterPhase(n); d.phase = n; }
      label = '';
      run(50);
    };
    if (ph > 1) enter(ph);
    if (phases && !phases.includes(ph)) continue;
    if (opt.walk) {
      for (const [name, W] of Object.entries(WALKS)) {
        if (opt.walk !== '1' && !opt.walk.split(',').includes(name)) continue;
        label = `${name} P${ph}`;
        home(W.dist, 60); // (carried to the middle his feet need this long to be under him)
        const wall = [];
        if (W.wall) for (let x = -14; x <= 14; x += 0.5) wall.push(game.world.colliders.add(x, W.wall + 0.5, 0.5));
        d.debug.setAI(name !== 'stand');
        run(W.secs * 60, (i) => {
          d.brain.gapT = 99;
          if (d.brain.counter) d.brain.counter.pending = false;
          const at = W.hero?.(i * DT, d.position) ?? [0, -W.dist];
          p.debug.teleport(at[0], at[1]);
        });
        d.debug.setAI(false);
        for (const c of wall) game.world.colliders.remove(c);
      }
      continue;
    }
    for (const name of names) {
      const def = K.MOVES[name], w = Array.isArray(def.weight) ? def.weight[ph - 1] ?? 0 : def.weight ?? 0;
      if ((def.terrain && !opt.real) || ph < (def.phase ?? 1) || (def.transition ? ph !== def.phase : !(def.counter || def.manual || w > 0))) continue;
      const band = def.band ?? [0, 4], dist = Math.max(2, Math.min(6, (band[0] + Math.min(band[1], 8)) / 2));
      if (def.transition) enter(ph - 1); // (it starts in the phase it ends)
      label = `${name} P${ph}`;
      const st = STAGE[name];
      home(st?.dist ?? dist, 14);
      st?.before?.({ g: G.game, d, tick: () => G.tick(DT), stand: (x, z) => p.debug.teleport(x, z), phase: ph });
      if (!d.debug.trigger(name)) {
        if (def.transition) enter(ph);
        continue;
      }
      const A = d.brain.act;
      run(480, () => d.brain.act === A);
      run(18);
      if (def.transition) enter(ph);
    }
    if (opt.states !== '0' && !opt.moves) {
      label = `struck P${ph}`;
      home(1.9, 10);
      run(200, (i) => { p.debug.teleport(0, -1.9); if (i % 23 === 0) G.input.click(0); });
      label = `stagger P${ph}`;
      home(3, 20);
      d.debug.stagger();
      run(150);
    }
  }
  if (tables) {
    fs.mkdirSync(opt.tables, { recursive: true });
    for (const [name, L] of tables) for (const [k, side] of [['A', 'previous'], ['B', 'new']]) fs.writeFileSync(path.join(opt.tables, `${level}-${name.replace(' ', '-')}-close-${side}.json.gz`), gzipSync(JSON.stringify({ stage: { kind: 'move', lead: 0, every: 1, beats: L.beats }, frames: L[k] }), { level: 3 }));
  }
  for (const [name, L] of by) {
    for (const k of ['A', 'B']) {
      for (const c of COUNTS) all[k][c] += L[k][c];
      all[k].frames += L[k].frames;
      all[k].deep = Math.max(all[k].deep, L[k].deep);
      all[k].worst = Math.max(all[k].worst, L[k].worst);
      all[k].off = Math.max(all[k].off, L[k].off);
    }
    table.push({ level, name, A: L.A, B: L.B });
  }
  return { all, by, strikes, broken };
}

const f1 = (x) => (x >= 100 ? x.toFixed(0) : x.toFixed(x % 1 ? 1 : 0));
print('level      moves  ' + COUNTS.filter((c) => c !== 'blows').map((c) => c.padStart(11)).join(''));
for (const L of LEVELS.map((x) => x.id)) {
  if (only && !only.includes(L)) continue;
  const own = path.join(path.dirname(fileURLToPath(import.meta.url)), 'stage', `${L}.js`);
  STAGE = fs.existsSync(own) ? (await import(pathToFileURL(own).href)).stages ?? {} : {};
  const t0 = performance.now(), r = await play(L);
  if (!r) continue;
  const { A, B } = r.all;
  const cell = (c) => (c === 'air' ? `${A.air}→${B.air}/${A.blows}` : `${f1(A[c])}→${f1(B[c])}`);
  print(`${L.padEnd(10)} ${String(r.by.size).padEnd(6)} ` + COUNTS.filter((c) => c !== 'blows').map((c) => cell(c).padStart(11)).join('') + `   deep ${(A.deep * 100).toFixed(0)}→${(B.deep * 100).toFixed(0)} cm, weight ${(A.off * 100).toFixed(0)}→${(B.off * 100).toFixed(0)} cm out, knee ${A.worst.toFixed(0)}→${B.worst.toFixed(0)}°, ${A.frames} fr, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
  if (r.broken.size) print('   NOT A NUMBER: ' + [...r.broken].map(([k, b]) => `${k} ${b.n} frames from ${b.t.toFixed(2)}`).join(' · '));
  if (r.strikes.off.length) print(`   strike ${r.strikes.off.length}/${r.strikes.n}: ` + r.strikes.off.sort((a, b) => b[0] - a[0]).slice(0, 14).map((x) => x[1]).join(' · ') + ' cm');
  if (AT.size) for (const [k, L] of r.by) if (L.B.ev) print(`   ${k}: ${L.B.ev.join(' · ')}`);
  if (ROWS) for (const [k, L] of r.by) for (const w of ['A', 'B']) if (L[w].rows) { print(`   ${k} ${w === 'A' ? 'the old body' : 'the new one'}`); for (let i = 0; i < L[w].rows.length; i += 2) print('   ' + L[w].rows[i] + L[w].rows[i + 1]); }
  const n = Number(opt.worst ?? 0);
  if (n) {
    for (const c of (opt.of ?? 'air,both,tap,skate,fast,twist,ankle,kneel,bal,jump').split(',')) {
      const top = [...r.by].filter(([, L]) => L.B[c] > 0).sort((a, b) => b[1].B[c] - a[1].B[c]).slice(0, n);
      if (top.length) print(`   ${c.padEnd(6)} ` + top.map(([k, L]) => `${k} ${f1(L.A[c])}→${f1(L.B[c])}`).join(' · '));
    }
  }
}
if (opt.why) for (const [k, L] of [...reasons].sort((a, b) => b[1].n - a[1].n)) print(`${String(L.n).padStart(4)} ${k.padEnd(28)} ${L.ex.join(' ')}`);
if (opt.jumps) for (const k of ['A', 'B']) {
  // which limb jumps, and in which moves most
  const all = {}, by = [];
  for (const row of table) { for (const [l, n] of Object.entries(row[k].by ?? {})) all[l] = (all[l] ?? 0) + n; by.push([row[k].jump, row.name]); }
  print(`${k} jumps: ${LIMB.map((l) => `${l} ${all[l] ?? 0}`).join('  ')}   ${by.sort((a, b) => b[0] - a[0]).slice(0, 8).map(([n, m]) => `${m} ${n}`).join(', ')}`);
}
if (opt.json) fs.writeFileSync(opt.json, JSON.stringify(table));
process.exit(0);
