import { AstraFx } from './astraFx.js';
import { FIRE_KIND } from '../render/firePalettes.js';

// ADR-combat-ink. All inputs are resolved positions. These accents borrow the
// existing heat field and glyph batches. No new passes, lights or game RNG.
const { steel, fire, smoke, void: energy } = FIRE_KIND;
const TAU = 2 * Math.PI;
const { sin, cos, max, min, abs } = Math;
const valid = Number.isFinite;
const ICE = [1.8, 4.6, 8],
  FROST = [1.3, 2.7, 3.4],
  AMBER = [6, 2.7, 0.5];
const EMBER = [6, 1.25, 0.12],
  CHERRY = [6, 0.8, 0.58],
  SILK = [3, 1.4, 5];
const GREEN = [0.55, 4.5, 2.1],
  PEARL = [3.5, 3, 2.3],
  VIOLET = [2.7, 1.3, 6];
const DUST = [0.62, 0.51, 0.39],
  CINDER = [0.54, 0.52, 0.51],
  LEAF = [0.63, 0.66, 0.21];
const ROCK = [0.78, 0.72, 0.68];
const ACCENT = {
  cinderwood: EMBER,
  ash: AMBER,
  ring: AMBER,
  starless: VIOLET,
  fox: GREEN,
  grove: PEARL,
  veil: SILK,
  city: CHERRY,
  foundry: AMBER,
  interchange: EMBER,
};
const PRIORITY = { sigil: 3, finish: 5, parry: 5, clash: 4, break: 4, guard: 3, hit: 2, release: 1, decay: 1 };
const slots = n => Array.from({ length: n }, () => ({}));

export class AstraCinema extends AstraFx {
  constructor(game, reduced) {
    super(game, reduced);
    this.terrain = slots(5);
    this.strikes = slots(6);
    this.jet = {};
    this.beam = {};
    this.blob = {};
    this.dot = {};
    this.extra = { fronts: 0, strikes: 0, heat: 0, letters: 0, trails: 0, jets: 0, peak: 0, shed: 0 };
    this.resetArt();
    game.events.on('game:retry', () => this.resetArt());
    game.events.on('combat:clash', e => this.strike('clash', e.x, e.y, e.z));
    game.events.on('combat:flash', () => {
      this.quiet = 0.12;
    });
    game.events.on('dragon:returned', e => {
      if (!e.lantern && game.level.id !== 'code') this.strike('clash', e.x, e.y, e.z);
    });
  }

  resetArt() {
    this.paths = new WeakMap();
    this.stepAt = this.quiet = this.jet.t = this.clock = 0;
    this.jet.last = -1;
    this.jet.active = this.beam.active = false;
    for (const q of this.strikes) q.life = 0;
    for (const q of this.terrain) q.life = 0;
  }

  // A copied sample, not a live reference to the emitter. Several physics
  // ticks can precede a draw and the dragon reuses the same mouth vector.
  plume(m, yaw, pitch, reach, half, power, dt) {
    const j = this.jet;
    if (!j.active && this.clock - (j.last ?? -1) > 0.1) j.t = 0;
    j.active = true;
    j.last = this.clock;
    j.t += dt;
    j.x = m.x;
    j.y = m.y;
    j.z = m.z;
    j.dx = sin(yaw);
    j.dz = cos(yaw);
    j.slope = sin(pitch);
    j.reach = reach;
    j.width = sin(half);
    j.power = min(1, power);
  }

  beamLine(x, y, z, tx, ty, tz, w, k) {
    if ((this.game.level.id !== 'ring' && this.game.level.id !== 'city') || !valid(x + y + z + tx + ty + tz + w + k))
      return;
    const b = this.beam;
    b.x = x;
    b.y = y;
    b.z = z;
    b.dx = tx - x;
    b.dy = ty - y;
    b.dz = tz - z;
    b.w = w;
    b.k = k;
    b.active = true;
  }

