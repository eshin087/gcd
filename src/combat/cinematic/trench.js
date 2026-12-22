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

// Each of the three line attacks uses the game's scheduled impacts rather
// than a made-up travelling front. Fairness delays per link remain visible.
export function stations(s, R, actor, move) {
  if (!R?.live || !s.left || !s.app.allows(move)) return;
  const force = actor === 'ring',
    abyss = actor === 'starless';
  const edge = force ? GOLD : abyss ? RUBY : BLUE,
    secondary = force ? IVORY : abyss ? VOID : RED;
  s.axis(R.dx, R.dz);
  for (let i = R.n - 1; i >= 0 && s.left; i--) {
    const t = R.t - R.at[i];
    if (t < -0.18 || t > 0.42) continue;
    const p = s.pt(R.x[i], 0.123, R.z[i]),
      side = i & 1 ? 1 : -1;
    if (t < 0) {
      if (R.quiet) continue;
      const v = -t / 0.18;
      for (let j = 0; j < s.count(2, 1) && s.left; j++) {
        const a = s.flat(p, (j ? -1 : 1) * side * (0.45 + 0.38 * v), 0.096);
        s.line(a, s.off(a, 0, 0.19 + 0.21 * v), edge, GRAIN, 0.108, 0.74 * wave(v));
      }
      continue;
    }
    const h = 1 - gate(t, 0.024, 0.42);
    for (let j = 0; j < s.count(4, 2) && s.left; j++) {
      const a = j % 2 ? 1 : -1,
        m = rand(i * 6 + j),
        k = out(t / 0.39);
      const b = s.flat(p, a * (0.44 + 0.49 * k + 0.19 * m), 0.117, (j - 1) * 0.38);
      const top = s.at(
        b,
        a * (force ? 0.61 : abyss ? -0.41 : 0.37) * k,
        (force ? 0.53 : abyss ? 1.32 : 0.32) * wave(t / 0.42),
        m * 0.34
      );
      s.line(
        b,
        top,
        j === 0 ? secondary : edge,
        force ? SHINE : abyss ? RIFT : CHIP,
        0.196,
        1.41 * h,
        0.094,
        0.79 * h,
        i + j
      );
      if (s.left && j === 1 && !s.low) {
        const heel = s.at(b, 0, 0.017, -0.69);
        s.line(b, heel, secondary, THREAD, 0.139, h);
      }
    }
    if (s.left && !s.low)
      spall(s, p, t, secondary, CHIP, 3, force ? 6.4 : 4.8, force ? 2.87 : 2.1, 1.171, 13, 0.33, 0.84, i * 17);
  }
}
// Spokes attach to the carried object. They shorten during the pull, then
// stop altogether on release, leaving the flight clear.
export function hold(s, c, e, tone, kind, origin, width = 0.118, heat = 0.92, limit = 4) {
  let i = 0;
  for (const q of e.cargo.list) {
    if (!q.live || q.move !== c.name || q.state !== 3 || !s.left) continue;
    const b = q.p,
      dist = b.distanceToSquared(origin);
    if (dist < 0.16 || dist > 15 * 15) continue;
    const a = origin;
    const t = fract(s.now * 2.16 + q.id * 0.683);
    const p = s.mix(a, b, t),
      k = s.mix(a, b, min(1, t + 0.202));
    s.line(p, k, tone, kind, width, heat * wave(t), 0.058, 0.45 * heat * wave(t));
    if (s.left && !s.low) {
      const r = s.off(b, cos(t * tau) * 0.31, 0.29, sin(t * tau) * 0.31);
      s.line(b, r, tone, kind, 0.167, heat, 0.09, 0.31 * heat);
    }
    if (++i === limit) break;
  }
}
