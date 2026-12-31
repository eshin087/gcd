// The Hauler's effects in the fight (ADR-hauler-fight): dust, flung floor, blasts, the shells and rockets in
// flight, the engines' smoke and fire. Everything that burns or strikes is heat in the fire field
// (game.fx.fire); dust and chunks are one-letter glyph particles (game.fx.alpha). A blast calls the world
// (world.impact: the floor's mark, char, fire and whatever stands near). Its own seeded stream: nothing here
// draws Math.random.

import { TUNING } from './tuning.js';

const TAU = Math.PI * 2;
const DUST = [0.32, 0.29, 0.25], DUST_END = [0.12, 0.11, 0.1];
const CHUNK = [0.4, 0.36, 0.3], CHUNK_END = [0.15, 0.13, 0.11];

export class HaulerFx {
  constructor(game, h) {
    this.game = game;
    this.h = h;
    this._s = 0x3c6ef372;
    // projectiles in flight: { sx, sy, sz, tx, tz, t, T, kind: 'shell' | 'rocket', onLand, flashAt, flashed }
    this.flying = [];
  }

  rnd() {
    this._s = (Math.imul(this._s, 1664525) + 1013904223) >>> 0;
    return this._s / 4294967296;
  }

  clear() {
    this.flying.length = 0;
  }

  /** Dust thrown out round a point along the floor. */
  puff(x, z, r, n) {
    const A = this.game.fx?.alpha;
    if (!A) return;
    for (let i = 0; i < n; i++) {
      const a = this.rnd() * TAU, rr = r * (0.5 + 0.5 * this.rnd()), sp = 2 + 3 * this.rnd();
      A.spawn({
        x: x + Math.cos(a) * rr, y: 0.15, z: z + Math.sin(a) * rr, vx: Math.cos(a) * sp, vy: 0.4 + this.rnd() * 1.4, vz: Math.sin(a) * sp,
        life: 0.7 + this.rnd() * 0.6, size: 0.45, sizeEnd: 0.7, color: DUST, colorEnd: DUST_END, alpha: 0.75, alphaEnd: 0, glyph: ",.'`", drag: 3, gravity: 0,
      });
    }
  }

  /** Chunks of floor flung up. */
  debris(x, z, n) {
    const A = this.game.fx?.alpha;
    if (!A) return;
    for (let i = 0; i < n; i++) {
      const a = this.rnd() * TAU, sp = 3 + 5 * this.rnd();
      A.spawn({
        x, y: 0.3, z, vx: Math.cos(a) * sp, vy: 4 + 6 * this.rnd(), vz: Math.sin(a) * sp,
        life: 0.8 + 0.5 * this.rnd(), size: 0.3, sizeEnd: 0.25, color: CHUNK, colorEnd: CHUNK_END, alpha: 0.9, alphaEnd: 0, glyph: '#%*o', drag: 0.6, gravity: 14,
      });
    }
  }

  /** Earth spat up over a point (rate: per second / 30). */
  spit(x, z, dt, rate) {
    const A = this.game.fx?.alpha;
    if (!A) return;
    const n = dt * 30 * rate;
    for (let i = 0; i < n; i++) {
      if (this.rnd() > n - i) break;
      const a = this.rnd() * TAU, sp = 1 + 2.5 * this.rnd();
      A.spawn({
        x: x + Math.cos(a) * 0.4, y: 0.1, z: z + Math.sin(a) * 0.4, vx: Math.cos(a) * sp, vy: 2 + 3 * this.rnd(), vz: Math.sin(a) * sp,
        life: 0.6 + 0.5 * this.rnd(), size: 0.45, sizeEnd: 0.7, color: DUST, colorEnd: DUST_END, alpha: 0.85, alphaEnd: 0, glyph: ",.'`", drag: 1.5, gravity: 9,
      });
    }
  }