  // Strike and ground records live for a fraction of a second on the FX clock.
  // Neither hit-stop nor a second simulation step duplicates an impact.
  strike(kind, x, y, z) {
    if (!valid(x + y + z) || !PRIORITY[kind]) return;
    let slot = null;
    for (const q of this.strikes) {
      if (q.life <= 0) {
        slot = q;
        break;
      }
      if (PRIORITY[q.kind] <= PRIORITY[kind] && (!slot || q.life < slot.life)) slot = q;
    }
    if (!slot) return;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.kind = kind;
    if (this.revision >= 5) {
      slot.slam = false;
      slot.blade = null;
      slot.move = null;
    }
    slot.age = 0;
    slot.life = kind === 'finish' ? 0.42 : kind === 'break' ? 0.32 : kind === 'parry' || kind === 'clash' ? 0.26 : 0.16;
    this.extra.strikes++;
  }

  burst(p) {
    super.burst(p);
    this.strike(p.kind, p.x, p.y, p.z);
  }

  floor(x, z, o, power, radius, pieces = 0) {
    if (!o || !valid(x + z + power) || o.kind === 'step' || power < 0.44) return;
    if (this.game.level.id === 'code' && o.by !== 'player') return;
    const hot = o.hot || o.fire > 0;
    const line = o.kind === 'dash' || o.kind === 'beam' || o.kind === 'thrust' || o.kind === 'cut';
    if (line && power < 0.65 && !pieces) return;
    let slot = null;
    for (const q of this.terrain) {
      if (q.life <= 0) {
        slot ??= q;
        continue;
      }
      // A burst can be reported both by debris and by a floor mark.
      if (q.age < 0.075 && (x - q.x) ** 2 + (z - q.z) ** 2 < 0.72) {
        q.hot ||= hot;
        q.pieces += pieces;
        if (q.power >= power) return;
        slot = q;
        break;
      }
      if (q.power < power && (!slot || (slot.life > 0 && q.power < slot.power))) slot = q;
    }
    if (!slot) return;
    slot.x = x;
    slot.z = z;
    slot.y = 0.095;
    slot.soft =
      this.revision >= 5 && o.by === 'player' && o.kind === 'slam' && this.game.player.atk?.def?.kind === 'slam';
    slot.hot = hot;
    slot.line = line;
    slot.pieces = pieces;
    slot.power = min(2.5, power);
    slot.radius = min(6.8, max(1.1, (valid(radius) ? radius : 1.2) * 0.68 + power * 1.28));
    slot.angle = Math.atan2(o.dx || 0, o.dz || 0);
    slot.length = min(7, valid(o.len) ? o.len : 1.8);
    slot.life = 0.29 + 0.085 * slot.power;
    slot.age = 0;
    this.extra.fronts++;
  }

  // Heat is transient (one presented frame), so a moving edge cannot leave a
  // phantom hit on a slow display. Only the loose embers have inertia.
  heat(x, y, z, size, amount, kind) {
    if (this.fuel <= 0) return;
    const b = this.blob;
    b.x = x;
    b.y = y;
    b.z = z;
    b.oneFrame = true;
    b.kind = kind;
    b.size = size;
    b.heat = amount;
    this.game.fx.fire.spawn(b);
    this.fuel--;
    this.extra.heat++;
  }

  fleck(x, y, z, vx, vy, vz, tint, glyph, life, gravity = -6, matte = false) {
    if (this.bits <= 0) return;
    const pool = matte ? this.game.fx.alpha : this.game.fx.add;
    if (pool.count >= pool.max * 0.68) return;
    const p = this.dot;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.color = tint;
    p.glyph = glyph;
    p.life = life;
    p.size = this.size;
    p.sizeEnd = this.size * 0.56;
    p.alpha = matte ? 0.92 : 1;
    p.drag = 1.7;
    p.gravity = gravity;
    p.spin = 3 * sin(vx + vz);
    pool.spawn(p);
    this.bits--;
    this.extra.letters++;
  }

  // Camera-plane cuts with a hollow centre so the crossing itself is visible.
  slice(q, angle, from, to, bend, width, brightness, kind) {
    const n = max(2, Math.ceil((to - from) / (width * 0.54)));
    const c = cos(angle),
      s = sin(angle);
    for (let i = 0; i < n && this.fuel > 0; i++) {
      const t = i / n,
        r = from + (to - from) * t,
        b = bend * t * (1 - t);
      const x = c * r - s * b,
        y = s * r + c * b,
        fade = 1 - 0.66 * t;
      this.heat(
        q.x + x * this.rx + y * this.ux,
        q.y + y * this.uy,
        q.z + x * this.rz + y * this.uz,
        width * (1.1 - 0.46 * t),
        brightness * fade,
        kind
      );
    }
  }

