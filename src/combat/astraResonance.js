import { AstraBlade } from './astraBlade.js';
import { AstraSignatures } from './astraSignatures.js';
import { AstraArena } from './astraArena.js';
import { AstraCinema } from './astraCinema.js';
import { FIRE_KIND } from '../render/firePalettes.js';

// ADR-combat-ink. These glyphs are emitted into the same limited pools
// as the first pass. Nothing here tests a hit or advances an attack clock.
const { sin, cos, min, max, abs, PI } = Math;
const { steel, fire, smoke, void: aura } = FIRE_KIND;
// swordMystic.GREEN.body in additive light (3.8x). Avoid loading the player rig from FX.
const INK = [0.06 * 3.8, 3.8, 0.06 * 3.8];
const AMBER_INK = [2.25, 0.69, 0.09];
const GOLD = [7, 3.1, 0.46],
  COPPER = [6, 1.05, 0.09],
  ROSE = [5, 0.58, 0.28];
const JADE = [0.47, 4.1, 2.2],
  VIOLET = [3.5, 1.1, 6],
  CYAN = [0.6, 3.4, 6];
const PEARL = [3.8, 3.2, 2.3],
  PLUM = [6, 1.3, 3.1];
const PALETTE = {
  ash: [fire, GOLD],
  ring: [aura, GOLD],
  starless: [aura, VIOLET],
  fox: [aura, JADE],
  veil: [aura, PLUM],
  foundry: [fire, GOLD],
  city: [aura, ROSE],
  grove: [steel, PEARL],
  interchange: [fire, COPPER],
  cinderwood: [fire, COPPER],
  code: [steel, JADE],
};
const thrust = /thrust|jab|flick|pierc|needle|lunge|knock|dash|charge|punch|stab|cross|palm|flyby|drift/i;
const drop = /slam|stomp|crush|meteor|fall|dive|descent|hammer|splitter|axe|heel|plunge|breaker|bringDown/i;
const spell =
  /pearl|tide|suns|spark|shot|storm|rain|lightning|beam|glare|nova|eruption|blast|lantern|volt|cannon|missile|bolt|comet|cast|barrage|hurl|knot|azure|violet|wheel|hollow|ring|eclipse|brand|wall|wisps|wing|serpent|debris|quak|flare|rain|cage|sky|fan|field|orb|breath|shadow|burst/i;
// World interactions can release a flash without a dragon:attack event.
const worldBeat =
  /^(lanternKick|bellToll|flagKick|flagVolley|flagFan|voidHurl|crownFall|plateHalo|lateRain|theOrbit|roadItself|overhead|castOff|offertory|crucible|prostration|tileKick|skyLantern|pushingHands)$/;
const HOT_FLOOR = { kind: 'slam', hot: true },
  ROCK_FLOOR = { kind: 'slam' };
const finite = Number.isFinite;
const saturate = x => max(0, min(1, x));
const TAU = 2 * PI;
const ease = t => 1 - (1 - t) ** 3;
const profile = name => (drop.test(name) ? 1 : thrust.test(name) ? 2 : spell.test(name) ? 3 : 0);

export class AstraResonance extends AstraCinema {
  constructor(game, reduced, revision = 3) {
    super(game, reduced);
    this.revision = revision;
    this.refined = revision >= 4;
    if (revision >= 6) this.blade = new AstraBlade(this);
    if (revision >= 5) {
      this.signatures = new AstraSignatures(this);
      this.extra.signatures = this.signatures.stats;
      this.arena = new AstraArena(this);
    }
    this.wind = Array.from({ length: 4 }, () => ({ life: 0 }));
    this.arc = Array.from({ length: 8 }, () => ({}));
    this.countArc = this.cursor = 0;
    this.palette = PALETTE[game.level.id] ?? PALETTE.ash;
    this.extra.edges = this.extra.casts = this.extra.shocks = 0;
    this.tip = new game.THREE.Vector3();
    game.events.on('dragon:attack', e => this.cast(e));
    if (game.level.id === 'starless')
      game.events.on('dragon:explosion', e => {
        this.floor(e.x, e.z, ROCK_FLOOR, 1.15, e.radius, 5);
      });
    game.events.on('combat:flash', e => {
      if (
        this.revision >= 6 &&
        game.level.id === 'foundry' &&
        (e?.attack === 'fallingDebris' || e?.attack === 'molten')
      )
        return;
      if (worldBeat.test(e?.attack)) this.cast({ name: e.attack });
      if (e?.attack === 'fallingDebris' || e?.attack === 'molten' || e?.attack === 'choir') {
        this.floor(e.x, e.z, e.attack === 'fallingDebris' ? ROCK_FLOOR : HOT_FLOOR, 0.82, 1.65, 3);
      }
    });
    game.events.on('game:retry', () => {
      this.countArc = this.cursor = 0;
      this.lastCast = this.lastSwing = null;
      this.heavy = false;
      this.edgeAngle = undefined;
      for (const w of this.wind) w.life = 0;
    });
  }

  // Keep the submitted parry free of the earlier cyan cross and long rays.
  burst(p) {
    if (p.kind === 'parry' || p.kind === 'break' || p.kind === 'finish') {
      this.strike(p.kind, p.x, p.y, p.z);
      return;
    }
    super.burst(p);
  }

