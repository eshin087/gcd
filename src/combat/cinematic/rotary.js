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

// Stepped pressure vents on eight individual lifts, distinct from the
// flat, alternating thrust from the two pods in the helicopter form.
function ignite(s, c, d, m, rotor) {
  const rack = d.h.P;
  const n = rotor ? 2 : 8,
    st = m.st,
    def = m.def;
  if (m.stage === 'raise') {
    const t = st / def.raise;
    for (let j = 0; j < n && s.left; j++) {
      const p = rack.cell[(j * 5) % 8],
        u = sat(t * 2.31 - j * 0.139);
      const a = s.at(p, 0, -0.17, 0.18);
      s.line(a, s.at(p, 0, -0.17 - 0.73 * u, -0.15), j % 2 ? STEEL : IRON, GRAIN, 0.14, wave(u) * 1.26, 0.08, 0.071, j);
    }
    return;
  }
  if (m.stage !== 'fire') return;
  const next = rotor ? def.rockets : def.count;
  for (let j = m.shot - 1; j >= 0 && s.left; j--) {
    const t = st - j * def.gap;
    if (t > 0.373) break;
    const i = rotor ? j % 2 : (j * 5) % 8;
    const k = 1 - gate(t, 0.014, 0.371),
      u = out(t / 0.35),
      p = rotor ? rack.pod[i] : rack.cell[i];
    const dir = i % 2 ? 1 : -1;
    const wall = rotor ? s.at(p, dir * 0.41, 0.1, -1.34 * u) : s.at(p, dir * 0.24, 1.44 * u, -0.23);
    const jolt = rotor ? s.at(p, dir * 0.13, 0.087, -0.42) : s.at(p, dir * 0.12, 0.46, 0.07);
    s.line(p, jolt, IRON, RUSH, 0.28, 1.87 * k, 0.11, 0.41 * k);
    if (s.left)
      s.bend(jolt, s.at(wall, -0.29 * dir, 0.27), wall, DUSK, MIST, 0.33, k * 1.19, s.count(3, 1), 0.7, 0.42, i);
    if (k > 0.29 && !s.low) {
      const x = s.at(wall, dir * (0.09 + u * 0.54), 0.24, -0.25 * u);
      if (s.left) s.line(jolt, x, STEEL, CHIP, 0.168, 1.17 * k, 0.062, 0.38 * k, i);
      if (k > 0.88) shed(s, x, IRON, "'", 1.67, 1.68, j, -9);
    }
  }
  if (m.shot < next && s.left) {
    const i = m.shot,
      p = rotor ? rack.pod[i % 2] : rack.cell[(i * 5) % 8];
    const a = s.at(p, 0, 0.03, -0.18);
    s.line(p, a, GOLD, EDGE, 0.177, 0.97 * gate(st - i * def.gap, -0.08, 0));
  }
}
function missiles(s, c, d) {
  if (d.move) ignite(s, c, d, d.move, false);
}
function salvo(s, c, d) {
  const m = d.move;
  if (!m) return;
  const h = d.h;
  if (m.stage === 'fold') {
    fold(s, c, d, IRON);
    return;
  }
  if (h._rotorW > 0.24 && (m.stage === 'fire' || m.stage === 'drop' || m.stage === 'out') && !m.struck[0]) {
    // Back-plate tips trace their actual decelerating path, not a ring.
    // The shot index changes independently, so use only the rotor clock.
    const k = gate(h._rotorW, 0.24, 9);
    for (let j = 0; j < 2 && s.left; j++) {
      const part = j ? 'second' : 'inner';
      let p = c.pose[part],
        last = 0;
      for (let i = 0; i < c.n && s.left && i < 7; i++) {
        const prev = c.past[i],
          a = prev[part],
          t = (s.now - prev.at) / 0.128;
        if (t > 1 || p.distanceToSquared(a) > 3.84) break;
        if (s.low && t - last < 0.33 && i < c.n - 1) continue;
        s.line(p, a, STEEL, EDGE, 0.194, k * 1.76 * (1 - last), 0.126, k * 1.41 * (1 - t), j);
        p = a;
        last = t;
      }
      if (!s.low && s.left) s.dot(c.pose[part], GOLD, 0.219, k * 1.84, SHINE, j);
    }
  }
  if (m.stage === 'fire') {
    ignite(s, c, d, m, true);
    return;
  }
  if (m.stage === 'drop' || m.stage === 'out') {
    if (!m.struck[0]) {
      const k = m.stage === 'drop' ? gate(m.st, 0, 0.18) : 1;
      for (let j = 0; j < 2 && s.left; j++) {
        const a = h.P.pod[j],
          sign = j ? 1 : -1;
        const b = s.at(a, sign * 0.76, 2.11, -1.26);
        s.line(a, b, STEEL, THREAD, 0.324, k * 1.69);
        if (s.left) s.line(a, s.mix(a, b, 0.57), GOLD, SHINE, 0.154, k * 1.52);
        if (!s.low) follow(s, c, j ? 'hand' : 'off', IRON, GRAIN, 0.189, k, 0.2, 0.16, 6, 0, 6);
      }
      return;
    }
    const t = max(0, (h.clipT - 1.3) / max(0.1, h.clipRate));
    const p = s.pt(h.x, 0.079, h.z),
      u = out(t / 0.32);
    for (let i = 0; i < s.count(8, 3) && s.left; i++) {
      const a = spin(i),
        r = m.def.slamR * u * (0.62 + 0.32 * rand(i + 18));
      const point = s.polar(p, a, r, 0.11 + 0.62 * wave(t / 0.4));
      s.line(
        point,
        s.polar(point, a, -0.81 * u, -0.21),
        i % 2 ? IVORY : DUSK,
        i % 2 ? CHIP : MIST,
        0.27,
        1.33 * (1 - gate(t, 0.15, 0.39)),
        0.11,
        0.23,
        i
      );
    }
    spall(s, p, t, IRON, CHIP, s.count(18, 5), 9.4, 2.1, 2.71, 21, 0.51, 1.3);
  }
}
export const rotary = { missiles, salvo };
