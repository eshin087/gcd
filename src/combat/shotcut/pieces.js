// What a cut shot becomes (ADR-shot-cut): it does not go out, it goes ON, in two true halves. Each is the shot
// itself, drawn by the code that drew it in the boss's hands, with the half the blade took away left out: the same
// fire, the same white heart, the same tail. They slip along the cut while the hit-stop holds, part, and go by him on
// either side in straight lines at the speed the shot had, burning down as they go: from the first picture on neither is
// ever as big as the shot was. Both end the same way, and which way is never known: both come down on the floor behind
// him, one a beat after the other, or both fly on out of the picture.
// Fire does what fire does: a flame cut open throws burning gobs that fall in arcs, slide to a stop in the grass and
// burn there a while.
//
//   half    half a ball: a flat hot face where the blade went, round behind (blasts, embers, red orbs, fireballs)
//   arc     half a ring (the sun wheel)
//   gob     a bit of burning stuff, thrown: it falls, slides, lies and burns out
//
// The pieces move in the simulation's step (`update`: the hit-stop holds them where the blade parted them) and
// are drawn once a drawn frame (`draw`, on the picture's clock: the slip along the cut goes on through the hit-stop).
// They hurt nobody. What they do to the world is the shot's own share, smaller: a scorch, a furrow, a chip off what
// stands there.
import { smoothstep } from '../../core/math.js';
import { TELL_STYLE } from '../rules.js';
import { BULLET } from '../../entities/dragon/bullets.js';
import { drawBullet } from '../../entities/dragon/bulletFx.js';
import { GROUND_Y } from '../../entities/enemies/duelist/fx.js';
import { RAMP } from './letters.js';
import { LOOK } from './looks.js';
import { BODY, HEART, LOW, own } from './tone.js';
import { Dice, K_FIRE, K_RED, K_SMOKE, K_STEEL, K_VOID, clamp01, fin, hash } from './ink.js';

const MAX = 96;
const GOLD = own([1.7, 1.25, 0.4], BODY), GOLD_END = own([0.4, 0.2, 0.03], LOW), EMBER = [1.9, 0.85, 0.2], EMBER_END = [0.35, 0.05, 0.01];
const L_FIRE = [1.0, 0.45, 0.14];
const GREY = [0.62, 0.64, 0.68], GREY_END = [0.12, 0.12, 0.13];
const WHITE_GOLD = own([3.5, 3.0, 1.75], HEART), GOLD_GLOW = own([1.35, 0.85, 0.12], LOW);
const GLYPHS = "+*'.", FEW = ".'";
const SLIP = 0.17; // m x its size each half slips along the cut, one each way
const SLOW = 0.09; // s it takes from the blade's drag back to the shot's own speed, from `DRAG` x of it
const DRAG = 0.3;
const ACROSS = 1.05; // rad: a half that would have to turn off its way further than this to get by him goes by on the other side
const LEFT = 0.66; // x its size: what a half has burned down to by the time it goes by him
const TRAILS = 1.5; // m a half has flown when its fire trails along its own way, no longer back up the shot's
const LYING = 14; // so many bits burn on the grass at once: another one down puts the oldest out
const BARE = 1.7; // m round him where nothing stays burning: he is dark, he has to be seen

export class Pieces {
  constructor(sc) {
    this.sc = sc;
    this.game = sc.game;
    this.pen = sc.fx.pen;
    this.dice = new Dice(0x2f6b1d); // (where the pieces go is the world's business: they strike what stands there. Not the pen's rolls)
    this.a = Array.from({ length: MAX }, () => ({
      on: false, type: 'half', kind: 'blast', attack: '', fire: K_VOID, x: 0, y: 0, z: 0, dx: 0, dz: 1, hx: 0, hz: 1, v: 0, px: 0, pz: 0, vx: 0, vy: 0, vz: 0,
      g: 0, cx: 1, cy: 0, cz: 0, alt: 0, bx: 0, by: 1, bz: 0, side: 1, spin: 0, rot: 0, r: 0.6, size: 1, body: 1, heart: 0, age: 0, life: 2, seed: 0, form: 1, seen: 0, out: 1, lx: 0, lz: 0, sage: 1, sseed: 0, end: 'ground', land: true, fade: false, more: false, hits: 0, burn: 0, path: 0, drawn: 0, light: null,
    }));
    this.i = 0;
    this._blow = { kind: 'blast', by: 'player', dx: 0, dz: 1, y: 1, src: -1, marked: true }; // (the floor's mark is `_mark`)
    this._mark = { kind: 'blast', power: 0.6, r: 0.8, dx: 0, dz: 1, len: NaN, by: 'player' };
    this._copy = { kind: 'blast', attack: '', x: 0, y: 0, z: 0, dx: 0, dz: 1, size: 1, speed: 0, age: 1, seed: 0, phase: 'fly', lantern: false, returned: false, done: false, yTo: NaN, y0: 1, yLen: 1, form: 1, alive: true };
    this._fx = null; // his own effects, by a hand of our own (`own`)
    this._src = null;
    this._ofx = this._osrc = null; // the wyrm's, for its red orb (`_orb`)
    this._cut = { on: false, k: 1, size: 1, rot: 0, bx: 0, by: 0, bz: 0 };
    this._orbs = { kind: BULLET.ORB, attack: '', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, seed: 0, dud: false, launched: true, deflected: false, wait: 0, launch: 0, hold: 0, acc: 0 };
    this._clip = { on: false, px: 0, py: 0, nx: 0, ny: 1, k: 1, white: 1, press: false, sa: 1, sb: 1, thin: 1 }; // the half of the picture a half is drawn in; or (`press`) how a whole one is pressed along (nx, ny) and across it
    this._f = { ax: 1, ay: 0, az: 0, bx: 0, by: 1, bz: 0 };
    this._e = ['', '']; // how the last two shots ended (`_ending`)
    this.whole = { on: false, x: 0, y: 0, z: 0, dx: 0, dz: 1, kind: 'blast', r: 0.6, size: 1, speed: 14, seed: 0, age: 1, sseed: 0 }; // the shot being cut, for one picture (`hold`)
  }

  clear() {
    for (const p of this.a) this._off(p);
    this.whole.on = false;
  }

  _off(p) {
    p.on = false;
    p.light?.kill?.();
    p.light = null;
  }

  _next() {
    let p = this.a.find((q) => !q.on);
    if (!p) {
      p = this.a[this.i];
      this.i = (this.i + 1) % this.a.length;
      this._off(p);
    }
    p.on = true;
    p.fade = false;
    p.age = p.path = p.drawn = p.rot = p.seen = 0;
    p.hits = p.burn = 0;
    p.heart = 0;
    p.land = true;
    p.light = null;
    p.seed = this.dice.r() * 100;
    return p;
  }