  // Expand in the view plane. Separate the hot core from the cooling edge.
  pixel(q, x, y, size, intensity, mat) {
    this.heat(
      q.x + x * this.rx + y * this.ux,
      q.y + y * this.uy,
      q.z + x * this.rz + y * this.uz,
      size,
      intensity,
      mat
    );
  }

  // One response for both deflects. A short white glint sits inside the
  // copper flash. Broken jets lead the spray, then loose sparks keep falling.
  sparkFan(q) {
    const t = q.age / q.life,
      h = 1 - t;
    if (!q.age) this.extra.shocks++;
    this.copperGlint(q);
    if (q.age < 0.105) {
      const flash = 1 - q.age / 0.105;
      this.pixel(q, 0, 0, 0.46 + 0.32 * flash, 1.58 * flash, steel);
      const n = this.low ? 4 : 8;
      for (let i = -n; i <= n; i++) {
        const x = i / n,
          w = 1 - abs(x);
        this.pixel(q, x * (1.28 - 0.43 * flash), x * 0.048, 0.16 + 0.16 * w, (0.56 + w * 1.38) * flash, steel);
      }
    }
    const n = this.low ? 7 : 14,
      run = 1 - h * h;
    for (let i = 0; i < n; i++) {
      const left = i % 3 === 1,
        seed = (i * 0.618) % 1;
      const a = (left ? 2.88 : 0.37) + 0.89 * sin(i * 2.4 + 2.8);
      const x = cos(a),
        y = sin(a),
        speed = 0.92 + seed * 0.84;
      const head = (0.47 + run * speed + 0.38 * seed) * (left ? 0.83 : 1);
      const count = this.low ? 3 : 4;
      for (let j = 0; j < count; j++) {
        const v = j / count,
          r = head - v * (0.16 + 0.36 * h) * speed;
        if (r < 0.13) break;
        this.pixel(q, r * x, r * y - 0.5 * t * t, (0.23 + 0.11 * h) * (1 - v * 0.44), (1.54 - 0.88 * v) * h, steel);
      }
      if (!q.age || (this.emit && i % 3 === 0 && t < 0.43)) {
        const dx = x * this.rx + y * this.ux,
          dz = x * this.rz + y * this.uz;
        this.fleck(
          q.x + dx * head,
          q.y + y * this.uy * head,
          q.z + dz * head,
          dx * speed * 4.6,
          y * this.uy * speed * 4.6 + 0.45,
          dz * speed * 4.6,
          i % 3 ? COPPER : GOLD,
          i % 4 ? "'" : '*',
          0.17 + 0.1 * seed,
          -21
        );
      }
    }
  }

  // Pin the two fifth strikes to the final direction of the blade. Their
  // small steel flakes skid off contact instead of rising in a red column.
  slamCut(q) {
    const t = q.age / q.life,
      h = 1 - t,
      u = ease(t);
    const dx = cos(q.cut),
      dy = sin(q.cut),
      n = this.low ? 12 : 28;
    for (let i = 0; i < n; i++) {
      const v = i / (n - 1),
        w = sin(v * PI);
      const r = 0.98 * u + 1.62 * (v - 0.67);
      const x = r * dx - 0.15 * w * dy,
        y = r * dy + 0.15 * w * dx;
      this.pixel(q, x, y, 0.18 + 0.24 * w, h * (0.52 + w), steel);
      if (!q.age && i % 2 === 1) {
        const speed = dx * 2 + (v - 0.5) * 7.8;
        this.fleck(
          q.x + x * this.rx + y * this.ux,
          q.y + y * this.uy,
          q.z + x * this.rz + y * this.uz,
          speed * this.rx,
          1 + w * 1.3,
          speed * this.rz,
          i % 3 ? PEARL : INK,
          '/',
          0.18 + 0.12 * w,
          -17
        );
      }
    }
  }

  // The blade keeps its original clock. Each bank opens at impact, curls
  // upwards at a different rate and breaks into coals as its heat decays.
  cinders(q, quake) {
    const t = q.age / q.life,
      h = 1 - t,
      spread = ease(min(1, q.age / 0.27));
    const n = this.low ? 8 : 24;
    for (let i = 0; i < n; i++) {
      const v = i / n,
        seed = (i * 0.618) % 1;
      const front = 0.2 + v * (1.28 + 2.55 * spread);
      const fade = saturate((h - 0.25 * seed) * 1.47);
      if (!fade) continue;
      for (let side = -1; side <= 1; side += 2) {
        const wave = sin(17 * v - 9 * t + side);
        const rise = t * (0.67 + 1.26 * seed + wave * 0.33);
        const x = side * (front + 0.22 * t * wave + t * seed);
        const y = (quake ? -0.46 : -0.23) + front * 0.24 - 1.65 * v * (1 - v) + rise;
        const s = 0.18 + 0.32 * fade,
          glow = (1.27 - v * 0.37) * fade * (this.quiet > 0 ? 0.48 : 1);
        this.pixel(q, x, y, s, glow, fire);
        if (!this.low && i % 2 && t > 0.12) {
          this.pixel(
            q,
            x + wave * 0.18,
            y + 0.19 + seed * 0.29,
            s * 0.81,
            glow * 0.65,
            t + seed * 0.23 > 0.72 ? smoke : fire
          );
        }
        if (this.emit && i % 5 === 1 && t > 0.17 && t < 0.73) {
          this.fleck(
            q.x + x * this.rx + y * this.ux,
            q.y + y * this.uy,
            q.z + x * this.rz + y * this.uz,
            side * this.rx * 1.1,
            1.6 + seed,
            side * this.rz * 1.1,
            t < 0.46 ? GOLD : COPPER,
            i % 2 ? "'" : '.',
            0.13 + h * 0.28,
            -4.6
          );
        }
      }
    }
  }

