import { FIRE_KIND } from '../render/firePalettes.js';

// ADR-combat-ink. The world reuses its event records. Copy just the
// contact and direction on landing. The fight never reads these samples.
const { fire, smoke, steel, void: energy } = FIRE_KIND;
const { sin, cos, min, max, abs } = Math;
const COPPER = [5, 1.36, 0.19],
  LIME = [0.47, 1.3, 0.21],
  GLASS = [2.5, 1.4, 4.8];
const CRASH = 1,
  POUR = 2,
  RISE = 3,
  FALL = 4;

const ARC = 5,
  GALE = 6;
const ASH = [1.12, 1.04, 0.92],
  SLAG = [0.78, 0.54, 0.32];

const SURFACES = {
  ash: 'flagVolley',
  fox: 'buryingLeaves',
  grove: 'lateRain',
  city: 'throughTower',
  veil: 'roadItself',
  interchange: 'charge',
  code: 'unwriting',
  ring: 'tileKick',
  cinderwood: 'hurl',
};
const DUST = 7,
  CHALK = [0.84, 0.78, 0.68],
  WINDOW = [1.35, 2.15, 2.75];

export class AstraArena {
  constructor(astra) {
    this.a = astra;
    this.current = astra.revision >= 6;
    const { events, level } = astra.game;
    const id = level.id;
    this.stats = astra.extra.arena = {
      contacts: 0,
      bolts: 0,
      gales: 0,
      crashes: 0,
      pours: 0,
      phases: 0,
      deaths: 0,
      active: 0,
      frames: 0,
      heat: 0,
      letters: 0,
    };
    this.jobs = Array.from({ length: 5 }, () => ({ kind: 0 }));
    this.cursor = 0;
    if (id === 'code' && !this.current) return;
    if (id === 'starless' || id === 'foundry' || id === 'grove')
      events.on('world:impact', e => {
        if (e?.kind !== 'crash' || e.by !== 'boss' || !Number.isFinite(e.x + e.z)) return;
        const b = astra.game.world?.destructibles?.list?.[e.id];
        const q = this.start(CRASH, e.x, e.z);
        const n = Math.hypot(b?.dx, b?.dz);
        q.dx = n > 0 ? b.dx / n : 0;
        q.dz = n > 0 ? b.dz / n : 1;
        q.width = min(2.55, max(0.8, (b?.h || 2) * 0.46));
        q.wood = e.mat === 'wood';
        q.glass = id === 'starless';
        this.stats.crashes++;
      });
    if (id === 'foundry')
      events.on('combat:tell', e => {
        if (e?.attack !== 'molten' || e.source !== 'dragon') return;
        const pools = astra.game.world?.forest?.foundry?.molten?.pools;
        if (!pools) return;
        for (const p of pools) {
          if (!p.alive || p.why !== 'boss' || p.x !== e.x || p.z !== e.z) continue;
          const q = this.start(POUR, e.x, e.z);
          q.pool = p;
          q.id = p.id;
          q.at = p.t + e.impactIn;
          q.width = min(2.2, p.r);
          this.stats.pours++;
          break;
        }
      });
    // Arm only during the selected move. An actual hit on a world piece
    // decides the origin, height and material. Repeated chips share a budget.
    if (this.current && SURFACES[id]) {
      this.until = this.again = -1;
      events.on('combat:tell', e => {
        if (e?.attack === SURFACES[id]) this.until = astra.clock + 4.25;
      });
      events.on('world:impact', e => {
        if (astra.clock > this.until || astra.clock < this.again || e?.by !== 'boss' || !Number.isFinite(e.x + e.z))
          return;
        if (
          e.kind !== 'topple' &&
          e.kind !== 'break' &&
          e.kind !== 'throw' &&
          e.kind !== 'crash' &&
          !(e.kind === 'chip' && (id === 'fox' || id === 'code'))
        )
          return;
        // The existing landing handler covers a full tree in the grove.
        if (e.kind === 'crash' && id === 'grove') return;
        this.again = astra.clock + 0.09;
        const q = this.start(DUST, e.x, e.z);
        const b = astra.game.world?.destructibles?.list?.[e.id];
        const d = astra.game.dragon,
          yaw = d?.yaw ?? 0;
        const n = Math.hypot(b?.dx, b?.dz);
        q.dx = n > 0 ? b.dx / n : sin(yaw);
        q.dz = n > 0 ? b.dz / n : cos(yaw);
        q.y = max(0.12, min(id === 'city' || id === 'code' ? 3.5 : 1.1, e.y || 0.16));
        q.raised = e.kind === 'throw' || e.kind === 'topple';
        q.metal = e.mat === 'metal';
        this.stats.contacts++;
      });
    }
    const turn = () => this.change(RISE);
    for (let n = 2; n <= 4; n++) events.on('dragon:phase' + n, turn);
    events.on('dragon:death', () => this.change(FALL));
    events.on('game:retry', () => {
      this.cursor = this.stats.active = 0;
      this.until = this.again = -1;
      for (const q of this.jobs) {
        q.kind = 0;
        q.pool = null;
      }
    });
  }

