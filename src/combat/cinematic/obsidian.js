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
import { drawIn, spall, follow, shed, rayPair, splitGround } from './motion.js';
import { feed, pressure, bolt } from './starless.js';

// Varr Nihil: blade light is split into a blood-red cutting edge and a
// slower violet return. The channel between them stays dark. The second
// blade reads from his left-hand solve, including the twin-blade form.
export function cutting(s, c, d, e, weight = 1) {
  if (c.feint) return;
  const left = c.part === 'off' || c.b.left,
    t = c.after;
  const end = left ? c.pose.off : c.pose.tip,
    root = left ? d._offHilt : d._hilt;
  if (!ok(root) || !ok(end) || !d._ptsOk || end.distanceToSquared(root) > 16) return;
  const large = c.last || c.b.knockdown,
    glide = !!c.b.dash,
    quick = c.b.quick;
  const ignition = gate(t, quick ? -0.123 : glide ? -0.25 : -0.171, quick ? -0.035 : -0.052);
  const k = ignition * (1 - gate(t, 0.019, large ? 0.246 : 0.156));
  const edge = left ? VOID : RED,
    smear = left ? RED : VOID;
  if (k < 0.08) return;
  const gain = weight * k;
  s.line(end, root, edge, EDGE, 0.199, gain * 1.41, 0.101, gain * 0.39);
  follow(
    s,
    c,
    left ? 'off' : 'tip',
    large ? IVORY : edge,
    EDGE,
    large ? 0.217 : 0.151,
    1.26 * gain,
    large ? 0.128 : 0.102,
    0.21,
    6,
    0,
    3.9
  );
  if (!s.low && c.n > 1 && s.left) {
    let p = s.mix(end, root, 0.24);
    for (let j = 0; j < min(6, c.n) && s.left; j++) {
      const g = c.past[j];
      if (g.strike !== c.i || s.now - g.at > 0.138) break;
      const q = left ? g.off : g.tip;
      const prev = s.mix(q, left ? g.second : g.inner, 0.28 + 0.024 * j);
      const l = prev.distanceToSquared(p);
      if (l > 7) break;
      if (l > 0.009) s.line(p, prev, smear, RIFT, (0.187 - j * 0.015) * weight, gain * (1.06 - 0.139 * j));
      p = prev;
    }
  }
  if (!c.hasPin || !s.left) return;
  const head = left ? c.pin.off : c.pin.tip;
  if (glide && c.load.base.distanceTo(c.pin.base) > 0.55) {
    const from = s.at(c.load.base, left ? -0.48 : 0.48, 0.65);
    s.line(s.mix(head, c.pin.spine, 0.51), from, smear, RUSH, 0.177, gain * 0.95, 0.071, 0.08);
  }
  if (!quick && s.left) {
    const n = large ? 7 : 4;
    spall(s, head, t, smear, THREAD, s.count(n, 2), 4.37, 2.52, 1.92, 13, 0.25, gain, c.i);
  }
}
function blink(s, c, d) {
  const start = c.load.base,
    now = c.pose.base,
    loop = c.u;
  const phase = gate(loop, 0.08, 0.22) * (1 - gate(loop, 0.29, 0.65));
  const moved = start.distanceToSquared(now) > 1.3;
  if (!moved || !c.form || phase < 0.06) return;
  // Opposed shutter marks contract at the abandoned position. The new
  // marks open from his feet. No damaging-looking streak across the player.
  for (let j = 0; j < s.count(6, 2) && s.left; j++) {
    const side = j % 2 ? -1 : 1,
      k = (0.23 + 0.11 * j) * side,
      l = 0.87 + 0.71 * rand(j);
    const x = s.at(start, k * (1 - loop), 0.17, -0.12),
      y = s.at(now, -k * loop, 0.19, 0.13);
    s.line(x, s.at(x, side * 0.14, l * (1 - loop), -0.081), VOID, RUSH, 0.148, phase * 0.96);
    if (s.left) s.line(s.off(y, 0, l), y, j % 3 ? RED : STEEL, EDGE, 0.163, phase * 1.21);
  }
}
function gravitate(s, c, d, e) {
  const grip = !!c.b.grip,
    hand = c.pose.hand,
    t = c.after,
    k = c.open;
  const g = d._grip;
  const focus = grip && validNumber(g?.x + g?.z) ? s.pt(g.x, 1.15, g.z) : s.p.getChestPos?.(s.pt(), true);
  if (!ok(focus)) return;
  const l = focus.distanceTo(hand);
  s.axis(focus.x - hand.x, focus.z - hand.z);
  if (c.form) {
    const h = gate(k, 0.25, 0.88);
    if (h < 0.07) return;
    s.dot(hand, VOID, 0.233, h * 1.37, BEAD);
    if (grip) {
      // A standing pair of inward curls follows the actual closing point.
      const r = 1.25 - 0.61 * gate(k, 0.63, 0.99);
      for (let j = 0; j < s.count(6, 2) && s.left; j++) {
        const a = spin(j) * 1.23 - 0.72 * k,
          m = sin(a) * r,
          x = cos(a) * r;
        const b = s.at(focus, 0.8 * x, 0.8 * m, 0.19),
          q = s.at(focus, -0.33 * m, 0.39 * x, -0.89);
        s.bend(
          b,
          s.at(focus, x - m * 0.48, m + x * 0.48, -0.62),
          q,
          j % 3 ? VOID : RED,
          RIFT,
          0.187,
          h * 1.24,
          s.count(4, 2),
          0.28,
          0.26,
          j
        );
      }
    }
    // Stop before the hero, even for a short grip inside a string.
    const n = s.count(9, 3);
    if (l > 1.3)
      for (let j = 0; j < n && s.left; j++) {
        const u = fract(k * (grip ? 1.53 : 2.14) + j * 0.41),
          v = (1 - u) * min(0.94, 1 - 0.46 / l);
        const x = (j % 2 ? 1 : -1) * wave(v) * (0.23 + 0.34 * rand(j));
        const a = s.at(s.mix(hand, focus, v), x, 0.4 * sin(j * 7.1) * wave(v));
        const b = s.at(s.mix(hand, focus, min(0.92, v + 0.21)), x * 1.09, -0.29 * sin(j) * wave(v));
        s.line(a, b, j % 3 ? VOID : RED, RUSH, 0.137, h * wave(u) * 1.13);
      }
    return;
  }
  if (!c.hasPin || t > 0.44) return;
  const gain = 1 - gate(t, 0.033, 0.319);
  if (grip) {
    const extent = 1.16 * (1 - out(t * 5));
    for (let j = 0; j < s.count(7, 3) && s.left; j++) {
      const a = spin(j),
        x = cos(a),
        y = sin(a),
        p = s.at(focus, extent * x, extent * y);
      s.bend(
        p,
        s.at(p, 0.64 * y, -0.54 * x),
        s.at(p, x * 0.96, y * 0.83),
        j % 3 ? VOID : IVORY,
        SHINE,
        0.173,
        1.23 * gain,
        s.count(4, 2)
      );
    }
  } else {
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const q = s.mix(hand, focus, max(0.07, (1 - t * 3.7) * 0.82));
      s.bend(
        hand,
        s.at(hand, j * 0.76, 0.31, l * 0.33),
        q,
        j > 0 ? VOID : RED,
        THREAD,
        0.217,
        1.24 * gain,
        s.count(6, 3)
      );
    }
  }
  if (s.left) spall(s, c.pin.hand, t, VOID, CHIP, s.count(8, 2), 4.11, 3.2, 2.1, 14, 0.41, 1);
}
function strike(s, c, d) {
  const drop = c.name === 'starfall',
    dark = c.phase === 4;
  const t = c.after,
    v = c.open;
  if (c.form) {
    const k = gate(v, 0.16, 0.93),
      p = c.pose.base;
    const h = drop ? 1.67 : 1;
    for (let j = 0; j < s.count(drop ? 6 : 4, 2) && s.left; j++) {
      const a = spin(j),
        r = 0.32 + 0.42 * rand(j);
      const down = s.polar(p, a, r, 0.34);
      const start = s.polar(p, a + 0.17, r * 1.73, (1.16 + rand(j)) * h * k);
      s.bend(
        down,
        s.polar(p, a + 0.61, r, 0.64 * k),
        start,
        j % 2 ? RED : VOID,
        RUSH,
        0.179,
        k * 1.17,
        s.count(4, 2),
        0.24,
        0.13,
        j
      );
    }
    if (!s.low && s.left && drop) follow(s, c, 'tip', RED, RIFT, 0.226, k * 1.39, 0.177, 0.21, 6);
    return;
  }
  if (!c.hasPin || t > 0.72) return;
  const p = s.flat(c.pin.base),
    k = 1 - gate(t, 0.051, 0.294);
  if (drop && k > 0.04) {
    s.line(p, s.off(p, 0.14, 3.31, -0.26), VOID, RIFT, 0.35, 1.45 * k);
    s.fork(p, s.off(p, -0.19, 3.24, 0.46), IVORY, 0.153, k * 1.36, s.count(6, 2), 0.3, 13);
  }
  const radius = c.b.ring ?? 2.78;
  splitGround(s, p, t / 0.61, radius, s.count(dark ? 7 : 5, 2), dark ? VOID : RED, 1.13, 0.27, 0.23, CHIP, 0.96);
  if (s.left) spall(s, p, t, dark ? RED : VOID, CHIP, s.count(14, 4), 5.84, 4.11, 3, 16, 0.53, 1.17);
}
function shadow(s, c, d, e) {
  const t = c.after,
    u = c.open;
  if (c.form && u > 0.116 && u < 0.91) {
    const z = s.flat(c.pose.base),
      h = wave(gate(u, 0.14, 0.9)),
      a = c.pose.tip;
    const heavy = c.name === 'nightfall';
    for (let j = 0; j < s.count(heavy ? 7 : 4, 2) && s.left; j++) {
      const y = fract(u + j * 0.371),
        yaw = spin(j) + 0.61 * u;
      const g = s.polar(z, yaw, (1.51 - y) * 0.87, 0.08 + 0.17 * wave(y));
      const q = s.mix(g, a, y);
      s.line(q, s.mix(g, a, max(0, y - 0.21)), j % 3 ? VOID : RED, CHIP, 0.139, wave(y) * h);
    }
    if (heavy && s.left && u > 0.65) s.line(a, c.pose.hand, VOID, RIFT, 0.232, h);
  }
  cutting(s, c, d, e, 1.12);
  if (!c.hasPin || t > 0.483 || !s.left) return;
  const a = s.at(c.load.base, 0, 0.88),
    b = s.at(c.pin.base, 0, 0.77);
  const h = 1 - gate(t, 0.047, 0.29);
  if (t < 0.29) s.line(b, a, c.name === 'nightfall' ? IVORY : RED, RAY, 0.171, h * 1.23, 0.068, h * 0.41);
  if (!s.low && s.left) {
    for (let j = 0; j < 6 && s.left; j++) {
      const k = rand(j),
        v = (t - 0.049 * k) * 2.37;
      if (v < 0 || v >= 1) continue;
      const root = s.flat(s.mix(a, b, (j + 0.45) / 6)),
        dx = j % 2 ? 0.36 : -0.26;
      s.line(s.at(root, dx * v, wave(v) * k), root, VOID, CHIP, 0.146, wave(v) * 0.91);
    }
  }
}
function crescents(s, c, d, e) {
  if (c.b.release?.style === 'rift') {
    if (c.form) {
      const k = gate(c.u, 0.18, 0.9);
      const tip = c.pose.tip,
        b = s.flat(c.pose.base, 0, 0.084, c.b.release.from ?? 1.2);
      s.line(tip, c.pose.hand, RED, RIFT, 0.186, 1.31 * k);
      for (let i = -1; i <= 1 && s.left; i++) {
        const yaw = c.yaw + (c.b.release.spread ?? 0.36) * i,
          p = s.polar(b, yaw, 0.43 + 0.41 * k);
        s.fork(b, p, i ? RED : VOID, 0.139, 0.96 * k, s.count(4, 2), 0.16, 15 + i);
      }
    } else if (c.hasPin && c.after < 0.42) {
      const b = s.flat(c.pin.base, 0, 0.097, c.b.release.from ?? 1.2);
      spall(s, b, c.after, RED, CHIP, s.count(11, 3), 5.2, 3.22, 2.17, 16, 0.41, 1.37);
    }
    return;
  }
  cutting(s, c, d, e, 0.89);
  const v = c.open;
  if (!c.form || v < 0.24 || !s.left) return;
  const red = c.name === 'tide',
    p = c.pose.tip,
    k = gate(v, 0.24, 0.87);
  for (let j = 0; j < s.count(red && c.i === 1 ? 4 : 2, 1) && s.left; j++) {
    const side = j & 1 ? 1 : -1,
      height = 0.16 + 0.081 * j;
    const x = side * (0.71 + 0.34 * rand(j)),
      tip = s.at(p, x, height, -0.28);
    s.bend(
      p,
      s.at(p, x * 0.54, -0.11, 0.14),
      tip,
      j % 2 ? VOID : RED,
      EDGE,
      0.167,
      k * 1.18,
      s.count(4, 2),
      0.22,
      0.29,
      j
    );
  }
}
function blades(s, c, d, e) {
  if (c.feint) return;
  const b = c.b;
  if (b.pull || b.grip) return gravitate(s, c, d, e);
  if (b.bolt) return bolt(s, c, d, e);
  if (b.release?.style === 'push') return pressure(s, c, d, e);
  if (b.release) return crescents(s, c, d, e);
  if (b.cast?.kind === 'star' || b.cast?.kind === 'debris') return feed(s, c, d, e);
  if (b.ring) return strike(s, c, d);
  if (b.blink) blink(s, c, d);
  const eclipse = c.name === 'eclipse' || c.name === 'redEclipse';
  const crown = c.name === 'hollowCrown';
  const fork = c.name === 'thunderVerse' || c.name === 'voidVerse';
  const fin = (eclipse || fork || crown) && c.last;
  cutting(s, c, d, e, fin || b.blink ? 1.08 : 0.92);
  if (!s.left || c.after < -0.17 || c.after > 0.24) return;
  const q = c.pose.tip,
    p = d._hilt;
  const h = gate(c.after, -0.17, -0.04) * (1 - gate(c.after, 0.027, 0.191));
  if (ok(p) && fork) {
    s.fork(p, q, c.phase === 4 ? STEEL : VOID, 0.119, h * 1.12, s.count(6, 2), 0.24, floor(16 * c.t));
  } else if (eclipse && c.after >= -0.045) {
    // Keep the second rim parallel to the moving red blade.
    const x = (c.i & 1 ? 1 : -1) * 0.18,
      a = s.at(q, x, 0.1);
    if (ok(p)) s.bend(a, s.at(s.mix(p, q, 0.47), x * 1.75, 0.164), p, VOID, RIFT, 0.153, 1.12 * h, s.count(4, 2));
    if (b.mikiri && c.hasPin && s.left) s.line(c.pin.tip, s.at(c.pin.tip, 0, 0, -1.47), IVORY, RAY, 0.171, h * 1.31);
  } else if (crown && c.form) {
    const start = s.off(c.pose.head, 0, 0.23);
    for (let j = 0; j < s.count(3, 1) && s.left; j++) {
      const a = s.at(start, (j - 1) * 0.249, 0.21);
      s.line(a, s.at(a, (j - 1) * 0.138, 0.34 - 0.088 * abs(j - 1)), VOID, RIFT, 0.152, 0.84 * h);
    }
  }
}
function flyCut(s, q, cost) {
  const tear = q.style === 'rift',
    split = q.attack === 'crossedTides',
    red = q.attack === 'tide';
  const p = s.pt(q.x, tear ? 0.105 : 0.64, q.z);
  s.axis(q.dx, q.dz);
  if (tear) {
    const t = q.age ?? 0,
      u = min(2.64, t * (q.speed ?? 13.5));
    const g = s.at(p, 0, 0, -u);
    s.fork(p, g, RED, 0.188, 1.38, min(s.left - cost, s.count(5, 2)), 0.24, floor(t * 13 + q.seed));
    for (let j = 0; j < 4 && s.left > cost; j++) {
      const v = fract(t * 3.1 + j * 0.413),
        b = s.mix(p, g, v);
      s.line(
        b,
        s.at(b, (j % 2 ? 1 : -1) * 0.21, 0.83 * wave(v), -0.16),
        j % 2 ? VOID : IRON,
        RIFT,
        0.164,
        0.98 * wave(v)
      );
    }
    return;
  }
  // Shared measured bow of the crescent, with distinct tips, laminae
  // and a narrower opening for the three-way fan.
  const front = s.at(p, 0, 0.061, 0.207),
    width = split ? 1.11 : red ? 0.973 : 1.043;
  if (s.left <= cost) return;
  const n = min(s.count(4, 2), floor((s.left - cost) * 0.5));
  if (n < 1) {
    s.dot(front, RED, 0.214, 1.27, BEAD);
    return;
  }
  for (let i = -1; i <= 1 && s.left > cost; i += 2) {
    const lift = (split ? i * 0.21 : 0.079) * sin(q.age * 7.4 + q.seed);
    const tip = s.at(p, i * width, lift, -0.441);
    const shoulder = s.at(front, i * width * 0.71, 0.06, 0.043);
    s.bend(front, shoulder, tip, red ? RED : split && i < 0 ? VOID : IVORY, EDGE, 0.185, 1.37, n, 0.55, 0.41, q.seed);
  }
  if (s.left <= cost) return;
  const travel = min(1.76, q.age * (q.speed || 12));
  for (let i = -1; i <= 1 && s.left > cost; i += 2) {
    const tip = s.at(p, i * width, 0, -0.416);
    const back = s.at(p, i * width * (0.68 + 0.23 * sin(q.age * 16)), 0.18, -0.31 - travel);
    s.bend(
      tip,
      s.at(tip, i * 0.13, 0.127, -0.43),
      back,
      red ? IRON : i < 0 ? RED : VOID,
      THREAD,
      0.173,
      1.07,
      min(s.left - cost, s.count(3, 1)),
      0.19,
      0.15,
      i
    );
  }
  if (s.left > cost) s.line(s.flat(p), s.flat(p, 0, 0.09, -travel), RED, MIST, 0.26, 0.36);
}
function stones(s, q, cost) {
  const up = q.phase === 'hang',
    big = q.big,
    r = q.radius * 0.78;
  const p = s.pt(q.x, q.y, q.z),
    h = gate(q.age, 0.002, 0.16);
  if (!up) s.axis(q.dx, q.dz);
  for (let i = 0; i < s.count(big ? 4 : 3, 2) && s.left > cost; i++) {
    const a = spin(i) + q.age * 3.8;
    const x = cos(a) * r,
      y = sin(a) * r;
    const start = s.at(p, x, y * 0.74);
    const tail = up ? s.flat(start, 0.14, 0.084) : s.at(start, -y * 0.47, x * 0.69, -(big ? 2.37 : 1.46));
    const ctrl = up ? s.at(start, -y * 1.23, -0.35, x) : s.at(start, x * 0.64, y, -0.67);
    s.bend(
      start,
      ctrl,
      tail,
      i % 2 ? VOID : big ? RED : STEEL,
      up ? THREAD : CHIP,
      0.161 + 0.062 * (big ? 1 : 0),
      h * 1.21,
      min(s.left - cost, s.count(4, 1)),
      0.13,
      0.12,
      i
    );
  }
}
export function current(s, c, d, e) {
  const list = d.fx?.crescents ?? empty,
    rocks = d.fx?.shots ?? empty;
  let alive = 0;
  for (const q of list) if (q.alive && !q.done && q.style !== 'push' && s.app.allows(q.attack)) alive++;
  for (const q of rocks) if (q.alive && !q.done && q.kind === 'stone' && s.app.allows(q.attack)) alive++;
  for (const q of list) {
    if (!q.alive || q.done || q.style === 'push' || !s.app.allows(q.attack) || !s.left) continue;
    flyCut(s, q, s.left - Math.ceil(s.left / alive--));
  }
  for (const q of rocks) {
    if (!q.alive || q.done || q.kind !== 'stone' || !s.app.allows(q.attack) || !s.left) continue;
    stones(s, q, s.left - Math.ceil(s.left / alive--));
  }
}
export const obsidian = {
  grasp: blades,
  grip: gravitate,
  severance: shadow,
  meridian: blades,
  nightfall: shadow,
  voidVerse: blades,
  drawnIn: blades,
  pushOpening: blades,
  crushingVerse: blades,
  crossedTides: blades,
  starfall: strike,
  debris: feed,
  undertow: blades,
  rift: crescents,
  parting: crescents,
  starHand: blades,
  eclipse: blades,
  rend: blades,
  chain: bolt,
  tide: crescents,
  thunderVerse: blades,
  hollowCrown: blades,
  redEclipse: blades,
  emberRise: blades,
  vigilFall: blades,
};
