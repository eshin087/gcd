// A boss's beam against the blade, drawn (ADR-shot-cut; the rule: duel.js). It is his own beam all the way through: the
// solid white-gold bar his hands pour (a pen stroke: cinematic/arenaInk.js stem04), hard edged, nothing hung round it.
//   bar      a length of it
//   pour     the great one, all of it in one piece, with whatever runs down it: a surge is light that runs along it, hardly thicker than the rest of
//            it, and that is the cue for a cut
//   Streams  parted on the blade: its two halves, one to either side of him, up and on past whoever looks on, each as straight as the beam is. They go the way the
//            steel throws them: as that is turned, all of either turns with it
//   blade    the hero's steel, over all of it
//   bite     the blade in a small one: what is stopped by the edge is thrown back off it, spikes and a spray of letters, as off a grindstone
//   burst    ... all of a surge at once, as it is cut in two there
//   shaft    the great beam, with all he has left in it: on its way, on the steel, and going home
//   pressed  the blade against the light of it
//   comet    the great orb on its way home: what it leaves in the air
//   glint    met to the instant: a gleam up the steel
// `F`: the ShotCutFx they are drawn through. Every one draws this frame only (between the pen's begin and end); (lx, lz)
// is the unit to the side, across the beam.
import { lerp } from '../../core/math.js';
import { CARRY, EDGE, FLAME, IVORY, SHINE } from '../cinematic/strokes.js';
import { OWN } from './black.js';
import { clamp01, hash } from './ink.js';
import { RAMP } from './letters.js';
import { BODY, HEART, INK, own } from './tone.js';

const WHITE_HOT = own([4.6, 4.2, 3.0], HEART), WARM = own([2.6, 1.5, 0.35], BODY), SPLINTER = own([2.5, 2.3, 1.7], HEART), L_GOLD = own([1.0, 0.74, 0.34], BODY);
export const SMALL = 0.14, GREAT = 0.19; // m, half as thick as his smaller ones, his great one and what feeds his orb are drawn
const RUN = 26; // m/s its ripples run down it
/** It pours: how thick it is `s` m along, x its own thickness, now. */
const ripple = (F, s) => 1 + 0.045 * Math.sin((s - F.clock * RUN) * 2) + 0.025 * Math.sin((s - F.clock * RUN) * 3.3 + 1.3);

/** a → b, `r` m thick at a and r x `end` at b; its heat x `k`, and x `cool` more by b. `from`: m along the whole of it that a is. */
export function bar(F, ax, ay, az, bx, by, bz, r, k = 1, end = 0.92, cool = 0.94, from = 0) {
  const P = F.pen, L = Math.hypot(bx - ax, by - ay, bz - az), n = Math.max(1, Math.min(14, Math.round(L / 0.65)));
  let px = ax, py = ay, pz = az, pr = r * ripple(F, from), ph = 1;
  for (let i = 1; i <= n; i++) {
    const u = i / n, x = ax + (bx - ax) * u, y = ay + (by - ay) * u, z = az + (bz - az) * u, q = r * (1 + (end - 1) * u) * ripple(F, from + L * u), h = 1 + (cool - 1) * u;
    P.stroke(px, py, pz, x, y, z, pr, q, 2.3 * k * ph, 2.3 * k * h, INK.body, EDGE + CARRY, 0.3);
    P.stroke(px, py, pz, x, y, z, pr * 0.6, q * 0.6, 2.55 * k * ph, 2.55 * k * h, IVORY, SHINE + CARRY, 0.7);
    px = x;
    py = y;
    pz = z;
    pr = q;
    ph = h;
  }
}

const HILL = { front: 0.8, back: 1.7 }, AFTER = [[0, 1], [-2.7, 0.38], [-4.6, 0.14]]; // m: how long a surge is before its crest and behind it; and the lesser ones that run after it
/** 0..1: how much of a surge whose crest is at `at` there is at `s` (m along): a long low hill of it, no edge to it anywhere, and two lesser ones behind. */
export function crest(s, at) {
  let g = 0;
  for (const [o, k] of AFTER) {
    const d = s - at - o;
    g = Math.max(g, k * Math.exp(-((d / (d > 0 ? HILL.front : HILL.back)) ** 2)));
  }
  return g;
}

const AT = new Float64Array(40), MARKS = [-4.6, -2.7, -1.4, -0.6, 0, 0.5, 1.1];
/** The great beam, `s0` .. `s1` m from (x, y, z) along (ux, uy, uz), all in one piece: `as(s, o)` says what it is like `s` m along: `o.r` m half as thick,
 *  `o.h` x its heat, `o.w` 0..1 how much of it is white. `at`: m along that its surge has its crest (it is drawn closer there; NaN: none). */
