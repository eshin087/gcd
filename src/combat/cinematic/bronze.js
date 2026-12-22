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

function block(s, c) {
  const b = s.d.terrain?.cur?.piece;
  if (!b) return null;
  return s.pt(b.x, b.kind === 'bell' ? 0.92 : 1.23, b.z);
}
function pillarFall(s, c) {
  const t = c.after,
    b = block(s, c),
    p = c.pose;
  if (c.form) {
    wick(s, p.hand, p.tip, gate(c.u, 0.13, 0.93), IVORY, 0.17, 1.26);
    if (b && c.u > 0.34) wick(s, b, s.off(b, 0, 1.58), gate(c.u, 0.34, 0.95), GOLD, 0.184, 1.46, 0.24, GRAIN);
  }
  const h = gate(t, -0.14, -0.05) * (1 - gate(t, 0.06, 0.26));
  if (h > 0.05) bevel(s, c, 'tip', 'hand', IVORY, GOLD, SHINE, h * 1.41, 0.197, 0.16);
  if (t >= 0 && b) {
    if (s.left && t < 0.51) {
      const w = min(1.68, (s.d.terrain.cur.piece.r || 0.55) + 0.27),
        k = gate(t, -0.024, 0.06) * (1 - gate(t, 0.16, 0.5));
      const a = s.at(b, -w, 0.36),
        z = s.at(b, w, -0.23);
      s.line(a, z, GOLD, SHINE, 0.23, 2.13 * k, 0.192, 1.32 * k);
      if (s.left) s.line(z, s.at(b, w * 0.69, 0.18), IVORY, CHIP, 0.19, k * 1.6, 0.114, 0.46 * k);
      if (!s.low && s.left) s.line(a, s.at(b, -w * 0.71, -0.1), IVORY, CHIP, 0.192, k * 1.7);
    }
    spall(s, b, t, IVORY, CHIP, min(s.left, s.count(14, 4)), 6.45, 3.07, 1.52, 14, 0.42, 1.51);
  }
}
function lanternKick(s, c) {
  const t = c.after,
    q = s.sig.cargo.latest(),
    p = c.pose;
  if (c.form && c.u > 0.13) wick(s, p.other, p.foot, gate(c.u, 0.13, 1), GOLD, 0.129, 0.96);
  pressure(s, c, p.foot.y > p.other.y ? 'foot' : 'other', GOLD, SHINE, t, 0.206, 0.193, 1.38);
  if (t >= 0 && t < 0.48 && q.move === c.name) {
    const o = s.pt(q.source.x, 0.28, q.source.z);
    spall(s, o, t, FIRE, FLAME, s.count(9, 3), 5.24, 3.1, 1, 15, 0.45, 1.36);
    // Allow a glimmer at launch only. Flight follows the fixture in cargo.
    if (t < 0.19 && q.live && s.left && q.source?.kind === 'lantern') corona(s, q.p, wave(t / 0.19), FIRE, 0.68, 0.91);
  }
}
function bellToll(s, c) {
  const t = c.after,
    p = c.pose;
  if (c.form) wick(s, p.hand, p.tip, gate(c.u, 0.24, 0.94), GOLD, 0.16, 1.17);
  if (t > -0.109 && t < 0.186)
    bevel(s, c, 'tip', 'hand', GOLD, IVORY, RAY, 1.29 * wave((t + 0.11) / 0.3), 0.154, 0.141, 0.54);
  const b = block(s, c);
  if (!b || t < 0) return;
  const f = c.last ? 1.29 : 1;
  // The bronze body shivers like a tuning fork. On each impact a pair
  // of short wakes race round the shoulder, out of phase with the lip.
  if (t < 0.43) {
    const h = 1 - gate(t, 0.08, 0.43),
      g = 1.68 * f * h,
      turn = c.i % 2 ? -1 : 1;
    const r = min(1.92, max(0.79, s.d.terrain.cur.piece.r * 0.97));
    const u = sat(t / 0.43);
    for (let i = -1; i <= 1 && s.left; i += 2) {
      const heading = atan2(s.x, s.z) + PI;
      const v = heading + i * (0.34 + u * 2.45),
        base = s.polar(b, v, r + 0.12 * sin(28 * t), 0.021);
      const behind = s.polar(b, v - i * (0.46 + 0.52 * wave(u)), r, 0.23 * turn * i);
      s.line(base, behind, i === turn ? GOLD : IVORY, SHINE, 0.263, g, 0.186, g * 0.64, i + 5);
      if (s.left)
        s.line(base, s.off(base, 0.061, 0.34 + 0.41 * wave(u), -0.09), GOLD, RUSH, 0.231, g, 0.135, g * 0.42, i + 9);
      if (!s.low && s.left) {
        const lip = s.polar(b, v - i * 0.37, r * 0.92, 0.48 + 0.14 * turn * i);
        s.line(lip, s.at(behind, i * 0.25, 0.52), GOLD, EDGE, 0.213, g * 0.83, 0.126, g * 0.39);
      }
    }
  }
  if (t < 0.29 && s.left) catchLight(s, b, t / 0.29, IVORY, f, 1.41 * f);
  if (t < 0.49)
    for (let i = 0; i < s.count(6, 2) && s.left; i++) {
      const v = sat(t / 0.49),
        a = spin(i),
        r = out(v) * 0.89 * f;
      const pt = s.polar(b, a, r, 0.22);
      s.line(pt, s.off(pt, 0, 0.21 + 0.4 * wave(v)), i % 3 ? GOLD : IVORY, RUSH, 0.141, 1.19 * f * wave(v));
    }
}
// The three fronts use the actual radius, in order of arrival. Spend the
// first strokes on each wave in turn before sketching a second crest.
// Narrow arcs so the chord stays inside the width of the existing front.
export function tolls(s, c, d, e) {
  const rings = d.terrain?.rings;
  if (!rings || !s.app.allows('bellToll')) return;
  const hero = s.p.position;
  for (let j = 0; j < s.count(7, 3) && s.left; j++) {
    let live = false;
    for (const a of rings) {
      if (!a.alive || !s.left || a.r <= 0.17) continue;
      const r = a.r,
        dx = hero.x - a.x,
        dz = hero.z - a.z;
      const range = hypot(dx, dz),
        spent = 1 - gate(r - range, 1.8, 6.6);
      if (spent < 0.071) continue;
      live = true;
      const k = a.heavy ? 1.18 : 1;
      const weight = k * spent,
        theta = atan2(dx, dz),
        p = s.pt(a.x, 0.136, a.z);
      const dir = j % 2 ? -1 : 1;
      const angle = theta + dir * (j === 0 ? -0.083 : j === 1 ? 0.36 : j === 2 ? 0.37 : ((j + 1) >> 1) * 0.43);
      const peak = 0.73 + 0.23 * sin(a.age * 10 + j * 2.63 + a.seed);
      const length = min(0.319, (2.76 + 0.77 * peak) / r);
      const hot = weight * (j === 0 ? 1.63 : 1.47);
      const head = s.polar(p, angle, r * 0.994, 0.171 + 0.092 * peak);
      const tail = s.polar(p, angle + dir * length, r * 0.991, 0.087);
      s.line(head, tail, a.heavy ? IVORY : GOLD, SHINE, 0.234 * k, hot, 0.155, hot * 0.54, j);
      if (!s.low && s.left && j < 4) {
        const inset = max(0.11, r - 0.23),
          a0 = s.polar(p, angle + dir * 0.027, inset, 0.21);
        const a1 = s.polar(p, angle + dir * 0.079, inset - 0.14, 0.19 + 0.77 * peak * k);
        s.line(a0, a1, j % 2 ? GOLD : IVORY, RUSH, 0.215, 1.47 * weight, 0.102, 0.39 * weight, j + 7);
        if (s.left && j < 2) {
          const second = s.polar(p, angle + dir * length * 0.65, inset, 0.034);
          s.line(a0, second, IVORY, GRAIN, 0.191, 1.27 * weight, 0.16, 0.69 * weight, j);
        }
      }
    }
    if (!live) break;
  }
}
function swallowReturn(s, c, d) {
  const t = c.after,
    q = d.terrain?.cur,
    p = c.pose;
  if (c.form && c.u < 0.66) {
    const f = p.foot.y > p.other.y ? p.other : p.foot;
    catchLight(s, f, gate(c.u, 0.41, 0.66), GOLD, 0.83, 0.96);
    if (q?.piece) {
      const b = q.piece,
        k = s.pt(b.x, b.h, b.z);
      wick(s, s.off(k, 0, -1.69), k, gate(c.u, 0.26, 0.67), IVORY, 0.13, 1);
    }
  }
  const k = gate(c.u, 0.59, 0.76) * (1 - gate(t, 0.038, 0.197));
  if (k > 0.09) {
    follow(s, c, 'tip', IVORY, SHINE, 0.193, 1.48 * k, 0.203);
    follow(s, c, 'off', GOLD, THREAD, 0.115, k, 0.126);
    whisk(s, c, 'tip', GOLD, k);
  }
  if (t >= 0) heelDust(s, c.pin.foot, t, IVORY, 1.33, 0.7);
}
function flag(s, c, kind) {
  const volley = kind === 1,
    fan = kind === 2,
    t = c.after,
    p = c.pose;
  const foot = p.foot.y > p.other.y ? 'foot' : 'other';
  if (c.form && c.u > 0.12) {
    const f = gate(c.u, 0.16, 0.94);
    const n = fan ? 3 : 1;
    for (let i = 0; i < n && s.left; i++) {
      const a = s.flat(p.base, (i - (n - 1) * 0.5) * 0.61, 0.088, 0.72);
      const b = s.at(a, volley ? 0.17 * (c.i - 1) : 0, 0.16, 0.51);
      wick(s, a, b, f, fan ? IVORY : GOLD, 0.14, 1.01, 0.39, GRAIN);
    }
  }
  // A tuft under the foot at the turn. Only the actual stone leaves it.
  const lift = wave((t + 0.19) / 0.36);
  if (lift > 0.05) {
    const pivot = p[foot],
      turn = c.i % 2 ? 1 : -1;
    for (let i = 0; i < s.count(5, 2) && s.left; i++) {
      const f = i / 5,
        k = 0.41 + 0.49 * f;
      const a = s.at(pivot, turn * (0.17 + f * 0.54), 0.04 + 0.21 * lift, -0.21 + 0.37 * f);
      const z = s.at(a, -turn * (0.41 + f * 0.21), -0.16, -k);
      s.line(a, z, volley && turn > 0 ? IVORY : GOLD, i % 2 ? CHIP : THREAD, 0.19, 1.56 * lift, 0.094, 0.72 * lift, i);
    }
  }
  pressure(s, c, foot, volley && c.i === 1 ? IVORY : GOLD, CHIP, t, 0.184, 0.16, fan ? 1.43 : 1.22);
  if (t >= 0) {
    const a = s.flat(c.pin[foot]);
    if (fan) splitGround(s, a, t / 0.28, 1.32, s.count(4, 1), IVORY, 1.13, 0.07, 0.136);
    else if (volley) spall(s, a, t, c.i % 2 ? GOLD : IVORY, GRAIN, 6, 3.46, 1.77, 0.52, 13, 0.29, 1.28, c.i * 9);
    else footfall(s, a, t, GOLD, 1.45, -1, 1.07, THREAD);
  }
}
export const bronze = {
  pillarFall,
  lanternKick,
  bellToll,
  swallowReturn,
  flagKick: (s, c) => flag(s, c, 0),
  flagVolley: (s, c) => flag(s, c, 1),
  flagFan: (s, c) => flag(s, c, 2),
};