  start(kind, x, z) {
    const q = this.jobs[kind >= RISE && kind !== DUST ? 4 : this.cursor++ % 4];
    q.kind = kind;
    q.x = x;
    q.z = z;
    q.born = this.a.clock;
    q.pool = null;
    this.stats.active = 1;
    return q;
  }

  change(kind) {
    const d = this.a.game.dragon,
      p = d?.position;
    if (!p || !Number.isFinite(p.x + p.y + p.z)) return;
    const q = this.start(kind, p.x, p.z);
    q.y = p.y;
    if (this.a.revision >= 7 && kind === FALL && this.a.game.level.id === 'veil') {
      const shell = d.fx?._shell?.(d);
      q.cx = shell?.ok ? shell.x : p.x;
      q.cy = shell?.ok ? shell.y : p.y + 1.1;
      q.cz = shell?.ok ? shell.z : p.z;
      q.sx = shell?.ok ? shell.rx : 0.97;
      q.sy = shell?.ok ? shell.hu : 1.16;
    }
    q.width = this.a.game.level.id === 'cinderwood' ? 2.8 : 1.2;
    if (kind === FALL) this.stats.deaths++;
    else this.stats.phases++;
  }

  // These two calls replace the authored one-shot effects at the cast beat.
  // Copy endpoints because the pose and the falling piece are both reusable.
  arc(h, piece) {
    const q = this.start(ARC, h.x, h.z);
    q.y = h.y;
    q.dx = piece.x - h.x;
    q.dz = piece.z - h.z;
    q.dy = min(piece.h, 4) * 0.8 - h.y;
    this.stats.bolts++;
  }

  gale(x, z, angle) {
    const q = this.start(GALE, x, z);
    q.dx = cos(angle);
    q.dz = sin(angle);
    this.stats.gales++;
  }

  // A close, staggered set of tongues. The warm core stays behind the
  // shoulders, with independent heights and no mirrored spokes.
  thunder(q, t, strength, limit, keep) {
    const a = this.a,
      p = a.game.dragon.position,
      n = a.low ? 4 : 9,
      levels = a.low ? 2 : 4;
    const glow = strength * min(1, t * 10) * (1.48 - 0.36 * t);
    for (let i = 0; i < n && a.fuel > limit; i++) {
      const u = (i + 0.5) / n,
        x = u * 2 - 1;
      const phase = 5.37 * i - 13 * t;
      const high = (1.68 - 0.56 * x * x) * (0.84 + 0.2 * sin(phase) + 0.1 * cos(phase * 2.2));
      for (let j = 0; j < levels && a.fuel > limit; j++) {
        const f = (j + 0.31) / levels;
        const side = x * (1.05 - 0.21 * f) + 0.14 * f * sin(phase + 2.4 * f);
        const depth = 0.12 + 0.53 * (1 - x * x) - (j === 0 ? 1.35 : 0);
        const px = p.x + a.rx * side + a.rz * depth;
        const pz = p.z + a.rz * side - a.rx * depth;
        const py = p.y + 0.17 + high * f;
        const hot = glow * (1.18 - 0.56 * f) * (0.94 + 0.16 * sin(phase + f));
        a.heat(px, py, pz, (a.low ? 0.94 : 0.68) - 0.27 * f, hot, j <= 1 || i % 3 !== 1 ? fire : energy);
        if (j === levels - 1 && i % 4 === 1 && a.emit && !a.quiet && a.bits > keep && t < 0.64)
          a.fleck(px, py, pz, 0.26 * x, 1.34, 0.1, a.palette[1], '.', 0.27, -0.4);
      }
    }
  }

