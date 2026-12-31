// The clash as a page of manga draws it (ADR-shot-cut, round 8): few shapes, big ones, white against black ink.
//   star     what the steel stops, or what lands on him: a jagged star of wedges, no two as long or as broad, white at the heart, gold round
//            that, a sliver of black cut into the long ones. It is drawn anew a dozen times a second, half of it at a time, as a hand would, and not in every
//            picture: so it reads as a drawing, and not as a flicker
//   strike   ... all at once: out in two pictures, held, and gone from the foot up
//   engulf   ... and on him who missed: one star that opens on him, is blown back over him for as long as more of it comes, and goes out from the foot up
//   forks    lightning off it, and round the beam: each there at once, whole, and gone
//   shaves   what is torn past whom it pours over: ragged tongues of it, to either side and on
//   gusts    what the pressure drives past him: long thin streaks, low
//   sparks   thick ones thrown off the steel, that fly
//   Rubble   the floor gives way under it: slabs of it come up, hang there and shake, and are blown off when it breaks
//   rush     lines of speed beside what goes home
//   shards   what a blow drives out of the back of him it went into: thin ones, flying
//   Blow     ... and there: the star behind him, and
//   wedges   what goes out of the back of him it lands on: a handful of broad blades of light, ink down the middle of them
// Everything here is drawn for one frame through `F` (ShotCutFx), between the pen's begin and end. Nothing of it is round. The pen never prints
// over a figure (cinematic/strokes.js): whoever it is about stands before it, dark.
import { CARRY, CHIP, EDGE, FLAME, IVORY, SHINE } from '../cinematic/strokes.js';
import { TAU, clamp01, hash } from './ink.js';
import { RAMP } from './letters.js';
import { BODY, HEART, INK, LOW, own } from './tone.js';

const JADE = 3, CODE = 5;
export const INKS = Object.freeze({
  // (his: gold, or whatever fire is this boss's own)
  gold: { get body() { return INK.body; }, core: IVORY, hot: own([3.0, 2.7, 1.9], HEART), fine: own([1.5, 1.4, 1.05], HEART), rim: own([1.35, 0.85, 0.2], LOW), veil: own([2.6, 1.5, 0.35], BODY), light: own([1.0, 0.74, 0.34], BODY), ramp: RAMP.gold },
  green: { body: JADE, core: CODE, hot: [1.9, 3.0, 2.2], fine: [0.85, 1.5, 1.0], rim: [0.2, 1.35, 0.4], veil: [0.1, 1.5, 0.3], light: [0.13, 0.55, 0.2], ramp: RAMP.green },
});
const TWOS = 12; // drawings a second
const OFF = 0.62; // cos: a wedge nearer than this to the way that is kept clear is a short one

/** One wedge from (x, y, z) along the unit (vx, vy, vz) of the picture's plane, `s0` .. `s1` m of it, `w` m half as broad at the foot; (sx, sy, sz): the way
 *  square to it there. `k`: x its heat; `ink` 0..1: a sliver of black cut into it, to the side `sd`. Its body is
 *  letters, its edges are blades of light that run together at the tip. */
function wedge(P, T, x, y, z, vx, vy, vz, sx, sy, sz, s0, s1, w, k, ink, sd, bare = false) {
  const L = s1 - s0;
  if (!(L > 0.08)) return;
  const ax = x + vx * s0, ay = y + vy * s0, az = z + vz * s0;
  if (!bare) P.stroke(ax, ay, az, ax + vx * L * 0.8, ay + vy * L * 0.8, az + vz * L * 0.8, 1.15 * w, 0.02, 2.3 * k, 1.6 * k, T.body, EDGE + CARRY, 0.3);
  if (L > 0.7 && !bare) P.stroke(ax, ay, az, ax + vx * L * 0.6, ay + vy * L * 0.6, az + vz * L * 0.6, 0.7 * w, 0.02, 3 * k, 2.6 * k, T.core, SHINE + CARRY, 0.7);
  for (let j = -1; j <= 1; j++) {
    const o = 0.62 * w * j, q = L * (j ? 0.84 : 1);
    P.line(ax + vx * q, ay + vy * q, az + vz * q, ax + sx * o, ay + sy * o, az + sz * o, (j ? 1.5 : 2.1) * w, k * (j ? 0.8 : 1), bare ? 0 : 1, 0.06, j ? T.rim : T.fine, T.veil);
  }
  if (!(ink > 0)) return;
  const o = 0.3 * w * sd, a = 0.2 * L, b = 0.68 * L;
  P.black(ax + vx * a + sx * o, ay + vy * a + sy * o, az + vz * a + sz * o, ax + vx * b, ay + vy * b, az + vz * b, 0.42 * w * ink, 1, 0);
}