  /** A blast on the floor: the world struck, fire, smoke, dust and chunks (k: its size). */
  blast(x, z, k = 1, fire = true) {
    this.game.fx?.astra?.pass('@boss')?.strike?.('sigil', x, 0.35, z);
    const g = this.game, F = g.fx?.fire;
    g.world?.impact?.(x, z, 2.2 * k, 1.3 * k, { fire, mark: 'blast', by: 'boss' });
    g.cameraRig?.addTrauma?.(0.4 * k);
    this.puff(x, z, 1.6 * k, Math.round(26 * k));
    this.debris(x, z, Math.round(14 * k));
    if (!F) return;
    for (let n = 0; n < Math.round(28 * k); n++) {
      const a = this.rnd() * TAU, up = this.rnd(), sp = 2 + 5 * this.rnd();
      F.spawn({
        x: x + Math.cos(a) * 0.3, y: 0.2, z: z + Math.sin(a) * 0.3, vx: Math.cos(a) * sp * (1 - up * 0.6), vy: 2 + 7 * up, vz: Math.sin(a) * sp * (1 - up * 0.6),
        life: 0.35 + 0.45 * this.rnd(), size: 0.45, sizeEnd: 1.0, heat: 1.0, heatEnd: 0.15, kind: 'fire', drag: 3, gravity: 2,
      });
    }
    for (let n = 0; n < Math.round(12 * k); n++) {
      const a = this.rnd() * TAU;
      F.spawn({
        x: x + Math.cos(a) * 0.6, y: 0.6 + this.rnd(), z: z + Math.sin(a) * 0.6, vx: Math.cos(a) * 1.2, vy: 1.5 + 1.5 * this.rnd(), vz: Math.sin(a) * 1.2,
        life: 1.4 + 0.8 * this.rnd(), size: 0.6, sizeEnd: 2.0, heat: 0.55, heatEnd: 0, kind: 'smoke', drag: 1.5, gravity: 0.3,
      });
    }
  }

  /** The muzzle flash of a barrel at point m along unit a. */
  muzzle(m, a) {
    if (this.game.fx?.astra?.pass('cannon')?.revision >= 6 && this.game.dragon?.move?.name === 'cannon') {
      this.game.fx.astra?.pass('cannon')?.signatures?.muzzle(m, a);
      return;
    }
    const F = this.game.fx?.fire;
    if (!F) return;
    const sx = -a.z, sz = a.x;
    for (let n = 0; n < 14; n++) {
      const f = this.rnd(), side = n % 3 === 0 ? (n % 2 ? 1 : -1) : 0, sp = side ? 4 + 3 * f : 9 + 9 * f;
      F.spawn({
        x: m.x, y: m.y, z: m.z, vx: (side ? sx * side : a.x) * sp + (this.rnd() - 0.5), vy: a.y * sp + (this.rnd() - 0.3) * 1.2, vz: (side ? sz * side : a.z) * sp + (this.rnd() - 0.5),
        life: 0.12 + 0.14 * this.rnd(), size: 0.55, sizeEnd: 1.1, heat: 1.0, heatEnd: 0.1, kind: 'fire', drag: 6,
      });
    }
    for (let n = 0; n < 6; n++) {
      F.spawn({
        x: m.x + a.x * 0.4, y: m.y, z: m.z + a.z * 0.4, vx: a.x * 2.5 + (this.rnd() - 0.5) * 2, vy: 0.6 + this.rnd(), vz: a.z * 2.5 + (this.rnd() - 0.5) * 2,
        life: 1.0 + 0.5 * this.rnd(), size: 0.4, sizeEnd: 1.5, heat: 0.5, heatEnd: 0, kind: 'smoke', drag: 2, gravity: 0.4,
      });
    }
  }

  /**
   * Launch a projectile from `a` to `b` ({ x, y, z }): kind 'shell' | 'bullet' | 'rocket' | 'missile'.
   * o: { speed (m/s) or T (s), arc (m: a lob's height over the line), lead (s), onCue(x, y, z) `lead` s before it
   * arrives (at once if its flight is shorter; < 0: never), onLand(x, y, z) when it arrives }.
   */
  launch(kind, a, b, o) {
    const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    const T = Math.max(0.05, o.T ?? len / Math.max(1, o.speed ?? 20));
    this.flying.push({ kind, ax: a.x, ay: a.y, az: a.z, bx: b.x, by: b.y, bz: b.z, arc: o.arc ?? 0, t: 0, T, lead: o.lead ?? -1, onCue: o.onCue, onLand: o.onLand, cued: !(o.lead >= 0), visualMove: this.game.dragon?.move?.name });
  }