export function pour(F, x, y, z, ux, uy, uz, s0, s1, as, at = NaN) {
  const P = F.pen, L = s1 - s0, o = (pour.o ??= { r: 0.1, h: 1, w: 0.5 });
  if (!(L > 0.15)) return;
  let n = 0;
  for (let i = 0, m = Math.max(3, Math.min(17, Math.round(L / 0.95))); i <= m; i++) AT[n++] = s0 + (L * i) / m;
  if (at === at) for (const d of MARKS) if (at + d > s0 + 0.15 && at + d < s1 - 0.15) AT[n++] = at + d;
  for (let i = 1; i < n; i++) {
    const v = AT[i];
    let j = i - 1;
    for (; j >= 0 && AT[j] > v; j--) AT[j + 1] = AT[j];
    AT[j + 1] = v;
  }
  let ps = s0, pr = 0, ph = 0, pw = 0;
  for (let i = 0; i < n; i++) {
    const s = AT[i];
    if (i && s - ps < 0.12) continue;
    as(s, o);
    const { r, h, w } = o;
    if (i) {
      const ax = x + ux * ps, ay = y + uy * ps, az = z + uz * ps, bx = x + ux * s, by = y + uy * s, bz = z + uz * s;
      P.stroke(ax, ay, az, bx, by, bz, pr, r, 2.3 * ph, 2.3 * h, INK.body, EDGE + CARRY, 0.3);
      P.stroke(ax, ay, az, bx, by, bz, pr * pw, r * w, 2.55 * ph, 2.55 * h, IVORY, SHINE + CARRY, 0.7);
    }
    ps = s;
    pr = r;
    ph = h;
    pw = w;
  }
}
/** How it pours, x its thickness, `s` m along: hardly at all. */
export const pours = (F, s) => 1 + 0.035 * Math.sin((s - F.clock * RUN) * 1.7) + 0.02 * Math.sin((s - F.clock * RUN) * 2.9 + 1.3);
/** The floor under a surge at (x, z) lit as it goes over: `k` 0..1. */
export const under = (F, x, z, k) => k > 0.05 && F.pen.light(x, 0.9, z, L_GOLD, 5 * k, 5, 0.05, 0.04);

const SPLIT = 50, FAR = 34, HALF = 0.55; // m/s that its halves go; m that they are followed; m from the steel that half a surge starts
const TURNS = 32; // 1/s: they are where the steel throws them now
const PITCH = 0.9, TORN = 5, BOW = 0.26; // (a small one) m between one tongue of it and the next; m from the steel that it is all torn up by; m it bellies out to the side as it leaves the steel
const SHREDS = 6; // of them flying off either half, at a time
/** What the blade parts it into: torn off the steel to either side of him, and on past him until it is out of the picture. A great one: two straight beams.
 *  A small one is in one piece only as it leaves the edge: from there on it frays into tongues, drawn out along the way they fly, no two alike and each
 *  going its own way a little, with shreds flying off it.
 *  `cur`: the pair that is still fed; the rest are on their way. `halves`: the surges he has cut, a half down either side of him. */
