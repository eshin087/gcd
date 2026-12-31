// What the blade against shots looks like (ADR-shot-cut). Records with a clock, drawn whole once a drawn
// frame (`draw(dt)`), every one of them starting at the blade or on what it struck:
//   slash   one line of the sword's light through the shot, whole while the hit-stop holds, then drawn off after
//           the blade; what the shot was made of thrown out along it (its halves: pieces.js)
//   clash   a heavy's edge on a shot: the shot stops dead on the steel, its own fire breaking over both sides of it as
//           a wave does; then it turns over, and the shot goes back with it
//   wake    what a struck shot tears out of the air behind it, in its own fire (the shot itself is the boss's own,
//           drawn by the code that always drew it)
//   burst   it lands on him: its own fire thrown on through him, and the floor behind him torn
//   blast   ... and out of the far side of him, in a sheaf of needles (needles.js)
//   green   the green let go, in the boss: four ways of it (green.js)
// (a beam against the blade: beamFx.js)
// Whose it is reads by colour: a shot burns in its owner's fire whatever becomes of it (cut, flying on, or going
// back at him); green-white is the hero's sword. Lines, spikes and torn fire, never rings, arrows or balls of light.
import { smoothstep } from '../../core/math.js';
import { JADE, K_FIRE, K_RED, K_SMOKE, K_STEEL, K_VOID, Pen, clamp01, hash } from './ink.js';
import { Green } from './green.js';
import { Letters, RAMP } from './letters.js';
import { LOOK } from './looks.js';
import { Needles } from './needles.js';
import { BODY, HEART, LOW, own } from './tone.js';

const GOLD = own([1.35, 0.85, 0.12], LOW), EMBER = [1.5, 0.45, 0.06], HOT = own([3.5, 3.0, 1.75], HEART), HOT_FIRE = [3.6, 2.4, 1.15], WARM = own([2.3, 1.6, 0.42], BODY), WARM_FIRE = [2.5, 1.15, 0.28];
const RED = [1.5, 0.1, 0.09], HOT_RED = [3.7, 1.7, 1.5], WARM_RED = [2.6, 0.42, 0.36];
const STONE = [0.62, 0.64, 0.7], HOT_STONE = [3.3, 3.3, 3.2], WARM_STONE = [1.8, 1.8, 1.85], L_STONE = [0.8, 0.84, 0.95];
const L_GOLD = own([1.0, 0.72, 0.3], BODY), L_FIRE = [1.0, 0.45, 0.14], L_RED = [1.0, 0.16, 0.13];
// whose it is: the letters it throws off, the light it casts, its lines (hot at the heart, `glow` round that)
const INKS = {
  [K_VOID]: { ramp: RAMP.gold, light: L_GOLD, hot: HOT, glow: GOLD },
  [K_FIRE]: { ramp: RAMP.fire, light: L_FIRE, hot: HOT_FIRE, glow: EMBER },
  [K_RED]: { ramp: RAMP.red, light: L_RED, hot: HOT_RED, glow: RED },
  [K_STEEL]: { ramp: RAMP.steel, light: L_STONE, hot: HOT_STONE, glow: STONE }, // (a blow of the sword's own air, a piece of the world: no fire in it)
};
const inkOf = (kind) => INKS[kind] ?? INKS[K_VOID];
// the line a cut leaves: white, a breath of the crystal's blue at its edge, greener the more green he holds
const ICE = [3.5, 4.1, 4.6], ICE_GLOW = [0.2, 0.7, 1.35];
const GAP = 0.4; // m: no line of a cut comes nearer to him than this, on the picture

export class Pool {
  constructor(n, make) {
    this.a = Array.from({ length: n }, make);
    this.i = 0;
  }
  next() {
    let o = this.a.find((x) => !x.on);
    if (!o) {
      o = this.a[this.i];
      this.i = (this.i + 1) % this.a.length;
    }
    o.on = true;
    o.t = 0;
    return o;
  }
  clear() {
    for (const o of this.a) o.on = false;
  }
}

