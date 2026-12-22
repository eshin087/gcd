import { Vector3 } from 'three';

// ADR-combat-ink. Small flying letters only. Existing fire, tells and damage own the
// dangerous body. Keep a reserve in BOTH pools and shed scenery first.
const COLD = [2.4, 5, 8],
  GOLD = [6, 3.8, 1.1],
  ICE = [1.5, 2.4, 3.2];
const COPPER = [6, 2.1, 0.6],
  ROSE = [7, 1.9, 0.95];
const FLOOR = {
  grass: ['/', [0.37, 0.62, 0.18], 2, -8],
  leaf: [',', [0.95, 0.45, 0.15], 1.6, -5],
  sand: ['.', [0.85, 0.62, 0.36], 0.8, -2],
  earth: [':', [0.5, 0.33, 0.2], 1, -3],
  ash: [',', [0.58, 0.55, 0.5], 0.8, -0.9],
  stone: ['.', [0.63, 0.58, 0.49], 1.7, -9],
  obsidian: ['.', [2, 0.48, 0.12], 0.6, -3],
};
const PRIORITY = { parry: 6, guard: 5, break: 4, finish: 4, hit: 3, release: 2, decay: 2, miss: 1, ground: 0 };
const finite = Number.isFinite;
const valid = p => p && finite(p.x) && finite(p.y) && finite(p.z);

export class AstraFx {
  constructor(game, reduced = false) {
    this.game = game;
    this.reduced = reduced;
    this.anchor = new Vector3();
    this.particle = {};
    this.pending = Array.from({ length: 8 }, () => ({}));
    this.count = 0;
    this.wake = Array.from({ length: 48 }, () => ({}));
    this.samples = 0;
    this.nextMotes = 0;
    this.worldFxDt = 0; // time due at the next fire-field update, including this simulation step
    this.stats = { events: {}, dropped: 0, spawned: 0, peak: 0, gathers: 0, wakes: 0, ground: 0 };
    const ev = game.events;
    ev.on('player:hitDragon', e => {
      if (e.bare || e.shards) return; // clean blade entry and the slam's own ground burst
      if (e.guarded) this.mark('guard', e.point);
      else if (e.damage > 0) {
        const p = game.player;
        const end =
          e.kind === 'execute' ||
          (e.kind === 'plunge' && e.crit) ||
          (e.heavy && (e.kind === 'flurry' || e.combo === 5)) ||
          (p.atk?.rip?.db && p.db.i + 1 === p.db.n);
        this.mark(end ? 'finish' : 'hit', e.point);
      }
    });
    ev.on('dragon:postureBreak', () => this.mark('break', game.dragon?.lockPoint?.(this.anchor)));
    ev.on('player:slam', e => this.mark('ground', this.anchor.set(e.x, 0, e.z)));
    ev.on('game:retry', () => {
      this.count = this.samples = this.nextMotes = 0;
    });
  }

  // Copy now. The blade, contact scratch vectors and pooled shots can all
  // move again before this display frame ends. Resolve ties newest first.
  mark(kind, p, prev) {
    if (!valid(p)) return;
    const q = this.pending,
      stats = this.stats;
    stats.events[kind] = (stats.events[kind] ?? 0) + 1;
    // Scatter spends one burst at the common palm, then three separate trails.
    if (kind === 'release') {
      for (let i = 0; i < this.count; i++) {
        const m = q[i];
        if (m.kind === kind && m.x === p.x && m.y === p.y && m.z === p.z) return;
      }
    }
    let i = 0;
    while (i < this.count && PRIORITY[q[i].kind] > PRIORITY[kind]) i++;
    if (this.count === q.length) {
      stats.dropped++;
      if (i === q.length) return;
    } else this.count++;
    const slot = q[this.count - 1];
    for (let j = this.count - 1; j > i; j--) q[j] = q[j - 1];
    q[i] = slot;
    slot.kind = kind;
    slot.x = p.x;
    slot.y = p.y;
    slot.z = p.z;
    slot.angle = valid(prev) ? Math.atan2(p.x - prev.x, p.z - prev.z) : 0;
  }

  // Tian Lei only. Xin Yi inherits this shot engine. Keep ACTUAL substep
  // positions, even when a projectile is returned or hits cover mid-frame.
  shot(kind, s) {
    if (this.game.level?.id !== 'ring' || s.kind !== 'blast' || s.lantern || !valid(s)) return;
    if (kind !== 'wake') return this.mark(kind, s);
    if (!finite(s.age) || !finite(s.radius)) return;
    const p = this.wake[this.samples++ % this.wake.length];
    p.x = s.x;
    p.y = s.y;
    p.z = s.z;
    p.age = s.age;
    p.r = s.radius * 0.7;
  }