export class Streams {
  constructor() {
    this.halves = Array.from({ length: 3 }, () => ({ of: null, at: 0, m: 1 }));
    this.all = Array.from({ length: 4 }, () => ({ on: false, eye: false, from: 0, to: 0, v: SPLIT, run: 0, k: 1, s: [0, 1].map(() => ({ x: 0, y: 0, z: 0, ux: 0, uy: 0, uz: 1, nx: 1, nz: 0, r: 0.1 })) }));
    this.cur = null;
    [this._v, this._a, this._b, this._c] = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, z: 0 }));
    this._j = new Float64Array(30);
  }

  clear() {
    for (const o of this.all) o.on = false;
    for (const h of this.halves) h.of = null;
    this.cur = null;
  }

  /** Is any of it still to be seen? */
  get any() {
    return this.all.some((o) => o.on);
  }

  /** Off the blade at (x, y, z) along `w` { x, y, z }, `r` m thick, on side `sd` (-1 | 1), this frame; (nx, nz): out to that side; `k`: x
   *  its heat; `v` m/s it goes; `eye`: by the eye's clock (off a cut that the world stands still for). */
  feed(sd, x, y, z, w, nx, nz, r, dt, k0 = 1, v = SPLIT, eye = false) {
    let o = this.cur;
    const fresh = !o || (o.to === 0 && dt >= 0);
    if (!o) {
      o = this.cur = this.all.find((c) => !c.on) ?? this.all.reduce((a, b) => (b.from > a.from ? b : a));
      o.on = true;
      o.from = o.to = o.run = 0;
      o.v = v;
      o.eye = eye;
    }
    const e = o.s[sd > 0 ? 1 : 0], k = fresh ? 1 : 1 - Math.exp(-dt * TURNS);
    o.k = k0;
    e.x = x;
    e.y = y;
    e.z = z;
    e.nx = nx;
    e.nz = nz;
    e.ux += (w.x - e.ux) * k;
    e.uy += (w.y - e.uy) * k;
    e.uz += (w.z - e.uz) * k;
    e.r += (r - e.r) * k;
  }

  /** The surge that has just been cut in two: a half of it down either of them, `m` x as bright. */
  halve(m = 1) {
    if (!this.cur) return;
    const h = this.halves.find((c) => !c.of) ?? this.halves[0];
    h.of = this.cur;
    h.at = HALF;
    h.m = m;
  }

  /** Nothing feeds them any more: off they go. */
  cut() {
    this.cur = null;
  }

  /** `dt` s on; and `rt` s, by the eye's clock, for what nothing feeds any more: it is out of the picture, however slowly the world goes. */
  tick(dt, rt = dt) {
    for (const h of this.halves) if (h.of && ((h.at += dt * h.of.v) > FAR || !h.of.on)) h.of = null;
    for (const o of this.all) {
      if (!o.on) continue;
      const loose = o !== this.cur, m = (loose || o.eye ? rt : dt) * o.v;
      o.run += m;
      o.to = Math.min(FAR, o.to + m);
      if (loose && (o.from += m) > FAR - 1) o.on = false;
    }
  }

  /** `s` m down one of them, `w` 0..1 which way it is thrown there, into `v`. */
  _at(e, s, w, v = this._v) {
    const b = BOW * (1 - Math.exp(-s / 0.4)), o = (w - 0.5) * Math.min(1.1, 0.03 + 0.11 * s);
    v.x = e.x + e.ux * s + e.nx * (b + o);
    v.y = e.y + e.uy * s + 0.8 * o;
    v.z = e.z + e.uz * s + e.nz * (b + o);
    return v;
  }

  /** 0..1 how much there is `s` m down the pair `o` of a surge that was cut in two, on its way down it. */
  _thick(o, s) {
    let h = 0;
    for (const c of this.halves) if (c.of === o) h = Math.max(h, c.m * Math.exp(-(((s - c.at) / (s < c.at ? 2.6 : 1.1)) ** 2)));
    return h;
  }

  draw(F, dt) {
    const P = F.pen;
    for (const o of this.all) {
      if (!o.on || o.to - o.from < 0.3) continue;
      const loose = o !== this.cur, k = o.k;
      for (let i = 0; i < 2; i++) {
        const e = o.s[i];
        if (!(e.r > 0)) continue;
        if (o.eye) this._splinters(F, o, e, 31 + 57 * i, k, loose);
        else this._flows(F, o, e, 31 + 57 * i, k, loose);
        if (!loose) P.light(e.x + e.ux * 2.4, 0.9, e.z + e.uz * 2.4, L_GOLD, 1.5 * (0.8 + 0.4 * hash(Math.floor(o.run / PITCH) * 0.7 + i)), 4.4, 0.05, 0.04); // (the floor to either side of him)
        if (!(dt > 0)) continue;
        // letters shaken off it, on with it
        for (let c = Math.floor(dt * (o.eye ? 60 : 34) + P.r()); c > 0; c--) {
          const s = o.from + Math.min(o.eye ? 8 : 13, o.to - o.from) * P.r(), v = P.rand(6, 22), w = o.eye ? this._at(e, s, P.r()) : this._bed(e, s, this._v), b = P.rand(-2, 6);
          F.bit(w.x, w.y, w.z, e.ux * v + e.nx * b, e.uy * v + P.rand(-2, 3), e.uz * v + e.nz * b, P.rand(0.22, 0.5), c % 3 ? RAMP.gold : RAMP.white, 1.6, -12, 1, 1);
        }
      }
    }
  }

  /** Where `s` m down one of them is: dead straight, off the steel. */
  _bed(e, s, v) {
    v.x = e.x + e.ux * s;
    v.y = e.y + e.uy * s;
    v.z = e.z + e.uz * s;
    return v;
  }

  /** Half of a beam: all of one piece from the steel until it is out of the picture, past whoever looks on; let go of, it is drawn out to a
   *  point behind, and all of it flies off. It pours as the beam does that it is cut from: gold, a white heart, straight, as thick at one end as at the other. */
  _flows(F, o, e, seed, k, loose) {
    const P = F.pen, J = this._j, from = o.from, to = o.to, L = to - from;
    // (close set at the steel, and at a surge; far apart where it is out over him already)
    let n = 0;
    for (let s = 0, step = 0.5; s < L - 0.25 && n < 21; s += step, step = Math.min(from + s < 13 ? 1.4 : 3.2, step * 1.3)) J[n++] = from + s;
    for (const c of this.halves) if (c.of === o) for (const d of [-1.6, 0, 0.9]) if (c.at + d > from + 0.1 && c.at + d < to - 0.1 && n < 28) J[n++] = c.at + d;
    J[n++] = to;
    for (let i = 1; i < n; i++) {
      const v = J[i];
      let j = i - 1;
      for (; j >= 0 && J[j] > v; j--) J[j + 1] = J[j];
      J[j + 1] = v;
    }
    const A = this._a, B = this._b, tail = Math.min(4, 0.4 * L), nose = to < FAR ? Math.min(1.6, 0.4 * L) : 0;
    let pr = 0, ph = 0, pc = 0, ps = -1;
    for (let i = 0; i < n; i++) {
      const s = J[i], q = s - o.run, h = this._thick(o, s), end = Math.min(loose ? Math.max(0.12, clamp01((s - from) / tail) ** 0.7) : 1, nose ? Math.max(0.3, clamp01((to - s) / nose) ** 0.5) : 1);
      const p = 0.5 + 0.5 * Math.sin(q * 1.15 + seed), r = e.r * (1 + 0.12 * h) * end * (1 + 0.03 * p), heat = k * (1 + 0.6 * h) * (0.92 + 0.14 * p) * (0.4 + 0.6 * end), core = 0.4 + 0.35 * h;
      this._bed(e, s, B);
      if (i && s - ps > 0.05) {
        P.stroke(A.x, A.y, A.z, B.x, B.y, B.z, pr, r, 2.3 * ph, 2.3 * heat, INK.body, EDGE + CARRY, 0.3);
        if (core * r > 0.03) P.stroke(A.x, A.y, A.z, B.x, B.y, B.z, pc * pr, core * r, 2.5 * ph, 2.5 * heat, IVORY, SHINE + CARRY, 0.7); // (none in a tail that is as thin as that: a string of grey digits)
      } else if (i) continue;
      A.x = B.x;
      A.y = B.y;
      A.z = B.z;
      pr = r;
      ph = heat;
      pc = core;
      ps = s;
    }
    // (threads of light along it, that run with it: it is made of what pours, not cast in one)
    for (let i = 0; i < 4; i++) {
      const c = 3.1 + 1.7 * hash(i * 3.7 + seed), at = from + ((((o.run * 0.9 - from + i * 3.3) % 13) + 13) % 13), l = c * Math.min(1, at / 3), t0 = Math.max(from + 0.3, at - l), t1 = Math.min(to - 0.2, at);
      if (t1 - t0 < 0.5) continue;
      const w = (hash(i * 5.9 + seed) - 0.5) * 1.7 * e.r;
      this._bed(e, t0, A);
      this._bed(e, t1, B);
      P.line(B.x + e.nx * w, B.y + 0.6 * w, B.z + e.nz * w, A.x + e.nx * w, A.y + 0.6 * w, A.z + e.nz * w, 0.03, 0.8 * k, 0, 0, SPLINTER);
    }
  }

  /** One of his smaller ones, cut off: what is left of it to either side is torn into splinters of light. */
  _splinters(F, o, e, seed, k, loose) {
    const P = F.pen, near = Math.min(o.to, o.from + (loose ? 7 : 11)), A = this._a, B = this._b, C = this._c, run = o.run / PITCH, base = Math.floor(run), off = run - base, long = Math.sqrt(o.v / SPLIT), s0 = o.from;
    for (let j = Math.floor(s0 / PITCH - off); ; j++) {
      const c = (j + off) * PITCH, id = j - base, a = hash(id * 1.37 + seed), q = hash(id * 2.11 + seed), g = hash(id * 0.77 + seed), torn = clamp01((c - 0.5) / (TORN - 0.5)), l = lerp(0.6, 0.75 + 0.95 * g, torn) * long;
      if (c - l > near) break;
      const t0 = Math.max(s0, 0.5, c - 1.2 * l), t1 = Math.min(near, c + 0.8 * l), m = Math.min(t1 - 0.1, Math.max(t0 + 0.1, c + 0.15 * l));
      if (t1 - t0 < 0.4) continue;
      const h = this._thick(o, m), r = e.r * lerp(0.85, 0.35 + 0.95 * a, torn) * (1 + 0.2 * h), heat = k * Math.min(1.35, lerp(1, 0.5 + 0.75 * a, torn) * (1 + 0.25 * h));
      this._at(e, t0, q, A);
      this._at(e, m, q, B);
      this._at(e, t1, q, C);
      // (no more than two of them side by side, with a breath of gold on some)
      if (id & 1) P.line(C.x, C.y, C.z, A.x, A.y, A.z, 0.035 + 0.045 * a, 1, 0, 0, SPLINTER);
      else if (id & 2) P.stroke(A.x, A.y, A.z, C.x, C.y, C.z, 0.7 * r, r, 1.1 * heat, 2.7 * heat, IVORY, FLAME + CARRY, 0.4);
      else P.stroke(A.x, A.y, A.z, C.x, C.y, C.z, r, 0.7 * r, 2.25 * 0.3 * heat, 2.25 * 0.7 * heat, INK.body, FLAME + CARRY, 0.4);
    }
    this._shreds(F, o, e, seed > 31 ? 1 : 0, k, loose);
  }

  /** Thin ones torn off the side of it, drawn out along the way they fly: another every few hundredths of a second. */
  _shreds(F, o, e, i, k, loose) {
    const P = F.pen;
    for (let n = 0; n < SHREDS; n++) {
      const beat = F.clock * 15 + n / SHREDS + i * 0.37, id = Math.floor(beat), u = beat - id, a = hash(id * 1.9 + n * 7.7 + i * 31), b = hash(id * 0.83 + n * 3.1 + i * 13), c = hash(id * 1.27 + n * 5.9 + i * 71);
      const s = 0.25 + 3.4 * a + 2.6 * u, l = 0.7 + 1.9 * b;
      if (s + l < o.from + 0.4 || s > o.to) continue;
      // (most of them out and away from him, a few across the top)
      const g = -0.1 + 0.62 * c, v = this._at(e, s, 0.5), x = v.x, y = v.y, z = v.z, ex = e.ux + e.nx * g, ey = e.uy + (b - 0.55) * 0.7, ez = e.uz + e.nz * g, m = Math.hypot(ex, ey, ez) || 1, w = Math.sin(Math.PI * Math.min(1, u + 0.12));
      if (loose && s < o.from) continue;
      P.line(x + (ex / m) * l, y + (ey / m) * l, z + (ez / m) * l, x, y, z, 0.04 + 0.035 * b, k * w, 0, 0.55, WHITE_HOT, WARM);
    }
  }
}