  /** The boss's own effects with a clock and a random stream of their own, so what is drawn here never moves
   *  his: what he throws is drawn by the code that draws it anyway. */
  own() {
    const F = this.game.dragon?.fx;
    if (!F) return null;
    if (this._src !== F) {
      this._src = F;
      const O = (this._fx = Object.create(F)), P = this.pen, c = this._clip;
      // (a half: what lies on the far side of the cut is left out, what lies across it is moved off it: a clean flat face)
      O._blob = function (x, y, z, vx, vy, vz, life, size, sizeEnd, heat, heatEnd, kind, drag, gravity) {
        if (c.press) {
          if (vx || vy || vz) return;
          const S = P._screen(P._s1, x, y, z), A = P._ax, qx = S.px - c.px, qy = S.py - c.py, a = (qx * c.nx + qy * c.ny) * (c.sa - 1) * S.mpp, b = (qy * c.nx - qx * c.ny) * (c.sb - 1) * S.mpp, ox = a * c.nx - b * c.ny, oy = a * c.ny + b * c.nx;
          if (!S.ok) return;
          x += A.rx * ox + A.ux * oy;
          y += A.ry * ox + A.uy * oy;
          z += A.rz * ox + A.uz * oy;
          heat *= c.k;
          heatEnd *= c.k;
          size *= c.thin;
          sizeEnd *= c.thin;
        } else if (c.on) {
          if (y === GROUND_Y) return; // (the ring of light a whole shot throws on the floor: under a half it is one more piece, and a hollow one)
          const S = P._screen(P._s1, x, y, z), A = P._ax;
          if (!S.ok) return;
          const d = ((S.px - c.px) * c.nx + (S.py - c.py) * c.ny) * S.mpp, held = !(vx || vy || vz);
          if (d < -0.3 * size) return;
          const off = Math.max(0, (held ? 0.4 : 0.3) * size - d);
          x += (A.rx * c.nx + A.ux * c.ny) * off;
          y += (A.ry * c.nx + A.uy * c.ny) * off;
          z += (A.rz * c.nx + A.uz * c.ny) * off;
          const q = c.k * (kind === K_STEEL ? c.white : 1);
          heat *= q;
          heatEnd *= q;
          if (!held) size *= 0.8;
        }
        F._blob.call(this, x, y, z, vx, vy, vz, life, size, sizeEnd, heat, heatEnd, kind, drag, gravity);
      };
    }
    return this._fx;
  }

  // ---------------------------------------------------------------- cut
  /**
   * The shot `h` (shots.js) cut in two at (x, y, z). `w`: the blade's way (fx.js `way`: its angle on the picture,
   * `phi`, and the way itself); (hx, hz): the hero, so nothing goes through him. `size` x the shot's own. `more`: the swing
   * has cut another before it.
   */
  split(x, y, z, h, w, hx, hz, size = 1, more = false, bare = false) {
    const L = LOOK[h.kind] ?? LOOK.blast, fire = this.sc.fx.ownKind(h.kind), P = this.dice, S = size * fin(h.size, 1), A = this.pen.axes(), phi = w.phi;
    P.stir(this.sc.time);
    // the picture's right on the ground, turned to run square to the shot's way: which side is which
    const sx = -h.dz, sz = h.dx, right = sx * A.rx + sz * A.rz >= 0 ? 1 : -1;
    // the half above the cut goes to the side the cut leans away from; a level cut sends the top one right
    const nx = -Math.sin(phi), up = Math.cos(phi) >= 0 ? 1 : -1, top = Math.abs(nx) > 0.12 ? (nx * up > 0 ? 1 : -1) : 1;
    const v = Math.min(18, Math.max(10, fin(h.speed, 14))), to = Math.max(0.7, (hx - x) * h.dx + (hz - z) * h.dz);
    // a clean V from the cut: each on a straight line of its own, wide enough that neither is ever seen on him (his hood is drawn a
    // metre nearer to the cut than he stands)
    const clear = 1.2 + 0.55 * L.r * S, off = (hx - x) * sx + (hz - z) * sz, first = P.r() < 0.5 ? -1 : 1, end = this._ending(), b0 = P.rand(1.5, 2.4), b1 = Math.min(3.2, b0 + P.rand(0.45, 1));
    // (one cut off to his side: the half that would have to go across him goes by on that side too, just clear of him, the
    // other further out)
    const goes = (s) => (s > 0 ? top : -top) * right, need = (way) => Math.atan2(clear + off * way, to), over = need(goes(1)) > ACROSS ? 1 : need(goes(-1)) > ACROSS ? -1 : 0, by = over ? Math.max(0.14, need(-goes(over))) : 0;
    for (let s = -1; s <= 1; s += 2) {
      const p = this._next(), hi = s > 0, own = goes(s), way = s === over ? -own : own, one = s === first;
      // (the two of them open nearly alike: one that swings out further is seen as the bigger half)
      const th = over ? by + (s === over ? 0 : P.rand(0.3, 0.55)) : Math.min(1.12, Math.max(0.42, need(way)) + (one ? P.rand(0, 0.08) : P.rand(0.02, 0.12))), c = Math.cos(th), n = Math.sin(th) * way;
      p.type = L.shape;
      p.kind = h.kind;
      p.attack = h.ref?.attack ?? '';
      p.form = fin(h.ref?.form, 1);
      p.sage = fin(h.ref?.age ?? h.ref?.t, 1);
      p.sseed = fin(h.ref?.seed, 0);
      p.shed = 0;
      p.more = more;
      p.bare = bare;
      p.fire = fire;
      p.size = S;
      p.r = L.r * S;
      p.body = L.body;
      p.heart = L.heart;
      p.x = p.px = x;
      p.y = y;
      p.z = p.pz = z;
      p.dx = h.dx * c + sx * n;
      p.dz = h.dz * c + sz * n;
      p.hx = h.dx;
      p.hz = h.dz;
      p.v = v * (one ? 1 : P.rand(0.9, 1));
      p.lx = sx * own;
      p.lz = sz * own;
      p.cx = w.vx;
      p.cy = w.vy;
      p.cz = w.vz;
      p.alt = w.alt;
      p.side = hi ? up : -up;
      // (which way its round back lies: square to the cut)
      const rn = -Math.sin(phi) * p.side, un = Math.cos(phi) * p.side;
      p.bx = A.rx * rn + A.ux * un;
      p.by = A.ry * rn + A.uy * un;
      p.bz = A.rz * rn + A.uz * un;
      p.spin = p.type === 'arc' ? -way * right * P.rand(2.2, 4.2) : 0; // (only the wheel still turns)
      p.end = end;
      if (end === 'off') {
        // both sail on, low, past him and out of the picture (one that rises would only grow at the camera)
        p.vy = P.rand(0.1, 0.8);
        p.g = P.rand(1.2, 3);
        p.life = 0.85;
        // (fire has no body to sail on with: it comes apart as it goes)
        if (L.fire === K_FIRE && h.kind !== 'fireball') {
          p.life = P.rand(0.5, 0.75);
          p.fade = true;
        }
      } else {
        // both come down behind him, one after the other
        const t = (to + (one ? b0 : b1)) / c / p.v + SLOW * 0.5 * (1 - DRAG);
        p.vy = P.rand(0, 0.7);
        p.g = (2 * Math.max(0.2, y - 0.16 + p.vy * t)) / (t * t);
        p.life = 2;
      }
    }
    if (L.shape === 'lump') this._grit(x, y, z, h.dx, h.dz, v, w, S, more);
    if (!L.gobs) return;
    this.gobs(x, y, z, h.dx, h.dz, v, Math.round(L.gobs * Math.min(1.4, S) * (more ? 0.5 : 1)), S, phi);
    this.tear(x, y, z, h.dx, h.dz, v, phi, S, more);
  }