export class ShotCutFx {
  constructor(game) {
    this.game = game;
    this.pen = new Pen(game);
    const V = () => ({ on: false, t: 0, x: 0, y: 0, z: 0 });
    this.letters = new Letters(this.pen);
    this.slashes = new Pool(16, () => ({ ...V(), vx: 1, vy: 0, vz: 0, alt: 0, L: 0.9, w: 0.08, T: 0.2, haze: 0.4, main: true }));
    this.lands = new Pool(10, () => ({ ...V(), dx: 0, dz: 1, k: 1, kind: K_VOID, seed: 0 }));
    this._o = { drag: 4, g: -9.8, wait: 0, bounce: 0, alpha: 1, fade: 0.3, len: 1, glyph: -1 };
    this._core = [...ICE];
    this._glow = [...ICE_GLOW];
    this.clashes = new Pool(6, () => ({ ...V(), tx: 0, ty: 0, tz: 1, vx: 1, vy: 0, vz: 0, k: 0, kind: K_VOID, size: 1, T: 0.3, free: 0.05, gone: false, left: 0, s: null, id: 0, ox: 0, oy: 0, oz: 0, seed: 0 }));
    this.trails = new Pool(16, () => ({ ...V(), s: null, id: 0, dx: 0, dy: 0, dz: 1, a: 0, head: 0, back: 0, w: 0.05, hang: 0.2, kind: K_VOID }));
    this.gold = new Needles(this.pen, 44, { hot: HOT, lit: WARM, deep: GOLD, glow: GOLD });
    this.fire = new Needles(this.pen, 30, { hot: HOT_FIRE, lit: WARM_FIRE, deep: EMBER, glow: EMBER });
    this.red = new Needles(this.pen, 24, { hot: HOT_RED, lit: WARM_RED, deep: RED, glow: RED });
    this.green = new Green(this);
    this.clock = 0;
    this.bare = 0; // 0..1: his sword is in something bright, and is drawn over that (beamFx.js `blade`)
    this._w = { x: 1, y: 0, z: 0, phi: 0, vx: 1, vy: 0, vz: 0, alt: 0, seen: 1 };
  }

  clear() {
    this.bare = 0;
    this.pen.inks?.clear();
    this.letters.clear();
    this.slashes.clear();
    this.lands.clear();
    this.clashes.clear();
    this.trails.clear();
    this.gold.clear();
    this.fire.clear();
    this.red.clear();
    this.green.clear();
  }

  /** The fire a shot of `kind` burns in: the fire field's kind (K_RED: letters, that has none of it). */
  ownKind(kind) {
    const f = LOOK[kind]?.fire ?? K_VOID;
    return f === K_STEEL && LOOK[kind].shape === 'bow' && this.game.level?.id === 'starless' ? K_VOID : f; // (what the Lord throws off his blade is the Void's)
  }

  /** The way (vx, vy, vz) goes on the picture: a unit vector of its plane, and `phi` its angle (0 to the right, up
   *  positive), `seen` 0..1 how much of it goes across the picture (0: straight at the camera). With it the way itself
   *  (`vx.. alt`): what keeps that and asks again each frame faces whatever camera is looking. Shared. */
  way(vx, vy, vz, alt = 0) {
    const A = this.pen.axes(), o = this._w;
    let sx = vx * A.rx + vy * A.ry + vz * A.rz, sy = vx * A.ux + vy * A.uy + vz * A.uz;
    const seen = Math.hypot(sx, sy) / (Math.hypot(vx, vy, vz) || 1);
    if (!(Math.hypot(sx, sy) > 0.02)) {
      const a = (alt & 1 ? 0.45 : -0.45) + (alt & 2 ? 0.2 : 0);
      sx = Math.cos(a);
      sy = Math.sin(a);
    }
    this._along(Math.atan2(sy, sx), o, A);
    o.seen = seen;
    o.vx = vx;
    o.vy = vy;
    o.vz = vz;
    o.alt = alt;
    return o;
  }

  /** The same, from an angle on the picture. */
  _along(phi, o = this._w, A = this.pen.axes()) {
    const c = Math.cos(phi), s = Math.sin(phi);
    o.phi = phi;
    o.x = o.vx = A.rx * c + A.ux * s;
    o.y = o.vy = A.ry * c + A.uy * s;
    o.z = o.vz = A.rz * c + A.uz * s;
    o.alt = 0;
    o.seen = 1;
    return o;
  }

  // ---------------------------------------------------------------- one-off starts
  /** One spark, a letter (letters.js): `drag` 1/s, `g` m/s², `wait` s, `len` letters while it is fast, `bounce` off the floor. */
  bit(x, y, z, vx, vy, vz, life, ramp, drag = 4, g = -9.8, len = 1, bounce = 0, wait = 0, alpha = 1, fade = 0.3) {
    const o = this._o;
    o.drag = drag;
    o.g = g;
    o.len = len;
    o.bounce = bounce;
    o.wait = wait;
    o.alpha = alpha;
    o.fade = fade;
    this.letters.spark(x, y, z, vx, vy, vz, life, ramp, o);
  }

