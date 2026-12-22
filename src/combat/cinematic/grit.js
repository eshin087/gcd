import { min, max, validNumber } from './pen.js';

// The world's break model can cut hundreds of paving pieces in one instant.
// It owns breakage, scars, motion and collisions. The ink pass selects a
// subset of loose flecks by distance, material and motion. This never feeds
// back into the solver. Per-pool reserve is for actors and gameplay cues.
export class Grit {
  constructor(app) {
    this.app = app;
    this.o = {};
    this.stats = { planned: 0, dust: 0, thinned: 0, printed: 0, rejected: 0, peak: 0, largest: 0 };
    this.reset();
  }
  reset() {
    this.clock = -1;
    this.budget = 0;
    this.bank = 360;
    this.issued = 0;
  }
  dust(n) {
    if (!this.app.worldInk()) return n;
    const m = min(n, this.app.low ? 3 : 8);
    this.stats.dust += n - m;
    return m;
  }
  write(pool, p, b, kind, i) {
    const app = this.app,
      g = app.game;
    if (!app.worldInk()) return pool.spawn(p);
    const t = this.stats;
    t.planned++;
    if (this.clock !== app.clock) {
      this.low = !!(app.low || app.reduced || g.liteWorld || g.settings.quality === 0);
      const elapsed = min(0.25, max(0, app.clock - this.clock));
      this.bank = min(this.low ? 113 : 404, this.bank + elapsed * (this.low ? 347 : 1210));
      this.budget = min(this.low ? 90 : 262, this.bank | 0);
      this.clock = app.clock;
      this.issued = 0;
    }
    const low = this.low,
      solid = pool === g.fx.alpha;
    if (this.budget <= 0 || pool.count > pool.max * (low ? 0.38 : solid ? 0.58 : 0.54)) {
      t.thinned++;
      return;
    }
    const dust = kind === 'dust',
      piece = kind === 'brick';
    const at = g.cameraRig?.focus ?? g.player.position;
    const radius = (p.x - at.x) ** 2 + (p.z - at.z) ** 2;
    const far = radius > 13 * 13,
      erase = app.id === 'veil' && g.dragon?.parts?.spells?.lit;
    const spacing =
      (low ? 2 : 1) * (erase ? (dust ? 6 : piece ? 3 : 4) : far || pool.count >= 0.37 * pool.max ? 3 : b.floor ? 2 : 1);
    // The first few pieces in every visible bank survive. Do not waste the
    // first burst on the far, out-of-frustum end of a 46m trench.
    if (radius > 27 * 27 || i % spacing !== 0) {
      t.thinned++;
      return;
    }
    const q = this.o,
      factor = low ? 0.93 : 1;
    q.x = p.x;
    q.y = p.y;
    q.z = p.z;
    q.vx = p.vx;
    q.vz = p.vz;
    q.vy = p.vy * (dust ? 0.82 : erase ? 0.68 : 1);
    q.glyph = p.glyph;
    q.color = p.color;
    q.colorEnd = p.colorEnd;
    q.gravity = p.gravity;
    q.drag = p.drag;
    q.spin = p.spin;
    q.rot = p.rot;
    q.flicker = p.flicker;
    q.alphaEnd = p.alphaEnd;
    q.alpha = (p.alpha ?? 1) * (dust ? 0.68 : erase ? 0.77 : 1);
    q.size = min(p.size ?? 0.22, dust ? 0.205 : erase ? 0.228 : piece ? 0.337 : 0.298) * factor;
    q.sizeEnd = min(p.sizeEnd ?? q.size, dust ? 0.33 : 0.15);
    q.life = min(p.life ?? 0.43, piece ? 1.28 : dust ? 0.67 : erase ? 0.37 : 0.78);
    if (app.id === 'city' && !dust && !solid) {
      const a = g.dragon?.flight?.carry;
      // The held body can collapse every bright panel in one tick.
      // Fan the glass from both sides of this roof, leaving the person
      // in the middle legible. Keep every generated velocity and RNG draw.
      if (a?.on && a.hit && (p.x - a.tx) ** 2 + (p.z - a.tz) ** 2 < 12.25 && app.allows('seeTheWorld')) {
        const dx = a.tx - a.x,
          dz = a.tz - a.z,
          u = 1 / (Math.hypot(dx, dz) || 1);
        const side = (p.x - a.tx) * dz - (p.z - a.tz) * dx < 0 ? -1 : 1;
        q.alpha *= piece ? 0.291 : 0.61;
        q.size *= piece ? 0.593 : 0.85;
        q.sizeEnd *= 0.57;
        q.vx += side * dz * u * 2.16;
        q.vz -= side * dx * u * 2.16;
        q.vy *= 0.694;
      }
    }
    if (erase && !dust) {
      q.glyph = i % 2 ? '=%.' : '#`+';
      const beam = g.dragon.parts.spells.lit;
      const x = Math.sin(beam.ang),
        z = Math.cos(beam.ang);
      const off = (p.x - beam.ox) * z - (p.z - beam.oz) * x;
      q.vx = q.vx * 0.38 - off * z * 2.23;
      q.vz = q.vz * 0.38 + off * x * 2.23;
    }
    this.bank--;
    this.budget--;
    this.issued++;
    t.peak = max(t.peak, this.issued);
    t.largest = max(t.largest, q.size, q.sizeEnd);
    if (!validNumber(q.x + q.y + q.z) || pool.spawn(q) < 0) t.rejected++;
    else t.printed++;
  }
}
