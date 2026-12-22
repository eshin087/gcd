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
import { stations, hold } from './trench.js';

function toss(s, c, d, e) {
  const p = c.pose,
    t = c.after,
    kick = c.name === 'offertory';
  const limb = kick ? 'foot' : 'hand';
  if (c.i === 0) {
    for (let i = 0; i < 2 && s.left; i++) {
      const key = i ? 'foot' : 'other',
        a = p[key],
        v = wave(c.u);
      follow(s, c, key, IRON, FLAME, 0.22, 1.19 * v, 0.18);
      if (s.left && v > 0.19) s.line(a, s.at(a, (i - 0.5) * v, 0.19, -0.72 * v), SAINT, THREAD, 0.133, 0.91 * v);
    }
    return;
  }
  if (c.form) {
    hold(s, c, e, kick ? IRON : SAINT, CHIP, p[limb], 0.144, 1.19);
    if (kick) {
      const a = s.flat(p.other);
      splitGround(s, a, gate(c.u, 0, 0.64), 1.22, s.count(5, 2), IRON, 0.81, 0.41, 0.14, CHIP, 0.58);
      wick(s, p.spine, p.foot, gate(c.u, 0.56, 0.98), SAINT, 0.135, 1.28, 0.46);
    } else {
      const a = s.mix(p.hand, p.off, 0.47),
        v = gate(c.u, 0.04, 0.95);
      for (let j = 0; j < s.count(4, 2) && s.left; j++) {
        const apex = s.at(a, (j % 2 ? -1 : 1) * (0.46 + 0.21 * j), 0.97 + 0.64 * j);
        wick(s, a, apex, v, SAINT, 0.141, 1.02, 0.47, THREAD);
      }
      catchLight(s, p.hand, gate(c.u, 0.57, 1), IVORY, 0.88, 1.23);
    }
  }
  pressure(s, c, limb, kick ? IRON : SAINT, kick ? CHIP : SHINE, t, kick ? 0.24 : 0.191, 0.181, 1.42);
  if (t >= 0) {
    const a = c.pin[limb];
    if (kick) {
      spall(s, a, t, IRON, SHINE, s.count(15, 4), 8.91, 2.34, 0.93, 13, 0.31, 1.47);
      if (s.left) heelDust(s, c.pin.other, t, IRON, 1.21);
    } else {
      bevel(s, c, 'hand', 'off', SAINT, IVORY, RAY, (1 - gate(t, 0.05, 0.23)) * 1.22, 0.187, 0.18);
      if (s.left) spall(s, a, t, GOLD, GRAIN, s.count(9, 2), 5.82, 3.16, 1.55, 11, 0.44, 0.91);
    }
  }
}
export const offering = { offertory: toss, relic: toss };

// Two bronze bands part at the rivets. The back edge briefly catches
// white light. Fragments roll in the direction of travel, land, go dark.
// Keep a sightline through the footprint and avoid a closed warning ring.
export function brokenLip(s) {
  const q = s.app.urn,
    t = s.app.clock - q.at;
  if (t < 0 || t >= 0.72) return;
  const p = q.p,
    h = 1 - gate(t, 0.15, 0.51),
    u = out(t / 0.39);
  s.axis(q.dir.x, q.dir.z);
  const n = s.count(5, 3),
    v = sat(t / 0.49);
  for (let j = 0; j < 2 && s.left; j++) {
    const side = j === 1 ? -1 : 1,
      k = j ? 0.89 : 1;
    const dx = side * (0.37 + 1.98 * u) * k;
    const base = s.at(p, dx, 0.02, 0.34 * u);
    const crest = s.at(base, -side * 0.27, 0.29 + 1.42 * wave(v) * k, 0.41 * v);
    if (h > 0.04) {
      const top = s.at(crest, -side * 0.27 * wave(v), 0.21 + 0.93 * wave(v), 0.62 * v);
      s.line(base, crest, FIRE, FLAME, 0.49, 1.89 * h, 0.27, 1.11 * h, j);
      if (s.left) {
        const heel = s.at(base, -side * 0.49, 0.1, -0.23 - 0.62 * u);
        const crown = s.at(heel, side * (0.16 + 0.48 * v), 0.09 + (j ? 0.84 : 1.59) * wave(sat(v * 1.4)), -0.25 * u);
        s.line(heel, crown, FIRE, FLAME, 0.362, 1.73 * h, 0.148, 0.69 * h, 13 + j);
      }
      if (s.left && !s.low && t < 0.33) {
        const wind = s.at(base, side * 0.23, 0.35 * wave(v), 0.097 + 1.42 * u);
        s.line(s.at(base, -side * 0.18, 0.08, 0.42 * u), wind, IRON, FLAME, 0.282, h * 1.44, 0.19, 0.58 * h, j + 18);
        if (s.left)
          s.line(
            wind,
            s.at(wind, side * 0.48, 0.29 + 0.58 * wave(v), 0.38 * u),
            FIRE,
            FLAME,
            0.281,
            h * 1.38,
            0.04,
            0.16 * h,
            j + 12
          );
      }
      if (s.left && !s.low) s.line(crest, top, IRON, FLAME, 0.317, 1.55 * h, 0.08, 0.38 * h, 8 + j);
      let a = s.at(base, -0.79 * side, 0.19 + 0.19 * u, -0.42 - 0.74 * u);
      for (let i = 1; i <= n && s.left; i++) {
        const r = i / n;
        const b = s.at(
          base,
          side * (-0.79 + (0.76 + 0.27 * j) * wave(r)),
          0.19 + 0.81 * u * wave(r) + (0.19 + 0.39 * u) * r,
          -0.42 - 0.74 * u + r * (1.08 + 1.18 * u)
        );
        s.line(a, b, i === 1 ? IVORY : SAINT, CHIP, 0.15, (i === 1 ? 1.71 : 1.42) * h, 0.112, 1.1 * h, 5 + i);
        a = b;
      }
    }
  }
  const count = s.count(12, 4);
  for (let i = 0; i < count && s.left; i++) {
    const seed = rand(4 + i),
      x = i % 2 ? 1 : -1,
      a = t - 0.097 * seed;
    if (a < 0) continue;
    const limit = 0.32 + 0.32 * seed,
      f = a / limit;
    if (f > 1) continue;
    const z = rand(i + 33) - 0.49,
      speed = 1.28 + 0.83 * seed;
    const b = s.at(
      p,
      x * (0.54 + speed * out(f)),
      0.14 + wave(f) * (0.44 + 1.23 * seed),
      z * (0.74 + 3.61 * out(f)) + 0.42 * f
    );
    const tail = s.at(b, -x * (0.28 - 0.21 * f), -0.25 * cos(PI * f), -0.32 * z);
    const glow = 1 - gate(f, 0.46, 1);
    s.line(b, tail, i % 3 ? IRON : STEEL, i % 3 ? SHINE : CHIP, 0.124, glow * 1.62, 0.068, 0.41 * glow, i);
  }
}