  /** The blade through a shot at (x, y, z), going the way `w` (way()). `size` the shot's; `main`: the one he swung at; each
   *  other shot it takes has a line of its own, where and how the blade went through it. The line is on the shot and
   *  no longer than that (one that starts at him, or runs on from the steel, is a longer sword to whoever looks): `L` m
   *  either way for what is bigger than a shot (a beam). */
  slash(x, y, z, w, h, size, main, k = 1, L = 0) {
    const P = this.pen, N = P.side(w.x, w.y, w.z), nx = N.x, ny = N.y, nz = N.z, C = P.cam(x, y, z, 0.9), cx = C.x, cy = C.y, cz = C.z, c = this.slashes.next();
    c.x = x;
    c.y = y;
    c.z = z;
    c.vx = w.vx;
    c.vy = w.vy;
    c.vz = w.vz;
    c.alt = w.alt;
    c.main = main;
    c.L = L || (main ? 0.58 : 0.44) + (main ? 0.36 : 0.24) * size;
    if (main && !L) c.L *= 1 - 0.66 * this._onSteel(w);
    c.w = main ? 0.066 : 0.058;
    c.haze = main ? 0.28 / (1 + 1.6 * Math.max(0, L - 1.2)) : 0.2; // (a long one is all edge)
    c.T = L ? 0.3 + 0.08 * L : main ? 0.19 : 0.11; // (gone before the stop is over that the one he swung at has: what hangs there then is that one's)
    // what the edge struck off it: a narrow spray out along the way the blade went, and only that way: it tells which that was
    const I = inkOf(this.ownKind(h.kind)), ramp = I.ramp, n = Math.round((main ? 22 : 7) * (0.8 + 0.25 * size));
    for (let i = 0; i < n; i++) {
      const to = 1, white = i % 5 === 0, sp = P.rand(6, 17) * (white ? 1.3 : 1), o = P.rand(-0.2, 0.2) * sp, l = P.rand(-0.1, 0.5) * size * to;
      this.bit(cx + w.x * l, cy + w.y * l, cz + w.z * l, w.x * sp * to + nx * o + h.dx * 2, w.y * sp * to + ny * o + P.rand(0, 1.4), w.z * sp * to + nz * o + h.dz * 2, P.rand(0.18, 0.46), white ? RAMP.white : ramp, P.rand(3, 6), -9.8, 3, 1, i & 1 ? 1 / 60 : 0);
    }
    if (main) P.light(x, y + 0.3, z, I.light, 1.3 * k, 3.4, 0.09, 0.08);
    return c;
  }

  /** 0..1: does the way `w` lie along the sword on this picture? (from there a line would run on from the steel: a short one) */
  _onSteel(w) {
    const { hilt: H, point: B } = this.game.shotCut, A = this.pen.axes(), x = B.x - H.x, y = B.y - H.y, z = B.z - H.z, a = x * A.rx + y * A.ry + z * A.rz, b = x * A.ux + y * A.uy + z * A.uz, l = Math.hypot(a, b);
    return l > 0.2 ? smoothstep(0.7, 0.94, Math.abs(a * Math.cos(w.phi) + b * Math.sin(w.phi)) / l) : 0;
  }

  /** Half a shot comes down at (x, y, z), going (dx, dz) unit: a low hard burst, the way it was going, `k` x its size. */
  land(x, y, z, dx, dz, k, kind, floor = true) {
    const P = this.pen, c = this.lands.next(), I = inkOf(kind), ramp = I.ramp;
    c.x = x;
    c.y = y;
    c.z = z;
    c.dx = dx;
    c.dz = dz;
    c.k = k;
    c.kind = kind;
    c.seed = P.rand(0, 900);
    for (let i = 0, n = Math.round(9 + 7 * k); i < n; i++) {
      const s = P.rand(-1, 1), sp = P.rand(3, 10) * (0.7 + 0.3 * k), up = P.rand(1.5, 5.5);
      this.bit(x, y + 0.05, z, dx * sp - dz * s * 4, up, dz * sp + dx * s * 4, P.rand(0.35, 0.75), i % 6 ? ramp : RAMP.white, 1.4, -14, 2, 1);
    }
    if (floor) for (let i = 0; i < 6; i++) this.bit(x, 0.1, z, dx * P.rand(0.5, 4) + P.rand(-2.5, 2.5), P.rand(2, 4.6), dz * P.rand(0.5, 4) + P.rand(-2.5, 2.5), P.rand(0.45, 0.85), RAMP.dust, 0.8, -13, 1, 1);
    for (let i = 0; i < 6; i++) {
      const s = P.rand(-1, 1), sp = P.rand(1, 6) * (0.6 + 0.4 * k);
      P.blob(x, y + 0.12, z, dx * sp - dz * s * 2.6, P.rand(0.2, 1.4), dz * sp + dx * s * 2.6, P.rand(0.14, 0.28), P.rand(0.32, 0.5) * (0.6 + 0.4 * k), 0.12, P.rand(0.6, 0.9), 0, kind, 3.4, 0);
    }
    for (let i = 0; i < 2; i++) P.blob(x + dx * 0.3 * i, 0.3, z + dz * 0.3 * i, dx * P.rand(0.6, 1.8) + P.rand(-0.5, 0.5), P.rand(0.4, 0.9), dz * P.rand(0.6, 1.8) + P.rand(-0.5, 0.5), P.rand(0.45, 0.8), 0.34, 0.85 * (0.7 + 0.3 * k), 0.3, 0, K_SMOKE, 1.8, 0.3);
    P.light(x, y + 0.5, z, I.light, 1.9 * k, 4, 0.14, 0.12);
  }