/** The steel, hilt `a` → point `b` as it is drawn on him (fx.js `ShotCutFx.bare`), over all that he holds off with it: the sword just as the game prints it anywhere
 *  else, its own outline and its own blue (black.js OWN), with a thread of black round it. Hidden by nothing but himself. `k` 0..1: how plain. */
export function blade(F, a, b, k = 1) {
  const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = Math.hypot(x, y, z);
  if (!(l > 0.05) || !(k > 0.02)) return;
  const u = 0.35 / l, v = 0.15 / l;
  F.pen.black(a.x - x * u, a.y - y * u, a.z - z * u, b.x + x * v, b.y + y * v, b.z + z * v, 0.7, k, OWN);
}

const FLOWS = [0.12, 1.15, 0.34], HEAD = [0.9, 1.5, 1.1];
/** The green in the steel a → b, from `s0` (0 the hilt, 1 the point) of the way on, `k` 0..1: it fills the blade and never reaches past it; white-green where
 *  the end of it runs down to the point, and thin bands of the same go down it, faster than it does. */
export function drains(F, a, b, s0, k, clock) {
  if (s0 >= 0.98) return;
  const P = F.pen, A = P.cam(a.x, a.y, a.z, 0.16), x = A.x, y = A.y, z = A.z, B = P.cam(b.x, b.y, b.z, 0.16), X = B.x - x, Y = B.y - y, Z = B.z - z, on = (s, e, w, c, sh) => P.black(x + X * s, y + Y * s, z + Z * s, x + X * e, y + Y * e, z + Z * e, w, k, sh, c);
  on(s0, 1, 0.24, undefined, 2);
  on(s0, 1, 0.15, FLOWS, 2);
  on(s0, 1, 0.05, HEAD, 2);
  if (s0 > 0.01) on(Math.max(0, s0 - 0.1), Math.min(1, s0 + 0.2), 0.15, HEAD, 0);
  for (let i = 0; i < 2; i++) {
    const s = s0 + (1 - s0) * ((clock * 5 + 0.5 * i) % 1);
    on(s, Math.min(1, s + 0.16), 0.12, HEAD, 0);
  }
}

