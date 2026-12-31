// THE GREEN LET GO (ADR-shot-cut). What his sword had kept goes into the boss with the first light or heavy that lands on
// him, and does its work ON him, not in the air round him. The blow goes right through him, he is bent over it, in four or five
// pictures (shotCut.js `_drives`, `_takes`), and he hangs on the steel while it works in him; then it throws him. Four ways of
// it, for the owner to pick from (`?greenHit=`, the Lab's GREEN row):
//   a  burst    cracks of green run from the cut through his body; they dim, a breath in which nothing moves; then all of it
//               goes out of his back at once
//   b  cuts     nothing stands still: the hero's swing is over, and only then do thin cuts flash across him, faster and faster, one
//               for every shot answered, each one jolting him; a breath, and the last sends him flying
//   c  through  one razor-thin strike goes out of his back and away, low over the floor, and the floor splits open under it; the
//               light stands in the crack, then it opens him
//   d  erupts   his thrust runs him through, and in that very picture all of it goes: a jagged star of it stands behind him, him dark before that, the steel
//               empties, and thin shards of it fly out of his back, on the move from first to last and spent two steps behind him. He is thrown along with
//               them, what is left of it crawling over him
// (d was a storm of lightning and a burst of great spikes out of his back until round 9: too long, too thick, they hid him; then it ran down the steel and came up in
// him vein by vein, and he was thrown 0.4 s later: too late, too small; then one flood out of him, up to 9 m of it, that stood there: too much, and dead. A fifth, one
// thin cut through him, was turned down. For d the light that lets it go is his thrust, so that the steel IS in him: shotCut.js `spends`.)
// Two rules hold for all four: nothing of it begins at the hero or reaches past his steel (it would be a longer sword to whoever
// looks), and what leaves him leaves by his back, away from the hero. More with what he had stored (`level` 1..5): more of it
// and longer, never fatter. It lies on the body he is DRAWN with (combat/contact.js ContactBody, read each frame), so it sits
// on him in any pose.
//
// Its clock is real time while the freeze holds (as the deathblow's cuts, combat/deathblowFx.js): `hold` s the blow
// stands still, `at` s until he is thrown (shotCut.js `_release` / `_letGo` do both).
import * as THREE from 'three';
import { ContactBody } from '../contact.js';
import { smoothstep } from '../../core/math.js';
import { CARRY, CODE, GRAIN } from '../cinematic/strokes.js';
import { K_SMOKE, clamp01, fin, hash } from './ink.js';
import { RAMP } from './letters.js';
import { forks, shards, strike, wedges } from './manga.js';
import { Needles } from './needles.js';

export const GREEN_HITS = Object.freeze({ a: 'crack, pause, burst', b: 'one cut per shot', c: 'straight through him', d: 'erupts out of his back' });
export const GREEN_DEFAULT = 'a';

// white-green only as it is born; then green, then deep green
const HOT = [2.7, 4.3, 3.0], LIT = [0.95, 3.6, 1.45], GREEN = [0.24, 2.5, 0.6], DEEP = [0.05, 1.05, 0.2], GLOW = [0.02, 1.25, 0.2], RAZOR = [1.7, 2.6, 1.9];
const LIGHT = [0.3, 1.25, 0.46];
const FLOOR = 0.17; // m: under it a line is lost in the ground's print
const NODES = 190, LINES = 14, NEEDLES = 40, RAYS = 12, SPLIT = 12;
const BENT = 0.07; // s: the steel is home in him by then
const STAYS = 0.1; // (b) s a cut is seen: two or three of them at once, never a cage of them
const DIP = 0.25; // (c) m behind him where the floor begins to split
const SPEED = 78; // (c) m/s the strike goes
const CLEAR = 0.45; // (c) m behind him that it is first seen: nearer, it is the sword that has grown
const DART = 3.2; // (c) m of it seen at once
const LAG = 0.1; // (c) s after it that the floor breaks: first the one, then the other, never both side by side
const BURST = { len: [2, 2.8], r: [0.075, 0.1], n: [6, 9], wide: 0.75, star: [1.5, 2.1], blade: [2.3, 3.1], broad: [0.2, 0.28], floor: [2.4, 3.6] }; // (d) m the furthest of the shards flies, m half as broad, how many, by what he had stored; rad either way; m the star; m the longest of the blades out of his back, m half as broad; m of floor that breaks behind him

const NONE = Object.freeze({ x: 0, z: 0 });
const SIDE = 1.65; // rad either way of the strike: what goes out of him keeps to the side away from the hero
// the ways a crack runs down a body: runs of [capsule of ContactBody, from, to] (NaN: from where the cut is)
const RUNS = [
  [[0, NaN, 1], [1, 0, 1]],
  [[0, NaN, 0], [6, 0.05, 1], [7, 0, 0.96]],
  [[0, NaN, 0.05], [8, 0.05, 1], [9, 0, 0.96]],
  [[0, NaN, 0.9], [2, 0.1, 1], [3, 0, 1]],
  [[0, NaN, 0.9], [4, 0.1, 1], [5, 0, 1]],
];
// the wyrm (its hurt spheres, dragon.js _refreshHurt: head, neck, neck, neck, chest, waist, hips, four of the tail, two of each
// wing, four of each side's legs): the sphere each hangs on, so that a crack runs along its body and never through the air
const HANGS = [1, 2, 3, 4, 4, 4, 5, 6, 7, 8, 9, 4, 11, 4, 13, 4, 15, 6, 17, 4, 19, 6, 21];
// (b) the cuts, one after the other: rad off square to the strike (none lies along the line from the hero to him, and none anywhere
// near the way of the one before it), how far up his trunk, of its radius to the side
const SLASHES = [[-0.5, 0.7, 0.1], [0.75, 0.45, -0.2], [-1, 0.85, 0.15], [0.2, 0.55, 0], [1.05, 0.7, -0.15], [-0.3, 0.35, 0.2], [0.55, 0.9, 0], [-0.8, 0.6, -0.2], [0.05, 0.75, 0.2], [0.95, 0.4, 0.1], [-0.6, 0.65, -0.1], [0.4, 0.8, 0.15], [-0.95, 0.5, 0], [0.7, 0.6, 0]];

export class Green {
  constructor(fx) {
    this.fx = fx;
    this.game = fx.game;
    this.body = new ContactBody(THREE, 48);
    this.on = false;
    this.style = GREEN_DEFAULT;
    this.t = 0; // s since the blow
    this.hold = 0;
    this.at = 0;
    this.end = 0;
    this.k = 0.2;
    this.level = 1;
    this.n = 1;
    this.let = false; // he has been thrown
    this.say = null; // (name, x, z, k): a sound (shotCut.js)
    this.boss = null;
    this.g = { x: 0, y: 1, z: 0, dx: 0, dz: 1, phi: 0, u0: 0.6, seed: 0, L: 6, fx: 0, fz: 0, ox: 0, oy: 0, oz: 0, v: 90, ran: 0, bolt: -1 };
    // (a) the cracks: a point of his body each, and the one it comes from; the light out of them
    this.nodes = Array.from({ length: NODES }, () => ({ cap: 0, u: 0, ox: 0, oy: 0, s: 0, from: -1, w: 1 }));
    this.nn = 0;
    this.reach = 1; // m from the cut to the furthest of them
    this.rays = Array.from({ length: RAYS }, () => ({ node: 0, a: 0, l: 1, at: 0, seed: 0 }));
    this.rn = 0;
    this.needles = new Needles(fx.pen, NEEDLES, { hot: HOT, lit: GREEN, deep: DEEP, glow: GLOW });
    // (b) the cuts: where on him, which way over the picture (rad), how long either side
    this.cuts = Array.from({ length: LINES }, () => ({ cap: 0, u: 0.5, ox: 0, a: 0, l: 1.4, at: 0, w: 0.06, on: false, last: false, lit: false }));
    this.cn = 0;
    this.fault = []; // (c) the crack in the floor, piece by piece, and what it throws up (`_fault`)
    this.plumes = [];
    this.struck = 0; // (b) the cuts he has taken; `final`: the last of them (shotCut.js `_held`)
    this.final = false;
    this.lit = { s0: 0, k: 0 }; // (d, e) what of the steel still has it (`_steel`)
    this.had = 0; // how big the flame on it was
    this.set = true; // the wound is where the steel is
    this.near = []; // the wyrm: its spheres, the one that was cut first, then the nearest to it
    this._o = { x: 0, y: 0, z: 0 };
    this._q = { x: 0, y: 0, z: 0 };
    this._v = { x: 0, y: 0, z: 0 };
    this._c = { x: 0, y: 0, z: 0 };
  }