  contactArt(q) {
    if (this.blade) {
      if (q.kind === 'parry') return this.blade.deflect(q);
      if ((q.kind === 'hit' || q.kind === 'finish') && this.blade.hit(q)) return;
    }
    if (q.kind === 'parry' || q.kind === 'clash') return this.deflect(q);
    if (this.revision === 5 && q.kind === 'finish') {
      if (!q.age) {
        const p = this.game.player;
        q.slam = p.atk?.def?.name === 'slam';
        if (q.slam) {
          q.life = 0.21;
          q.cut = this.bladeAngle(p, this.edgeAngle ?? -0.4);
        }
      }
      if (q.slam) return this.slamCut(q);
    }
    if (q.kind === 'finish' || q.kind === 'break') return this.fracture(q);
    if (q.kind === 'hit') {
      if (!q.age) {
        const p = this.game.player,
          k = p.atk?.def?.name;
        q.move = /^(piercingGale|risingCrescent|horizonCleave|mountainSplitter|earthbreaker|oneBreath|cleave)$/.test(k)
          ? k
          : null;
        if (q.move) {
          q.life = q.move === 'oneBreath' ? 0.19 : 0.25;
          if (this.revision === 5 && (k === 'mountainSplitter' || k === 'earthbreaker')) {
            q.life = k === 'earthbreaker' ? 0.62 : 0.56;
          }
          if (this.refined) {
            if (q.move === 'horizonCleave') q.life = 0.115;
            if (q.move === 'oneBreath' || q.move === 'cleave') {
              q.cut = this.bladeAngle(p, this.edgeAngle ?? 0);
              q.life = 0.135;
            }
          }
          const x = sin(p.yaw),
            z = cos(p.yaw);
          q.forward = Math.atan2(x * this.ux + z * this.uz, x * this.rx + z * this.rz);
        }
      }
      if (this.refined && (q.move === 'oneBreath' || q.move === 'cleave')) return this.drawCut(q);
      if (q.move) return this.heavyArt(q);
      const u = q.age / q.life,
        t = 1 - u,
        a = this.edgeAngle ?? 0.48;
      const size = this.heavy ? 2.7 : 1.64;
      for (let i = 0; i < 2; i++) {
        this.slice(q, a + PI * i, 0.1 + u * size, size * (0.56 + 0.54 * ease(u)), 0.24, 0.32, t * 1.26, steel);
      }
      return;
    }
    super.contactArt(q);
  }

  // These accents exist only on a confirmed hit. Keep the silhouette specific
  // to the branch, even through the shared contact freeze, and leave a gap at
  // the centre so the point of contact remains visible.
  heavyArt(q) {
    const k = q.move,
      cool = this.revision === 5 && (k === 'mountainSplitter' || k === 'earthbreaker');
    const t = q.age / (cool ? 0.25 : q.life),
      u = ease(t),
      h = 1 - t;
    if (cool && t >= 1) return this.cinders(q, k === 'earthbreaker');
    const strength = h * (this.quiet > 0 ? 0.58 : 1.34);
    const gale = k === 'piercingGale',
      rising = k === 'risingCrescent';
    const fall = k === 'mountainSplitter',
      quake = k === 'earthbreaker';
    const draw = k === 'oneBreath',
      across = k === 'horizonCleave';
    const axis = gale
      ? q.forward
      : rising
        ? 1.02
        : fall
          ? -1.19
          : quake
            ? -PI * 0.5
            : draw
              ? 0.24
              : across
                ? 0.04
                : -0.33;
    const span = gale ? 4.4 : rising ? 3.1 : fall ? 3.6 : quake ? 2.1 : draw ? 5.1 : 3.85;
    const dx = cos(axis),
      dy = sin(axis),
      n = this.low ? 21 : 60;
    for (let i = 0; i < n && this.fuel; i++) {
      const v = (2 * i) / (n - 1) - 1,
        w = 1 - v * v;
      const r = span * v * (0.54 + 0.46 * u);
      if (abs(v) < t * 0.55) continue;
      const twist = v * 7.8 - t * 6;
      // Wind coils around the thrust. The rising half-moon sweeps up in
      // two nested arcs. The two downward blows shed hot stone beneath.
      const bend = gale
        ? 0.44 * w * sin(twist)
        : rising
          ? (v * v - 0.19) * 2.25
          : fall
            ? 0.45 * w
            : quake
              ? v * v * 0.3
              : (draw ? 0.05 : across ? -0.85 : 1.18) * (v * v - 0.2);
      const x = dx * r - dy * bend,
        y = dy * r + dx * bend;
      const width = (draw ? 0.19 : 0.28) + 0.24 * w;
      this.pixel(q, x, y, width, (0.66 + w * 0.74) * strength, steel);
      if (!this.low) {
        const s = gale ? bend * 2 : (0.22 + 0.72 * u) * w;
        if (this.refined && !fall && !quake) {
          if (i % 4 === 1 && this.emit && t < 0.66) {
            const X = x + s * dy,
              Y = y - s * dx;
            this.fleck(
              q.x + X * this.rx + Y * this.ux,
              q.y + Y * this.uy,
              q.z + X * this.rz + Y * this.uz,
              dx * this.rx,
              dy,
              dx * this.rz,
              INK,
              '/',
              0.068,
              -3
            );
          }
        } else this.pixel(q, x + s * dy, y - s * dx, width * 0.93, strength * w, fall || quake ? fire : aura);
      }
      if (this.emit && i % 4 === 0 && t < 0.45) {
        const launch = quake || fall ? 5.2 : 1.6;
        this.fleck(
          q.x + this.rx * x + this.ux * y,
          q.y + this.uy * y,
          q.z + this.rz * x + this.uz * y,
          x * this.rx * 1.75,
          y + launch,
          x * this.rz * 1.75,
          fall || quake ? GOLD : this.refined ? INK : i % 3 ? CYAN : VIOLET,
          i % 3 ? '/' : '*',
          0.21 + w * 0.09,
          quake || fall ? -17 : -6
        );
      }
    }
    if (cool) return this.cinders(q, quake);
    if (quake || fall) {
      for (const sign of [-1, 1]) {
        this.slice(q, sign > 0 ? 0.28 : PI - 0.28, t * 3.2, 1.4 + 2.6 * u, -sign * 1.36, 0.48, strength, fire);
      }
    }
  }

