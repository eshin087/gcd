import {
  sin,
  cos,
  min,
  max,
  hypot,
  abs,
  floor,
  sqrt,
  PI,
  tau,
  atan2,
  rand,
  out,
  gate,
  soft,
  sat,
  wave,
  spin,
  fract,
  empty,
  ok,
  tent,
  lerp,
  v3,
  validNumber,
} from './pen.js';
import {
  FIRE,
  VOID,
  GOLD,
  JADE,
  MOON,
  CODE,
  PEARL,
  IVORY,
  GLARE,
  RUBY,
  BLUE,
  RED,
  SAINT,
  IRON,
  STEEL,
  DUSK,
  EDGE,
  FLAME,
  DIGITS,
  CHIP,
  MIST,
  BEAD,
  RAY,
  RIFT,
  THREAD,
  SHINE,
  GRAIN,
  RUSH,
} from './strokes.js';
import { vesper, scatter } from './highstorm.js';
import { drawIn, spall, follow, shed, rayPair, splitGround } from './motion.js';

// Varr Nihil — broken constellations, split crimson leaders and a collapse
// toward black. A second motion travels back down each spent fracture.
export function feed(s, c, d, e) {
  if (!c.form || c.feint) return;
  const p = c.pose.hand,
    u = c.open,
    k = gate(u, 0.12, 0.83);
  const bolt = c.b.bolt || c.name === 'voidBolt',
    lift = c.name === 'crownFall',
    star = c.b.cast?.kind === 'star' || c.name === 'star',
    push = c.b.release?.style === 'push' || c.name === 'voidPush';
  if (k <= 0) return;
  const h = 0.42 + k * 0.76;
  s.dot(p, bolt ? VOID : RED, 0.24 + 0.056 * k, h, BEAD);
  const n = s.count(star ? 5 : 3, 2);
  for (let j = 0; j < n && s.left; j++) {
    const a = (tau * j) / n + u * (push ? -0.46 : 1.5),
      r = (0.78 + 0.28 * rand(j)) * (1.17 - 0.49 * u);
    const x = cos(a) * r,
      y = sin(a) * r;
    const tail = s.at(p, x, push ? y * 0.37 : y, lift ? -0.17 : push ? -0.62 : sin(2 * a) * 0.21);
    if (bolt) {
      s.fork(p, tail, j % 2 ? RED : VOID, 0.153, 1.06 * k, s.count(4, 2), 0.23, floor(c.t * 23) + 5 * j);
    } else {
      const knot = s.at(p, 0.4 * x - 0.56 * y, 0.43 * y + 0.52 * x, (push ? -1 : 1) * 0.48);
      s.bend(p, knot, tail, j === 0 ? RED : VOID, star ? RIFT : THREAD, 0.15, h * 1.16, s.count(4, 2), 0.14, 0.09, j);
    }
  }
  if (lift && d.terrain?.fall?.piece) {
    const col = d.terrain.fall.piece;
    for (let j = 0; j < s.count(5, 2) && s.left; j++) {
      const a = spin(j),
        v = fract(1.23 * u + j * 0.31);
      const p = s.polar(s.pt(col.x, 0.13, col.z), a, (col.r ?? 0.76) * 1.02, v * 2.7);
      s.line(p, s.off(p, 0.078, -0.48, 0.06), VOID, CHIP, 0.144, k * wave(v));
    }
  }
  if (star && !s.low) drawIn(s, p, u, VOID, RIFT, 1.72, 1.95, 11, 1.03, c.t);
}
export function bolt(s, c, d, e) {
  const q = e.bolts.latest();
  if (!q.live || q.name !== c.name || q.age > 0.36 || q.at < s.now - c.age - 0.04) {
    feed(s, c, d, e);
    return;
  }
  const a = q.p,
    b = q.to,
    t = q.age,
    u = sat(t / 0.347),
    h = 1 - gate(u, 0.22, 1);
  s.axis(b.x - a.x, b.z - a.z);
  const n = s.count(11, 4);
  const back = sat(1.33 - u * 1.52);
  // Both jaws start on his palm, meet at the hit, and close inward. The
  // reverse flash uses that same path, never extending beyond the endpoint.
  for (let j = -1; j <= 1; j += 2) {
    let last = a;
    for (let i = 1; i <= n && s.left; i++) {
      const f = i / n,
        open = wave(f) * (0.38 + 0.67 * wave(u)) * (1 - 0.56 * u);
      const seed = c.i * 38 + 23 * i + j;
      const dx = sin(f * 15 + j) * 0.21 + rand(seed) * 0.49;
      const mid = s.mix(a, b, f);
      const p = i === n ? b : s.at(mid, j * (0.43 + dx) * open, open * (0.09 + 0.39 * rand(seed + 9)));
      const k = sat(1 - abs(f - back) * n * 0.78);
      s.line(
        last,
        p,
        k > 0.46 ? STEEL : j === 1 ? VOID : RED,
        SHINE,
        0.166 + 0.079 * k,
        h * (1.17 + 0.57 * k),
        0.123,
        h * (1.06 + 0.72 * k),
        seed
      );
      if (!s.low && i < n && i % 3 === 1 && s.left) {
        const twig = s.at(p, j * (0.25 + 0.57 * rand(seed)), 0.53 * rand(i), 0.48);
        s.fork(p, twig, VOID, 0.111, h * 0.95, 2, 0.15, seed);
      }
      last = p;
    }
  }
  if (s.left) s.dot(b, STEEL, 0.253, h * 1.56, SHINE);
  if (s.left && t > 0.041) spall(s, b, t - 0.04, VOID, SHINE, s.count(6, 1), 4.18, 2.9, 2.2, 13, 0.32, 1.2, c.i);
}
export function pressure(s, c, d, e) {
  feed(s, c, d, e);
  if (!c.hasPin || c.after > 0.25) return;
  const t = c.after / 0.25,
    p = c.pin.hand;
  const w = out(t);
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const q = s.at(p, j * 0.74 * w, 0.11, 1.31 * w);
    s.bend(q, s.at(p, j * 1.13 * w, 0.041, 0.57), p, VOID, RIFT, 0.193, 1.24 * (1 - t), s.count(4, 2));
  }
}
// Six small stars appear below his hands while he crouches. They
// ascend at different speeds behind the blade, turn edge-on, then
// discharge upwards. A separate knot only appears where the real
// storm has committed a strike. No false marks or damaging spokes.
function sky(s, c, d, e) {
  if (!c.form && (!c.hasPin || c.after > 0.46)) return;
  const pose = c.form ? c.pose : c.pin,
    base = pose.base;
  const u = c.form ? c.open : 1,
    t = c.form ? 0 : c.after;
  const cock = gate(u, 0.12, 0.59),
    lift = gate(u, 0.47, 1),
    gain = 1 - gate(t, 0.04, 0.34);
  if (cock <= 0.043 || gain <= 0.003) return;
  if (!c.form) s.face(c.yaw2);
  // Spend a first stroke on *each* star on both tiers. The last
  // strokes join the hands without dimming the individual points.
  for (let i = 0; i < 6 && s.left; i++) {
    const j = i % 2 ? 1 : -1,
      m = i >> 1,
      r = rand(i + 53);
    const late = gate(u, 0.076 + 0.12 * m, 0.42 + 0.069 * m);
    const launch = gate(t, -0.013 + 0.023 * (i % 3), 0.282 + 0.046 * r);
    const flame = late * gain;
    if (flame < 0.03) continue;
    const rotation = spin(i) + 0.34 * u + 0.58 * lift + 1.24 * launch;
    const width = 0.87 + m * 0.93 + r * 0.51 + cock * 0.89;
    // Six unequal reaches. Start offset along the floor and resolve
    // them into a single turning spiral as he raises both hands.
    const dir = sin(rotation),
      none = 1 - lift;
    const x = (j * 0.68 * none + dir * (0.54 + 0.44 * lift)) * (width * (1 - 0.31 * lift) + 0.41 * launch);
    const y = 0.37 + 0.64 * r + lift * (0.65 + 0.46 * m + 0.41 * j) + launch * (1.39 + r);
    const z = cos(rotation) * (1.04 + 0.36 * m + 0.63 * lift) + 1.11 - 0.17 * m;
    const head = s.at(base, x, y, z);
    const edge = s.at(
      head,
      -cos(rotation) * (0.46 + 0.68 * lift - 0.38 * launch),
      0.31 + 0.33 * lift + 0.54 * launch,
      0.77 * dir
    );
    const pigment = i === 2 || i === 5 ? RED : VOID;
    s.line(head, edge, i % 3 ? pigment : STEEL, SHINE, 0.216, 1.87 * flame, 0.057, 0.32 * flame, i);
    if (!s.low && s.left) {
      const axis = s.at(head, dir * (0.49 - 0.23 * lift), 0.51 - 0.63 * lift, 0.43 * cos(rotation));
      s.line(head, axis, i % 3 === 1 ? RED : PEARL, EDGE, 0.146, 1.85 * flame, 0.042, 0.37 * flame, i);
      const p = j > 0 ? pose.off : pose.hand;
      const v = gate(u, 0.16 + 0.072 * m, 0.58 + 0.071 * m);
      const root = s.mix(head, p, v * (1 - gate(t, 0.023, 0.15)));
      s.fork(head, root, pigment, 0.137, flame * (0.76 + 0.53 * lift), 3, 0.37 + 0.44 * lift, i + 17 * floor(c.t * 11));
      if (s.left && v > 0.1 && launch < 0.2) {
        const tear = s.at(head, j * 0.14, -0.48 - 0.37 * r, 0.14);
        s.line(head, tear, VOID, CHIP, 0.156, 1.41 * flame, 0.06, 0.39 * flame, i);
      }
    }
  }
  if (s.left && lift > 0.06) {
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const p = j < 0 ? pose.hand : pose.off;
      const top = s.at(p, 0.44 * j, 1.19 + 0.73 * lift + 0.36 * gate(t, 0, 0.21), -0.22);
      s.fork(
        p,
        top,
        j < 0 ? STEEL : VOID,
        0.18,
        (1.14 + 0.45 * lift) * gain,
        min(s.left, s.count(3, 2)),
        0.41,
        j + floor(c.t * 21)
      );
    }
  }
}
function night(s, c, d, e) {
  if (c.form) {
    const u = c.open,
      k = gate(u, 0.04, 0.83);
    const p = c.pose.tip,
      h = gate(u, 0.16, 0.59) * (1 - gate(u, 0.9, 1));
    const n = s.count(6, 3);
    // The far knots go dark first. These vanish completely at ignition.
    for (let i = 0; i < n && s.left; i++) {
      const a = spin(i) + u * 0.97,
        r = (1.15 + rand(i + 3) * 2.75) * (1 - 0.74 * soft(u));
      const q = s.polar(c.pose.base, a, r, 1 + rand(i + 12) * 2.63);
      s.dot(q, i % 3 ? VOID : RED, 0.22, 0.42 + h * 1.14, SHINE);
      if (!s.left) break;
      const mid = s.polar(s.mix(q, p, 0.49), a + 1.34, 0.77, 0.85);
      s.ribbon(p, mid, q, 0.18 + 0.67 * (1 - u), 1, VOID, THREAD, 0.169, h * 1.24, s.count(4, 2), 0.28, i);
    }
    if (s.left && k > 0) s.line(p, c.pose.hand, RED, RIFT, 0.193, 1.48 * k, 0.079, 0.37 * k);
    if (s.left) follow(s, c, 'tip', VOID, RIFT, 0.256, power(u), 0.16, 0.09, 6);
    return;
  }
  if (!c.hasPin) return;
  const t = c.after,
    p = s.flat(c.pin.base);
  if (t < 0.57) {
    const v = 1 - gate(t, 0.086, 0.49);
    const top = s.at(p, 0.31, 7.32, -0.23);
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const a = s.at(top, 0.64 * j, 0.51);
      s.fork(p, a, j === 1 ? RED : VOID, 0.267, 1.32 * v, s.count(8, 3), 1.18, floor(t * 13) + 3 * j);
    }
    if (s.left) splitGround(s, p, t / 0.74, 2.62, s.count(8, 2), RED, 1.22, 0.18, 0.28, RIFT);
    if (s.left) spall(s, p, t, VOID, CHIP, 8, 4.65, 8.5, 3, 21, 0.57, 1.18);
  } else if (t < 2.81 && c.act) {
    // Residual upside-down stars now sink back through the closed blades.
    const v = 1 - gate(t, 1.91, 2.81);
    for (let j = 0; j < s.count(7, 3) && s.left; j++) {
      const f = fract(0.91 * t + j * 0.37),
        a = spin(j) - f * 1.64;
      const p0 = s.polar(p, a, 0.41 + 0.85 * (1 - f), 2.3 - 2 * f);
      s.line(p0, s.off(p0, -0.09 * sin(a), 0.39, -0.09 * cos(a)), j % 2 ? RED : VOID, SHINE, 0.129, v * wave(f));
    }
  }
}
function power(u) {
  return 1.24 * gate(u, 0.55, 0.95);
}
function waves(s, d) {
  const n = d.spells?.night,
    app = s.app;
  if (!n?.alive) {
    app.nightTime = -1;
    return;
  }
  if (!app.allows(n.attack)) return;
  const p = s.pt(n.x, 0.093, n.z),
    target = s.p.position;
  // Bearings belong to the cast. A roll behind the caster must not drag
  // hot spots around the arena or imply the damage ring changed course.
  if (!(app.nightTime >= 0) || n.t < app.nightTime || app.nightCount !== d.spells.stats.nights) {
    app.nightTurn = atan2(target.x - p.x, target.z - p.z);
    app.nightCount = d.spells.stats.nights;
  }
  app.nightTime = n.t;
  const bearing = app.nightTurn,
    reach = d.T.night?.reach ?? 16.5;
  // The native red warning stays on the moving rim. Each visible wake
  // gets 11 trunks and six offshoots. Shed the sides as the outer edge
  // exits, before the very short triple overlap (4 + 17 + 17).
  for (let j = n.n - 1; j >= 0 && s.left; j--) {
    const q = n.waves[j],
      run = n.t - q.start;
    if (run < 0 || q.r >= reach) continue;
    const r = q.r,
      heat = gate(run, 0.032, 0.216) * (1 - gate(r, reach - 1.29, reach));
    if (heat < 0.04) continue;
    const wings = 1 - gate(r, reach - 3.26, reach - 1.37);
    const N = s.count(11, 5),
      half = (N - 1) >> 1;
    const span = min(PI * 0.91, 9.2 / max(1.4, r));
    const drift = span * 0.062 * sin(run * 4.38 + 0.72 * j),
      pitch = span / half;
    const stop = s.left - s.count(17, 4);
    for (let i = 0; i < N && s.left > stop; i++) {
      const k = (i % 2 ? 1 : -1) * ((i + 1) >> 1),
        cusp = k === 0;
      const z = rand(i + 37 * j),
        b = rand(i + 9 + j * 19);
      const a = bearing + pitch * (k + 0.47 * (b - 0.5)) + drift;
      const wavelet = 0.5 + 0.5 * sin(8.4 * run + z * tau);
      const hot = heat * (i < 2 ? 1 : wings);
      if (hot < 0.033) continue;
      const root = s.polar(p, a, r - 0.37 - 0.16 * z, 0.067 + 0.088 * b);
      const pair = i < 6 && !s.low && s.left > stop + 1;
      if (j === 0) {
        // Torn scarlet script folds nearly flat over the scorched ground.
        const tail = s.polar(p, a + (0.31 + 0.84 * b) * pitch, max(0.22, r - 1.05 - 0.86 * wavelet), 0.09 + 0.38 * z);
        s.line(root, tail, cusp ? IVORY : RED, EDGE, 0.248, hot * (1.72 + 0.4 * b), 0.083, 0.57 * hot, i);
        if (pair) {
          const cut = s.polar(p, a - (0.16 + 0.43 * z) * pitch, max(0.16, r - 1.03 - 0.6 * b), 0.14 + 0.51 * wavelet);
          s.line(root, cut, RED, SHINE, 0.208, hot * 1.76, 0.049, hot * 0.51, i + 1);
        }
      } else if (j === 1) {
        // Barbs tear up and away from the moving edge in pairs.
        const h = 0.63 + 1.84 * z * z + 0.46 * wavelet + (cusp ? 0.35 : 0);
        const tip = s.polar(p, a - (0.13 + 0.47 * z) * pitch, max(0.11, r - 0.88 - 0.47 * b), h);
        s.line(root, tip, cusp ? STEEL : VOID, RIFT, 0.304, hot * 1.97, 0.128, 1.34 * hot, i);
        if (pair) {
          const hook = s.polar(p, a + (0.43 * b - 0.16) * pitch, max(0.17, r - 1.69), 0.28 + h * 0.91);
          s.line(tip, hook, i % 3 ? VOID : RED, EDGE, 0.201, hot * 1.62, 0.05, hot * 0.35, i);
        }
      } else {
        // A last cascade of stars. Each head falls into its own wake,
        // crossing a short glint there before the next drop appears.
        const age = fract(run * 1.51 + 0.87 * z),
          fall = soft(age),
          light = wave(age);
        const h = 1.07 + 0.97 * z + wavelet * 0.62;
        const peak = s.polar(p, a + (0.29 + 0.59 * z) * pitch, max(0.26, r - 1.43), h + 0.67 * (1 - fall));
        const spark = s.mix(root, peak, 0.61 * (1 - fall));
        s.line(
          spark,
          peak,
          i % 3 === 2 ? VOID : i % 3 ? PEARL : IVORY,
          SHINE,
          0.271,
          hot * (1.45 + 0.87 * fall) * gate(age, 0, 0.18) * (1 - gate(age, 0.78, 1)),
          0.064,
          0.45 * hot * light,
          i
        );
        if (pair) {
          const wake = s.polar(p, a - 0.41 * pitch, max(0.25, r - 1.58), 0.07 + 0.24 * b);
          s.line(root, wake, i % 2 ? RED : IVORY, THREAD, 0.214, (1.18 + 0.89 * light) * hot, 0.064, hot * 0.41, i);
        }
      }
    }
    // Muted glints follow the far rim only when a single wave is active.
    if (!s.low && span < PI * 0.79) {
      const inTime = j > 0 ? gate(n.t - n.waves[j - 1].start, 1.94, 2.14) : 1;
      const outTime = j < n.n - 1 ? 1 - gate(n.t - n.waves[j + 1].start, -0.21, 0) : 1;
      const dim = heat * inTime * outTime * gate(PI * 0.79 - span, 0, 0.46);
      if (dim > 0.045)
        for (let i = 0; i < 13 && s.left; i++) {
          const a = bearing + span + ((tau - 2 * span) * (i + 0.5)) / 13;
          const root = s.polar(p, a, r - 0.56, 0.12);
          const tip = s.polar(p, a + 0.037, max(0.19, r - 1.44), 0.24 + 0.62 * sin(i + run) ** 2);
          s.line(root, tip, j === 0 ? RED : j === 1 ? VOID : PEARL, CHIP, 0.195, 1.57 * dim, 0.076, 0.49 * dim, i);
        }
    }
  }
}
function gravity(s, q, stop) {
  const u = sat(q.t / q.at),
    r = 0.64 + 0.55 * u;
  const p = s.pt(q.x, 1.3 + 0.1 * sin(q.t * 5), q.z),
    spin = q.t * (2 + 2.84 * u);
  const flare = 1 - gate(u, 0.83, 1),
    h = 0.98 + 0.47 * flare;
  const n = s.count(3, 2);
  // The core drags its own light across two opposing rims. A shard grows
  // tangent to each rim, so it cannot suggest a loose incoming projectile.
  for (let j = 0; j < n && s.left > stop; j++) {
    const a = spin + (tau * j) / n,
      t = j % 2 ? -1 : 1;
    const x = s.polar(p, a, r * 1.17, 0.24 * sin(a));
    const k = s.polar(p, a + t * 0.84, r * 2.14, 0.48 * t);
    const b = s.polar(p, a + t * 1.79, r * (1.48 + 0.44 * flare), 0.84 * t);
    s.bend(
      x,
      k,
      b,
      j === 1 ? RED : VOID,
      RIFT,
      j === 1 ? 0.237 : 0.206,
      h * (j === 1 ? 1.13 : 1),
      min(s.count(5, 3), s.left - stop),
      0.19,
      0.19,
      j
    );
    if (s.left <= stop) break;
    const lens = 0.44 + 0.47 * wave(fract(u * 2.17 + j * 0.333));
    const ray = s.off(x, -t * 0.57 * cos(a) * lens, 0.62 * t * lens, t * 0.57 * sin(a) * lens);
    s.line(x, ray, j === 1 ? RED : STEEL, SHINE, 0.211, h * 1.24, 0.041, h * 0.23, j);
    if (s.left > stop && j !== 1) {
      const spur = s.polar(x, a, 0.56 * lens, -0.24 * t);
      s.line(x, spur, IVORY, EDGE, 0.142, h * 1.21, 0.028, h * 0.27, j);
    }
    if (!s.low && s.left > stop) {
      const from = s.polar(p, a + t * 1.31, q.r * 0.87, -0.93);
      s.ribbon(
        x,
        s.polar(p, a + t * 0.74, r * 1.72, -0.38),
        from,
        0.05,
        0.62 + 0.36 * flare,
        VOID,
        THREAD,
        0.146,
        h * 0.83,
        min(4, s.left - stop),
        0.11,
        j
      );
    }
  }
}
function skylet(s, q, stop) {
  const u = sat(q.t / q.at),
    k = gate(u, 0.09, 0.7),
    r = q.r * 0.59;
  if (k <= 0) return;
  const p = s.pt(q.x, 0.12, q.z),
    a = q.x + q.z + u;
  const root = s.polar(p, a, r * (1 - sat(u)), 2.7 + 1.19 * (1 - k));
  const v = 0.07 + 0.68 * gate(u, 0.53, 0.96);
  const a1 = s.mix(root, p, v);
  s.fork(root, a1, VOID, 0.168, k * 1.21, min(s.count(4, 2), s.left - stop), 0.37, floor(u * 13));
  if (s.left > stop) s.dot(root, u > 0.78 ? IVORY : VOID, 0.215, k * 1.42, SHINE);
  if (!s.low)
    for (let j = 0; j < 3 && s.left > stop; j++) {
      const b = s.polar(root, spin(j) - u * 3, r * 0.72, 0.28 * sin(j));
      s.line(
        b,
        s.polar(root, spin(j) - u * 3 + 0.54, r * 0.36),
        j % 2 ? VOID : RED,
        RIFT,
        0.137,
        k * 0.89,
        0.063,
        0.22,
        j
      );
    }
}
function broken(s, q) {
  const t = q.age,
    h = 1 - gate(t, 0.054, 0.51),
    p = q.p,
    star = q.tag === 'star';
  if (t < 0.28 && s.left) {
    const top = s.off(p, 0.09, star ? 2.75 : 6.77, -0.2);
    const v = 1 - gate(t, 0.042, 0.26);
    if (star) {
      for (let j = 0; j < s.count(7, 3) && s.left; j++) {
        const a = spin(j) + t * 0.7,
          r = out(t / 0.28) * q.a;
        const start = s.polar(p, a, r * 0.69, 1 + wave(t / 0.27) * 0.5),
          pt = s.polar(p, a + 0.33, r * 0.96, 0.06);
        s.line(start, pt, j % 2 ? RED : VOID, RIFT, 0.209, 1.18 * v, 0.061, 0.39 * v, j);
      }
    } else {
      s.fork(top, p, VOID, 0.177, 1.35 * v, s.count(6, 3), 0.81, floor(t * 12));
      if (s.left) s.dot(p, STEEL, 0.36, 1.83 * v, SHINE);
    }
  }
  if (s.left)
    splitGround(s, p, t / 0.58, q.a * 0.89, s.count(star ? 7 : 4, 2), star ? VOID : RED, h * 1.25, 0.163, 0.183, RIFT);
  if (s.left && t > 0.065)
    spall(s, p, t - 0.065, VOID, CHIP, s.count(9, 3), star ? 4.37 : 3.37, 6.19, 2.9, 15, 0.57, 1.17);
}
function recoil(s, q) {
  s.axis(q.dx, q.dz);
  const p = s.pt(q.x, 0.66, q.z),
    w = q.half ?? 2.2;
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const a = s.at(p, j * w, 0.18),
      b = s.at(p, 0, 0.17, 0.69),
      k = s.at(p, j * w * 0.62, 0.39, 0.81);
    s.bend(a, k, b, IVORY, EDGE, 0.162, 1.18, s.count(5, 3), 0.57, 0.68, j);
    if (s.left) s.line(a, s.at(a, -j * 0.17, 0.33, -0.78), VOID, RUSH, 0.24, 1.11);
    if (!s.low)
      for (let n = 1; n <= 3 && s.left; n++) {
        const u = n * 0.23,
          v = fract(q.age * 3.26 + n * 0.38);
        const start = s.flat(p, w * j * u, 0.13, 0.5 - 0.67 * u * u);
        s.line(
          start,
          s.at(start, 0.13 * j, v * 0.62, -0.64 - 0.56 * v),
          n === 2 ? RED : VOID,
          GRAIN,
          0.148,
          0.99 * wave(v),
          0.064,
          0.23,
          n
        );
      }
  }
}
function crown(s, c, d, e) {
  feed(s, c, d, e);
  const q = e.bolts.latest();
  if (!q.live || q.name !== 'crownFall') return;
  const t = q.age,
    gain = 1 - gate(t, 0.1, 0.41);
  if (t < 0.24) s.fork(q.p, q.to, VOID, 0.218, gain * 1.39, s.count(9, 3), 0.42, floor(t * 9));
  const v = q.source;
  if (!v) return;
  const p = s.pt(v.x, 0.11, v.z);
  s.axis(v.x - q.p.x, v.z - q.p.z);
  if (s.left) s.line(q.to, p, RED, RIFT, 0.173, gain * 1.29, 0.113, 0.39 * gain);
  if (s.left) spall(s, p, t, VOID, CHIP, s.count(9, 4), 4.66, 3.8, 2.51, 16, 0.44, gain);
  if (s.left) splitGround(s, p, t / 0.51, 1.91, s.count(5, 2), VOID, gain, 0.91, 0.142, RIFT);
}
export function cosmos(s, c, d, e) {
  const marks = d.fx?.strikes ?? empty;
  let live = 0;
  for (const q of marks) if (q.alive && s.app.allows(q.attack)) live++;
  const burst = e.shards.latest();
  let reserve = burst.live && burst.age < 0.46 ? s.count(14, 3) : 0;
  for (const q of marks) {
    if (!q.alive || !s.app.allows(q.attack) || !s.left) continue;
    const stop = s.left - Math.ceil(max(1, s.left - reserve) / live--);
    if (q.style === 'star') gravity(s, q, stop);
    else if (q.attack === 'starlessSky') vesper(s, q, stop);
    else skylet(s, q, stop);
  }
  for (const q of d.fx?.crescents ?? empty) {
    if (q.alive && q.style === 'push' && !q.done && s.left && s.app.allows(q.attack)) recoil(s, q);
  }
  if (burst.live && s.left && s.app.allows(burst.name)) {
    if (burst.name === 'starlessSky') scatter(s, burst, 0, false);
    else broken(s, burst);
  }
  if (s.left) waves(s, d);
}
export const starless = {
  storm: sky,
  star: feed,
  starlessNight: night,
  voidBolt: bolt,
  voidPush: pressure,
  crownFall: crown,
};
