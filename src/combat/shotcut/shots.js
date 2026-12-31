// Every shot of the boss in the air, in one shape (ADR-shot-cut), so the blade's rules know nothing of who
// threw it: { kind (tuning.js SHOT_KINDS), x, y, z, dx, dz (its way, unit), speed, r, size, red, huge, eta (s to
// the hero's body; Infinity: it will not reach him), along (m from him along its way), low (s till a falling one
// is down where a blade is), ref, src }. Read each step, in a pool.
//   due(h, m)             s until a blade that reaches `m` ahead of him can have it
//   thrown()              the straight shot his hand is about to let go, as one of these (`wait`: s till it does)
//   nudge(h, dx, dy, dz)  moves the real one a little: the last of its way bends to where the blade will be
//   slim(h, r)            and a broad one is `r` m round to him till then: it cannot touch him before the blade is there
//   take(h)               puts the real one out (no burst, no hit: the pieces carry on, pieces.js)
//   turn(h)               turns the real one round: it stays the boss's own shot, moved and drawn by the code that
//                         always did (its `sent` mark: it can hurt nobody of his choosing any more), and from then on
//   steer(src, ref, ...)  says which way it goes, each step
//   at(src, ref, out)     where it is; null once it is out
//
// Covered: Tian Lei's thrown shots (ascendant/fx.js `shots`: blasts, the disc, the great orb) and the Cinder
// Wyrm's bullets and fireballs (dragon/bullets.js, dragon/fx.js `projectiles`). His beams are not here: they
// ask the blade themselves (kiBeam.js → ShotCut.meetBeam). A new boss's shots: a `_from` of their own.
import { SHOT_KINDS } from './tuning.js';
import { TELL } from '../rules.js';
import { BULLET } from '../../entities/dragon/bullets.js';
import { TUNING as WYRM } from '../../entities/dragon/tuning.js';

const MAX = 96;
const CHEST = 1.4; // m up: where a falling one lands on him
const HIGH = 2.6; // m up: from here down the blade can have it
const OUT = 3.7; // m up: ... and a long blade, if it is well out in front of him yet
const SHELL_G = WYRM.attacks.fireball.gravity; // (a fireball falls in an arc)

export class ShotList {
  constructor(game) {
    this.game = game;
    this.n = 0;
    this.great = false;
    this.list = Array.from({ length: MAX }, () => ({ kind: 'blast', x: 0, y: 0, z: 0, dx: 0, dz: 1, speed: 0, r: 0.5, red: false, huge: false, size: 1, eta: Infinity, along: 0, ref: null, src: '', gone: false, g: 0, low: 0, out: 0, vy: 0, wait: 0 }));
    this._next = { ...this.list[0] };
  }

  /** The shot his palm is about to let go: read off his windup, so that a swing which goes out to a fast one may be begun
   *  before it is in the air, as a player who reads him does. Null: none (or none that flies straight from his hand). */
  thrown() {
    const d = this.game.dragon, a = d?.brain?.act, p = this.game.player;
    if (!a?.beats || !p || d.mode !== 'act' || !d.ki?.shots) return null;
    for (const b of a.beats) {
      const R = b.def?.release, t = b.impact - a.t; // (just let go, it is not among the others till the next step)
      if (!R || b.feint || !(t > -0.018)) continue;
      const h = this._next, q = p.position, dx = q.x - d.position.x, dz = q.z - d.position.z, l = Math.hypot(dx, dz) || 1;
      h.size = Number.isFinite(R.size) ? R.size : 1;
      h.speed = Number.isFinite(R.speed) ? R.speed : 15;
      h.r = Number.isFinite(R.radius) ? R.radius : 0.5;
      h.dx = dx / l;
      h.dz = dz / l;
      // (his palm is some 0.55 m out as it leaves it, and it takes its first step on the next)
      h.x = d.position.x + h.dx * 0.55;
      h.y = 1.15;
      h.z = d.position.z + h.dz * 0.55;
      h.along = Math.max(0, l - 0.55);
      h.wait = t + 1 / 60;
      h.eta = h.wait + Math.max(0, h.along - h.r - (p.radius ?? 0.45)) / h.speed;
      return h;
    }
    return null;
  }

  /** s until the head of a beam he is about to let out is on the hero; Infinity: none is coming. `great`: it is his ultimate. */
  beamDue() {
    const d = this.game.dragon, a = d?.brain?.act;
    if (!a?.beats || d.mode !== 'act' || !d.ki?.beams) return Infinity;
    for (const b of a.beats) {
      if (!b.def?.beam || b.feint) continue;
      const t = b.impact - a.t + 0.02;
      if (t <= -0.05) continue;
      this.great = b.def.beam.kind === 'great';
      return Math.max(0, t);
    }
    return Infinity;
  }

