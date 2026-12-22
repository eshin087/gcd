import { DIM } from '../entities/player/heroDims.js';
import { FIRE_KIND } from '../render/firePalettes.js';

const { steel, fire, smoke } = FIRE_KIND;
const { min, max, sin, cos, abs } = Math;
const GOLD = [6.2, 2, 0.26],
  COPPER = [5, 0.72, 0.07],
  JADE = [0.36, 2.5, 0.45];
const clamp = t => max(0, min(1, t));
const sweep = t => 1 - (1 - clamp(t)) ** 3;

// The contact solve has its own display pose. During a successful deflection
// use the point on the hero's corrected edge. Otherwise project the supplied
// impact to the visible length of the sword, never to its extended hitbox.
export class AstraBlade {
  constructor(astra) {
    this.a = astra;
    const V = astra.game.THREE.Vector3;
    this.root = new V();
    this.tip = new V();
    this.axis = new V();
    this.arc = Array.from({ length: 6 }, () => ({ tip: new V(), base: new V() }));
    this.land = { life: 0 };
    this.stats = astra.extra.blade = { solved: 0, projected: 0, cuts: 0, landings: 0 };
    this.count = 0;
    astra.game.events.on('game:retry', () => {
      this.land.life = this.count = 0;
      this.swing = null;
    });
    astra.game.events.on('player:slam', e => {
      const p = astra.game.player,
        k = p.atk?.def;
      if (k?.kind !== 'slam' || !Number.isFinite(e.x + e.z)) return;
      const q = this.land;
      q.x = e.x;
      q.z = e.z;
      q.dx = sin(p.yaw);
      q.dz = cos(p.yaw);
      q.hot = k.name === 'earthbreaker';
      q.life = q.hot ? 0.68 : 0.44;
      q.born = astra.clock;
      this.stats.landings++;
    });
  }

  edge() {
    const r = this.a.game.player.rig;
    const m = (r?.blade ?? r?.sword)?.matrixWorld;
    if (!m) return false;
    this.root.set(0, 0, DIM.bladeBase).applyMatrix4(m);
    this.tip.set(0, 0, DIM.drawnTip).applyMatrix4(m);
    this.axis.subVectors(this.tip, this.root);
    return this.axis.lengthSq() > 0.001;
  }

  // Matched pairs of short filings share a single source. Keep the core on
  // the frozen crossing as the blades part. No horizontal offset at birth.
  centered(q) {
    const a = this.a,
      age = q.age,
      fade = max(0, 1 - age / q.life);
    if (age < 0.215) a.copperGlint(q);
    // A small bias along the viewing ray keeps the glint clear of the
    // blade depth fade without moving its projected center or debris origin.
    const hot = this.axis.subVectors(a.game.camera.position, q);
    hot.multiplyScalar(0.29 / max(1, hot.length())).add(q);
    const flash = max(0, 1 - age / 0.095);
    const core = max(0, 1 - age / 0.207);
    if (core > 0) {
      a.pixel(hot, 0, 0, 0.38 + 0.22 * flash, core * 2.5, steel);
      for (let side = -1; side <= 1; side += 2) {
        a.pixel(hot, side * 0.125, 0, 0.29, 0.67 * core, steel);
        if (flash && !a.low) {
          a.pixel(hot, side * 0.24, -side * 0.057, 0.27, flash * 1.72, steel);
          a.pixel(hot, side * 0.39, -side * 0.097, 0.21, flash, steel);
        }
      }
    }
    // Offset the timing of pairs, never their origin. The hot root stays
    // readable in profile even when the two fighters overlap on screen.
    const count = a.low ? 3 : 6,
      steps = a.low ? 3 : 5;
    for (let i = 0; i < count; i++) {
      const time = age - i * 0.014;
      if (time < 0) break;
      const f = time / (0.125 + ((i * 7) % 5) * 0.014);
      if (f >= 1) continue;
      const h = 1 - f,
        v = 0.9 + 0.44 * sin(1.65 + 2.3 * i);
      const reach = (1 - h * h) * v,
        len = min(reach, 0.12 + 0.4 * h);
      for (let side = -1; side <= 1; side += 2) {
        const angle = 0.24 + 0.64 * sin(i * 2.24 + 0.14 * side);
        const dx = side * cos(angle),
          dy = sin(angle);
        for (let j = 0; j < steps; j++) {
          const u = j / steps,
            dist = reach - len * u;
          a.pixel(hot, dx * dist, dy * dist - 8 * time * time, 0.24 - 0.093 * u, (1.86 - 1.18 * u) * h, steel);
        }
        if (a.emit && i % 2 === 0 && f < 0.28 && fade > 0.54) {
          const speed = 4.2 + i * 0.33;
          a.fleck(
            q.x,
            q.y,
            q.z,
            speed * (a.rx * dx + a.ux * dy),
            speed * a.uy * dy,
            speed * (a.rz * dx + a.uz * dy),
            i ? COPPER : GOLD,
            side < 0 ? '/' : "'",
            0.14 + i * 0.009,
            -19
          );
        }
      }
    }
  }