  clear() {
    this.let = true;
    this._holds(0);
    this.on = false;
    this.boss = null;
    this.needles.clear();
    this.lit.k = 0;
  }

  /** Time to throw him. */
  get due() {
    return !this.on || this.t >= this.at;
  }

  /** His body as it is drawn now. */
  _read() {
    const d = this.boss, B = this.body;
    if (!d) return false;
    if (B.fromRig(d.rig, d.drawScale || 1)) return true;
    if (!B.fromSpheres(d.hurtSpheres)) return false;
    // (its spheres, each joined to the one it hangs on: `u` 0..1 runs from the one to the other)
    for (let i = 0; i < B.n; i++) B.b[i].copy(B.a[Math.min(B.n - 1, HANGS[i] ?? i)]);
    return true;
  }

  /** The point `u` along capsule `cap`, (ox, oy) of its radius off over the picture, on the side of him that is seen. */
  _on(cap, u, ox, oy, out) {
    const B = this.body, i = Math.min(B.n - 1, cap), a = B.a[i], b = B.b[i], r = B.r[i], P = this.fx.pen, A = P.axes();
    out.x = a.x + (b.x - a.x) * u + (A.rx * ox + A.ux * oy) * r;
    out.y = a.y + (b.y - a.y) * u + (A.ry * ox + A.uy * oy) * r;
    out.z = a.z + (b.z - a.z) * u + (A.rz * ox + A.uz * oy) * r;
    return this._fore(out, r + 0.3);
  }

  /** `o`, toward the camera: `m` m, and clear of the whole of a wyrm. */
  _fore(o, m = 0) {
    const P = this.fx.pen, C = P.cam(o.x, o.y, o.z, this.body.spheres ? Math.max(m, P.clear(this.boss.hurtSpheres, o.x, o.y, o.z)) : m);
    o.x = C.x;
    o.y = C.y;
    o.z = C.z;
    return o;
  }

  /** `o`, that much nearer to the camera that a line through it, `l` m either way along (vx, vy, vz), has no end in the wyrm. */
  _over(o, vx, vy, vz, l) {
    const P = this.fx.pen, H = this.boss.hurtSpheres;
    let m = 0;
    for (let i = -2; i <= 2; i++) m = Math.max(m, P.clear(H, o.x + (vx * l * i) / 2, o.y + (vy * l * i) / 2, o.z + (vz * l * i) / 2));
    return m > 0 ? this._fore(o, m + 0.1) : o;
  }

  /** The wyrm has been cut at `g`: its spheres, the nearest first. */
  _beast() {
    const B = this.body, gap = (i) => B.a[i].distanceTo(this.g) - B.r[i];
    this.near = Array.from({ length: B.n }, (_, i) => i).sort((i, j) => gap(i) - gap(j));
  }

  /** A unit vector of the picture's plane at `a` rad (0 right, up positive). */
  _way(a, out = this._v) {
    const A = this.fx.pen.axes(), c = Math.cos(a), s = Math.sin(a);
    out.x = A.rx * c + A.ux * s;
    out.y = A.ry * c + A.uy * s;
    out.z = A.rz * c + A.uz * s;
    return out;
  }

  /** He shudders where he is drawn, for `sec` s of the freeze, along (x, z). */
  _shake(sec, amp, x, z) {
    this.boss?.shudder?.(sec, amp, x, z);
  }

  /** He is jolted where he stands (drawn only: duelist/react.js): to the hero's right (`side` 1) or left (-1) with the blow, `limb` what of
   *  him it struck, `fold` 0..1 bent round it. */
  _jolt(side, k, limb = null, fold = 0) {
    const g = this.g;
    this.boss?.hitReact?.hit?.({ k, part: 'body', point: null, cut: { x: -g.dz * side, z: g.dx * side }, dir: { x: g.dx, z: g.dz }, thrust: fold, heavy: false, crit: false, reel: 0, skid: 0, moved: NONE, limb });
  }

  /** ... and he is bent back over it, `k` 0..1, trembling, his jolts going on while the world stands still; till he is thrown. */
  _holds(k) {
    const H = this.boss?.hitReact;
    if (!H) return;
    H.quick = this.let ? 0 : 1;
    H.strain = this.let ? 0 : clamp01(k);
  }

  /** The strike's way on the picture: rad (0 to the right, up positive). */
  _aim() {
    return this.fx.way(this.g.dx, 0, this.g.dz).phi;
  }

  /** Where he was cut, on him as he is drawn now. */
  _cut(out) {
    if (!this.body.spheres) return this._on(0, this.g.u0, 0, 0, out);
    // (d: it goes with what was cut, that no light is left hanging where its head has been)
    const g = this.g, h = this.style === 'd' ? this.body.a[this.near[0]] : null;
    if (h) {
      this._c.x = h.x + g.hx;
      this._c.y = h.y + g.hy;
      this._c.z = h.z + g.hz;
    }
    const C = h ? this._fore(this._c, 0.7) : this._at(0.7);
    out.x = C.x;
    out.y = C.y;
    out.z = C.z;
    return out;
  }

  /** The skin of his back there: where what goes through him comes out. (the wyrm: the cut; its body is everywhere behind that) */
  _back(out) {
    if (this.body.spheres) return this._cut(out);
    const a = this.body.a[0], b = this.body.b[0], g = this.g, u = g.u0, r = this.body.r[0];
    out.x = a.x + (b.x - a.x) * u + g.dx * r;
    out.y = a.y + (b.y - a.y) * u;
    out.z = a.z + (b.z - a.z) * u + g.dz * r;
    return out;
  }