/** The star at (x, y, z), `size` m its longest wedge, `n` of them. (cx, cy, cz): a unit in the world that is kept clear (the way to him who holds it:
 *  he would have it in his face); `clock`: s, what it is drawn anew by; `k`: x its heat; `ink` 0..1. `wide`: x how broad. */
export function star(F, x, y, z, size, cx, cy, cz, clock, k = 1, ink = 1, n = 11, seed = 0, wide = 1, tone = 'gold') {
  const P = F.pen, A = P.axes(), T = INKS[tone], qx = cx * A.rx + cy * A.ry + cz * A.rz, qy = cx * A.ux + cy * A.uy + cz * A.uz, ql = Math.hypot(qx, qy) || 1;
  for (let i = 0; i < n; i++) {
    const id = Math.floor(clock * TWOS * 0.5 + (i & 1) * 0.5), h = (j) => hash(seed + id * 1.7 + i * j), a = ((i + 0.75 * (h(5.3) - 0.5)) / n) * TAU + 0.35, c = Math.cos(a), s = Math.sin(a), to = (c * qx + s * qy) / ql;
    // (three long ones among short ones: as even as a flower it is a flower)
    const long = i % 4 === 1, L = size * (long ? 0.72 + 0.4 * h(8.7) : 0.26 + 0.34 * h(3.1) ** 1.5) * (to > OFF ? 0.34 : 1), w = size * wide * (long ? 0.052 + 0.03 * h(2.3) : 0.05 + 0.035 * h(2.3));
    wedge(P, T, x, y, z, A.rx * c + A.ux * s, A.ry * c + A.uy * s, A.rz * c + A.uz * s, -A.rx * s + A.ux * c, -A.ry * s + A.uy * c, -A.rz * s + A.uz * c, 0.05 * size, L, w, k, long ? ink : 0, i & 2 ? 1 : -1);
  }
  P.light(x, y + 0.4, z, T.light, (1.6 + 1.1 * size) * k * (0.85 + 0.3 * hash(Math.floor(clock * TWOS) * 1.9)), 4.5 + 1.2 * size, 0.05, 0.04);
}

export const STRIKE = 0.26; // s
/** ... all of it at once, `t` s ago: full size in its second picture, held for two drawings, and then its foot runs out after its tip. False: it is over.
 *  `front` m it is seen before what it is on (negative: behind that). */
export function strike(F, x, y, z, size, cx, cy, cz, t, seed, k = 1, n = 12, ink = 1, tone = 'gold', stands = 0.1, wide = 1.15) {
  if (t >= stands + STRIKE - 0.1) return false;
  const P = F.pen, A = P.axes(), T = INKS[tone], qx = cx * A.rx + cy * A.ry + cz * A.rz, qy = cx * A.ux + cy * A.uy + cz * A.uz, ql = Math.hypot(qx, qy) || 1, up = t < 0.012 ? 0.6 : t < 0.03 ? 1.12 : 1, g = clamp01((t - stands) / (STRIKE - 0.1)), id = Math.floor(t * TWOS);
  for (let i = 0; i < n; i++) {
    const h = (j) => hash(seed + i * j), a = ((i + 0.8 * (h(5.3) - 0.5)) / n) * TAU + 0.2 + seed, c = Math.cos(a), s = Math.sin(a), to = (c * qx + s * qy) / ql, long = i % 3 === 1;
    const L = size * up * (long ? 0.7 + 0.45 * h(8.7) : 0.25 + 0.4 * h(3.1) ** 1.4) * (to > OFF ? 0.36 : 1) * (0.94 + 0.12 * hash(seed + id * 3.1 + i * 2.7)), w = size * wide * (long ? 0.055 + 0.03 * h(2.3) : 0.05 + 0.03 * h(2.3)) * (1 - 0.8 * g), s0 = Math.max(Math.min(0.3 * L, size * (0.09 + 0.1 * h(9.1))), L * g ** 1.9); // (none of them starts in the very middle: that would be a ball of light)
    wedge(P, T, x, y, z, A.rx * c + A.ux * s, A.ry * c + A.uy * s, A.rz * c + A.uz * s, -A.rx * s + A.ux * c, -A.ry * s + A.uy * c, -A.rz * s + A.uz * c, s0, L * (1 + 0.25 * g), w, k * (1 - 0.35 * g), long && g < 0.5 ? ink : 0, i & 2 ? 1 : -1, g > 0.45);
  }
  P.light(x, y + 0.4, z, T.light, (1.6 + 1.1 * size) * k * (1 - g), 5 + 1.3 * size, 0.05, 0.04);
  return true;
}