  /** Stone the edge goes through: grit off both faces of the cut and on past him, and dust. */
  _grit(x, y, z, dx, dz, v, w, S, more) {
    const P = this.pen, F = this.sc.fx;
    for (let i = 0; i < (more ? 7 : 18) * S; i++) {
      const s = i & 1 ? 1 : -1, sp = P.rand(1.5, 8), on = P.rand(0.1, 0.55) * v;
      F.bit(x + P.rand(-0.2, 0.2), y + P.rand(-0.25, 0.25), z + P.rand(-0.2, 0.2), w.x * sp * s + dx * on - dz * s * 1.5, w.y * sp * s + P.rand(0.5, 3.4), w.z * sp * s + dz * on + dx * s * 1.5, P.rand(0.3, 0.75), i % 3 ? RAMP.dust : RAMP.steel, 1.6, -15, 2, 1);
    }
    for (let i = 0; i < 4; i++) P.blob(x + P.rand(-0.3, 0.3), y + P.rand(-0.2, 0.2), z + P.rand(-0.3, 0.3), dx * v * 0.2 + P.rand(-1.4, 1.4), P.rand(0.2, 0.9), dz * v * 0.2 + P.rand(-1.4, 1.4), P.rand(0.4, 0.8), 0.35 * S, 0.8 * S, 0.34, 0, K_SMOKE, 2.6, 0.4);
  }

  /** How this one ends, for both its halves: down behind him, or on out of the picture. By chance, never the same
   *  more than twice running. */
  _ending() {
    const E = this._e;
    let e = this.dice.r() < 0.5 ? 'ground' : 'off';
    if (E[0] === e && E[1] === e) e = e === 'off' ? 'ground' : 'off';
    E[1] = E[0];
    E[0] = e;
    return e;
  }

  /** The shot `h` as it is in the very picture the blade reaches it, at (x, y, z): still whole (the next opens it). */
  hold(x, y, z, h) {
    const o = this.whole;
    o.on = true;
    o.x = x;
    o.y = y;
    o.z = z;
    o.dx = h.dx;
    o.dz = h.dz;
    o.kind = h.kind;
    o.size = fin(h.size, 1);
    o.speed = fin(h.speed, 14);
    o.r = (LOOK[h.kind] ?? LOOK.blast).r * o.size;
    o.seed = this.pen.r() * 100;
    o.age = fin(h.ref?.age ?? h.ref?.t, 1);
    o.sseed = fin(h.ref?.seed, 0);
    o.attack = h.ref?.attack ?? '';
  }

  /** The shot `s` struck back (shotCut.js `sends`), by the code that drew it in his hands: on the steel, while that holds it,
   *  it is pressed flatter and flatter against it, still coming; let go, it is off with its head the way it goes now, drawn
   *  out long, and rounds as it flies. */
  struck(s, dt) {
    const P = this.pen, A = P.axes(), S = P._screen(P._s0, s.x, s.y, s.z), c = this._clip, r = s.ref;
    if (!S.ok || !r) return;
    const u = clamp01(s.seen / Math.max(0.02, s.free)), held = 1 - smoothstep(0.1, 0.55, s.path), press = held * (0.3 + 0.7 * Math.min(1, 1.6 * u)), long = smoothstep(0.3, 1.8, s.path) * (1 - 0.65 * smoothstep(3, 8, s.path)), on = s.path > 0.3 ? 1 : -1;
    const wx = s.vx * A.rx + s.vy * A.ry + s.vz * A.rz, wy = s.vx * A.ux + s.vy * A.uy + s.vz * A.uz, l = Math.hypot(wx, wy), way = Math.min(1, l * 2); // (one that goes straight at the camera has no way on the picture)
    s.seen += dt;
    c.press = true;
    c.px = S.px;
    c.py = S.py;
    c.nx = l > 1e-3 ? wx / l : 0;
    c.ny = l > 1e-3 ? wy / l : 1;
    c.sa = 1 + way * ((0.55 + 0.35 * s.k) * long - 0.7 * press);
    c.sb = 1 + way * (0.62 * press - 0.16 * long);
    c.k = 1 + 0.22 * held + 0.15 * s.k;
    c.thin = 1 - 0.4 * press;
    // (what it came with burns up on the steel; what it sheds as it goes is a tail of its own, below)
    this._his(s.x, s.y, s.z, s.vx * on, s.vz * on, fin(r.size, 1), on > 0 ? 0.1 : 14 * (1 - u) + 0.1, 0, on > 0 ? 1 : 0.1, fin(r.seed, 0), on > 0);
    c.press = false;
    if (on > 0) this._comet(s, fin(r.size, 1));
  }

  /** The tail of one struck back: its fire, drawn back from all round its shoulders to a point behind it, longer the faster it
   *  goes, a white thread through the middle; the head stays the broadest and the brightest of it. */
  _comet(s, size) {
    const P = this.pen, N = P.side(s.vx, s.vy, s.vz), nx = N.x, ny = N.y, nz = N.z, R = 0.5 * size, L = Math.min(s.path * 0.8, 0.7 + 0.038 * s.speed), tick = Math.floor(s.seen * 40) + s.id * 7, V = s;
    for (let i = -4; i <= 4; i++) {
      const f = i / 4, o = f * R, b = 0.55 * R * Math.sqrt(1 - 0.8 * f * f), l = L * (1 - 0.55 * Math.abs(f)) * (0.8 + 0.4 * hash(tick + i * 5.3)), e = o * 0.1;
      P.ink(V.x - V.vx * l + nx * e, V.y - V.vy * l + ny * e, V.z - V.vz * l + nz * e, V.x - V.vx * b + nx * o, V.y - V.vy * b + ny * o, V.z - V.vz * b + nz * o, 0.08, 0.86 - 0.14 * Math.abs(f), K_VOID, 0.1);
    }
    const C = P.cam(s.x, s.y, s.z, 1), m = 0.92 * L;
    P.line(C.x - s.vx * m, C.y - s.vy * m, C.z - s.vz * m, C.x, C.y, C.z, 0.075 * (0.8 + 0.3 * s.k) * size, 1, 1, 0.3, WHITE_GOLD, GOLD_GLOW);
  }

  /** His blast, `size` x, by the code that draws it in flight: at (x, y, z), going (dx, dz) unit at `speed`, falling
   *  `vy` m/s; `age`, `seed` its own; `hot`: struck back (it burns whiter: his own code knows one that is). */
  _his(x, y, z, dx, dz, size, speed, vy, age, seed, hot = false) {
    const F = this.own(), c = this._copy;
    if (typeof F?._printBlast !== 'function') return false;
    c.attack = '';
    c.x = x;
    c.y = y;
    c.z = z;
    c.dx = dx;
    c.dz = dz;
    c.size = size;
    c.speed = speed;
    c.age = age;
    c.seed = seed;
    c.y0 = 0;
    c.yLen = 1;
    c.yTo = Math.abs(vy) > 0.01 ? vy / Math.max(1, speed) : NaN;
    c.alive = true;
    c.returned = hot;
    F._printBlast(c, false);
    return true;
  }