  // Round 03. Draw loose filings on two oblique paths, without connecting
  // lines or a screen tint. Gravity separates the cooler tips from the core.
  filings(q) {
    if (!q.age) this.extra.shocks++;
    if (q.age < 0.052) this.pixel(q, 0, 0, 0.32, 1.35 * (1 - q.age / 0.052), fire);
    if (q.age) return;
    const n = this.low ? 4 : 13;
    for (let i = 0; i < n; i++) {
      const a = (i % 2 ? 2.18 : 0.35) + 0.85 * sin(22.4 * i + 2.6);
      const v = 1.6 + 4.3 * ((i * 0.618) % 1),
        x = cos(a),
        y = sin(a);
      const dx = x * this.rx + y * this.ux,
        dz = x * this.rz + y * this.uz;
      const r = 0.13 + (i % 5) * 0.066;
      this.fleck(
        q.x + dx * r,
        q.y + y * this.uy * r,
        q.z + dz * r,
        dx * v,
        y * this.uy * v + 0.4,
        dz * v,
        i % 4 ? COPPER : GOLD,
        i % 3 ? "'" : '*',
        0.115 + (0.085 * (i % 4)) / 3,
        -19
      );
    }
  }

  // Keep the original shot at its true centre. A broken corona buckles
  // toward the direction of flight, with no continuous rear filament.
  corona(s) {
    const n = this.low ? 12 : 38,
      phase = s.age * 12 + s.seed;
    const scale = min(1, max(0.3, s.age * 9)) * (s.size || 1);
    for (let i = 0; i < n && this.fuel; i++) {
      const a = (TAU * i) / n,
        x = cos(a),
        y = sin(a);
      const ridge = abs(sin(a * 3 + phase));
      const r = (0.68 + 0.36 * ridge ** 5 + 0.08 * sin(a * 9 - phase)) * scale;
      const hot = this.quiet > 0 ? 0.5 : 1;
      this.pixel(s, x * r, y * r, 0.38, (0.34 + ridge * 0.68) * hot, aura);
      if (!this.low && ridge > 0.87) this.pixel(s, x * r * 0.63, y * r * 0.63, 0.24, hot, steel);
      if (i % 9 === 0 && this.emit) {
        const dx = x * this.rx + y * this.ux,
          dz = x * this.rz + y * this.uz;
        this.fleck(
          s.x + dx * r,
          s.y + y * this.uy * r,
          s.z + dz * r,
          dx * 3 + s.dx * 7,
          y * this.uy * 3,
          dz * 3 + s.dz * 7,
          GOLD,
          '*',
          0.08
        );
      }
    }
    this.extra.trails++;
  }

  // Signed direction of the drawn blade between poses in camera space.
  // The tip path is sampled before this frame enters the history buffer.
  bladeAngle(p, fallback) {
    if (!p.sweep || !this.countArc || this.lastSwing !== p.atk) return fallback;
    p.sweep.point(1, this.tip);
    const tail = this.arc[min(2, this.countArc - 1)];
    const x = this.tip.x - tail.x,
      y = this.tip.y - tail.y,
      z = this.tip.z - tail.z;
    const right = x * this.rx + z * this.rz,
      up = x * this.ux + y * this.uy + z * this.uz;
    const len2 = right * right + up * up;
    return len2 > 0.003 && len2 < 20 ? Math.atan2(up, right) : fallback;
  }