  /**
   * The step u0 -> u1 of flight `s` low over the floor (TUNING.cover.below m) meets a cover piece in its way
   * (world.destructibles.stop: it takes the shot's power): the flight's end moves to where it struck. Returns whether.
   */
  _cover(s, u0, u1) {
    const C = TUNING.cover, D = this.game.world?.destructibles;
    if (!D?.stop || s.sent || !(s.t > C.after) || !(u1 > u0)) return false;
    const a = this._at(s, u0, (this._ca ??= { x: 0, y: 0, z: 0 })), b = this._at(s, u1, (this._cb ??= { x: 0, y: 0, z: 0 }));
    if (Math.min(a.y, b.y) > C.below) return false;
    const o = (this._co ??= { kind: 'blunt', by: 'boss', y: 1, dx: 0, dz: 0 });
    o.kind = s.kind === 'bullet' ? 'blunt' : 'blast';
    o.y = (a.y + b.y) / 2;
    o.dx = b.x - a.x;
    o.dz = b.z - a.z;
    const hit = D.stop(a.x, a.z, b.x, b.z, 0.12, C.power[s.kind] ?? 0.3, o);
    if (!hit) return false;
    const t = Number.isFinite(D.coverT) ? D.coverT : 1;
    s.bx = a.x + (b.x - a.x) * t;
    s.by = a.y + (b.y - a.y) * t;
    s.bz = a.z + (b.z - a.z) * t;
    return true;
  }

  /** Where flight `s` is at u (0..1), into `out`. */
  _at(s, u, out, drawn = false) {
    // Keep cover tests on the simulation path. Both the traveling flash
    // and the short trail must use the same visual start for this shot.
    if (drawn && s.visualX !== undefined) {
      out.x = s.visualX + (s.bx - s.visualX) * u;
      out.y = s.visualY + (s.by - s.visualY) * u;
      out.z = s.visualZ + (s.bz - s.visualZ) * u;
      return out;
    }
    out.x = s.ax + (s.bx - s.ax) * u;
    out.y = s.ay + (s.by - s.ay) * u + s.arc * 4 * u * (1 - u);
    out.z = s.az + (s.bz - s.az) * u;
    return out;
  }

