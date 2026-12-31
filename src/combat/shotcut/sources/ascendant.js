// Tian Lei's thrown shots (ascendant/fx.js `shots`: blasts, the disc, the great orb), and Xin Yi's, who throws by the same
// code: his guns' slugs and the bolts of his palm.
import { TELL } from '../../rules.js';
import { Source, fin } from './source.js';

export class AscShots extends Source {
  constructor(list, src, woken = false) {
    super(list, src);
    this.woken = woken;
  }

  read(d) {
    const S = d.fx?.shots;
    if (!Array.isArray(S)) return;
    for (const s of S) {
      if (!s.alive || s.done || s.returned || s.sent || (s.kind !== 'blast' && s.kind !== 'disc')) continue;
      if (s.phase !== 'fly' && s.phase !== 'back') continue;
      const kind = !this.woken ? s.kind : s.iron ? 'slug' : 'bolt';
      const h = this.L.put(kind, s, this.src, s.x, s.y, s.z, s.dx, s.dz, s.phase === 'back' ? (s.wait > 0 ? 0 : s.back) : s.speed, s.slim > 0 ? Math.min(s.slim, s.radius) : s.radius, s.tell === TELL.RED, !!s.lantern, 0, 0, fin(s.size, 1));
      if (h && s.iron && s.heavy) h.kind = 'bigSlug';
    }
  }

  /** The shot his palm is about to let go: read off his windup. */
  thrown(d) {
    if (this.woken || !d.ki?.shots) return null;
    for (const b of d.brain.act.beats) {
      const R = b.def?.release, t = b.impact - d.brain.act.t; // (just let go, it is not among the others till the next step)
      if (!R || b.feint || !(t > -0.018)) continue;
      return this.L.next(d, t + 1 / 60, fin(R.speed, 15), fin(R.radius, 0.5), fin(R.size, 1));
    }
    return null;
  }

  nudge(h, dx, dy, dz) {
    super.nudge(h, dx, dy, dz);
    const s = h.ref;
    if (!Number.isFinite(s.yTo)) return;
    // (those that keep to a height of their own: that too)
    s.y0 += dy;
    s.yTo += dy;
  }

  slim(h, r) {
    if (!(h.ref.radius > r)) return null;
    h.ref.slim = h.r = Math.max(0.05, r);
    return h.ref;
  }

  turn(h) {
    const s = h.ref;
    s.sent = true;
    s.mute = s.kind === 'blast' && !s.lantern && !this.woken; // (drawn as it is pressed and sent: pieces.js `struck`)
    s.phase = 'fly';
    s.group = s.curve = s.wait = s.path = 0;
    s.range = 99;
    s.yTo = NaN;
    s.life = Math.max(s.life, s.age + 6);
    if (!(s.flashed >= 0)) s.flashed = 0;
    return s;
  }

  steer(s, vx, vy, vz, speed, dt) {
    const l = Math.hypot(vx, vz) || 1;
    s.dx = vx / l;
    s.dz = vz / l;
    s.speed = speed * l;
    s.y += vy * speed * dt;
    s.path = Math.min(s.path, 9);
  }
}