  deflect(q) {
    const a = this.a,
      g = a.game,
      c = g.duelContact;
    if (q.age < 0.085) {
      const aligned = c?.active && c.kind === 'parry' && c.release < 0 && c.pose.hero;
      if (aligned) {
        const p = a.revision >= 7 ? (c.pose.point ?? aligned.point) : aligned.point;
        q.x = p.x;
        q.y = p.y;
        q.z = p.z;
        if (!q.age) this.stats.solved++;
      } else if (!q.age && this.edge()) {
        const b = this.root,
          d = this.axis;
        const u = max(0.28, min(0.94, ((q.x - b.x) * d.x + (q.y - b.y) * d.y + (q.z - b.z) * d.z) / d.lengthSq()));
        q.x = b.x + u * d.x;
        q.y = b.y + u * d.y;
        q.z = b.z + u * d.z;
        this.stats.projected++;
      }
    }
    if (!q.age) {
      a.extra.shocks++;
      // A parried attack yields to the deflection at the same contact.
      if (a.signatures) a.signatures.fired = null;
      const p = g.player.position;
      q.side = (q.x - p.x) * a.rx + (q.z - p.z) * a.rz < 0 ? -1 : 1;
    }
    if (a.revision >= 7) return this.centered(q);
    const h = 1 - q.age / q.life;
    if (q.age < 0.2) a.copperGlint(q);
    if (q.age < 0.082) {
      const k = 1 - q.age / 0.082;
      a.pixel(q, 0, 0, 0.52 + k * 0.12, 2.1 * k, steel);
      for (let i = -4; i <= 4; i++) a.pixel(q, i * 0.108, i * 0.026, 0.24, (1.65 - abs(i) * 0.24) * k, steel);
    }
    // Stagger the sparks by flight time. They rake across one another
    // along a single tangent, never joining up into a rim.
    for (let i = 0; i < (a.low ? 5 : 11); i++) {
      const age = q.age - (i % 4) * 0.011;
      if (age < 0) continue;
      const seed = (i * 0.618) % 1,
        t = age / (0.145 + 0.095 * seed);
      if (t >= 1) continue;
      const k = 1 - t,
        v = (i % 3) * 0.38 + 0.44 + seed * 0.86;
      const angle = 0.28 + 0.51 * sin(i * 2.4 + 0.5);
      const dx = q.side * cos(angle),
        dy = sin(angle);
      const r = 0.31 + (1 - k * k) * v + 0.25 * seed;
      const m = a.low ? 3 : 5;
      for (let j = 0; j < m; j++) {
        const u = j / m,
          s = max(0.12, r - u * min(0.84 * r, k * (0.29 + v * 0.22)));
        a.pixel(q, s * dx, s * dy - age * age * 9.3, 0.23 - u * 0.092, (1.35 - 0.86 * u) * k, steel);
      }
      if (a.emit && h > 0.62 && i % 2 === 0) {
        const x = dx * a.rx + dy * a.ux,
          z = dx * a.rz + dy * a.uz;
        a.fleck(
          q.x + r * x,
          q.y + r * dy * a.uy,
          q.z + r * z,
          x * v * 3.7,
          dy * 4,
          z * v * 3.7,
          i % 3 ? COPPER : GOLD,
          i % 4 ? "'" : '/',
          0.13 + seed * 0.1,
          -22
        );
      }
    }
  }

  // A stroke ends at the real blade. Store short segments of the visible tip,
  // including the approach just before the hit pause. Do not extend a sweep
  // across the body to manufacture an arc on the opposite side.
  trace(p) {
    const a = this.a,
      swing = p.atk,
      d = swing?.def,
      name = d?.name;
    const level = name === 'horizonCleave',
      down = name === 'mountainSplitter' || name === 'earthbreaker';
    if (this.swing !== swing) {
      this.count = 0;
      this.swing = swing;
    }
    if (!level && !down && name !== 'slam') return false;
    if (swing.t < d.windup * 0.52 || swing.t > d.windup + d.active + 0.18 || !this.edge()) return true;
    const ar = this.arc,
      old = ar[0],
      dist = this.tip.distanceToSquared(old.tip);
    if (dist > 17) this.count = 0;
    if (!this.count || dist > 0.0016) {
      const n = ar[ar.length - 1];
      for (let j = ar.length - 1; j > 0; j--) ar[j] = ar[j - 1];
      ar[0] = n;
      n.tip.copy(this.tip);
      n.base.copy(this.root);
      n.time = a.clock;
      this.count = min(this.count + 1, ar.length);
    }
    const fx = sin(p.yaw),
      fz = cos(p.yaw);
    const span = level ? 0.153 : 0.126;
    const reserve = max(0, a.fuel - (a.low ? 18 : 72));
    for (let j = 1; j < this.count && a.fuel > reserve; j++) {
      const b = ar[j - 1],
        c = ar[j];
      const fade = 1 - (a.clock - b.time) / span;
      if (fade <= 0) break;
      const length = b.tip.distanceTo(c.tip);
      const count = min(20, Math.ceil(length / (a.low ? 0.24 : 0.115)));
      a.extra.edges++;
      for (let i = 0; i < count && a.fuel > reserve; i++) {
        const u = i / count,
          v = 1 - u,
          k = fade * (1 - (0.54 * (j + u - 1)) / this.count);
        const inset = 0.14 * u * v;
        const x = b.tip.x * v + c.tip.x * u,
          y = b.tip.y * v + c.tip.y * u,
          z = b.tip.z * v + c.tip.z * u;
        if (level) {
          const forward = (x - p.position.x) * fx + (z - p.position.z) * fz;
          if (forward < 0.77) continue;
        }
        a.heat(x, y, z, 0.25 + 0.13 * k, k, steel);
        if (a.fuel > reserve && down) {
          a.heat(
            x + (b.base.x - x) * (0.22 + inset),
            y + (b.base.y - y) * 0.22,
            z + (b.base.z - z) * 0.22,
            0.32,
            k * 0.86,
            fire
          );
        }
        if (level && i % 3 === 0 && j === 1 && a.emit) a.fleck(x, y, z, 0, 0.84, 0, JADE, '/', 0.088);
      }
    }
    return true;
  }