  /** The wyrm's red orb at (x, y, z), by the hand that draws it in flight (dragon/bulletFx.js): an '@' in a turning 'O', in the red that is
   *  its warning. Whole, or the half of it that lies as `N` says (`_faces`): what is left of a ring on one side of a cut is a bracket, and
   *  so is half its core. `size` x its own, `k` what is left of its light. */
  _orb(x, y, z, attack, seed, age, N = null, size = 1, k = 1) {
    const F = this.game.dragon?.fx, c = this._cut, b = this._orbs;
    if (typeof F?._rec !== 'function' || !F.add) return;
    if (this._osrc !== F) {
      this._osrc = F;
      this._ofx = Object.create(F);
      this._ofx._spawn = (pool, o) => {
        o.oneFrame = true;
        o.life = 0;
        if (c.on) {
          // (its back is on its left: turned out from the cut, and as far off that as the ring's own side is)
          const s = (o.size = o.sizeEnd = o.size * c.size * 0.8);
          o.glyph = '(';
          o.rot = c.rot;
          o.x += c.bx * s * 0.2;
          o.y += c.by * s * 0.2;
          o.z += c.bz * s * 0.2;
        }
        for (let i = 0; i < 3; i++) o.colorEnd[i] = o.color[i] *= c.k;
        F._spawn(pool, o);
      };
    }
    c.on = !!N;
    c.k = k;
    c.size = size;
    if (N) {
      c.bx = N.bx;
      c.by = N.by;
      c.bz = N.bz;
      c.rot = F._screenRot(-N.bx, -N.by, -N.bz);
    }
    b.attack = attack;
    b.x = x;
    b.y = y;
    b.z = z;
    b.t = age;
    b.seed = seed;
    b.hold = b.acc = 0;
    drawBullet(this._ofx, b, 0);
  }

  /** ... and what the half sheds as it goes: the '!' and '#' of the orb's own tail. */
  _sheds(p, V, x, y, z, k, dt) {
    const F = this.game.dragon?.fx, P = this.pen, R = TELL_STYLE.red.color;
    if (typeof F?._rec !== 'function' || !F.add) return;
    for (p.shed += dt * 11 * k; p.shed >= 1; p.shed--) {
      F._col(R, 0.8 * k, R, 0.18);
      const o = F._rec(x + P.rand(-0.14, 0.14), y + P.rand(-0.14, 0.14), z + P.rand(-0.14, 0.14), P.rand(0.2, 0.34), 0.42, 0.1, P.r() < 0.5 ? '!' : '#');
      o.vx = -V.x * 1.6;
      o.vz = -V.z * 1.6;
      o.drag = 2;
      F._spawn(F.add, o);
    }
  }

  _whole() {
    const o = this.whole, L = LOOK[o.kind] ?? LOOK.blast, P = this.pen, A = P.axes(), C = P.cam(o.x, o.y, o.z, 0.6), x = C.x, y = C.y, z = C.z;
    o.on = false;
    if (o.kind === 'blast' && this._his(o.x, o.y, o.z, o.dx, o.dz, o.size, o.speed, 0, o.age, o.sseed)) return;
    if (L.shape === 'bow') {
      for (let s = -1; s <= 1; s += 2) this._horn(o.kind, x, y, z, o.dx, o.dz, -o.dz * s, o.dx * s, o.r, 1, 0);
      return;
    }
    if (o.kind === 'redOrb') {
      this._orb(o.x, o.y, o.z, o.attack, o.sseed, o.age);
      return;
    }
    if (o.kind === 'disc') {
      let lx = 0, ly = 0, lz = 0;
      for (let i = 0; i <= 18; i++) {
        const a = o.seed + (i / 9) * Math.PI, rx = x + Math.cos(a) * o.r, ry = y + Math.sin(a) * o.r * 0.25, rz = z + Math.sin(a) * o.r * 0.8;
        if (i) P.ink(lx, ly, lz, rx, ry, rz, 1.15, 1.15, i & 1 ? K_VOID : K_STEEL);
        P.blob(rx, ry, rz, 0, 0, 0, 0, 0.34, 0.34, 0.62, 0.62, K_VOID);
        lx = rx;
        ly = ry;
        lz = rz;
      }
      return;
    }
    for (let s = -1; s <= 1; s += 2) {
      P.half(x, y, z, o.r, A.rx, A.ry, A.rz, A.ux * s, A.uy * s, A.uz * s, L.body, L.fire, 0, o.seed);
      if (L.heart > 0) P.half(x, y, z, o.r * 0.4, A.rx, A.ry, A.rz, A.ux * s, A.uy * s, A.uz * s, L.heart, K_STEEL);
    }
    if (L.shape === 'lump') return;
    // (and its tail)
    const N = P.side(o.dx, 0, o.dz), nx = N.x, ny = N.y, nz = N.z;
    for (let i = -3; i <= 3; i++) {
      const w = (i / 3) * o.r * 0.9, l = o.r * (2.6 - 0.35 * Math.abs(i)) * (0.8 + 0.35 * hash(o.seed + i * 3.1));
      P.ink(x - o.dx * l + nx * w * 0.2, y + ny * w * 0.2, z - o.dz * l + nz * w * 0.2, x + nx * w, y + ny * w, z + nz * w, 0.16, 0.72, L.fire, 0.12);
    }
  }

  /** Fire the blade has gone through, coming apart: tongues of it dragged out along the cut both ways, slowing,
   *  curling up and going out, and the smoke they leave. (none of it straight on at him: what goes his way goes out to
   *  the sides faster yet, so he stands in the gap the blade made) */
  tear(x, y, z, dx, dz, v, phi, S = 1, more = false) {
    const P = this.pen, A = P.axes(), cx = Math.cos(phi), cy = Math.sin(phi), ux = A.rx * cx + A.ux * cy, uy = A.ry * cx + A.uy * cy, uz = A.rz * cx + A.uz * cy, n = Math.round((more ? 4 : 8) * S);
    // (off the two faces, never in the cut itself: that stays open, the blade's line stands in it)
    const wx = -A.rx * cy + A.ux * cx, wy = -A.ry * cy + A.uy * cx, wz = -A.rz * cy + A.uz * cx;
    for (let i = 0; i < n; i++) {
      const s = i & 1 ? 1 : -1, q = P.rand(2, 10.5), sp = q * s, on = P.rand(0.1, 0.75) * v * Math.min(1, q / 7), o = P.rand(0.2, 1.05) * S * s, c = P.rand(0.34, 0.62) * S * (i & 2 ? 1 : -1), l = P.rand(0.2, 0.48);
      P.blob(x + ux * o + wx * c, y + uy * o + wy * c, z + uz * o + wz * c, ux * sp + dx * on, uy * sp + P.rand(-0.4, 1.8), uz * sp + dz * on, l, P.rand(0.22, 0.38) * S, 0.08, P.rand(0.5, 0.85), 0.08, K_FIRE, 3.4, 2.6);
    }
    for (let i = 0; i < (more ? 1 : 3); i++) P.blob(x + dx * 0.3 * i, y + 0.15, z + dz * 0.3 * i, ux * P.rand(-1.6, 1.6) + dx * 2, P.rand(0.7, 1.7), uz * P.rand(-1.6, 1.6) + dz * 2, P.rand(0.5, 0.95), 0.28 * S, 0.85 * S, 0.3, 0, K_SMOKE, 2, 0.7);
  }