  // The last hot seam runs along his actual blade. A narrow plume behind
  // the hilt goes from copper to white ash and gutters out in place.
  temper(q, t, strength, limit) {
    const a = this.a,
      d = a.game.dragon,
      h = d._hilt,
      tip = d._tip;
    if (!h || !tip || !Number.isFinite(h.x + h.y + h.z + tip.x + tip.y + tip.z)) return;
    const n = a.low ? 4 : 16,
      glow = strength * min(1, 12 * t);
    for (let i = 0; i < n && a.fuel > limit; i++) {
      const u = i / (n - 1),
        flame = max(0, 1 - abs(t * 3.8 - 0.16 - u) * 1.8);
      const x = h.x + (tip.x - h.x) * u,
        z = h.z + (tip.z - h.z) * u;
      const y = h.y + (tip.y - h.y) * u;
      const light = glow * (0.28 + 1.62 * flame);
      a.heat(x, y, z, 0.35 + 0.19 * flame, light, u > t * 3 ? fire : steel);
      if (a.fuel <= limit) break;
      const width = sin(5.18 * i) * (0.21 + 0.29 * u);
      const base = 0.46 + 0.36 * t;
      const hot = glow * (0.6 + 0.39 * cos(u * 8 - t * 13));
      a.heat(
        q.x + a.rx * width + a.rz * base,
        0.2 + u * 2.16,
        q.z + a.rz * width - a.rx * base,
        0.69 - 0.24 * u,
        hot,
        t > 0.35 + 0.17 * u ? smoke : fire
      );
    }
  }

  // Freeze the shell on its final standing pose. The edges separate from
  // the crown downwards and lose their light at slightly different times.
  unbind(q, t, strength, limit, keep) {
    const a = this.a,
      n = a.low ? 8 : 36;
    const glow = strength * min(1, t * 14);
    for (let i = 0; i < n && a.fuel > limit; i++) {
      const angle = ((i + 0.5) * 6.283185) / n;
      const cx = cos(angle),
        cy = sin(angle),
        jitter = sin(i * 7.63);
      const loss = max(0, (t - 0.11 - 0.2 * (1 - cy) - 0.078 * jitter) * 2.44);
      if (loss >= 1) continue;
      const sx = q.sx * cx * (1 + 0.1 * loss * jitter);
      const sy = q.sy * cy - 1.12 * loss * loss;
      const x = q.cx + sx * a.rx + sy * a.ux;
      const y = q.cy + sy * a.uy;
      const z = q.cz + sx * a.rz + sy * a.uz;
      const edge = 1 - loss;
      a.heat(
        x,
        y,
        z,
        (a.low ? 0.67 : 0.44) * (0.52 + 0.48 * edge),
        glow * edge * (1.28 + 0.32 * jitter),
        i % 5 === 0 ? steel : energy
      );
      if (loss > 0 && loss < 0.18 && a.emit && a.bits > keep && !a.quiet && i % 3 === 0)
        a.fleck(x, y, z, cx * 0.24, -0.2, 0.12 * jitter, a.palette[1], ':', 0.3, -4.1);
    }
  }