  update(dt) {
    const F = this.game.fx?.fire, q = (this._q ??= { x: 0, y: 0, z: 0 });
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const s = this.flying[i];
      const u0 = s.t / s.T;
      s.t += dt;
      const u1 = Math.min(1, s.t / s.T);
      // (with a frame's margin: the cue is checked once a frame, and must never come later than its lead)
      if (!s.cued && s.T - s.t <= s.lead + 0.034) {
        s.cued = true;
        s.cuedT = s.t;
        this._at(s, u1, q, true);
        try {
          s.onCue?.(q.x, q.y, q.z);
        } catch (err) {
          console.error('[hauler] cue', err);
        }
      }
      // (low over the floor it meets the cover in its way: the shot ends on it, ADR-interchange)
      if (this._cover(s, u0, u1)) {
        this.flying.splice(i, 1);
        // (a shot the cover ends before its cue has led it fully blows up on the cover, harmless to the hero)
        const harmless = s.lead >= 0 && (!s.cued || s.t - (s.cuedT ?? s.t) < s.lead - 0.01);
        try {
          this.game.fx?.astra?.pass(s.visualMove)?.roadContact?.(s, true);
          s.onLand?.(s.bx, s.by, s.bz, harmless);
        } catch (err) {
          console.error('[hauler] land', err);
        }
        continue;
      }
      if (F) {
        const smoky = s.kind === 'rocket' || s.kind === 'missile', bullet = s.kind === 'bullet';
        const tracer = bullet && s.visualX !== undefined && this.game.fx?.astra?.pass(s.visualMove)?.revision >= 9;
        const n = tracer&&s.visualMove==='cannon'&&this.game.fx?.astra?.pass('cannon')?.ink?.uses('interchange-cannon') ? 0 : tracer ? 1 : bullet ? 3 : 4;
        for (let k = 0; k < n; k++) {
          this._at(s, u0 + ((u1 - u0) * (k + 0.5)) / n, q, true);
          F.spawn({ x: q.x, y: q.y, z: q.z, vx: 0, vy: tracer ? 0 : 0.2, vz: 0, life: tracer ? 0.03 : bullet ? 0.06 : smoky ? 0.09 : 0.14, size: bullet ? 0.14 : 0.22, sizeEnd: 0.08, heat: 0.95, heatEnd: 0.3, kind: tracer ? 'steel' : 'fire', drag: 3 });
          if (smoky && k % 2 === 0) {
            F.spawn({ x: q.x, y: q.y, z: q.z, vx: (this.rnd() - 0.5) * 0.4, vy: 0.3, vz: (this.rnd() - 0.5) * 0.4, life: 0.9 + 0.4 * this.rnd(), size: 0.18, sizeEnd: 0.7, heat: 0.4, heatEnd: 0, kind: 'smoke', drag: 1.5 });
          }
        }
      }
      if (u1 < 1) continue;
      this.flying.splice(i, 1);
      try {
        this.game.fx?.astra?.pass(s.visualMove)?.roadContact?.(s, false);
        s.onLand?.(s.bx, s.by, s.bz);
      } catch (err) {
        console.error('[hauler] land', err);
      }
    }
  }

  /** A round striking: a spark of heat and a puff where it hits. */
  spark(x, y, z) {
    const F = this.game.fx?.fire;
    if (F) {
      for (let n = 0; n < 4; n++) {
        const a = this.rnd() * TAU;
        F.spawn({ x, y, z, vx: Math.cos(a) * 3, vy: 1 + 2 * this.rnd(), vz: Math.sin(a) * 3, life: 0.12, size: 0.2, sizeEnd: 0.1, heat: 1, heatEnd: 0.2, kind: 'fire', drag: 4 });
      }
    }
    if (y < 0.4) this.puff(x, z, 0.4, 3);
  }

  /** The engines while it is a vehicle: dust off the wheels, the stacks' smoke, the afterburners, the downwash. */
  ambient(dt) {
    const h = this.h, fx = this.game.fx, sin = Math.sin(h.yaw), cos = Math.cos(h.yaw);
    const A = fx?.alpha, F = fx?.fire;
    const ground = h.mode === 'truck' || h.mode === 'tank' || h.mode === 'bike' || h.mode === 'car' || h.mode === 'truckToRobot' || h.mode === 'carToRobot';
    if (A && ground && Math.abs(h.speed) > 1.5 && h.alt > -0.5) {
      const k = Math.min(1, Math.abs(h.speed) / 10) * dt * 40;
      for (const w of h.P.wheel.slice(2)) {
        if (this.rnd() > k) continue;
        A.spawn({
          x: w.x + (this.rnd() - 0.5) * 0.4, y: 0.1, z: w.z + (this.rnd() - 0.5) * 0.4, vx: -sin * 1.5 + (this.rnd() - 0.5), vy: 0.3 + this.rnd() * 0.9, vz: -cos * 1.5 + (this.rnd() - 0.5),
          life: 0.6 + this.rnd() * 0.5, size: 0.4, sizeEnd: 0.65, color: DUST, colorEnd: DUST_END, alpha: 0.55, alphaEnd: 0, glyph: ",.'", drag: 2.5, gravity: 0,
        });
      }
    }
    if (A && h._rotorW > 5 && h.alt < 7) {
      const k = (h._rotorW / 16) * (1 - h.alt / 7) * dt * 50;
      for (let n = 0; n < 3; n++) {
        if (this.rnd() > k) continue;
        const a = this.rnd() * TAU, r0 = 0.8 + this.rnd() * 1.2, sp = 4 + 3 * this.rnd();
        A.spawn({
          x: h.x + Math.cos(a) * r0, y: 0.1, z: h.z + Math.sin(a) * r0, vx: Math.cos(a) * sp, vy: 0.2 + this.rnd() * 0.5, vz: Math.sin(a) * sp,
          life: 0.5 + this.rnd() * 0.5, size: 0.4, sizeEnd: 0.7, color: DUST, colorEnd: DUST_END, alpha: 0.5, alphaEnd: 0, glyph: ",.'", drag: 3, gravity: 0,
        });
      }
    }
    if (!F) return;
    // the thrusters in its feet while it skates: heat blown back off the heels, dust off the floor
    if (h.skate > 0.3 && h.mode === 'robot') {
      for (const f of h.P.foot) {
        F.spawn({
          x: f.x - sin * 0.3, y: f.y + 0.2, z: f.z - cos * 0.3, vx: -sin * (5 + 3 * this.rnd()), vy: 0.4 * this.rnd(), vz: -cos * (5 + 3 * this.rnd()),
          life: 0.14 + 0.08 * this.rnd(), size: 0.22, sizeEnd: 0.45, heat: 0.8 * h.skate, heatEnd: 0.05, kind: 'fire', drag: 3,
        });
      }
      if (A && this.rnd() < dt * 30) this.puff(h.x - sin * 1.2, h.z - cos * 1.2, 0.6, 2);
    }
    if (h.burn > 0.05) {
      for (const p of h.P.burner) {
        F.spawn({
          x: p.x + (this.rnd() - 0.5) * 0.15, y: p.y + (this.rnd() - 0.5) * 0.15, z: p.z + (this.rnd() - 0.5) * 0.15,
          vx: -sin * (6 + 4 * this.rnd()), vy: (this.rnd() - 0.5) * 0.6, vz: -cos * (6 + 4 * this.rnd()),
          life: 0.16 + 0.1 * this.rnd(), size: 0.22, sizeEnd: 0.5, heat: 0.75 * h.burn, heatEnd: 0.05, kind: 'fire', drag: 2,
        });
      }
    }
  }
}