  /** Burning bits thrown out of a cut flame, most of them along the blade's way and on past him. */
  gobs(x, y, z, dx, dz, v, n, S = 1, phi = 0) {
    const P = this.dice, A = this.pen.axes(), cx = Math.cos(phi), cy = Math.sin(phi);
    for (let i = 0; i < n; i++) {
      const p = this._next(), w = (i & 1 ? 1 : -1) * P.rand(2.2, 6), o = 0.13 * w * S, on = P.rand(0.12, 0.6) * v, q = P.rand(0.4, 2.2) * (i & 1 ? 1 : -1) * Math.sign(-dz * A.rx * cx + dx * A.rz * cx || 1);
      p.type = 'gob';
      p.kind = 'ember';
      p.fire = K_FIRE;
      p.size = S;
      p.r = P.rand(0.16, 0.27) * (0.8 + 0.3 * S);
      p.x = p.px = x + dx * 0.1 + A.rx * cx * o;
      p.y = y + 0.3 * S * (i & 2 ? 1 : -1);
      p.z = p.pz = z + dz * 0.1 + A.rz * cx * o;
      p.vx = dx * on + (A.rx * cx) * w - dz * q;
      p.vy = P.rand(1.4, 4.6) + Math.abs(cy * w) * 0.35;
      p.vz = dz * on + (A.rz * cx) * w + dx * q;
      p.g = 13;
      p.life = P.rand(1.5, 2.7);
      p.body = P.rand(0.8, 1.1);
    }
  }

  // ---------------------------------------------------------------- a step
  update(dt) {
    const W = this.game.world;
    for (const p of this.a) {
      if (!p.on) continue;
      p.age += dt;
      p.px = p.x;
      p.pz = p.z;
      if (p.type === 'gob') {
        this._fall(p, dt);
        continue;
      }
      // (the blade drags on them as they part; then they are off, as fast as it came)
      const go = p.v * (DRAG + (1 - DRAG) * smoothstep(0, SLOW, p.age)) * dt;
      p.x += p.dx * go;
      p.z += p.dz * go;
      p.path += go;
      p.vy -= p.g * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      if (!Number.isFinite(p.x + p.y + p.z) || p.age > p.life) {
        this._off(p);
        continue;
      }
      // what stands behind him takes it
      if (W?.destructibles?.stop) {
        const o = this._blow;
        o.dx = p.dx;
        o.dz = p.dz;
        o.y = p.y;
        if (W.destructibles.stop(p.px, p.pz, p.x, p.z, p.r * 0.8, 0.3 * p.size, o)) {
          this._crash(p, false);
          continue;
        }
      }
      if (p.y <= 0.16) {
        p.y = 0.16;
        this._crash(p, true);
      }
    }
  }

  /** A gob: down in an arc, on a little way through the grass, slower and slower, then it lies and burns. (nothing bounces) */
  _fall(p, dt) {
    if (p.age > p.life) {
      this._off(p);
      return;
    }
    if (p.burn > 0) {
      // (the grass round it catches and is left black)
      const was = p.burn;
      p.burn += dt;
      if (was < 0.35 && p.burn >= 0.35) this.game.world?.scorch?.burnCircle?.(p.x, p.z, 0.3 + 0.9 * p.r, 0.42, 0.8);
      return;
    }
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    if (p.hits) {
      const k = Math.exp(-dt * 11);
      p.vx *= k;
      p.vz *= k;
      if (Math.hypot(p.vx, p.vz) < 0.5) this._rest(p);
      return;
    }
    p.vy -= p.g * dt;
    p.y += p.vy * dt;
    if (p.y > 0.1) return;
    p.y = 0.1;
    p.vy = 0;
    p.vx *= 0.6;
    p.vz *= 0.6;
    p.hits = 1;
    this.game.world?.scorch?.burnCircle?.(p.x, p.z, 0.16 + 0.5 * p.r, 0.34, 0.75);
  }

  /** A gob has come to rest: what is left of its life it burns there. */
  _rest(p) {
    const q = this.game.player?.position, near = q ? Math.hypot(p.x - q.x, p.z - q.z) < BARE : false;
    p.burn = 1e-3;
    p.life = p.age + (near ? 0.3 : 0.7 + 1.1 * hash(p.seed * 3.3));
    let n = 0, old = null;
    for (const o of this.a) {
      if (!o.on || o.type !== 'gob' || !(o.burn > 0) || o.life - o.age < 0.5) continue;
      n++;
      if (!old || o.burn > old.burn) old = o;
    }
    if (n > LYING && old) old.life = old.age + 0.5;
  }

  /** It has met the floor, or a thing standing: half a shot's burst, low, the way it was going, and its mark. */
  _crash(p, floor) {
    const W = this.game.world, L = LOOK[p.kind] ?? LOOK.blast, P = this.pen, k = p.size * L.burst, busy = this.sc.shots?.n > 0;
    p.on = true; // (held till the end: what it throws takes other places)
    // (with more of them in the air it goes down with less of a show: what is bright then is what still hurts)
    this.sc.fx.land(p.x, Math.max(0.12, p.y), p.z, p.dx, p.dz, Math.min(1.5, k) * (busy ? 0.6 : 1), p.fire, floor);
    if (p.fire === K_FIRE) this._flare(p, k);
    else if (p.type === 'lump') this._breaks(p, k);
    else if (floor && p.fire !== K_STEEL) W?.scorch?.burnCircle?.(p.x, p.z, 0.32 + 0.22 * k, 0.4, 0.8);
    if (floor) {
      // (what stands about where it lands takes some of it. Its reach begins over the slabs, y - r: the floor's own stones stay
      //  where they are, or a fight's worth of halves would leave bare ground wherever they come down)
      const o = this._blow, D = W?.destructibles;
      o.dx = p.dx;
      o.dz = p.dz;
      o.y = 1.1;
      o.src = D?.swing?.() ?? -1;
      D?.strike?.(p.x + p.dx * 0.4, p.z + p.dz * 0.4, 0.75, 0.3 * k, o);
      o.src = -1;
    }
    if (!floor) {
      this._off(p);
      return;
    }
    const m = this._mark;
    m.dx = p.dx;
    m.dz = p.dz;
    m.kind = 'dash';
    m.power = m.r = 0.4 + 0.2 * k;
    m.len = 0.9 + 0.5 * k;
    m.hot = busy ? 0.3 : 0.6;
    W?.groundBlow?.(p.x, p.z, m);
    this.sc.sound('land', p.x, p.z, clamp01(k * 0.6));
    this._off(p);
  }

  /** Half a flame comes down: it splashes, low, the way it was going, and the grass keeps some of it. */
  _flare(p, k) {
    const P = this.pen, W = this.game.world;
    for (let i = 0; i < 9; i++) {
      const s = P.rand(-1, 1), sp = P.rand(1, 5.5) * (0.6 + 0.4 * k);
      P.blob(p.x, 0.3, p.z, p.dx * sp - p.dz * s * 3, P.rand(0.3, 2.4), p.dz * sp + p.dx * s * 3, P.rand(0.26, 0.5), P.rand(0.5, 0.8) * (0.6 + 0.4 * k), 0.2, P.rand(0.6, 0.95), 0, K_FIRE, 2.6, 1.2);
    }
    for (let i = 0; i < 2; i++) P.blob(p.x, 0.5, p.z, P.rand(-0.5, 0.5), P.rand(0.5, 1), P.rand(-0.5, 0.5), P.rand(0.6, 1), 0.5, 1.2, 0.35, 0, K_SMOKE, 1.4, 0.3);
    W?.scorch?.burnCircle?.(p.x, p.z, 0.5 + 0.4 * k, 0.45, 0.9);
    P.light(p.x, 0.7, p.z, L_FIRE, 1.8 * k, 4.5, 0.3, 0.26);
    this.gobs(p.x, 0.35, p.z, p.dx, p.dz, 5, p.kind === 'fireball' ? 3 : 1, 0.8 * k, 0);
  }

