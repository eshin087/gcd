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
import { wick, catchLight, corona, flakes, heelDust } from './ceremony.js';
export { breath } from './canopy.js';
export { ascend } from './daybreak.js';
export { afterimage } from './marquee.js';
export function shedding(s, c, d, n, u, t) {
  const p = c.pose,
    skin = n === 2,
    free = n === 3;
  const core = d.partPoint('core', s.pt());
  if (t < 0) {
    const k = gate(u, 0.1, 0.76);
    // First heated seams open. Next the two shoulder locks draw out.
    // The last change vents straight up through the exposed core.
    for (let j = 0; j < 2 && s.left; j++) {
      const side = j ? 1 : -1,
        shoulder = d.partPoint(j ? 'shoulderR' : 'shoulderL', s.pt());
      if (skin) {
        const v = gate(u, 0.17 + 0.11 * j, 0.89),
          h = wave(v);
        const rim = s.at(shoulder, side * (0.26 + 0.57 * v), -0.62 * v, 0.24);
        const end = s.at(core, side * 0.41, -0.77, 0.29);
        if (h > 0.04) {
          s.bend(shoulder, rim, end, SAINT, SHINE, 0.198, h * 1.57, s.count(5, 2), 0.53, 0.74);
          if (!s.low && s.left)
            s.fork(rim, s.at(rim, side * 0.41, -0.41, -0.24), IRON, 0.178, h * 1.29, 4, 0.136, j, CHIP);
        }
      } else if (free) {
        const lift = gate(u, 0.12 + j * 0.095, 0.649),
          lock = gate(u, 0.56 + j * 0.092, 0.92);
        const hinge = s.at(shoulder, side * (0.13 + 0.51 * lift), 0.31 * lift, -0.31);
        const latch = s.at(hinge, side * (0.21 + 0.79 * lock), 0.67 * lift - 0.83 * lock, -0.13);
        const h = gate(u, 0.19, 0.4) * (1 - gate(u, 0.8, 0.99));
        s.line(shoulder, hinge, IRON, EDGE, 0.202, h * 1.34, 0.161, h * 0.74);
        if (s.left) s.line(hinge, latch, SAINT, SHINE, 0.196, h * 1.51, 0.14, h * 1.13);
        if (!s.low && s.left) catchLight(s, latch, gate(lock, 0.2, 1), SAINT, 1.47);
      } else {
        const v = gate(u, 0.22 + 0.13 * j, 0.944),
          h = wave(v);
        const chute = s.at(core, side * (0.31 + 0.61 * v), 0.21 + 2.69 * v, -0.11);
        const release = s.at(core, side * (1.07 + 0.21 * v), 0.46 + 0.65 * v, -0.24);
        if (h > 0.06) {
          s.bend(core, release, chute, SAINT, FLAME, 0.257, 1.76 * h, s.count(6, 2), 0.39, 0.54, j);
          if (!s.low && s.left)
            s.line(s.at(chute, 0.14 * side, -0.23), s.at(chute, 0.33 * side, 0.69 * v), IRON, GRAIN, 0.169, h * 1.21);
        }
      }
    }
    if (skin) {
      const count = s.count(6, 2);
      for (let j = 0; j < count && s.left; j++) {
        const v = gate(u, 0.13 + 0.33 * rand(j), 0.81);
        if (v <= 0.016) continue;
        const a = spin(j),
          h = 0.46 + 1.23 * rand(11 + j);
        const g = s.polar(p.base, a, 0.37, h);
        const cut = s.polar(p.base, a + 0.29, 0.414, h - 0.36 * v);
        s.fork(g, cut, j % 4 ? IRON : SAINT, 0.122, v * 0.93, s.count(3, 1), 0.086, 5 + j, CHIP);
      }
    } else {
      for (let j = 0; j < 2 && s.left; j++) {
        const end = d.drawPoint(j ? 'palmR' : 'palmL', s.pt());
        const shoulder = d.partPoint(j ? 'shoulderR' : 'shoulderL', s.pt());
        wick(s, core, shoulder, (u - j * 0.06) / 0.48, SAINT, 0.164, 1.12);
        wick(s, shoulder, end, (u - 0.28 - j * 0.04) / 0.59, free ? IRON : IVORY, 0.178, 1.23);
        catchLight(s, end, (u - 0.49) / 0.51, free ? STEEL : SAINT, 0.81);
      }
      if (!free && s.left) {
        // Expose the bright surface between the shoulders and the core
        // through an incomplete revolving iris.
        for (let j = 0; j < s.count(4, 2) && s.left; j++) {
          const a = spin(j) + u * 2.71,
            x = 0.61 * cos(a),
            y = 0.61 * sin(a);
          s.bend(
            s.at(core, x, y),
            s.at(core, x - 0.71 * y, y + 0.71 * x),
            s.at(core, -y * 0.84, x * 0.84),
            j ? SAINT : IVORY,
            EDGE,
            0.153,
            k,
            s.count(4, 1)
          );
        }
      }
    }
    if (s.left) catchLight(s, core, gate(u, 0.58, 0.94), SAINT, skin ? 0.73 : 1.08);
    return;
  }
  const base = c.pin.base;
  if (skin && t < 0.65) {
    for (let i = 0; i < s.count(5, 2) && s.left; i++) {
      const side = i % 2 ? -1 : 1,
        spin = 11.51 * t + i;
      const p = s.at(
        c.pin.spine,
        side * (0.36 + out(t / 0.61) * (1.68 + rand(i))),
        0.12 + t * (2.41 + rand(i)) - 7.9 * t * t,
        -0.62 + 1.25 * rand(i + 3)
      );
      const end = s.at(p, 0.53 * cos(spin), 0.46 * sin(spin), 0.36 * sin(spin + 1.1));
      s.line(
        p,
        end,
        i % 2 ? IRON : SAINT,
        CHIP,
        0.181,
        1.5 * (1 - gate(t, 0.14, 0.62)),
        0.14,
        1.18 * (1 - gate(t, 0.11, 0.51)),
        i
      );
    }
  }
  for (let j = 0; j < 2 && s.left; j++) {
    const side = j ? 1 : -1;
    const root = skin ? c.pin.spine : d.partPoint(j ? 'shoulderR' : 'shoulderL', s.pt());
    const h = 1 - gate(t, 0.09, 0.54),
      x = s.at(root, side * (0.69 + 0.61 * out(t * 3)), 1.23 * t, -0.29);
    if (!skin && s.left)
      s.bend(root, s.at(root, side * 0.54, 0.21, -0.31), x, DUSK, MIST, 0.36, h * 0.84, s.count(4, 1), 0.78, 0.18, j);
    if (s.left)
      spall(
        s,
        root,
        t,
        skin ? STEEL : SAINT,
        CHIP,
        s.count(skin ? 8 : 4, 2),
        skin ? 4.4 : 5.54,
        3.41,
        1.26,
        16,
        0.57,
        1.18,
        j * 8 + 2
      );
  }
  if (s.left)
    flakes(
      s,
      base,
      t / 0.91,
      skin ? IRON : free ? STEEL : SAINT,
      skin ? CHIP : GRAIN,
      s.count(12, 3),
      skin ? 1.37 : 1.88,
      skin ? 1.24 : 0.61,
      1.06,
      1.19
    );
}
export function ignitions(s, c, d, n, u, t) {
  if (!d._ptsOk) return;
  const p = c.pose,
    lit = sat(d.lit ?? 0);
  const staff = n === 3,
    cross = n === 4;
  const span = gate(u, 0.09, 0.75);
  const blades = cross ? 1 : 2;
  for (let j = 0; j < blades && s.left; j++) {
    const a = j ? (staff ? d._backHilt : d._offHilt) : d._hilt;
    const b = j ? (staff ? d._backTip : d._offTip) : d._tip;
    if (!ok(a) || !ok(b)) continue;
    if (t < 0) {
      wick(s, j ? p.left : p.wing, a, gate(u, 0.13 + j * 0.18, 0.67 + j * 0.1), VOID, 0.18, 1.19);
      const k = wave(gate(u, 0.34 + 0.11 * j, 0.96));
      for (let i = 0; i < s.count(cross ? 5 : 3, 1) && s.left; i++) {
        const v = spin(i) + c.t * 4,
          x = 0.67 * sin(v),
          y = 0.74 * cos(v);
        const q = s.at(a, x, y, -0.33);
        s.bend(
          a,
          s.at(a, x - y * 0.34, y + x * 0.47, 0.36),
          q,
          i % 2 ? RED : VOID,
          THREAD,
          0.151,
          k * 1.03,
          s.count(3, 2)
        );
      }
    }
    if (lit > 0.018) {
      const end = s.mix(a, b, lit);
      const h = t < 0 ? span : 1 - gate(t, 0.09, 0.64);
      if (s.left) s.line(end, a, j ? VOID : RED, EDGE, 0.237, h * 1.34, 0.138, h * 0.58);
      if (s.left) catchLight(s, end, t < 0 ? 0.163 + 0.61 * lit : t / 0.42, j ? RED : IVORY, 0.92);
    }
  }
  if (t < 0 || !c.hasPin) return;
  const center = c.pin.base;
  if (cross && s.left) {
    const k = 1 - gate(t, 0.05, 0.46);
    for (let j = -1; j <= 1 && s.left; j += 2)
      s.fork(d._hilt, s.at(d._hilt, j * 0.64, 0.19, -0.13), RED, 0.138, k * 1.28, s.count(4, 2), 0.1, j);
  }
  if (staff || cross) {
    if (s.left)
      splitGround(
        s,
        s.flat(center),
        t / 0.63,
        cross ? 3.17 : 2.64,
        s.count(cross ? 5 : 4, 2),
        cross ? VOID : RED,
        1.11,
        0.3,
        0.19,
        RIFT
      );
  }
  if (s.left) flakes(s, center, t / 1.11, cross ? RED : VOID, CHIP, s.count(12, 3), 2.17, 0.76, 1.63, 1.12);
}