  // Describe each change of form with two paths. The pairs start at
  // the actor's footprint. Defeat breaks the paths into falling pieces.
  // Both the full and reduced versions cover the two sides evenly.
  mantle(q, t, strength, limit, keep) {
    const a = this.a,
      id = a.game.level.id;
    const phase = a.game.dragon?.phase ?? 1,
      end = q.kind === FALL;
    const later = phase >= 3,
      n = a.low ? 4 : 18;
    const spread = 1 - (1 - t) ** 3,
      lift = min(1, 5 * t);
    const power = strength * min(1, 7 * t) * (1.14 + 0.3 * sin(t * 6.28));
    const tint = id === 'grove' ? LIME : a.palette[1];
    for (let i = 0; i < n * 2 && a.fuel > limit; i++) {
      const side = i % 2 ? -1 : 1,
        u = ((i >> 1) + 0.5) / n;
      const k = abs(sin(i * 17.11 + 0.38));
      const fall = end ? min(1, t * (1.04 + 0.45 * k)) : 0;
      const open = end ? 0.57 + 0.43 * fall : spread;
      let x,
        y,
        z,
        size = 0.48,
        hot = 0.72 + 0.34 * k,
        kind = a.palette[0],
        mark = '/';
      switch (id) {
        case 'starless': {
          // Rising shards, then a crossed pair behind the fourth form.
          const step = (i >> 1) % 3;
          x = side * (0.55 + (phase === 4 ? 2.8 * u - 0.96 : 1.76 * u)) * open;
          y = (0.14 + (later ? 4.1 : 2.9) * u + 0.48 * step) * lift;
          z = -0.68 - sin(4 * u) * open;
          if (step === 0) {
            kind = steel;
            size = 0.29;
          }
          if (end) x += side * (k - 0.3) * fall * 1.45;
          break;
        }
        case 'fox': {
          // The two tails swing outward and curl back at their tips.
          const v = u * (later ? 4.2 : 3.4) + 0.7 * spread;
          x = side * (0.52 + 1.84 * sin(v * 0.76)) * open;
          z = cos(v) * (0.55 + open);
          y = (0.15 + u * (later ? 3.6 : 2.6) + 0.28 * sin(6 * u + t * 4)) * lift;
          if (end) x += 1.4 * fall * sin(3 * u + 5 * t);
          mark = ',';
          break;
        }
        case 'grove': {
          // A diagonal gust carries leaf fragments past the draw.
          x = (u * 5.4 - 2.7) * open + 1.45 * t + 0.34 * side * k;
          y = (0.16 + (later ? 3.5 : 2.3) * u + 0.53 * sin(5 * u + 6 * t + side)) * lift;
          z = side * (0.23 + 0.83 * sin(u * 5 + t * 7));
          size = i % 3 ? 0.32 : 0.61;
          if (i % 3 === 0) kind = smoke;
          if (end) x += fall * 2.4;
          break;
        }
        case 'city':
          // A pair of lit rails shrinks to a single guttering bar.
          x = side * (end ? 1.92 * u * (1 - fall * 0.55) : (0.63 + (later ? 1.85 : 0.84) * u) * open);
          y = end ? 1.58 + 0.13 * k : (0.18 + 3.76 * u) * lift;
          z = -0.48 - (later ? 1.7 : 0.64) * u * open;
          kind = i % 7 === 0 ? steel : fire;
          size = 0.37;
          mark = '-';
          break;
        case 'veil': {
          // Opposing strands separate as the crossing opens.
          const turn = u * (later ? 5.8 : 4.2) + open * 3.9;
          x = side * cos(turn) * (0.64 + open * 1.36);
          z = side * sin(turn) * (0.64 + open * 1.36);
          y = 0.12 + u * (later ? 4.4 : 3.1) * lift;
          if (end) z += fall * (k - 0.5) * 2;
          break;
        }
        case 'foundry':
          // Three stepped channels release as the shell opens.
          x = side * (0.62 + 0.54 * ((i >> 1) % 3) + 0.74 * u) * open;
          y = (0.1 + (1.65 + 0.72 * phase) * u) * lift;
          z = -0.56 + 1.23 * k * t;
          if (end) x += side * fall * fall * (0.54 + 2 * u);
          mark = '=';
          break;
        case 'interchange':
          x = side * (1.02 + (later ? 2.91 : 1.65) * u) * open;
          z = (end ? 3.5 : -2.82) * u * open;
          y = (end ? 2.5 * (1 - u) : later ? 0.23 + u * 3.1 : 0.29 + 0.7 * sin(3.14 * u)) * lift;
          kind = i % 4 < 2 ? steel : fire;
          mark = '=';
          break;
        case 'code':
          // Falling rows are offset so that entire columns never blink out.
          x = side * (0.69 + ((i >> 1) % 3) * 0.58) * open;
          z = -0.48 + ((i >> 1) % 3) * 0.41;
          y = (0.14 + (later ? 4.54 : 3.3) * u + k * 0.36) * lift;
          size = 0.37;
          mark = i % 3 ? '1' : '0';
          break;
        case 'ring': {
          const v = u * 2.56 + 0.4;
          x = side * (later ? 0.87 + 1.1 * u + (k - 0.5) * 0.62 : 2.12 * sin(v)) * open;
          y = (later ? u * 4.76 : 1.85 - 1.74 * cos(v)) * lift;
          z = -0.48 - 0.78 * u;
          if (later && i % 4 < 2) kind = steel;
          if (end) x *= 1 - fall * 0.76;
          mark = '+';
          break;
        }
        case 'cinderwood':
          x = side * (0.78 + 4.7 * u) * open;
          y = (0.15 + (later ? 3.4 : 2.1) * sin(u * 3.11) + 0.66 * k) * lift;
          z = 1.84 + 2.6 * sin(u * 3.14) * open;
          if (end) z += fall * 1.1;
          size = 0.85;
          mark = '*';
          break;
        default:
          return;
      }
      if (end) {
        y = max(0.07, (y + 0.36) * (1 - fall * fall));
        z += 1.27 * fall;
        hot *= 1.24 - 0.52 * fall;
      }
      const px = q.x + x * a.rx - z * a.rz,
        pz = q.z + x * a.rz + z * a.rx;
      const py = q.y + max(0.09, y);
      a.heat(px, py, pz, size * (0.91 + k * 0.25), hot * power, kind);
      if (a.emit && a.bits > keep && !a.quiet && i % 7 === 0 && t > 0.1 && t < 0.78)
        a.fleck(
          px,
          py,
          pz,
          id === 'grove' ? 3.4 : side * 0.93,
          end ? -0.74 : 1.15,
          k - 0.5,
          tint,
          mark,
          end ? 0.38 : 0.44,
          end ? -4 : -1.3,
          id === 'grove'
        );
    }
  }