  // A thin travelling glint follows the measured stroke. The green edge
  // uses the sword's own palette and the existing glyph allowance.
  drawCut(q) {
    const t = q.age / q.life,
      end = 1 - t,
      draw = q.move === 'oneBreath';
    const reach = draw ? 2.85 : 2.15,
      dx = cos(q.cut),
      dy = sin(q.cut);
    const n = this.low ? 13 : 34;
    for (let i = 0; i < n && this.fuel; i++) {
      const u = i / (n - 1),
        r = (u - 0.58 + ease(t) * 0.49) * reach * 1.54;
      const x = dx * r,
        y = dy * r,
        k = end * sin(PI * u);
      this.pixel(q, x, y, 0.23 + 0.18 * k, k * 1.55, steel);
      if (this.emit && i % 3 === 1)
        this.fleck(
          q.x + this.rx * x + this.ux * y,
          q.y + this.uy * y,
          q.z + this.rz * x + this.uz * y,
          this.rx * dx * 2,
          dy + 0.42,
          this.rz * dx * 2,
          INK,
          '/',
          0.065,
          -3
        );
    }
  }

  copperGlint(q) {
    // Crisp steel dyed copper, using only a free tint slot. Telegraph
    // colors take precedence over this short pulse.
    const g = this.game,
      field = g.fx.fire;
    if (this.quiet <= 0 && field.tint && field._tintT?.every((v, i) => v <= 0 || field._tintId[i] === 4803)) {
      const pos = this.tip.set(q.x, q.y, q.z).project(g.camera);
      const rpx = (g.pipeline.height * g.camera.projectionMatrix.elements[5] * 1.55) / max(1, g.cameraRig.distance);
      field.tint(
        4803,
        (pos.x + 1) * g.pipeline.width * 0.5,
        (pos.y + 1) * g.pipeline.height * 0.5,
        rpx,
        rpx,
        AMBER_INK,
        1,
        0.28,
        0.043
      );
    }
  }

  deflect(q) {
    if (this.revision === 5 && q.kind === 'parry') return this.sparkFan(q);
    if (this.refined && q.kind === 'parry') return this.filings(q);
    const t = q.age / q.life,
      h = 1 - t,
      r = 0.26 + 1.65 * ease(t);
    if (!q.age) this.extra.shocks++;
    this.copperGlint(q);
    const n = this.low ? 19 : 53;
    this.pixel(q, 0, 0, 0.27 + h * 0.36, h * h * 1.85, fire);
    for (let i = 0; i < n && this.fuel; i++) {
      const a = (TAU * i) / n,
        x = cos(a),
        y = sin(a);
      const glint = abs(sin(a * 3 + 0.6));
      if (glint > t * 0.88) this.pixel(q, x * r, y * r * 0.92, 0.31 + h * 0.12, h * (0.62 + glint * 0.42), steel);
    }
    for (let i = 0; i < (this.low ? 5 : 14) && this.fuel; i++) {
      const a = 0.24 + i * 2.4,
        d = r * (0.8 + 0.2 * cos(i * 31)) + 0.46 * h;
      this.slice(q, a, d * (0.23 + 0.66 * t), d, 0, 0.28, 1.18 * h, steel);
      if (q.age === 0 || (this.emit && t < 0.32)) {
        const v = 4.8 + 3.2 * sin(i * 17),
          x = cos(a),
          y = sin(a);
        this.fleck(
          q.x + x * this.rx * d,
          q.y + y * this.uy * d,
          q.z + (x * this.rz + y * this.uz) * d,
          (x * this.rx + y * this.ux) * v,
          y * this.uy * v + 1,
          (x * this.rz + y * this.uz) * v,
          i % 3 ? COPPER : GOLD,
          i % 3 ? '/' : '*',
          0.17 + abs(x) * 0.11,
          -14
        );
      }
    }
  }

  fracture(q) {
    const t = q.age / q.life,
      h = 1 - t,
      u = ease(t);
    const ending = q.kind === 'finish';
    // The break spits short chips downward. The follow-through opens one
    // oblique seam, then two staggered fans peel off its vanishing tips.
    if (!q.age) {
      const p = this.game.player;
      const x = sin(p.yaw),
        z = cos(p.yaw);
      q.angle = Math.atan2(x * this.ux + z * this.uz, x * this.rx + z * this.rz) + 0.17;
    }
    const a = q.angle,
      len = 1.4 + u * 4.3;
    if (ending) {
      this.slice(q, a, t * len, len, 0, 0.43, 1.92 * h, steel);
      this.slice(q, a + PI, t * len * 0.45, len * 0.45, 0, 0.36, h, steel);
      for (let i = -1; i <= 1; i += 2) {
        this.slice(
          q,
          a + i * (0.12 + 0.46 * u),
          0.08 + t * len * 0.75,
          len * 0.85,
          -i * (1.4 + u),
          0.52,
          1.32 * h,
          fire
        );
      }
    }
    for (let i = 0; i < (this.low ? 6 : ending ? 12 : 21) && this.fuel; i++) {
      const b = ending ? a + sin(i * 132) * 1.36 : i * 2.39996;
      const r = 0.18 + (ending ? 4.7 : 2.3) * u * (0.64 + 0.34 * sin(i * 37));
      const x = r * cos(b),
        y = r * sin(b) - t * t * 1.1;
      this.pixel(q, x, y, 0.34 * (1 - t * 0.35), 1.5 * h, i % 3 ? fire : steel);
      if (this.emit && t < 0.38) {
        this.fleck(
          q.x + x * this.rx + y * this.ux,
          q.y + y * this.uy,
          q.z + x * this.rz + y * this.uz,
          this.rx * x * 1.8,
          3 + y,
          this.rz * x * 1.8,
          i % 2 ? GOLD : COPPER,
          i % 3 ? '/' : '7',
          0.32,
          -19
        );
      }
    }
  }