  /** Read them all; the count. `aim`: the one he is swinging at (its own record): it is on its way to his blade, so by its own arc a
   *  falling one would come down short of him, and it is still coming. */
  collect(aim = null) {
    this.n = 0;
    const d = this.game.dragon, p = this.game.player?.position;
    if (!d || !p) return 0;
    const S = d.fx?.shots;
    if (Array.isArray(S) && d.ki?.shots) this._ascendant(S);
    if (d.bullets?.pool) this._wyrm(d);
    const pr = this.game.player.radius ?? 0.45;
    for (let i = 0; i < this.n; i++) {
      const h = this.list[i];
      if (h.g > 0) {
        // (lobbed: s until it is down at his chest, if that is where he stands)
        const t = (h.vy + Math.sqrt(Math.max(0, h.vy * h.vy + 2 * h.g * (h.y - CHEST)))) / h.g;
        const lx = h.x + h.dx * h.speed * t - p.x, lz = h.z + h.dz * h.speed * t - p.z, R = h.r + pr + 0.5;
        h.eta = t > 0 && (lx * lx + lz * lz < R * R || (aim && h.ref === aim)) ? t : Infinity;
        h.along = t * Math.max(4, h.speed);
        // (close in it drops from almost overhead: near enough long before it is low enough)
        const down = (y) => (h.y <= y && h.vy <= 0 ? 0 : (h.vy + Math.sqrt(Math.max(0, h.vy * h.vy + 2 * h.g * (h.y - y)))) / h.g);
        h.low = down(HIGH);
        h.out = down(OUT);
        continue;
      }
      const rx = p.x - h.x, rz = p.z - h.z, along = rx * h.dx + rz * h.dz, across = Math.abs(rz * h.dx - rx * h.dz);
      h.along = along;
      h.eta = across > h.r + pr + 0.3 || along < -h.r || !(h.speed > 0.5) ? Infinity : Math.max(0, along - h.r - pr) / h.speed;
    }
    return this.n;
  }

  due(h, m) {
    const v = Math.max(1, h.speed);
    return h.g > 0 ? Math.max(h.eta - m / v, this.low(h, m)) : h.wait + (h.along - m - (h.huge ? 0.8 : 0)) / v;
  }

  /** s until a falling one is down where a blade that reaches `m` can have it. */
  low(h, m) {
    if (!(h.g > 0)) return 0;
    return m > 2.3 && h.along - h.out * Math.max(1, h.speed) > 0.75 * m ? h.out : h.low;
  }

  _put(kind, ref, src, x, y, z, dx, dz, speed, r, red, huge, g = 0, vy = 0, size = 1) {
    if (this.n >= MAX || !Number.isFinite(x + y + z + dx + dz + speed)) return;
    const h = this.list[this.n++];
    h.kind = SHOT_KINDS[kind] ? kind : 'blast';
    h.ref = ref;
    h.src = src;
    h.x = x;
    h.y = y;
    h.z = z;
    h.dx = dx;
    h.dz = dz;
    h.speed = speed;
    h.r = r;
    h.red = red;
    h.huge = huge;
    h.gone = false;
    h.g = g;
    h.low = 0;
    h.vy = vy;
    h.size = size;
  }

  _ascendant(S) {
    for (const s of S) {
      if (!s.alive || s.done || s.returned || s.sent || (s.kind !== 'blast' && s.kind !== 'disc')) continue;
      if (s.phase !== 'fly' && s.phase !== 'back') continue;
      this._put(s.kind, s, 'asc', s.x, s.y, s.z, s.dx, s.dz, s.phase === 'back' ? (s.wait > 0 ? 0 : s.back) : s.speed, s.slim > 0 ? Math.min(s.slim, s.radius) : s.radius, s.tell === TELL.RED, !!s.lantern, 0, 0, Number.isFinite(s.size) ? s.size : 1);
    }
  }

  _wyrm(d) {
    for (const b of d.bullets.pool) {
      if (!b.alive || b.deflected || !b.launched) continue;
      const v = Math.hypot(b.vx, b.vz), orb = b.kind === BULLET.ORB;
      this._put(orb ? 'redOrb' : 'ember', b, 'bullet', b.x, b.y, b.z, v > 1e-3 ? b.vx / v : 0, v > 1e-3 ? b.vz / v : 1, v, b.r, orb, false, b.g, b.vy);
    }
    const P = d.fx?.projectiles;
    if (P) for (const s of P) {
      if (!s.alive || s.sent) continue;
      const v = Math.hypot(s.v.x, s.v.z);
      this._put('fireball', s, 'shell', s.p.x, s.p.y, s.p.z, v > 1e-3 ? s.v.x / v : 0, v > 1e-3 ? s.v.z / v : 1, v, 0.6, false, false, SHELL_G, s.v.y);
    }
  }