  // No new render targets or per-frame allocations. Same shared limits as
  // round 04. Render the oldest falling debris only with budget left over.
  draw(q, t, strength, limit, keep) {
    const a = this.a,
      id = a.game.level.id;
    const fade = 1 - t,
      sweep = 1 - fade * fade;
    const small = a.low;
    if (a.revision >= 7) {
      if (q.kind === GALE) return this.temper(q, t, strength, limit);
      if (q.kind === RISE && id === 'ring' && a.game.dragon.phase === 3)
        return this.thunder(q, t, strength, limit, keep);
      if (q.kind === FALL && id === 'veil') return this.unbind(q, t, strength, limit, keep);
    }
    if (q.kind === DUST) {
      const leafy = id === 'grove' || id === 'fox',
        code = id === 'code',
        road = id === 'interchange';
      const smoky = id === 'ash' || id === 'cinderwood';
      const letters = code ? '01' : leafy ? ',/' : road ? '-=' : id === 'city' ? '/|' : '.,';
      const hue = leafy ? LIME : id === 'city' ? WINDOW : road ? COPPER : smoky ? CHALK : a.palette[1];
      const kind = id === 'veil' ? energy : road ? fire : smoky || leafy ? smoke : steel;
      const count = small ? 6 : 15;
      const fall = t * t;
      for (let i = 0; i < count && a.fuel > limit; i++) {
        const u = (i + 0.5) / count,
          k = sin(i * 9.81 + 1.2);
        const reach = (q.raised ? 1.3 : 0.76) * (0.07 + u * sweep) * (road ? 2 : 1);
        const drift = (u - 0.5) * (0.36 + 1.68 * sweep) + 0.23 * k;
        const x = q.x + q.dx * reach + q.dz * drift;
        const z = q.z + q.dz * reach - q.dx * drift;
        const lift = code || leafy ? 1.8 : road ? 0.24 : q.metal ? 0.51 : 0.71;
        const y = max(0.13, q.y * (1 - fall) + lift * (1 + k * 0.5) * sin(3.14 * t));
        a.heat(x, y, z, (road ? 0.27 : 0.49) + u * 0.13, strength * (0.36 + 0.21 * k), kind);
        if (a.emit && a.bits > keep && !a.quiet && t < 0.53 && i % 6 === 1) {
          const v = road ? 4.2 : 1.3;
          a.fleck(
            x,
            y,
            z,
            q.dx * v,
            lift * (0.47 + k * 0.4),
            q.dz * v,
            hue,
            letters,
            leafy || code ? 0.47 : 0.29,
            leafy ? -2.6 : -5,
            smoky || leafy
          );
        }
      }
      return;
    }
    if (q.kind === ARC) {
      // Leader from the hand to the shard, then a return stroke along the
      // same kinks. Split short streamers from the spine at fixed joints.
      const n = small ? 8 : 26;
      const front = min(1, t * 6);
      const flash = 0.7 + 0.9 * max(0, 1 - abs(t - 0.26) * 7);
      for (let i = 0; i < n && a.fuel > limit; i++) {
        const u = i / (n - 1);
        if (u > front) break;
        const k = sin(u * 3.14159);
        const bend = k * (0.62 * sin(u * 13) + 0.31 * sin(u * 37));
        const x = q.x + q.dx * u + a.rx * bend;
        const y = q.y + q.dy * u + k * (0.72 + 0.49 * sin(u * 21));
        const z = q.z + q.dz * u + a.rz * bend;
        const peak = flash * strength * (1 + max(0, 1 - abs(u - (1.5 - 2.8 * t)) * 8));
        a.heat(x, y, z, small ? 0.85 : 0.56, peak * 1.45, i % 5 === 0 ? steel : energy);
        if (!small && (i === 7 || i === 17) && t < 0.68) {
          const sign = i === 7 ? 1 : -1;
          for (let j = 1; j <= 5 && a.fuel > limit; j++) {
            const v = j / 5,
              dx = sign * (1.31 * v + 0.17 * sin(j * 2));
            a.heat(
              x + a.rx * dx,
              y + sign * (v * 1.48 + 0.13 * sin(j * 4)),
              z + a.rz * dx,
              0.48 - v * 0.16,
              peak * (1.08 - 0.65 * v),
              energy
            );
          }
        }
      }
      return;
    }
    const end = q.kind === FALL,
      life = end || q.kind === RISE;
    if (life && id !== 'ash') return this.mantle(q, t, strength, limit, keep);
    const n = small ? 8 : life || q.kind === GALE ? 36 : 17;
    const phase = a.game.dragon?.phase ?? 1;
    const ash = id === 'ash',
      iron = id === 'foundry' || id === 'interchange';
    const warm = id === 'cinderwood',
      breeze = id === 'grove' || id === 'fox';
    const tint = ash ? ASH : id === 'grove' ? LIME : a.palette[1];
    const glyph = ash ? ',.' : iron ? '=:' : warm ? '*+' : id === 'code' ? '01' : breeze ? '/,' : ':;';
    const rise = min(1, 4 * t);
    for (let i = 0; i < n && a.fuel > limit; i++) {
      const u = (i + 0.5) / n,
        side = i % 2 ? -1 : 1;
      const k = abs(sin(i * 15.4 + 0.7));
      const emit = a.emit && a.bits > keep && !a.quiet && i % 7 === 0;
      if (q.kind === GALE) {
        // Two torn crests swept downwind, both rooted at the actual
        // shock. The trailing lip folds over and falls back to the yard.
        const angle = side * (u * 2.63 + 0.19 * sweep);
        const f = cos(angle),
          r = sin(angle);
        const reach = 0.34 + 6.2 * sweep * (1 - 0.27 * u);
        const along = f * reach + 2.9 * t * t;
        const off = r * reach;
        const x = q.x + q.dx * along + q.dz * off;
        const z = q.z + q.dz * along - q.dx * off;
        const y = 0.14 + 3.7 * t * fade * (0.68 + 0.34 * sin(u * 19 + t * 6));
        a.heat(x, y, z, 0.61 + 0.58 * t, strength * (0.52 + 0.46 * k), i % 6 === 0 ? steel : smoke);
        if (emit && t < 0.69) a.fleck(x, y, z, 4 * q.dx, k, 4 * q.dz, ASH, ',.', 0.46, -4, true);
      } else if (life) {
        // Lift from the footprint, or shed from shoulder height as the
        // body folds. The fall settles into a single drift, never a burst.
        const width = warm ? 2.85 : id === 'interchange' ? 1.95 : 1;
        const turn = u * 5.9 + sweep * (breeze ? 3.4 : 1.6) + phase * 0.64;
        const travel = end ? min(1, t * (1.14 + 0.33 * k)) : sweep;
        const radius = width * (end ? 0.36 + 0.79 * travel : 0.31 + 0.83 * sweep);
        const arc = iron ? side * (0.54 + 0.64 * u) : cos(turn);
        const drift = (end ? travel * travel : sweep) * (ash || breeze ? 1.34 : 0.33);
        const x = q.x + radius * arc + drift;
        const z = q.z + radius * sin(turn) + drift * 0.39;
        const h = end
          ? (0.55 + 1.18 * u) * (1 - travel * travel)
          : (0.59 + 1.49 * u) * sweep + 0.18 * sin(turn * 2) * rise;
        const y = q.y + 0.1 + max(0, h) * (warm ? 1.52 : 1);
        const power = strength * rise * (0.47 + k * 0.61);
        const kind = ash ? (i % 7 ? smoke : steel) : i % 8 ? a.palette[0] : steel;
        a.heat(x, y, z, (0.36 + 0.23 * k) * (warm ? 1.4 : 1), power, kind);
        if (emit && t > 0.14 && t < 0.7 && ((a.clock * 60) | 0) % 3 !== 1)
          a.fleck(
            x,
            y,
            z,
            drift + 0.44 * arc,
            end ? -0.55 : 0.73,
            0.45 * sin(turn),
            tint,
            glyph,
            end ? 0.31 : 0.44,
            end ? -3 : -0.76,
            ash || id === 'grove'
          );
      } else if (q.kind === CRASH) {
        const along = (2 * u - 1) * q.width;
        const off = side * (0.07 + sweep * (0.35 + 0.48 * k));
        const x = q.x + q.dx * along + q.dz * off;
        const z = q.z + q.dz * along - q.dx * off;
        const y = 0.12 + t * fade * (0.63 + 0.97 * k);
        a.heat(x, y, z, 0.44 + 0.35 * sweep, strength * (0.34 + 0.24 * k), q.glass ? energy : smoke);
        if (emit && t < 0.4)
          a.fleck(
            x,
            y,
            z,
            q.dz * off,
            0.45 * k,
            -q.dx * off,
            q.wood ? LIME : q.glass ? GLASS : SLAG,
            q.glass ? '/' : '.,',
            0.28,
            -5,
            !q.glass
          );
      } else {
        // Short rivulets follow the pour, breaking up into cooling crust.
        const angle = 2.4 * i,
          r = q.width * (0.07 + 0.77 * k * sweep);
        const x = q.x + cos(angle) * r,
          z = q.z + sin(angle) * r;
        const y = 0.12 + fade * (0.09 + 0.32 * k) * max(0, sin(8 * t - u * 2));
        a.heat(x, y, z, 0.38 + 0.2 * k, strength * (0.44 + 0.33 * k), fire);
      }
    }
  }