  contactArt(q) {
    const k = q.kind,
      u = q.age / q.life,
      tail = 1 - u,
      surge = 1 - tail ** 4;
    const big = k === 'finish',
      deflect = k === 'parry' || k === 'clash';
    const out = k === 'release' || k === 'decay',
      split = k === 'break';
    if (k === 'sigil') {
      this.sigil(q, surge, tail);
      return;
    }
    const tint = deflect ? ICE : out || split || k === 'guard' ? AMBER : big ? CHERRY : EMBER;
    const n = this.low ? 2 : big ? 8 : deflect ? 6 : split ? 10 : k === 'guard' || out ? 5 : 2;
    const strength = this.quiet > 0 ? 0.55 : 1;
    for (let i = 0; i < n && this.fuel > 0; i++) {
      const d = i % 2 === 0 ? 1 : -1;
      const a =
        k === 'guard'
          ? -2.35 + (1.54 * i) / (n - 1)
          : split || out
            ? (TAU * i) / n + 0.24 + 0.5 * surge
            : (big ? 0.41 : deflect ? 0.055 : 0.55) + (d < 0 ? Math.PI : 0) + (i >> 1) * (deflect ? 1.06 : 0.82);
      const len =
        (big ? 5.4 : deflect ? 3.6 : split ? 2.9 : out ? 1.6 : 1.95) * (i < 2 ? 1 : 0.58 + 0.21 * sin(i * 13));
      const end = len * (0.32 + 0.68 * surge),
        start = end * (0.09 + u * 0.86);
      this.slice(
        q,
        a,
        start,
        end,
        (split ? 0.72 : big ? -0.58 : 0.08) * d,
        i < 2 && big ? 0.43 : 0.31,
        strength * tail * (i < 2 ? 1.65 : 1.06),
        out ? energy : steel
      );
      if (q.age === 0 || (this.emit && u < 0.6 && !this.low && !out)) {
        const x = cos(a),
          y = sin(a),
          h = 0.33 + end * 0.69;
        const dx = x * this.rx + y * this.ux,
          dy = y * this.uy,
          dz = x * this.rz + y * this.uz;
        this.fleck(
          q.x + dx * h,
          q.y + dy * h,
          q.z + dz * h,
          dx * 5,
          dy * 5 + sin(i * 8),
          dz * 5,
          tint,
          i % 2 ? '/' : '+',
          0.24 + 0.08 * cos(7 * i)
        );
      }
    }
  }

  // A curved barrier refracts in paired interrupted rings. Foxfire uncoils
  // clockwise. The forge and interchange throw short showers of molten chips.
  sigil(q, surge, tail) {
    const level = this.game.level.id,
      tint = ACCENT[level] ?? AMBER;
    const shell = level === 'veil',
      fox = level === 'fox',
      leaf = level === 'grove';
    const n = this.low ? 12 : shell ? 54 : 35;
    for (let i = 0; i < n && this.fuel; i++) {
      const t = i / n,
        a = t * TAU + surge * (fox ? 1.4 : 0.28);
      const r =
        (0.22 + surge * (shell ? 1.58 : 2.35)) *
        (shell ? (i % 2 ? 0.74 : 1) : fox ? 0.4 + 0.6 * ((t * 3) % 1) : 0.46 + 0.44 * abs(cos(i * 19.7)));
      const dx = cos(a) * (leaf ? 1.5 : 1),
        dy = sin(a) * (leaf ? 0.3 : 1);
      const x = q.x + this.rx * dx * r + this.ux * dy * r;
      const y = max(0.1, q.y + this.uy * dy * r);
      const z = q.z + this.rz * dx * r + this.uz * dy * r;
      this.heat(x, y, z, 0.39, tail * 0.89, shell || fox ? energy : leaf ? steel : fire);
      if (this.emit && i % 3 === 0)
        this.fleck(x, y, z, dx * 4, 2 + dy * 4, this.rz * dx * 4, tint, shell ? '+' : '/', 0.32, leaf ? -3 : -8);
    }
  }

