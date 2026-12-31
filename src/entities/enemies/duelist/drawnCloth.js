import * as THREE from 'three';
import { clamp, listOf, smoothstep } from '../../../core/math.js';
import { LAYER_CASTER } from '../../../render/shaderLib.js';
import { isRigidSource } from '../../../render/rigidBatch.js';
import { Bones, Q, AT, PAD_OFF, MOST, DEEP, SOLE, INSTEP, spot, clear, lies, topOf, sheetsOf, limbsOf, widesOf, ownSkin } from './clothBody.js';

// THE DRAWN BODY'S CLOTH (`?anatomy=cloth`; ADR-boss-anatomy): coats, capes, scarves and tassels that hang.
//
// The cloth before it is two boards a panel on a spring, turned by how FAST he goes and solved before his hips are where
// they are drawn: at a run it stood out level, in a crouch it went through the floor, and a thigh came through its lower half.
// Here every sheet is a net of short stretches hung from the joint it is sewn to, solved last of all (drawnBody.js), from the
// top row down: a stretch is a damped pendulum on the one above it, never longer or shorter, so a snap at his belt runs down
// to the hem a moment later.
//
//   its weight    pulls it to where the owner's figure has it at rest (the flare of the def), about his heading, not his tilt
//   what he does  his acceleration, not his speed: a start leaves it behind, a stop throws it on (bounded: never level)
//   the air       of his own speed (25 deg at a run, 35 at a dash) and the level's wind
//   a turn        it goes round with him, a moment late, and is thrown out by it (never level); when he stops it wraps on
//   his legs      each limb is a height map seen from where the sheet hangs (Limb): a front panel lies over a raised thigh, a
//                 back one over a calf, and neither is ever on the other side of it
//   the floor     it starts to curve out before it is there (floorOf), and lies on it
//
// The net is coarse (a stretch is about 10 cm); what is drawn is the build's own vertices, each bound to the net it lies on
// (its folds kept), written into one buffer that the panels' materials share. The build's meshes stay where they are, posed
// by the old two joints, for whatever asks after them (the letters' box, a look, the switch going off).

/** What a kind of cloth is like. seg: how long a stretch (m); fall: how hard it hangs (m/s2); late: how long a snap at the top
 *  takes to the hem (s, of 1 m of it); air: how much of the air of his own speed it takes; turn: how far he may turn under it (rad)
 *  before it goes round with him; open: how far a spin may lift it (deg); bend: how far a stretch may turn from the
 *  one above it (deg), sewn: the first, from how it is sewn on; pad: how far off a limb it lies (m), stir: x its own stir. */
const CLOTH = {
  coat: { seg: 0.1, fall: 16, late: 0.36, air: 1, turn: 0.5, open: 58, bend: 36, sewn: 95, pad: 0.02 },
  cape: { seg: 0.13, fall: 14, late: 0.4, air: 1.1, turn: 0.6, open: 58, bend: 34, sewn: 60, pad: 0.022 },
  tail: { seg: 0.1, fall: 14, late: 0.36, air: 1.15, turn: 0.9, open: 62, bend: 36, sewn: 75, pad: 0.03, stir: 2.4 },
  tassel: { seg: 0.075, fall: 18, late: 0.34, air: 0.8, turn: 1.6, open: 72, bend: 40, sewn: 180 },
};
// (A stretch is a pendulum on the one above it, and eight of them in a row ring: whatever each adds at his step's own two beats
// a second, the hem gets eight times over. So how fast a stretch swings, W, comes from how late the hem may be, and its two
// drags from W: on the stretch above, and on him. A stage gains 6 % at worst, the hem half as much again as the belt.)
const DRAG = [0.4, 0.82];
const NONE = new Float64Array(1); // (`gives` of a limb that lets nothing in)
/** A kit's own: { kind: { what differs } }. */
const KITS = {};

const STEP = 1 / 60; // s: a substep at most
const SNAP = 24; // rad/s: he was turned, he did not turn
const LAG = 0.16; // s: how long a change of his speed is felt
const LATE = 0.05; // s: his turning, smoothed
const WRAP = 0.55; // how much of a turn that stops goes on in it
const PULL = 1.15; // x its weight: the most all that pushes it sideways comes to
const FLING = 2.2; // and the most a spin does
const FAST = 11; // m/s about its joint: no stretch goes faster
const PAD = 0.014; // m: cloth over a limb
const NEAR = 0.08; // m off a limb what lies round a point of the net is looked at vertex by vertex
const FLOOR = 0.012; // m: over the floor
const AHEAD = 0.05; // m: the furthest ahead of its joint that what hangs from his back swings
const SOFT = 0.85; // how much of a limb's push is no speed of the cloth's
const RISE = 0.07; // m: the most a limb pushes a point in one go
const FAR = 6; // m/s: the fastest anything moves a point, his turning aside
const CALM = 0.8; // m/s: he goes slower than that, and what lies on him or on the floor slides less and less
const REST = 0.0008; // m a substep: slower than that it does not slide at all
const COS = (deg) => Math.cos((deg * Math.PI) / 180), SIN = (deg) => Math.sin((deg * Math.PI) / 180);
const CREASE = [COS(50), SIN(50)]; // how sharp cloth folds that cannot keep up with him

// ---------------------------------------------------------------- the net
const DIRS = 24;
/** The direction a sheet hangs in (rad round him, 0 his front, + his left), as one of DIRS. */
const dirOf = (a) => ((Math.round((a / (Math.PI * 2)) * DIRS) % DIRS) + DIRS) % DIRS;

/** The sheets hung from one joint, solved together: C columns side by side round him, N stretches down. */
class Net {
  constructor(cloth, joint, kind, sheets, K) {
    this.cloth = cloth;
    this.kind = kind;
    this.K = K;
    this.bone = cloth.bones.add(joint);
    this.sheets = sheets;
    let C = 0, long = 0;
    for (const S of sheets) {
      S.c0 = C;
      C += S.cols;
      long = Math.max(long, S.deep(0), S.deep(1));
    }
    this.C = C;
    this.cord = kind === 'tassel'; // it hangs from what he holds: down, whichever way that is turned
    const N = (this.N = clamp(Math.round(long / K.seg), 3, 11)), n = C * (N + 1);
    const F = (k) => new Float64Array(n * k);
    this.X = F(3); // where each point is, about the joint, on axes that turn with his root and with nothing else
    this.V = F(3);
    this.U = F(3); // the way each stretch goes from the point above
    this.D = F(3); // the way it hangs
    this.P = F(3); // where the build has it at rest (the joint's space)
    this.Y = F(3); // where it is about to be
    this.L = F(1);
    this.A = new Float64Array(C * 3); // its first row now
    this.A0 = new Float64Array(C * 3); // and a frame ago
    this.way = new Float64Array(C); // the way each column faces, round him (rad)
    this.out = new Float64Array(C * 2);
    this.ow = new Float64Array(C * 2); // (the same, the way he is turned now)
    this.wave = new Float64Array(n * 2); // (where each point is in the cloth's own stir: cos and sin)
    this.v = new Float64Array(3); // his speed there (m/s, his root's axes), as it was a moment ago
    this.vf = new Float64Array(3);
    this.at = new Float64Array(3);
    this.m0 = new Float64Array(9); // the joint's turn a frame ago (the world's axes)
    this.psi = [1, 0];
    this.lie = 0;
    this.lag = new Float64Array(3); // how far he is turned under it (rad, about the world's axes)
    this.wc = new Float64Array(3); // how fast it goes round with him (rad/s)
    this.rate = 0; // how fast he turns, smoothed
    this.slow = K.late * Math.sqrt(long) * 0.8;
    this.fresh = true;
    // the columns
    for (const S of sheets) {
      S.net(N);
      for (let c = 0; c < S.cols; c++) {
        const a = S.way(c), k = S.c0 + c;
        this.way[k] = a;
        this.out[k * 2] = Math.sin(a);
        this.out[k * 2 + 1] = Math.cos(a);
        for (let j = 0; j <= N; j++) {
          const f = a * 2.2 + S.i * 0.7 - j * 0.85 + (S.lanes ? c * 1.1 : 0);
          this.wave[(j * C + k) * 2] = Math.cos(f);
          this.wave[(j * C + k) * 2 + 1] = Math.sin(f);
        }
      }
    }
    this.rest(1, 0);
    // how long each stretch is; how far apart two columns are; how far ahead of its joint a point may go (what hangs behind)
    const P = this.P;
    this.ahead = Float64Array.from({ length: n }, (_, i) => (kind === 'cape' || Math.cos(this.way[i % C]) < -0.15 ? Math.max(AHEAD, P[i * 3 + 2] + 0.03) : 9));
    for (let i = C; i < n; i++) this.L[i] = Math.hypot(P[i * 3] - P[(i - C) * 3], P[i * 3 + 1] - P[(i - C) * 3 + 1], P[i * 3 + 2] - P[(i - C) * 3 + 2]);
    const pairs = [];
    for (const S of sheets) for (let c = 1; c < S.cols && !S.lanes; c++) pairs.push([S.c0 + c - 1, S.c0 + c, 0.7, 1.06, 0]);
    if (kind !== 'tassel' && sheets.length > 1 && (sheets[0].segs || kind === 'tail')) {
      // (two sheets side by side: sewn at the top, they part by a hand's width at most; never across an open front)
      const ring = [...sheets].sort((a, b) => a.az - b.az), at = (c) => (N * C + c) * 3;
      const far = (a, b) => Math.hypot(P[at(a)] - P[at(b)], P[at(a) + 1] - P[at(b) + 1], P[at(a) + 2] - P[at(b) + 2]);
      /** The column of sheet T that the edge `a` of its neighbour lies at. */
      const sew = (a, T) => {
        let b = T.c0;
        for (let c = 1; c < T.cols; c++) if (far(a, T.c0 + c) < far(a, b)) b = T.c0 + c;
        const fa = Math.atan2(this.out[a * 2], this.out[a * 2 + 1]), fb = Math.atan2(this.out[b * 2], this.out[b * 2 + 1]);
        const front = Math.abs(fa) < 0.9 && Math.abs(fb) < 0.9 && fa * fb < 0.02;
        if (!front && far(a, b) < 0.24 && !pairs.some((p) => (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a))) pairs.push([a, b, 0, 1.15, 0.035]);
      };
      ring.forEach((S, i) => {
        const T = ring[(i + 1) % ring.length];
        if (S === T) return;
        sew(S.c0 + S.cols - 1, T);
        sew(T.c0, S);
      });
    }
    // (a skirt that goes all round him: its two edges are one down to where it is slit)
    for (const S of sheets) if (S.ring) pairs.push([S.c0, S.c0 + S.cols - 1, 0, 1, 0, S.tie]);
    this.pa = Uint16Array.from(pairs, (p) => p[0]);
    this.pb = Uint16Array.from(pairs, (p) => p[1]);
    this.near = new Float64Array(pairs.length * (N + 1));
    this.wide = new Float64Array(pairs.length * (N + 1));
    pairs.forEach(([a, b, k0, k1, more, tie], p) => {
      for (let j = 0; j <= N; j++) {
        const i1 = (j * C + a) * 3, i2 = (j * C + b) * 3, r = Math.hypot(P[i1] - P[i2], P[i1 + 1] - P[i2 + 1], P[i1 + 2] - P[i2 + 2]);
        this.near[p * (N + 1) + j] = r * k0;
        this.wide[p * (N + 1) + j] = tie !== undefined ? (P[i1 + 1] > tie ? 0.004 : 9) : r * k1 + more;
      }
    });
    // how fast a stretch swings (rad/s)
    this.W = (DRAG[1] * N) / (K.late * Math.sqrt(long));
    const c = (this.cos = {});
    c.bend = COS(K.bend);
    c.sbend = SIN(K.bend);
    c.sewn = COS(K.sewn);
    c.ssewn = SIN(K.sewn);
    c.open = COS(K.open);
    c.sopen = SIN(K.open);
  }