  /** A heavy's steel meets a shot at (x, y, z); that one is about to go (tx, ty, tz) unit, `stop` s (of the world's own) after
   *  it is met. `k` 0..1 the charge; `w` the way the blade goes (way()): the shot's fire breaks out both ways along it while
   *  the steel holds it, a glint on the very point; then what the blow knocks off it is thrown on ahead. `s` the shot
   *  (shotCut.js `sends`): it is over the moment that has gone, and gives ground with it till then. */
  clash(x, y, z, tx, ty, tz, k, kind, size = 1, w = null, stop = 0.085, s = null) {
    const P = this.pen, q = this.clashes.next(), I = inkOf(kind), ramp = I.ramp, N = P.side(tx, ty, tz), nx = N.x, ny = N.y, nz = N.z;
    q.x = x;
    q.y = y;
    q.z = z;
    q.tx = tx;
    q.ty = ty;
    q.tz = tz;
    q.k = k;
    q.kind = kind;
    q.size = size;
    q.free = 0.6 * stop; // (the picture's clock runs at that in a hit-stop: main.js)
    q.gone = false;
    q.s = s;
    q.id = s?.id ?? 0;
    q.ox = x - (s?.x ?? x);
    q.oy = y - (s?.y ?? y);
    q.oz = z - (s?.z ?? z);
    q.T = (s ? 1 : q.free) + 0.17 + 0.05 * k;
    q.seed = P.rand(0, 900);
    // (as the blade goes, if that is across the shot's way as it is seen; else square to that)
    const ox = w ? w.x * nx + w.y * ny + w.z * nz : 0, g = Math.abs(ox) > 0.6 ? 1 : 0, o = ox < 0 ? -1 : 1;
    q.vx = g ? w.x : nx * o;
    q.vy = g ? w.y : ny * o;
    q.vz = g ? w.z : nz * o;
    const C = P.cam(q.x, q.y, q.z, 0.9), cx = C.x, cy = C.y, cz = C.z;
    for (let i = 0, n = Math.round(10 + 8 * k); i < n; i++) {
      // struck off it as it is met: out to both sides, along the steel's way (none back over him)
      const s = i & 1 ? 1 : -1, sp = P.rand(3, 13) * (1 + 0.3 * k), on = P.rand(-0.05, 0.5) * sp;
      this.bit(cx, cy, cz, q.vx * sp * s + tx * on, q.vy * sp * s + ty * on + P.rand(0, 1.8), q.vz * sp * s + tz * on, stop * 0.6 + P.rand(0.02, 0.14), i % 4 ? ramp : RAMP.white, P.rand(3.5, 7), -10, 3, 1);
    }
    P.light(x, y + 0.3, z, I.light, 1.8 + 1.4 * k, 4, 0.12 + 0.05 * k, 0.1);
  }

  /** ... and lets it go: what the blow knocks off it flies on ahead, close about its way. */
  _frees(q, x, y, z) {
    const P = this.pen, N = P.side(q.tx, q.ty, q.tz), nx = N.x, ny = N.y, nz = N.z, ramp = inkOf(q.kind).ramp;
    for (let i = 0, n = Math.round(7 + 8 * q.k); i < n; i++) {
      const u = P.r(), a = P.rand(-0.36, 0.36) * (1 - 0.6 * u), sp = (9 + 25 * u) * (1 + 0.3 * q.k), c = Math.cos(a) * sp, e = Math.sin(a) * sp;
      // (gone before the shot is home: what is slow then is him, and nothing else is left in the air)
      this.bit(x, y, z, q.tx * c + nx * e, q.ty * c + ny * e + P.rand(0.1, 1.4), q.tz * c + nz * e, P.rand(0.05, 0.13), i % 4 ? ramp : RAMP.white, P.rand(0.4, 1.4), -11, 3, 1);
    }
    this.fan(q.x, q.z, q.tx, q.tz, q.k);
  }