/** It goes off on him at (x, y, z), and never stops till it is spent: ONE star, the same wedges from first to last, `size` m the longest of them. `t` s since it met him:
 *  out in three pictures, and on, slower and slower, for as long as more of it pours in, no two of its wedges as long as each other and each leaning a little the way
 *  (dx, dz) that goes (swept right back along him they are wings); from `ends` s on each of them goes out from the foot up, one after another. False: none of it is left. */
export function engulf(F, x, y, z, size, dx, dz, t, ends, seed, tone = 'gold') {
  const GONE = 0.24, q = t - ends;
  if (q >= GONE) return false;
  const P = F.pen, A = P.axes(), T = INKS[tone], n = 15, o = 1 - (1 - Math.min(1, (t + 1 / 60) / 0.07)) ** 3, on = 1 - Math.exp(-t / 0.22), px = dx * A.rx + dz * A.rz, py = dx * A.ux + dz * A.uz, pl = Math.hypot(px, py) || 1;
  for (let i = 0; i < n; i++) {
    const h = (j) => hash(seed + i * j), a = ((i + 0.8 * (h(5.3) - 0.5)) / n) * TAU + seed, long = i % 3 === 1, g = clamp01((q - 0.07 * h(4.7)) / (GONE - 0.07));
    if (g >= 1) continue;
    const w = 0.1 + 0.28 * on, c0 = Math.cos(a) + (w * px) / pl, s0 = Math.sin(a) + (w * py) / pl, m = Math.hypot(c0, s0) || 1, c = c0 / m, s = s0 / m, to = 0.8 + 0.3 * m;
    if (s < -0.93) continue; // (straight down, out from under his feet: a tail)
    const L = size * (0.5 * o + 0.5 * on) * to * (long ? 0.55 + 0.5 * h(8.7) : 0.2 + 0.36 * h(3.1)) * (1 + 0.06 * Math.sin(t * 34 + i * 2.4)) * (1 + 0.35 * g), r = size * (long ? 0.062 + 0.03 * h(2.3) : 0.055 + 0.03 * h(2.3)) * (1 - 0.8 * g), f = Math.max(0.1 * size * (0.8 + 0.5 * h(9.1)), L * g ** 1.7);
    wedge(P, T, x, y, z, A.rx * c + A.ux * s, A.ry * c + A.uy * s, A.rz * c + A.uz * s, -A.rx * s + A.ux * c, -A.ry * s + A.uy * c, -A.rz * s + A.uz * c, f, L, r, 1 - 0.4 * g, long && g < 0.4 ? 1 : 0, i & 2 ? 1 : -1, g > 0.4);
  }
  P.light(x, y + 0.4, z, T.light, (2 + 1.1 * size) * o * (1 - clamp01(q / GONE)), 5 + 1.3 * size, 0.05, 0.04);
  return true;
}

/** One bolt from a to b, bent at `m` places, `wild` m off its way at most, as thick as `w`; another for each `seed`. A fork of it halfway. */
function bolt(P, T, ax, ay, az, bx, by, bz, seed, w, k, wild, m = 5, fork = true) {
  const A = P.axes(), dx = bx - ax, dy = by - ay, dz = bz - az, N = P.side(dx, dy, dz), nx = N.x, ny = N.y, nz = N.z;
  let px = ax, py = ay, pz = az;
  for (let i = 1; i <= m; i++) {
    const u = i / m, o = i < m ? (hash(seed + i * 3.7) - 0.5) * 2 * wild * (i & 1 ? 1 : -0.8) : 0, x = ax + dx * u + nx * o, y = ay + dy * u + ny * o, z = az + dz * u + nz * o;
    P.line(px, py, pz, x, y, z, w * (1 - 0.6 * u), k, i === m ? 0 : 2, 0.55, T.hot, T.veil);
    if (fork && i === (m >> 1)) {
      const s = (hash(seed * 1.3) > 0.5 ? 1 : -1) * (0.5 + 0.5 * hash(seed * 2.1)), l = 0.4 * Math.hypot(dx, dy, dz);
      P.line(x + (dx * 0.28 + nx * s * l * 0.7 + A.ux * 0.02), y + (dy * 0.28 + ny * s * l * 0.7), z + (dz * 0.28 + nz * s * l * 0.7), x, y, z, 0.7 * w, 0.8 * k, 1, 0.4, T.hot, T.veil);
    }
    px = x;
    py = y;
    pz = z;
  }
}