  update(dt) {
    const g = this.game,
      q = this.pending,
      pool = g.fx.add;
    if (!(dt > 0)) {
      this.samples = 0;
      return;
    }
    this.low = this.reduced || g.liteWorld || g.settings.quality === 0 || g.frameDt >= 0.04 || this.samples > 8;
    const cap = this.low ? 16 : 40;
    this.left = Math.min(cap, this.share.early);
    const full = pool.count >= pool.max * 0.8;
    // Horizontal in the actual view, even for a side-on strike or a rotating camera.
    const axes = g.camera.matrixWorld.elements;
    this.rx = axes[0];
    this.rz = axes[2];
    this.ux = axes[4];
    this.uy = axes[5];
    this.uz = axes[6];
    // About one house cell across the camera's zoom range (32° vertical at desktop).
    const height = g.pipeline.height,
      cell = g.pipeline.artCell.y;
    this.size = Math.min(
      0.26,
      Math.max(0.12, (2 * cell * g.cameraRig.distance) / (height * g.camera.projectionMatrix.elements[5]))
    );
    for (let i = 0; i < this.count; i++) {
      const p = q[i];
      if (!this.left || pool.count >= pool.max * 0.9 || (full && PRIORITY[p.kind] < 5)) this.stats.dropped++;
      else if (p.kind !== 'ground') this.burst(p);
    }
    // Cap continuous emission by game time. An extended hit stop or a 144 Hz
    // display must not fill the pools with copies at one frozen position.
    if (!full && this.left && g.level.id === 'ring' && g.time + 1e-6 >= this.nextMotes) {
      this.spells(g.dragon);
      this.nextMotes = g.time + 1 / 60;
    }
    if (!this.low && !full && this.left) {
      for (let i = 0; i < this.count; i++) {
        const p = q[i];
        if (p.kind === 'ground' || p.kind === 'break' || p.kind === 'finish' || (p.kind === 'decay' && p.y < 0.6))
          this.ground(p);
      }
    }
    this.stats.peak = Math.max(this.stats.peak, cap - this.left);
    this.share.early = Math.min(this.share.early, this.left);
    this.count = this.samples = 0;
  }

  spark(p, x, y, z, vx, vy, vz, color, life, glyph = '*', gravity = 0, floor = false) {
    const pool = floor ? this.game.fx.alpha : this.game.fx.add;
    if (!this.left || pool.count >= pool.max * 0.9) return;
    this.left--;
    this.stats.spawned++;
    const o = this.particle;
    o.x = p.x + x;
    o.y = p.y + y;
    o.z = p.z + z;
    o.vx = vx;
    o.vy = vy;
    o.vz = vz;
    o.color = color;
    o.life = life;
    o.glyph = glyph;
    o.size = this.size;
    o.sizeEnd = this.size * 0.66;
    o.drag = 2;
    o.gravity = gravity;
    o.alpha = floor ? 0.88 : 1;
    pool.spawn(o);
  }

  // Speeds along the view axes keep the three strike directions distinct
  // at the steep playing angle. The origin and the depth test stay in the world.
  spray(p, x, y, vx, vy, color, life, glyph, gravity = 0) {
    this.spark(
      p,
      this.rx * x + this.ux * y,
      this.uy * y,
      this.rz * x + this.uz * y,
      this.rx * vx + this.ux * vy,
      this.uy * vy,
      this.rz * vx + this.uz * vy,
      color,
      life,
      glyph,
      gravity
    );
  }