const GLINTS = 0.27, SHINES = [0.04, 1.35, 0.32], GREEN_HEART = [0.75, 1.7, 0.95]; // s; the green that every such hit leaves in the steel
/** Met to the instant: green runs up the steel from the hilt, `t` s ago, and flares off its point as a four-pointed spark. False: over. The one sign for it,
 *  whatever he met and whichever way. */
export function glint(F, a, b, t) {
  if (!(t < GLINTS)) return false;
  const P = F.pen, u = Math.min(1, (t + 1 / 60) / (0.3 * GLINTS)), out = clamp01((t / GLINTS - 0.3) / 0.35), A = P.cam(a.x, a.y, a.z, 0.3), x = A.x, y = A.y, z = A.z, B = P.cam(b.x, b.y, b.z, 0.3), X = B.x - x, Y = B.y - y, Z = B.z - z;
  const run = (s0, s1, w, k, c) => s1 - s0 > 0.03 && P.black(x + X * s0, y + Y * s0, z + Z * s0, x + X * s1, y + Y * s1, z + Z * s1, w, k, 0, c);
  run(out, u, 0.17, 1, SHINES);
  run(Math.max(out, u - 0.4), u, 0.06, 1, GREEN_HEART);
  const v = (t / GLINTS - 0.2) / 0.8;
  if (v <= 0) return true;
  // (its point: one long ray along the steel, and one across; out at once, and in again thinner and thinner)
  const m = Math.hypot(X, Y, Z) || 1, g = Math.min(1, v / 0.12) * (1 - v) ** 0.8, N = P.side(X, Y, Z), nx = N.x, ny = N.y, nz = N.z, l = 0.8 * g, w = 0.5 * g, ex = X / m, ey = Y / m, ez = Z / m;
  const ray = (dx, dy, dz, r, s, c) => {
    P.black(B.x, B.y, B.z, B.x + dx * r, B.y + dy * r, B.z + dz * r, s, 1, 2, c);
    P.black(B.x, B.y, B.z, B.x - dx * r, B.y - dy * r, B.z - dz * r, s, 1, 2, c);
  };
  // (black round it: it stands in the light of what he hit)
  ray(ex, ey, ez, 1.06 * l, 0.17 * g);
  ray(nx, ny, nz, 1.08 * w, 0.16 * g);
  ray(ex, ey, ez, l, 0.09 * (0.4 + 0.6 * g), SHINES);
  ray(nx, ny, nz, w, 0.085 * (0.4 + 0.6 * g), SHINES);
  ray(ex, ey, ez, 0.45 * l, 0.045, GREEN_HEART);
  ray(nx, ny, nz, 0.45 * w, 0.04, GREEN_HEART);
  return true;
}

/** The blade in one of his smaller ones at (x, y, z), the beam running along (dx, dz). `a`, `b`: the steel, hilt and point as drawn (null: not laid
 *  across it). What is stopped by it is thrown back off it, as off a grindstone: thin spikes out to either side and back up the way it comes, no
 *  two alike, others every few pictures; and a spray of letters that arcs down to the floor. `k`: how hard they press; `m`: x a whole beam's
 *  thickness, what is left of this one; `r`: m, half its thickness; `clock`: s, what splinters off it goes by; `V`: the unit the blade goes, on
 *  through it: what flies off goes with that, and there is no star. */
