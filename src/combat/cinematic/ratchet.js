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
import { fold } from './interchange.js';
import { wick, catchLight, corona, flakes, heelDust } from './ceremony.js';

// The car lights its rear contact patches. Follow the real tyres so the
// curve survives the change in heading at the end of the drift.
function chase(s, c, name, k, car, bike, side, load) {
  const start = c.pose[name];
  if (!ok(start) || start.y > 1.86 || !s.left) return;
  const tone = car ? GLARE : bike ? FIRE : STEEL;
  const root = s.flat(start, 0, 0.126);
  const span = car ? 0.37 : bike ? 0.244 : 0.315;
  let last = root,
    prev = 0;
  const step = s.low ? span * 0.34 : span * 0.155;
  for (let j = 0; j < c.n && s.left; j++) {
    const sample = c.past[j],
      age = s.now - sample.at,
      p = sample[name];
    if (age > span || p.y > 1.93) break;
    if (age - prev < step && j < c.n - 1 && age + s.dt < span) continue;
    const here = s.flat(p, 0, 0.1);
    if (last.distanceToSquared(here) > 3.46 * 3.46) break;
    const a = (1 - prev / span) * k,
      b = (1 - age / span) * k;
    s.line(
      last,
      here,
      tone,
      car ? EDGE : bike ? RUSH : CHIP,
      (bike ? 0.48 : car ? 0.33 : 0.46) * (0.48 + a),
      (car || bike ? 1.62 : 1.85) * a,
      0.128 + 0.32 * b,
      1.67 * b,
      j
    );
    last = here;
    prev = age;
  }
  if (!s.left || k < 0.21) return;
  const glint = (bike ? 1.67 : 1.41) * k;
  const brake = s.at(root, side * (0.12 + 0.54 * load), bike ? 0.59 : 0.17, -0.78 - 1.33 * k);
  s.line(root, brake, car ? GOLD : IVORY, SHINE, 0.253, 1.36 * glint, 0.134, 0.62 * glint);
  const n = s.count(bike ? 11 : car ? 7 : 5, bike ? 4 : 1);
  for (let j = 0; j < n && s.left; j++) {
    const r = rand(j + 31),
      v = fract(s.now * (2.74 + 0.37 * r) + j * 0.381);
    const w = (0.21 + 1.42 * r) * side * (1 + load * 0.54),
      length = (bike ? 4.41 : car ? 2.84 : 3.42) * (0.45 + 0.71 * rand(j + 2));
    const u = max(0, v - 0.15);
    const tip = s.at(root, w * v, (0.17 + r * 0.96) * wave(v), -length * v);
    const tail = s.at(root, w * u, (0.17 + r * 0.96) * wave(u), -length * u);
    s.line(
      tip,
      tail,
      j % 3 === 0 ? IVORY : bike ? FIRE : IRON,
      CHIP,
      0.184,
      1.84 * k * (1 - v),
      0.089,
      0.64 * k * (1 - v),
      j
    );
  }
  if (!s.low && s.left) {
    const puff = s.at(root, side * (0.52 + load), 0.31 + load * 0.63, -1.02 - load * 1.49);
    s.line(root, puff, bike ? IRON : STEEL, MIST, 0.52, k * 0.81, 0.84, 0.28 * k, 3);
  }
}

function highway(s, c, d) {
  const h = d.h,
    m = d.move;
  if (!m) return;
  const car = m.name === 'drift',
    bike = m.name === 'wheelie',
    a = h.P;
  const slip = m.stage === 'drift' || m.stage === 'ring',
    brake = m.stage === 'out';
  s.face(h.yaw);
  const k = sat(h.speed / (m.def.speed || 23));
  if (m.stage === 'fold') {
    const u = sat(m.st / m.def.foldIn);
    fold(s, c, d, bike ? IRON : STEEL);
    for (let i = 0; i < 2 && s.left; i++) {
      const a0 = a.fist[i],
        anchor = a.foot[i],
        off = i ? 1 : -1;
      const knee = s.at(s.mix(a0, anchor, 0.48), off * 1.38, 0.73, 0.37);
      s.ribbon(
        a0,
        knee,
        anchor,
        u,
        max(0, u - 0.63),
        bike ? GOLD : car ? GLARE : STEEL,
        EDGE,
        0.373,
        1.81 * wave(u),
        s.count(5, 2)
      );
    }
    return;
  }
  if (brake) fold(s, c, d, bike ? IRON : STEEL);
  const yaw = slip && car ? h.yaw - m.dir * m.def.slip : slip && bike ? atan2(m.dx, m.dz) : h.yaw;
  s.face(yaw);
  if (k < 0.066 || !s.left) return;
  const count = bike ? 1 : 2,
    load = slip ? 1 : brake ? 0.64 : 0.24;
  for (let i = 0; i < count && s.left; i++) {
    const side = bike ? (m.side ?? 1) : i ? 1 : -1;
    const truck = !car && !bike;
    const pressure = brake ? k * 0.61 : truck ? Math.sqrt(k) : k;
    const at = bike ? a.burner[0] : car ? a.pod[i] : s.off(i ? c.pose.second : c.pose.inner, 0, 0.56);
    const size = bike ? 1.23 : car ? 0.72 : 1.34;
    const jet = s.at(
      at,
      side * size * (car ? 0.22 : 0.44),
      size * (0.29 + 0.31 * load),
      -pressure * (bike ? 3.86 : truck ? 4.67 : 3.17)
    );
    s.line(
      at,
      jet,
      bike ? FIRE : car ? GLARE : IRON,
      bike ? FLAME : car ? EDGE : RUSH,
      size * 0.48,
      1.96 * pressure,
      0.081,
      0.14 * pressure,
      i
    );
    if (truck && s.left) {
      const glow = s.at(at, 0.16 * side, 0.17, -2.81 * pressure);
      s.line(at, glow, GOLD, FLAME, 0.43, 1.95 * pressure, 0.18, 0.59 * pressure, i);
    }
    if (!s.low && s.left) {
      s.line(
        at,
        s.mix(at, jet, 0.71),
        bike ? GOLD : car ? GOLD : IVORY,
        SHINE,
        0.185,
        1.72 * pressure,
        0.11,
        0.74 * pressure
      );
      if (s.left && !car && !bike)
        s.line(at, s.at(jet, 0, 0.97, -0.62), STEEL, MIST, 0.43, 1.32 * k, 0.93, 0.18 * k, i);
    }
  }
  for (let j = 0; j < count && s.left; j++) {
    const side = bike ? (m.side ?? 1) : j ? 1 : -1;
    const limit = s.left;
    if (count === 2 && !j) s.left = min(s.left, s.count(16, 4));
    const reserved = limit - s.left;
    chase(s, c, j ? 'second' : 'inner', brake ? k * 0.78 : k, car, bike, side, load);
    s.left += reserved;
  }
}
export { pressureTest as gearbox } from './intake.js';
export const ratchet = { charge: highway, wheelie: highway, drift: highway };
