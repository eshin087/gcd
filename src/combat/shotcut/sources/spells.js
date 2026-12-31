// Two spells that fly by a clock of their own: the pearls Wen Yao bats at him (thousandFox/pearl.js `shots`) and the crimson
// point Bai Wuji flicks off his fingers (untouched/spells.js `rec`).
import { Carried, fin } from './source.js';

export class FoxPearls extends Carried {
  read(d) {
    const P = d.pearl;
    if (!P?.flying || P.quiet) return;
    for (let i = 0; i < P.shots.length; i++) {
      const s = P.shots[i];
      if (!s.live) continue;
      const T = Math.max(0.05, s.T), k = Math.min(1, s.t / T), vx = (s.tx - s.x0) / T, vz = (s.tz - s.z0) / T, v = Math.hypot(vx, vz) || 1e-3;
      const h = this.L.put('pearl', s, this.src, s.x, s.y, s.z, vx / v, vz / v, v, 0.45, true, false, 4.4 / (T * T), (0.9 - s.y0 + 2.2 * (1 - 2 * k)) / T);
      if (!h) continue;
      h.till = Math.max(0, s.T - s.t);
      h.tx = s.tx;
      h.tz = s.tz;
      h.near = fin(P.radius, 1.6);
    }
  }

  nudge(h, dx, dy, dz) {
    const s = h.ref;
    s.x0 += dx;
    s.tx += dx;
    s.z0 += dz;
    s.tz += dz;
    s.y0 += dy / Math.max(0.25, 1 - s.t / Math.max(0.05, s.T));
    h.x = s.x += dx;
    h.y = s.y += dy;
    h.z = s.z += dz;
  }

  out(h) {
    const P = this.game.dragon.pearl;
    h.ref.live = false;
    if (P.shots.some((s) => s.live)) return;
    P.handle?.cancel?.();
    P.handle = null;
    P.flying = false;
  }

  draw(s, dt) {
    this.game.dragon?.fx?.pearlFly?.(s.x, s.y, s.z, dt);
  }
}

export class WujiCast extends Carried {
  read(d) {
    const S = d.parts?.spells, R = S?.rec, a = d.brain?.act;
    if (!R?.live || R.kind !== 'point' || !a || R.act !== a || !Number.isFinite(R.px + R.py + R.pz)) return;
    const T = Math.max(0.05, R.beat.impact - R.tFix), left = Math.max(0, R.beat.impact - a.t), x = R.x - R.px, z = R.z - R.pz, l = Math.hypot(x, z);
    // (it leaves his hand slowly and comes in slowly: at the pace it will make from here on)
    const h = this.L.put('cast', R, this.src, R.px, R.py, R.pz, l > 1e-3 ? x / l : 0, l > 1e-3 ? z / l : 1, Math.max(3, l / Math.max(0.05, left)), 0.45, true, false);
    if (!h) return;
    h.till = left;
    h.tx = R.x;
    h.tz = R.z;
    h.near = 1.6;
    h.T = T;
  }

  nudge(h, dx, dy, dz) {
    const R = h.ref;
    R.hx += dx;
    R.x += dx;
    R.hy += dy;
    R.ly = fin(R.ly) + dy;
    R.hz += dz;
    R.z += dz;
    h.x = R.px += dx;
    h.y = R.py += dy;
    h.z = R.pz += dz;
  }

  out(h) {
    h.ref.live = false;
    h.ref.out = true; // (spells.js: no burst of it)
  }

  draw(s, dt) {
    const o = (this._o ??= { x: 0, y: 0, z: 0, k: 1 });
    o.x = s.x;
    o.y = s.y;
    o.z = s.z;
    this.game.dragon?.fx?.castPoint?.(o, dt);
  }
}