export function bite(F, a, b, x, y, z, dx, dz, lx, lz, k, dt, m = 1, r = 0.12, clock = F.clock, V = null) {
  const P = F.pen;
  if (a) F.bare = 1;
  else {
    const C = P.cam(x, y, z, 0.2), h = (0.14 + 0.05 * k) * m;
    P.stroke(C.x - lx * h, C.y, C.z - lz * h, C.x + lx * h, C.y, C.z + lz * h, h, h, 3.4, 3.4, IVORY, EDGE + CARRY, 0.5);
  }
  const n = V ? 5 : 11, C = P.cam(x, y, z, r + 0.15), cx = C.x, cy = C.y, cz = C.z;
  for (let i = 0; i < n; i++) {
    const beat = clock * 17 + i * 0.618, id = Math.floor(beat), u = beat - id, g = hash(id * 1.7 + i * 5.3), q = hash(id * 0.9 + i * 8.7), e = hash(id * 2.3 + i * 3.1), sd = i & 1 ? 1 : -1;
    // (none of it back over him: it would stand in him like a spear)
    const t = -0.12 + 1.25 * g, c = Math.cos(t) * sd, s = Math.sin(t), up = 0.05 + 0.75 * e * e, l = (0.4 + (i < 3 ? 1.9 : 0.85) * q * q) * (0.6 + 0.55 * k) * m * (0.45 + 0.8 * u), o = 0.08 + 0.5 * l * u * u, w = 1 - 0.6 * u * u;
    const ex = lx * c - dx * s, ez = lz * c - dz * s;
    if (V) {
      const f = 0.1 + 1.1 * u, g2 = f + 0.35 + 0.9 * q, vx = V.x + 0.5 * (g - 0.5) * lx, vy = V.y + 0.7 * (e - 0.4), vz = V.z + 0.5 * (g - 0.5) * lz;
      P.line(cx + vx * g2, cy + vy * g2, cz + vz * g2, cx + vx * f, cy + vy * f, cz + vz * f, 0.04 + 0.03 * q, w, 0, 0.35, WHITE_HOT, WARM);
      continue;
    }
    P.line(cx + ex * l, cy + up * l, cz + ez * l, cx + ex * o, cy + up * o, cz + ez * o, (0.055 + 0.03 * q) * (0.8 + 0.3 * k), w, u > 0.5 ? 0 : 1, 0.8, WHITE_HOT, WARM);
  }
  if (!(dt > 0)) return;
  for (let i = Math.floor(dt * (150 + 130 * k) * m + P.r()); i > 0; i--) {
    const s = P.r() < 0.5 ? -1 : 1, v = P.rand(3, 13) * (0.7 + 0.3 * k), t = P.rand(-0.7, 1.1), on = -Math.sin(t) * v, out = Math.cos(t) * v * s;
    if (V && i % 3) F.bit(x, y, z, V.x * v + 0.3 * lx * out, V.y * v + P.rand(0, 3.5), V.z * v + 0.3 * lz * out, P.rand(0.25, 0.7), i % 2 ? RAMP.gold : RAMP.white, 1.5, -17, 2, 1);
    else F.bit(x, y, z, dx * on + lx * out, P.rand(0, 7.5), dz * on + lz * out, P.rand(0.25, 0.75), i % 3 ? RAMP.gold : RAMP.white, 1.5, -17, 2, 1);
  }
  P.light(x, y + 0.4, z, L_GOLD, (1.8 + 1.2 * k) * (0.45 + 0.55 * m) * (0.75 + 0.5 * hash(Math.floor(clock * 22) * 1.9)), 6.5, 0.05, 0.04);
}

/** Letters thrown off the steel at (x, y, z) all at once, `n` of them, `v` m/s at most: out to either side and up, most of them back up the
 *  way it comes (`on` -1: on past him), and down to the floor in arcs. `V`: the unit the blade goes: every other one that way. */
export function spray(F, x, y, z, dx, dz, n, v, on = 1, V = null) {
  const P = F.pen;
  for (let i = 0; i < n; i++) {
    const s = i & 1 ? 1 : -1, far = V && i % 4 < 2, w = v * P.rand(0.25, 1) * (far ? 0.5 : 1), t = P.rand(-0.5, 1.2), b = -Math.sin(t) * w * on, o = Math.cos(t) * w * s, m = far ? v * P.rand(0.3, 1.7) : 0, a = V ? P.rand(-0.65, 0.65) : 0; // (all along the cut: off one place they are a tuft of grass)
    F.bit(x + (V ? V.x * a : 0), y + (V ? V.y * a : 0), z + (V ? V.z * a : 0), dx * b - dz * o + (V ? V.x * m : 0), P.rand(0.5, 0.8 * v) * (far ? 0.6 : 1) + (V ? V.y * m : 0), dz * b + dx * o + (V ? V.z * m : 0), P.rand(0.3, 0.85), i % 3 ? RAMP.gold : RAMP.white, 1.4, -17, 2, 1);
  }
}

const BURST = 0.24; // s
/** All of a surge, cut in two on the steel at (x, y, z) `t` s ago: razor-thin spikes, out to either side of the edge and back up the way it
 *  came, no two alike, their tips out at once and their feet running out after them; and a spray of its letters. `k`: x its size.
 *  `V`: a blade going through it, the unit that goes: the long ones are a narrow fan about that way. `gap`: m from the middle of it that any
 *  is seen from. False: it is over. */
