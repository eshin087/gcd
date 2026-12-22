import { sin, cos, min, max, PI, tau, rand, out, gate, soft, sat, wave, spin, fract, empty } from './pen.js';
import {
  FIRE,
  STEEL,
  GOLD,
  IRON,
  IVORY,
  DUSK,
  MOON,
  EDGE,
  FLAME,
  CHIP,
  MIST,
  BEAD,
  RIFT,
  THREAD,
  SHINE,
  GRAIN,
  RUSH,
} from './strokes.js';
import { drawIn, spall, follow, shed } from './motion.js';

// The Ash Disciple. A blade loaded with ash leaves a hot line on one side
// and cold feathers on the other. Each flit starts a new stroke.
function flurry(s, c) {
  const t = c.after,
    i = c.i,
    held = i === 6,
    end = i === 10,
    hand = c.pose.hand,
    tip = c.pose.tip;
  if (c.feint || t > 0.46) return;
  const sign = 0b01010110010 & (1 << i) ? 1 : -1;
  if (t < 0) {
    const u = c.open;
    if (held || end) {
      drawIn(s, tip, u, held ? IVORY : FIRE, THREAD, held ? 1.9 : 0.28, end ? 2.3 : 1.35, s.count(8, 3), 1.15, s.now);
      s.line(hand, tip, held ? IVORY : IRON, SHINE, 0.092, 0.26 * u, 0.13, 1.08 * u, i);
    } else if (u > 0.25) {
      s.line(tip, s.mix(tip, hand, 0.78), i === 3 ? IRON : IVORY, THREAD, 0.135, 0.89 * u);
    }
    if (t < -0.12) return;
  }
  const weight = i === 3 || held || end ? 1.24 : 1;
  const a = (1 - gate(t, 0.11, 0.3)) * gate(t, -0.12, -0.012);
  follow(s, c, 'tip', held ? IVORY : GOLD, SHINE, 0.182 * weight, a * 1.72, 0.178, 0.12, 7);
  if (!s.low) follow(s, c, 'tip', FIRE, FLAME, 0.31 * weight, a * 1.06, 0.212, 0.05, 7, 0.21 * sign);
  if (t < 0) return;
  // Pull a folded page of ash from the leading side of the moving steel.
  // Its outer edge runs from the tip on this pose to the tip three ticks ago.
  if (c.n >= 1 && t < 0.29 && i !== 4 && !end) {
    const k = out(t / 0.14),
      past = c.past[min(c.n - 1, 3)],
      h = 1 - gate(t, 0.094, 0.28);
    const outer = s.mix(past.hand, past.tip, 1.18 + 0.54 * k);
    const endPoint = s.mix(hand, tip, 1.24 + 0.3 * k);
    const mid = s.at(s.mix(outer, endPoint, 0.51), sign * 0.4, 0.32 * sign, 0.46 + 0.47 * k);
    const dots = s.count(6, 2);
    s.bend(endPoint, mid, outer, i === 3 ? IRON : GOLD, EDGE, 0.263, 1.79 * h, dots, 0.39, 0.23, i);
    // Widen the dying edge only on the exit side. Broken ash flecks
    // trace the direction of the next flit without painting its lane.
    if (s.left && t > 0.023) {
      const stroke = s.at(outer, sign * (0.34 + 0.49 * k), 0.28 * sign, -0.21);
      const seed = s.at(mid, 0.08 * sign, 0.06, 0.18);
      const rim = s.at(s.mix(seed, stroke, 0.58), sign * 0.37 * k, 0.19 * sign, 0.094);
      s.bend(seed, rim, stroke, held ? IVORY : IRON, FLAME, 0.2, h * 1.59, s.count(3, 1), 0.51, 0.32, i + 1);
      if (!s.low && s.left) {
        const ash = s.at(stroke, 0.23 * sign, 0.15, -0.11);
        s.line(ash, s.at(ash, 0.41 * k * sign, 0.13, -t), IVORY, GRAIN, 0.139, 1.54 * h);
      }
    }
    if (!s.low) {
      s.bend(tip, s.at(mid, 0, -0.23, 0.09), outer, IRON, FLAME, 0.235, h * 1.31, 4, 0.4, 0.07, i);
      s.line(tip, endPoint, IVORY, SHINE, 0.115, h * 1.63);
      for (let j = 0; j < 4; j++) {
        const v = (j + 0.27) / 4,
          pt = s.q(endPoint, mid, outer, v);
        s.line(
          pt,
          s.at(pt, sign * (0.33 + 0.55 * k), (0.19 + 0.46 * k) * sign, 0.4 * (1 - v)),
          j % 2 ? IRON : IVORY,
          CHIP,
          0.134,
          h * (1.06 - 0.4 * v),
          0.07,
          0.05,
          i + j
        );
      }
    }
    if (t < 0.11)
      s.bit(endPoint, s.x * 2 + sign * s.z * 3, 2.2 + sign * 2, s.z * 2 - sign * s.x * 3, IVORY, "'", 0.22, -12);
  }
  if (end || i === 4) {
    const root = c.pin.hand;
    const thrust = c.pose.tip;
    s.line(thrust, root, IVORY, SHINE, 0.175, 1.76 * a, 0.09, 0.21 * a);
    if (end) {
      const v = out(t / 0.2),
        f = 1 - gate(t, 0.1, 0.38);
      // A long stroke disintegrates along the thrust vector, broken
      // at the middle so the target remains visible through the point.
      for (let j = -1; j <= 1 && s.left; j += 2) {
        const u = j > 0 ? 1 : -1;
        const start = s.at(thrust, u * 0.19, 0.073, -0.07);
        const tip = s.at(start, u * (0.21 + 0.41 * v), -0.27 * v, 0.28 + 1.1 * v);
        s.line(start, tip, j < 0 ? IRON : GOLD, SHINE, 0.225, 1.83 * f, 0.073, 0.37 * f);
        if (!s.low && s.left) {
          const ink = s.at(tip, 0.18 * j, 0.094, 0.11);
          s.line(ink, s.at(ink, 0.34 * j, -0.15, 0.53 * v), IVORY, CHIP, 0.16, 1.54 * f);
        }
      }
      spall(s, thrust, t, IRON, CHIP, s.count(10, 2), 6, 3.7, 1.04, 23, 0.32, 1.34);
    }
  } else {
    const count = s.count(held ? 9 : 5, 2);
    for (let j = 0; j < count && s.left; j++) {
      const r = rand(j + 7 * i + 3),
        b = t - 0.017 * j;
      if (b < 0) continue;
      const p = c.past[min(j, c.n - 1)]?.tip ?? c.pin.tip;
      const q = s.mix(c.pin.tip, p, 0.66);
      const side = sign * (1.1 + 2 * r);
      s.kick(
        q,
        side * s.z - 1.6 * s.x,
        1.3 + 2 * r,
        1.6 * -s.z - side * s.x,
        b,
        13,
        j % 3 ? IVORY : IRON,
        0.13,
        (1 - gate(b, 0.02, 0.29)) * 1.22,
        0.07,
        THREAD
      );
    }
  }
  if (t < 0.12) shed(s, tip, IRON, i % 2 ? "'" : '7', 1.42, 1.85, t * 40 + i);
  // The last overhead opens slowly, but clears before the next flit.
  if (held && t < 0.19 && s.left) {
    const p = c.pin.tip;
    s.line(s.mix(c.pin.hand, p, 0.8), tip, IVORY, EDGE, 0.22, 1.2 * a, 0.07, 0.34 * a);
    if (!s.low) spall(s, p, t, IVORY, THREAD, 6, 4, 2, 2.65);
  }
  if (end && t > 0.015) {
    s.face(c.yaw2);
    const p = c.pin.tip,
      fall = 1 - gate(t, 0.115, 0.45);
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const b = s.at(p, j * (0.4 + t), 0.3 + t, -0.44);
      s.bend(
        p,
        b,
        s.at(p, j * (0.54 + 1.1 * t), 0.12 - t, -1.77),
        j === 1 ? FIRE : IVORY,
        THREAD,
        0.19,
        1.47 * fall,
        s.count(4, 2)
      );
    }
  }
}
function lotus(s, c) {
  const t = c.after;
  if (c.feint || t > 0.67) return;
  if (t < 0) {
    const u = c.open;
    if (u > 0.18) {
      s.line(c.pose.tip, c.pose.hand, IVORY, EDGE, 0.14, 0.56 * u, 0.046, 0.17);
      follow(s, c, 'tip', GOLD, THREAD, 0.12, 0.79 * u, 0.112);
    }
    return;
  }
  const p = c.pin.base;
  const bloom = out(t / 0.21),
    h = 1 - gate(t, 0.16, 0.64);
  // Petals unfold in the cut order. Leave the two nearest the player open.
  const n = s.count(7, 3);
  for (let j = 0; j < n; j++) {
    const angle = c.yaw2 + 0.69 + 4.84 * (j / (n - 1)),
      k = max(0, t - (j * 0.065) / n);
    const u = out(k / 0.23),
      l = (1.2 + u * 1.49) * (0.85 + 0.15 * sin(7 * j + 2));
    const a = s.polar(p, angle - 0.62, 0.66 + 0.56 * u, 0.19);
    const b = s.polar(p, angle - 0.42, l * 1.12, 0.27 + 0.36 * u);
    const z = s.polar(p, angle, l, 0.14 + 0.35 * gate(t, 0.06, 0.29) + 0.42 * t);
    s.bend(z, b, a, j % 2 ? GOLD : IVORY, EDGE, 0.137 + 0.061 * u, h * u * 1.31, 3, 0.56, 0.26, j);
    if (!s.low) {
      const v = s.polar(p, angle - 0.15, l * 0.66, 0.13);
      s.bend(z, v, a, IRON, THREAD, 0.134, 0.94 * h * u, 2, 0.3, 0.24, j);
    }
    if (k > 0.09 && k < 0.21 && j % 2 === 0) shed(s, z, GOLD, "'", 1.2, 0.93, j);
  }
  if (t < 0.2) follow(s, c, 'tip', FIRE, FLAME, 0.29, 0.96 * (1 - t / 0.2), 0.16, 0.14, 6);
}
function tide(s, c) {
  const t = c.after,
    u = c.u,
    p = c.pose;
  if (t > 0.54 || c.feint) return;
  if (t < 0) {
    if (u < 0.07) return;
    const n = s.count(8, 3);
    for (let j = 0; j < n; j++) {
      const v = (j + 0.5) / n,
        x = rand(j + 7),
        a = fract(u * 1.54 + x);
      const side = (j % 2 ? 1 : -1) * (0.63 + 0.85 * x);
      const end = s.mix(s.at(p.base, side, 0.16, -2.4 * v), p.tip, a);
      const h = (0.38 + u) * wave(a);
      s.line(end, s.at(end, side * 0.24, 0.13, -0.35), j % 3 ? DUSK : IVORY, THREAD, 0.168, h);
    }
    if (t < -0.28) return;
  }
  const burst = gate(t, -0.22, -0.015) * (1 - gate(t, 0.055, 0.32));
  follow(s, c, 'tip', IVORY, SHINE, 0.21, 1.56 * burst, 0.192);
  for (let j = 0; j < s.count(5, 2); j++) {
    const first = c.past[min(c.n - 1, j + 2)];
    if (!first) continue;
    const r = j % 2 ? 1 : -1,
      h = 0.24 + 0.23 * j;
    const a = s.at(p.base, r * 0.44, h),
      b = s.at(first.base, r * 0.68, h - 0.12);
    s.bend(
      a,
      s.at(s.mix(a, b, 0.64), r * 0.27, 0.13),
      b,
      j === 0 ? IVORY : MOON,
      RIFT,
      0.23,
      burst * 1.48,
      s.count(3, 2),
      0.2,
      0.1,
      j
    );
  }
  if (t >= 0) {
    s.face(c.yaw2);
    spall(s, c.pin.tip, t, IVORY, THREAD, s.count(10, 3), 5.4, 2.4, 1.54, 12, 0.42, 1.3);
    if (t < 0.19) shed(s, p.tip, IVORY, '7', 0.84, 1.7, t * 32);
  }
}
function qi(s, c, d) {
  const storm = c.name === 'qiStorm',
    rain = c.name === 'emberFan',
    single = !storm && !rain;
  const tone = rain ? FIRE : storm ? IRON : IVORY;
  const shots = d.fx?.crescents ?? empty;
  let n = 0;
  for (const q of shots) if (q.alive && !q.done && q.attack === c.name) n++;
  if (n === 0 && c.act) {
    const p = c.pose.tip,
      u = c.u;
    if (c.form) {
      drawIn(s, p, u, tone, THREAD, 0.68, 0.91, s.count(single ? 5 : 4, 2), 0.83, s.now);
      if (single) s.line(p, c.pose.hand, GOLD, EDGE, 0.124, u * 1.01);
    }
    if (c.after > -0.11 && c.after < 0.21) follow(s, c, 'tip', tone, SHINE, 0.14, 1.12, 0.105);
    return;
  }
  let index = 0;
  for (const q of shots) {
    if (!q.alive || q.done || q.attack !== c.name || !s.left) continue;
    const dx = q.dx,
      dz = q.dz;
    s.axis(dx, dz);
    const p = s.pt(q.x, 0.57, q.z);
    const flip = index % 2 ? 1 : -1,
      u = gate(q.age, 0, 0.09),
      half = q.half ?? 1;
    const bow = single ? 0.77 : rain ? 0.41 : 0.55,
      wide = half * (single ? 1.12 : 0.96);
    const a = s.at(p, 0, 0.13, bow - (single ? 0.25 : 0));
    const per = floorShare(s.left, n - index++);
    const knots = per >= 13 ? 4 : per >= 8 ? 3 : per >= 4 ? 2 : 1;
    for (let j = -1; j <= 1; j += 2) {
      const K = s.at(p, j * wide * 0.72, 0.15, bow * 0.78),
        b = s.at(p, j * wide, 0.03, single ? -0.22 : 0);
      s.bend(
        a,
        K,
        b,
        single ? GOLD : rain ? FIRE : IVORY,
        rain ? FLAME : SHINE,
        rain ? 0.262 : 0.182,
        rain ? 1.66 : 1.48,
        knots,
        0.51,
        0.64,
        0
      );
      if (per >= 8) {
        const side = j * wide,
          run = u * (single ? 1.65 : rain ? 1.42 : 0.77);
        const up = (single ? 0.55 : rain ? 1.12 : 0.41) + sin(q.age * 17 + j) * 0.18;
        const crest = s.at(p, side * (single ? 1.46 : rain ? 1.38 : 1.1), up * 0.63, -run * 0.38);
        const end = s.at(p, side * (storm ? 0.78 : single ? 1.12 : 0.84), up, -run);
        s.bend(
          b,
          crest,
          end,
          single ? IRON : tone,
          rain ? FLAME : THREAD,
          single ? 0.21 : rain ? 0.27 : 0.17,
          1.18 * u,
          per >= 13 ? 2 : 1,
          0.34,
          0.16,
          0
        );
        if (single && per >= 20) {
          const k = s.at(p, side * 0.6, 0.17, -0.16);
          s.bend(b, k, s.at(end, -side * 0.52, -0.1, 0.32), IVORY, THREAD, 0.118, 0.94 * u, 3, 0.27, 0.16);
          const w = s.at(b, j * 0.11, 0.066, -0.28);
          s.bend(
            w,
            s.at(crest, j * 0.12, 0.22),
            s.at(end, side * 0.3, 0.15, -0.4),
            FIRE,
            FLAME,
            0.203,
            1.46 * u,
            3,
            0.31,
            0.17
          );
        }
        if (u > 0.4 && (j === flip || single))
          s.bit(end, -dx * 1.3, 0.7, -dz * 1.3, tone, j > 0 ? '7' : "'", 0.22, -3.1);
      } else if (j === flip && per >= 3 && per !== 4 && s.left)
        s.line(b, s.at(b, j * 0.18, 0.42, -0.73 * u), tone, THREAD, 0.15, 0.85);
    }
    if (single && per >= 28) {
      // Loose ash is carried between the two curling wings.
      for (let i = 0; i < 7; i++) {
        const v = fract(1.7 * q.age + rand(i + 2)),
          x = (i % 2 ? 1 : -1) * (0.49 + 0.48 * rand(i + 12));
        const h = wave(v) * u;
        const pt = s.at(p, x, 0.1 + 0.6 * v, -v * 1.98);
        s.line(pt, s.at(pt, -x * 0.2, 0.16, -0.24), i % 2 ? GOLD : IVORY, CHIP, 0.122, h);
      }
    }
  }
}
const floorShare = (left, n) => Math.floor(left / max(1, n));
export const ash = { ashFlurry: flurry, lotus, blackTide: tide, ashCrescent: qi, qiStorm: qi, emberFan: qi };