  // ---------------------------------------------------------------- drawn, once a frame (between the pen's begin and end)
  draw(dt) {
    if (this.whole.on) this._whole();
    for (const p of this.a) {
      if (!p.on) continue;
      p.seen += dt;
      if (p.type === 'gob') this._gob(p, dt);
      else if (p.type === 'arc') this._arc(p, dt);
      else if (p.type === 'bow') this._bow(p, dt);
      else if (p.type === 'lump') this._lump(p, dt);
      else this._half(p, dt);
      p.drawn = p.path;
    }
  }

  /** The way it is going, a unit vector, off its last step. */
  _way(p, o) {
    o.x = p.dx * p.v;
    o.y = p.vy;
    o.z = p.dz * p.v;
    const l = Math.hypot(o.x, o.y, o.z) || 1;
    o.x /= l;
    o.y /= l;
    o.z /= l;
    return o;
  }

  /** The way its fire trails, a unit vector: at the cut still back up the way the shot came (that is where it burned), and
   *  round to its own way as it flies off on it. */
  _trails(p, V) {
    const o = (this._t ??= { x: 0, y: 0, z: 0 }), k = smoothstep(0.1, TRAILS, p.path);
    o.x = p.hx + (V.x - p.hx) * k;
    o.y = V.y * k;
    o.z = p.hz + (V.z - p.hz) * k;
    const l = Math.hypot(o.x, o.y, o.z) || 1;
    o.x /= l;
    o.y /= l;
    o.z /= l;
    return o;
  }

  /** How a half lies on the picture: (ax..) along its flat face, (bx..) out toward its round back. As the blade cut it,
   *  then swung round, the short way, to lie along its own flight with its back to the outside: a split comet. (one that
   *  flies at the camera has no way on the picture: it stays as it was cut) */
  _faces(p, V) {
    const A = this.pen.axes(), o = this._f, phi = this.sc.fx.way(p.cx, p.cy, p.cz, p.alt).phi, r = p.bx * A.rx + p.by * A.ry + p.bz * A.rz, u = p.bx * A.ux + p.by * A.uy + p.bz * A.uz;
    let n = phi + (u * Math.cos(phi) - r * Math.sin(phi) >= 0 ? 0.5 : -0.5) * Math.PI;
    const wx = V.x * A.rx + V.y * A.ry + V.z * A.rz, wy = V.x * A.ux + V.y * A.uy + V.z * A.uz, l = Math.hypot(wx, wy);
    if (l > 0.1) {
      const lx = p.lx * A.rx + p.lz * A.rz, ly = p.lx * A.ux + p.lz * A.uz, f = Math.atan2(wy, wx), to = f + (lx * -wy + ly * wx >= 0 ? 0.5 : -0.5) * Math.PI, d = to - n;
      n += Math.atan2(Math.sin(d), Math.cos(d)) * smoothstep(0.03, 0.17, p.age) * smoothstep(0.1, 0.4, l);
    }
    const c = Math.cos(n), s = Math.sin(n);
    o.nx = c;
    o.ny = s;
    o.bx = A.rx * c + A.ux * s;
    o.by = A.ry * c + A.uy * s;
    o.bz = A.rz * c + A.uz * s;
    o.ax = A.rx * s - A.ux * c;
    o.ay = A.ry * s - A.uy * c;
    o.az = A.rz * s - A.uz * c;
    return o;
  }

  /** How far a half has slipped along the cut (its own way along it), and off it: while the hit-stop still holds. Into
   *  `_o`: where it is drawn. */
  _parted(p, N) {
    // (one the blade went through on its way to another stands open at once: the stop that holds the world is that other's)
    const o = (this._o ??= { x: 0, y: 0, z: 0, k: 1 }), W = this.sc.fx.way(p.cx, p.cy, p.cz, p.alt), k = smoothstep(0, 0.085, p.seen), g = (p.fire === K_FIRE ? 0.14 + 0.08 * p.size : 0.09 + 0.07 * p.size) * (0.35 + 0.65 * k) + (p.more ? 0.24 * p.size * smoothstep(0, 0.045, p.seen) : 0), l = SLIP * p.size * k * (p.side > 0 ? 1 : -1);
    o.x = p.x + N.bx * g + W.x * l;
    o.y = p.y + N.by * g + W.y * l;
    o.z = p.z + N.bz * g + W.z * l;
    o.k = this._burned(p);
    return o;
  }

  _half(p, dt) {
    const P = this.pen, V = this._way(p, (this._v ??= { x: 0, y: 0, z: 0 })), t = p.age, fire = p.fire === K_FIRE, N = this._faces(p, V), T = this._trails(p, V), { ax, ay, az, bx, by, bz } = N, O = this._parted(p, N), ox = O.x, oy = O.y, oz = O.z, left = O.k, r = p.r * left;
    // (what is cut is spent: it sinks as it passes him, so what still burns bright out there is what still hurts)
    const out = p.fade ? clamp01(t / p.life) ** 1.6 : p.end === 'off' ? smoothstep(p.life - 0.2, p.life, t) : 0, cool = this._spent(p) * (1 - 0.8 * out);
    // the face the blade left: white-hot, cooling into its own colour
    const w = Math.exp(-p.seen * 8);
    if (p.fire === K_RED) {
      this._orb(ox, oy, oz, p.attack, p.sseed, p.sage + p.seen, N, left, cool);
      // (its open face, white-hot: of the one he swung at only, or a handful of them is a stack of white lines)
      const e = 0.62 * r;
      if (w > 0.4 && !p.more) P.ink(ox - ax * e, oy - ay * e, oz - az * e, ox + ax * e, oy + ay * e, oz + az * e, 1.5 * w, 1.5 * w, K_STEEL);
      this._sheds(p, V, ox, oy, oz, cool, dt);
      return;
    }
    if (p.kind === 'blast') {
      // his own blast, by his own hand: only the half of it on this side of the cut
      const S = P._screen(P._s0, ox, oy, oz), c = this._clip;
      if (!S.ok) return;
      c.on = true;
      c.px = S.px;
      c.py = S.py;
      c.nx = N.nx;
      c.ny = N.ny;
      c.k = cool;
      c.white = 0.55 + 0.45 * smoothstep(0.07, 0.2, p.seen);
      const flat = Math.hypot(T.x, T.z) || 1, did = this._his(ox, oy, oz, T.x / flat, T.z / flat, p.size * left, p.v * left, p.vy * left, p.sage + p.seen, p.sseed);
      c.on = false;
      if (did && p.bare) return;
      if (did) {
        // (no longer than the half is seen to be: that is short behind, and shrinks as it cools)
        const C = P.cam(ox, oy, oz, 1.1), e = 0.55 * p.size * left * (0.5 + 0.5 * cool), on = (ax * V.x + ay * V.y + az * V.z) * smoothstep(0.03, 0.17, p.age), f = e * (1 - 0.5 * Math.max(0, -on)), g = e * (1 - 0.5 * Math.max(0, on)), h = (0.8 + 0.25 * w) * cool;
        P.ink(C.x - ax * g, C.y - ay * g, C.z - az * g, C.x + ax * f, C.y + ay * f, C.z + az * f, h, h, w > 0.5 ? K_STEEL : K_VOID);
        return;
      }
    }
    const C = P.cam(ox, oy, oz, 0.6), x = C.x, y = C.y, z = C.z, beat = fire ? 0.92 + 0.16 * hash(Math.floor(t * 24) + p.seed) : 1 + 0.07 * Math.sin((t + p.seed) * 38);
    P.half(x, y, z, r * beat * (1 - 0.5 * out), ax, ay, az, bx, by, bz, p.body * cool, p.fire, fire ? 0.1 : 0, p.seed + (fire ? Math.floor(t * 20) : 0));
    const hot = p.heart * clamp01(1 - t / 0.24);
    if (hot > 0.1) P.half(x, y, z, r * 0.34, ax, ay, az, bx, by, bz, hot, K_STEEL);
    const e = r * (0.45 + 0.5 * w);
    P.ink(x - ax * e, y - ay * e, z - az * e, x + ax * e, y + ay * e, z + az * e, (0.85 + 0.85 * w) * (0.4 + 0.6 * cool), (0.85 + 0.85 * w) * (0.4 + 0.6 * cool), !fire && w > 0.35 ? K_STEEL : p.fire);
    // its tail, as the whole shot's: as wide as it is where it leaves it, drawn out to a point behind it
    const tl = Math.min(1.5 * p.size * left, 0.2 + p.path * 0.75) + r * 0.4, tick = Math.floor(t * 30);
    for (let i = 0; i <= 5; i++) {
      const o = (i / 5) * 0.94 * r, b = 0.25 * Math.sqrt(Math.max(0, r * r - o * o)), l = tl * (1 - 0.5 * (i / 5) ** 2) * (0.82 + 0.3 * hash(tick + i * 5.3 + p.seed)), n = o * 0.22;
      P.ink(x - T.x * l + bx * n, y - T.y * l + by * n, z - T.z * l + bz * n, x - T.x * b + bx * o, y - T.y * b + by * o, z - T.z * b + bz * o, 0.16, (0.78 - 0.06 * i) * cool, p.fire, 0.12);
    }
    this._shed(p, V, dt, 0.6 * r, fire, cool, bx * 0.4 * r, by * 0.4 * r, bz * 0.4 * r);
  }