  // Three turbulent bands. Tongues bend up as the expanding front cools.
  // No white tube along the aim line. Cinders rise out of the orange body.
  fireJet(j) {
    const n = this.low ? 14 : 43;
    const reach = min(j.reach * 0.93, j.t * 44);
    this.extra.jets++;
    for (let i = 0; i < n && this.fuel; i++) {
      const t = (i + 1) / n,
        d = reach * t,
        a = d * 1.64 - j.t * 24;
      const r = j.width * d * (0.72 + 0.19 * sin(a * 0.47));
      const y = max(0.25, j.y - d * j.slope);
      for (let k = -1; k <= 1; k++) {
        const v = a + k * 2.5,
          wave = 0.5 + 0.5 * sin(v + 0.5 * cos(v * 2));
        const f = r * (k * 0.89 + 0.15 * sin(v * 0.82));
        const x = j.x + d * j.dx + j.dz * f,
          z = j.z + d * j.dz - j.dx * f;
        const h = y + t * (wave * wave * 2.35 + 0.2);
        this.heat(x, h, z, 0.68 + t * (0.71 + wave), j.power * (1.36 - 0.73 * t) * (0.65 + 0.6 * wave), fire);
        if (wave > 0.68 && !this.low) {
          this.heat(x - j.dx * t * 0.44, h + t * 0.85, z - j.dz * t * 0.44, 0.51 + t * 0.74, j.power * 0.59, fire);
          if (this.emit && k)
            this.fleck(
              x,
              h,
              z,
              j.dx * 4 + k * j.dz,
              3 + t * 5,
              j.dz * 4 - k * j.dx,
              i % 2 ? COPPER : GOLD,
              i % 2 ? '*' : ':',
              0.43,
              -4
            );
        }
      }
    }
  }

  shot(kind, s) {
    if (this.refined && kind === 'wake' && s?.attack === 'scatter') return;
    super.shot(kind, s);
  }

  trail(s, type, tint, mat, radius) {
    if (this.refined && this.game.level.id === 'ash' && s.attack === 'ashCrescent') return;
    if (this.refined && this.game.level.id === 'ring' && s.attack === 'scatter') return this.corona(s);
    const blade = type === 'crescent',
      sky = this.game.level.id === 'ring';
    if (!sky && !(blade && this.game.level.id === 'ash')) return super.trail(s, type, tint, mat, radius);
    const x = s.x,
      z = s.z,
      y = blade ? 0.62 : s.y;
    const track = this.paths.get(s),
      prev = track?.samples[track.head];
    const dx = x - prev?.x,
      dz = z - prev?.z,
      dist = Math.hypot(dx, dz);
    if (dist > 0.001 && dist < 3.45 && s.age > prev.age && this.clock - prev.clock <= 0.12) {
      const ax = dx / dist,
        az = dz / dist,
        n = this.low ? 7 : blade ? 29 : 17;
      const t = s.age * 19;
      const gain = (this.quiet > 0 ? 0.36 : 1) * saturate(s.age * 15);
      for (let i = 0; i < n && this.fuel; i++) {
        const u = (2 * i) / (n - 1) - 1,
          w = 1 - u * u;
        // Concave cutting face with a second, broken, receding ember edge.
        // The three suns each trail two ribbons behind their true leading edge.
        const a = u * PI + t;
        const off = blade ? u * radius * 1.3 : (0.33 + w * 0.25) * cos(a);
        const lift = blade ? 0.24 * u + 0.18 * w : (0.35 + 0.2 * w) * sin(a);
        const back = min(dist * 7, blade ? 0.21 + 1.32 * u * u : 0.75 + (1 - u) * 1.33);
        const px = x - ax * back + az * off,
          pz = z - az * back - ax * off;
        this.heat(
          px,
          y + lift,
          pz,
          0.29 + 0.24 * w,
          gain * (blade ? 0.64 + 0.83 * w : 0.37 + 0.39 * w),
          blade ? fire : aura
        );
        if (!this.low && (blade || i % 2 === 0)) {
          this.heat(
            px - ax * w * 0.52,
            y - lift * 0.78 + 0.26,
            pz - az * w * 0.52,
            0.33,
            gain * (blade ? 0.4 + 0.48 * w : 0.29 + 0.23 * w),
            blade ? steel : aura
          );
        }
        if (this.emit && !this.low && i % 5 === 0)
          this.fleck(px, y + lift, pz, az * u * 3, 1.4, -ax * u * 3, blade ? COPPER : GOLD, i % 2 ? '*' : '/', 0.19);
      }
    }
    const old = this.trailBudget;
    this.trailBudget = blade ? 31 : 26;
    super.trail(s, type, tint, mat, radius);
    this.trailBudget = old;
  }

