// What the sword duelists throw off their blades (duelist/fx.js `crescents`: the Ash Disciple's sword qi, the Starless
// Lord's crescents and the wall of force from his palm), the stones the Lord and Xin Yi tear up and hurl
// (starlessLord/fx.js `shots`), and the Lord's own great sword, thrown (that and the Wheeling Blade): his to call home, and
// too good a blade to be cut.
// Not here: a fissure (`rift`): it runs along under the floor.
import { TELL } from '../../rules.js';
import { Source, fin } from './source.js';

const HIGH = 0.62; // m up that a crescent is drawn at (fx.js `_drawCrescent`)

export class Crescents extends Source {
  read(d) {
    const S = d.fx?.crescents, C = d.T?.crescent;
    if (!Array.isArray(S) || !C) return;
    for (const c of S) {
      if (!c.alive || c.done || c.sent || c.style === 'rift') continue;
      const push = c.style === 'push', h = this.L.put(push ? 'push' : 'bow', c, this.src, c.x, HIGH + fin(c.lift), c.z, c.dx, c.dz, c.speed ?? C.speed, c.radius ?? C.radius, c.tell === TELL.RED, false, 0, 0, fin(c.half, 1));
      // (as wide as it is, though it is thin)
      if (h) h.wide = c.half ?? 1;
    }
  }

  nudge(h, dx, dy, dz) {
    const c = h.ref;
    h.x = c.x += dx;
    h.z = c.z += dz;
    c.lift = fin(c.lift) + dy;
    h.y += dy;
  }

  turn(h) {
    const c = h.ref;
    c.sent = true;
    c.life = 99;
    return c;
  }

  at(c, o) {
    o.x = c.x;
    o.y = HIGH + fin(c.lift);
    o.z = c.z;
    return o;
  }

  put(c, x, y, z) {
    c.x = x;
    c.lift = y - HIGH;
    c.z = z;
  }

  steer(c, vx, vy, vz, speed, dt) {
    const l = Math.hypot(vx, vz) || 1;
    c.dx = vx / l;
    c.dz = vz / l;
    c.speed = speed * l;
    c.lift = fin(c.lift) + vy * speed * dt;
  }
}

export class Stones extends Source {
  read(d) {
    const S = d.fx?.shots;
    if (!Array.isArray(S)) return;
    for (const s of S) {
      if (!s.alive || s.done || s.sent || s.kind !== 'stone' || s.phase !== 'fly') continue;
      this.L.put('rock', s, this.src, s.x, s.y, s.z, s.dx, s.dz, s.speed, s.radius, s.tell === TELL.RED, false, 0, 0, s.big ? 1.6 : 1);
    }
  }

  turn(h) {
    const s = h.ref;
    s.sent = true;
    s.life = s.age + 9;
    return s;
  }

  steer(s, vx, vy, vz, speed, dt) {
    const l = Math.hypot(vx, vz) || 1;
    s.dx = vx / l;
    s.dz = vz / l;
    s.speed = speed * l;
    s.y += vy * speed * dt;
  }
}

/** His own sword, out of his hand: the Returning Blade (a shot of his) and the Wheeling Blade (spells.js `wheel`). */
export class ThrownSword extends Source {
  constructor(list, src) {
    super(list, src);
    this.solid = true;
    this.o = { alive: false, sent: false, x: 0, y: 1, z: 0 };
  }

  read(d) {
    for (const s of d.fx?.shots ?? []) {
      if (!s.alive || s.done || s.sent || s.kind !== 'glaive') continue;
      this.L.put('glaive', s, this.src, s.x, s.y, s.z, s.dx, s.dz, s.phase === 'back' ? (s.wait > 0 ? 0 : s.back) : s.speed, s.radius, s.tell === TELL.RED, false);
    }
    const w = d.spells?.wheel;
    if (!w?.alive || w.sent || w.phase !== 'out' || w.quiet) return;
    // (it comes round on him from wide out to one side: where it is, and when it will be on him)
    const p = this.game.player.position, x = p.x - w.x, z = p.z - w.z, l = Math.hypot(x, z) || 1, left = Math.max(0, w.T - w.t);
    const h = this.L.put('glaive', w, this.src, w.x, w.y, w.z, x / l, z / l, Math.min(60, Math.max(4, l / Math.max(0.05, left))), 0.8, false, false);
    if (h && left > 0.45) h.till = Infinity; // (still on its way out)
  }

  nudge(h, dx, dy, dz) {
    if (h.ref.kind === 'glaive') super.nudge(h, dx, dy, dz);
  }

  _wheel(w) {
    w.h?.cancel?.();
    w.h = null;
    w.phase = 'back';
    w.recall = true;
  }

  /** Knocked aside: it turns for home. */
  take(h) {
    const s = h.ref;
    if (s.kind !== 'glaive') return this._wheel(s);
    s.phase = 'back';
    s.wait = 0;
    s.flashed = -1;
    s.done = true;
  }

  turn(h) {
    const s = h.ref;
    if (s.kind !== 'glaive') this._wheel(s);
    else {
      s.phase = 'fly';
      s.done = true;
      s.range = 99;
      s.life = s.age + 9;
    }
    s.sent = true;
    return s;
  }

  steer(s, vx, vy, vz, speed, dt) {
    const l = Math.hypot(vx, vz) || 1;
    s.dx = vx / l;
    s.dz = vz / l;
    s.y += vy * speed * dt;
    if (s.kind === 'glaive') s.speed = speed * l;
    else {
      s.x += vx * speed * dt;
      s.z += vz * speed * dt;
    }
  }

  drop(s) {
    s.alive = s.sent = false;
    this.game.dragon?.onGlaiveBack?.();
  }
}