  // Two banks of ejecta for a travelling cut. A plunge throws a broken,
  // expanding rim with the darkest material underneath the glowing fragments.
  groundArt(q) {
    const u = q.age / q.life,
      h = 1 - u;
    const r = q.radius * (1 - h ** 3),
      dx = sin(q.angle),
      dz = cos(q.angle);
    const steps = this.game.world?.life?.steps;
    if (!q.age) {
      const mat = steps?.surfaceAt(q.x, q.z);
      q.leaf = mat === 'grass' || mat === 'leaf';
      q.rock = mat === 'stone' || mat === 'obsidian';
      q.dust = q.leaf ? LEAF : q.rock ? ROCK : mat === 'ash' ? CINDER : DUST;
    }
    const n = q.soft ? (this.low ? 5 : 13) : this.low ? 8 : q.line ? 16 : q.power > 1.25 ? 48 : 26;
    const strength = q.soft ? 0.42 : this.quiet > 0 ? 0.42 : 1;
    for (let i = 0; i < n && this.fuel > 0; i++) {
      const s = i % 2 ? 1 : -1,
        t = i / n;
      const a = t * TAU + q.angle;
      const wave = sin(a * 5 + 0.6) * 0.09 + sin(a * 13) * 0.045;
      const nx = q.line ? dz * s : sin(a),
        nz = q.line ? -dx * s : cos(a);
      const dist = q.line ? (0.09 + r * 0.29) * (1 - 0.44 * t) : r * (0.92 + wave);
      const x = q.x + nx * dist + (q.line ? dx * t * q.length : 0);
      const z = q.z + nz * dist + (q.line ? dz * t * q.length : 0);
      const y = 0.09 + h * sin(u * Math.PI) * (0.16 + abs(wave) * 2.3);
      this.heat(
        x,
        y,
        z,
        q.line ? 0.48 : 0.55 + q.radius * 0.07,
        (0.48 + wave * 1.8) * h * strength,
        q.hot ? fire : smoke
      );
      if (!q.soft && !this.low && !q.line && q.power >= 1.2 && i % 2 === 0) {
        const k = 0.65 + 0.14 * sin(3 * a + u * 2);
        this.heat(
          q.x + nx * dist * k,
          y + 0.07,
          q.z + nz * dist * k,
          0.46,
          h * (0.39 + 0.28 * sin(a * 6)) * strength,
          q.hot ? fire : steel
        );
        if (this.emit && u < 0.48) {
          const tint = q.hot ? EMBER : (ACCENT[this.game.level.id] ?? AMBER);
          this.fleck(x, y + 0.04, z, nx * 7, 1 + 3 * abs(wave), nz * 7, tint, '/', 0.24, -8);
        }
      }
      if (this.emit && i % 3 === 0 && u < 0.62 && this.bits > 0) {
        const v = 1.6 + 4 * abs(sin(i * 93 + u * 4)),
          hot = q.hot || (q.rock && (i % 2 || q.pieces));
        this.fleck(
          x,
          y,
          z,
          nx * v,
          1.5 + v * 0.67,
          nz * v,
          hot ? AMBER : q.dust,
          hot ? '*' : q.leaf ? '/' : q.rock ? '7' : ':',
          q.leaf ? 0.52 : 0.36,
          q.leaf ? -6 : -17,
          !hot
        );
      }
    }
  }

