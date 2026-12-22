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
import { bevel, footfall, whisk, pressure } from './trace.js';
import { wick, catchLight, corona, flakes, heelDust } from './ceremony.js';

// The disciple travels in long, thin strokes. His ghosts belong on the
// side he left. No connection is drawn across a flit.
function skates(s, c, ghost = false) {
  const t = c.after,
    u = c.u,
    p = c.pose;
  if (t > 0.171 || !s.left) return;
  const hot = gate(u, 0.215, 0.568) * (1 - gate(t, -0.073, 0.137));
  if (hot < 0.08) return;
  const base = p.base,
    side = c.i % 2 ? 1 : -1;
  // Bend the two skids along the approach he actually took. The stroke
  // widens behind the foot, runs towards the old print, then lifts clear.
  if (c.n > 1) {
    const f = c.past[min(c.n - 1, 8)];
    const d = base.distanceTo(f.base);
    if (f.strike === c.i && d > 0.121 && d < 7) {
      const k = min(1, d * 0.81),
        draw = min(1, 2.82 / d) * (1 - 0.46 * gate(t, -0.179, 0.062));
      const shade = ghost ? IVORY : c.name === 'glideKick' ? STEEL : IRON;
      for (let j = 0; j < 2 && s.left; j++) {
        const a = side * (j ? -1 : 1),
          e = rand(j + c.i + 3);
        const start = s.flat(base, a * (0.279 + 0.18 * k), 0.13, -0.079);
        const root = s.mix(base, f.base, draw * (j ? 0.78 : 1));
        const knot = s.flat(s.mix(base, root, 0.52), a * (0.83 + 0.51 * k), 0.41, -0.19);
        const tip = s.flat(root, a * 0.369, 0.17 + 0.39 * e, -0.38 * k);
        const light = (0.62 + 0.38 * k) * hot;
        s.bend(
          start,
          knot,
          tip,
          j ? (ghost ? STEEL : IVORY) : shade,
          j ? THREAD : SHINE,
          j ? 0.264 : 0.305,
          light * (j ? 1.61 : 1.79),
          s.count(4, 2),
          0.21,
          0.24,
          j
        );
        if (!s.low && s.left) {
          const z = s.q(start, knot, tip, 0.34);
          const lift = s.at(z, 0.23 * a, 0.41 + 0.21 * e, -0.74);
          s.line(z, lift, ghost ? STEEL : IRON, THREAD, 0.22, light * 1.55, 0.097, light * 0.32, j);
          if (s.left && j === 0) s.line(knot, s.at(tip, a * 0.48, 0.21, 0.04), shade, CHIP, 0.211, light * 1.41);
        }
      }
    }
  }
  if (ghost && s.left && t < -0.017) {
    const v = gate(u, 0.108, 1),
      h = wave(v) * 1.39,
      src = c.load;
    if (src.base.distanceToSquared(p.base) > 0.26) {
      // A head, a bent elbow and a weapon left in the original pose.
      const trail = s.at(src.spine, 0.059 * side, 0.09 + 0.48 * v, -0.16 * v);
      s.line(src.head, trail, IVORY, THREAD, 0.412, h * 1.2, 0.28, h * 0.47);
      if (s.left) s.line(src.hand, src.tip, IRON, SHINE, 0.261, h * 1.23, 0.11, h * 0.42);
      if (s.left && !s.low) {
        s.line(src.hand, trail, STEEL, THREAD, 0.229, h);
        flakes(s, src.spine, v, IVORY, GRAIN, 7, 1.36, 0.58, 0.48, 0.96);
      }
    }
  }
}
// Mica lifts from the blade along the outside of the cut, staying
// just clear of its grey trail. On a thrust it parts into two slim
// shavings. Use the arm vector to retain the bevel in profile.
function temper(s, c, heat, wide) {
  const t = c.after,
    tip = c.pose.tip,
    hand = c.pose.hand;
  const j = c.i,
    key = c.name;
  if (!c.n || !s.left || t < -0.091) return;
  const hot = heat > 1,
    back = key === 'mirrorFeint' || (key === 'glideKick' && j === 1);
  const ink = hot ? FIRE : heat === 1 ? IRON : back ? IVORY : GOLD;
  const l = gate(t, -0.091, -0.001) * (1 - gate(t, 0.063, 0.21));
  if (l < 0.061) return;
  const e = s.mix(hand, tip, 1.117);
  const a = s.mix(hand, tip, 1.246 + 0.14 * l);
  const stab =
    ((key === 'glideKick' || key === 'leapSpin') && c.last) ||
    (key === 'chaseRain' && j === 3) ||
    (key === 'kickBrand' && j === 0);
  if (stab) {
    for (let i = 0; i < 2 && s.left; i++) {
      const side = i ? 1 : -1,
        h = gate(t, -0.052, 0.094),
        d = s.at(a, side * (0.19 + 0.45 * h), 0.18 - 0.37 * h, -0.54 * h);
      s.bend(
        tip,
        s.at(a, 0.11 * side, 0.21, -0.16),
        d,
        i ? ink : IVORY,
        SHINE,
        0.27 * wide,
        l * 2.06,
        s.count(3, 1),
        0.31,
        0.41
      );
      if (s.left && !s.low) s.line(d, s.at(d, side * 0.31, 0.18, -0.81), IRON, CHIP, 0.217, 1.71 * l);
    }
    return;
  }
  const n = min(c.n - 1, s.low ? 4 : 5);
  let sample = n;
  while (sample > 0 && (c.past[sample].strike !== j || s.now - c.past[sample].at > 0.18)) sample--;
  const f = c.past[sample];
  if (f.strike !== j || f.tip.distanceToSquared(tip) > 23) return;
  const r = s.mix(f.hand, f.tip, 1.19 + 0.15 * l);
  const h = gate(t, -0.04, 0.148);
  const side = (c.i % 2 ? 1 : -1) * (back ? -1 : 1);
  const m = s.mix(a, r, 0.56);
  // Push out on the average blade vector. The edge never reverses
  // across an overhead stroke or draws a full ring across the target.
  const spine = s.mix(s.mix(hand, f.hand, 0.57), m, 1.23);
  const crest = s.at(spine, 0.154 * side, 0.114 - 0.16 * h, 0.061);
  s.bend(e, crest, r, ink, hot ? FLAME : SHINE, 0.288 * wide, 2.01 * l, s.count(5, 2), 0.61, 0.51, j);
  if (!s.left) return;
  const start = s.mix(crest, r, 0.22);
  const end = s.at(r, side * (0.11 + 0.31 * h), 0.19 + 0.21 * h, -0.159 * h);
  if (!s.low || wide >= 1) s.line(start, end, hot ? GOLD : IVORY, THREAD, 0.201 * wide, 1.83 * l, 0.087, 0.48 * l, j);
  if (s.low || !s.left) return;
  for (let i = 0; i < 3 && s.left; i++) {
    const p = s.q(e, crest, r, 0.18 + 0.28 * i);
    const q = s.mix(m, p, 1.1 + 0.13 * h),
      u = (0.16 + 0.26 * h) * side;
    s.line(
      q,
      s.at(q, u, 0.19 * rand(j * 4 + i) + 0.28 * h, -0.21 - 0.18 * h),
      i % 2 ? IVORY : IRON,
      CHIP,
      0.226,
      1.68 * l,
      0.08,
      0.18 * l,
      j + i
    );
  }
}
function stroke(s, c, heat = 0, wide = 1, long = 0.162) {
  if (c.feint) return;
  const t = c.after,
    k = gate(t, -0.147, -0.031) * (1 - gate(t, 0.032, long));
  const tip = c.pose.tip;
  if (k < 0.04 || !s.left) return;
  const tone = heat ? GOLD : IVORY,
    ink = heat > 1 ? FIRE : heat ? IRON : STEEL;
  s.line(tip, c.pose.hand, tone, EDGE, 0.169 * wide, k * 1.41, 0.082, k * 0.38);
  temper(s, c, heat, wide);
  bevel(s, c, 'tip', 'hand', tone, ink, heat > 1 ? FLAME : SHINE, k * 1.34, 0.193 * wide, long, 0.66);
  whisk(s, c, 'tip', ink, k, heat > 1 ? '*' : "'", heat ? -4.2 : -7);
  if (s.left && heat > 1 && k > 0.16) s.heat(tip, 0.34, k * 1.29, 'fire');
}
function step(s, c) {
  stroke(s, c, 0, 1.12, 0.21);
  if (!c.last || c.after < 0.05) skates(s, c);
  if (c.after >= 0 && s.left) footfall(s, c.pin.foot, c.after, STEEL, 1.67, 1, 1.16);
}
function heel(s, c, burn) {
  const p = c.pose.foot,
    t = c.after;
  const lift = gate(t, -0.15, -0.031) * (1 - gate(t, 0.057, 0.247));
  if (lift > 0.04) {
    // Fold the slipstream over the outside of the raised boot. Its
    // narrow inner streak shears away as the foot starts down again.
    const h = gate(t, -0.09, 0.17);
    const a = (p.x - c.pose.other.x) * s.z - (p.z - c.pose.other.z) * s.x < 0 ? -1 : 1;
    const outer = s.at(p, a * (1.53 + 0.27 * h), 0.48 - 0.62 * h, -0.39 - 0.31 * h);
    const edge = s.at(p, a * (0.86 + 0.39 * h), 0.22 - 0.31 * h, -1.28 - 1.09 * h);
    s.bend(p, outer, edge, burn ? FIRE : IVORY, burn ? FLAME : SHINE, 0.344, 2.16 * lift, s.count(5, 2), 0.45, 0.41);
    if (s.left) {
      const tail = s.at(p, a * 0.2, -0.17, 0.27);
      const mid = s.at(outer, a * 0.47, -0.22, -0.17);
      const end = s.at(edge, -a * 0.12, -0.18, 0.52);
      s.bend(tail, mid, end, burn ? IRON : GOLD, THREAD, 0.278, lift * 1.69, s.count(4, 2), 0.39, 0.52);
      if (!s.low && s.left)
        s.line(s.q(tail, mid, end, 0.51), s.at(end, a * 0.33, 0.56, 0.75), IRON, CHIP, 0.23, 1.52 * lift);
    }
  }
  if (t < 0) wick(s, s.at(c.pose.base, 0.04, 0.86), p, gate(c.u, 0.32, 0.88), burn ? FIRE : IRON, 0.171, 1.04);
  const v = pressure(s, c, 'foot', burn ? FIRE : IVORY, burn ? FLAME : THREAD, t, 0.244, 0.207, 1.14);
  if (v > 0.36 && s.left) spall(s, p, t, IRON, CHIP, s.count(6, 2), 4.61, 1.47, 0.85, 11, 0.27, 1.17);
  if (s.left) footfall(s, c.pose.other, t + 0.083, burn ? FIRE : STEEL, 1.06, -1, 1.14, burn ? FLAME : GRAIN);
}
function cloud(s, c) {
  if (c.i === 2) return heel(s, c, false);
  stroke(s, c, c.i === 1 ? 1 : 0, c.last ? 1.13 : 0.91);
  if (c.i === 0) skates(s, c);
  if (c.last && c.hasPin && c.after < 0.24 && s.left)
    spall(s, c.pin.tip, c.after, IVORY, THREAD, s.count(6, 2), 5.18, 1.72, 0.44, 8, 0.266, 1.14);
}
function leap(s, c, hot) {
  const p = c.pose,
    t = c.after;
  if (c.form && p.base.y > 0.061) {
    const v = wave(gate(c.u, 0.29, 1));
    const a = s.at(p.base, 0, 0.19, -0.18);
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const m = s.at(a, j * 0.83, 0.55, -0.61),
        k = s.at(a, j * 1.21, -0.37, -1.78);
      s.bend(
        a,
        m,
        k,
        hot ? IRON : j < 0 ? GOLD : IVORY,
        hot ? FLAME : SHINE,
        0.298,
        v * 1.78,
        s.count(4, 2),
        0.41,
        0.37
      );
    }
  }
  if (c.hasPin && t >= 0 && t < 0.251) {
    const f = out(t / 0.271),
      lift = 1 - gate(t, 0.045, 0.251);
    const pin = c.pin;
    const point = s.flat(pin.tip, 0, 0.103);
    for (let j = 0; j < 2 && s.left; j++) {
      const a = (j ? 1 : -1) * (c.i === 1 ? 1 : -1);
      const high = s.mix(pin.hand, pin.tip, 0.86);
      const q = s.at(point, a * (0.81 + f * 0.96), 0.148, -0.76 * f);
      const r = s.mix(high, q, 0.69);
      const fold = s.at(r, a * (0.212 + 0.312 * f), 0.599, -0.22);
      const brand = c.name === 'kickBrand';
      const start = brand ? high : point;
      s.bend(
        start,
        fold,
        q,
        hot ? (j ? GOLD : FIRE) : STEEL,
        hot ? FLAME : EDGE,
        0.309,
        1.98 * lift,
        s.count(4, 2),
        0.28,
        0.74
      );
      if (!s.low && s.left) s.line(q, s.at(q, a * 0.49, 0.4, -0.31), IRON, CHIP, 0.213, 1.64 * lift);
    }
  }
  stroke(s, c, hot ? 2 : 0, 1.13, 0.19);
  if (c.hasPin && s.left) footfall(s, c.pin.base, t, hot ? IRON : STEEL, hot ? 1.4 : 1.03, c.i === 1 ? 1 : -1, 1.14);
}
function revolutions(s, c) {
  const t = c.after,
    f = c.i;
  stroke(s, c, c.last ? 0 : 1, c.last ? 1.21 : 1.02, c.last ? 0.154 : 0.224);
  if (c.last || !s.left) return;
  const v = gate(t, -0.195, 0.224),
    h = 1.54 * wave(v);
  if (h < 0.06) return;
  for (let j = 0; j < s.count(4, 2) && s.left; j++) {
    const yaw = c.yaw1 + v * 4.7 + j * 0.96;
    const r = 1.43 + 0.61 * rand(j + f * 5);
    const p = s.polar(c.pose.base, yaw, r, 0.14 + 0.22 * v);
    s.bend(
      p,
      s.polar(c.pose.base, yaw - 0.41, r * 1.14, 0.21),
      s.polar(c.pose.base, yaw - 0.72, r, 0.12),
      f ? IRON : STEEL,
      j % 2 ? GRAIN : THREAD,
      0.261,
      h,
      s.count(3, 1),
      0.41,
      0.29
    );
  }
}
function crane(s, c) {
  if (c.i === 0) return leap(s, c, false);
  if (c.i === 1) return revolutions(s, c);
  stroke(s, c, 0, 1.19, 0.17);
  if (c.hasPin) spall(s, c.pin.tip, c.after, IVORY, SHINE, s.count(7, 2), 6.31, 1.87, 0.31, 7, 0.18, 1.27);
}
function fake(s, c) {
  if (c.feint) {
    // Only the opposite sleeve catches the light. Never complete a
    // blade or give the false preparation a contact beat.
    const k = gate(c.u, 0.04, 0.89);
    const h = wave(k);
    if (h > 0.08 && s.left) {
      const tip = s.at(c.pose.off, 0.68, 0.22 + 0.44 * k, -0.11);
      const curve = s.at(c.pose.left, 0.76, 0.24, -0.15);
      s.bend(c.pose.off, curve, tip, STEEL, THREAD, 0.3, h * 1.11, s.count(4, 2), 0.47, 0.51);
      if (s.left) s.line(c.pose.left, curve, STEEL, MIST, 0.394, h * 0.99);
    }
    if (!s.low) follow(s, c, 'off', STEEL, MIST, 0.209, 0.71 * wave(k), 0.138);
    return;
  }
  stroke(s, c, c.i === 2 ? 1 : 0, c.i === 1 ? 1.21 : 0.94, 0.15);
  if (c.i === 1 && c.hasPin && s.left)
    flakes(s, c.pin.tip, c.after / 0.26, STEEL, THREAD, s.count(6, 2), 0.96, 0.37, 0.57, 1.07);
}
function chase(s, c) {
  const i = c.i;
  if (c.feint) return;
  if (i === 4) skates(s, c);
  if (i === 8 && c.form) wick(s, c.pose.hand, c.pose.tip, gate(c.u, 0.2, 0.89), GOLD, 0.177, 1.21);
  stroke(s, c, i === 4 || i === 7 ? 1 : 0, i === 7 ? 1.19 : 0.84, i === 7 ? 0.184 : 0.131);
  if (c.hasPin && c.after < 0.19 && s.left) {
    const tip = c.pin.tip;
    const h = 1 - gate(c.after, 0.047, 0.181),
      v = out(c.after / 0.223);
    const a = i % 2 ? -1 : 1;
    const r = s.at(tip, a * (0.319 + 0.79 * v), 0.33 - 0.68 * v, 0.41 * v);
    s.line(r, s.at(r, -a * 0.26, 0.59, -0.22), i > 4 ? IRON : IVORY, SHINE, 0.294, 1.83 * h, 0.07, 0.34 * h);
    if (!s.left) return;
    s.kick(tip, s.x, 1.1, s.z, c.after, 13, i > 4 ? IRON : STEEL, 0.159, 1.13 * (1 - c.after / 0.19), 0.078, CHIP);
  }
}
function brand(s, c) {
  if (c.i === 1) return heel(s, c, true);
  if (c.last) return leap(s, c, true);
  stroke(s, c, 2, 1.11);
  if (s.left && c.hasPin) wick(s, c.pin.tip, s.flat(c.pin.tip), c.after / 0.29, IRON, 0.246, 1.33, 0.55, FLAME);
}
function ghost(s, c) {
  stroke(s, c, c.last ? 2 : 0, c.last ? 1.19 : 0.91);
  skates(s, c, true);
  if (c.hasPin && s.left) flakes(s, c.pin.spine, c.after / 0.31, IVORY, GRAIN, s.count(11, 3), 1.59, 0.63, 0.79, 1.14);
}
export function lastRain(s, c, d) {
  const pool = d.fx?.crescents ?? empty;
  let count = 0;
  for (const b of pool) if (b.alive && !b.done && b.attack === 'chaseRain') count++;
  if (!count || !s.app.allows('chaseRain')) return;
  for (const b of pool) {
    if (!b.alive || b.done || b.attack !== 'chaseRain' || !s.left) continue;
    const room = floor(s.left / count--),
      rise = gate(b.age, 0.013, 0.169);
    s.axis(b.dx, b.dz);
    const p = s.pt(b.x, 0.59, b.z),
      half = b.half ?? 1;
    // Warm tips comb the air into falling filaments. Only the leading
    // edge reaches full brightness. Keep the actual fan gaps untouched.
    for (let i = 0; i < min(2, room); i++) {
      const j = i ? 1 : -1;
      const prong = s.at(p, half * j, 0.15, -0.05);
      const start = s.at(p, 0, 0.08, 0.51);
      const k = s.at(p, 0.73 * j * half, 0.23, 0.39);
      s.bend(start, k, prong, GOLD, SHINE, 0.267, 1.69, room >= 10 ? 3 : room >= 6 ? 2 : 1, 0.82, 0.78);
      if (room >= 4 || (!i && room === 3)) {
        const fold = s.at(p, half * j * 0.93, 0.47 + 0.22 * rise, -1.11 * rise);
        const end = s.at(p, 0.55 * j * half, 0.03, -(1.37 + 0.39 * i) * rise);
        s.bend(prong, fold, end, IRON, RUSH, 0.374, 1.86 * rise, room >= 14 ? 3 : room >= 8 ? 2 : 1, 0.27, 0.31);
      }
      if (room >= 12 && s.left) {
        const d = fract(4.9 * b.age + 0.51 * i),
          x = 0.34 + 0.39 * d;
        const q = s.at(p, j * half * x, 0.74 - d * 0.63, -0.15 - 1.44 * d);
        s.line(q, s.at(q, 0.087 * j, 0.36, 0.287), GOLD, THREAD, 0.174, rise * wave(d) * 1.54);
      }
    }
  }
}
export const quill = {
  windStep: step,
  glideKick: cloud,
  leapSpin: crane,
  mirrorFeint: fake,
  chaseRain: chase,
  windSpin: revolutions,
  leapingString: (s, c) => leap(s, c, true),
  kickBrand: brand,
  ghostDash: ghost,
};