  /** Where every point is with the cloth at rest, in the joint's space. */
  rest(still, time) {
    for (const S of this.sheets) S.lay(this.P, this.C, still, time);
  }

  /** Every point where it hangs still (a start, a reset). */
  settle() {
    const { C, N, X, V, D, A, L, U } = this;
    for (let k = 0; k < C * 3; k++) (X[k] = this.A0[k] = A[k]), (V[k] = 0);
    for (let i = C; i < C * (N + 1); i++) {
      const o = i * 3, p = (i - C) * 3;
      for (let k = 0; k < 3; k++) {
        X[o + k] = X[p + k] + D[o + k] * L[i];
        U[o + k] = D[o + k];
        V[o + k] = 0;
      }
    }
    this.v.fill(0);
    this.vf.fill(0);
    this.lag.fill(0);
    this.wc.fill(0);
    this.rate = 0;
  }

  /** One frame of `dt` s. S: { yaw, was (his heading a frame ago), size, x, y, z (his place), floor, cut, still, time, wind } */
  step(dt, S) {
    const { C, N, X, V, P, A, A0, bone, K, m0 } = this, m = bone.m, ox = m[3], oy = m[7], oz = m[11];
    const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw);
    this.rest(S.still, S.time);

    // ---- its joint: where its first row is, and how far he turned it since
    for (let c = 0; c < C; c++) {
      const i = c * 3, x = P[i], y = P[i + 1], z = P[i + 2];
      A[i] = m[0] * x + m[1] * y + m[2] * z;
      A[i + 1] = m[4] * x + m[5] * y + m[6] * z;
      A[i + 2] = m[8] * x + m[9] * y + m[10] * z;
    }
    // (its turn on the world's axes)
    const w0 = cy * m[0] + sy * m[8], w1 = cy * m[1] + sy * m[9], w2 = cy * m[2] + sy * m[10];
    const w6 = cy * m[8] - sy * m[0], w7 = cy * m[9] - sy * m[1], w8 = cy * m[10] - sy * m[2];
    if (this.fresh) {
      this._ways(S);
      this.settle();
    } else {
      this._turn(dt, S, w0, w1, w2, m[4], m[5], m[6], w6, w7, w8);
      this._ways(S);
    }
    this._face();
    m0[0] = w0; m0[1] = w1; m0[2] = w2; m0[3] = m[4]; m0[4] = m[5]; m0[5] = m[6]; m0[6] = w6; m0[7] = w7; m0[8] = w8;

    // ---- what he does to it: his speed there (m/s), what of it is new, the air
    const wx = S.x + S.size * (cy * ox + sy * oz), wy = S.y + S.size * oy, wz = S.z + S.size * (cy * oz - sy * ox), at = this.at, v = this.v, vf = this.vf, G = K.fall;
    if (!this.fresh && !S.cut && dt > 1e-4) {
      const gx = (wx - at[0]) / dt, gy = (wy - at[1]) / dt, gz = (wz - at[2]) / dt, s = Math.hypot(gx, gy, gz), k = s > 30 ? 30 / s : 1;
      if (s < 60) {
        v[0] = (cy * gx - sy * gz) * k;
        v[1] = gy * k;
        v[2] = (sy * gx + cy * gz) * k;
      }
    }
    at[0] = wx; at[1] = wy; at[2] = wz;
    const e = 1 - Math.exp(-dt / LAG);
    // (all of it in its own weights)
    const per = 1 / (LAG * G);
    let ax = (vf[0] - v[0]) * per, ay = (vf[1] - v[1]) * per, az = (vf[2] - v[2]) * per;
    for (let k = 0; k < 3; k++) vf[k] += (v[k] - vf[k]) * e;
    const rx = cy * S.windX - sy * S.windZ - v[0], ry = -v[1], rz = sy * S.windX + cy * S.windZ - v[2], r2 = rx * rx + ry * ry + rz * rz;
    if (r2 > 1e-4) {
      const k = (K.air * 0.7 * Math.sqrt(r2)) / (r2 + 12.25);
      ax += rx * k;
      ay += ry * k;
      az += rz * k;
    }
    const kk = 1 / Math.sqrt(1 + (ax * ax + az * az) / (PULL * PULL));
    ax *= kk;
    az *= kk;
    ay = clamp(ay, -0.7, 0.6);
    const stir = (0.02 + 0.07 * Math.min(1, r2 / 60)) * (K.stir ?? 1);
    // (what it goes round with throws it out: on his root's axes)
    const wq = this.wc, ux = cy * wq[0] - sy * wq[2], uz = sy * wq[0] + cy * wq[2];
    this.spin = wq[0] * wq[0] + wq[1] * wq[1] + wq[2] * wq[2] > 1 ? 1 / G : 0;
    this.ux = ux;
    this.uy = wq[1];
    this.uz = uz;

    this.laid = 0;
    for (let b = 0; b < this.limbs.length && !this.cord; b++) if (this.leg[b] && lies(this.limbs[b])) this.lain[this.laid++] = b;

    // (how fast he goes under it, his fastest limb: what lies still on him while he is still)
    const { ends } = this;
    let fast = this.fresh ? 9 : 0.1 * Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
    for (let b = 0, o = 0; b < this.limbs.length; b++, o += 6) {
      const q = this.limbs[b].m;
      let d = 0;
      for (let k = 0; k < 3; k++) {
        const a = q[3 + k * 4] - m[3 + k * 4], e = a + q[1 + k * 4] * -0.4, x = a - ends[o + k], y = e - ends[o + 3 + k];
        d += Math.max(x * x, y * y);
        ends[o + k] = a;
        ends[o + 3 + k] = e;
      }
      if (dt > 1e-4) fast = Math.max(fast, Math.sqrt(d) / dt);
    }
    this.busy = Math.max(fast, this.busy * Math.exp(-dt / 0.3));
    this.slide = clamp(0.2 + this.busy / CALM, 0, 1);