  // Two rolling folds climb out of the torrent. Advect from the real mouth
  // only as fast as the jet develops, within its pitch, angle and reach.
  fireJet(j) {
    const n = this.low ? 12 : 38;
    const reach = min(j.reach * 0.93, j.t * 44);
    this.extra.jets++;
    for (let i = 0; i < n && this.fuel >= 2; i++) {
      const t = (i + 1) / n,
        r = t * reach;
      const a = r * 0.84 - j.t * 13,
        swell = 0.66 + 0.28 * sin(a * 1.43);
      const spread = j.width * r * (0.65 + 0.17 * sin(a));
      const y = max(0.38, j.y - r * j.slope);
      for (let s = -1; s <= 1; s += 2) {
        const off = spread * s,
          roll = 0.38 * cos(a + s * 1.1) * (0.3 + t);
        const x = j.x + r * j.dx + off * j.dz,
          z = j.z + r * j.dz - off * j.dx;
        const h = max(0.18, y + roll + t * 0.34);
        this.heat(x, h, z, 0.56 + t * 0.79, j.power * (0.6 + swell) * (1 - 0.54 * t), fire);
        if (!this.low && i % 2 === 0) {
          this.heat(
            x - s * j.dz * t * 0.32,
            h + t * 0.48,
            z + s * j.dx * t * 0.32,
            0.45 + t * 0.44,
            j.power * 0.56 * swell,
            fire
          );
        }
        if (this.emit && i % 4 === 2 && !this.low) {
          const push = s * (1 + 4 * t);
          this.fleck(
            x,
            h,
            z,
            j.dx * 7 + j.dz * push,
            2 + swell * 3,
            j.dz * 7 - j.dx * push,
            swell > 0.72 ? AMBER : EMBER,
            i % 4 ? '*' : '/',
            0.38,
            -3
          );
        }
      }
    }
  }

  // A luminous after-image follows the actual path. Record independent samples
  // for every pooled projectile, including a return. Never extend the path
  // beyond the leading edge or connect a reused slot across an age reset.
  trail(s, type, tint, mat, radius) {
    const p = s.p ?? s;
    const y = type === 'crescent' ? 0.61 : p.y;
    if (!valid(p.x + y + p.z + s.age)) return;
    let track = this.paths.get(s);
    if (!track) {
      track = { samples: slots(28), n: 0, head: 0 };
      this.paths.set(s, track);
    }
    const last = track.samples[track.head];
    if (
      track.n &&
      (last.age > s.age || this.clock - last.clock > 0.12 || (p.x - last.x) ** 2 + (p.z - last.z) ** 2 > 12)
    )
      track.n = 0;
    if (!track.n || s.age > last.age) {
      track.head = (track.head + 1) % track.samples.length;
      track.n = min(track.n + 1, track.samples.length);
      const q = track.samples[track.head];
      q.x = p.x;
      q.y = y;
      q.z = p.z;
      q.age = s.age;
      q.clock = this.clock;
    }
    if (track.n < 2 || !this.fuel) return;
    this.extra.trails++;
    const crescent = type === 'crescent',
      live = type === 'orb';
    const life = this.low ? 0.085 : crescent ? 0.17 : 0.21;
    const quota = this.fuel - min(this.fuel, this.low ? 10 : this.trailBudget);
    const glow = (this.quiet > 0 ? 0.48 : 1) * (live ? 0.62 : 1);
    let b = track.samples[track.head];
    for (let i = 1; i < track.n && this.fuel > quota; i++) {
      const a = track.samples[(track.head + track.samples.length - i) % track.samples.length];
      const dx = b.x - a.x,
        dz = b.z - a.z,
        dy = b.y - a.y;
      const d = Math.hypot(dx, dz);
      if (d < 0.001) {
        b = a;
        continue;
      }
      const sx = dz / d,
        sz = -dx / d;
      const n = max(1, Math.ceil(d / (this.low ? 0.42 : 0.195)));
      for (let k = 0; k < n && this.fuel > quota; k++) {
        const t = (k + 0.5) / n,
          age = b.age - t * (b.age - a.age),
          u = (s.age - age) / life;
        if (u >= 1) return;
        const x = b.x - t * dx,
          z = b.z - t * dz,
          h = b.y - t * dy;
        const wave = 23 * age - u * 2.5;
        const wide = crescent ? radius * (1 - 0.64 * u + 0.14 * sin(wave)) : radius * (0.6 + 0.35 * cos(wave));
        const rise = crescent ? 0.34 * u + 0.18 * sin(wave) : radius * sin(wave);
        const heat = (1 - u) * glow * (live ? min(1, 0.12 + 3.5 * u) : 1);
        for (let side = -1; side <= 1 && this.fuel > quota; side += 2) {
          const off = side * wide;
          const py = max(0.12, h + rise * side);
          this.heat(
            x + sx * off,
            py,
            z + sz * off,
            (crescent ? 0.39 : 0.41) * (1 - 0.45 * u),
            heat * (crescent ? 1.04 : 0.9),
            mat
          );
          if (i === 1 && k === 0 && this.emit && !this.low) {
            this.fleck(
              x + sx * off,
              py,
              z + sz * off,
              sx * side * 2.3,
              1.8 * cos(wave),
              sz * side * 2.3,
              tint,
              crescent ? '/' : '*',
              0.27,
              -2
            );
          }
        }
        if (live && mat === fire && !this.low && k % 2 === 0 && this.fuel > quota) {
          this.heat(x, h, z, 0.78 - u * 0.31, heat * 0.64, mat);
        }
      }
      b = a;
    }
  }

