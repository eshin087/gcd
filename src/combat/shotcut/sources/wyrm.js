// The Cinder Wyrm's bullets (dragon/bullets.js) and fireballs (dragon/fx.js `projectiles`).
import { BULLET } from '../../../entities/dragon/bullets.js';
import { TUNING as WYRM } from '../../../entities/dragon/tuning.js';
import { Source } from './source.js';

const SHELL_G = WYRM.attacks.fireball.gravity; // (a fireball falls in an arc)

export class WyrmBullets extends Source {
  read(d) {
    if (!d.bullets?.pool) return;
    for (const b of d.bullets.pool) {
      if (!b.alive || b.deflected || !b.launched) continue;
      const v = Math.hypot(b.vx, b.vz), orb = b.kind === BULLET.ORB;
      this.L.put(orb ? 'redOrb' : 'ember', b, this.src, b.x, b.y, b.z, v > 1e-3 ? b.vx / v : 0, v > 1e-3 ? b.vz / v : 1, v, b.r, orb, false, b.g, b.vy);
    }
  }

  nudge(h, dx, dy, dz) {
    super.nudge(h, dx, dy, dz);
    h.ref.y0 += dy;
    h.ref.yH += dy;
  }

  take(h) {
    this.game.dragon.bullets?._kill?.(h.ref);
  }

  turn(h) {
    const s = h.ref;
    s.deflected = true;
    s.returned = s.lead = false;
    s.g = 0;
    s.defT = 0;
    s.y0 = s.yH = s.y;
    s.sent = 1;
    return s;
  }

  put(s, x, y, z) {
    super.put(s, x, y, z);
    s.y0 = s.yH = y;
  }

  steer(s, vx, vy, vz, speed) {
    s.sent = speed; // (his bullets fly home at the head by themselves: bullets.js _ricochet)
    s.defT = 0;
  }

  drop(s) {
    this.game.dragon?.bullets?._kill?.(s);
    s.sent = 0;
  }
}

export class WyrmShells extends Source {
  read(d) {
    const P = d.bullets?.pool ? d.fx?.projectiles : null;
    if (P) for (const s of P) {
      if (!s.alive || s.sent) continue;
      const v = Math.hypot(s.v.x, s.v.z);
      this.L.put('fireball', s, this.src, s.p.x, s.p.y, s.p.z, v > 1e-3 ? s.v.x / v : 0, v > 1e-3 ? s.v.z / v : 1, v, 0.6, false, false, SHELL_G, s.v.y);
    }
  }

  nudge(h, dx, dy, dz) {
    const q = h.ref.p;
    h.x = q.x += dx;
    h.y = q.y += dy;
    h.z = q.z += dz;
  }

  _out(s) {
    s.alive = false;
    s.light?.kill?.();
    s.light = null;
  }

  take(h) {
    this._out(h.ref);
    h.ref.volley = null;
  }

  turn(h) {
    const s = h.ref;
    s.sent = true;
    s.cue = false;
    s.volley = null;
    s.age = 0;
    return s;
  }

  at(s, o) {
    return super.at(s.p, o);
  }

  put(s, x, y, z) {
    super.put(s.p, x, y, z);
  }

  steer(s, vx, vy, vz, speed) {
    s.v.set(vx * speed, vy * speed, vz * speed);
    s.age = 0;
  }

  drop(s) {
    this._out(s);
    s.sent = false;
  }
}