    // ---- the substeps
    const n = dt > 0 ? Math.min(8, Math.ceil(dt / STEP - 1e-6)) : 0, h = n ? dt / n : 0;
    for (let s = 1; s <= n; s++) {
      const t = s / n;
      for (let k = 0; k < C * 3; k++) {
        const x = A0[k] + (A[k] - A0[k]) * t;
        V[k] = (x - X[k]) / h;
        X[k] = x;
      }
      for (let j = 1; j <= N; j++) this._row(j, h, ax, ay, az, stir, S);
    }
    if (!n) for (let k = 0; k < C * 3; k++) X[k] = A[k];
    A0.set(A);
    this.fresh = false;
  }

  /** The cloth as it was, on this frame's axes: it stays where it was as he turns under it, K.turn rad at most: past that it
   *  goes round with him, and a turn that stops goes on in it. (a..i: the joint's turn now, on the world's axes.) */
  _turn(dt, S, a, b, c, d, e, f, g, h, i) {
    const o = this.m0, { X, V, A0, wc, lag, K } = this, wx = wc[0], wy = wc[1], wz = wc[2];
    // his turn since, as an axis and an angle
    const r0 = a * o[0] + b * o[1] + c * o[2], r1 = a * o[3] + b * o[4] + c * o[5], r2 = a * o[6] + b * o[7] + c * o[8];
    const r3 = d * o[0] + e * o[1] + f * o[2], r4 = d * o[3] + e * o[4] + f * o[5], r5 = d * o[6] + e * o[7] + f * o[8];
    const r6 = g * o[0] + h * o[1] + i * o[2], r7 = g * o[3] + h * o[4] + i * o[5], r8 = g * o[6] + h * o[7] + i * o[8];
    const x = r7 - r5, y = r2 - r6, z = r3 - r1, l = Math.sqrt(x * x + y * y + z * z), th = Math.atan2(l, r0 + r4 + r8 - 1), rate = dt > 1e-4 ? th / dt : 0;
    let q0 = 1, q1 = 0, q2 = 0, q3 = 0, q4 = 1, q5 = 0, q6 = 0, q7 = 0, q8 = 1;
    if (S.cut || rate > SNAP) {
      // (turned right round between two frames: all of it goes with him)
      q0 = r0; q1 = r1; q2 = r2; q3 = r3; q4 = r4; q5 = r5; q6 = r6; q7 = r7; q8 = r8;
      this.rate = 0;
    } else if (dt > 1e-4) {
      const k = l > 1e-6 ? th / l : 0, m = 1 - Math.exp(-dt / LATE), r = 1 / dt;
      // how far he is turned under it (it comes after him by itself), and what of that is too much
      const was = Math.exp(-dt / this.slow);
      lag[0] = lag[0] * was + x * k;
      lag[1] = lag[1] * was + y * k;
      lag[2] = lag[2] * was + z * k;
      const s = Math.sqrt(lag[0] * lag[0] + lag[1] * lag[1] + lag[2] * lag[2]), q = Math.max(0, s - K.turn);
      this.rate += (rate - this.rate) * m;
      const n1 = q > 0 ? q / s : 0;
      for (let p = 0; p < 3; p++) (wc[p] += (lag[p] * n1 * r - wc[p]) * m), (lag[p] -= lag[p] * n1);
      if (q > 0) {
        const j = 1 / (s - q), u = lag[0] * j, v = lag[1] * j, n = lag[2] * j, sn = Math.sin(q), cs = Math.cos(q), t = 1 - cs;
        q0 = cs + u * u * t; q1 = u * v * t - n * sn; q2 = u * n * t + v * sn;
        q3 = u * v * t + n * sn; q4 = cs + v * v * t; q5 = v * n * t - u * sn;
        q6 = u * n * t - v * sn; q7 = v * n * t + u * sn; q8 = cs + n * n * t;
      }
    }
    // (less of it than a frame ago: the cloth goes on)
    const on = wc[0] * wc[0] + wc[1] * wc[1] + wc[2] * wc[2] < wx * wx + wy * wy + wz * wz ? WRAP : 0, gx = (wx - wc[0]) * on, gy = (wy - wc[1]) * on, gz = (wz - wc[2]) * on;
    // his root's axes a frame ago -> the world's -> that -> his root's now
    const c0 = Math.cos(S.was), s0 = Math.sin(S.was), c1 = Math.cos(S.yaw), s1 = Math.sin(S.yaw);
    const e0 = q0 * c0 - q2 * s0, e2 = q0 * s0 + q2 * c0, e3 = q3 * c0 - q5 * s0, e5 = q3 * s0 + q5 * c0, e6 = q6 * c0 - q8 * s0, e8 = q6 * s0 + q8 * c0;
    const k0 = c1 * e0 - s1 * e6, k1 = c1 * q1 - s1 * q7, k2 = c1 * e2 - s1 * e8, k6 = s1 * e0 + c1 * e6, k7 = s1 * q1 + c1 * q7, k8 = s1 * e2 + c1 * e8;
    const hx = c1 * gx - s1 * gz, hy = gy, hz = s1 * gx + c1 * gz;
    for (let p = 0; p < X.length; p += 3) {
      let u = X[p], v = X[p + 1], w = X[p + 2];
      X[p] = k0 * u + k1 * v + k2 * w;
      X[p + 1] = e3 * u + q4 * v + e5 * w;
      X[p + 2] = k6 * u + k7 * v + k8 * w;
      u = V[p]; v = V[p + 1]; w = V[p + 2];
      V[p] = k0 * u + k1 * v + k2 * w;
      V[p + 1] = e3 * u + q4 * v + e5 * w;
      V[p + 2] = k6 * u + k7 * v + k8 * w;
      if (on) {
        u = X[p]; v = X[p + 1]; w = X[p + 2];
        V[p] += hy * w - hz * v;
        V[p + 1] += hz * u - hx * w;
        V[p + 2] += hx * v - hy * u;
      }
    }
    for (let p = 0; p < A0.length; p++) A0[p] = X[p];
  }

  /** The way every stretch hangs now (D): the rest's own, turned with his heading; as he tips over or tumbles, along him. */
  _ways(S) {
    const { C, N, P, D, bone, psi } = this, m = bone.m;
    if (this.cord) {
      this.dx = this.dz = 0;
      this.dy = -1;
      for (let i = C * 3; i < D.length; i += 3) (D[i] = D[i + 2] = 0), (D[i + 1] = -1);
      return;
    }
    const ux = m[1], uy = m[5], uz = m[9], zx = m[2], zy = m[6], zz = m[10], k1 = 1 + uy;
    if (k1 > 0.06) {
      // (his heading: his facing with the tilt taken out the short way)
      const ax = -uz, az = ux, bx = -az * zy, by = az * zx - ax * zz, bz = ax * zy, fx = zx + bx + (-az * by) / k1, fz = zz + bz + (ax * by) / k1, l = Math.hypot(fx, fz);
      if (l > 1e-4) (psi[0] = fz / l), (psi[1] = fx / l);
    }
    const cs = psi[0], sn = psi[1], { out, ow } = this;
    for (let c = 0; c < C * 2; c += 2) (ow[c] = out[c] * cs + out[c + 1] * sn), (ow[c + 1] = out[c + 1] * cs - out[c] * sn);
    // how far along him: most of the way in the air or tumbling, half of it lying
    const tip = smoothstep(0.62, -0.1, uy), free = S.free || this.rate > 5, to = tip * (free ? 0.92 : 0.45);
    this.lie = this.fresh ? to : this.lie + (to - this.lie) * S.ease;
    const k = this.lie, q = 1 - k;
    let dx = -ux * k, dy = -q - uy * k, dz = -uz * k;
    const dl = Math.hypot(dx, dy, dz);
    if (dl > 0.05) (dx /= dl), (dy /= dl), (dz /= dl);
    else (dx = 0), (dy = -1), (dz = 0);
    this.dx = dx;
    this.dy = dy;
    this.dz = dz;
    for (let i = C; i < C * (N + 1); i++) {
      const o = i * 3, p = o - C * 3, x = P[o] - P[p], y = P[o + 1] - P[p + 1], z = P[o + 2] - P[p + 2];
      let X = (x * cs + z * sn) * q, Y = y * q, Z = (z * cs - x * sn) * q;
      if (k > 0.001) {
        X += (m[0] * x + m[1] * y + m[2] * z) * k;
        Y += (m[4] * x + m[5] * y + m[6] * z) * k;
        Z += (m[8] * x + m[9] * y + m[10] * z) * k;
      }
      const l = 1 / (Math.sqrt(X * X + Y * Y + Z * Z) || 1);
      D[o] = X * l;
      D[o + 1] = Y * l;
      D[o + 2] = Z * l;
    }
  }

  /** Which side of each limb a column lies on: the side it hangs on of him, however the limb is turned about itself. */
  _face() {
    const { C, limbs, face, way, yaw, ow } = this, B = limbs.length, j = this.bone.m;
    if (this.cord) return;
    for (let b = 0; b < B; b++) {
      // (a knee is a hinge: a shin's front is its thigh's)
      const m = (limbs[b].up ?? limbs[b]).m, ux = j[0] * m[1] + j[4] * m[5] + j[8] * m[9], uz = j[2] * m[1] + j[6] * m[5] + j[10] * m[9], k1 = 1 + j[1] * m[1] + j[5] * m[5] + j[9] * m[9];
      // (straight up along him it has no side of its own: the last it had)
      if (k1 > 0.1) {
        const zx = j[0] * m[2] + j[4] * m[6] + j[8] * m[10], zy = j[1] * m[2] + j[5] * m[6] + j[9] * m[10], zz = j[2] * m[2] + j[6] * m[6] + j[10] * m[10], by = ux * zx + uz * zz;
        yaw[b] = Math.atan2(zx - ux * zy - (ux * by) / k1, zz - uz * zy - (uz * by) / k1);
      }
      // (a foot on its toes, as he kneels, has its sole behind it: out through that, not up over the heel)
      const f = limbs[b].m, up = limbs[b].foot ? Math.sqrt(f[1] * f[1] + f[9] * f[9]) : 0;
      for (let c = 0; c < C; c++) {
        const i = c * B + b, was = face[i], t = up > 0.6 ? (ow[c * 2] * f[1] + ow[c * 2 + 1] * f[9]) / up : 0;
        if (up > (was === SOLE || was === INSTEP ? 0.6 : 0.75) && (t > 0.5 || t < -0.5)) face[i] = t < 0 ? SOLE : INSTEP;
        else {
          // (halfway between two of its sides it keeps the one it has)
          const a = ((way[c] - yaw[b]) / (Math.PI * 2)) * DIRS;
          let off = (a - was) % DIRS;
          if (off > DIRS / 2) off -= DIRS;
          else if (off < -DIRS / 2) off += DIRS;
          if (was >= DIRS || off > 0.75 || off < -0.75) face[i] = ((Math.round(a) % DIRS) + DIRS) % DIRS;
        }
      }
    }
  }

  /** Side by side in row j: neither torn apart nor bunched. */
  _beside(j) {
    const { C, N, Y, pa, pb, near, wide } = this;
    for (let q = 0; q < pa.length; q++) {
      const a = (j * C + pa[q]) * 3, b = (j * C + pb[q]) * 3, x = Y[b] - Y[a], y = Y[b + 1] - Y[a + 1], z = Y[b + 2] - Y[a + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-6;
      const lo = near[q * (N + 1) + j], hi = wide[q * (N + 1) + j], t = l > hi ? hi : l < lo ? lo : l;
      if (t === l) continue;
      const k = (0.5 * (l - t)) / l;
      Y[a] += x * k; Y[a + 1] += y * k; Y[a + 2] += z * k;
      Y[b] -= x * k; Y[b + 1] -= y * k; Y[b + 2] -= z * k;
    }
  }

  /** Row j over a substep of h s: each point swings on the one above it, then what holds it has its say, the floor last. */
  _row(j, h, ax, ay, az, stir, S) {
    const { C, N, X, V, U, D, Y, L, K, cos, face, ow: out, bone, P, psi, ahead, flat } = this, m = bone.m, ox = m[3], oy = m[7], oz = m[11];
    const W = this.W, fade = Math.exp(-(DRAG[0] + DRAG[1]) * W * h), with1 = (1 - fade) * (DRAG[0] / (DRAG[0] + DRAG[1])), floor = S.floor - oy + FLOOR, limbs = this.limbs, give = this.give, B = limbs.length, pad = K.pad ?? PAD;
    const { lain, laid } = this, r0 = j * C, wave = this.wave, sway = Math.sin(S.time * 5.3), swing = Math.cos(S.time * 5.3), { spin, ux, uy, uz } = this;
    for (let c = 0; c < C; c++) {
      const i = (r0 + c) * 3, p = i - C * 3, g = W * W * L[r0 + c] * h;
      if (g === 0) continue;
      const f = stir * (sway * wave[(r0 + c) * 2] + swing * wave[(r0 + c) * 2 + 1]);
      let fx = D[i] + ax + f * out[c * 2], fy = D[i + 1] + ay, fz = D[i + 2] + az + f * out[c * 2 + 1];
      if (spin) {
        const x = X[i], y = X[i + 1], z = X[i + 2], t = ux * x + uy * y + uz * z, w2 = ux * ux + uy * uy + uz * uz;
        const ox = (x * w2 - ux * t) * spin, oy = (y * w2 - uy * t) * spin, oz = (z * w2 - uz * t) * spin, k = FLING / (FLING + Math.sqrt(ox * ox + oy * oy + oz * oz));
        fx += ox * k;
        fy += oy * k;
        fz += oz * k;
      }
      const vx = V[i] * fade + V[p] * with1 + fx * g, vy = V[i + 1] * fade + V[p + 1] * with1 + fy * g, vz = V[i + 2] * fade + V[p + 2] * with1 + fz * g;
      Y[i] = X[i] + vx * h;
      Y[i + 1] = X[i + 1] + vy * h;
      Y[i + 2] = X[i + 2] + vz * h;
    }
    const { push, stay } = this, first = j === 1;
    const wall = this.cord ? -9 : -0.02 - 2 * this.lie;
    push.fill(0);
    this.held.fill(0);
    this._beside(j);
    for (let c = 0; c < C; c++) {
      const n = r0 + c, i = n * 3, p = i - C * 3, x = Y[i] - X[p], y = Y[i + 1] - X[p + 1], z = Y[i + 2] - X[p + 2], l = Math.sqrt(x * x + y * y + z * z);
      if (L[n] === 0 || l < 1e-6) continue;
      const k = L[n] / l;
      Y[i] = X[p] + x * k;
      Y[i + 1] = X[p + 1] + y * k;
      Y[i + 2] = X[p + 2] + z * k;
    }
    this._beside(j);
    for (let c = 0; c < C; c++) {
      const n = r0 + c, i = n * 3, p = i - C * 3, l0 = L[n];
      if (l0 === 0) continue;
      const px = X[p], py = X[p + 1], pz = X[p + 2];
      let x = Y[i] - px, y = Y[i + 1] - py, z = Y[i + 2] - pz, l = Math.sqrt(x * x + y * y + z * z);
      if (l > 1e-6) (x /= l), (y /= l), (z /= l);
      else (x = D[i]), (y = D[i + 1]), (z = D[i + 2]);
      // no sharper than cloth folds: off the stretch above; the first off how it is sewn on
      let bx, by, bz, cb = cos.bend, sb = cos.sbend;
      if (first) {
        const a = P[i] - P[p], b = P[i + 1] - P[p + 1], e = P[i + 2] - P[p + 2], q = 1 / l0;
        bx = (m[0] * a + m[1] * b + m[2] * e) * q;
        by = (m[4] * a + m[5] * b + m[6] * e) * q;
        bz = (m[8] * a + m[9] * b + m[10] * e) * q;
        cb = cos.sewn;
        sb = cos.ssewn;
      } else (bx = U[p]), (by = U[p + 1]), (bz = U[p + 2]);
      let t = x * bx + y * by + z * bz;
      if (t < cb) {
        const qx = x - bx * t, qy = y - by * t, qz = z - bz * t, q = Math.sqrt(qx * qx + qy * qy + qz * qz);
        if (q > 1e-5) (x = bx * cb + (qx / q) * sb), (y = by * cb + (qy / q) * sb), (z = bz * cb + (qz / q) * sb);
      }
      // no further from hanging than a spin opens it (what lies on him or on the floor goes where that does)
      t = x * this.dx + y * this.dy + z * this.dz;
      if (t < cos.open && !stay[n]) {
        const qx = x - this.dx * t, qy = y - this.dy * t, qz = z - this.dz * t, q = Math.sqrt(qx * qx + qy * qy + qz * qz);
        if (q > 1e-5) (x = this.dx * cos.open + (qx / q) * cos.sopen), (y = this.dy * cos.open + (qy / q) * cos.sopen), (z = this.dz * cos.open + (qz / q) * cos.sopen);
      }
      // the floor, before it is there; or a leg of his that lies under it (a calf, as he kneels)
      let under = floor;
      for (let q = 0; q < laid; q++) {
        const b = limbs[lain[q]], t = topOf(b, px + x * l0 + ox, pz + z * l0 + oz) - oy + PAD;
        // (what is beside it or under it already is not lifted onto it)
        if (t > under && py > t - 0.07) under += (t - under) * b.flat * Math.min(1, (py - t + 0.07) / 0.06);
      }
      const high = py - under, left = l0 * (N - j + 1);
      if (high < left) {
        const need = floorOf(high, l0, left), cn = Math.cos(need);
        if (-y > cn) {
          let hx = x, hz = z, hl = Math.sqrt(hx * hx + hz * hz);
          // (the straighter down it comes, the more it goes out the way it hangs, most of all on a leg; by as much as it has to turn)
          const e = Math.min(1, (under - floor) / 0.06), w = (3 * (1 - hl) * e + (0.3 - hl * 0.6) * (1 - e)) * Math.min(1, (-y - cn) * 6);
          if (w > 0) (hx += out[c * 2] * w), (hz += out[c * 2 + 1] * w), (hl = Math.sqrt(hx * hx + hz * hz));
          if (hl < 1e-6) hl = 1;
          const sn = Math.sin(need) / hl;
          x = hx * sn;
          z = hz * sn;
          y = -cn;
          stay[n] = 3;
        }
      }
      // his limbs
      Q[0] = px + x * l0;
      Q[1] = py + y * l0;
      Q[2] = pz + z * l0;
      const qx = Q[0], qy = Q[1], qz = Q[2];
      let hit = 0, by1 = 0;
      Q[AT] = ox;
      Q[AT + 1] = oy;
      Q[AT + 2] = oz;
      Q[PAD_OFF] = pad;
      Q[MOST] = RISE;
      for (let b = 0; b < B; b++) {
        clear(limbs[b], face[c * B + b], give, n * B + b);
        const deep = Q[DEEP];
        if (deep > -NEAR) by1 |= 1 << b;
        if (deep > 0) hit |= 1 << b;
      }
      // (and never past his middle to his other side)
      if (wall > -0.5) {
        const ex = out[c * 2], ez = out[c * 2 + 1], t = wall - Q[0] * ex - Q[2] * ez;
        if (t > 0) (Q[0] += ex * t), (Q[2] += ez * t), (hit |= 1 << 30);
        // (what hangs from his back is never ahead of him)
        const u = Q[0] * psi[1] + Q[2] * psi[0] - ahead[n];
        if (u > 0) (Q[0] -= psi[1] * u), (Q[2] -= psi[0] * u), (hit |= 1 << 30);
      }
      if (hit) {
        push[c * 3] += Q[0] - qx;
        push[c * 3 + 1] += Q[1] - qy;
        push[c * 3 + 2] += Q[2] - qz;
        // (pushed back up along itself, as a knee comes up under it, a stretch has to give way: outward, over the limb)
        const a = Q[0] - qx, b = Q[1] - qy, e = Q[2] - qz, up = a * x + b * y + e * z;
        if (up < 0) {
          const k = x * out[c * 2] + z * out[c * 2 + 1], u = out[c * 2] - x * k, v = -y * k, w = out[c * 2 + 1] - z * k, g = -up / Math.sqrt(u * u + v * v + w * w + 0.01);
          Q[0] = qx + a - x * up + u * g;
          Q[1] = qy + b - y * up + v * g;
          Q[2] = qz + e - z * up + w * g;
        }
        x = Q[0] - px;
        y = Q[1] - py;
        z = Q[2] - pz;
        l = l0 / (Math.sqrt(x * x + y * y + z * z) || 1);
        Q[0] = px + x * l;
        Q[1] = py + y * l;
        Q[2] = pz + z * l;
      }
      if (Q[1] < floor) (Q[1] = floor), (stay[n] = 3);
      Y[i] = Q[0];
      Y[i + 1] = Q[1];
      Y[i + 2] = Q[2];
      if (hit) (this.held[c] = 1), (stay[n] = 3);
      flat[n] = this.cord ? 0 : by1;
    }
    const g = 1 / h, far = FAR * h, { slide } = this;
    for (let c = 0; c < C; c++) {
      const n = r0 + c, i = n * 3, p = i - C * 3, l0 = L[n];
      if (l0 === 0) continue;
      // (a leg through it all at once takes it along, it does not put it on the other side of him; what lies, lies still; and
      // what lies on him and goes back the way it came goes half as far, or it rocks between two limbs for ever)
      const dx = Y[i] - X[i], dy = Y[i + 1] - X[i + 1], dz = Y[i + 2] - X[i + 2], d2 = dx * dx + dy * dy + dz * dz, lying = slide < 1 && stay[n];
      const back = stay[n] && dx * V[i] + dy * V[i + 1] + dz * V[i + 2] < 0;
      if (lying || back || d2 > far * far) {
        const d = Math.sqrt(d2), k = (lying && d * slide < REST ? 0 : Math.min(d > far ? far / d : 1, lying ? slide : 1)) * (back ? 0.5 : 1);
        let x = X[i] + dx * k - X[p], y = X[i + 1] + dy * k - X[p + 1], z = X[i + 2] + dz * k - X[p + 2], l = Math.sqrt(x * x + y * y + z * z) || 1;
        // (what he leaves behind him folds a little sharper, no more)
        const t = (x * U[p] + y * U[p + 1] + z * U[p + 2]) / l;
        if (d > far && !first && t < CREASE[0]) {
          const qx = x / l - U[p] * t, qy = y / l - U[p + 1] * t, qz = z / l - U[p + 2] * t, q = CREASE[1] / (Math.sqrt(qx * qx + qy * qy + qz * qz) || 1);
          x = U[p] * CREASE[0] + qx * q;
          y = U[p + 1] * CREASE[0] + qy * q;
          z = U[p + 2] * CREASE[0] + qz * q;
          l = 1;
        }
        l = l0 / l;
        Y[i] = X[p] + x * l;
        Y[i + 1] = Math.max(floor, X[p + 1] + y * l);
        Y[i + 2] = X[p + 2] + z * l;
      }
      // (a leg that comes against it moves it and hardly throws it)
      let vx = (Y[i] - X[i] - push[c * 3] * SOFT) * g, vy = (Y[i + 1] - X[i + 1] - push[c * 3 + 1] * SOFT) * g, vz = (Y[i + 2] - X[i + 2] - push[c * 3 + 2] * SOFT) * g;
      const s2 = vx * vx + vy * vy + vz * vz;
      let k = s2 > FAST * FAST ? FAST / Math.sqrt(s2) : 1;
      if (this.held[c]) k *= 0.8;
      else if (stay[n]) stay[n]--;
      V[i] = vx * k;
      V[i + 1] = vy * k;
      V[i + 2] = vz * k;
      X[i] = Y[i];
      X[i + 1] = Y[i + 1];
      X[i + 2] = Y[i + 2];
      const q = 1 / l0;
      U[i] = (X[i] - X[p]) * q;
      U[i + 1] = (X[i + 1] - X[p + 1]) * q;
      U[i + 2] = (X[i + 2] - X[p + 2]) * q;
    }
  }

  /** A cord's or a tail's own flat side, carried down it from the joint it hangs on. */
  sides() {
    const { C, N, U, side } = this;
    if (!side) return;
    const m = this.bone.m;
    for (const S of this.sheets) {
      if (S.cols > 1 && !S.lanes) continue;
      let sx = Math.cos(S.az), sy = 0, sz = -Math.sin(S.az);
      if (S.base) {
        const q = S.base.quaternion;
        sx = 1 - 2 * (q.y * q.y + q.z * q.z);
        sy = 2 * (q.x * q.y + q.w * q.z);
        sz = 2 * (q.x * q.z - q.w * q.y);
      }
      for (let k = S.c0; k < S.c0 + S.cols; k++) {
        let x = m[0] * sx + m[1] * sy + m[2] * sz, y = m[4] * sx + m[5] * sy + m[6] * sz, z = m[8] * sx + m[9] * sy + m[10] * sz;
        for (let j = 0; j <= N; j++) {
          const o = (j * C + k) * 3, u = (Math.max(1, j) * C + k) * 3, t = x * U[u] + y * U[u + 1] + z * U[u + 2];
          let a = x - U[u] * t, b = y - U[u + 1] * t, c = z - U[u + 2] * t, l = Math.sqrt(a * a + b * b + c * c);
          if (l < 0.05) (a = U[u + 1]), (b = -U[u]), (c = 0), (l = Math.hypot(a, b) || 1);
          side[o] = x = a / l;
          side[o + 1] = y = b / l;
          side[o + 2] = z = c / l;
        }
      }
    }
  }

  /** His limbs as this cloth meets them, and how deep each point lies in them as he is built (that much is let be). */
  meet(limbs) {
    const { C, N, P, sheets, K } = this, n = C * (N + 1), B = limbs.length;
    this.limbs = limbs;
    this.give = this.let = new Float64Array(n * B);
    this.face = new Uint8Array(C * B).fill(99);
    this.yaw = new Float64Array(B); // how each limb is turned about itself, off how he is built (rad)
    this.held = new Uint8Array(C);
    this.stay = new Uint8Array(n);
    this.flat = new Uint16Array(n); // the limbs near it
    this.push = new Float64Array(C * 3);
    this.leg = Uint8Array.from(limbs, (b) => (/thigh|shin/.test(b.name) ? 1 : 0));
    this.ends = new Float64Array(B * 6); // where each limb was a frame ago (its joint, and 40 cm down it), off this joint
    this.busy = 9;
    this.lain = new Uint8Array(4); // which of his legs lie now, and how many
    this.laid = 0;
    this.sheetOf = new Uint8Array(C);
    sheets.forEach((S, k) => this.sheetOf.fill(k, S.c0, S.c0 + S.cols));
    const at = (b) => {
      // (joint to joint, unturned)
      const o = [0, 0, 0], add = (j, k) => { for (let q = j; q && q !== this.cloth.rig.root; q = q.parent) (o[0] += q.position.x * k), (o[1] += q.position.y * k), (o[2] += q.position.z * k); };
      if (b.bone.of) for (const q of b.bone.of) add(q.j, 0.5);
      else add(b.bone.j, 1);
      add(this.bone.j, -1);
      return o;
    };
    if (this.cord) {
      for (const S of sheets) for (let j = 0; j <= N; j++) this.give.fill(-Math.min(0.03, S.width(0) / 2), (j * C + S.c0) * B, (j * C + S.c0 + 1) * B);
      return;
    }
    const boards = !!sheets[0].segs;
    limbs.forEach((b, k) => {
      const keep = b.m, o = at(b);
      b.m = Float64Array.of(1, 0, 0, o[0], 0, 1, 0, o[1], 0, 0, 1, o[2]);
      for (let i = 0; i < n; i++) {
        Q[0] = P[i * 3];
        Q[1] = P[i * 3 + 1];
        Q[2] = P[i * 3 + 2];
        const x = Q[0], y = Q[1], z = Q[2];
        // (his trunk inside the first rows: how it is sewn on, but a board lies over his hips; a leg is let through nowhere)
        const j = (i / C) | 0, most = /thigh|shin|foot/.test(b.name) ? (boards ? 0 : 0.01) : j > 2 ? 0.02 : !j || !boards ? 0.07 : j === 1 ? 0.035 : 0.01;
        Q[AT] = Q[AT + 1] = Q[AT + 2] = 0;
        Q[PAD_OFF] = K.pad ?? PAD;
        Q[MOST] = 9;
        clear(b, dirOf(this.way[i % C]), NONE, 0);
        if (Q[DEEP] > 0) this.give[i * B + k] = Math.min(most, Math.hypot(Q[0] - x, Q[1] - y, Q[2] - z));
      }
      b.m = keep;
    });
    // (what is drawn has no part in it, but where it is sewn on)
    this.let = this.give.map((g, i) => (i < C * B ? g : Math.min(g, 0.004)));
  }
}