  /** The real shot, moved (dx, dy, dz) m; it flies on from there. */
  nudge(h, dx, dy, dz) {
    const s = h.ref, q = h.src === 'shell' ? s.p : s;
    if (h.gone || !Number.isFinite(dx + dy + dz)) return;
    h.x = q.x += dx;
    h.y = q.y += dy;
    h.z = q.z += dz;
    // (those that keep to a height of their own: that too)
    if (h.src === 'bullet') {
      s.y0 += dy;
      s.yH += dy;
    } else if (h.src === 'asc' && Number.isFinite(s.yTo)) {
      s.y0 += dy;
      s.yTo += dy;
    }
  }

  /** A broad one on its way to a blade that will be there in time. -> its record (its `slim` back to 0: as broad as ever);
   *  null: it is no broader than that. */
  slim(h, r) {
    if (h.gone || h.src !== 'asc' || !(h.ref.radius > r)) return null;
    h.ref.slim = h.r = Math.max(0.05, r);
    return h.ref;
  }

  /** The real shot, out of the air. */
  take(h) {
    if (h.gone) return;
    h.gone = true;
    const s = h.ref, d = this.game.dragon;
    if (h.src === 'bullet') d.bullets?._kill?.(s);
    else {
      s.alive = false;
      if (h.src === 'shell') {
        s.light?.kill?.();
        s.light = null;
        s.volley = null;
      }
    }
  }

  /** The real shot, struck back: from now on it goes where `steer` says. Its own record. */
  turn(h) {
    if (h.gone) return null;
    h.gone = true;
    const s = h.ref;
    if (h.src === 'bullet') {
      s.deflected = true;
      s.returned = s.lead = false;
      s.g = 0;
      s.defT = 0;
      s.y0 = s.yH = s.y;
      s.sent = 1;
    } else if (h.src === 'shell') {
      s.sent = true;
      s.cue = false;
      s.volley = null;
      s.age = 0;
    } else {
      s.sent = true;
      s.mute = s.kind === 'blast' && !s.lantern; // (drawn as it is pressed and sent: pieces.js `struck`)
      s.phase = 'fly';
      s.group = s.curve = s.wait = s.path = 0;
      s.range = 99;
      s.yTo = NaN;
      s.life = Math.max(s.life, s.age + 6);
      if (!(s.flashed >= 0)) s.flashed = 0;
    }
    return s;
  }

  /** Where a turned one is now, into `o`; null: it is gone (it broke on something, or the air was cleared). */
  at(src, s, o) {
    if (!s?.alive || !s.sent) return null;
    const q = src === 'shell' ? s.p : s;
    o.x = q.x;
    o.y = q.y;
    o.z = q.z;
    return Number.isFinite(o.x + o.y + o.z) ? o : null;
  }

  /** Put where the blade has it. */
  put(src, s, x, y, z) {
    const q = src === 'shell' ? s.p : s;
    q.x = x;
    q.y = y;
    q.z = z;
    if (src === 'bullet') s.y0 = s.yH = y;
  }

  /** On its way (vx, vy, vz) unit at `speed` m/s, for the step about to be taken (his own code takes it). */
  steer(src, s, vx, vy, vz, speed, dt) {
    if (src === 'bullet') {
      s.sent = speed; // (his bullets fly home at the head by themselves: bullets.js _ricochet)
      s.defT = 0;
    } else if (src === 'shell') {
      s.v.set(vx * speed, vy * speed, vz * speed);
      s.age = 0;
    } else {
      const l = Math.hypot(vx, vz) || 1;
      s.dx = vx / l;
      s.dz = vz / l;
      s.speed = speed * l;
      s.y += vy * speed * dt;
      s.path = Math.min(s.path, 9);
    }
  }

  /** A turned one, put out. */
  drop(src, s) {
    if (!s) return;
    if (src === 'bullet') this.game.dragon?.bullets?._kill?.(s);
    else {
      s.alive = false;
      if (src === 'shell') {
        s.light?.kill?.();
        s.light = null;
      }
    }
    s.sent = src === 'bullet' ? 0 : false;
  }
}
