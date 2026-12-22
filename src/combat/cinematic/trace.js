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

// The bright bevel of a moving blade, with a softer face swept between
// two live attachment points. The second band never projects past the
// actual edge. Skip time before a teleport, plant, new beat or turn.
export function bevel(s, c, outer, inner, tone, face, form, strength, width = 0.173, hold = 0.138, inset = 0.68) {
  if (!s.left || strength < 0.054 || !c.n || c.feint) return;
  let a = c.pose[outer],
    b = c.pose[inner];
  const n = s.count(11, 3);
  let innerA = s.mix(b, a, inset),
    hot = strength;
  for (let i = 0; i < c.n && i < n && s.left; i++) {
    const f = c.past[i],
      h = (s.now - f.at) / hold;
    if (f.strike !== c.i || h > 1) break;
    const p = f[outer],
      q = f[inner],
      len = p.distanceToSquared(a);
    if (len > 8.14) break;
    if (len < 0.001) continue;
    const next = strength * (1 - h),
      r = width * (1 - h * 0.7);
    s.line(a, p, tone, form, width, hot, r, next, i + c.i);
    if (s.left && !s.low) {
      const v = s.mix(q, p, inset);
      s.line(innerA, v, face, THREAD, r * 1.37, hot * 0.76, 0.096, next * 0.43, i + c.i);
      if (s.left && i % 3 === 1 && len > 0.051) s.line(p, v, face, GRAIN, r * 0.68, next * 0.62);
      innerA = v;
    }
    hot = next;
    a = p;
    b = q;
  }
}
export function footfall(s, base, t, tone, size = 1, side = 1, hot = 1, style = CHIP) {
  if (t < 0 || t > 0.44 || !s.left) return;
  const k = 1 - gate(t, 0.023, 0.44),
    v = out(t / 0.44);
  for (let j = 0; j < s.count(7, 2) && s.left; j++) {
    const a = side * (0.34 + rand(j) * 1.86),
      r = size * (0.52 + 0.85 * rand(j + 11)) * v;
    const top = s.flat(base, r * sin(a), 0.157 + 0.39 * wave(t / 0.44) * rand(j + 21), -r * cos(a));
    const end = s.mix(s.flat(base), top, 0.39);
    s.line(top, end, j % 4 ? tone : STEEL, style, 0.138 + 0.092 * rand(j), hot * k, 0.072, 0.12 * k, j);
  }
}
// Stream a few velocity-aligned particles off the most recent sample.
// A clamped length keeps a teleport from looking like a sword stroke.
export function whisk(s, c, part, tone, h, glyph = '.', gravity = -6, power = 0.28) {
  if (!s.tick || !s.bits || h < 0.3 || !c.n) return;
  const a = c.pose[part],
    b = c.past[0],
    p = b[part];
  if (b.strike !== c.i) return;
  const len = a.distanceTo(p);
  if (len < 0.027 || len > 1.56) return;
  const k = min((6 * h) / len, power / max(0.01, s.now - b.at));
  s.bit(a, (a.x - p.x) * k, (a.y - p.y) * k + 0.68, (a.z - p.z) * k, tone, glyph, 0.179 + 0.118 * h, gravity);
}
export function pressure(s, c, part, shade, shape, t, w = 0.2, linger = 0.17, amp = 1) {
  const v = gate(t, -0.131, -0.012) * (1 - gate(t, 0.025, linger));
  if (v < 0.04 || !s.left || c.feint) return 0;
  const p = c.pose[part];
  s.dot(p, shade, w * 1.18, v * 1.4 * amp, shape);
  if (s.left) follow(s, c, part, shade, shape, w, v * amp * 1.26, linger, 0.16, 7);
  if (s.left && s.bits && v > 0.63) whisk(s, c, part, shade, v);
  return v;
}