const RHO = 1.62; // x a stretch: the tightest curve the cloth takes to lie down on the floor
/** How far from hanging (rad) a stretch of `l` must go whose top is `h` over the floor with `left` m of cloth from there on: so
 *  much that the rest of it can still curve round and lie down, or that all of it, straight, only just gets there. */
function floorOf(h, l, left) {
  if (h <= 0.004) return Math.PI / 2;
  const r = RHO * l, a = Math.acos(clamp((h - r) / Math.sqrt(l * l + r * r), -1, 1)) - Math.atan2(r, l);
  return Math.max(0, Math.min(a, Math.acos(Math.min(1, h / left))));
}

// ---------------------------------------------------------------- what is drawn
const CELL = 12; // numbers a net's point carries: where it is, which way it faces, and across and up in the cell below and beside it
const SPOT = 0.13; // of a cell: closer than that is one spot of it
/** The vertices of what hangs, each on the net it lies on, in one buffer; a mesh a material; one that casts the shadow. */
class Skin {
  constructor(cloth) {
    this.cloth = cloth;
    const nets = cloth.nets;
    let n = 0;
    for (const G of nets) for (const S of G.sheets) {
      S.cords = S.cols === 1 || !!S.lanes; // (each column a strip by itself, as wide as it is drawn)
      S.fc = S.cords ? 2 * S.cols : S.cols;
      S.f0 = n;
      n += S.fc * (G.N + 1);
    }
    this.Z = new Float64Array(n * CELL);
    this.near = new Uint16Array(n * CELL); // the limbs near a cell
    // the vertices, each geometry once (a panel's face and its lining are one)
    this.items = [];
    this.over = []; // what lies over a skinned body's own vertices
    this.blocks = [];
    const twins = new Map(); // (a mesh of which more than one sheet is cut: one set of vertices)
    let nv = 0;
    for (const G of nets) for (const S of G.sheets) {
      const seen = new Map();
      for (const it of S.pieces()) {
        let b = it.key && seen.get(it.key);
        if (!b) {
          // (of a skinned body only what is cloth, kept by itself; of a rigid part all of it: what is not goes with its joint)
          const m = it.list ? it.list.length : it.n;
          b = { shape: it.mesh?.geometry, ...it, G, S, v0: it.geo ? 0 : nv, m, n: it.geo ? m : it.n, on: !!it.geo, at: it.mesh && it.list };
          if (it.key) seen.set(it.key, b);
          this.blocks.push(b);
          const T = b.at && twins.get(it.mesh);
          if (T) (b.v0 = T[0].v0), T.push(b);
          else if (b.at) twins.set(it.mesh, (b.twins = [b]));
          if (it.geo) this.over.push(b);
          else if (!T) nv += b.n;
        }
        if (it.mesh) this.items.push({ mesh: it.mesh, G, b, v0: b.v0, n: b.n, first: !b.used, twin: b.at && !b.twins });
        b.used = true;
      }
    }
    // (what is wide on his legs: drawn here only while some of it would go through the floor)
    const wides = widesOf(cloth.rig, cloth.anim.kitId), { R, L } = cloth.rig.legs;
    this.loose = wides.geos;
    this.knees = [R.shin, L.shin].map((j) => cloth.bones.add(j));
    this.wides = wides.map((w) => {
      const b = { ...w, shape: w.mesh.geometry, v0: nv, bone: cloth.bones.add(w.part), low: false };
      this.items.push({ mesh: w.mesh, G: null, b, v0: nv, n: w.n, first: true });
      nv += w.n;
      return b;
    });
    this.n = nv;
    this.pos = new Float32Array(nv * 3);
    this.nor = new Float32Array(nv * 3);
    for (const G of nets) this._still(G);
    this.runs = [];
    for (const b of this.blocks) {
      this._bind(b);
      if (b.geo) b.G.seen = true;
      if (!b.at) continue;
      // (what of the mesh is not cloth: stiff on its joint, or a patch on a leg of his. The first block's of such a mesh)
      const own = new Float32Array(b.n), off = Uint8Array.from(b.gone ?? own, (x) => (x || !b.twins ? 1 : 0));
      for (const T of b.twins ?? []) if (T !== b) for (const i of T.list) off[i] = 1;
      b.list.forEach((i, q) => ((own[i] = b.c[q]), (off[i] = b.gone?.[i] ?? 0)));
      b.stiff = [b.part, R.thigh, L.thigh].map((j, k) => {
        const idx = Uint32Array.from(Array.from({ length: b.n }, (_, i) => i).filter((i) => own[i] < 0.995 && !off[i] && (b.legs?.[i] ?? 0) === k)), to = Array.from(b.to);
        if (k) (to[12] -= j.position.x), (to[13] -= j.position.y), (to[14] -= j.position.z);
        return { idx, to, share: Float32Array.from(idx, (i) => own[i]), bone: idx.length ? cloth.bones.add(j) : null, M: new Float64Array(12) };
      }).filter((s) => s.idx.length);
    }
    for (const R of this.runs) if (R.one?.geo) this._pack(R);
    if (this.items.length) this._meshes([...this.blocks.filter((b) => b.mesh), ...this.wides]);
  }

