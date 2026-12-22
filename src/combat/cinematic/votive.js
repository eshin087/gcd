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

// A line of hot enamel passes round the hinged plate. When a joint
// stops, the light continues a little way as brushed-off gold leaf.
function enamel(s, c, k, side, r, up, plate) {
  const p = c.pose.tip,
    fore = c.pose.inner,
    v = gate(c.after, -0.178, 0.063);
  if (k < 0.052 || !s.left) return;
  s.line(p, fore, plate ? SAINT : IRON, SHINE, 0.226 * r, k * 1.57, 0.079, 0.37 * k);
  bevel(s, c, 'tip', 'inner', SAINT, IRON, EDGE, 1.54 * k, 0.214 * r, 0.156, 0.74);
  const n = s.count(plate ? 4 : 3, 2);
  for (let j = 0; j < n && s.left; j++) {
    const u = (j + 0.31) / n,
      w = r * (0.34 + 0.43 * u);
    const a = s.at(p, side * w * (0.68 + 0.41 * v), up * (0.14 - 0.37 * u) + 0.14, -0.035 - 0.31 * u);
    const b = s.at(p, side * w * (0.49 + 0.16 * v), -up * (0.12 + 0.39 * u), -0.25 - u * 0.53);
    const m = s.at(s.mix(a, b, 0.57), side * 0.14, up * 0.11, -0.093);
    s.bend(
      a,
      m,
      b,
      j % 2 ? SAINT : IRON,
      plate ? EDGE : GRAIN,
      0.191,
      k * (1.37 - 0.26 * u),
      s.count(3, 1),
      0.47,
      0.31,
      j
    );
    if (!s.low && s.left && j !== 1) wick(s, a, p, v, STEEL, 0.149, 1.16, 0.54);
  }
  whisk(s, c, 'tip', IRON, k, '+', -10, 0.31);
}
function toll(s, c, down) {
  const t = c.after,
    p = c.pin.tip;
  if (!s.left || t > 0.47) return;
  const a = s.flat(p);
  if (t < 0.206) {
    const b = s.at(a, 0, 0.71 + 0.47 * out(t / 0.27), 0.16);
    wick(s, b, a, t / 0.206, IVORY, 0.228, 1.62, 0.63, RUSH);
  }
  s.face(c.yaw2);
  if (down && s.left) splitGround(s, a, t / 0.43, 1.673, s.count(4, 1), SAINT, 1.22, c.yaw2, 0.19, CHIP);
  if (s.left)
    spall(
      s,
      a,
      t,
      IRON,
      CHIP,
      s.count(down ? 13 : 8, 3),
      down ? 6.31 : 4.27,
      down ? 4.67 : 2.13,
      down ? 2.71 : 1.24,
      21,
      0.428,
      1.29,
      c.i
    );
  if (s.left) heelDust(s, a, t, DUSK, down ? 1.58 : 0.9, 0.93);
}
function psalm(s, c, d, e) {
  if (c.feint || c.after > 0.661) return;
  const a = c.pose,
    t = c.after,
    u = c.u,
    side = c.part.endsWith('L') ? -1 : 1;
  const foot = c.part.startsWith('foot'),
    knee = c.part === 'kneeR',
    walking = c.name === 'longWalk';
  const slip = c.name === 'rebuke',
    lift = c.name === 'penance',
    gavel = c.b.fsQuake === 'gavel',
    heavy = c.b.fsBlow === 'heavy';
  const k = gate(t, heavy ? -0.207 : -0.134, -0.041) * (1 - gate(t, 0.031, heavy ? 0.218 : 0.138));
  if (walking && t < -0.123) {
    const h = wave(gate(c.u, 0.03, 0.96));
    for (let j = 0; j < 2 && s.left; j++) {
      const x = j ? 1 : -1,
        arm = j ? a.hand : a.off;
      const path = s.at(a.spine, 0.38 * x, 0.37);
      wick(s, path, arm, fract(c.u * 2.56 + x * 0.16), IRON, 0.187, h * 1.41, 0.48);
      const feet = j ? a.foot : a.other;
      if (feet.y < 0.22) footfall(s, feet, fract(u * 3.71 + 0.5 * j) * 0.47, IRON, 0.86, x, 0.77);
    }
    if (s.left) wick(s, a.inner, a.tip, gate(c.u, 0.63, 0.94), IVORY, 0.236, 1.44, 0.48, EDGE);
  }
  if (!walking && c.name !== 'interdict' && k > 0.05) {
    // The elbow scrapes across. The knee and hand-heel part two rising
    // seams. A kick sweeps hot iron off the floor instead. Each brush
    // trails its own striking joint and peels off at the brake.
    const tip = t < 0 ? a.tip : c.pin.tip;
    const rise = knee || lift,
      down = c.name === 'lauds' && !foot;
    const v = gate(t, -0.09, 0.19);
    if (foot) {
      const length = 1.34 + 0.76 * v;
      const base = s.flat(tip, 0, 0.126);
      const r = c.name === 'lauds' ? 0.61 : 1.17;
      s.bend(
        base,
        s.at(base, side * r, 0.14, -0.33),
        s.at(base, side * r * 1.27, 0.24, -length),
        IRON,
        RUSH,
        0.232,
        k * 1.62,
        s.count(5, 2),
        0.34,
        0.22
      );
      if (s.left && !s.low)
        s.bend(
          base,
          s.at(base, 0.47 * side, 0.231, -0.42),
          s.at(base, 1.08 * r * side, 0.25, -1.27),
          SAINT,
          GRAIN,
          0.167,
          k * 1.37,
          4
        );
    } else if (slip) {
      s.bend(
        tip,
        s.at(tip, 1.04, 0.35, -0.17),
        s.at(tip, 0.63, 0.04, -1.58),
        SAINT,
        EDGE,
        0.266,
        k * 1.64,
        s.count(5, 2),
        0.27,
        0.41
      );
      if (!s.low && s.left)
        s.bend(
          s.at(tip, 0.09, -0.09),
          s.at(tip, 1.31, -0.31, -0.28),
          s.at(tip, 0.68, -0.27, -1.76),
          IRON,
          RUSH,
          0.191,
          k * 1.38,
          3
        );
    } else if (rise || down) {
      const pitch = down ? 1 : -1;
      for (let j = -1; j <= 1 && s.left; j += 2) {
        const u = j === side ? 1 : 0.68;
        const start = s.at(tip, j * 0.105);
        const bend = s.at(tip, j * (0.52 + v * 0.43) * u, 0.57 * pitch, -0.14);
        const tail = s.at(tip, j * 0.64 * u, u * (1.02 + 0.61 * v) * pitch, -0.49 - 0.26 * v);
        s.bend(start, bend, tail, j === side ? SAINT : IRON, SHINE, 0.225, k * 1.55, s.count(4, 2), 0.25, 0.21);
      }
    } else if (c.name === 'litany') {
      const n = side * (0.47 + 0.31 * v);
      const out = s.at(tip, n, 0.11 * side, -1.13);
      s.bend(
        tip,
        s.at(tip, n * 1.12, 0.21, -0.41),
        out,
        c.i % 2 ? SAINT : GOLD,
        GRAIN,
        0.226,
        k * 1.54,
        s.count(4, 2),
        0.34,
        0.29
      );
    }
  }
  if (c.name === 'litany' && c.i && c.u < 0.61) {
    const q = e.displaced.latest();
    if (q.live && q.name === c.name)
      flakes(s, q.p, q.age / 0.356, IRON, GRAIN, s.count(7, 2), 0.93, 0.43, 1.04, 1.13, true, c.i);
  }
  if (c.form && heavy && !walking) {
    wick(s, a.inner, a.tip, gate(u, 0.49, 0.94), SAINT, 0.211, 1.36, 0.46, SHINE);
    if (slip) follow(s, c, 'left', STEEL, THREAD, 0.179, 0.99 * wave(u), 0.134);
    if (knee || lift) wick(s, s.at(a.tip, side * 0.26, -0.51), a.tip, gate(c.u, 0.62, 0.97), IRON, 0.153, 1.26, 0.67);
  }
  enamel(
    s,
    c,
    k,
    side,
    walking ? 1.27 : gavel ? 1.12 : heavy ? 1 : 0.85,
    lift || knee ? 1 : gavel || c.name === 'lauds' ? -1 : 0.37,
    heavy
  );
  if (!c.hasPin || !s.left) return;
  if (gavel || foot) return toll(s, c, gavel);
  const p = c.pin.tip;
  if (lift || knee) {
    for (let j = 0; j < s.count(7, 2) && s.left; j++) {
      const t1 = (t - j * 0.011) / 0.301,
        sg = j % 2 ? 1 : -1;
      const b = s.at(p, sg * (0.14 + 0.44 * rand(j)), 0.44 + 0.72 * rand(7 + j), -0.26);
      wick(s, p, b, t1, j % 2 ? SAINT : IRON, 0.174, 1.42, 0.54, j % 3 ? CHIP : SHINE);
    }
  } else {
    s.face(c.yaw2 + (slip ? 0.72 : 0.13 * side));
    spall(
      s,
      p,
      t,
      heavy ? IRON : SAINT,
      CHIP,
      s.count(heavy ? 12 : 6, 3),
      walking ? 7.51 : 4.68,
      2.36,
      1.36,
      18,
      0.358,
      1.17,
      c.i
    );
    if ((walking || slip) && s.left) footfall(s, c.pin.base, t, STEEL, walking ? 1.64 : 0.93, -side, 0.95);
    if (c.name === 'lauds' && s.left)
      flakes(s, p, t / 0.43, SAINT, GRAIN, s.count(7, 2), 1.19, 0.34, 0.45, 0.96, true, 31);
  }
}
export const votive = {
  genuflect: psalm,
  longWalk: psalm,
  rebuke: psalm,
  litany: psalm,
  interdict: psalm,
  penance: psalm,
  lauds: psalm,
};