  /** m that a line from (x, y, z) may go along (vx, vy, vz) unit before it would be drawn over the hero. */
  _clear(x, y, z, vx, vy, vz) {
    const g = this.game, p = g.player, L = g.shotCut._leans(p), P = this.pen, A = P.axes(), hx = p.position.x + L.x * 1.05 - x, hy = 1.05 - y, hz = p.position.z + L.z * 1.05 - z;
    // (on the picture: he is about 0.8 m from side to side there, a little more from head to foot)
    const u = hx * A.rx + hy * A.ry + hz * A.rz, w = (hx * A.ux + hy * A.uy + hz * A.uz) * 0.75, a = vx * A.rx + vy * A.ry + vz * A.rz, b = (vx * A.ux + vy * A.uy + vz * A.uz) * 0.75, n = a * a + b * b || 1e-4, s = (u * a + w * b) / n, off = (u - a * s) ** 2 + (w - b * s) ** 2, R = 0.5;
    return s > 0 && off < R * R ? Math.max(GAP + 0.3, s - Math.sqrt((R * R - off) / n)) : 99;
  }

  /** The air of a blow along the floor: dust driven out low to both sides of (dx, dz), and on ahead. */
  fan(x, z, dx, dz, k) {
    const P = this.pen, n = 8 + Math.round(6 * k), l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
    for (let i = 0; i < n; i++) {
      const s = i & 1 ? 1 : -1, a = P.rand(0.15, 1), sp = P.rand(3.5, 8) * (0.7 + 0.5 * k), vx = (-uz * s * a + ux * (1 - 0.7 * a)) * sp, vz = (ux * s * a + uz * (1 - 0.7 * a)) * sp;
      P.blob(x + vx * 0.05, 0.2, z + vz * 0.05, vx, P.rand(0.1, 0.6), vz, P.rand(0.28, 0.55), 0.32, 0.8 + 0.4 * k, 0.4, 0, K_SMOKE, 3.6, 0.2);
    }
  }

  /** The shot `s` (shotCut.js `sends`) has just been struck: straight lines of its own light drawn out along its way behind
   *  it, that hang there after it. `n` of them. */
  launch(s, n, k, size, kind) {
    const P = this.pen, N = P.side(s.vx, s.vy, s.vz), nx = N.x, ny = N.y, nz = N.z;
    for (let i = 0; i < n; i++) {
      const c = this.trails.next(), f = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, o = f * 0.36 * size + P.rand(-0.05, 0.05);
      c.s = s;
      c.id = s.id;
      c.x = s.x + nx * o;
      c.y = s.y + ny * o;
      c.z = s.z + nz * o;
      c.dx = s.vx;
      c.dy = s.vy;
      c.dz = s.vz;
      c.a = 1.3 + (Math.abs(f) < 0.2 ? 0 : P.rand(0.4, 1.8)); // (never from the steel itself: that would be a longer sword)
      c.head = 0;
      c.back = 0.6 + 0.5 * Math.abs(f) + P.rand(0, 0.5);
      c.w = (Math.abs(f) < 0.2 ? 0.06 : 0.036) * (1 + 0.2 * k);
      c.hang = P.rand(0.04, 0.1) + 0.03 * k;
      c.kind = kind;
    }
  }

