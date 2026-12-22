import { Vector3 } from 'three';
import { FireStrokes, EDGE, THREAD, SHINE, STEEL, FIRE, GOLD } from './strokes.js';
import { FIRE_PALETTES, FIRE_KIND } from '../../render/firePalettes.js';

export const { sin, cos, min, max, hypot, abs, floor, sqrt, PI, atan2 } = Math;
export const tau = PI * 2,
  ok = p => p && Number.isFinite(p.x + p.y + p.z),
  sat = x => min(1, max(0, x));
export const fract = x => x - floor(x),
  lerp = (a, b, t) => a + (b - a) * t,
  out = t => 1 - (1 - sat(t)) ** 3;
export const soft = t => ((t = sat(t)), t * t * (3 - 2 * t)),
  gate = (t, a, b) => soft((t - a) / (b - a));
export const tent = (t, w = 0.2) => sat(t / w) * sat((1 - t) / (1 - w)),
  wave = t => sin(PI * sat(t));
export const spin = i => 2.39996323 * i;
export const rand = i => fract(sin(i * 13.651 + 1.71) * 711.331);
export const v3 = () => new Vector3();
const bitColors = [
  'fire',
  'void',
  'gold',
  'foxfire',
  'moon',
  'code',
  'pearl',
  'moonWarm',
  'glare',
  'glareDeep',
  'azure',
  'crimson',
  'saint',
  'foundry',
  'steel',
  'moon',
].map((id, n) => FIRE_PALETTES[id].stops[2].map(v => v * (n === 15 ? 0.18 : 1.48)));
export const empty = Object.freeze([]);
export const validNumber = Number.isFinite;
export function bone(out, node, body, dy = 0, dz = 0) {
  const e = node?.matrixWorld?.elements;
  if (!e) return out.copy(body);
  const x = e[12] + e[4] * dy + e[8] * dz,
    y = e[13] + e[5] * dy + e[9] * dz,
    z = e[14] + e[6] * dy + e[10] * dz;
  if (!Number.isFinite(x + y + z) || Math.abs(x - body.x) + Math.abs(z - body.z) > 10) return out.copy(body);
  return out.set(x, y, z);
}

