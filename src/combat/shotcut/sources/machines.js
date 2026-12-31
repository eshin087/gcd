// What the machines fire: the Hauler's rounds, missiles and the tank's shell (hauler/fx.js `flying`), and the False
// Saint's bolts out of his gun arm (falseSaint/arsenal.js `Bo`). The Saint's missiles are already the sword's (it cuts them
// out of the air by itself: Choir).
import { FLASH } from '../../../entities/enemies/hauler/tuning.js';
import { Carried, Source } from './source.js';

const KINDS = { bullet: 'round', shell: 'shell', missile: 'missile', rocket: 'missile' };

export class HaulerShots extends Source {
  constructor(list, src) {
    super(list, src);
    this._a = { x: 0, y: 0, z: 0 };
  }

  read(d) {
    const F = d.fx;
    for (const s of F.flying) {
      if (s.sent || !KINDS[s.kind]) continue;
      const u = Math.min(1, s.t / s.T), o = F._at(s, u, this._a), vx = (s.bx - s.ax) / s.T, vz = (s.bz - s.az) / s.T, v = Math.hypot(vx, vz), bullet = s.kind === 'bullet';
      const h = this.L.put(KINDS[s.kind], s, this.src, o.x, o.y, o.z, v > 1e-3 ? vx / v : 0, v > 1e-3 ? vz / v : 1, v, bullet ? 0.2 : 0.4, !bullet, false, (8 * s.arc) / (s.T * s.T), (s.by - s.ay + 4 * s.arc * (1 - 2 * u)) / s.T, s.kind === 'shell' ? 1.5 : 1);
      if (!h) continue;
      h.till = Math.max(0, s.T - s.t);
      h.tx = s.bx;
      h.tz = s.bz;
      h.near = bullet ? 0.8 : 1.1;
    }
  }

  /** The tank's shell: he reads it off the cue at the muzzle. */
  thrown(d) {
    const m = d.move, i = m?.shot, p = this.game.player.position;
    if (m?.name !== 'barrage' || m.stage !== 'aim' || !m.flashed?.[i] || !(m.def.shellSpeed > 0)) return null;
    const q = d.h.P.stack[i % 2], v = m.def.shellSpeed, x = p.x - q.x, z = p.z - q.z, l = Math.hypot(x, z) || 1;
    const h = this.L.next(d, Math.max(1 / 60, FLASH - (Math.hypot(x, q.y, z) / v - 0.04) - (m.rt - m.cueAt)), v, 0.4, 1.5);
    h.x = q.x;
    h.y = 1.3;
    h.z = q.z;
    h.dx = x / l;
    h.dz = z / l;
    h.along = l;
    h.eta = h.wait + Math.max(0, l - 0.9) / v;
    h.kind = 'shell';
    return h;
  }

  nudge(h, dx, dy, dz) {
    const s = h.ref;
    s.ax += dx;
    s.bx += dx;
    s.ay += dy;
    s.by += dy;
    s.az += dz;
    s.bz += dz;
    if (s.visualX !== undefined) {
      s.visualX += dx;
      s.visualY += dy;
      s.visualZ += dz;
    }
    h.x += dx;
    h.y += dy;
    h.z += dz;
  }

  _out(s) {
    const L = this.game.dragon.fx.flying, i = L.indexOf(s);
    if (i >= 0) L.splice(i, 1);
    s.alive = s.sent = false;
  }

  take(h) {
    this._out(h.ref);
  }

  turn(h) {
    const s = h.ref;
    s.alive = s.sent = s.cued = true;
    s.onLand = s.onCue = null;
    s.lead = -1;
    s.arc = 0;
    s.visualX = undefined;
    this.put(s, h.x, h.y, h.z);
    return s;
  }

  at(s, o) {
    const F = this.game.dragon?.fx;
    return F?.flying.includes(s) ? F._at(s, Math.min(1, s.t / s.T), o) : null;
  }

  put(s, x, y, z) {
    s.ax = s.bx = x;
    s.ay = s.by = y;
    s.az = s.bz = z;
    s.t = 0;
    s.T = 1;
  }

  steer(s, vx, vy, vz, speed, dt) {
    const o = this.at(s, this._a), k = 2 * speed * dt;
    if (!o) return;
    this.put(s, o.x, o.y, o.z);
    s.bx += vx * k;
    s.by += vy * k;
    s.bz += vz * k;
    s.T = 2 * Math.max(1e-3, dt);
  }

  drop(s) {
    this._out(s);
  }
}

export class SaintBolts extends Carried {
  read(d) {
    for (const o of d.parts?.arsenal?.Bo ?? []) {
      const r = o.rec;
      if (!r?.alive || r.id !== o.id || o.back || o.leg || o.cover) continue;
      const T = Math.max(0.05, r.T), v = Math.hypot(r.tx - r.x0, r.tz - r.z0) / T, h = this.L.put('bolt', o, this.src, r.x, r.y, r.z, o.dx, o.dz, v, 0.3, false, false);
      if (!h) continue;
      h.till = Math.max(0, r.T - r.t);
      h.tx = r.tx;
      h.tz = r.tz;
      h.near = 0.5;
    }
  }

  thrown(d) {
    const TR = d.parts?.arsenal?.T?.triptych, a = d.brain.act;
    if (!TR) return null;
    for (const b of a.beats) {
      if (!b.def?.fsBolt || b._fsShot || b.feint || !(b.impact > a.t)) continue;
      const q = this.game.player.position, l = Math.hypot(q.x - d.position.x, q.z - d.position.z), T = Math.min(TR.maxT, Math.max(TR.minT, l / TR.speed));
      return this.L.next(d, Math.max(1 / 60, b.impact - T - a.t), Math.max(1, l - 0.55) / T, 0.3, 1);
    }
    return null;
  }

  nudge(h, dx, dy, dz) {
    const r = h.ref.rec;
    r.x0 += dx;
    r.tx += dx;
    r.x += dx;
    r.y0 += dy;
    r.ty += dy;
    r.y += dy;
    r.z0 += dz;
    r.tz += dz;
    r.z += dz;
    h.x += dx;
    h.y += dy;
    h.z += dz;
  }

  out(h) {
    h.ref.rec?.cancel?.();
    h.ref.rec = null;
  }

  draw(s) {
    const o = (this._o ??= { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 1, k: 1, back: true });
    o.x = s.x;
    o.y = s.y;
    o.z = s.z;
    o.dx = s.vx;
    o.dy = s.vy;
    o.dz = s.vz;
    o.k = Math.min(1, 0.3 + s.age * 4);
    this.game.dragon?.fx?.bolt?.(o);
  }
}
