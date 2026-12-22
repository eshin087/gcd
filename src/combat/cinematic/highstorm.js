// The automatic marks run during ordinary footwork and melee. Their
// clocks, radii and bearings live on the autonomous strike, never on
// the caster. Spend only the assigned fraction of the travelling budget.
import { max, min, sin, cos, gate, rand, out, wave, sat, floor, spin } from './pen.js';
import { GOLD, IVORY, IRON, STEEL, PEARL, RED, VOID, THREAD, SHINE, EDGE, RIFT, GRAIN, CHIP } from './strokes.js';

// In Thunderfall the current climbs out of the dry ring, a gold
// fork leaning into the high leader. The gap closes ONLY at impact.
export function copper(s, q, stop) {
  const u = sat(q.t / q.at),
    form = gate(u, 0.07, 0.64);
  if (form <= 0.03) return;
  const p = s.pt(q.x, 0.12, q.z),
    bend = gate(u, 0.43, 0.96);
  const a = 0.18 + 0.29 * sin(q.x - q.z),
    r = min(1.43, q.r * 0.7);
  const power = form * (1 - 0.25 * gate(u, 0.71, 0.84));
  const root = s.polar(p, a, r * 0.19, 0.04);
  for (let j = -1; j <= 1 && s.left > stop; j += 2) {
    const h = (1.67 + 0.34 * j) * form + 0.74 * bend;
    const t = s.polar(p, a + j * 1.52, r * (0.91 - 0.47 * bend), h);
    const foot = s.polar(p, a + j * 1.74, r * (0.56 - 0.45 * form), 0.11);
    const v = s.polar(p, a + j * 1.57, r * (0.56 - 0.25 * bend), h * 0.4);
    const seed = 41 * j + floor(q.t * 9);
    s.fork(foot, v, GOLD, 0.169, power * 1.24, min(s.left - stop, s.count(4, 1)), 0.26, seed);
    if (s.left > stop)
      s.fork(v, t, j > 0 ? IVORY : GOLD, 0.165, power * 1.49, min(s.left - stop, s.count(4, 2)), 0.27, seed + 37);
    if (s.left > stop && !s.low) {
      const k = s.polar(v, a + j * 0.63, r * 0.57, 0.44);
      s.line(v, k, IRON, EDGE, 0.159, power * 1.66, 0.069, power * 0.61, j);
    }
    if (s.left > stop && bend > 0.06) {
      const b = s.polar(t, a - j * 1.51, 0.74, 0.42);
      s.line(t, b, PEARL, SHINE, 0.181, power * bend * 2.13, 0.059, power * bend * 0.84, j);
    }
  }
  // Small horizontal skips approach the origin, inside the red rim.
  for (let i = 0; i < s.count(5, 1) && s.left > stop; i++) {
    const f = sat(1.8 * u - 0.12 * i),
      b = spin(i) + 0.71;
    const t = s.polar(root, b, (1 - f) * r, 0.05);
    s.line(t, s.polar(t, b, 0.64, 0.085), GOLD, GRAIN, 0.181, 1.51 * wave(f), 0.039, 0.37 * wave(f), i);
  }
}

// In the crater two off-centre points fall past one another like
// an occultation. They leave a missing centre until the stroke.
export function vesper(s, q, stop) {
  const u = sat(q.t / q.at),
    k = gate(u, 0.041, 0.48);
  if (k <= 0.02) return;
  const f = gate(u, 0.21, 0.97),
    a = 0.45 + 1.66 * f + q.x * 0.42;
  const p = s.pt(q.x, 0.1, q.z),
    h = 1.58 + (1 - f) * 1.69;
  const reach = min(1.51, q.r * 0.73) * (0.51 + 0.49 * k) * (1 - 0.72 * f);
  for (let j = -1; j <= 1 && s.left > stop; j += 2) {
    const v = a + j * 0.06,
      head = s.polar(p, v, reach * j, h + j * 0.28);
    const g = k * (0.81 + 0.23 * sin(11 * u + 0.81 * j));
    const tone = j < 0 ? VOID : RED;
    s.dot(head, j < 0 ? PEARL : IVORY, 0.251, 2.09 * g, SHINE);
    if (s.left > stop) {
      const back = s.polar(p, v - 0.86, j * (reach + 0.94), h + 0.28 + 0.26 * j);
      const tail = s.polar(p, v - 1.44, j * (reach + 0.56), h + 1.14 - 0.37 * j);
      s.bend(head, back, tail, tone, RIFT, 0.241, g * 1.97, min(s.left - stop, s.count(5, 2)), 0.26, 0.13, j);
    }
    if (s.left > stop) {
      const hook = s.polar(head, v - 0.93, j * 0.35, 0.396);
      const stem = s.polar(p, v + 1.37, -0.29 * j, h * (1 - 0.68 * f));
      s.line(head, hook, STEEL, SHINE, 0.136, 1.79 * g, 0.037, 0.31 * g, j);
      if (s.left > stop && f > 0.21)
        s.fork(head, stem, tone, 0.164, g * f * 1.41, min(s.left - stop, s.count(3, 1)), 0.26, j + floor(11 * u));
    }
  }
}

// Hot little fingers run over the stone, then tear into flecks.
// Each launch begins behind the actual rim and falls back to it.
export function scatter(s, q, stop, ring) {
  const t = q.age;
  if (t >= 0.587 || s.left <= stop) return;
  const p = q.p,
    power = 1 - gate(t, 0.057, 0.267);
  const hue = ring ? GOLD : VOID,
    warm = ring ? IVORY : RED;
  if (power > 0.07) {
    const top = s.off(p, ring ? 0.13 : -0.09, ring ? 3.68 : 4.33, 0.04);
    s.fork(
      top,
      p,
      ring ? PEARL : STEEL,
      0.243,
      power * 1.98,
      min(s.left - stop, s.count(6, 2)),
      0.43,
      floor(t * 17) + 7
    );
  }
  const N = s.count(7, 3);
  for (let i = 0; i < N && s.left > stop; i++) {
    const a = spin(i) + q.p.x * 0.47,
      k = rand(11 + i),
      u = sat((t - 0.062 * k) / (0.308 + 0.17 * k));
    if (u <= 0 || u >= 1) continue;
    const r = (0.71 + 0.24 * rand(5 + i)) * q.a;
    const v = max(0.001, u - 0.436);
    const slide = 0.32 * u + 0.68 * out(u),
      tail = 0.32 * v + 0.68 * out(v);
    const skew = ring ? 0.19 : -0.62;
    const x = s.polar(p, a + skew * slide, r * slide, 0.047 + (0.15 + 0.22 * k) * wave(u));
    const b = s.polar(p, a + skew * tail, r * tail, 0.037 + (0.047 + 0.13 * k) * wave(v));
    const gain = gate(u, 0, 0.18) * (1 - gate(u, 0.67, 1));
    s.line(x, b, i % 3 ? hue : warm, i % 2 ? EDGE : CHIP, 0.191, 1.68 * gain, 0.094, 0.46 * gain, i);
    if (s.left > stop && !s.low) {
      const tip = s.polar(x, a + (ring ? 2.13 : -1.86), 0.384 + 0.28 * k, 0.08);
      s.line(x, tip, i % 3 ? warm : STEEL, SHINE, 0.146, 1.64 * gain, 0.045, 0.28 * gain, i);
    }
    if (s.left > stop && !s.low && t < 0.21) {
      const y = s.polar(p, a, r * 0.93, 0.056);
      s.fork(p, y, i % 2 ? hue : warm, 0.128, 1.48 * power, min(s.left - stop, 2), 0.24, 21 + i, THREAD);
    }
  }
}