  /**
   * The blow has landed on `d` at (x, y, z), him standing (dx, dz) from the hero, the steel going (sx, sy, sz) unit there;
   * `level` 1..5, `n` shots' worth.
   */
  start(style, d, x, y, z, dx, dz, sx, sy, sz, level, n) {
    const g = this.g, P = this.fx.pen;
    this.style = GREEN_HITS[style] ? style : GREEN_DEFAULT;
    if (this.boss) this.clear();
    this.boss = d;
    this.let = false;
    this.t = 0;
    this.hold = this.at = 0;
    this.needles.clear();
    if (!(this.on = this._read())) return;
    this.level = level;
    this.n = Math.max(1, n);
    const k = (this.k = level / 5);
    g.x = x;
    g.y = y;
    g.z = z;
    g.dx = dx;
    g.dz = dz;
    g.phi = this.fx.way(sx, sy, sz, 0).phi;
    g.seed = P.rand(0, 900);
    g.ran = 0;
    g.bolt = -1;
    this.nn = this.cn = this.rn = this.struck = 0;
    this.final = false;
    this.lit.k = 0;
    this.had = this.game.shotCut?.power?.k ?? 0;
    // where on him: how far up his trunk the cut is
    const beast = this.body.spheres;
    if (beast) {
      this._beast();
      const h = this.body.a[this.near[0]];
      g.hx = x - h.x;
      g.hy = y - h.y;
      g.hz = z - h.z;
    }
    const a = this.body.a[0], b = this.body.b[0], l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 + (b.z - a.z) ** 2 || 1;
    g.u0 = beast ? 0 : Math.min(0.85, Math.max(0.25, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y) + (z - a.z) * (b.z - a.z)) / l2));
    if (this.style !== 'd') this._meets();
    if (this.style === 'a') {
      this.hold = 0.34 + 0.12 * k;
      this.at = this.hold - 0.02;
      this.end = this.at + 0.2;
      this._crack();
      this.say?.('crack', x, z, k);
    } else if (this.style === 'b') {
      this.hold = 0.09;
      this._lay(Math.min(LINES, this.n));
      this.end = this.at + 0.25;
    } else if (this.style === 'c') {
      // (the wyrm: as much of it as there is behind the cut)
      g.L = beast ? Math.min(6 + 2 * level, Math.max(5, ...this.near.map((i) => (this.body.a[i].x - x) * dx + (this.body.a[i].z - z) * dz + this.body.r[i]))) : 4.5 + 1.5 * level;
      g.v = beast ? (g.L + 1.5) / 0.07 : SPEED;
      // (he is thrown a breath after it has gone all its way)
      this.hold = BENT + g.L / g.v + 0.14 + 0.05 * k;
      this.at = this.hold - 0.02;
      g.ox = g.oy = g.oz = NaN; // (where it leaves him: once he is bent)
      if (beast) {
        g.fx = x;
        g.fz = z;
      } else this._fault(g.L);
      this.end = this.at + 0.65 + 0.4 * k;
      this.say?.('pierce', x, z, k);
    } else {
      // (as long as the eye needs to see it, no longer)
      this.at = 0.075 + 0.03 * k;
      this.hold = this.at + 0.02;
      this.end = this.at + 0.3;
      this.set = false; // (`_seats`)
      this.tip = NaN;
      g.L = BURST.len[0] + (BURST.len[1] - BURST.len[0]) * k;
      this._shake(0.1, 0.14, dx, dz);
      this._jolt(1, 2.2, null, 1);
      this.game.shake?.(0.35 + 0.4 * k);
      this.say?.('pierce', x, z, k);
      this.say?.('release', x, z, k);
    }
  }

  /** It goes in: bits of light struck off him, to both sides and on past him, none back at the hero. */
  _meets() {
    const P = this.fx.pen, g = this.g, k = this.k, o = this._cut(this._o), N = P.side(g.dx, 0, g.dz), nx = N.x, ny = N.y, nz = N.z;
    for (let i = 0, n = Math.round(10 + 10 * k); i < n; i++) {
      const s = i & 1 ? 1 : -1, sp = P.rand(3, 13), on = P.rand(0.1, 0.9) * sp;
      this.fx.bit(o.x, o.y, o.z, nx * sp * s * 0.8 + g.dx * on, ny * sp * s * 0.8 + P.rand(0, 2), nz * sp * s * 0.8 + g.dz * on, P.rand(0.2, 0.5), i % 4 ? RAMP.green : RAMP.white, P.rand(3.5, 7), -10, 3, 1);
    }
    P.light(o.x, o.y + 0.3, o.z, LIGHT, 1.8 + 1.2 * k, 4, 0.1, 0.08);
  }

  /** The light of it on him, held for this frame: he stands out in it. */
  _lit(k) {
    const o = this._mid(this._o);
    this.fx.pen.light(o.x, o.y + 0.45, o.z, LIGHT, k, this.body.spheres ? 5 : 3.4, 0.03, 0.02);
  }

  /** Out of his back, along the strike: a spray of its letters, thick in the middle, with some of his own, and the dust of the
   *  floor under it. */
  _spill(n, k) {
    const F = this.fx, P = F.pen, g = this.g, o = this._back(this._o), shed = this.game.fx?.shed, sx = -g.dz, sz = g.dx;
    for (let i = 0; i < n; i++) {
      // (none of it slower than he goes himself: it is always out ahead of him)
      const a = (P.rand(-1, 1) + P.rand(-1, 1)) * 0.3, sp = P.rand(15, 31) * (0.75 + 0.35 * k) * (1 - 0.5 * Math.abs(a)), c = Math.cos(a) * sp, e = Math.sin(a) * sp, w = P.rand(-0.16, 0.16);
      F.bit(o.x + sx * w, o.y + P.rand(-0.22, 0.2), o.z + sz * w, g.dx * c + sx * e, P.rand(-0.5, 4.5), g.dz * c + sz * e, P.rand(0.3, 0.85), i % 6 ? RAMP.green : RAMP.white, 1.7, -12, 3, 1);
    }
    if (this.boss.shed) shed?.burst?.(o.x, o.y, o.z, g.dx, g.dz, Math.round(8 + 16 * k), this.boss.shed);
    P.light(o.x + g.dx * 0.9, o.y + 0.2, o.z + g.dz * 0.9, LIGHT, 2.4 + 2 * k, 4.5 + 1.5 * k, 0.16, 0.14);
    this._gust(0.5 + 0.7 * k);
  }

  // ---------------------------------------------------------------- (a) the cracks
  _node(cap, u, ox, oy, s, from, w) {
    if (this.nn >= NODES) return from;
    const n = this.nodes[this.nn];
    n.cap = cap;
    n.u = u;
    n.ox = ox;
    n.oy = oy;
    n.s = s;
    n.from = from;
    n.w = w;
    if (s > this.reach) this.reach = s;
    return this.nn++;
  }

  /** The tree of them, from the cut: up to his head, down both legs, out along both arms as he holds more. */
  _crack() {
    const P = this.fx.pen, B = this.body, g = this.g, k = this.k, R = (a, b) => P.rand(a, b);
    this.nn = 0;
    this.reach = 0.1;
    const root = this._node(0, g.u0, 0, 0, 0, -1, 1.3);
    const run = (from, cap, u0, u1, s0, w) => {
      const i = Math.min(B.n - 1, cap), a = B.a[i], b = B.b[i], len = Math.max(0.08, a.distanceTo(b) * Math.abs(u1 - u0)), m = Math.max(1, Math.round(len / (B.spheres ? 0.6 : 0.17)));
      // (a wyrm's wing arm or leg is far thinner than the sphere that takes the blows for it: inside it, and hardly a twig)
      const lean = B.spheres ? (i > 10 ? 0.26 : 0.7) : 1;
      let at = from, s = s0, side = P.r() < 0.5 ? -1 : 1;
      for (let j = 1; j <= m; j++) {
        const u = u0 + ((u1 - u0) * j) / m;
        side = -side;
        const ox = side * R(0.15, B.r[i] < 0.13 ? 0.85 : 0.7) * lean, oy = R(-0.25, 0.25) * lean;
        s += (len / m) * 1.15;
        at = this._node(i, u, ox, oy, s, at, w * (1 - (0.35 * j) / m));
        // a twig, out to the edge of him
        if (P.r() < (0.35 + 0.2 * k) * lean) this._node(i, u + R(-0.1, 0.12), (Math.sign(ox) || 1) * R(0.9, 1.2) * lean, oy + R(-0.8, 0.8) * lean, s + 0.12, at, 0.6 * w);
      }
      return [at, s];
    };
    if (B.spheres) {
      // (the wyrm: from where it was cut, along its body, every way there is, the further the more he had stored)
      const seen = new Set([this.near[0]]), todo = [[this.near[0], root, 0, 1.7]], most = 5 + Math.round(9 * k);
      while (todo.length && seen.size < most) {
        const [i, from, s, w] = todo.shift();
        for (let j = 0; j < B.n && seen.size < most; j++) {
          const down = HANGS[j] === i, up = HANGS[i] === j;
          if (seen.has(j) || !(down || up)) continue;
          seen.add(j);
          const [at, e] = down ? run(from, j, 1, 0, s, w) : run(from, i, 0, 1, s, w);
          todo.push([j, at, e, w * 0.9]);
        }
      }
    } else {
      // (his trunk and legs first; the arms with more of it)
      const runs = this.level >= 3 || this.style === 'd' ? 5 : this.level >= 2 ? 3 : 2;
      for (let i = 0; i < runs; i++) {
        let at = root, s = 0;
        for (const [cap, a, b] of RUNS[i]) [at, s] = run(at, cap, Number.isNaN(a) ? g.u0 : a, b, s, cap === 0 ? 1.15 : 0.95);
      }
    }
    // the light that comes out of them, wherever they have opened him: on the side away from the hero, the way it will all go
    this.rn = Math.min(RAYS, 3 + 2 * this.level);
    for (let i = 0; i < this.rn; i++) {
      const r = this.rays[i], f = ((i * 0.618 + 0.31) % 1) * 2 - 1; // (one here, the next there)
      r.a = f * SIDE + R(-0.12, 0.12);
      r.l = (0.6 + 1.1 * k) * (1 - 0.45 * Math.abs(f)) * R(0.8, 1.2) * (B.spheres ? 1.7 : 1);
      r.node = 1 + Math.floor(R(0, 0.999) * (this.nn - 1));
      r.at = 0.3 + 0.55 * (i / this.rn); // (of the hold)
      r.seed = R(0, 900);
    }
  }

  _cracks(t) {
    // all through him, to his hands and feet, white where they run, each knot of it a jerk of his; then nothing moves but the light: it
    // grows in them, and out of them, and bends him back over it, till all of them are white at once and it lets go
    const P = this.fx.pen, U = t / Math.max(0.05, this.at), F = this.reach * (0.12 + 0.95 * clamp01(U / 0.46) ** 1.2), go = clamp01((t - this.at) / 0.16), grown = smoothstep(0.5, 0.86, U), swell = smoothstep(0.84, 0.93, U) * (1 - go), k = 1 - go * go, o = this._o, q = this._q, w = 1 + 0.25 * grown + 0.3 * swell;
    if (k <= 0) return;
    if (go <= 0) {
      this._lit((0.9 + 0.8 * clamp01(2 * U) + 0.8 * grown + 1.4 * swell) * (0.7 + 0.5 * this.k));
      this._holds(0.5 * smoothstep(0.04, 0.42, U) + 0.2 * grown + 0.3 * swell);
      for (; this.struck < 3 && U > 0.08 + 0.15 * this.struck; this.struck++) this._jolt(this.struck & 1 ? -1 : 1, 1.3, ['armL', 'armR', 'head'][this.struck]);
    }
    for (let i = 1; i < this.nn; i++) {
      const n = this.nodes[i], f = this.nodes[n.from];
      if (!f || f.s >= F) continue;
      const e = Math.min(1, (F - f.s) / Math.max(0.02, n.s - f.s)), hot = Math.max(swell, 1 - clamp01((F - n.s) / 0.3));
      this._on(f.cap, f.u, f.ox, f.oy, o);
      this._on(n.cap, n.u, n.ox, n.oy, q);
      P.line(o.x, o.y, o.z, o.x + (q.x - o.x) * e, o.y + (q.y - o.y) * e, o.z + (q.z - o.z) * e, 0.07 * n.w * w, k, 2, 0.7 + 0.5 * swell, hot > 0.55 ? HOT : grown > 0.35 ? LIT : GREEN, GLOW);
    }
    if (go > 0) return;
    const aim = this._aim();
    for (let i = 0; i < this.rn; i++) {
      const r = this.rays[i], u = clamp01((U - 0.42 - 0.5 * r.at) / 0.3);
      if (u <= 0.02) continue;
      const n = this.nodes[r.node], fl = 0.85 + 0.3 * hash(r.seed + Math.floor(t * 40)), l = r.l * (0.25 + 0.75 * Math.sqrt(u)) * fl, w = this._way(aim + r.a);
      this._on(n.cap, n.u, n.ox, n.oy, o);
      P.line(o.x + w.x * l, o.y + w.y * l, o.z + w.z * l, o.x, o.y, o.z, 0.05, 0.55 + 0.45 * u, 1, 0.5, u > 0.7 ? HOT : GREEN, GLOW);
    }
  }

  /** All of it out of his back at once: a few long needles, thick where they stand in him, each well apart from the next, a long one
   *  and then a short one, the longest straight behind him; and he goes with them. */
  _blow() {
    const P = this.fx.pen, g = this.g, k = this.k, o = this._back(this._o), big = this.body.spheres ? 1.5 : 1, n = 5 + 2 * Math.round(2 * k), x = o.x, y = o.y, z = o.z;
    for (let i = 0; i < n; i++) {
      const f = (i / (n - 1)) * 2 - 1, long = (i + (n >> 1)) & 1 ? 0.55 : 1, a = f * 0.66 + P.rand(-0.035, 0.035), up = P.rand(-0.08, 0.26), c = Math.cos(a), e = Math.sin(a), l = 1 / Math.hypot(1, up), w = 0.16 * f;
      this.needles.spike(x - g.dz * w - g.dx * 0.12, y + 0.1 * f * (i & 1 ? 1 : -1), z + g.dx * w - g.dz * 0.12, (g.dx * c - g.dz * e) * l, up * l, (g.dz * c + g.dx * e) * l, (2.3 + 2.9 * k) * (1 - 0.42 * Math.abs(f)) * long * P.rand(0.9, 1.1) * big, 0.34 + 0.1 * long, 0.085 * (1 - 0.3 * Math.abs(f)) * (0.6 + 0.4 * long));
    }
    this._spill(Math.round(16 + 24 * k), k);
  }

  /** The middle of him, before the camera. */
  _mid(out) {
    return this.body.spheres ? this._on(this.near[0], 0, 0, 0, out) : this._on(0, 0.6, 0, 0, out);
  }

  /** Where he was cut, `m` m before the camera. */
  _at(m) {
    const o = this._c;
    o.x = this.g.x;
    o.y = this.g.y;
    o.z = this.g.z;
    return this._fore(o, m);
  }

  /** The dust off the floor where he stands (the wyrm: under the cut), driven away from the hero. */
  _gust(k) {
    const g = this.g, at = this.body.spheres ? g : this.boss.position;
    this.fx.fan(at.x, at.z, g.dx, g.dz, k);
  }

  // ---------------------------------------------------------------- (b) a cut a shot
  /** The cuts he has coming, one for every shot. The hero's own blade is through him and away before the first of them shows; then
   *  faster and faster; a breath; and the last, the greatest, the way his blade went. */
  _lay(m) {
    const P = this.fx.pen, g = this.g, k = this.k, wyrm = this.body.spheres, big = wyrm ? 1.7 : 1, aim = this._aim(), square = aim + Math.PI / 2;
    let at = 0.13;
    this.cn = m;
    for (let i = 0; i < m; i++) {
      const c = this.cuts[i], last = i === m - 1, q = SLASHES[i % SLASHES.length];
      if (last && i) at += 0.1;
      c.on = true;
      c.lit = false;
      c.last = last;
      c.at = at;
      at += Math.max(0.034, 0.062 * 0.9 ** i);
      c.a = last ? (Math.abs(Math.cos(g.phi - aim)) < 0.55 ? g.phi : square + 0.45) : square + q[0] + P.rand(-0.08, 0.08) + (i & 1 ? Math.PI : 0);
      c.cap = wyrm ? this.near[last ? 0 : i % 4] ?? 0 : 0;
      c.u = wyrm ? (last ? 0 : P.rand(0, 0.45)) : last ? 0.6 : q[1];
      c.ox = last ? 0 : q[2] * (wyrm ? 3 : 1);
      c.l = (last ? 1.2 + 0.25 * k : P.rand(1, 1.25)) * big;
      c.w = (last ? 0.09 : 0.06) * (wyrm ? 1.5 : 1);
    }
    this.at = this.cuts[m - 1].at + 0.06;
  }

  _cuts(t) {
    const F = this.fx, P = F.pen, g = this.g, o = this._o;
    let lit = 0;
    for (let i = 0; i < this.cn; i++) {
      const c = this.cuts[i], s = t - c.at, T = c.last ? 0.13 : STAYS;
      if (!c.on || s < 0) continue;
      const w = this._way(c.a), vx = w.x, vy = w.y, vz = w.z;
      this._on(c.cap, c.u, c.ox, 0, o);
      if (this.body.spheres) {
        // (the wyrm: the whole of it, from end to end, before the body)
        const C = P.cam(o.x, o.y, o.z, this._proud(o.x - vx * c.l, o.y - vy * c.l, o.z - vz * c.l, o.x + vx * c.l, o.y + vy * c.l, o.z + vz * c.l));
        o.x = C.x;
        o.y = C.y;
        o.z = C.z;
      }
      if (s >= T) {
        // (it stands open on him, no longer than he is broad, till the last of them: how many there are is how many shots he sent;
        // then all of them are white at once, and gone)
        const f = t - this.cuts[this.cn - 1].at, l = this.body.spheres ? 0.85 : 0.3, v = f > 0 ? 1 - f / 0.12 : 1;
        if (v <= 0) c.on = false;
        else P.line(o.x - vx * l, o.y - vy * l, o.z - vz * l, o.x + vx * l, o.y + vy * l, o.z + vz * l, 0.05 * (this.body.spheres ? 1.6 : 1), v, 3, 0.55, f > 0 ? HOT : GREEN, GLOW);
        continue;
      }
      // (never over the hero)
      const la = Math.min(c.l, F._clear(o.x, o.y, o.z, -vx, -vy, -vz) - 0.35), lb = Math.min(c.l, F._clear(o.x, o.y, o.z, vx, vy, vz) - 0.35);
      if (!c.lit) {
        // it is there: he is knocked the way it goes, and it carries something of him with it
        c.lit = true;
        this.struck++;
        if (c.last) this.final = true;
        else this.say?.('cutMore', o.x, o.z, 0);
        this._shake(0.05, c.last ? 0.12 : 0.07, vx, vz);
        this._jolt(i & 1 ? 1 : -1, c.last ? 2.4 : 1.7, c.u > 0.78 ? 'head' : c.u < 0.42 ? (i & 1 ? 'legL' : 'legR') : null);
        for (let j = 0, n = c.last ? 18 : 6; j < n; j++) {
          const sp = P.rand(7, 19) * (c.last ? 1.3 : 1), q = P.rand(0, 0.8) * lb, e = P.rand(-0.16, 0.16) * sp;
          F.bit(o.x + vx * q, o.y + vy * q, o.z + vz * q, vx * sp + g.dx * (3 + e), vy * sp + P.rand(-0.5, 2), vz * sp + g.dz * (3 + e), P.rand(0.16, 0.4), j % 3 ? RAMP.green : RAMP.white, 4, -10, 3, 1);
        }
      }
      lit = Math.max(lit, 1 - s / 0.08);
      // across him in two pictures, white; then a hair of it, and its tail runs up after its head
      const u = s / T, go = 1 - (1 - Math.min(1, (s + 1 / 60) / 0.034)) ** 2, q = smoothstep(0.35, 1, u), b = -la + (la + lb) * go, a = -la + (la + 0.8 * lb) * q, hot = s < 0.045;
      if (b - a > 0.1) P.line(o.x + vx * a, o.y + vy * a, o.z + vz * a, o.x + vx * b, o.y + vy * b, o.z + vz * b, c.w * (hot ? 1.2 : 0.7) * (1 - 0.4 * u), 1 - 0.35 * u, 3, hot ? 0.5 : 0.4, hot ? HOT : LIT, GLOW);
    }
    if (!this.let) {
      this._lit((0.5 + 1.7 * Math.max(0, lit)) * (0.7 + 0.5 * this.k));
      this._holds(this.struck ? 0.15 + 0.6 * (this.struck / this.cn) : 0);
    }
  }

  // ---------------------------------------------------------------- (c) straight through him
  _through(t) {
    // in where he was cut, out of his back and away low over the floor: a dart of it, seen to go; the floor breaks open under it as
    // it passes, and the light stands in the crack until it opens him
    const P = this.fx.pen, g = this.g, k = this.k, beast = this.body.spheres, T = t - BENT + 0.02, o = this._o;
    if (T < 0) return;
    if (Number.isNaN(g.ox)) {
      // (from the skin of his back: he stands between it and the steel, or it would be a longer sword)
      this._back(o);
      g.ox = o.x;
      g.oy = o.y;
      g.oz = o.z;
      if (!beast) {
        g.fx = this.boss.position.x;
        g.fz = this.boss.position.z;
        this._bursts(o, k);
        this._jolt(1, 1.5);
      }
      this._shake(0.12, 0.1, g.dx, g.dz);
      this.game.shake?.(0.35 + 0.3 * k);
    }
    const run = g.v * T;
    if (beast) {
      const off = smoothstep(this.at, this.at + 0.08, t), all = g.L + 1.5, a = all * off, b = Math.min(all, run);
      if (b - a > 0.2) this._razor(g.ox + g.dx * a, g.oy, g.oz + g.dz * a, g.ox + g.dx * b, g.oy, g.oz + g.dz * b, 0.07, T < 0.06 ? 0.3 : 0.6, T < 0.06 ? RAZOR : GREEN);
      if (t >= this.at) this._split(t - this.at);
      else this._lit((1 + 1.6 * smoothstep(0, this.at, t)) * (0.7 + 0.5 * k));
      return;
    }
    // (nothing of it stays in the air: it would lie beside the crack in the floor, the one like the other)
    const all = g.L + DART, head = Math.min(all, run), tail = Math.min(all, Math.max(CLEAR, run - DART)), sink = (0.5 - g.oy) / all;
    const lay = (a, b, w, shape, veil, core, al = 1) => b - a > 0.15 && P.line(g.ox + g.dx * a, g.oy + sink * a, g.oz + g.dz * a, g.ox + g.dx * b, g.oy + sink * b, g.oz + g.dz * b, w, al, shape, veil, core, GLOW);
    lay(tail, head, 0.15 + 0.05 * k, 0, 0.45, RAZOR);
    if (run < all) P.light(g.ox + g.dx * head, 0.8, g.oz + g.dz * head, LIGHT, 2.6 + 1.4 * k, 4, 0.05, 0.05);
    if (T > LAG && !this.struck) {
      this.struck = 1;
      this._jolt(-1, 1.3, 'legL');
      this._shake(0.08, 0.07, g.dx, g.dz);
    }
    this._split(T - LAG);
    // where it went in and where it came out: light stands in him there, splinters of it, more as it is about to open him
    if (t < this.at) {
      const U = clamp01(t / this.at), m = 5 + Math.round(5 * U), tick = g.seed + 13.7 * Math.floor(t * 30), aim = this._aim();
      this._lit((0.9 + 1.7 * U * U) * (0.7 + 0.5 * k));
      this._holds(0.75 * smoothstep(0, 0.05, T) + 0.25 * U * U);
      this._cut(o);
      for (let i = 0; i < m; i++) {
        const a = aim + (((i + 0.5) / m) * 2 - 1) * SIDE + 0.4 * (hash(tick + i * 3.1) - 0.5), e = (0.2 + (0.4 + 0.6 * U) * hash(tick + i * 7.7) ** 2) * (0.8 + 0.4 * k), W = this._way(a);
        P.line(o.x + W.x * 0.05, o.y + W.y * 0.05, o.z + W.z * 0.05, o.x + W.x * e, o.y + W.y * e, o.z + W.z * e, 0.055, 1, 0, 0.4, i % 3 ? LIT : HOT, GLOW);
      }
    }
  }

  /** It comes out of his back: bits of it, close about its way, all of them off along it. */
  _bursts(o, k) {
    const P = this.fx.pen, g = this.g;
    for (let i = 0, n = Math.round(10 + 14 * k); i < n; i++) {
      const s = P.rand(5, 24), a = P.rand(-1, 1) * P.rand(0, 0.32), c = Math.cos(a) * s, e = Math.sin(a) * s;
      this.fx.bit(o.x, o.y, o.z, g.dx * c - g.dz * e, P.rand(-2.6, 3) * (1 - s / 40), g.dz * c + g.dx * e, P.rand(0.2, 0.6), i % 5 ? RAMP.green : RAMP.white, 2.2, -12, 3, 1);
    }
  }

  /** One straight line, a point at both ends (through the wyrm: before the whole of its body, both ends as far). */
  _razor(ax, ay, az, bx, by, bz, w, veil, core) {
    const P = this.fx.pen, m = this._proud(ax, ay, az, bx, by, bz), a = P.cam(ax, ay, az, m), x = a.x, y = a.y, z = a.z, b = P.cam(bx, by, bz, m);
    P.line(x, y, z, b.x, b.y, b.z, w * (m > 0 ? 1.8 : 1), 1, m > 0 ? 0 : 3, veil, core, GLOW);
  }

  /** m toward the camera until the whole of the line a -> b stands clear of the wyrm (0: a man). */
  _proud(ax, ay, az, bx, by, bz) {
    let m = 0;
    if (this.body.spheres) for (let f = 0; f <= 1; f += 0.1) m = Math.max(m, 0.8 + this.fx.pen.clear(this.boss.hurtSpheres, ax + (bx - ax) * f, ay + (by - ay) * f, az + (bz - az) * f));
    return m;
  }

  /** The way the floor will break behind him: one split from under him, straight on, as wide as his foot there and nothing at its
   *  end, its two lips never alike; short cracks off it; and here and there, never evenly, what is thrown up out of it. (s, w) m along
   *  the strike and to its side, (h, H) from its middle to the one lip at each end and (g, G) to the other, `at` m the strike has gone when it opens. */
  _fault(L) {
    const P = this.fx.pen, out = this.fault, up = this.plumes, k = this.k, R = (a, b) => P.rand(a, b), wide = (s) => (0.1 + 0.14 * k) * Math.max(0, 1 - s / L) ** 0.75 + 0.015;
    out.length = up.length = 0;
    const put = (s, w, S, W, at, h, H, main, g = h, G = H) => out.push({ s, w, S, W, at, h, H, g, G, main, seed: P.r() });
    let s = DIP, w = 0, h = 0.02, j = 0.02, n = 0;
    while (s < L - 0.05 && n < 44) {
      const S = Math.min(L, s + R(0.22, 0.75)), far = 1 - S / L, end = S >= L, W = end ? w : (n & 1 ? 1 : -1) * R(0.03, 0.17) * (0.4 + 0.6 * far), H = end ? 0 : wide(S) * R(0.45, 1.45), J = end ? 0 : wide(S) * R(0.45, 1.45);
      put(s, w, S, W, s, h, H, true, j, J);
      if (P.r() < 0.45 && S < L - 0.8) {
        // (off it and on with it: a stone's edge or two)
        const l = (0.45 + 1.1 * P.r() ** 1.5) * (0.7 + 0.5 * k) * (0.45 + 0.55 * far), m = Math.max(1, Math.round(l / 0.45));
        let a = (P.r() < 0.5 ? -1 : 1) * R(0.45, 1.05), x = S, y = W;
        for (let i = 0; i < m; i++) {
          a += R(-0.55, 0.55);
          const e = (l / m) * R(0.6, 1.4), X = x + Math.cos(a) * e, Y = y + Math.sin(a) * e;
          put(x, y, X, Y, S + (0.6 * l * i) / m, 0.045 * (1 - i / m), 0.045 * (1 - (i + 1) / m), false);
          x = X;
          y = Y;
        }
      }
      s = S;
      w = W;
      h = H;
      j = J;
      n++;
    }
    for (let q = DIP + R(0.1, 0.5); q < 0.94 * L; q += R(0.5, 1.6)) {
      const far = 1 - q / L;
      for (let i = 0, m = 1 + Math.floor(R(0, 2.99) * (0.4 + 0.6 * far)); i < m; i++) up.push({ s: q + R(-0.2, 0.24), w: R(-0.14, 0.14), h: (0.22 + 0.62 * far * (0.5 + 0.5 * k)) * R(0.45, 1.3), a: R(-0.55, 0.55), T: R(0.14, 0.27), b: R(0.05, 0.085), on: true });
    }
  }

  /** The crack's own way over the floor, in straight lengths of 1.6 m and more: `lay(x, z, dx, dz, len)` each. */
  scars(lay) {
    let a = this.fault[0];
    for (const c of this.fault) {
      if (!c.main || c.S - a.s < 1.6) continue; // (one off it; not long enough yet)
      this._down(a.s, a.w, this._o);
      this._down(c.S, c.W, this._q);
      const x = this._q.x - this._o.x, z = this._q.z - this._o.z, l = Math.hypot(x, z);
      lay(this._o.x, this._o.z, x / l, z / l, l);
      a = { s: c.S, w: c.W };
    }
  }

  /** The point `s` m along the strike from where he stood, `w` m to its side, on the floor (on the wyrm: `over` m before it). */
  _down(s, w, out, over = 0) {
    const g = this.g, beast = this.body.spheres;
    out.x = g.fx + g.dx * s - g.dz * w;
    out.y = beast ? g.y - (0.2 * s) / g.L : FLOOR;
    out.z = g.fz + g.dz * s + g.dx * w;
    return beast ? this._fore(out, over) : out;
  }

  /** The floor behind him breaks under it, `T` s ago: it opens as the strike goes over it, light and stones thrown up out of it; the
   *  light stands in it while he hangs there, and goes out from its thin end in once he is thrown. (The wyrm covers the floor behind
   *  it: it is the wyrm that is laid open, along the strike that went through it.) */
  _split(T) {
    const F = this.fx, P = F.pen, g = this.g, k = this.k, L = g.L, beast = this.body.spheres, keep = 0.45 + 0.35 * k, go = this.t - this.at, run = Math.min(L, T * g.v), nx = -g.dz, nz = g.dx, o = this._o, q = this._q;
    if (beast) {
      const over = this._proud(g.fx, g.y, g.fz, g.fx + g.dx * L, g.y - 0.2, g.fz + g.dz * L);
      for (let s = Math.ceil(g.ran / 0.25) * 0.25; s < run; s += 0.25) {
        const far = 1 - 0.5 * (s / L), e = P.r() < 0.5 ? -1 : 1, v = P.rand(1, 6);
        this._down(s, e * 0.2, o, over);
        F.bit(o.x, o.y, o.z, nx * e * v + g.dx * P.rand(-2, 4), P.rand(3, 8.5) * far, nz * e * v + g.dz * P.rand(-2, 4), P.rand(0.45, 0.9), Math.round(s * 4) % 3 === 0 ? RAMP.green : RAMP.dust, 0.8, -18, 1, 1);
        if (Math.round(s * 4) % 8 === 0) P.light(o.x, o.y, o.z, LIGHT, (1.5 + 0.9 * k) * far, 2.8, this.hold + 0.4 * keep, 0.35 * keep);
      }
      g.ran = Math.max(g.ran, run);
      this._wound(T, run, keep, over);
      return;
    }
    // (lying on the floor it is as wide as it is seen from here)
    const A = P.axes(), lies = (x, z) => {
      const l = Math.hypot(x, z) || 1;
      return Math.hypot((-z * A.rx + x * A.rz) / l, (-z * A.ux + x * A.uz) / l);
    };
    for (const c of this.fault) {
      const age = T - c.at / g.v, u = go > 0 ? go / (keep * (0.3 + 0.7 * (1 - c.at / L))) : 0;
      if (age <= 0 || u >= 1) continue;
      this._down(c.s, c.w, o);
      this._down(c.S, c.W, q);
      const hot = age < 0.05, v = 1 - smoothstep(0.1, 1, u), al = 0.25 + 0.75 * v, core = hot ? HOT : v < 0.4 ? DEEP : age < 0.16 && c.main ? LIT : GREEN;
      if (!c.main) {
        P.line(o.x, FLOOR, o.z, q.x, FLOOR, q.z, 0.05 * (0.6 + 0.4 * v), al, c.H > 0 ? 2 : 1, 0.4, core, GLOW);
        continue;
      }
      // its two lips, that part as it opens and close as it goes out; the light between them, down in it, a dim one
      const open = Math.min(1, 0.35 + age / 0.06) * (0.35 + 0.65 * v), ax = o.x, az = o.z, bx = q.x, bz = q.z, w = 0.42 * open * lies(bx - ax, bz - az), r = w * (c.h + c.g), R = w * (c.H + c.G), h = hot ? 2.2 : (0.95 + 0.5 * hash(c.seed * 90 + Math.floor(this.t * 12))) * (0.4 + 0.6 * v);
      if (Math.max(r, R) > 0.035) P.stroke(ax, FLOOR - 0.02, az, bx, FLOOR - 0.02, bz, r, R, h, h, CODE, GRAIN + CARRY, c.seed);
      P.line(ax + nx * c.h * open, FLOOR, az + nz * c.h * open, bx + nx * c.H * open, FLOOR, bz + nz * c.H * open, 0.05, al, 2, 0.35, core, GLOW);
      P.line(ax - nx * c.g * open, FLOOR, az - nz * c.g * open, bx - nx * c.G * open, FLOOR, bz - nz * c.G * open, 0.05, al, 2, 0.35, core, GLOW);
    }
    for (const p of this.plumes) {
      const age = T - p.s / g.v, u = age / p.T;
      if (age <= 0 || u >= 1) continue;
      this._down(p.s, p.w, o);
      if (p.on) {
        p.on = false;
        for (let i = 0, n = 2 + Math.round(3 * p.h); i < n; i++) {
          const e = P.rand(-1, 1);
          F.bit(o.x, 0.14, o.z, nx * e * 5 + g.dx * P.rand(-1, 6), P.rand(3, 7.5) * (0.5 + 0.5 * p.h), nz * e * 5 + g.dz * P.rand(-1, 6), P.rand(0.35, 0.8), i % 3 === 0 ? RAMP.green : RAMP.dust, 0.9, -17, 1, 1);
        }
        const j = p.w < 0 ? -1 : 1;
        P.blob(o.x, 0.25, o.z, nx * j * P.rand(1.2, 3.6) + g.dx * 2, P.rand(0.3, 1.2), nz * j * P.rand(1.2, 3.6) + g.dz * 2, P.rand(0.35, 0.65), 0.3, 0.55 + 0.5 * p.h, 0.42, 0, K_SMOKE, 3, 0.3);
        if (p.h > 0.7) P.light(o.x, 0.5, o.z, LIGHT, 1.1 + 0.8 * p.h, 2.6, this.hold + 0.3 * keep, 0.3 * keep);
      }
      // a tongue of it: up at once, then its foot leaves the floor and runs up after its tip
      const up = 1 - (1 - Math.min(1, (age + 1 / 60) / 0.05)) ** 2, foot = p.h * 0.85 * smoothstep(0.3, 1, u), top = p.h * up, lx = g.dx * 1.05 + nx * 0.5 * p.a, lz = g.dz * 1.05 + nz * 0.5 * p.a;
      if (top - foot > 0.06) P.line(o.x + lx * top, FLOOR + top, o.z + lz * top, o.x + lx * foot, FLOOR + foot, o.z + lz * foot, p.b * (1 - 0.5 * u), 1 - 0.3 * u, 1, 0.45, u < 0.35 ? HOT : LIT, GLOW);
    }
  }

  /** The wyrm laid open: light runs along the strike, and behind it two lips, each a hairline, part and close. */
  _wound(T, run, keep, over) {
    const P = this.fx.pen, L = this.g.L, o = this._o, q = this._q;
    if (run < L || T < L / this.g.v + 0.05) {
      this._down(Math.max(0, run - 2.6), 0, o, over);
      this._down(run, 0, q, over);
      P.line(o.x, o.y, o.z, q.x, q.y, q.z, 0.17, 1, 1, 0.6, RAZOR, GLOW);
    }
    const w = (s) => {
      const u = (T - s / this.g.v) / keep;
      return u <= 0 || u >= 1 ? 0 : (0.12 + 0.1 * this.k) * Math.sin(Math.PI * Math.min(1, (s / L) ** 0.62)) * Math.min(1, u * 12) * (1 - smoothstep(0.3, 1, u));
    };
    for (let i = 0; i < SPLIT; i++) {
      const s = (i / SPLIT) * L, S = Math.min(run, ((i + 1) / SPLIT) * L), u = (T - s / this.g.v) / keep, hot = T - s / this.g.v < 0.07;
      if (u <= 0 || u >= 1) continue;
      for (let e = -1; e <= 1; e += 2) {
        this._down(s, e * w(s), o, over);
        this._down(S, e * w(S), q, over);
        P.line(o.x, o.y, o.z, q.x, q.y, q.z, (hot ? 0.11 : 0.075) * (1 - 0.5 * u), 1 - 0.6 * u * u, 2, 0.8, hot ? HOT : GREEN, GLOW);
      }
    }
  }

  // ---------------------------------------------------------------- (d) poured into him, (e) punched through him
  /** How much of the steel still has the green in it: bright from `s0` (0 the hilt, 1 the point) on, `k` 0..1. What is drawn of it is drawn on the steel, and
   *  only ever within it (shotCut.js `bares`); the flame on his sword goes out with it. */
  _steel(s0, k) {
    const L = this.lit, W = this.game.shotCut?.power;
    L.s0 = clamp01(s0);
    L.k = clamp01(k);
    if (W) W.k = this.had * (1 - L.s0);
  }

  /** The wound is where the steel stands in him, once it has gone home: as high up his trunk as it passes him (drawn: what the fight hangs on is done). */
  _seats() {
    if (this.set) return;
    this.set = true;
    const S = this.game.shotCut?.seen, p = this.game.player?.position, g = this.g;
    if (S?.ok && p && !this.body.spheres) {
      const a = this.body.a[0], b = this.body.b[0], vx = S.bx - S.ax, vy = S.by - S.ay, vz = S.bz - S.az, l = vx * vx + vz * vz, s = l > 0.01 ? ((a.x - p.x - S.ax) * vx + (a.z - p.z - S.az) * vz) / l : 0.5;
      g.u0 = Math.min(0.85, Math.max(0.2, (p.y + S.ay + vy * Math.min(1.1, Math.max(0, s)) - a.y) / (b.y - a.y || 1)));
    }
    this._crack();
  }

  /** The veins of it in him, as far as `F` m from the wound: thin, `k` 0..1 bright; white where they run (or `white`, all of them), and gone again from the wound
   *  out up to `G` m. */
  _veins(F, G, k, w, white) {
    const P = this.fx.pen, o = this._o, q = this._q;
    for (let i = 1; i < this.nn; i++) {
      const n = this.nodes[i], f = this.nodes[n.from];
      if (!f || f.s >= F || n.s <= G) continue;
      const e = Math.min(1, (F - f.s) / Math.max(0.02, n.s - f.s)), hot = white || F - n.s < 0.16;
      if (!n.from && this.body.spheres) this._cut(o); // (the wyrm: from the cut itself)
      else this._on(f.cap, f.u, f.ox, f.oy, o);
      this._on(n.cap, n.u, n.ox, n.oy, q);
      P.line(o.x, o.y, o.z, o.x + (q.x - o.x) * e, o.y + (q.y - o.y) * e, o.z + (q.z - o.z) * e, w * n.w, k, 2, white ? 0.8 : 0.5, hot ? HOT : LIT, GLOW);
    }
  }

  /** The steel is through him, and in that very picture all of it goes: a hard star behind him, him dark before that, and a handful of thin shards driven out of his back. All
   *  of it is on the move from first to last, and none of it stands: they fly, and are spent two steps behind him; his letters go with them (`_sheds`), and he is thrown after.
   *  The sword empties, hilt to point; what is left in him crawls over him, and goes out. */
  _erupts(t) {
    const F = this.fx, P = F.pen, g = this.g, k = this.k, beast = this.body.spheres, go = t - this.at, B = BURST;
    this._seats();
    if (go < 0) {
      this._steel(clamp01(t / 0.07), 1);
      this._holds(1);
      this._lit(1.2 + 0.8 * k);
    }
    // (from where he stood, whatever becomes of him; the wyrm: before all of its body)
    if (!(this.tip > 0)) {
      this.tip = g.L;
      const o = this._heart(this._o);
      g.ox = o.x;
      g.oy = o.y;
      g.oz = o.z;
      g.m = beast ? this._proud(g.x, g.y, g.z, g.x + 2 * g.dx, g.y, g.z + 2 * g.dz) : 0;
      this._sheds();
      const f = beast ? g : this.boss.position;
      this.game.shotCut?.smash?.go(P, 'green', f.x, f.z, g.dx, g.dz, B.floor[0] + (B.floor[1] - B.floor[0]) * k, 0.45 + 0.55 * k, 0.95);
    }
    const m = g.m, C = m > 0 ? P.cam(g.ox, g.oy, g.oz, m) : null, x = C ? C.x : g.ox, y = C ? C.y : g.oy, z = C ? C.z : g.oz, near = Math.hypot(this.game.camera.position.x - g.ox, this.game.camera.position.y - g.oy, this.game.camera.position.z - g.oz) || 1, big = beast ? 1.4 * Math.max(0.2, 1 - m / near) : 1; // (that much nearer it would look that much larger)
    const back = beast ? 0 : 0.3 * big;
    strike(F, x + g.dx * back, y, z + g.dz * back, (B.star[0] + (B.star[1] - B.star[0]) * k) * big, 0, 0, 0, t < 0.07 ? t : 0.07 + 1.6 * (t - 0.07), g.seed, t < 0.025 ? 0.7 : 0.45, 13, 1, 'green', 0.05, 1.05);
    shards(F, x + g.dx * back, y, z + g.dz * back, g.dx, g.dz, g.L * big, (B.r[0] + (B.r[1] - B.r[0]) * k) * big, Math.round(B.n[0] + (B.n[1] - B.n[0]) * k), B.wide, t, g.seed, 'green');
    wedges(F, x + g.dx * back, y, z + g.dz * back, g.dx, 0, g.dz, (B.blade[0] + (B.blade[1] - B.blade[0]) * k) * big, (B.broad[0] + (B.broad[1] - B.broad[0]) * k) * big, 5, 0.7, t, g.seed + 3, 'green');
    if (t < 0.16) forks(F, x + g.dx * back, y, z + g.dz * back, -g.dx, -g.dz, 2, (0.9 + 0.6 * k) * big, t + g.seed, 1, 'green');
    // (and as he is thrown it still tears out of him)
    if (go > 0 && go < 0.2 && !beast) {
      const o = this._heart(this._q);
      forks(F, o.x, o.y, o.z, -g.dx, -g.dz, 3, 0.9 + 0.5 * k, t + g.seed, 1 - 3 * go, 'green');
    }
    // (in him: white all at once; then thinner and thinner, from the wound out)
    this._veins(this.reach + 1, go < 0 ? -1 : this.reach * 1.1 * clamp01((go - 0.12) / 0.16) - 0.01, 1, (0.06 + 0.02 * k) * (1 - 0.4 * clamp01(go / 0.2)), t < 0.07);
  }

  /** The middle of his trunk at the height of the cut (the wyrm: the cut). */
  _heart(out) {
    if (this.body.spheres) return this._cut(out);
    const a = this.body.a[0], b = this.body.b[0], u = this.g.u0;
    out.x = a.x + (b.x - a.x) * u;
    out.y = a.y + (b.y - a.y) * u;
    out.z = a.z + (b.z - a.z) * u;
    return out;
  }

  /** What it knocks out of the back of him: a handful of its letters, low and fast, and gone. */
  _sheds() {
    const F = this.fx, P = F.pen, g = this.g, k = this.k, o = this._back(this._o);
    for (let i = 0, n = Math.round(8 + 8 * k); i < n; i++) {
      const v = P.rand(9, 20), s = P.rand(-0.35, 0.35);
      F.bit(o.x, o.y + P.rand(-0.25, 0.25), o.z, (g.dx - g.dz * s) * v, P.rand(-0.5, 3.5), (g.dz + g.dx * s) * v, P.rand(0.22, 0.45), i % 4 ? RAMP.green : RAMP.white, 1.6, -12, 3, 1);
    }
  }

  // ---------------------------------------------------------------- every drawn frame
  draw(dt) {
    if (!this.on) return;
    const g = this.game, rt = g.hitstopTimer > 0 ? Math.max(dt, fin(g.realDt, dt) * fin(g.debugTimeScale, 1)) : dt;
    if (!this._read()) {
      this.clear();
      return;
    }
    // (the white of the blow goes out in real time: it would stand on all of him for as long as the freeze does)
    if (g.hitstopTimer > 0 && this.boss.flash > 0) this.boss.flash = Math.max(0, this.boss.flash - rt * (this.style === 'd' ? 28 : 9));
    const t = this.t;
    if (this.style === 'a') this._cracks(t);
    else if (this.style === 'b') this._cuts(t);
    else if (this.style === 'c') this._through(t);
    else this._erupts(t);
    this.needles.draw(rt, this.body.spheres ? this.boss.hurtSpheres : null, this.let && !this.body.spheres ? this._back(this._o) : null);
    this.t += rt;
    if (this.t > this.end && !this.needles.busy) this.clear();
  }

  /** He is thrown now (shotCut.js): what goes with it. */
  go() {
    this.let = true;
    this._holds(0);
    if (!this.on || !this._read()) return;
    if (this.style === 'a') this._blow();
    else if (this.style === 'd') {
      this.lit.k = 0;
      this.t = Math.max(this.t, this.at);
      this._gust(0.4 + 0.5 * this.k);
      this.game.shake?.(0.2 + 0.3 * this.k);
    } else this._spill(Math.round(16 + 26 * this.k), this.k);
  }
}