/** Lightning off (x, y, z), the beam running along (dx, dz), `n` bolts at a time, `len` m the longest: to either side and up, and back along the beam. */
export function forks(F, x, y, z, dx, dz, n, len, clock, k = 1, tone = 'gold') {
  const P = F.pen, T = INKS[tone], lx = -dz, lz = dx;
  for (let i = 0; i < n; i++) {
    const beat = clock * 9 + i * 0.618, id = Math.floor(beat), u = beat - id, h = (j) => hash(id * 1.3 + i * j);
    if (u > 0.62) continue;
    const sd = (id + i) & 1 ? 1 : -1, a = -0.15 + 1.1 * h(4.9), back = -0.25 + 0.75 * h(7.1), c = Math.cos(a) * sd, e = Math.sin(a), m = Math.hypot(1, back), l = len * (0.45 + 0.55 * h(2.9));
    const vx = (lx * c - dx * back) / m, vy = e / m, vz = (lz * c - dz * back) / m;
    bolt(P, T, x + vx * 0.25, y + vy * 0.25, z + vz * 0.25, x + vx * l, Math.max(0.12, y + vy * l), z + vz * l, id * 2.3 + i * 11.1 + Math.floor(u * 3) * 5.1, 0.13, k * (1 - 0.6 * u), 0.2 * l);
  }
}

/** ... and round the beam itself, from (x, y, z) up the way (ux, uy, uz) it comes, `L` m of it, `r` m off its middle. */
export function crawls(F, x, y, z, ux, uy, uz, L, r, n, clock, k = 1, tone = 'gold') {
  const P = F.pen, T = INKS[tone], A = P.axes();
  for (let i = 0; i < n; i++) {
    const beat = clock * 7 + i * 0.41, id = Math.floor(beat), u = beat - id, h = (j) => hash(id * 1.9 + i * j), s = 0.3 + (L - 1.4) * h(3.3), l = 0.9 + 1.3 * h(5.7), sd = h(8.1) > 0.5 ? 1 : -1;
    if (u > 0.55 || L < 1.6) continue;
    const N = P.side(ux, uy, uz), o = r * sd, ax = x + ux * s + N.x * o, ay = y + uy * s + N.y * o, az = z + uz * s + N.z * o, f = r * (1 + 1.5 * h(6.3)) * sd;
    bolt(P, T, ax, ay, az, x + ux * (s + l) + N.x * f + A.ux * 0.02, y + uy * (s + l) + N.y * f, z + uz * (s + l) + N.z * f, id * 3.1 + i * 7.7 + Math.floor(u * 3), 0.1, k * (1 - 0.6 * u), 0.22, 4, false);
  }
}

/** The wind of it: streaks that run along (dx, dz) from a little before (x, z) on past him, `n` at a time, `k` how hard. */
export function gusts(F, x, z, dx, dz, n, clock, k = 1, tone = 'gold') {
  const P = F.pen, T = INKS[tone], lx = -dz, lz = dx;
  for (let i = 0; i < n; i++) {
    const beat = clock * (2.6 + 1.2 * hash(i * 4.7)) + i * 0.618, id = Math.floor(beat), u = beat - id, h = (j) => hash(id * 1.1 + i * j), sd = i & 1 ? 1 : -1, off = sd * (0.7 + 2.6 * h(3.9)), y = 0.22 + 1.5 * h(6.1) ** 2, s = -1 + 9 * u, l = 1.1 + 2.2 * h(2.3);
    P.line(x + dx * (s + l) + lx * off, y, z + dz * (s + l) + lz * off, x + dx * s + lx * off, y, z + dz * s + lz * off, 0.035, 0.5 * k * Math.sin(Math.PI * Math.min(1, u + 0.08)), 0, 0, T.veil);
  }
}