  // Use the existing effects clock so hidden or saturated frames expire too.
  // Spend at most 36 spare heat samples and six loose glyphs across the arena.
  update(dt) {
    const a = this.a,
      s = this.stats;
    if (!s.active || !(dt > 0)) return;
    const start = a.fuel,
      bits = a.bits;
    const limit = max(0, start - (a.low ? 8 : 36));
    const keep = max(0, bits - (a.low ? 1 : 6));
    s.active = 0;
    for (const q of this.jobs) {
      if (!q.kind) continue;
      let age = a.clock - q.born;
      if (q.kind === POUR) {
        if (!q.pool.alive || q.id !== q.pool.id) {
          q.kind = 0;
          q.pool = null;
          continue;
        }
        age = q.pool.t - q.at;
      }
      const life =
        q.kind === ARC
          ? 0.42
          : q.kind === GALE
            ? 1.05
            : this.current && q.kind === FALL
              ? 1.42
              : this.current && q.kind === RISE
                ? 0.98
                : q.kind === FALL
                  ? 0.92
                  : q.kind === RISE
                    ? 0.62
                    : q.kind === POUR
                      ? 0.72
                      : 0.52;
      if (age >= life || !Number.isFinite(age)) {
        q.kind = 0;
        q.pool = null;
        continue;
      }
      s.active++;
      if (age < 0 || a.fuel <= limit) continue;
      const t = age / life,
        fade = 1 - t,
        sweep = 1 - fade * fade;
      const strength = fade * (a.quiet > 0 ? 0.22 : 1);
      if (this.current) {
        this.draw(q, t, strength, limit, keep);
        continue;
      }
      const n = a.low ? 6 : q.kind >= RISE ? 24 : 16;
      for (let i = 0; i < n && a.fuel > limit; i++) {
        const side = i % 2 ? -1 : 1,
          u = (i + 0.5) / n;
        const k = abs(sin(i * 17.3 + 0.7));
        const emit = a.emit && a.bits > keep && i % 5 === 0 && t < 0.45 && !a.quiet;
        if (q.kind === CRASH) {
          // A pair of short ejecta banks parallel to the fallen object.
          const along = (2 * u - 1) * q.width;
          const off = side * (0.15 + sweep * (0.48 + 1.14 * k));
          const x = q.x + q.dx * along + q.dz * off;
          const z = q.z + q.dz * along - q.dx * off;
          const y = 0.1 + t * fade * (q.wood ? 3 : 1.8) * k;
          a.heat(
            x,
            y,
            z,
            0.38 + 0.24 * k,
            strength * (0.28 + 0.53 * k),
            q.wood ? smoke : q.glass ? energy : i % 3 ? fire : steel
          );
          if (emit)
            a.fleck(
              x,
              y,
              z,
              q.dz * off * 4,
              1.8 + k * 2.6,
              -q.dx * off * 4,
              q.wood ? LIME : q.glass ? GLASS : COPPER,
              q.wood ? '/' : q.glass ? '7' : '*',
              q.wood ? 0.46 : 0.29,
              q.wood ? -4 : -14
            );
        } else if (q.kind === POUR) {
          // Uneven beads of hot metal inside the pool. The pool's clock
          // governs ignition so the cue stays readable and the edges stay clear.
          const angle = i * 2.4 + 0.18 * t;
          const dx = cos(angle),
            dz = sin(angle),
            r = q.width * (0.14 + 0.67 * k * sweep);
          const x = q.x + dx * r,
            z = q.z + dz * r;
          const y = 0.12 + max(0, sin(5.2 * t - u)) * (0.12 + 0.78 * k);
          a.heat(x, y, z, 0.42 * (1 - 0.4 * t), strength * (0.62 + 0.49 * k), i % 4 || t > 0.28 ? fire : steel);
          if (emit) a.fleck(x, y, z, dx, 2 + 2.2 * k, dz, COPPER, '*', 0.25, -13);
        } else {
          // Lifting the dust beside a changing form, then unwinding the
          // remaining light into drifting fragments on the actual death event.
          const end = q.kind === FALL;
          const height = end ? (1 - sweep) * (0.4 + u * 1.6) : t * (0.7 + 2.4 * u);
          const drift = q.width * side * (end ? 0.42 + sweep * (0.82 + k) : 1.55 - sweep * (0.52 + k * 0.36));
          const x = q.x + a.rx * drift + a.rz * (u - 0.5);
          const z = q.z + a.rz * drift - a.rx * (u - 0.5);
          const y = q.y + height + 0.18;
          a.heat(x, y, z, 0.32, strength * (0.24 + 0.51 * k), a.palette[0]);
          if (emit)
            a.fleck(
              x,
              y,
              z,
              side * a.rx,
              end ? -0.7 : 2.2,
              side * a.rz,
              a.palette[1],
              end ? ':' : '/',
              0.32,
              end ? -4 : -1.2
            );
        }
      }
    }
    const heat = start - a.fuel;
    if (heat > 0) s.frames++;
    s.heat += heat;
    s.letters += bits - a.bits;
  }
}