  /** x its size: what has not burned away of it yet (LEFT, by the time it goes by him). */
  _burned(p) {
    return 1 - (1 - LEFT * (p.more ? 0.85 : 1)) * smoothstep(0.02, 0.17, p.age + 0.35 * Math.min(0.06, p.seen));
  }

  /** What is left of its burning, 1 .. 0: a little less while more of them are still coming at him (what burns brightest is
   *  what still hurts), but never so little that the cut is the smallest thing on the picture. */
  _spent(p) {
    const more = this.sc.shots?.n > 0, low = p.fire === K_FIRE ? (more ? 0.42 : 0.55) : more ? 0.6 : 0.75;
    return 1 - (1 - low) * clamp01((p.age - 0.03) / (more ? 0.24 : 0.3));
  }

  /** Heat falling out behind it along what it has flown since the last frame, and letters of it. */
  _shed(p, V, dt, size, fire, k = 1, ox = 0, oy = 0, oz = 0) {
    if (!(dt > 0) || !(p.path > p.drawn)) return;
    const P = this.pen, step = Math.min(1.4, p.path - p.drawn), n = Math.min(6, 2 + Math.round(step * 5)), own = fire ? EMBER : p.fire === K_STEEL ? GREY : GOLD, end = fire ? EMBER_END : p.fire === K_STEEL ? GREY_END : GOLD_END;
    for (let i = 0; i < n; i++) {
      const b = p.r * 0.5 + step * ((i + P.r()) / n);
      P.blob(p.x + ox - V.x * b + P.rand(-0.1, 0.1), p.y + oy - V.y * b + P.rand(-0.1, 0.1), p.z + oz - V.z * b + P.rand(-0.1, 0.1), V.x * 1.4 + P.rand(-0.4, 0.4), P.rand(0, fire ? 1 : 0.5), V.z * 1.4 + P.rand(-0.4, 0.4), P.rand(0.14, 0.27), size, 0.18, 0.46 * k, 0, p.fire, 2, fire ? 1 : 0);
    }
    if (P.r() < dt * 26) P.spark(p.x, p.y, p.z, V.x * 3 + P.rand(-1.8, 1.8), P.rand(-0.5, 2), V.z * 3 + P.rand(-1.8, 1.8), P.rand(0.25, 0.5), P.rand(0.14, 0.19), GLYPHS, own, end, 1.4, -8);
  }

  /** Half the wheel: an arc of its rim, still turning about where its middle was. */
  _arc(p, dt) {
    const P = this.pen, V = this._way(p, (this._v ??= { x: 0, y: 0, z: 0 })), sp = p.rot * 3 + p.seed + (p.side > 0 ? 0 : Math.PI), R = p.r * this._burned(p), tilt = 0.25 + 0.5 * p.age, cool = this._spent(p), w = Math.exp(-p.age * 7);
    let lx = 0, ly = 0, lz = 0;
    for (let i = 0; i <= 9; i++) {
      const a = sp + (i / 9) * Math.PI, x = p.x + Math.cos(a) * R, y = p.y + Math.sin(a) * R * tilt * p.side, z = p.z + Math.sin(a) * R * 0.8;
      if (i) P.ink(lx, ly, lz, x, y, z, 1.15 * cool, 1.15 * cool, i & 1 || w < 0.3 ? K_VOID : K_STEEL);
      P.blob(x, y, z, 0, 0, 0, 0, 0.34, 0.34, 0.62 * cool, 0.62 * cool, K_VOID);
      lx = x;
      ly = y;
      lz = z;
      if (i === 0 || i === 9) P.blob(x, y, z, 0, 0, 0, 0, 0.3, 0.3, 1.4 * w + 0.45 * cool, 1.4 * w + 0.45 * cool, w > 0.2 ? K_STEEL : K_VOID);
    }
    this._shed(p, V, dt, 0.36, false, cool);
  }

  /** One side of a blade of air, from the middle of it to its horn: bowed back from the way (dx, dz) it goes, out to the side (sx, sz), `R` m; `k` x its
   *  heat, `w` 0..1 how white the end is that the steel left. The wall out of the Lord's palm is as tall as a man. */
  _horn(kind, x, y, z, dx, dz, sx, sz, R, k, w) {
    const P = this.pen, F = this.sc.fx.ownKind(kind), wall = kind === 'push', n = wall ? 3 : 1;
    for (let j = 0; j < n; j++) {
      const h = wall ? 0.5 * (j - 1) : 0;
      for (let b = 0; b < 2; b++) {
        let lx = 0, ly = 0, lz = 0, lh = 0;
        for (let i = 0; i <= 6; i++) {
          const u = i / 6, m = 0.62 * R * u * u + 0.34 * b, o = R * u * (b ? 0.72 : 1), q = (b ? 0.5 : 1) * (1.15 - 0.62 * u) * k + (b ? 0 : 0.9 * w * (1 - u) ** 3);
          const qx = x + sx * o - dx * m, qy = Math.max(0.12, y + h + 0.1 * (1 - u)), qz = z + sz * o - dz * m;
          if (i) P.ink(lx, ly, lz, qx, qy, qz, lh, q, b || F === K_STEEL ? F : i < 5 ? K_STEEL : F);
          lx = qx;
          ly = qy;
          lz = qz;
          lh = q;
        }
      }
    }
  }