/** Sparks off the steel at (x, y, z): `n` of them this frame, thick, each a streak that flies, `v` m/s the fastest: to either side, up, and back the way the
 *  beam (dx, dz) comes; and down to the floor. */
export function sparks(F, x, y, z, dx, dz, n, v, tone = 'gold', e = null) {
  const P = F.pen, T = INKS[tone];
  for (let i = Math.floor(n + P.r()); i > 0; i--) {
    const sd = P.r() < 0.5 ? -1 : 1, a = P.rand(-0.25, 1.15), w = v * P.rand(0.45, 1), out = Math.cos(a) * w * sd, on = -Math.sin(a) * w * P.rand(0.1, 0.9), up = P.rand(0.1, 0.75) * w, s = e ? P.rand(-1, 1) : 0;
    P.dash(x + s * (e?.x ?? 0), y + s * (e?.y ?? 0), z + s * (e?.z ?? 0), dx * on - dz * out, up, dz * on + dx * out, P.rand(0.16, 0.34), P.rand(0.07, 0.13) * (e && P.r() < 0.3 ? 1.5 : 1), P.rand(4, 9), T.hot, T.veil, 1.2, -22);
  }
}

/** What of it is torn past whom it is poured over at (x, y, z), along (dx, dz): ragged tongues of it, broad where it meets him, out to either
 *  side and on past him, one after another. `k`: how hard. */
export function shaves(F, x, y, z, dx, dz, k, clock, tone = 'gold') {
  const P = F.pen, T = INKS[tone], lx = -dz, lz = dx;
  for (let i = 0; i < 12; i++) {
    const beat = clock * (4.5 + 2 * k) + i * 0.618, id = Math.floor(beat), u = beat - id, h = (j) => hash(id * 1.7 + i * j), sd = i & 1 ? 1 : -1, out = 0.6 + 2 * h(3.1) ** 1.6, up = 0.05 + 0.9 * h(5.3), m = Math.hypot(1, out, up), l = (0.55 + 1.2 * h(7.7) ** 1.4) * (0.7 + 0.4 * k), from = 0.12 + 2.3 * u * u * (0.6 + 0.4 * k), to = from + l * Math.min(1, 4 * u) * (1 - 0.4 * u), w = (0.2 + 0.12 * h(2.3)) * (1 - u) ** 0.6, vx = (dx + lx * sd * out) / m, vy = up / m, vz = (dz + lz * sd * out) / m, a = 1 - 0.55 * u;
    if (to - from < 0.1) continue;
    P.stroke(x + vx * from, y + vy * from, z + vz * from, x + vx * to, y + vy * to, z + vz * to, w, 0.03, 2.3 * a, 0.9 * a, T.body, FLAME + CARRY, 0.2 + 0.6 * h(4.1));
    if (i % 3) P.stroke(x + vx * from, y + vy * from, z + vz * from, x + vx * (from + 0.6 * (to - from)), y + vy * (from + 0.6 * (to - from)), z + vz * (from + 0.6 * (to - from)), 0.5 * w, 0.02, 2.9 * a, 1.6 * a, T.core, SHINE + CARRY, 0.7);
    else P.line(x + vx * (to + 0.4), y + vy * (to + 0.4), z + vz * (to + 0.4), x + vx * from, y + vy * from, z + vz * from, 0.05, a, 0, 0.3, T.hot, T.veil);
  }
}