export function burst(F, x, y, z, dx, dz, lx, lz, t, k, seed, on = 1, V = null, gap = 0.06) {
  const P = F.pen, n = V ? 14 : 22;
  if (!(t > 0)) spray(F, x, y, z, dx, dz, Math.round((V ? 38 : 54) * k), (V ? 14 : 11) * k, on, V);
  if (t >= BURST) return false;
  const C = P.cam(x, y, z, 0.4), cx = C.x, cy = C.y, cz = C.z;
  for (let i = 0; i < n; i++) {
    const g = hash(seed * 1.3 + i * 3.9), q = hash(seed * 0.7 + i * 6.1), e = hash(seed * 2.1 + i * 9.7), sd = i & 1 ? 1 : -1, u = (t + 1 / 120) / (BURST * (0.5 + 0.5 * q));
    if (u >= 1) continue;
    const a = -0.25 + 1.35 * e, c = Math.cos(a) * sd, s = Math.sin(a) * on, fan = V && i < 9;
    let ex = lx * c - dx * s, up = 0.08 + 0.95 * q * g, ez = lz * c - dz * s, l = k * (i < 5 ? 1.8 + 1.7 * g : 0.7 + 1.5 * g * g);
    if (fan) {
      // (a narrow fan of them, about the way it goes)
      ex = V.x + 0.55 * (e - 0.5) * lx - 0.4 * (q - 0.5) * dx;
      up = V.y + 0.6 * (hash(seed + i * 4.3) - 0.45);
      ez = V.z + 0.55 * (e - 0.5) * lz - 0.4 * (q - 0.5) * dz;
      l = k * (0.7 + 1.7 * g * g);
    } else if (V) l *= 0.3;
    // (those of the fan fly: none of them stands on the spot they came off)
    const w = 1 - (1 - u) ** 2, tip = gap + l * (fan ? 0.35 + 1.3 * w : 1 - (1 - Math.min(1, 1.7 * u)) ** 3), foot = gap + l * (fan ? 1.35 * w ** 1.2 : 0.95 * u * u);
    if (tip - foot < 0.08) continue;
    P.line(cx + ex * tip, cy + up * tip, cz + ez * tip, cx + ex * foot, cy + up * foot, cz + ez * foot, (0.045 + 0.03 * g) * (0.6 + 0.4 * k), 1 - 0.5 * u * u, u > 0.45 ? 0 : 1, 0.5, WHITE_HOT, WARM);
  }
  // (torn flame between them, short, gone first)
  const v = t / (0.7 * BURST);
  for (let i = 0; !V && on > 0 && v < 1 && i < 10; i++) {
    const g = hash(seed * 1.9 + i * 4.7), q = hash(seed * 0.5 + i * 7.3), sd = i & 1 ? 1 : -1, a = -0.55 + 1.5 * g, c = Math.cos(a) * sd, s = Math.sin(a) * on, ex = lx * c - dx * s, up = -0.05 + 0.9 * q, ez = lz * c - dz * s, l = k * (0.7 + 1.1 * q), foot = gap + 0.1 + 0.8 * l * v * v, tip = foot + l * (1 - 0.5 * v) * Math.min(1, 0.55 + 3 * v);
    P.stroke(cx + ex * foot, cy + up * foot, cz + ez * foot, cx + ex * tip, cy + up * tip, cz + ez * tip, 0.2 * k * (1 - 0.6 * v), 0.03, 2.6 * (1 - 0.6 * v), 0.5, INK.body, FLAME + CARRY, 0.2 + 0.6 * g);
  }
  P.light(x, y + 0.4, z, L_GOLD, 6 * k * (1 - t / BURST), 7.5, 0.05, 0.04);
  return true;
}

const SLASH = 0.3, SLASHED = [3.6, 4.3, 4.7], SLASH_VEIL = [0.25, 0.8, 1.5]; // s
/** Where the edge went through it at (x, y, z), `t` s ago: one line along the way the blade goes there (`V`, a unit), razor-thin, dead straight and
 *  drawn out to a point at either end; it runs out ahead of the steel, and the end it began at runs after it. `m`: x its length. */
export function slash(F, x, y, z, V, t, m = 1) {
  if (!(t < SLASH)) return;
  const P = F.pen, u = Math.max(0, t) / SLASH, o = 1 - (1 - Math.min(1, (t + 1 / 60) / 0.075)) ** 3, C = P.cam(x, y, z, 0.3), a = m * (-1.05 + 2.3 * u ** 2.5), b = m * (-0.5 + 2.1 * o);
  if (b - a > 0.1) P.line(C.x + V.x * a, C.y + V.y * a, C.z + V.z * a, C.x + V.x * b, C.y + V.y * b, C.z + V.z * b, 0.085 * (1 - 0.7 * u), 1 - 0.55 * u * u, 3, 0.7, SLASHED, SLASH_VEIL);
}

const PULSE = 30; // m/s what runs through it goes
/** The beam with all he has left in it, or sent back: `s0` .. `s1` m from (x, y, z) along (ux, uy, uz), `r0` m thick at the one end and
 *  `r1` at the other, gold with a white heart, and it pulses along the way it goes. `tail`: m it is drawn out over to a point where it
 *  begins (0: it comes out of something); `head` 0..1: how round its end is (0: pressed flat); `clock`: s, what runs through it goes by. */
export function shaft(F, x, y, z, ux, uy, uz, s0, s1, r0, r1, k = 1, tail = 0, head = 1, clock = F.clock) {
  if (!(s1 - s0 > 0.1) || !(k > 0.03)) return;
  const P = F.pen, L = Math.max(0.05, s1 - 0.8 * r1 * head - s0), n = Math.max(2, Math.min(15, Math.round(L / 0.55)));
  let ps = s0, pr = 0, ph = 1;
  for (let i = 0; i <= n; i++) {
    const v = i / n, s = s0 + L * v, w = s - clock * PULSE, q = Math.sin(w * 1.9), g = tail > 0 ? Math.max(0.06, clamp01((s - s0) / tail) ** 0.7) : 1;
    const r = (r0 + (r1 - r0) * v) * (1 + 0.08 * q + 0.04 * Math.sin(w * 4.3 + 1)) * g, h = 1 + 0.17 * q;
    if (i) {
      const ax = x + ux * ps, ay = y + uy * ps, az = z + uz * ps, bx = x + ux * s, by = y + uy * s, bz = z + uz * s;
      P.stroke(ax, ay, az, bx, by, bz, pr, r, 1.95 * k * ph, 1.95 * k * h, INK.body, EDGE + CARRY, 0.35);
      P.stroke(ax, ay, az, bx, by, bz, pr * 0.45, r * 0.45, 2.8 * k * ph, 2.8 * k * h, IVORY, SHINE + CARRY, 0.7);
    }
    ps = s;
    pr = r;
    ph = h;
  }
  for (let i = 0; i < 3; i++) {
    const m = s0 + (s1 - s0) * (0.2 + 0.35 * i);
    P.light(x + ux * m, 0.9, z + uz * m, L_GOLD, (0.9 + 1.1 * r1) * k, 5 + 3 * r1, 0.05, 0.04); // (no more: the stone a great beam has broken throws back twice what the floor does)
  }
}

