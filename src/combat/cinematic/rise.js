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
import { wick, catchLight, corona, flakes, heelDust } from './ceremony.js';
import { raster } from './code.js';
import { CARRY } from './strokes.js';
import { nacre } from './fox.js';

// Shen Hui. The blade catches from the hilt. In the third phase a coal
// dies from the point back to his fist. The ash hangs and falls vertically.
export function kindle(s, c, d, n, u, t) {
  const a = ok(d._hilt) ? d._hilt : c.pose.hand,
    b = c.pose.tip;
  const cold = n === 3,
    turn = gate(u, 0.26, 0.82),
    heat = cold ? 1 - turn : turn;
  if (t < 0) {
    const ember = s.mix(a, b, heat);
    if (heat > 0.06) s.line(ember, a, cold ? IRON : FIRE, EDGE, 0.179, 1.42 * heat, 0.128, 0.83 * heat);
    catchLight(s, ember, gate(u, 0.13, 0.81), cold ? IVORY : GOLD, 1);
    if (!cold) {
      const hand = c.pose.hand;
      wick(s, c.pose.spine, hand, gate(u, 0.08, 0.54), IRON, 0.159, 1.17);
      if (u > 0.38) corona(s, ember, gate(u, 0.38, 1), FIRE, 0.89, 1.11);
      if (s.left && u > 0.39 && u < 0.93) s.heat(ember, 0.31, 1.28 * heat, 'fire');
    } else {
      const flake = s.flat(c.pose.base);
      flakes(s, flake, gate(u, 0.19, 1) * 0.84, IVORY, GRAIN, s.count(11, 3), 1.47, 0.28, 1.9, 0.81, true, 8);
      if (u > 0.72) wick(s, a, b, (u - 0.72) / 0.28, IVORY, 0.149, 1.28);
    }
    if (s.bits && s.tick && heat > 0.35) shed(s, ember, cold ? DUSK : IRON, "'", 1.37, 0.84, s.now * 5, cold ? -4 : 1);
    return;
  }
  const gain = 1 - gate(t, 0.046, 0.29),
    p = c.pin.base,
    base = s.flat(p);
  if (cold) {
    // The red tips do not sweep sideways. White starts at the roots
    // and climbs to overtake them. Each column then breaks vertically.
    const u = gate(t, 0.008, 0.29),
      bright = gate(t, 0, 0.06) * (1 - gate(t, 0.21, 0.58));
    if (bright > 0.04) {
      for (let i = 0; i < s.count(6, 3) && s.left; i++) {
        const dir = spin(i + 2),
          w = 1.01 + 0.61 * rand(i + 8),
          h = (2.21 + 1.03 * rand(i + 6)) * (0.17 + 0.83 * u);
        const foot = s.polar(base, dir, w, 0.18 + 0.18 * rand(i)),
          top = s.off(foot, 0.16 * sin(dir), h, 0.16 * cos(dir));
        const join = s.mix(foot, top, 0.13 + 0.87 * gate(t, 0.061, 0.33));
        if (t < 0.33) s.line(join, top, FIRE, FLAME, 0.38, 1.92 * bright, 0.087, 0.48 * bright, i);
        if (s.left) s.line(join, foot, IVORY, CHIP, 0.219, 1.87 * bright, 0.136, 0.66 * bright, i);
        if (!s.low && s.left)
          s.line(s.off(join, 0, 0.21), join, GOLD, SHINE, 0.143, 2.21 * bright, 0.11, 0.77 * bright);
      }
    }
    if (s.left && gain > 0.08) follow(s, c, 'tip', IVORY, EDGE, 0.231, 1.47 * gain, 0.137, 0.13, 5, 0, 4.23);
    if (s.left) flakes(s, base, (t - 0.125) / 1.09, IVORY, CHIP, s.count(29, 8), 2.84, 0.27, 3.21, 1.38, true, 10);
    return;
  }
  // A blade-length flame at the root sustains the brief contact flash.
  const fuel = gate(t, -0.014, 0.07) * (1 - gate(t, 0.49, 1.08));
  if (fuel > 0.05) {
    const v = s.mix(a, b, 0.74);
    s.line(v, a, FIRE, FLAME, 0.365, 1.83 * fuel, 0.175, 1.14 * fuel);
    if (s.left) s.line(a, b, GOLD, EDGE, 0.134, 2.03 * fuel, 0.174, 0.91 * fuel);
    // Answer in three beats on the stones behind the sword.
    for (let j = 0; j < s.count(7, 3) && s.left; j++) {
      const jump = (t - (j % 3) * 0.097) / 0.56;
      if (jump < 0 || jump >= 1) continue;
      const yaw = PI + (0.61 - (j % 3) * 0.61) * (j < 3 ? 1.72 : 0.59) + (j === 6 ? 0.13 : 0);
      const w = j < 3 ? 2.48 : 1.62,
        k = wave(jump);
      const foot = s.at(base, w * sin(yaw), 0.12, w * cos(yaw));
      const tip = s.at(foot, 0.73 * sin(6 * jump + j) + 0.26 * sin(yaw), (0.86 + 1.73 * rand(j)) * k, -0.63 * k);
      s.bend(
        foot,
        s.at(foot, -0.47 * cos(j), 0.89 * k, 0.29),
        tip,
        FIRE,
        FLAME,
        0.51,
        1.67 * k,
        s.count(3, 1),
        0.06,
        0.28,
        j
      );
      if (!s.low && s.left) s.line(foot, s.mix(foot, tip, 0.61), GOLD, SHINE, 0.166, 1.87 * k);
    }
  }
  if (s.left && gain > 0.08) follow(s, c, 'tip', GOLD, EDGE, 0.203, 1.42 * gain, 0.137, 0.13, 5, 0, 4.23);
  if (s.left) flakes(s, base, t / 1.05, IRON, GRAIN, s.count(12, 3), 2.17, 0.57, 1.96, 1.46);
}
export { molt } from './scalefire.js';
function stencil(s, a, b, t, turn, seed) {
  const count = s.count(8, 3);
  for (let j = 0; j < count && s.left; j++) {
    const f = (j + 0.5) / count,
      k = gate(t, f * 0.51, f * 0.51 + 0.35);
    if (k <= 0.01) continue;
    const p = s.mix(a, b, f);
    const lift = (1 - k) * (0.5 + 0.96 * rand(j + seed));
    const start = s.at(p, turn * (1 - k) * 0.41, lift),
      end = s.at(p, 0, -0.14);
    s.line(start, end, j % 3 ? CODE : JADE, DIGITS, 0.151, k * (1.31 - 0.42 * k), 0.121, 0.43 * k, seed + j);
  }
}
export function second(s, c) {
  const p = c.pose;
  if (c.after < 0) {
    const u = c.u,
      k = gate(u, 0.036, 0.38),
      swing = gate(u, 0.28, 0.58);
    // The left arm was tucked behind his back. Trace its true path
    // out of the flip before writing the first characters at the palm.
    follow(s, c, 'off', JADE, EDGE, 0.234, k * 1.96, 0.214, 0.38, 5);
    const n = s.count(5, 3);
    for (let j = 0; j < n && s.left; j++) {
      const r = (j + 0.41) / n,
        off = (1.44 - 0.29 * swing) * r + 0.153;
      const top = s.at(p.off, off, 0.17 + rand(j + 8) * (0.85 - 0.58 * swing), -0.49 * r);
      const pt = s.at(p.off, r * (0.47 + 0.58 * swing), -0.19, -0.18 * r);
      s.line(top, pt, CODE, DIGITS, 0.174, k * (1.43 + 0.29 * wave(u)), 0.128, 0.73 * k, j);
      if (!s.low && s.left)
        s.line(pt, s.at(pt, 0, -0.22 - r * 0.48), CODE, DIGITS, 0.15, k * 1.41, 0.117, k * 0.49, j + 4);
    }
    catchLight(s, s.at(p.off, 0.16, 0.07, 0.08), (u - 0.36) / 0.64, JADE, 1.64, 1.47);
    if (!s.low) {
      stencil(s, p.left, p.off, u, 1, 8);
      if (s.left) stencil(s, p.wing, p.hand, gate(u, 0.33, 1), -1, 24);
    }
  } else if (c.after < 0.53) {
    const t = c.after,
      k = 1 - gate(t, 0.037, 0.41);
    wick(s, p.off, p.left, t / 0.43, CODE, 0.204, 1.61, 0.39, DIGITS);
    for (let j = 0; j < s.count(6, 2) && s.left; j++) {
      const dist = (0.24 + 0.18 * j) * (1 + 1.5 * t);
      const hit = s.at(p.off, dist, 0.14 - 3.4 * t * t);
      s.line(hit, s.at(hit, 0, -0.71), CODE, DIGITS, 0.21, 1.86 * k, 0.159, 0.78 * k, j);
    }
    if (s.left) flakes(s, p.off, t / 0.53, CODE, DIGITS, s.count(7, 3), 1.17, 0.72, 0.81, 1.41, true);
  }
}
export function recode(s, c, d, n, u, t) {
  const p = c.pose,
    base = s.flat(p.base),
    rise = n === 3;
  if (t < 0) {
    if (rise) {
      const k = gate(u, 0.03, 0.84),
        lift = gate(u, 0.12, 0.76),
        power = gate(u, 0.015, 0.27) * (1 - gate(u, 0.75, 1));
      // Two pale bars rise along the silhouette in short steps. Loose
      // digits are pulled into their lower edges from both directions.
      for (let j = -1; j <= 1 && s.left; j += 2) {
        const a = s.at(base, j * 0.54),
          b = s.at(p.head, j * 0.37, 0.38);
        const middle = s.mix(a, b, k);
        const fore = s.at(middle, j * (0.54 + 1.36 * wave(k)), 0, -0.14);
        s.line(middle, fore, JADE, EDGE, 0.192, 2.14 * power, 0.109, power);
        if (s.left) s.line(fore, s.at(fore, 0, 0.13 + 0.53 * lift), IVORY, SHINE, 0.164, power * 1.79);
        for (let i = 0; i < s.count(5, 2) && s.left; i++) {
          const v = fract(u * 2.67 + rand(3 * i + 1)),
            w = (i + 0.46) / s.count(5, 2);
          const f = s.mix(middle, fore, w);
          const start = s.at(f, 0, -0.09 - 0.61 * v, 0.12 * rand(i));
          const bottom = s.at(f, 0.12 * j, -0.61 - v * (0.62 + 1.39 * lift), -0.032);
          s.line(start, bottom, CODE, DIGITS, 0.178, power * (1.37 + 0.64 * wave(v)), 0.125, power * 0.66, i);
          if (!s.low && s.left) s.line(start, s.at(start, 0.19 * j), JADE, EDGE, 0.148, power * 1.76);
        }
      }
      if (s.left && u > 0.4) stencil(s, p.left, p.off, gate(u, 0.41, 0.91), 1, 12);
      if (s.left) raster(s, base, 1.39, k * 1.29, max(0.2, k * 2.23), s.count(4, 2), 5, 1);
    } else {
      // Each iron seed stops before a second, brighter face locks into
      // place. They belong to his hands until the coat opens.
      const load = gate(u, 0.08, 0.69),
        hot = gate(u, 0.018, 0.31) * (1 - gate(u, 0.82, 0.999));
      const n = s.count(9, 4);
      for (let j = 0; j < n && s.left; j++) {
        const a = (tau * j) / n + 0.91 * load + c.yaw0;
        const q = s.polar(base, a, 1.43 + 0.68 * rand(j), 0.25 + load * (0.74 + 0.87 * rand(j + 3)));
        const hand = j % 2 ? p.hand : p.off;
        const grow = gate(u, 0.14 + 0.21 * rand(j), 0.64 + 0.12 * rand(j));
        const seed = s.mix(hand, q, grow);
        seed.y += wave(grow) * (0.54 + 0.9 * rand(j + 11));
        const edge = s.polar(seed, a + 0.93, -(0.32 + 0.14 * grow), -0.13);
        s.dot(seed, STEEL, 0.197 + 0.084 * load, (1.64 + 0.43 * grow) * hot, BEAD);
        if (s.left)
          s.line(seed, s.at(seed, 0, -(0.51 + grow * 0.83)), CODE, DIGITS, 0.199, 1.98 * hot, 0.123, 0.47 * hot, j);
        if (!s.low && s.left) {
          s.line(seed, edge, JADE, EDGE, 0.154, 1.81 * hot);
          if (s.left) s.line(edge, s.at(edge, 0, -0.31), STEEL, THREAD, 0.125, 1.37 * hot);
        }
      }
    }
    return;
  }
  const glow = 1 - gate(t, 0.073, 0.57);
  if (t < 0.57)
    for (let j = 0; j < s.count(9, 4) && s.left; j++) {
      const a = spin(j) + c.yaw2,
        h = rand(j + 4),
        r = (rise ? 2.61 : 3.33) * out(t * 4.76);
      const p = s.polar(base, a, r, 0.19 + h * 0.4);
      const tail = rise ? s.polar(p, a, 0.21, glow * (1.33 + 2.1 * h)) : s.polar(p, a, -max(0.01, r * 0.64), 0.48 * h);
      s.line(p, tail, rise ? CODE : STEEL, rise ? DIGITS : EDGE, 0.212, 1.83 * glow, 0.136, 0.91 * glow, j);
      if (!s.low && s.left) {
        const edge = rise ? tail : p;
        s.line(edge, s.at(edge, 0.23), rise ? JADE : IVORY, SHINE, 0.148, 1.81 * glow);
      }
    }
  if (s.left)
    flakes(
      s,
      base,
      t / 1.13,
      CODE,
      DIGITS,
      s.count(17, 4),
      rise ? 1.89 : 3.39,
      0.78,
      rise ? 2.63 : 1.31,
      1.21,
      true,
      7
    );
}
export function rewrite(s, c, d, t) {
  if (t < 0 || t > 2.35) return;
  const a = c.pose,
    k = 1 - gate(t, 1.04, 2.21),
    v = out(t / 0.91);
  // The body goes down, the two slivers of writing stay standing for a
  // beat. They shear off into the floor in rows. A silent gap precedes
  // the upward scan of the real next phase.
  const n = s.count(6, 2);
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const p = j > 0 ? a.off : a.hand;
    const q = s.flat(a.base, j * (0.46 + v * 0.67), 0.11, -0.31);
    wick(s, p, q, t / 0.71, JADE, 0.216, 1.91, 0.47, EDGE);
    for (let i = 0; i < n && s.left; i++) {
      const u = gate(t, 0.15 + 0.097 * i, 1.16 + 0.13 * i);
      const dist = j * (i * 0.27 + 0.36 * u + 0.15 * v);
      const foot = s.at(q, dist, -0.02, 0.21 * i + 0.83 * u);
      const h = (1 - u) * (0.75 + 1.74 * rand(i + 7));
      const top = s.at(foot, 0, h, -0.03);
      const hot = k * gate(t, 0.01, 0.19 + 0.06 * i) * (1 - gate(u, 0.63, 1));
      s.line(top, foot, CODE, DIGITS, 0.203, 1.92 * hot, 0.147, 0.82 * hot, i);
      if (s.left) s.line(top, s.at(top, 0.173 * j), JADE, EDGE, 0.167, 1.91 * hot);
      if (!s.low && s.bits && s.tick && u > 0.09 && u < 0.77)
        s.bit(foot, 0.64 * j, 0.78, -0.31, CODE, j > 0 ? '0' : '1', 0.23, -11);
    }
  }
  if (s.left) flakes(s, s.flat(a.base), t / 1.99, CODE, DIGITS, s.count(9, 2), 2.12, 0.51, 1.42, 1.37, true, 56);
}
// The four paper seats leave a memory in the second transition. Each
// mark opens into two curled torn halves. No standing copies or attack
// trails. The only things with the full fox silhouette are live clones.
function foldedMoon(s, b, j, t) {
  const sign = j % 2 ? 1 : -1,
    back = j >= 2,
    lag = back ? 0.04 : 0;
  const spread = out((t - lag) * 2.38),
    rip = gate(t, 0.16 + lag, 0.85 + lag);
  const power = 1 - gate(t, 0.34 + lag, 0.86 + lag);
  if (power <= 0) return;
  const lift = 0.27 * spread + 0.71 * rip;
  const shoulder = s.at(b, sign * (0.15 + (back ? 1.22 : 2.83) * spread), lift, (back ? -2.07 : 1.08) * spread);
  const spine = s.at(shoulder, -sign * 0.32, 0.22 + 0.13 * spread, -0.24);
  const hem = s.at(shoulder, -sign * (0.14 + 0.54 * rip), -0.73 + 0.21 * rip, 0.17);
  const tip = s.at(shoulder, sign * (0.33 + 0.52 * spread - 0.72 * rip), 0.54 + 0.54 * spread + 0.42 * rip, -0.21);
  const fold = s.at(shoulder, sign * (1.24 + 0.57 * rip), -0.34 + 0.77 * rip, -0.15);
  const lead = s.q(hem, fold, tip, 0.53 + 0.47 * spread);
  const hot = (0.54 + 1.32 * spread) * power;
  s.bend(lead, fold, s.mix(hem, fold, rip * 0.82), JADE, FLAME, 0.34, hot, s.count(4, 2), 0.63, 0.38, j);
  if (s.low || !s.left) return;
  s.bend(lead, spine, hem, PEARL, THREAD, 0.194, hot, 2, 0.45, 0.31, j);
  if (s.left)
    s.line(
      shoulder,
      s.at(shoulder, sign * 0.07, 0.67 + 0.45 * rip),
      MOON,
      BEAD,
      0.234,
      1.46 * spread * power,
      0.11,
      0.61 * spread * power
    );
  if (s.left) shed(s, lead, PEARL, "'", 0.78, 1.94, j + rip * 8, -4);
}
// The first tail belongs to the mantle. Trace its actual lagging nodes
// rather than predicting how many are out when the health crosses a gate.
function pelage(s, d, t) {
  const rear = d.fx?._tail,
    n = d.fx?._tailN ?? 0;
  const k = gate(t, 0.16, 0.48) * (1 - gate(t, 0.77, 1.18));
  if (!rear || !n || k < 0.01) return;
  const stride = rear.length / (3 * (d.T?.mantle?.tails || 9));
  if (!Number.isInteger(stride) || stride < 4) return;
  const top = s.low ? min(n, 2) : n;
  for (let i = 0; i < top && s.left; i++) {
    const j = top > 1 ? Math.round((i * (n - 1)) / (top - 1)) : 0;
    const p = (j * stride + stride - 1) * 3;
    const tip = s.pt(rear[p], rear[p + 1], rear[p + 2]);
    const dir = j < 0.5 * (n - 1) ? 1 : -1;
    const lift = gate(t, 0.1, 0.84);
    const brush = s.at(tip, dir * (0.31 + 0.31 * sin(t * 8)), 0.48 + 0.73 * lift, -0.34);
    const knot = s.at(tip, dir * 0.97, 0.23 + 0.69 * lift, 0.14);
    s.bend(tip, knot, brush, GOLD, FLAME, 0.33, k * 1.93, s.count(2, 1), 0.31, 0.34, p);
    if (!s.low && s.left) s.dot(tip, JADE, 0.198, k * 1.83, BEAD);
  }
}
export function skin(s, c, d, n, u, t) {
  const a = c.pose,
    b = a.spine,
    fur = n === 3;
  if (!fur) {
    if (t < 0) {
      for (let j = 0; j < 4 && s.left; j++) {
        const step = j % 2 ? 1 : -1,
          h = gate(u, 0.11 + 0.047 * j, 0.76) * (1 - 0.81 * gate(u, 0.83, 1)),
          bend = sin(u * 6 + j * 1.2) * 0.41;
        const orb = s.at(
          b,
          step * (0.27 + (j < 2 ? 1.74 : 1.12) * h),
          (0.41 + bend) * h + 0.34 * h,
          (j < 2 ? 0.71 : -1.41) * h
        );
        const seat = s.flat(orb, -step * 0.29, 0.12, 0.29);
        const knot = s.at(orb, step * (0.49 + 0.47 * h), -0.66 - bend, 0.06);
        s.bend(orb, knot, seat, JADE, THREAD + CARRY, 0.256, h * 1.59, s.count(3, 1), 0.32, 0.21, j);
        if (s.left) s.dot(orb, PEARL, 0.265, h * (1.93 - 0.71 * gate(u, 0.77, 1)), BEAD);
        if (!s.low && s.left) s.ribbon(orb, knot, seat, 0.28, 0.93, MOON, EDGE, 0.168, h * 1.41, 2, 0.29, j);
      }
      if (!s.low && s.left) nacre(s, s.mix(a.hand, a.off, 0.48), u, 0.48, false, 0.84);
      return;
    }
    for (let j = 0; j < 4 && s.left; j++) foldedMoon(s, c.pin.spine, j, t);
    if (s.left) flakes(s, s.flat(c.pin.spine), t / 1.14, PEARL, BEAD, s.count(8, 3), 3.14, 0.64, 1.82, 1.26);
    return;
  }
  // The orange muzzle appears over his own when the fire wakes.
  // Build two peaked ears behind it and turn the fur down his shoulders.
  const h = t < 0 ? gate(u, 0.09, 0.76) : 1 - gate(t, 0.45, 0.91);
  const bloom = t < 0 ? 0 : out(t * 4.72),
    turn = t < 0 ? u : 1 + t;
  const hot = gate(t, -0.09, 0.29),
    rear = 0.19 + 0.74 * h;
  if (h > 0.01) {
    for (let i = 0; i < 2 && s.left; i++) {
      const j = i ? -1 : 1,
        cheek = s.at(a.head, j * (0.27 + 0.47 * h), 0.11 + 0.48 * h, -rear);
      const r = 0.22 + 0.8 * h + 0.55 * bloom + 0.08 * sin(turn * 14 + 2 * j);
      const point = s.at(a.head, j * r, h * (2.06 + 0.36 * bloom + 0.19 * sin(turn * 8.2 + j)), -rear - 0.44 * h);
      const brow = s.at(a.head, j * 0.23, 0.08 + 0.79 * h, -rear);
      const jaw = s.at(a.spine, j * 0.27, 0.14, -0.21);
      const puff = s.at(a.head, j * (0.27 + 1.15 * h + 1.01 * bloom), 0.22 + 0.67 * bloom, -rear);
      s.line(cheek, point, JADE, FLAME + CARRY, 0.43, h * 1.69, 0.109, h * 0.92, 15 + i);
      if (s.left) s.line(brow, point, t > 0 ? GOLD : PEARL, THREAD, 0.21, h * 1.64, 0.136, h * 1.39);
      if (s.left)
        s.bend(
          jaw,
          s.at(puff, -0.31 * j, -1.28, 0.39),
          puff,
          JADE,
          FLAME + CARRY,
          0.362,
          1.77 * h,
          s.count(4, 2),
          0.22,
          0.46,
          i
        );
      if (!s.low && s.left) {
        const sap = s.at(puff, -0.52 * j, -0.28, 0.47);
        s.line(cheek, brow, PEARL, EDGE, 0.19, 1.64 * h);
        if (s.left) s.bend(cheek, s.at(sap, 0.07, -0.44), puff, JADE, THREAD, 0.257, h * 1.64, 3, 0.61, 0.56, i);
        if (s.left)
          s.line(
            cheek,
            s.at(a.head, 0.29 * j, 0.09, -0.23),
            t > 0 ? GOLD : PEARL,
            SHINE,
            0.18,
            2.1 * h,
            0.084,
            1.07 * h
          );
        if (s.left && hot > 0.03) s.line(brow, s.mix(brow, point, hot), FIRE, FLAME, 0.271, h * hot * 1.92);
        for (let m = 0; m < 3 && s.left; m++) {
          const v = fract(turn * 1.41 + 0.28 * i + 0.33 * m);
          const seed = s.mix(jaw, sap, 0.22 + 0.31 * m),
            tip = s.at(seed, j * (0.44 + 0.66 * v), 0.11 + 0.31 * v + 0.24 * m, -0.17);
          s.line(seed, tip, hot > 0.48 ? GOLD : MOON, FLAME, 0.244, h * wave(v) * 1.73);
        }
      }
    }
  }
  if (t > 0 && s.left) pelage(s, d, t);
}
export function infinity(s, c, d, n, u, t) {
  const a = c.pose,
    unveil = n === 2;
  if (unveil) {
    // The right finger hooks the visor. Its rim opens just at the
    // eye flare, which the body drives at 90% of the original windup.
    const brow = d.eyePoint(s.pt()),
      hand = d.handPoint('R', s.pt());
    if (t < 0) {
      const h = gate(u, 0.18, 0.51),
        pull = gate(u, 0.837, 0.984);
      const ink = h * (1 - 0.57 * pull),
        wind = gate(u, 0.36, 0.89);
      if (h < 0.01) return;
      const lit = gate(u, 0.53, 0.82);
      if (s.left) s.line(a.wing, hand, BLUE, THREAD, 0.147, ink * 0.63, 0.22, 1.47 * ink);
      if (s.left) wick(s, hand, brow, gate(u, 0.33, 0.89), STEEL, 0.222, 1.91);
      for (let j = -1; j <= 1 && s.left; j += 2) {
        const roll = wind * 3.76;
        const fly = 0.58 * wave(wind);
        const start = s.at(
          brow,
          j * (1.06 + 0.86 * fly - 0.26 * wind),
          -0.96 + 0.83 * h - 0.21 * pull + j * fly * sin(roll),
          -0.46 + 1.38 * fly * j * cos(roll)
        );
        const curve = s.at(brow, j * (1.51 - 0.61 * pull), 0.43 * h + j * fly * 1.73, -0.15 - fly * j);
        const end = s.mix(hand, brow, lit);
        if (s.left) s.bend(start, curve, end, BLUE, EDGE, 0.143, 1.06 * ink, s.count(6, 2), 1.73, 1.52, j);
        if (!s.low && s.left) {
          const v = gate(u, j < 0 ? 0.26 : 0.33, 0.89);
          s.ribbon(start, curve, end, v, max(0, v - 0.37), STEEL, SHINE, 0.228, 1.92 * wave(v), 4, 0.32, j);
          if (s.bits && wind > 0.22 && wind < 0.84)
            s.bit(start, (end.x - start.x) * 2.9, 0.92, (end.z - start.z) * 2.9, BLUE, "'", 0.22, -6);
          if (s.left) s.line(start, s.at(start, -j * 0.49, -0.51, 0.06), BLUE, RIFT, 0.18, 1.41 * ink);
        }
        if (s.left && lit > 0) {
          const bead = s.off(brow, 0.112 * j * s.viewX, 0.01, 0.112 * j * s.viewZ);
          const width = (0.29 + 0.56 * lit + pull * 0.65) * j;
          s.line(
            bead,
            s.off(brow, width * s.viewX, 0.014, width * s.viewZ),
            j < 0 ? BLUE : IVORY,
            EDGE,
            0.179,
            1.72 * lit,
            0.071,
            0.59 * lit,
            j
          );
        }
      }
      if (s.left) catchLight(s, brow, gate(u, 0.874, 0.99), IVORY, 1.57, 1.26);
      return;
    }
    const k = 1 - gate(t, 0.079, 0.62),
      sweep = out(t * 3.92),
      drift = gate(t, 0.12, 0.68);
    // The reflections of his eyes leave first, over the shoulders,
    // then tear into ever shorter fragments behind the real shock.
    for (let i = 0; i < s.count(6, 4) && s.left; i++) {
      const j = i % 2 ? 1 : -1,
        z = i < 2 ? 0.29 : i < 4 ? -1 : 1;
      const start = s.at(brow, 0.127 * j, 0.047, 0.16);
      const mid = s.at(c.pin.spine, j * (0.89 + 1.07 * sweep), 0.91 + z * 1.09, 0.98);
      const tip = s.at(
        c.pin.spine,
        j * (0.39 + (i < 2 ? 3.22 : 2.37) * sweep),
        0.88 + z * 0.45 - 0.97 * drift,
        2.08 * z * sweep
      );
      const root = s.q(start, mid, tip, gate(t, 0.07, 0.37) * 0.76);
      s.bend(tip, mid, root, i < 2 ? STEEL : BLUE, i < 2 ? SHINE : EDGE, 0.226, 1.44 * k, s.count(4, 2), 0.29, 0.28, i);
      if (!s.low && s.left) {
        const flake = s.at(tip, 0.29 * j, -0.37 * t, -0.7 * z);
        s.line(tip, flake, i < 2 ? BLUE : PEARL, CHIP, 0.196, k * 1.37);
      }
    }
    if (s.left) flakes(s, s.flat(c.pin.base), t / 0.89, BLUE, GRAIN, s.count(6, 2), 1.63, 0.46, 1.84, 1.07);
    return;
  }
  // Two fingers up on the left, with the other hand pocketed.
  // Opposite paths form the offset eye around the native black point.
  const center = d.handPoint('L', s.pt());
  center.y += 0.16;
  if (t < 0) {
    const sign = c.i === 0,
      k = sign ? c.u : 1,
      v = sign ? 0 : c.open;
    const enter = gate(k, 0.18, 0.62),
      h = enter * (1 - gate(v, 0.08, 0.51));
    if (h > 0)
      for (let j = -1; j <= 1 && s.left; j += 2) {
        const r = 0.67 + 0.98 * wave(k * 0.857) - 0.23 * v;
        const phi = 2.48 * k + v * 0.91 + 0.97 + (j > 0 ? PI : 0);
        // Torqued crescents taper from the wrist to opposite heights.
        const x = r * cos(phi),
          y = r * sin(phi);
        const u = 0.34 + 0.66 * gate(k, 0.17, 0.96);
        const head = s.at(center, x, y * 0.84, 0.48 * sin(phi + 0.75));
        const heel = s.at(center, -y * 0.86, x * 0.57, -0.48 * cos(phi + 0.63));
        const edge = s.at(center, x - y * 0.78, (y + x * 0.78) * 0.74, -0.21);
        const open = s.at(center, x * 0.27, y * 0.21);
        const n = s.count(5, 2);
        s.bend(head, edge, heel, j < 0 ? RED : BLUE, EDGE, 0.256, h * 1.91, n, 0.49, 0.37);
        if (s.left)
          s.bend(
            head,
            s.at(center, x * 0.36, y * 0.58, 0.37),
            open,
            j < 0 ? RUBY : BLUE,
            SHINE,
            0.223,
            h * 1.62,
            s.count(5, 1),
            0.41,
            0.61
          );
        if (!s.low && s.left) {
          s.ribbon(head, edge, heel, 1 - u, 1.3 - u, STEEL, SHINE, 0.173, 1.81 * h, 3);
          if (s.left) s.line(heel, s.at(heel, 0.41 * j, 0.48, 0.49 * j), j < 0 ? RED : BLUE, CHIP, 0.177, 1.62 * h);
        }
      }
    if (sign) return;
    const w = d.fx?._domainState?.wall;
    if (w && w.seen >= 0 && w.rw > 0.31) {
      // The live wall eases to the player's distance. Leave the whole
      // red sector plus an extra margin free along that line of sight.
      const lead = atan2(s.p.position.x - w.x, s.p.position.z - w.z);
      const r = w.rw,
        n = s.count(11, 6);
      const strength = gate(v, 0.17, 0.51) * (1 - 0.69 * gate(v, 0.91, 1));
      const root = s.pt(w.x, 0, w.z);
      for (let j = 0; j < n && s.left; j++) {
        const yaw = lead + 0.97 + ((tau - 1.94) * j) / (n - 1);
        const fall = fract(0.358 * j + v);
        const foot = s.polar(root, yaw, r, 0.15);
        const tip = s.polar(root, yaw, r, 1.79 + 0.88 * rand(j) + 0.58 * fall);
        const fade = strength * (0.81 + 0.18 * wave(fall));
        s.line(foot, tip, j % 3 ? BLUE : VOID, RIFT, 0.243, 1.56 * fade, 0.094, 0.56 * fade, j);
        if (!s.low && s.left) {
          const lip = s.polar(root, yaw + 0.054, r, 0.92 * fall + 0.21);
          s.line(lip, foot, STEEL, THREAD, 0.18, 1.44 * fade);
        }
      }
    }
    if (s.left) catchLight(s, center, gate(v, 0.49, 0.99), IVORY, 1.23);
    return;
  }
  if (!c.hasPin) return;
  // The wall seals into the void. Its displaced reflections bow
  // towards the sign one after another, like closing eyelids in depth.
  const p = c.pin.spine,
    k = 1 - gate(t, 0.19, 0.724);
  for (let i = 0; i < s.count(6, 4) && s.left; i++) {
    const side = i & 1 ? 1 : -1,
      level = i >> 1;
    const lead = gate(t, 0, 0.083 + 0.031 * (i % 2));
    const v = gate(t, 0.039 * level, 0.46 + 0.073 * level);
    const r = (2.57 - 0.44 * level) * (1 - 0.68 * v) * (0.52 + 0.48 * lead);
    const reach = (level - 1) * 1.57;
    const turn = -0.21 + (lead * 0.41 + 0.84 * v) + 0.23 * level;
    s.face(c.yaw2 + turn);
    const toe = s.at(p, side * r * (0.48 + 0.23 * v), -0.96 + 0.61 * v, reach - 0.61 * side);
    const top = s.at(p, side * r * 0.28, 1.49 - 0.62 * v + 0.87 * rand(i + 6), reach * 0.54 - 0.51 + 0.96 * side);
    const mid = s.at(p, side * (1.79 * r), 0.57 - 0.61 * v, reach * 0.71 - 0.22);
    const h = k * (1 - 0.48 * v) * (0.52 + 0.48 * lead);
    const head = gate(t, 0.19 + 0.016 * i, 0.49 + 0.049 * i) * 0.81;
    s.ribbon(top, mid, toe, head, 1, level === 0 ? BLUE : VOID, EDGE, 0.243, 1.73 * h, s.count(4, 2), 0.37, i);
    if (!s.low && s.left)
      s.ribbon(top, mid, toe, v, v - 0.34, level ? BLUE : PEARL, SHINE, 0.224, 1.82 * h, 2, 0.33, i);
  }
  if (s.left) flakes(s, s.flat(p), t / 1.24, VOID, GRAIN, s.count(12, 3), 2.1, 0.57, 2.17, 0.96, true, 39);
}