const SLABS = 16;
/** What comes up out of the floor where he stands, while it lasts. */
export class Rubble {
  constructor() {
    this.all = Array.from({ length: SLABS }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, w: 0, r: 0.1, l: 0.2, t: 0, T: 1, top: 1, off: false }));
    this.due = 0;
  }

  clear() {
    for (const s of this.all) s.on = false;
    this.due = 0;
  }

  /** Another of them, near (x, z), out to the side `l`, now and then: `k` how hard it is pressed there. */
  feed(P, x, z, dx, dz, k, dt) {
    this.due += dt * (3 + 9 * k);
    while (this.due >= 1) {
      this.due -= 1;
      const s = this.all.find((o) => !o.on);
      if (!s) return;
      const a = P.rand(-0.9, 0.9), sd = P.r() < 0.5 ? -1 : 1, off = sd * P.rand(0.55, 2.1);
      s.on = true;
      s.off = false;
      s.x = x + dx * a - dz * off;
      s.z = z + dz * a + dx * off;
      s.y = 0.05;
      s.vx = s.vz = 0;
      s.vy = P.rand(1.6, 3.4) * (0.6 + 0.5 * k);
      s.top = P.rand(0.35, 1.7) * (0.6 + 0.5 * k);
      s.a = P.rand(0, TAU);
      s.w = P.rand(-2.5, 2.5);
      s.r = P.rand(0.07, 0.15);
      s.l = P.rand(0.08, 0.24);
      s.t = 0;
      s.T = P.rand(0.9, 1.7);
    }
  }

  /** It breaks: all of them are blown off, away from (x, z), `v` m/s, and on along (dx, dz). */
  blow(P, x, z, dx, dz, v) {
    for (const s of this.all) {
      if (!s.on || s.off) continue;
      const ox = s.x - x, oz = s.z - z, l = Math.hypot(ox, oz) || 1, w = v * P.rand(0.5, 1.1);
      s.off = true;
      s.t = 0;
      s.T = P.rand(0.35, 0.6);
      s.vx = (ox / l) * w + dx * 0.6 * v;
      s.vz = (oz / l) * w + dz * 0.6 * v;
      s.vy = P.rand(2, 6);
      s.w *= 4;
    }
  }

  draw(F, dt, k) {
    const P = F.pen, A = P.axes(), T = Math.floor(F.clock * 24);
    for (let i = 0; i < SLABS; i++) {
      const s = this.all[i];
      if (!s.on) continue;
      s.t += dt;
      if (s.t > s.T) {
        s.on = false;
        continue;
      }
      if (s.off) {
        s.vy -= 15 * dt;
        s.x += s.vx * dt;
        s.z += s.vz * dt;
        s.y = Math.max(0.08, s.y + s.vy * dt);
      } else s.y += (s.top - s.y) * (1 - Math.exp(-dt * s.vy)); // (up, and there it hangs)
      s.a += s.w * dt;
      const j = s.off ? 0 : 0.035 * (0.5 + k), x = s.x + (hash(T + i * 3.1) - 0.5) * j, y = s.y + (hash(T * 1.3 + i * 5.7) - 0.5) * j, c = Math.cos(s.a), e = Math.sin(s.a), u = Math.min(1, 6 * (1 - s.t / s.T)), h = (0.95 + 0.35 * hash(i * 2.9)) * u;
      const vx = (A.rx * c + A.ux * e) * s.l, vy = (A.ry * c + A.uy * e) * s.l, vz = (A.rz * c + A.uz * e) * s.l;
      P.stroke(x - vx, y - vy, s.z - vz, x + vx, y + vy, s.z + vz, s.r, 0.62 * s.r, 0.62 * h, 0.5 * h, IVORY, CHIP + CARRY, 0.2 + 0.6 * hash(i * 1.7));
    }
  }
}

/** Out of the back of him, `t` s ago: `n` broad blades of light from (x, y, z) along (ux, uz), fanned `wide` rad to either side of that and up, `len` m the
 *  longest and `w` m half as broad, each with ink down the length of it: there in two pictures, and then thin, its foot running out after its tip. False: over. */