  aurora(b) {
    const l = Math.hypot(b.dx, b.dz);
    if (!(l > 0.25)) return;
    const n = this.low ? 12 : min(50, Math.ceil(l / 0.28));
    for (let i = 1; i < n && this.fuel; i++) {
      const t = i / n,
        a = t * 14 - this.clock * 12;
      const r = b.w * (0.47 + 0.17 * sin(a * 1.5)),
        off = cos(a) * r;
      const x = b.x + b.dx * t + (off * b.dz) / l,
        z = b.z + b.dz * t - (off * b.dx) / l;
      const y = max(0.16, b.y + b.dy * t + sin(a) * r);
      this.heat(x, y, z, 0.57, 0.83 * b.k, energy);
      if (this.emit && i % 5 === 0) this.fleck(x, y, z, off, sin(a) * 4, -off, ACCENT[this.game.level.id], '+', 0.26);
    }
  }

  flights() {
    const g = this.game,
      level = g.level.id,
      f = g.dragon?.fx;
    if (!f || level === 'code') return;
    const accent = ACCENT[level] ?? FROST;
    if (this.jet.active) this.fireJet(this.jet);
    if (this.beam.active) this.aurora(this.beam);
    if (level === 'cinderwood') {
      for (const s of f.projectiles ?? []) if (s.alive) this.trail(s, 'orb', EMBER, fire, 0.46);
      return;
    }
    if (level === 'ash' || level === 'fox' || level === 'starless') {
      for (const s of f.crescents ?? []) {
        if (s.alive && !s.done)
          this.trail(
            s,
            'crescent',
            accent,
            level === 'ash' ? (g.dragon.phase === 2 ? fire : steel) : energy,
            min(1.3, s.half ?? 0.88)
          );
      }
    }
    if (level === 'ring' || level === 'starless') {
      for (const s of f.shots ?? []) {
        if (!s.alive || s.lantern || (s.phase !== 'fly' && s.phase !== 'back')) continue;
        this.trail(s, 'orb', accent, energy, min(0.75, s.radius ?? 0.5));
      }
    }
  }

  update(dt) {
    super.update(dt);
    if (!(dt > 0)) return;
    const g = this.game,
      f = g.fx.fire;
    this.clock += dt;
    this.quiet = max(0, this.quiet - dt);
    this.emit = this.clock >= this.stepAt;
    if (this.emit) this.stepAt = this.clock + 1 / 48;
    const cap = this.low ? 48 : 196;
    // Keep 30% for ordinary fire, armor glints and feedback still in flight.
    this.fuel = max(0, min(cap, Math.floor(f.max * 0.7) - f.count));
    this.fuel = min(this.fuel, this.share.heat);
    this.bits = min(this.low ? 4 : 22, this.share.bits);
    this.initialBits = this.bits;
    const initial = (this.initialHeat = this.fuel);
    if (initial < cap) this.extra.shed++;
    this.trailBudget = g.level.id === 'ring' ? 52 : 60;
    for (const q of this.strikes) {
      if (q.life <= 0) continue;
      if (this.fuel) this.contactArt(q);
      q.age += dt;
      if (q.age >= q.life) q.life = 0;
    }
    for (const q of this.terrain) {
      if (q.life <= 0) continue;
      if (this.fuel) this.groundArt(q);
      q.age += dt;
      if (q.age >= q.life) q.life = 0;
    }
    if (initial > 0) this.flights();
    this.arena?.update(dt);
    this.jet.active = this.beam.active = false;
    this.extra.peak = max(this.extra.peak, initial - this.fuel);
  }
}