  burst(p) {
    const k = p.kind;
    let n = k === 'finish' || k === 'break' ? 18 : 12;
    if (this.low) n = 6;
    if (k === 'miss') n /= 2;
    for (let i = 0; i < n && this.left; i++) {
      const side = i % 2 ? 1 : -1,
        u = ((i >> 1) * 2) / n;
      if (k === 'miss') {
        // A faint curl running out ahead of the departing tip.
        const a = p.angle + side * (0.14 + u * 0.32);
        this.spark(p, 0, u * 0.12, 0, Math.sin(a) * (7 - 4 * u), side * u, Math.cos(a) * (7 - 4 * u), ICE, 0.21, '=');
      } else if (k === 'guard') {
        // Short descending brass rain, confined to the guard.
        this.spray(p, side * (0.12 + u * 0.32), -u * 0.14, side * 0.9, -6 + 3 * u, GOLD, 0.26, '|', -9);
      } else if (k === 'parry') {
        const speed = 5 + u * 7;
        this.spray(p, side * 0.25, 0.16, side * speed, speed * 0.65, COLD, 0.26, '*', -6);
      } else if (k === 'hit') {
        const speed = 4 + u * 7;
        this.spray(p, side * 0.14, side * 0.08, side * speed, side * speed * 0.55, COPPER, 0.19, '/');
      } else if (k === 'finish') {
        const h = side * (5 + u * 10);
        this.spray(p, side * u * 0.09, side * 0.2, side * 0.28, h, ROSE, 0.32, '|');
      } else {
        const a = i * 2.4,
          dx = Math.sin(a),
          dz = Math.cos(a);
        if (k === 'break') {
          this.spark(p, dx * 0.48, u * 0.65, dz * 0.48, dx * 6, 2 - u * 4, dz * 6, GOLD, 0.38, '7', -14);
        } else {
          const out = k === 'release';
          this.spark(
            p,
            dx * 0.28,
            u * 0.2,
            dz * 0.28,
            dx * (out ? 7 : 5),
            out ? side * u * 6 : 1 - u * 3,
            dz * (out ? 7 : 5),
            GOLD,
            out ? 0.18 : 0.36,
            '*',
            out ? 0 : -6
          );
        }
      }
    }
  }

  ground(p) {
    const life = this.game.world?.life;
    if (!life?.on?.('steps') || !life.steps) return;
    const surface = life.steps.surfaceAt(p.x, p.z);
    if (!FLOOR[surface] || p.y > 2.5) return;
    const [glyph, color, up, gravity] = FLOOR[surface];
    this.stats.ground++;
    for (let i = 0; i < 10 && this.left; i++) {
      const x = Math.sin(i * 2.4),
        z = Math.cos(i * 2.4);
      this.spark(
        p,
        x * 0.36,
        0.09 - p.y,
        z * 0.36,
        x * 3,
        up,
        z * 3,
        color,
        0.36,
        glyph,
        gravity,
        surface !== 'obsidian'
      );
    }
  }

  gather(d, part, t, remaining) {
    const p = d.tellPoint(part, this.anchor);
    if (!valid(p)) return;
    const r = 0.27 + 0.72 * Math.min(1, Math.max(0, remaining));
    this.stats.gathers++;
    for (let i = 0; i < (this.low ? 1 : 3); i++) {
      const a = t * 15 + i * 2.094,
        x = Math.cos(a) * r,
        y = Math.sin(a) * r;
      this.spray(p, x, y, -x * 7, -y * 7, GOLD, 0.16, '+');
    }
  }

  spells(d) {
    const act = d?.brain?.act,
      rain = d?.ki?.shots?.rain;
    if (act && d.mode === 'act') {
      // The multi-shot pour alternates palms. A fairness delay may hold or skip
      // a shot, so read the live index and leave release to the shot pool.
      if (rain?.on && rain.act === act) {
        this.gather(d, rain.i % 2 ? 'fistL' : 'fistR', act.t, rain.t / rain.gap);
      } else {
        for (const b of act.beats) {
          if (b.feint || b.done || b.cut || act.t < b.start || act.t >= b.impact) continue;
          const cast = b.def.cast?.kind,
            pour = cast === 'rain' || cast === 'barrage';
          if (!pour && b.def.release?.style !== 'blast') continue;
          this.gather(d, pour ? 'fistR' : (b.def.part ?? 'fistR'), act.t, (b.impact - act.t) / (b.impact - b.start));
          break;
        }
      }
    }
    // Newest samples first. The fire field still owns the projectile and its warning.
    const start = Math.max(0, this.samples - this.wake.length);
    for (let i = this.samples - 1; i >= start && this.left; i--) {
      const s = this.wake[i % this.wake.length],
        a = s.age * 22;
      const dx = Math.cos(a) * s.r,
        y = Math.sin(a) * s.r;
      this.stats.wakes++;
      this.spray(s, dx, y, dx * 7, y * 7, GOLD, 0.18, '+');
      if (!this.low) this.spray(s, -dx, -y, -dx * 7, -y * 7, GOLD, 0.18, '+');
    }
  }
}