export const WEDGES = 0.4; // s
export function wedges(F, x, y, z, ux, uy, uz, len, w, n, wide, t, seed, tone = 'gold') {
  if (t < 0) return true;
  if (t >= WEDGES) return false;
  const P = F.pen, T = INKS[tone], lx = -uz, lz = ux;
  for (let i = 0; i < n; i++) {
    const h = (j) => hash(seed + i * j), life = WEDGES * (0.6 + 0.4 * h(7.1)), q = t / life;
    if (q >= 1) continue;
    const mid = i === (n >> 1), e = wide * ((n > 1 ? i / (n - 1) : 0.5) * 2 - 1 + (1.1 / n) * (h(3.7) - 0.5) * 2), up = 0.06 + 0.5 * h(5.9) * (1 - Math.abs(e) / 2), c = Math.cos(e), s = Math.sin(e), m = Math.hypot(1, up);
    const vx = (ux * c + lx * s) / m, vy = (up + uy) / m, vz = (uz * c + lz * s) / m, L = len * (mid ? 1 : 0.3 + 0.55 * h(2.3) ** 1.3), out = 1 - (1 - Math.min(1, (t + 1 / 60) / 0.06)) ** 3, tip = L * out * (1 + 0.25 * q), foot = 0.15 + (tip - 0.15) * q ** 2.6, r = w * (mid ? 1.3 : 0.55 + 0.5 * h(8.3)) * (1 - 0.85 * q), k = 1 - 0.5 * q * q;
    if (tip - foot < 0.12) continue;
    const N = P.side(vx, vy, vz), sx = N.x, sy = N.y, sz = N.z, fx = x + vx * foot, fy = y + vy * foot, fz = z + vz * foot, l = tip - foot, b = 0.36; // (broadest a third of the way out, drawn to a point at both ends)
    const mx = fx + vx * l * b, my = fy + vy * l * b, mz = fz + vz * l * b, ex = fx + vx * l, ey = fy + vy * l, ez = fz + vz * l;
    // (as it goes it is lines alone: thinner and thinner, never a stub of letters left hanging in the air)
    if (q < 0.55) {
      P.stroke(fx, fy, fz, mx, my, mz, 0.35 * r, r, 2.1 * k, 2.4 * k, T.body, EDGE + CARRY, 0.3);
      P.stroke(mx, my, mz, ex, ey, ez, r, 0.02, 2.4 * k, 1.4 * k, T.body, FLAME + CARRY, 0.3);
      P.stroke(fx, fy, fz, mx, my, mz, 0.2 * r, 0.6 * r, 2.9 * k, 3.1 * k, T.core, SHINE + CARRY, 0.7);
      P.stroke(mx, my, mz, fx + vx * l * 0.8, fy + vy * l * 0.8, fz + vz * l * 0.8, 0.6 * r, 0.02, 3.1 * k, 2.4 * k, T.core, SHINE + CARRY, 0.7);
    }
    for (let j = -1; j <= 1; j += 2) P.line(fx + vx * l * 1.04, fy + vy * l * 1.04, fz + vz * l * 1.04, mx + sx * j * 0.8 * r, my + sy * j * 0.8 * r, mz + sz * j * 0.8 * r, 0.9 * r, 0.8 * k, 1, 0.06, T.rim, T.veil);
    if (q < 0.7) {
      const o = 0.5 * r * (i & 1 ? 1 : -1);
      P.black(fx + vx * l * 0.12 + sx * o, fy + vy * l * 0.12 + sy * o, fz + vz * l * 0.12 + sz * o, fx + vx * l * 0.9, fy + vy * l * 0.9, fz + vz * l * 0.9, 0.55 * r, 1, 0);
    }
    P.line(x + vx * tip * 1.22, y + vy * tip * 1.22, z + vz * tip * 1.22, fx + vx * l * 0.3, fy + vy * l * 0.3, fz + vz * l * 0.3, 0.07 + 0.12 * r, 1 - 0.6 * q, 0, 0.35, T.hot, T.veil);
  }
  P.light(x + ux * 1.4, y + 0.5, z + uz * 1.4, T.light, (2 + 0.9 * len) * (1 - t / WEDGES) ** 1.4, 5 + len, 0.05, 0.04);
  return true;
}

export const SHARDS = 0.26; // s
/** Driven out of the back of him at (x, y, z) along (ux, uz) by one blow, `t` s ago: `n` thin shards of it in a fan `wide` rad to either side, each a hand to an arm long and
 *  on the move from first to last. They leave him one a breath after another, at full speed, and are spent `len` m on at most, thinner and thinner. False: none is left. */
export function shards(F, x, y, z, ux, uz, len, w, n, wide, t, seed, tone = 'gold') {
  if (t >= SHARDS) return false;
  const P = F.pen, T = INKS[tone], lx = -uz, lz = ux;
  for (let i = 0; i < n; i++) {
    const h = (j) => hash(seed + i * j), u = (t + 1 / 60 - 0.035 * h(4.3)) / (SHARDS * (0.7 + 0.3 * h(7.1)) - 0.035);
    if (u <= 0 || u >= 1) continue;
    const e = wide * ((n > 1 ? i / (n - 1) : 0.5) * 2 - 1 + 0.5 * (h(3.7) - 0.5)), c = Math.cos(e), s = Math.sin(e), up = 0.5 * (h(5.9) - 0.25), m = Math.hypot(1, up), vx = (ux * c + lx * s) / m, vy = up / m, vz = (uz * c + lz * s) / m;
    const reach = len * (0.5 + 0.5 * h(2.3)) * (1 - 0.35 * Math.abs(e / wide)), tip = reach * (1 - (1 - u) ** 2.4), l = Math.min(tip, len * (0.2 + 0.26 * h(6.7)) * (1 - 0.6 * u)), foot = tip - l, b = foot + 0.6 * l, r = w * (0.6 + 0.6 * h(8.3)) * (1 - u) ** 0.6, k = 1 - 0.55 * u;
    if (l < 0.1) continue;
    const at = (q) => [x + vx * q, y + vy * q, z + vz * q], A = at(foot), B = at(b), C = at(tip);
    P.stroke(...A, ...B, 0.02, r, 0.7 * k, 1.9 * k, T.body, FLAME + CARRY, 0.3);
    P.stroke(...B, ...C, r, 0.02, 2 * k, 1.5 * k, T.body, EDGE + CARRY, 0.3);
    P.line(...at(tip + 0.1), ...at(Math.max(0, foot - 0.25 * l)), 0.05, k, 0, 0.35, T.hot, T.veil);
  }
  return true;
}