  /** The net at rest, in the joint's space. */
  _still(G) {
    const { X, bone, U } = G, m = bone.m;
    G.X = G.P;
    G.U = G.D;
    bone.m = Float64Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0);
    for (let i = G.C * 3; i < G.D.length; i++) G.D[i] = (G.P[i] - G.P[i - G.C * 3]) / (G.L[(i / 3) | 0] || 1);
    G.sides();
    for (const S of G.sheets) this._net(G, S);
    G.X = X;
    G.U = U;
    bone.m = m;
  }

  /** Where each vertex lies on its sheet's net, how far off it, and its normal there: at rest it is where the build has it.
   *  Vertices in one place (a model's triangles each have their own three) are one place; places at one spot of the net (a
   *  panel's face and its lining) go together: a run of spots a panel, or a model's piece. */
  _bind(b) {
    const { G, S, m, each, geo } = b, { Z } = this, rows = G.N + 1, fc = S.fc, M = new THREE.Matrix3(), p = new THREE.Vector3(), at = new Map(), one = !!(geo || b.list);
    const pl = new Uint32Array(m), own = new Uint32Array(m), nl = new Float32Array(m * 3);
    let R = one ? null : S.run;
    if (!R) {
      this.runs.push((R = { G, S, one: one ? b : null, spots: [], cells: new Map(), P: null }));
      if (!one) S.run = R;
    }
    each((q, x, y, z, nx, ny, nz, s, r) => {
      const fr = r * (rows - 1), fu = s * (fc - 1), k = clamp(Math.floor(fr), 0, rows - 2), u = clamp(Math.floor(fu), 0, fc - 2);
      const e = clamp(fu - u, -0.6, 1.6), f = clamp(fr - k, -0.6, 1.6), i = (S.f0 + k * fc + u) * CELL;
      if (!R.cells.has(i)) R.cells.set(i, []);
      let t = R.cells.get(i).find((o) => Math.abs(o.e - e) < SPOT && Math.abs(o.f - f) < SPOT);
      if (!t) {
        const w = [(1 - e) * (1 - f), e * (1 - f), (1 - e) * f, e * f], C = [i, i + CELL, i + fc * CELL, i + fc * CELL + CELL];
        const c = S.c0 + (S.cords ? u >> 1 : u + (e > 0.5 ? 1 : 0));
        t = { i, e, f, w, B: [0, 1, 2, 3, 4, 5].map((o) => w.reduce((v, g, n) => v + g * Z[C[n] + o], 0)), c, n: (k + (f > 0.5 ? 1 : 0)) * G.C + c, of: [] };
        R.cells.get(i).push(t);
        R.spots.push(t);
      }
      const B = t.B, key = one ? spot(x, y, z, 5000) : q;
      M.set(Z[i + 6], Z[i + 9], B[3], Z[i + 7], Z[i + 10], B[4], Z[i + 8], Z[i + 11], B[5]).invert();
      p.set(nx, ny, nz).normalize().applyMatrix3(M).toArray(nl, q * 3);
      if (!at.has(key)) {
        at.set(key, at.size);
        t.of.push({ b, v: one ? at.get(key) : b.v0 + q, off: listOf(p.set(x - B[0], y - B[1], z - B[2]).applyMatrix3(M)), nl: Array.from(nl.subarray(q * 3, q * 3 + 3)) });
      }
      pl[q] = at.get(key);
      own[q] = i;
    });
    if (!one) return;
    Object.assign(b, { pl, own, nl, P: new Float32Array(at.size * 3) });
    R.P = b.P;
  }

  /** A run as it is written: the spots of it that show anything, cell by cell. */
  _pack(R) {
    const L = R.spots.map((t) => ({ t, of: t.of.filter((q) => q.b.on) })).filter((q) => q.of.length).sort((a, b) => a.t.i - b.t.i), all = L.flatMap((q) => q.of), F = (A, f) => Float32Array.from(A.flatMap(f));
    let n = 0;
    R.cell = Uint32Array.from(L, (q) => q.t.i);
    R.w = F(L, (q) => q.t.w);
    R.deep = F(L, (q) => q.of.reduce((x, y) => (y.off[2] < x.off[2] ? y : x)).off); // (the innermost there: what a limb meets)
    R.col = Uint16Array.from(L, (q) => q.t.c);
    R.pt = Uint16Array.from(L, (q) => q.t.n);
    R.end = Uint32Array.from(L, (q) => (n += q.of.length));
    R.who = Uint32Array.from(all, (q) => q.v);
    R.off = F(all, (q) => q.off);
    R.nl = F(all, (q) => q.nl);
  }

  _meshes(blocks) {
    const { items, n } = this, root = this.cloth.rig.root, big = n > 65535, dyn = (a) => new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage);
    const pos = (this.aPos = dyn(this.pos)), nor = (this.aNor = dyn(this.nor));
    this.sent = { start: 0, count: 0 }; // what of them goes to the GPU
    this.due = 0; // how far what has changed reaches that the GPU has not had yet (a step whose frame was not drawn)
    pos.onUpload(() => (this.due = 0));
    // (what else a vertex of the build carries)
    const more = new Map();
    for (const { shape, v0, n: c } of blocks) for (const [name, A] of Object.entries(shape.attributes)) {
      if (name === 'position' || name === 'normal') continue;
      const k = A.itemSize;
      let m = more.get(name);
      if (!m) more.set(name, (m = { k, a: new Float32Array(n * k) }));
      if (m.k !== k) continue;
      for (let i = 0; i < c; i++) for (let q = 0; q < k; q++) m.a[(v0 + i) * k + q] = A.getComponent(i, q);
    }
    for (const m of more.values()) m.attr = new THREE.BufferAttribute(m.a, m.k);
    const groups = new Map();
    for (const it of items) {
      if (it.twin) continue;
      const M = it.mesh, key = M.material.uuid + ':' + M.renderOrder;
      let g = groups.get(key);
      if (!g) groups.set(key, (g = { mat: M.material, order: M.renderOrder, items: [] }));
      g.items.push(it);
    }
    const make = (mat, list, name) => {
      const g = new THREE.BufferGeometry(), count = list.reduce((a, it) => a + (it.b.shape.index?.count ?? it.n), 0);
      g.setAttribute('position', pos);
      g.setAttribute('normal', nor);
      for (const [k, m] of more) if (list.some((it) => it.b.shape.attributes[k])) g.setAttribute(k, m.attr);
      g.setIndex(new THREE.BufferAttribute(big ? new Uint32Array(count) : new Uint16Array(count), 1));
      // (where he is, not measured off the vertices each frame)
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.2);
      g.computeBoundingSphere = () => {};
      const o = new THREE.Mesh(g, mat);
      o.name = name;
      o.frustumCulled = false;
      o.matrixAutoUpdate = false;
      o.userData.noBatch = o.userData.softCloth = true;
      root.add(o);
      return { o, items: list };
    };
    this.meshes = [...groups.values()].map((g) => {
      const m = make(g.mat, g.items, 'cloth');
      m.o.renderOrder = g.order;
      m.o.layers.mask = 1;
      return m;
    });
    this.shade = make(new THREE.MeshBasicMaterial({ name: 'clothShadow' }), items.filter((it) => it.first && !it.twin), 'clothShadow');
    this.shade.o.layers.mask = 1 << LAYER_CASTER;
    this.parts = [...this.meshes, this.shade];
    // which of the build's meshes a look shows (its phases' own, torn or whole)
    this.seen = new Uint8Array(items.length).fill(2);
  }

  /** The meshes his look shows now: the indices made again when one comes or goes. */
  shown() {
    const { items, seen, parts } = this, root = this.cloth.rig.root;
    let ch = false;
    if (!items.length) return;
    for (let i = 0; i < items.length; i++) {
      let v = 1;
      for (let o = items[i].mesh; o && o !== root; o = o.parent) if (o.visible === false) { v = 0; break; }
      if (seen[i] !== v) (seen[i] = v), (items[i].on = v === 1), (ch = true);
    }
    if (!ch) return;
    for (const { b, G } of items) if (((b.on = false), G)) G.seen = false;
    for (const { on, b, G } of items) if (on && ((b.on = true), G)) G.seen = true;
    for (const R of this.runs) if (!R.one?.geo) this._pack(R);
    for (const { o, items: list } of parts) {
      const X = o.geometry.index;
      let n = 0;
      for (const it of list) {
        // (the shadow's: a geometry any of whose meshes shows)
        if (!(o === this.shade.o ? it.b.on : it.on)) continue;
        const I = it.b.shape.index, c = I?.count ?? it.n, gone = it.b.gone;
        for (let k = 0; k + 2 < c; k += 3) {
          const a = I ? I.array[k] : k, b = I ? I.array[k + 1] : k + 1, d = I ? I.array[k + 2] : k + 2;
          if (gone?.[a]) continue;
          X.array[n++] = it.v0 + a;
          X.array[n++] = it.v0 + b;
          X.array[n++] = it.v0 + d;
        }
      }
      o.geometry.setDrawRange(0, n);
      X.needsUpdate = true;
      o.visible = n > 0;
    }
  }

  /** The drawn vertices off the net as it is now. */
  write(floor) {
    for (const G of this.cloth.nets) for (let k = 0; G.seen && k < G.sheets.length; k++) this._net(G, G.sheets[k]);
    for (const R of this.runs) this._places(R, floor + 0.003);
    for (const b of this.blocks) if (b.on && b.at) this._part(b, floor + 0.003);
    let end = this.wides[0]?.v0 ?? this.n;
    for (const b of this.wides) {
      const was = b.low;
      if (b.on) this._wide(b, floor + 0.004);
      if (was || b.low) end = b.v0 + b.n;
    }
    if (!this.items.length) return;
    // (the wide parts are last: sent only while one of them is drawn from here)
    this.sent.count = (this.due = Math.max(this.due, end)) * 3;
    this.aPos.updateRanges[0] = this.aNor.updateRanges[0] = this.sent;
    this.aPos.needsUpdate = this.aNor.needsUpdate = true;
  }

  /** A sheet's net in his root's space, and the way it faces and runs everywhere. */
  _net(G, S) {
    const { Z, near } = this, { C, N, X, bone, flat, side } = G, m = bone.m, ox = m[3], oy = m[7], oz = m[11], { cords, fc } = S, W = fc * CELL, rows = N + 1;
    for (let r = 0, o = S.f0 * CELL; r < rows; r++) for (let c = 0; c < fc; c++, o += CELL) {
      const i = (r * C + S.c0 + (cords ? c >> 1 : c)) * 3;
      let x = X[i] + ox, y = X[i + 1] + oy, z = X[i + 2] + oz;
      if (cords) {
        const w = S.width((r / N) * S.L, c >> 1) * ((c & 1) - 0.5);
        x += side[i] * w;
        y += side[i + 1] * w;
        z += side[i + 2] * w;
      }
      Z[o] = x;
      Z[o + 1] = y;
      Z[o + 2] = z;
    }
    for (let r = 0; r < rows; r++) for (let c = 0; c < fc; c++) {
      const i = (S.f0 + r * fc + c) * CELL, l = cords ? i - (c & 1) * CELL : c > 0 ? i - CELL : i, R = cords ? l + CELL : c < fc - 1 ? i + CELL : i, u = r > 0 ? i - W : i, d = r < N ? i + W : i;
      const ax = Z[R] - Z[l], ay = Z[R + 1] - Z[l + 1], az = Z[R + 2] - Z[l + 2], bx = Z[u] - Z[d], by = Z[u + 1] - Z[d + 1], bz = Z[u + 2] - Z[d + 2];
      let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
      const k = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
      Z[i + 3] = x *= k;
      Z[i + 4] = y *= k;
      Z[i + 5] = z *= k;
    }
    // (a cell's own way up, and across, square to it)
    for (let r = 0; r < N; r++) for (let c = 0; c < fc - 1; c += cords ? 2 : 1) {
      const i = (S.f0 + r * fc + c) * CELL, j = i + CELL, d = i + W, e = d + CELL;
      let x = Z[i] + Z[j] - Z[d] - Z[e], y = Z[i + 1] + Z[j + 1] - Z[d + 1] - Z[e + 1], z = Z[i + 2] + Z[j + 2] - Z[d + 2] - Z[e + 2], k = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
      Z[i + 9] = x *= k;
      Z[i + 10] = y *= k;
      Z[i + 11] = z *= k;
      const p = Z[i + 3] + Z[j + 3] + Z[d + 3] + Z[e + 3], q = Z[i + 4] + Z[j + 4] + Z[d + 4] + Z[e + 4], s = Z[i + 5] + Z[j + 5] + Z[d + 5] + Z[e + 5];
      const u = y * s - z * q, v = z * p - x * s, w = x * q - y * p;
      k = 1 / (Math.sqrt(u * u + v * v + w * w) || 1);
      Z[i + 6] = u * k;
      Z[i + 7] = v * k;
      Z[i + 8] = w * k;
      const n = r * C + S.c0 + (cords ? c >> 1 : c), t = cords ? 0 : 1;
      near[i] = flat[n] | flat[n + t] | flat[n + C] | flat[n + C + t];
    }
  }

  /** The places of a run (and of a panel's, whose every vertex is one, which way they face), none under `lim`. What lies over a
   *  limb is brought out of it: that is round between the net's points, and presses the cloth's folds flat. */
  _places({ G, S, P, cell, w, deep, col, pt, end, who, off, nl }, lim) {
    const { Z, near } = this, W = S.fc * CELL, { limbs, face, let: give } = G, B = limbs.length, pad = (G.K.pad ?? PAD) * 0.7, to = P ?? this.pos, nor = P ? null : this.nor;
    Q[AT] = Q[AT + 1] = Q[AT + 2] = 0;
    Q[PAD_OFF] = pad;
    Q[MOST] = 0.06;
    for (let t = 0, p = 0; t < cell.length; t++) {
      const a = cell[t], b1 = a + CELL, c = a + W, d = c + CELL, t3 = t * 3, t4 = t * 4, w0 = w[t4], w1 = w[t4 + 1], w2 = w[t4 + 2], w3 = w[t4 + 3];
      let x = Z[a] * w0 + Z[b1] * w1 + Z[c] * w2 + Z[d] * w3, y = Z[a + 1] * w0 + Z[b1 + 1] * w1 + Z[c + 1] * w2 + Z[d + 1] * w3, z = Z[a + 2] * w0 + Z[b1 + 2] * w1 + Z[c + 2] * w2 + Z[d + 2] * w3;
      const nx = Z[a + 3] * w0 + Z[b1 + 3] * w1 + Z[c + 3] * w2 + Z[d + 3] * w3, ny = Z[a + 4] * w0 + Z[b1 + 4] * w1 + Z[c + 4] * w2 + Z[d + 4] * w3, nz = Z[a + 5] * w0 + Z[b1 + 5] * w1 + Z[c + 5] * w2 + Z[d + 5] * w3;
      const sx = Z[a + 6], sy = Z[a + 7], sz = Z[a + 8], ux = Z[a + 9], uy = Z[a + 10], uz = Z[a + 11];
      let on = near[a];
      if (on) {
        const e = deep[t3], f = deep[t3 + 1], g = deep[t3 + 2], qx = (Q[0] = x + sx * e + ux * f + nx * g), qy = (Q[1] = y + sy * e + uy * f + ny * g), qz = (Q[2] = z + sz * e + uz * f + nz * g);
        for (let q = 0, fc = col[t] * B, gv = pt[t] * B; on; q++, on >>= 1) if (on & 1) clear(limbs[q], face[fc + q], give, gv + q);
        x += Q[0] - qx;
        y += Q[1] - qy;
        z += Q[2] - qz;
      }
      for (const n = end[t]; p < n; p++) {
        const v = who[p] * 3, p3 = p * 3;
        let e = off[p3], f = off[p3 + 1], g = off[p3 + 2];
        const h = y + sy * e + uy * f + ny * g;
        to[v] = x + sx * e + ux * f + nx * g;
        to[v + 1] = h < lim ? lim : h;
        to[v + 2] = z + sz * e + uz * f + nz * g;
        if (!nor) continue;
        e = nl[p3];
        f = nl[p3 + 1];
        g = nl[p3 + 2];
        nor[v] = sx * e + ux * f + nx * g;
        nor[v + 1] = sy * e + uy * f + ny * g;
        nor[v + 2] = sz * e + uz * f + nz * g;
      }
    }
  }

  /** A rigid part of a model: its cloth where it hangs; what is none, or only partly (where it is sewn on), goes with its joint,
   *  a patch of his trousers with his leg (and none of it under `lim`). */
  _part(b, lim) {
    const { Z, pos, nor } = this, { v0, m, list, pl, own, nl, P: at, stiff } = b, P = b.mesh.geometry.attributes.position.array, N = b.mesh.geometry.attributes.normal.array;
    for (let q = 0; q < m; q++) this._lay(q, (v0 + list[q]) * 3, pos, nor, Z, pl, own, nl, at);
    for (let s = 0; s < stiff.length; s++) {
      const { idx, share, to, M, bone } = stiff[s], j = bone.m;
      for (let r = 0; r < 12; r += 4) for (let c = 0; c < 4; c++) M[r + c] = j[r] * to[c * 4] + j[r + 1] * to[c * 4 + 1] + j[r + 2] * to[c * 4 + 2] + (c === 3 ? j[r + 3] : 0);
      for (let q = 0; q < idx.length; q++) {
        const i = idx[q] * 3, v = v0 * 3 + i, k = share[q], x = P[i], y = P[i + 1], z = P[i + 2], a = N[i], c = N[i + 1], d = N[i + 2];
        for (let r = 0; r < 3; r++) {
          const o = r * 4, t = M[o] * x + M[o + 1] * y + M[o + 2] * z + M[o + 3], u = M[o] * a + M[o + 1] * c + M[o + 2] * d;
          pos[v + r] = k > 0 ? t + (pos[v + r] - t) * k : t;
          nor[v + r] = k > 0 ? u + (nor[v + r] - u) * k : u;
        }
        if (pos[v + 1] < lim) pos[v + 1] = lim;
      }
    }
  }

  /** His trousers' wide part, stiff on his leg: what of it would be under the floor lies out on it instead, round the leg. */
  _wide(b, lim) {
    const { pos, nor } = this, { p, q, n, v0, far, mesh } = b, m = b.bone.m;
    let low = 9;
    for (let k = 0; k < far.length; k++) {
      const i = far[k] * 3, y = m[4] * p[i] + m[5] * p[i + 1] + m[6] * p[i + 2] + m[7];
      if (y < low) low = y;
    }
    const on = low < lim;
    if (on !== b.low) {
      b.low = mesh.userData.soft = on;
      if (!on) for (let i = v0 * 3; i < (v0 + n) * 3; i += 3) (pos[i] = pos[i + 2] = 0), (pos[i + 1] = 1);
    }
    if (!on) return;
    for (let i = 0, o = v0 * 3; i < n * 3; i += 3, o += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2], a = q[i], c = q[i + 1], e = q[i + 2], h = m[4] * x + m[5] * y + m[6] * z + m[7], deep = lim - h;
      let X = m[0] * x + m[1] * y + m[2] * z + m[3], Z = m[8] * x + m[9] * y + m[10] * z + m[11], ny = m[4] * a + m[5] * c + m[6] * e, k = 1;
      if (deep > 0) {
        const u = m[0] * x + m[2] * z, v = m[8] * x + m[10] * z, l = (0.9 * deep) / Math.max(0.03, Math.sqrt(u * u + v * v));
        X += u * l;
        Z += v * l;
        k = Math.max(0, 1 - deep * 25);
        ny = ny * k + 1 - k;
      }
      pos[o] = X;
      pos[o + 1] = deep > 0 ? lim + Math.min(0.012, deep * 0.1) : h;
      pos[o + 2] = Z;
      nor[o] = (m[0] * a + m[1] * c + m[2] * e) * k;
      nor[o + 1] = ny;
      nor[o + 2] = (m[8] * a + m[9] * c + m[10] * e) * k;
    }
  }

  /** A model's vertex `q` into (P, N) at `i`: its place's, and its normal in its own cell (its triangles are flat). */
  _lay(q, i, P, N, Z, pl, own, nl, at) {
    const p = pl[q] * 3, a = own[q], o = q * 3, e = nl[o], f = nl[o + 1], g = nl[o + 2];
    P[i] = at[p];
    P[i + 1] = at[p + 1];
    P[i + 2] = at[p + 2];
    N[i] = Z[a + 6] * e + Z[a + 9] * f + Z[a + 3] * g;
    N[i + 1] = Z[a + 7] * e + Z[a + 10] * f + Z[a + 4] * g;
    N[i + 2] = Z[a + 8] * e + Z[a + 11] * f + Z[a + 5] * g;
  }

  /** A skinned body has written its vertices: the cloth over them. */
  lay() {
    const Z = this.Z;
    for (const { geo, list, c, pl, own, nl, P: at } of this.over) {
      const P = geo.attributes.position.array, N = geo.attributes.normal.array;
      for (let q = 0; q < list.length; q++) {
        const i = list[q] * 3, k = c[q];
        if (k > 0.995) {
          this._lay(q, i, P, N, Z, pl, own, nl, at);
          continue;
        }
        const x = P[i], y = P[i + 1], z = P[i + 2], u = N[i], v = N[i + 1], w = N[i + 2];
        this._lay(q, i, P, N, Z, pl, own, nl, at);
        P[i] = x + (P[i] - x) * k;
        P[i + 1] = y + (P[i + 1] - y) * k;
        P[i + 2] = z + (P[i + 2] - z) * k;
        N[i] = u + (N[i] - u) * k;
        N[i + 1] = v + (N[i + 1] - v) * k;
        N[i + 2] = w + (N[i + 2] - w) * k;
      }
    }
    // (as he kneels: the trousers' knee lies on the floor, not under it)
    const lim = this.cloth.S.floor + 0.004;
    if (Math.min(this.knees[0].m[7], this.knees[1].m[7]) - lim > 0.2) return;
    for (const { attributes: { position, normal } } of this.loose) {
      const P = position.array, N = normal.array;
      for (let i = 1; i < P.length; i += 3) if (P[i] < lim) (P[i] = lim + Math.min(0.012, (lim - P[i]) * 0.1)), (N[i - 1] *= 0.3), (N[i] = 0.9), (N[i + 1] *= 0.3);
    }
  }

  dispose() {
    for (const { o } of this.parts ?? []) {
      o.removeFromParent();
      o.geometry.dispose();
    }
    this.shade?.o.material.dispose();
  }
}