  /** Half of it, going on. */
  _bow(p, dt) {
    const V = this._way(p, (this._v ??= { x: 0, y: 0, z: 0 })), out = p.end === 'off' ? smoothstep(p.life - 0.25, p.life, p.age) : 0, cool = this._spent(p) * (1 - 0.9 * out), g = 0.07 + 0.1 * smoothstep(0, 0.085, p.seen), W = this.sc.fx.way(p.cx, p.cy, p.cz, p.alt), l = SLIP * p.size * p.side * smoothstep(0, 0.085, p.seen);
    this._horn(p.kind, p.x + p.lx * g + W.x * l, p.y + W.y * l, p.z + p.lz * g + W.z * l, p.dx, p.dz, p.lx, p.lz, p.r * this._burned(p), cool, Math.exp(-p.seen * 8));
    this._shed(p, V, dt, 0.3, false, cool * 0.7);
  }

  /** Half a stone, or half a piece of the world: a dark lump with a broken outline and one flat face, white where the steel went through it; it tumbles, and
   *  dust comes off it. */
  _lump(p, dt) {
    const P = this.pen, V = this._way(p, (this._v ??= { x: 0, y: 0, z: 0 })), N = this._faces(p, V), O = this._parted(p, N), { ax, ay, az, bx, by, bz } = N, C = P.cam(O.x, O.y, O.z, 0.5), x = C.x, y = C.y, z = C.z, w = Math.exp(-p.seen * 6), out = p.end === 'off' ? smoothstep(p.life - 0.2, p.life, p.age) : 0, r = p.r, k = 1 - out;
    P.half(x, y, z, r, ax, ay, az, bx, by, bz, p.body * k, K_STEEL, 0.06, p.seed);
    let lx = 0, ly = 0, lz = 0;
    for (let i = 0; i <= 5; i++) {
      const a = (i / 5) * Math.PI, q = r * (i % 5 ? 0.86 + 0.34 * hash(p.seed + i * 2.7) : 1.04), c = Math.cos(a) * q, s = Math.sin(a) * q, qx = x + ax * c + bx * s, qy = y + ay * c + by * s, qz = z + az * c + bz * s;
      if (i) P.ink(lx, ly, lz, qx, qy, qz, 0.85 * k, 0.85 * k, K_STEEL);
      lx = qx;
      ly = qy;
      lz = qz;
    }
    const e = 0.96 * r, h = (0.6 + 1.3 * w) * k;
    P.ink(x - ax * e, y - ay * e, z - az * e, x + ax * e, y + ay * e, z + az * e, h, h, K_STEEL);
    if (dt > 0 && p.path > p.drawn && P.r() < dt * 40) P.blob(p.x, p.y, p.z, V.x * 1.5 + P.rand(-0.4, 0.4), P.rand(0, 0.6), V.z * 1.5 + P.rand(-0.4, 0.4), P.rand(0.3, 0.55), 0.24 * p.size, 0.6 * p.size, 0.32, 0, K_SMOKE, 2, 0.3);
  }

  /** It comes down, or meets something: it goes to rubble. */
  _breaks(p, k) {
    const P = this.pen, F = this.sc.fx;
    for (let i = 0; i < 14; i++) {
      const s = P.rand(-1, 1), sp = P.rand(1, 7) * (0.5 + 0.5 * k);
      F.bit(p.x, Math.max(0.15, p.y), p.z, p.dx * sp - p.dz * s * 4, P.rand(1.5, 5), p.dz * sp + p.dx * s * 4, P.rand(0.4, 0.9), i % 3 ? RAMP.dust : RAMP.steel, 0.9, -15, 1, 1);
    }
    for (let i = 0; i < 4; i++) P.blob(p.x, 0.3, p.z, p.dx * 2 + P.rand(-2, 2), P.rand(0.3, 1), p.dz * 2 + P.rand(-2, 2), P.rand(0.5, 0.95), 0.4, 1.1, 0.36, 0, K_SMOKE, 2.2, 0.3);
  }

  _gob(p, dt) {
    const P = this.pen, tick = Math.floor(p.age * 22), f = 0.8 + 0.4 * hash(tick + p.seed), left = clamp01((p.life - p.age) / 0.55), lie = p.burn > 0;
    // in the air a knot of flame drawn out behind it; on the floor a small flame that licks up and sinks
    if (!lie) {
      const l = Math.hypot(p.vx, p.vy, p.vz) || 1, b = Math.min(0.75, 0.05 * l);
      // (it comes out of the flame it was part of: it is seen as that thins, not on top of it)
      const hot = (0.72 + 0.3 * Math.exp(-p.age * 7)) * p.body * (0.3 + 0.7 * clamp01(p.age / 0.11));
      P.blob(p.x, p.y, p.z, 0, 0, 0, 0, p.r * 1.9 * f, p.r * 1.9 * f, hot, hot, K_FIRE);
      P.ink(p.x - (p.vx / l) * b, p.y - (p.vy / l) * b, p.z - (p.vz / l) * b, p.x, p.y, p.z, 0.22, 0.9 * hot, K_FIRE);
      if (P.r() < dt * 34) P.blob(p.x, p.y, p.z, p.vx * 0.12, P.rand(0.2, 0.9), p.vz * 0.12, P.rand(0.2, 0.36), p.r * 1.7, 0.1, 0.5, 0, K_FIRE, 2, 1);
      return;
    }
    const h = left * p.body * (0.6 + 0.4 * Math.exp(-p.burn * 3));
    P.blob(p.x, 0.16, p.z, 0, 0, 0, 0, p.r * 2.1 * f, p.r * 2.1 * f, 0.95 * h, 0.95 * h, K_FIRE);
    // small flames on the grass, more of them as it catches, leaning the way the wind goes
    const w = this.game.world?.life?.wind, wx = 0.09 * fin(w?.dirX) * fin(w?.level), wz = 0.09 * fin(w?.dirZ) * fin(w?.level), wide = 0.44 * Math.min(1, p.burn / 0.6);
    for (let i = 0; i < 4; i++) {
      const a = p.seed * 7.1 + i * 2.2, o = i ? wide * (0.45 + 0.55 * hash(p.seed + i)) : 0, x = p.x + Math.cos(a) * o, z = p.z + Math.sin(a) * o, g = hash(tick * 0.7 + i * 3.7 + p.seed), tall = (0.2 + 0.5 * g) * (i ? 0.75 : 1) * left;
      P.ink(x, 0.1, z, x + wx + 0.14 * (hash(tick + i * 1.3) - 0.5), 0.16 + tall, z + wz, 1.15 * h, 0.28 * h, K_FIRE);
      if (i) P.blob(x, 0.14, z, 0, 0, 0, 0, p.r * 1.4 * (0.7 + 0.5 * g), p.r * 1.4 * (0.7 + 0.5 * g), 0.7 * h, 0.7 * h, K_FIRE);
    }
    if (P.r() < dt * 11 * left) P.spark(p.x, 0.25, p.z, P.rand(-0.4, 0.4), P.rand(0.7, 1.7), P.rand(-0.4, 0.4), P.rand(0.35, 0.7), 0.15, FEW, EMBER, EMBER_END, 1, 0.4);
  }
}

