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

// Small units shared by the change-of-form sequences. u is always the
// character's motion time. stop/hot and tint come from the individual
// performance. Avoid filling a closed disc over an actor.
export function wick(s, a, b, t, tone, width = 0.152, h = 1, span = 0.32, style = SHINE) {
  if (!s.left || t <= 0 || t >= 1 || !ok(a) || !ok(b)) return;
  const v = gate(t, 0, 1 - span * 0.42),
    tail = gate(t, span, 1);
  s.line(s.mix(a, b, v), s.mix(a, b, tail), tone, style, width, h * tent(t, 0.41), width * 0.51, h * 0.47 * wave(t));
}
export function catchLight(s, p, t, tone, size = 1, hot = 1) {
  if (t <= 0 || t >= 1 || !s.left || !ok(p)) return;
  const glow = hot * tent(t, 0.19),
    w = size * (0.17 + 0.31 * wave(t));
  const x = s.viewX * w,
    z = s.viewZ * w;
  s.dot(p, tone, 0.223 * size, 1.41 * glow, BEAD);
  if (s.left)
    s.line(s.off(p, -x, -0.023, -z), s.off(p, x, 0.023, z), IVORY, SHINE, 0.133, 1.33 * glow, 0.096, 0.81 * glow);
  if (!s.low && s.left) s.line(s.off(p, 0, -w * 0.59), s.off(p, 0, w * 0.62), tone, SHINE, 0.144, glow);
}
export function corona(s, p, t, tone, size = 1, heat = 1, hot = false) {
  if (!s.left || t <= 0 || t >= 1 || !ok(p)) return;
  const h = wave(t) * heat,
    n = s.count(hot ? 6 : 4, 2);
  for (let j = 0; j < n && s.left; j++) {
    const a = spin(j),
      k = rand(j + 16),
      v = fract(t * (2.15 + 0.56 * k) + j * 0.371);
    const r = size * (0.11 + 0.31 * k),
      rise = size * (0.39 + 0.51 * k);
    const root = s.polar(p, a, r, 0.06 * size);
    const below = s.polar(root, a + 1, 0.13 * size, (-0.18 + 0.61 * v) * rise);
    const top = s.polar(root, a - 0.45, r * 0.61, (0.33 + 0.66 * wave(v)) * rise);
    const middle = s.polar(root, a + 0.3, r * (0.41 + 0.71 * wave(v)), rise * 0.61);
    s.bend(
      below,
      middle,
      top,
      hot && j === 2 ? IVORY : tone,
      FLAME,
      0.174 * size,
      h * (0.64 + 0.49 * wave(v)),
      s.count(3, 1),
      0.25,
      0.09,
      j
    );
  }
}
export function flakes(s, p, t, tone, kind, n, r, depth, lift, gain = 1, fall = false, seed = 0) {
  if (!s.left || t <= 0 || t >= 1 || !ok(p)) return;
  for (let j = 0; j < n && s.left; j++) {
    const a = spin(j + seed),
      v = rand(j + seed + 21),
      u = (t - 0.22 * v) / (0.49 + 0.28 * rand(j + 7));
    if (u < 0 || u > 1) continue;
    const yaw = a + (j & 1 ? 1 : -1) * u * 0.44,
      spread = r * (0.35 + 0.71 * v);
    const rise = fall ? lift * lerp(1.21, -0.13, u) : lift * (0.3 + 0.71 * v) * wave(u);
    const x = s.polar(p, yaw, spread * (fall ? 0.83 : out(u)), rise + 0.093);
    const w = 0.087 + 0.18 * depth * v;
    const m = s.off(x, w * cos(11 * v + u * 6), w * sin(a + u * 7), w * cos(a + u * 11));
    s.line(x, m, tone, kind, 0.143, gain * wave(u), 0.07, 0.24 * wave(u), j);
  }
}
export function heelDust(s, p, t, tone, r, h = 1) {
  if (t < 0 || t > 0.46 || !s.left) return;
  const low = s.flat(p);
  for (let j = 0; j < s.count(5, 2) && s.left; j++) {
    const yaw = spin(j),
      u = out(t * 3.78) * (0.64 + 0.36 * rand(j));
    const a = s.polar(low, yaw, u * r),
      b = s.polar(low, yaw - 0.19, r * u * 0.53);
    const k = 1 - gate(t, 0.05, 0.44);
    s.line(a, b, tone, CHIP, 0.137 + 0.072 * rand(5 + j), k * h, 0.06, k * 0.16, j);
  }
}