// A curve's knots live for one call. Jobs that persist across frames copy
// their anchors. Each knot comes from this fixed 3D scratchpad.
export class Pen {
  constructor(g) {
    this.g = g;
    // three.js generates UUIDs in texture, scene and geometry constructors.
    // Synchronous scope only, as in deathblowFx and destructibles. A new
    // buffer must never shift a flit direction, hold duration or branch.
    const save = Math.random;
    let uuid = 0x7af56a9;
    Math.random = () => (uuid = (Math.imul(uuid, 1664525) + 1013904223) >>> 0) / 4294967296;
    try {
      this.layer = new FireStrokes(
        g.fx.fire,
        g.level.id === 'ash' ||
          g.level.id === 'fox' ||
          g.level.id === 'ring' ||
          g.level.id === 'grove' ||
          g.level.id === 'city',
        g.level.id === 'foundry'
      );
    } finally {
      Math.random = save;
    }
    this.points = Array.from({ length: 512 }, v3);
    this.next = 0;
    this.speck = {};
    this.blob = { oneFrame: true };
    this.tally = {
      invalid: 0,
      trim: 0,
      decor: 0,
      rejected: 0,
      peak: 0,
      letters: 0,
      frames: 0,
      cells: 0,
      draws: 0,
      world: 0,
      peakBoss: 0,
      peakBossGlyphs: 0,
    };
    this.submissions = 0;
    this.brush = 0;
    this.x = 0;
    this.z = 1;
  }
  setFrame(dt, reduced, now) {
    this.low = reduced;
    this.dt = dt;
    this.now = now;
    this.layer.reset();
    this.next = 0;
    const g = this.g,
      f = g.fx.fire,
      cam = g.camera;
    const room = max(0, f.max * 0.7 - f.count) | 0;
    // The Skybreak beam fills the particle field even before the swept
    // edge is drawn. Its analytic strokes use the separate, fixed buffer.
    // Keep both frame budgets and the 30% reserve on actual particles.
    this.fuel = room;
    this.allow = this.cap = min(this.low ? 48 : 196, g.level.id === 'ring' ? Infinity : room);
    this.loose = this.low ? 4 : 22;
    this.cells = this.glyphs = this.trim = this.rejected = 0;
    this.tick = now >= (this.emitAt ?? 0);
    if (this.tick) this.emitAt = now + 0.0205;
    this.px = max(
      0.13,
      min(
        0.29,
        (2 * g.pipeline.artCell.y * g.cameraRig.distance) / (g.pipeline.height * cam.projectionMatrix.elements[5])
      )
    );
    this.viewX = cam.matrixWorld.elements[0];
    this.viewZ = cam.matrixWorld.elements[2];
    this.scale = 1;
    this.tally.frames++;
  }
  finish() {
    this.layer.flush();
    const t = this.tally;
    if (this.layer.count) t.draws++;
    t.peak = max(t.peak, this.cells);
    t.letters = max(t.letters, this.glyphs);
    t.trim += this.trim;
    t.rejected += this.rejected;
    t.cells += this.cells;
    if (this.cells > this.cap || this.layer.count > this.cap || this.glyphs > (this.low ? 4 : 22))
      throw Error('Cinematic effects capacity invariant');
  }
  begin(limit, small, bits, crumbs) {
    this.left = min(this.low ? small : limit, this.allow);
    this.bits = min(this.low ? crumbs : bits, this.loose);
    this.next = 0;
    this.scale = 1;
    this.key = 0;
  }
  count(full, lite) {
    return this.low ? lite : full;
  }
  axis(dx, dz) {
    const l = hypot(dx, dz);
    if (!(l > 0.0001)) {
      this.x = 0;
      this.z = 1;
    } else {
      this.x = dx / l;
      this.z = dz / l;
    }
  }
  face(yaw) {
    this.x = sin(yaw);
    this.z = cos(yaw);
  }
  pt(x = 0, y = 0, z = 0) {
    return this.points[this.next++ & 511].set(x, y, z);
  }
  off(p, x = 0, y = 0, z = 0) {
    return this.pt(p.x + x, p.y + y, p.z + z);
  }
  at(p, side = 0, h = 0, ahead = 0) {
    return this.pt(p.x + side * this.z + ahead * this.x, p.y + h, p.z - side * this.x + ahead * this.z);
  }
  flat(p, side = 0, h = 0.09, ahead = 0) {
    return this.pt(p.x + side * this.z + ahead * this.x, h, p.z - side * this.x + ahead * this.z);
  }
  polar(p, yaw, r, h = 0) {
    return this.pt(p.x + r * sin(yaw), p.y + h, p.z + r * cos(yaw));
  }
  mix(a, b, t) {
    return this.pt(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t));
  }
  q(a, k, b, t) {
    const l = 1 - t,
      u = l * l,
      v = 2 * l * t,
      w = t * t;
    return this.pt(u * a.x + v * k.x + w * b.x, u * a.y + v * k.y + w * b.y, u * a.z + v * k.z + w * b.z);
  }
  line(a, b, tone, shape, r, bright, rt = r * 0.32, end = bright * 0.28, seed = 0) {
    const gain = this.scale * (this.fine ? 0.75 : 1);
    if (this.fine) {
      if (r > 0.108) r = 0.108 + Math.min(0.04, (r - 0.108) * 0.14);
      rt = Math.min(rt, r * 0.64);
    }
    if (r <= 0 || max(bright, end) * gain < 0.08) return false;
    if (this.left <= 0) {
      this.trim++;
      return false;
    }
    if (!ok(a) || !ok(b) || !validNumber(tone + shape + r + bright + rt + end + seed)) {
      this.tally.invalid++;
      return false;
    }
    this.layer.put(
      a.x,
      max(0.016, a.y),
      a.z,
      b.x,
      max(0.016, b.y),
      b.z,
      r,
      max(0.012, rt),
      bright * gain,
      end * gain,
      tone,
      shape,
      seed
    );
    this.left--;
    this.allow--;
    this.cells++;
    return true;
  }
  dot(p, tone, r, hot, shape = EDGE, seed = 0) {
    return this.line(p, p, tone, shape, r, hot, r, hot, seed);
  }
  // Quadratic spine. Interpolated pressure prevents visible seams between knots.
  bend(a, k, b, tone, shape, w, h, n = 4, rt = 0.2, fade = 0.18, seed = 0) {
    if (h * this.scale < 0.08 || n <= 0) return;
    let from = a,
      r = w,
      t = h;
    for (let i = 1; i <= n && this.left > 0; i++) {
      const u = i / n,
        to = i === n ? b : this.q(a, k, b, u);
      const rr = w * lerp(1, rt, u),
        tt = h * lerp(1, fade, u);
      this.line(from, to, tone, shape, r, t, rr, tt, seed);
      from = to;
      r = rr;
      t = tt;
    }
  }
  // A strip between two times on the same path. Never runs past its anchor.
  ribbon(a, k, b, t0, t1, tone, shape, w, h, n, tip = 0.17, seed = 0) {
    const u = sat(t0),
      v = sat(t1);
    if (abs(v - u) < 0.005 || h * this.scale < 0.08) return;
    const p = this.q(a, k, b, u),
      end = this.q(a, k, b, v),
      m = this.q(a, k, b, (u + v) * 0.5);
    const half = this.mix(p, end, 0.5);
    const knot = this.pt(2 * m.x - half.x, 2 * m.y - half.y, 2 * m.z - half.z);
    this.bend(p, knot, end, tone, shape, w, h, n, tip, 0.14, seed);
  }
  // Filaments divide in world space. Holding the offsets for two frames
  // avoids white noise at 60 Hz. Ends are always exact.
  fork(a, b, tone, r, hot, n, amplitude, seed = 0, shape = SHINE) {
    let p = a;
    for (let j = 1; j <= n && this.left; j++) {
      const t = j / n,
        i = 17 * j + seed * 153;
      const o = amplitude * (j === n ? 0 : wave(t));
      const q = this.mix(a, b, t);
      q.x += (rand(i) * 2 - 1) * o;
      q.y += (rand(i + 5) - 0.5) * o;
      q.z += (rand(i + 12) * 2 - 1) * o;
      this.line(p, q, tone, shape, r, hot, r * 0.69, hot * 0.93, i);
      p = q;
    }
  }
  // A single ember or fragment, never a body. At most six per boss
  // update and one on low, with a reserve in both original pools.
  bit(p, vx, vy, vz, color, glyph, life, gravity = -7, matte = false, urgent = false) {
    if (!this.bits || (!this.tick && !urgent) || this.scale < 0.18) return;
    if (!ok(p) || !validNumber(vx + vy + vz + life)) {
      this.tally.invalid++;
      return;
    }
    const pool = matte ? this.g.fx.alpha : this.g.fx.add;
    if (pool.count >= 0.68 * pool.max) {
      this.tally.decor++;
      return;
    }
    const q = this.speck;
    q.x = p.x;
    q.y = max(0.04, p.y);
    q.z = p.z;
    q.vx = vx;
    q.vy = vy;
    q.vz = vz;
    q.size = this.px;
    q.sizeEnd = this.px * 0.46;
    q.spin = sin(vx + vy + vz) * 3;
    q.gravity = gravity;
    q.drag = 1.3;
    q.life = life;
    q.glyph = glyph;
    q.color = typeof color === 'number' ? bitColors[color] : color;
    q.alpha = (matte ? 0.86 : 1) * min(1, this.scale);
    q.alphaEnd = 0;
    if (pool.spawn(q) === -1) this.rejected++;
    this.loose--;
    this.bits--;
    this.glyphs++;
  }
  // Existing turbulent channel for live fuel only. External cues keep their reserve.
  heat(p, r, h, kind = 0) {
    if (typeof kind === 'string') kind = FIRE_KIND[kind];
    if (h * this.scale < 0.05) return;
    if (!this.left) {
      this.trim++;
      return;
    }
    if (!ok(p) || !validNumber(r + h + kind)) {
      this.tally.invalid++;
      return;
    }
    if (this.fuel <= 0) {
      // Reuse one stroke slot for a hot spot when fuel is reserved.
      this.dot(p, kind === FIRE_KIND.void ? GOLD : kind === FIRE_KIND.steel ? STEEL : FIRE, r * 0.66, h, EDGE);
      return;
    }
    this.fuel--;
    const b = this.blob;
    b.x = p.x;
    b.y = max(0.06, p.y);
    b.z = p.z;
    b.size = r;
    b.heat = h * this.scale;
    b.kind = kind;
    if (this.g.fx.fire.spawn(b) < 0) this.rejected++;
    this.cells++;
    this.left--;
    this.allow--;
  }
  // Detached matter obeys gravity. The tail stops at the same floor as the head.
  kick(p, vx, vy, vz, age, g, tone, r, h, trail = 0.045, shape = THREAD) {
    const y = p.y + (vy - 0.5 * g * age) * age;
    if (age < 0 || y < 0.025) return;
    const t = max(0, age - trail),
      b = this.pt(p.x + t * vx, p.y + (vy - 0.5 * g * t) * t, p.z + t * vz);
    this.line(this.pt(p.x + age * vx, y, p.z + age * vz), b, tone, shape, r, h);
  }
}