  /** The floor under a big blow: dust and grit driven out low, both sides of (dx, dz). */
  dust(x, z, dx, dz, k) {
    const P = this.pen, n = Math.round(6 + 10 * k);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + P.rand(-0.2, 0.2), s = Math.sin(a), c = Math.cos(a), sp = P.rand(3, 6.5) * (0.6 + 0.6 * k), vx = (dx * c - dz * s) * sp, vz = (dz * c + dx * s) * sp;
      P.blob(x + vx * 0.06, 0.22, z + vz * 0.06, vx, P.rand(0.2, 0.9), vz, P.rand(0.35, 0.65), 0.4, 0.9 + 0.5 * k, 0.42, 0, K_SMOKE, 3.2, 0.2);
    }
  }

  /** A struck shot lands on him at (x, y, z), going (dx, dz): what it was goes on through him in bits and gobs. */
  burst(x, y, z, dx, dz, k, kind) {
    const P = this.pen, C = P.cam(x, y, z, 0.9), cx = C.x, cy = C.y, cz = C.z, ramp = inkOf(kind).ramp;
    for (let i = 0, n = Math.round(20 + 26 * k); i < n; i++) {
      const s = P.rand(-1, 1), sp = P.rand(5, 17) * (0.75 + 0.45 * k), up = P.rand(-0.5, 6.5);
      this.bit(cx, cy, cz, dx * sp - dz * s * 6, up, dz * sp + dx * s * 6, P.rand(0.3, 0.8), i % 5 ? ramp : RAMP.white, 1.8, -13, 3, 1);
    }
    for (let i = 0, m = Math.round(5 + 7 * k); i < m; i++) {
      const s = P.rand(-1, 1), sp = P.rand(3, 11) * (0.7 + 0.4 * k);
      P.blob(cx, cy + P.rand(-0.2, 0.3), cz, dx * sp - dz * s * 4, P.rand(0.5, 4.5), dz * sp + dx * s * 4, P.rand(0.24, 0.5), P.rand(0.26, 0.42) * (0.8 + 0.3 * k), 0.12, P.rand(0.6, 0.95), 0, kind, 1.8, -7);
    }
    if (k > 0.3) this.fan(x, z, dx, dz, k);
  }

  /** ... and out of the far side of him, along (dx, dz), all at once: a sheaf of needles of its light. `k` 0..1. */
  blast(x, y, z, dx, dz, k, kind) {
    const P = this.pen, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
    (kind === K_FIRE ? this.fire : kind === K_RED ? this.red : this.gold).sheaf((o) => {
      const C = P.cam(x + ux * 0.2, y + P.rand(-0.45, 0.35), z + uz * 0.2, 0.3);
      o.x = C.x;
      o.y = C.y;
      o.z = C.z;
    }, ux, uz, Math.round(7 + 17 * k), k);
  }

  /** What was thrown has landed: what still hangs at the sword lets go, and is not dragged on through the slow
   *  motion there. */
  settle() {
    for (const c of this.clashes.a) if (c.on) c.T = Math.min(c.T, c.t + 0.012);
    for (const c of this.slashes.a) if (c.on) c.T = Math.min(c.T, c.t + 0.012);
  }

  // ---------------------------------------------------------------- every drawn frame
  /** The records, this frame (between the pen's begin() and end(): shotCut.js draw). */
  begin(dt) {
    const g = this.game.shotCut?.power?.k ?? 0;
    for (let i = 0; i < 3; i++) {
      this._core[i] = ICE[i] + (JADE.hot[i] - ICE[i]) * g;
      this._glow[i] = ICE_GLOW[i] + (JADE.veil[i] - ICE_GLOW[i]) * Math.min(1, 1.6 * g);
    }
    this.pen.begin();
    this.letters.begin(dt);
  }

  end() {
    this.pen.end();
    this.letters.end();
  }

  draw(dt) {
    this.clock += dt;
    for (const c of this.lands.a) if (c.on) this._land(c, dt);
    for (const c of this.slashes.a) if (c.on) this._slash(c, dt);
    for (const k of this.clashes.a) if (k.on) this._clash(k, dt);
    for (const c of this.trails.a) if (c.on) this._trail(c, dt);
    const d = this.game.dragon, balls = d?.bullets ? d.hurtSpheres : null; // (the wyrm: they come out of it, not lost in it)
    this.gold.draw(dt, balls);
    this.fire.draw(dt, balls);
    this.red.draw(dt, balls);
    this.green.draw(dt);
  }

  _slash(c, dt) {
    // (as long as its way is seen from here: one that goes away from the camera is short on the picture)
    const P = this.pen, u = c.t / c.T, W = this.way(c.vx, c.vy, c.vz, c.alt), L = c.L * Math.max(0.42, W.seen), sx = W.x, sy = W.y, sz = W.z, la = c.main ? Math.min(L, this._clear(c.x, c.y, c.z, -sx, -sy, -sz) - GAP) : L, lb = c.main ? Math.min(L, this._clear(c.x, c.y, c.z, sx, sy, sz) - GAP) : L, C = P.cam(c.x, c.y, c.z, 0.9), x = C.x, y = C.y, z = C.z;
    const born = 1 - smoothstep(0.03, 0.1, c.t);
    c.t += dt;
    if (u >= 1) {
      c.on = false;
      return;
    }
    // whole at once, straight, a razor's point at both ends, broad for the blow alone; what hangs there after is a hair of it
    // (kept broad it is a second sword in the air), then its tail runs up after its head
    const q = smoothstep(0.35, 1, u), b = lb * (1 + 0.05 * u), a = -la + (la + 0.7 * b) * q * q;
    P.line(x + sx * a, y + sy * a, z + sz * a, x + sx * b, y + sy * b, z + sz * b, c.w * (0.46 + 0.8 * born) * (1 - 0.5 * u), 1 - 0.55 * q, 3, c.haze * (0.4 + 0.6 * born), this._core, this._glow);
  }

  /** Where half a shot came down: a white heart for a frame or two, and thin tongues of it driven out low, the way it was
   *  going; their roots leave the floor and run up after their tips. */
  _land(c, dt) {
    const P = this.pen, u = c.t / 0.17, k = 0.6 + 0.4 * c.k;
    c.t += dt;
    if (u >= 1) {
      c.on = false;
      return;
    }
    const go = 1 - (1 - Math.min(1, u * 3.2)) ** 2, up = u ** 1.6;
    for (let i = 0; i < 7; i++) {
      const g = hash(c.seed + i * 3.7), f = (i + 0.25 + 0.5 * g) / 3.5 - 1, a = f * 1.25, R = k * (0.75 + 0.95 * hash(c.seed + i * 8.3)) * (1 - 0.35 * f * f), ca = Math.cos(a), sa = Math.sin(a), rise = 0.18 + 0.6 * g * (1 - 0.6 * Math.abs(f)), vx = c.dx * ca - c.dz * sa, vz = c.dz * ca + c.dx * sa, r0 = R * (0.06 + 0.9 * up), r1 = R * Math.max(0.2, go);
      if (!(r1 > r0)) continue;
      if (c.kind === K_RED) P.line(c.x + vx * r0, c.y + 0.1 + rise * r0, c.z + vz * r0, c.x + vx * r1, c.y + 0.1 + rise * r1, c.z + vz * r1, 0.05 * (1 - 0.5 * u), 1, 1, 0.4, HOT_RED, RED);
      else P.ink(c.x + vx * r0, c.y + 0.1 + rise * r0, c.z + vz * r0, c.x + vx * r1, c.y + 0.1 + rise * r1, c.z + vz * r1, 1.3 * (1 - 0.4 * u), 0.5, i % 3 ? c.kind : K_STEEL);
    }
    if (c.t < 0.055) P.blob(c.x, c.y + 0.25, c.z, 0, 0, 0, 0, 0.42 * k, 0.42 * k, 1.3, 1.3, K_STEEL);
  }

  /** While the steel holds it: a glint on the very point, short splinters of light round that, new ones every other picture, and
   *  what grinds off it streaming away to both sides, letter by letter. It lets go: a few thin spikes stand out ahead, to both
   *  sides of the way it goes, gone at once. Nothing here is as long as the shot is broad (from a camera close by, a line that
   *  comes toward it is a second sword) and nothing goes on straight from the steel (that is a longer one). */
  _clash(q, dt) {
    const s = q.s, held = !!s && s.id === q.id && s.on && s.held;
    if (held) {
      q.x = s.x + q.ox;
      q.y = s.y + q.oy;
      q.z = s.z + q.oz;
    }
    const P = this.pen, t = q.t, size = 0.75 + 0.25 * q.size, C = P.cam(q.x, q.y, q.z, 0.9), x = C.x, y = C.y, z = C.z, I = inkOf(q.kind);
    q.t += dt;
    if (!q.gone && (s ? !held : t > q.free)) {
      q.gone = true;
      q.left = t;
      this._frees(q, x, y, z);
    }
    if (t >= q.T) {
      q.on = false;
      return;
    }
    // (the glint goes with the shot: one that hangs there after it is a star nobody made)
    const free = q.gone ? t - q.left : 0, m = q.gone ? 1 - smoothstep(0, 0.035, free) : 1, core = I.hot, glow = I.glow, tick = q.seed + 13.7 * Math.floor(t * 30);
    if (m > 0.02) {
      const M = P.side(q.vx, q.vy, q.vz), mx = M.x, my = M.y, mz = M.z, a = (0.2 + 0.1 * q.k) * size * (0.7 + 0.5 * hash(tick)), b = 0.6 * a;
      P.line(x - q.vx * a, y - q.vy * a, z - q.vz * a, x + q.vx * a, y + q.vy * a, z + q.vz * a, 0.08 * m, 1, 3, 0.3, this._core, this._glow);
      P.line(x - mx * b, y - my * b, z - mz * b, x + mx * b, y + my * b, z + mz * b, 0.06 * m, 1, 3, 0.3, this._core, this._glow);
      const n = 6 + 2 * Math.round(q.k);
      for (let i = 0; i < n; i++) {
        // (back over the shot more than ahead of the steel: that is where it gives)
        const s = i & 1 ? 1 : -1, g = hash(tick + i * 4.3), e = hash(tick + i * 7.9), h = -0.45 + 1.45 * e, l = (0.1 + 0.26 * g * g) * size * m, r0 = 0.12 + 0.14 * hash(tick + i * 2.3), c = Math.cos(h), w = Math.sin(h);
        const ux = q.vx * s * c + q.tx * w, uy = q.vy * s * c + q.ty * w, uz = q.vz * s * c + q.tz * w;
        P.line(x + ux * r0, y + uy * r0, z + uz * r0, x + ux * (r0 + l), y + uy * (r0 + l), z + uz * (r0 + l), 0.03 + 0.015 * g, 1, 1, 0.2, i % 3 ? core : this._core, glow);
      }
      if (dt > 0 && !q.gone) {
        const ramp = I.ramp;
        for (let i = 0, k = 2 + Math.round(2 * q.k); i < k; i++) {
          // (every way but back at him, no two together: a spray that keeps to one line is a second blade)
          const a = P.rand(-0.75, 1.1), s = (i & 1 ? 1 : -1) * Math.cos(a), w = Math.sin(a), sp = P.rand(3, 11);
          this.bit(x, y, z, (q.vx * s + q.tx * w) * sp, (q.vy * s + q.ty * w) * sp + P.rand(0, 2), (q.vz * s + q.tz * w) * sp, P.rand(0.05, 0.15), i % 3 ? ramp : RAMP.white, P.rand(5, 9), -12, 2, 1);
        }
      }
    }
    if (!q.gone) return;
    const v = free / (0.11 + 0.04 * q.k);
    if (v >= 1) {
      q.on = false;
      return;
    }
    const N = P.side(q.tx, q.ty, q.tz), nx = N.x, ny = N.y, nz = N.z, n = 4 + 2 * Math.round(q.k), out = 1 - (1 - Math.min(1, v * 2.8)) ** 2;
    for (let i = 0; i < n; i++) {
      const g = hash(q.seed + i * 5.1), h = (i & 1 ? 1 : -1) * (0.3 + 0.62 * (((i >> 1) + 0.35 + 0.4 * g) / (n / 2))), ca = Math.cos(h), sa = Math.sin(h), l = (0.7 + 0.5 * q.k) * size * (0.6 + 0.55 * hash(q.seed + i * 9.7)), r0 = 0.45 + l * v * v, r1 = 0.45 + l * out;
      if (r1 - r0 < 0.08) continue;
      const dx = q.tx * ca + nx * sa, dy = q.ty * ca + ny * sa, dz = q.tz * ca + nz * sa;
      P.line(x + dx * r0, y + dy * r0, z + dz * r0, x + dx * r1, y + dy * r1, z + dz * r1, 0.045 * (1 - 0.6 * v), 1, 3, 0.25, core, glow);
    }
  }

  /** A line a struck shot leaves along its way. */
  _trail(c, dt) {
    const P = this.pen, s = c.s, fly = !!s && s.on && s.id === c.id;
    c.t += dt;
    if (fly) c.head = Math.max(c.head, (s.x - c.x) * c.dx + (s.y - c.y) * c.dy + (s.z - c.z) * c.dz);
    else if (c.s) c.s = null;
    const u = Math.max(0, (c.t - c.hang) / 0.11), b = c.head - (fly ? c.back * 0.4 : c.back), a = c.a + (b - c.a) * Math.min(1, u) ** 2;
    if (u >= 1) {
      if (!fly) c.on = false;
      return;
    }
    if (b - a < 0.2) return;
    P.line(c.x + c.dx * a, c.y + c.dy * a, c.z + c.dz * a, c.x + c.dx * b, c.y + c.dy * b, c.z + c.dz * b, c.w * (1 - 0.6 * u), 1 - 0.5 * u, fly ? 1 : 0, 0.5, inkOf(c.kind).hot, inkOf(c.kind).glow);
  }

  /** Behind a struck shot in flight at (x, y, z), going (vx, vy, vz) unit: what comes off it (its lines: `launch`). `k` 0..1 the
   *  charge; `step` m since the last frame; `path` m so far. */
  wake(x, y, z, vx, vy, vz, size, k, kind, path, step, dt) {
    const P = this.pen, N = P.side(vx, vy, vz), nx = N.x, ny = N.y, nz = N.z, ramp = inkOf(kind).ramp;
    if (path < 0.3 || !(dt > 0)) return;
    for (let i = 0, n = 1 + Math.round(2 * k); i < n; i++) {
      const b = P.r() * Math.min(step, 1.6) + 0.2, o = P.rand(-0.3, 0.3) * size;
      this.bit(x - vx * b + nx * o, y - vy * b + ny * o, z - vz * b + nz * o, nx * o * 9 + vx * 3, P.rand(-0.5, 2), nz * o * 9 + vz * 3, P.rand(0.25, 0.55), ramp, 1.6, -8, 2, 1);
    }
    // a charged one drags the dust of the floor along under it
    if (k > 0.3 && Math.floor(path / 1.1) !== Math.floor((path - step) / 1.1)) {
      for (let s = -1; s <= 1; s += 2) P.blob(x - vx * 0.4, 0.2, z - vz * 0.4, -vz * s * 3.4 + vx * 5, 0.5, vx * s * 3.4 + vz * 5, 0.42, 0.36, 0.95, 0.4, 0, K_SMOKE, 3.2, 0.2);
    }
  }
}

export { clamp01 };
