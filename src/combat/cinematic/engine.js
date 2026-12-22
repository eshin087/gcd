import { abs, min, max, sat, rand, gate, out, wave, sin, cos, fract } from './pen.js';
import {
  CARRY,
  CONTACT,
  RED,
  IVORY,
  STEEL,
  GOLD,
  IRON,
  FIRE,
  SHINE,
  CHIP,
  THREAD,
  EDGE,
  FLAME,
  GRAIN,
} from './strokes.js';

// Read the existing fuse, including any wait at the chain limit. The
// gutter sparks are not a clock: the actual red warning owns that beat.
function failing(s, q, h) {
  const f = q.source;
  if (f.state !== 'fuse') {
    q.live = false;
    return;
  }
  const t = f.t,
    w = q.c * 0.974,
    L = q.b,
    v = sat(t / q.limit);
  // Echo the actual carBomb flash in both light bars. Never guess a
  // fuse deadline or repeat a pre-empted warning during a chain.
  const flare = f.flashed && !f.quiet ? 1 - gate(t - q.limit, -0.118, -0.005) : 0;
  if (flare > 0.022) {
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const a = s.at(q.p, w * j, 0.379, L * 0.964 * j),
        z = s.at(q.p, -w * j, 0.379, L * 0.964 * j);
      const p = s.mix(a, z, 0.693);
      s.line(a, z, RED, CARRY + CONTACT, 0.247, 1.63 * flare, 0.208, 1.19 * flare, j);
      if (s.left)
        s.line(p, s.at(p, -0.43 * j, 0.046, 0.037 * j), RED, CARRY + EDGE, 0.371, 2.19 * flare, 0.069, 0.55 * flare, j);
    }
    if (s.low) return;
  }
  const k = h * (f.flashed ? 0.37 : 1) * (0.82 + 0.23 * v);
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const low = s.at(q.p, j * w, 0.481, L * 0.76);
    const mid = s.at(q.p, j * w, 0.439, -L * 0.496);
    const tip = s.mix(low, mid, v);
    const m = s.at(tip, 0.173 * j, 0.18 + 0.31 * rand(j + q.id), -0.127);
    const lick = s.at(tip, 0.033 * j, 0.619 + 0.17 * sin(17 * t + j), -0.186);
    s.line(tip, m, j > 0 ? FIRE : IRON, CARRY + EDGE, 0.237, k * 1.94, 0.144, k * 0.81, j);
    if (s.left) s.line(m, lick, GOLD, CHIP, 0.123, k * 1.34, 0.044, 0.08, j);
    if (s.low) continue;
    if (s.left) s.line(tip, s.mix(low, mid, max(0, v - 0.42)), IRON, THREAD, 0.149, k * 1.18, 0.057, 0.39 * k, j);
    if (s.left) {
      const g = fract(t * 4.33 + j * 0.23);
      const start = s.at(tip, 0.217 * g * j, g * (1.232 - 0.396 * g), -0.187 * g);
      s.line(start, s.at(start, -0.086 * j, -0.168, 0.033), IVORY, CHIP, 0.127, k * wave(g) * 1.49, 0.052, 0.112, j);
    }
  }
}
function burst(s, q, h) {
  const t = q.age,
    r = q.c,
    L = q.b,
    f = h * (1 - gate(t, 0.148, 0.78));
  if (f < 0.025) return;
  // Doors peel in yaw space. A dark gap separates each petal of
  // burning oil. Leading flecks leave the windscreen in its heading.
  const accel = out(t / 0.34);
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const at = s.at(q.p, j * r, 0.448, -0.036);
    const apex = s.at(at, 1.331 * j, 1.76, -0.427);
    const end = s.at(at, j * (1.23 + 0.849 * rand(j + q.id)), -0.171, -1.49);
    const v = gate(t, -0.048, 0.486),
      a = s.q(at, apex, end, v),
      height = 0.521 * wave(v);
    const far = s.at(a, 0.452 * j, height, 0.732);
    s.line(a, far, j < 0 ? GOLD : IRON, CARRY + EDGE, 0.321, f * 2.12, 0.171, f * 0.82, j);
    if (!s.low && s.left)
      s.line(far, s.at(a, 0.538 * j, -0.033, 0.367), IVORY, THREAD, 0.181, 1.74 * f, 0.098, f * 0.51, j);
    if (!s.low && s.left) s.ribbon(at, apex, end, v, max(0, v - 0.26), FIRE, FLAME, 0.297, f * 1.78, 2, 0.26, j);
    if (s.left) {
      const reach = s.flat(q.p, j * (r + 0.41 + 0.957 * accel), 0.087, 0.7 * L * accel);
      const mid = s.flat(q.p, j * (r + 0.742), 0.151, 0.781);
      s.ribbon(
        s.flat(at),
        mid,
        reach,
        0.379 + 0.621 * accel,
        gate(t, 0.049, 0.349),
        GOLD,
        CARRY + CHIP,
        0.316,
        1.89 * f,
        s.count(2, 1),
        0.229,
        j
      );
    }
  }
  const lip = s.at(q.p, 0, 0.449, L * 0.59);
  for (let i = 0; i < s.count(8, 2) && s.left; i++) {
    const a = rand(q.id * 2 + i),
      v = rand(i + 49),
      u = sat((t - 0.034 * v) / (0.296 + 0.31 * a));
    if (u <= 0 || u >= 1) continue;
    const x = (i % 2 ? 1 : -1) * (0.11 + 0.933 * v);
    const p = s.at(lip, x * (0.34 + u * 1.83), wave(u) * (0.49 + 1.87 * a) - 0.38 * u, u * (0.73 + v));
    const anchor = s.at(p, -0.474 * x, -0.438 * cos(3.14 * u), -0.171);
    s.line(p, anchor, i % 2 ? STEEL : GOLD, CARRY + CHIP, 0.196, 2.32 * f * wave(u), 0.112, 0.511 * f, i);
  }
}
export function engines(s, e) {
  const ch = e.vehicles;
  if (!ch || s.left < 2) return;
  const centre = s.g.cameraRig?.focus ?? s.p.position;
  let jets = 0,
    embers = 0;
  for (let i = 0; i < ch.n && s.left; i++) {
    const q = ch.latest(i);
    if (!q.live || q.age > 3) continue;
    const dx = q.p.x - centre.x,
      dz = q.p.z - centre.z;
    if (dx * dx + dz * dz > 22 * 22) continue;
    const h = (s.quiet > 0 ? 0.59 : 1) * (dx * dx + dz * dz > 13 * 13 ? 0.79 : 1);
    s.face(q.a);
    if (q.name === 'vent' && jets++ < 2) {
      const b = s.left;
      s.left = min(b, s.count(18, 4));
      const spare = b - s.left;
      burst(s, q, h);
      s.left += spare;
    } else if (q.name === 'fuse' && embers++ < 3) failing(s, q, h);
  }
}