/** The way it all goes, seen in the air: `n` thin lines along (ux, uy, uz), dead straight, that run with what is at (x, y, z), beside it and over it, their
 *  far ends `back` m behind that at most; never one across it. `r`: m, half as thick as that is. */
export function rush(F, x, y, z, ux, uy, uz, n, back, r, clock, k = 1, tone = 'gold') {
  const P = F.pen, T = INKS[tone], lx = -uz, lz = ux, id = Math.floor(clock * 24);
  for (let i = 0; i < n; i++) {
    const h = (j) => hash(id * 1.3 + i * j), sd = i & 1 ? 1 : -1, o = sd * (r + 0.25 + 1.5 * h(3.9) ** 1.5), v = 0.9 * (h(6.1) - 0.35), e = -0.2 - 0.9 * h(4.3), f = Math.max(-back, e - 0.8 - 2.6 * h(2.3));
    if (e - f < 0.4) continue;
    P.line(x + ux * f + lx * o, Math.max(0.12, y + uy * f + v), z + uz * f + lz * o, x + ux * e + lx * o, Math.max(0.12, y + uy * e + v), z + uz * e + lz * o, 0.05 + 0.04 * h(5.7), 0.85 * k, 1, 0.12, T.hot, T.veil);
  }
}

/** Something great driven into him, and through him: the star behind him first, all of it at once and held, him dark before it; then a handful of broad
 *  blades out of his back, ink down each; what little of it is left flies off with those. Half a second, and gone. */
export class Blow {
  constructor() {
    this.clear();
  }

  clear() {
    this.on = false;
    this.t = 0;
    this.o = null;
  }

  /** `size` m the star, `len` m the longest blade and `w` m half as broad as that, `n` of them, `wide` rad either way; `wait`: s they come after the star; `after`: s from now that it goes off;
   *  `back`: m behind him that the star stands (the wyrm: before it, it is too big to be seen behind). */
  go(P, tone, size, len, w, n, wide, wait = 0.05, after = 0, back = 0.45) {
    this.on = true;
    this.t = -after;
    this.o = { tone, size, len, w, n, wide, wait, back, seed: P.rand(1, 90), shed: false };
  }

  /** `x, y, z`: his chest, where he is drawn; (ux, uy, uz): the way it goes through him. */
  draw(F, rt, x, y, z, ux, uy, uz) {
    const o = this.o, P = F.pen, t = this.t;
    if (!this.on) return;
    if (t < 0) {
      this.t += rt;
      return;
    }
    const a = strike(F, x + ux * o.back, y, z + uz * o.back, o.size, 0, 0, 0, t, o.seed, 0.85, 11, 1, o.tone, 0.13, 1.45), b = wedges(F, x + ux * 0.2, y, z + uz * 0.2, ux, uy, uz, o.len, o.w, o.n, o.wide, t - o.wait, o.seed + 7, o.tone);
    if (t < 0.22) forks(F, x + ux * 0.4, y, z + uz * 0.4, -ux, -uz, 3, 0.8 * o.size, t + o.seed, 1, o.tone);
    if (!o.shed && t >= o.wait) {
      o.shed = true;
      for (let i = 0; i < 16; i++) {
        const v = P.rand(6, 17), s = P.rand(-0.6, 0.6);
        F.bit(x + ux * 0.6, y + P.rand(-0.3, 0.4), z + uz * 0.6, (ux - uz * s) * v, P.rand(0, 5), (uz + ux * s) * v, P.rand(0.3, 0.6), INKS[o.tone].ramp, 2, -12, 3, 1);
      }
    }
    this.t += rt;
    this.on = a || b;
  }
}