/** One of his smaller beams, stopped at (x, y, z): `s0` .. `s1` m of it up the unit (ux, uy, uz), the way it comes, all in one piece: as thick as it is
 *  (`r`), and heaped up (`R`) where it is stopped. */
export function slug(F, x, y, z, ux, uy, uz, s0, s1, r, R, k = 1, clock = F.clock) {
  const P = F.pen, L = s1 - s0, n = Math.max(6, Math.min(13, Math.round(L / 0.5)));
  if (!(L > 0.12)) return;
  let ps = 0, pr = 0;
  for (let i = 0; i <= n; i++) {
    // (its two ends closer set)
    const s = L * (0.5 - 0.5 * Math.cos((Math.PI * i) / n)), q = Math.max(0.035, lerp(r, R, Math.exp(-((s / 0.85) ** 2))) * (1 + 0.05 * Math.sin((s + clock * PULSE) * 2.3)));
    if (i) {
      const ax = x + ux * (s0 + ps), ay = y + uy * (s0 + ps), az = z + uz * (s0 + ps), bx = x + ux * (s0 + s), by = y + uy * (s0 + s), bz = z + uz * (s0 + s);
      P.stroke(ax, ay, az, bx, by, bz, pr, q, 2.05 * k, 2.05 * k, INK.body, EDGE + CARRY, 0.35);
      P.stroke(ax, ay, az, bx, by, bz, 0.48 * pr, 0.48 * q, 2.75 * k, 2.75 * k, IVORY, SHINE + CARRY, 0.7);
    }
    ps = s;
    pr = q;
  }
  for (let i = 0; i < 2; i++) {
    const m = s0 + L * (0.25 + 0.5 * i);
    P.light(x + ux * m, 0.9, z + uz * m, L_GOLD, 2.2 * k, 5 + 3 * R, 0.05, 0.04);
  }
}

/** The steel a → b against the light of what lies on it: that is pressed flat along it, gold, not white, and the steel stands before
 *  that. (ux, uy, uz): the way it comes; `r`: m, half as thick as it comes; `k` 0..1: how hard. */
export function pressed(F, a, b, x, y, z, ux, uy, uz, r, k) {
  const P = F.pen, l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1, ex = (b.x - a.x) / l, ey = (b.y - a.y) / l, ez = (b.z - a.z) / l;
  // (three bars of it, laid along the edge, a hand's breadth apart up the way it comes: whiter the farther from the steel; shorter where that
  //  runs along with it, or they stand out past it)
  const over = Math.max(0.35, Math.sqrt(Math.max(0, 1 - (ex * ux + ey * uy + ez * uz) ** 2)));
  for (let i = 0; i < 3; i++) {
    const o = 0.13 + 0.15 * i, w = over * r * (1.25 + 0.35 * k - 0.16 * i), cx = x - ux * o, cy = y - uy * o, cz = z - uz * o;
    P.stroke(cx - ex * w, cy - ey * w, cz - ez * w, cx + ex * w, cy + ey * w, cz + ez * w, 0.09, 0.09, 1.25 + 0.55 * i, 1.25 + 0.55 * i, i ? IVORY : INK.body, SHINE + CARRY, 0.4 + 0.1 * i);
  }
  F.bare = 1;
}

const TAU = Math.PI * 2;
/** The great orb on its way home at (x, y, z), `R` m round, along the unit (vx, vy, vz), `go` m gone: the orb is drawn by its owner, as large as ever; this is what it
 *  leaves in the air: thin straight lines behind it, inside its own width, none of them further back than where it set out. */
export function comet(F, x, y, z, vx, vy, vz, R, go, dt) {
  const P = F.pen, A = P.axes(), n = 13, tick = Math.floor(F.clock * 30);
  for (let i = 0; i < n; i++) {
    const e = ((i + 0.5) / n) * 2 - 1, q = hash(tick * 0.9 + i * 5.7), a = hash(i * 2.9 + 1) * TAU, c = Math.cos(a) * Math.abs(e), s = Math.sin(a) * Math.abs(e), ox = (A.rx * c + A.ux * s) * R * 0.85, oy = (A.ry * c + A.uy * s) * R * 0.85, oz = (A.rz * c + A.uz * s) * R * 0.85;
    const l = Math.min(go, R * (0.9 + 2.4 * q * (1.2 - Math.abs(e)))), f = 0.55 * R;
    if (l < 0.3) continue;
    P.line(x + ox - vx * (f + l), y + oy - vy * (f + l), z + oz - vz * (f + l), x + ox - vx * f, y + oy - vy * f, z + oz - vz * f, 0.05 + 0.04 * q, 0.95, 1, 0.12, i % 3 ? SPLINTER : WHITE_HOT, WARM);
  }
  P.light(x, Math.max(0.7, y - 0.4 * R), z, L_GOLD, 4, 5 + 1.5 * R, 0.06, 0.05);
  if (!(dt > 0)) return;
  for (let i = Math.floor(dt * 40 + P.r()); i > 0; i--) {
    const a = TAU * P.r(), o = 0.8 * R * Math.sqrt(P.r()), c = Math.cos(a) * o, s = Math.sin(a) * o, v = P.rand(1, 12);
    F.bit(x + A.rx * c + A.ux * s - vx * R * 0.6, y + A.ry * c + A.uy * s, z + A.rz * c + A.uz * s - vz * R * 0.6, vx * v, P.rand(-1, 3), vz * v, P.rand(0.2, 0.5), i % 3 ? RAMP.gold : RAMP.white, 2, -7, 2, 1);
  }
}