  // A boss draws a wake only on released beats. Use the animated part if
  // available and a short, fading cut behind its travel. No new warning cue.
  cast(e) {
    const d = this.game.dragon,
      level = this.game.level.id,
      name = e?.name;
    if (!name || !d || name === 'blackTide' || name === 'fireball' || name === 'breath') return;
    if (level === 'code' && (spell.test(name) || /ironRain|twoThunders|unwriting|sentBack/i.test(name))) return;
    this.lastCast = d.brain?.act ?? d.brain?.action ?? d.move;
    if (this.revision >= 6 && this.signatures.release?.(e)) return;
    const q = this.wind[this.cursor++ % this.wind.length];
    q.name = name;
    q.shape = e.shape === 'kick' ? 4 : profile(name);
    q.power = e.weight === 'light' ? 0.8 : 1;
    q.life = q.shape === 1 ? 0.32 : 0.23;
    q.age = 0;
    q.yaw = d.yaw || 0;
    q.sign = this.cursor % 2 ? 1 : -1;
    q.x = d.position.x;
    q.z = d.position.z;
    q.y = d.position.y + (q.shape === 4 ? 0.68 : 1.18);
    if (level === 'cinderwood') {
      const pt = d.rig?.pt;
      const anchor = /tail/i.test(name)
        ? pt?.tail?.at?.(-1)
        : /claw|rake|swipe|stomp/i.test(name)
          ? pt?.arms?.[0]?.toe
          : pt?.mouth;
      if (anchor && finite(anchor.x + anchor.y + anchor.z)) {
        q.x = anchor.x;
        q.y = anchor.y;
        q.z = anchor.z;
      }
    }
    this.extra.casts++;
  }

  flourish(q) {
    const id = this.game.level.id,
      t = q.age / q.life;
    const k = ease(t),
      alpha = q.power * (1 - t) * (this.quiet > 0 ? 0.28 : 1);
    const dx = sin(q.yaw),
      dz = cos(q.yaw),
      n = this.low ? 9 : 30;
    const [mat, color] = this.palette;
    const grove = id === 'grove',
      mill = id === 'interchange',
      fox = id === 'fox';
    const saint = id === 'foundry',
      lord = id === 'starless',
      veil = id === 'veil';
    for (let i = 0; i < n && this.fuel; i++) {
      const u = i / n,
        v = 2 * u - 1,
        w = 1 - v * v;
      let a, r, up, side, forward;
      if (q.shape === 1) {
        // A falling stroke drags two banks of chips down with it.
        side = (i % 2 ? -1 : 1) * (0.09 + 0.61 * u * k);
        forward = 0.5 + 1.36 * (1 - u) * k;
        up = (u - k) * 1.75 + 0.23 * w;
      } else if (q.shape === 2) {
        side = sin(u * 7 + k * 3) * (0.14 + 0.21 * u);
        forward = 0.21 + (1 - u) * (0.84 + k * 1.26);
        up = cos(u * 7 + k * 3) * u * 0.32;
      } else if (q.shape === 3) {
        a = u * TAU + k * 1.45;
        r = (0.48 + 0.92 * k) * (fox ? 0.5 + 0.48 * ((u * 3) % 1) : lord ? 0.83 + 0.16 * cos(a * 5) : 1);
        side = cos(a) * r;
        up = sin(a) * r;
        forward = 0.52 + 0.35 * sin(a * 2) + k * 0.42;
      } else {
        a = (v * 1.14 + (k - 0.5) * 1.1) * q.sign;
        r = (q.shape === 4 ? 1.24 : 1.66) + k * 0.39;
        side = sin(a) * r;
        forward = cos(a) * r;
        up = grove ? 0.18 * v : q.shape === 4 ? 0.61 * w : 0.56 * v;
      }
      const x = q.x + dx * forward + dz * side,
        z = q.z + dz * forward - dx * side;
      const y = max(0.12, q.y + up);
      const hot = alpha * (0.32 + 0.7 * w);
      this.heat(x, y, z, mill ? 0.56 : grove ? 0.27 : 0.4, hot, mat);
      if (!this.low && i % 2 === 0) {
        const offset = veil ? 0.45 : saint ? 0.34 : 0.18;
        this.heat(
          x - offset * dx,
          y + (saint ? 0.36 * v : -offset * w),
          z - offset * dz,
          0.29,
          hot * 0.69,
          grove || lord || fox || veil ? mat : steel
        );
      }
      if (this.emit && i % (mill ? 3 : 5) === 0) {
        this.fleck(
          x,
          y,
          z,
          dz * v * 3,
          1.2 + 2 * w,
          -dx * v * 3,
          color,
          saint ? '+' : fox || grove ? '/' : mill ? '7' : '*',
          grove ? 0.44 : 0.25,
          mill ? -18 : grove ? -3 : -8
        );
      }
    }
  }