// ---------------------------------------------------------------- his cloth
export class DrawnCloth {
  constructor(anim) {
    this.anim = anim;
    this.rig = anim.rig;
    this.on = false; // it is what is drawn
    this.nets = null;
    this.owed = 0;
    this.cut = false;
    this.time = 0;
    this.still = 1;
    this.S = { yaw: 0, was: 0, size: 1, x: 0, y: 0, z: 0, floor: 0, cut: false, still: 1, time: 0, windX: 0, windZ: 0, free: false, ease: 1 };
  }

  /** After the pose is whole (drawnBody.js): `dt` s of it. `live`: this frame is drawn. */
  step(dt, live = true) {
    if (!this.anim.pieces?.cloth) return this.show(false);
    if (!this.nets) this._build();
    if (!this.nets.length) return;
    this.owed += dt;
    if (!live) return;
    this.show(true);
    // (a paper self's body has no actor behind it, only who poses it)
    const h = this.anim.host, own = this.anim.player, S = this.S, t = Math.min(0.06, this.owed), yaw = h?.object3d ? h.object3d.rotation.y : own.yaw, p = h?.position ?? own.position;
    this.owed = 0;
    this.time += t;
    this.bones.pose();
    S.was = this.fresh ? yaw : S.yaw;
    S.yaw = yaw;
    S.size = (h?.position ? h : own).drawScale || 1;
    const go = t > 1e-4 && !this.cut && !this.fresh ? Math.min(12, Math.hypot(p.x - S.x, p.z - S.z) / t) : 0;
    this.still += (clamp(1 - go / 2.5, 0, 1) - this.still) * (1 - Math.exp(-8 * t));
    S.x = p.x;
    S.y = p.y;
    S.z = p.z;
    S.floor = -p.y / S.size;
    S.cut = this.cut;
    S.still = this.still;
    S.time = this.time;
    S.free = p.y > 0.06;
    S.ease = 1 - Math.exp(-12 * t);
    this._wind(S, h?.game, p);
    this.skin.shown();
    for (let i = 0; i < this.nets.length; i++) {
      const G = this.nets[i];
      // (what his look does not show now hangs still until it does)
      if (!G.seen) {
        G.fresh = true;
        continue;
      }
      const fresh = this.fresh || G.fresh;
      G.fresh = fresh;
      G.step(t, S);
      if (fresh) for (let k = 0; k < 12; k++) G.step(1 / 60, S);
      G.sides();
      this._joints(G);
    }
    this.cut = this.fresh = false;
    this.skin.write(S.floor);
  }