  hit(q) {
    const a = this.a,
      p = a.game.player;
    if (!q.age) {
      const k = p.atk?.def?.name;
      q.blade = k === 'mountainSplitter' || k === 'earthbreaker' || k === 'horizonCleave' || k === 'slam' ? k : null;
      if (q.blade && this.edge()) {
        a.extra.blade.cuts++;
        q.life = k === 'mountainSplitter' ? 0.5 : k === 'earthbreaker' ? 0.32 : 0.14;
        q.bx = this.root.x;
        q.by = this.root.y;
        q.bz = this.root.z;
        q.vx = this.axis.x;
        q.vy = this.axis.y;
        q.vz = this.axis.z;
      } else q.blade = null;
    }
    if (!q.blade) return false;
    const t = q.age / q.life,
      h = 1 - t,
      flash = clamp(1 - q.age / 0.13);
    const flame = q.blade === 'mountainSplitter' || q.blade === 'earthbreaker';
    const n = a.low ? 9 : 25;
    for (let i = 0; i < n && a.fuel; i++) {
      const u = (i + 0.5) / n,
        w = sin(u * Math.PI),
        spin = i * 2.4;
      const x = q.bx + u * q.vx,
        y = q.by + u * q.vy,
        z = q.bz + u * q.vz;
      if (flash > 0) a.heat(x, y, z, 0.26, flash * (0.54 + 0.84 * w), steel);
      if (!flame) continue;
      const drift = (1 - u) * t,
        flick = sin(spin + 8 * t);
      a.heat(
        x + t * 0.24 * flick,
        y + drift * (0.75 + 0.16 * flick),
        z + t * 0.18 * cos(spin),
        0.19 + 0.24 * h,
        h * (0.31 + u * 0.59),
        fire
      );
      if (a.emit && i % 5 === 2 && t < 0.57)
        a.fleck(x, y, z, flick, 0.7 + u * 1.7, cos(spin), t < 0.26 ? GOLD : COPPER, "'", 0.18 + h * 0.12, -5);
    }
    return true;
  }

  // The cracks start where the blade landed. Two short offset seams
  // propagate forward and die from their tips back to the impact point.
  landing() {
    const a = this.a,
      q = this.land;
    if (!q.life) return;
    const t = (a.clock - q.born) / q.life;
    if (t >= 1) {
      q.life = 0;
      return;
    }
    const h = 1 - t,
      n = a.low ? 9 : 25,
      reach = sweep(t * 3) * (q.hot ? 4.45 : 2.38);
    for (let i = 0; i < n && a.fuel; i++) {
      const u = i / n,
        f = u * reach,
        v = sin(u * 11) * 0.08 + sin(u * 27) * 0.045;
      for (let j = -1; j <= 1; j += 2) {
        const side = v + j * (0.07 + f * (j < 0 ? 0.29 : 0.21));
        const x = q.x + q.dx * f + q.dz * side,
          z = q.z + q.dz * f - q.dx * side;
        const k = h * (1 - u * 0.68);
        a.heat(x, 0.078, z, (q.hot ? 0.43 : 0.24) + 0.12 * k, (q.hot ? 1.31 : 0.88) * k, q.hot ? fire : steel);
        if (q.hot && !a.low && i > 5 && i < 19) {
          const fork = (i - 5) * 0.093;
          a.heat(x + j * q.dz * fork, 0.09, z - j * q.dx * fork, 0.32, 0.9 * k, fire);
        }
        if (i % 3 === 1 && !a.low) a.heat(x, 0.11 + t * 0.23, z, 0.43, k * 0.46, smoke);
        if (q.hot && i % 5 === 3 && a.emit && t < 0.56)
          a.fleck(x, 0.12, z, 0.28 * sin(i), 1.5 + k, 0.34 * j, COPPER, "'", 0.26, -6);
      }
    }
  }
}