  // Sample the actual blade path. The spine and the colder broken reflection
  // trail the tip, ending immediately at discontinuities or a new combo link.
  sword() {
    if (this.blade?.trace(this.game.player)) {
      this.countArc = 0;
      return;
    }
    const p = this.game.player,
      a = p.atk;
    const def = a?.def,
      thrusting = def && (def.kind === 'thrust' || def.name === 'stab' || def.name === 'piercingGale');
    const sweep = p.sweep;
    if (
      !def ||
      !sweep ||
      (this.revision === 5 && def.name === 'horizonCleave') ||
      !(p.state === 'attack' || p.state === 'heavy') ||
      a.t < def.windup * 0.57 ||
      a.t > def.windup + def.active + 0.17
    ) {
      this.countArc = 0;
      return;
    }
    if (this.lastSwing !== a) {
      this.lastSwing = a;
      if (this.refined) this.edgeAngle = undefined;
      this.countArc = 0;
      this.heavy = !!def.heavy;
    }
    sweep.point(1, this.tip);
    const tip = this.tip;
    if (!finite(tip.x + tip.y + tip.z)) return;
    const old = this.arc[0];
    if (this.countArc && (old.x - tip.x) ** 2 + (old.z - tip.z) ** 2 > 20) this.countArc = 0;
    const newest = this.arc[7];
    for (let i = 7; i > 0; i--) this.arc[i] = this.arc[i - 1];
    this.arc[0] = newest;
    newest.x = tip.x;
    newest.y = tip.y;
    newest.z = tip.z;
    newest.time = this.clock;
    this.countArc = min(this.countArc + 1, 8);
    const life = this.refined && def.name === 'horizonCleave' ? 0.064 : this.heavy ? 0.148 : 0.093,
      budget = max(0, this.fuel - (this.low ? 12 : 70));
    const reach = 1 - saturate((a.t - def.windup - def.active) / 0.17);
    for (let i = 1; i < this.countArc && this.fuel > budget; i++) {
      const head = this.arc[i - 1],
        tail = this.arc[i];
      const t = (this.clock - head.time) / life;
      if (t >= 1) break;
      const dx = head.x - tail.x,
        dy = head.y - tail.y,
        dz = head.z - tail.z;
      const l = Math.hypot(dx, dy, dz);
      if (l < 0.028) continue;
      if (i === 1) this.edgeAngle = Math.atan2(dx * this.ux + dy * this.uy + dz * this.uz, dx * this.rx + dz * this.rz);
      const n = min(20, Math.ceil(l / (this.low ? 0.34 : 0.16)));
      this.extra.edges++;
      for (let j = 0; j < n && this.fuel > budget; j++) {
        const u = j / n,
          h = reach * (1 - t) * (1 - 0.26 * u);
        const x = head.x - dx * u,
          y = head.y - dy * u,
          z = head.z - dz * u;
        this.heat(x, y, z, this.heavy ? 0.52 : 0.34, h, steel);
        if (this.refined && this.heavy) {
          if (this.emit && j % 3 === 1 && t < 0.73) this.fleck(x, y, z, 0, 0.45, 0, INK, '/', 0.058, -2);
        } else if (!this.low && this.fuel > budget) {
          const width = thrusting ? 0.13 : this.heavy ? 0.29 : 0.18;
          this.heat(
            x + (p.position.x - x) * width,
            y + (1.14 - y) * width,
            z + (p.position.z - z) * width,
            0.31,
            h * 0.74,
            this.heavy ? aura : steel
          );
        }
        if (!j && i === 1 && this.emit)
          this.fleck(
            x,
            y,
            z,
            -dx * 0.8,
            1.7,
            -dz * 0.8,
            thrusting ? GOLD : this.heavy ? (this.refined ? INK : VIOLET) : CYAN,
            '/',
            0.22
          );
      }
    }
  }

  aurora(b) {
    if (this.revision >= 6 && this.game.level.id === 'city') return;
    super.aurora(b);
  }

  ground(p) {
    if (this.blade && this.game.player.atk?.def?.kind === 'slam' && (p.kind === 'ground' || p.kind === 'finish'))
      return;
    super.ground(p);
  }

  flights() {
    this.blade?.landing();
    this.signatures?.update();
    super.flights();
    // The fitted Wild Forks pass owns the moving sword.
    for (const q of this.wind)
      if (q.life > 0) {
        if (this.fuel) this.flourish(q);
      }
  }

  update(dt) {
    const d = this.game.dragon;
    const a = d?.brain?.act ?? d?.brain?.action ?? d?.move;
    // Some scripted and ranged releases have no accompanying attack sound.
    // Wait until the first real beat has passed its timing cue.
    if (
      dt > 0 &&
      a?.name &&
      a !== this.lastCast &&
      !a.def?.transition &&
      !/^(ashCrescent|spiritShot|scatter|blackTide|fireball|breath)$/.test(a.name) &&
      (a.beats?.some(b => !b.feint && b.flashed && a.t >= b.impact) ||
        (!a.beats?.length && a.t > 0.24 && this.game.level.id !== 'cinderwood'))
    )
      this.cast(a);
    super.update(dt);
    if (!(dt > 0)) return;
    for (const q of this.wind)
      if (q.life > 0) {
        q.age += dt;
        if (q.age >= q.life) q.life = 0;
      }
  }
}