  _wind(S, game, p) {
    const life = game?.world?.life;
    S.windX = S.windZ = 0;
    if (!life?.on?.('wind') || !life.wind?.at) return;
    const w = life.wind.at(p.x, p.z, (this.air ??= { x: 0, z: 0, k: 0, alarm: 0 }));
    if (Number.isFinite(w.x + w.z)) (S.windX = clamp(w.x, -9, 9)), (S.windZ = clamp(w.z, -9, 9));
  }

  /** The old two joints of each sheet, along its middle: the letters' box and the looks read them, and the old solver takes
   *  over from there when the switch goes off. */
  _joints(G) {
    const { C, N, X, bone } = G, m = bone.m, a = this.anim;
    for (const S of G.sheets) {
      if (!S.segs) continue;
      const c = S.c0 + (S.cols >> 1), k = clamp(Math.round((S.L0 / S.deep(0.5)) * N), 1, N - 1), p0 = c * 3, p1 = (k * C + c) * 3, p2 = (N * C + c) * 3;
      const st = S.def ? a.coatState?.[S.i] : a.streamState?.[S.i]?.segs, q = S.base.quaternion;
      // into the frame it hangs in
      const yx = 2 * (q.w * q.y + q.x * q.z), yz = 1 - 2 * (q.y * q.y + q.x * q.x), l = 1 / (Math.hypot(yx, yz) || 1), sn = yx * l, cs = yz * l;
      let rx = 0, rz = 0;
      for (let s = 0; s < 2; s++) {
        const from = s ? p1 : p0, to = s ? p2 : p1, x = X[to] - X[from], y = X[to + 1] - X[from + 1], z = X[to + 2] - X[from + 2];
        const u = m[0] * x + m[4] * y + m[8] * z, v = m[1] * x + m[5] * y + m[9] * z, w = m[2] * x + m[6] * y + m[10] * z;
        let e = u * cs - w * sn, f = v, g = u * sn + w * cs;
        if (s) {
          // (on the upper one: its turn off)
          const cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz), f1 = f * cx + g * sx;
          g = g * cx - f * sx;
          f = -e * sz + f1 * cz;
          e = e * cz + f1 * sz;
        }
        const r = Math.hypot(e, f, g) || 1, tz = Math.asin(clamp(e / r, -1, 1)), tx = Math.atan2(-g, -f);
        S.segs[s].rotation.set(tx, 0, tz);
        const T = st?.[s];
        if (T) (T.x = tx), (T.z = tz), (T.vx = T.vz = 0);
        rx = tx;
        rz = tz;
      }
    }
  }

  // ---------------------------------------------------------------- the build
  _build() {
    // (its objects draw their ids from Math.random: the fight's own must not move)
    const own = Math.random;
    let s = 90210;
    Math.random = () => (s = (s * 48271) % 2147483647) / 2147483647;
    try {
      const rig = this.rig, kit = this.anim.kitId;
      this.bones = new Bones(rig.root);
      rig.root.userData.halSkin?.mend?.(true); // (his boots' loose pieces hung on his cape's hem)
      const groups = new Map();
      for (const S of sheetsOf(rig, kit)) {
        const k = S.joint.id + S.kind;
        if (!groups.has(k)) groups.set(k, { joint: S.joint, kind: S.kind, sheets: [] });
        groups.get(k).sheets.push(S);
      }
      this.nets = [...groups.values()].map((g) => new Net(this, g.joint, g.kind, g.sheets, { ...CLOTH[g.kind], ...KITS[kit]?.[g.kind] }));
      if (this.nets.length) {
        this.body = ownSkin(rig);
        this.body?.(true);
        const limbs = limbsOf(rig, this.bones, this.nets.flatMap((G) => G.sheets));
        this.body?.(false);
        for (const G of this.nets) {
          const who = G.kind === 'coat' ? /thigh|shin|foot|pelvis|spine|seat/ : /./;
          G.meet(limbs.filter((b) => who.test(b.name)));
          if (G.sheets.some((q) => q.cols === 1 || q.lanes)) G.side = new Float64Array(G.X.length);
        }
        this.skin = new Skin(this);
      }
      this.fresh = true;
    } finally {
      Math.random = own;
    }
  }

  /** It is drawn in the build's place, or the build is again. */
  show(on) {
    if (this.on === on || !this.nets) return;
    this.on = on;
    if (!this.skin) return;
    for (const b of this.skin.wides) b.low = false;
    for (const { mesh, G } of this.skin.items) {
      mesh.userData.soft = on && !!G; // (rigidBatch.js draws no such source)
      if (!isRigidSource(mesh)) mesh.layers.mask = on ? 0 : 1 | (1 << LAYER_CASTER);
    }
    for (const { o } of this.skin.parts ?? []) o.visible = on;
    this.body?.(on, this.skin);
    if (on) (this.fresh = true), this.skin.seen?.fill(2);
  }

  reset() {
    this.fresh = true;
    this.owed = 0;
  }

  /** He was put somewhere else: nothing blew it about. */
  teleported() {
    this.cut = true;
  }

  dispose() {
    this.show(false);
    this.skin?.dispose();
    this.skin = this.nets = null;
  }

  /** Where a mesh of the build is drawn (the meter): its first vertex in the buffer. */
  rangeOf(mesh) {
    const it = this.skin?.items.find((q) => q.mesh === mesh);
    return it ? { array: this.skin.pos, v0: it.v0 } : null;
  }
}
