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

import { wind } from './foundry.js';
import { patina } from './patina.js';

// Bronze at the housing, incandescent white at the outlet, dark clipped
// dross in the wake. The jet sample includes the game's existing stutter.
function outlet(s, c, e, kind, w = 1) {
  for (let i = 0; i < 10; i++) {
    const q = e.nozzles.latest(i);
    if (!q.live || q.age > 0.044) break;
    if (q.tag !== kind || q.name !== c.name) continue;
    const h = q.a,
      k = w * min(1, 0.18 + h);
    const p = q.p,
      x = q.vx,
      y = q.vy,
      z = q.vz;
    const length = k * (0.85 + 0.31 * sin(s.now * 24) * sin(s.now * 37));
    const a = s.off(p, length * x, length * y, length * z);
    if (s.left) s.line(p, a, IVORY, FLAME, 0.203, h * 1.61, 0.121, h * 0.14);
    const n = s.count(4, 2);
    for (let j = 0; j < n && s.left; j++) {
      const side = j % 2 ? 1 : -1,
        l = length * (0.67 + 0.64 * rand(j + 3));
      const m = s.at(
        s.off(p, l * x * 0.41, l * y * 0.41, l * z * 0.41),
        side * (0.083 + 0.074 * j),
        0.15 * sin(j * 3.47 + s.now * 6),
        0
      );
      const b = s.at(s.off(p, x * l, y * l, z * l), side * 0.064, 0.06 * sin(j + s.now * 4));
      s.bend(p, m, b, j === 0 ? SAINT : IRON, FLAME, 0.181, 1.39 * h, s.count(3, 1), 0.31, 0.11, j);
    }
    if (h > 0.26 && s.bits && s.tick) s.bit(a, x * 4.41, y * 3.14 + 0.91, z * 4.41, IRON, '/', 0.193, -7);
    return;
  }
}
// Two fins of hot air escape behind the accelerating forearm. Each
// reaches only into space already crossed by the elbow. A second, lower
// pair peels off at the instant of braking.
function draft(s, c, t) {
  const front = c.pose.tip;
  const tail = c.load.base,
    now = c.pose.base;
  const L = min(hypot(tail.x - now.x, tail.z - now.z), 4.8);
  const f = 1 - gate(t, 0.016, 0.31);
  if (L < 0.14 || f < 0.05) return;
  const start = t < 0 ? front : c.pin.tip;
  const heat = 1.61 * f * gate(L, 0, 0.74);
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const a = s.at(start, j * 0.12, -0.07, -0.17);
    const knot = s.at(a, j * (0.65 + L * 0.17), 0.32 * j, -0.67 * L);
    const b = s.at(a, j * (0.66 + L * 0.039), -0.15 * j, -L);
    s.bend(a, knot, b, j === 1 ? SAINT : IRON, RUSH, 0.225, heat, s.count(5, 2), 0.24, 0.17, j);
    if (!s.low && s.left && t >= 0) {
      const q = s.at(a, j * (0.43 + 0.74 * out(t / 0.27)), -0.63, -0.94);
      s.bend(q, s.at(q, j * 0.74, -0.32, -L * 0.29), s.at(b, j * 0.72, -0.62), IRON, GRAIN, 0.146, heat * 0.84, 3);
    }
  }
}
function vessel(s, c, d, e) {
  const t = c.after;
  if (t > 0.48 || c.feint) return;
  const dash = c.name === 'votiveFist',
    flight = c.name === 'censerWheel',
    knee = c.b.fsDive;
  const part = flight ? 'tip' : c.part === 'footR' ? 'foot' : 'tip';
  const p = d.tellPoint(c.part, s.pt());
  const heat = gate(t, dash ? -0.24 : -0.157, -0.011) * (1 - gate(t, 0.054, knee ? 0.241 : 0.195));
  if (dash) {
    draft(s, c, t);
    if (c.form) wind(s, p, c.u, 1.04);
  } else if (flight && c.i && heat > 0.06) {
    // A moving crescent runs off the turning elbow, then up the shin.
    // The Saint's solved tip already changes from fist to elbow to foot.
    bevel(s, c, 'tip', 'inner', SAINT, IRON, FLAME, 1.66 * heat, 0.246, 0.221, 0.43);
    if (s.left && t >= 0 && c.hasPin) {
      const toe = c.pin.tip,
        k = gate(t, 0, 0.113),
        side = c.last ? 0.63 : -0.77;
      const a = s.at(toe, side * 0.17, 0.12, 0.17);
      const b = s.at(a, side * (0.54 + k), c.last ? -0.56 - 1.05 * k : -0.35, -0.27 - 0.51 * k);
      s.bend(
        a,
        s.at(a, side * (1 + k), c.last ? -0.21 : 0.47, -0.19),
        b,
        IRON,
        RUSH,
        0.192,
        1.51 * heat,
        s.count(4, 2)
      );
    }
  }
  if (knee && c.form) {
    follow(s, c, 'foot', IRON, RUSH, 0.164, 1.18 * c.u, 0.139);
    follow(s, c, 'other', SAINT, RUSH, 0.16, 1.18 * c.u, 0.158);
  }
  const outletName = c.b.fsJet?.part;
  if (outletName) outlet(s, c, e, outletName, dash ? 1.91 : knee ? 1.46 : flight && c.last ? 1.34 : 0.94);
  if (heat > 0.08 && s.left) {
    const pulse = c.b.fsJet?.pulse;
    if (pulse) {
      // One bead and one short line. No restarts between jets of the
      // half-beat punch variants, even with the longest Rosary.
      s.dot(p, SAINT, 0.21, heat * 1.57, SHINE);
      follow(s, c, part, IVORY, GRAIN, 0.154, heat * 1.18, 0.083);
    } else if (flight && c.i) {
      s.dot(p, SAINT, 0.195, heat * 1.58, SHINE);
    } else {
      follow(s, c, part, SAINT, EDGE, 0.224, heat * 1.48, 0.118);
      const a = s.at(p, 0.18, 0.084, -0.17);
      if (s.left) s.line(p, a, IVORY, SHINE, 0.171, heat * 1.42);
    }
    whisk(s, c, part, IRON, heat, "'", -11, 0.19);
  }
  if (t < 0 || !c.hasPin || !s.left) return;
  const a = part === 'foot' ? c.pin.foot : c.pin.tip;
  if (knee) {
    const p = s.flat(c.pin.base);
    splitGround(s, p, t / 0.54, 2.28, s.count(6, 2), IRON, 1.27, 0.5, 0.22, GRAIN);
    spall(s, p, t, SAINT, CHIP, s.count(9, 3), 5.63, 4.37, 2.53, 17, 0.47, 1.27);
  } else {
    const m = c.last ? 1.13 : 0.78;
    const spray = s.count(c.last ? 9 : 5, 2);
    spall(
      s,
      a,
      t,
      IRON,
      CHIP,
      dash ? min(spray, max(0, s.left - 2)) : spray,
      m * 5.3,
      2.31,
      1.26,
      17,
      0.31,
      m * 1.29,
      c.i * 7
    );
    if (dash && s.left >= 2) {
      const old = c.load.base,
        b = c.pin.base,
        r = min(old.distanceTo(b), 3.9);
      if (r > 0.73)
        for (let j = -1; j <= 1; j += 2) {
          const p = s.flat(b, j * 0.53);
          const k = 1 - gate(t, 0.025, 0.41);
          s.line(p, s.at(p, j * 0.27, 0, -r), IRON, GRAIN, 0.167, k, 0.11, 0.19 * k);
        }
    }
  }
}
function beads(s, c, q, reel) {
  if (!q.live || q.tag !== 'chain' || q.name !== c.name || q.age > 0.057) return;
  const a = q.p,
    b = q.to,
    L = a.distanceTo(b);
  if (L < 0.07) return;
  s.axis(b.x - a.x, b.z - a.z);
  const sag = (0.06 + 0.22 * (1 - sat(q.b))) * min(L, 6);
  const count = max(3, min(16, floor(L / 0.35 + 0.5))),
    m = s.count(count, min(count, 5));
  const first = reel ? 1 - sat(c.u) : c.u;
  for (let i = 0; i < m && s.left; i++) {
    const k = floor((count * i) / m),
      v = (k + 0.2) / count;
    const p = s.mix(a, b, v);
    p.y = max(0.051, p.y - 4 * sag * v * (1 - v));
    const y = k % 2 ? 1 : -1,
      h = 1 - sat(abs(v - first) * 3.49);
    const end = s.at(p, y * (0.036 + 0.062 * h), 0.087 * y, 0.13);
    s.line(p, end, reel || i % 2 ? IRON : SAINT, EDGE, 0.127, q.a * (0.91 + 0.78 * h), 0.084, q.a * 0.67, i);
    if (s.bits && s.tick && h > 0.868) s.bit(p, y * 0.84, 0.57, -0.36, IRON, "'", 0.183, -11);
  }
  if (s.left) s.dot(b, reel ? SAINT : STEEL, 0.176, q.a * 1.64, SHINE);
  if (s.left && q.b > 0.2) {
    const side = c.i ? 1 : -1;
    const tip = s.at(b, side * 0.16, -0.29, -0.32);
    s.bend(b, s.at(b, side * 0.31, -0.084, -0.06), tip, SAINT, EDGE, 0.145, 1.41 * q.a, s.count(3, 1));
  }
}
function grasp(s, c, d, e) {
  const t = c.after;
  if (t > 0.43) return;
  if (c.b.fsChain) {
    beads(s, c, e.beams.latest(), false);
    if (t < 0 && c.u < 0.85) wind(s, d.handPoint('R', s.pt()), c.u, c.i ? 0.91 : 0.68, c.i ? SAINT : IRON);
    return;
  }
  if (c.b.fsLift) {
    const state = d.parts?.melee?.grip;
    const p = s.p.position;
    if (state && !state.thrown) {
      if (c.b.fsReel) {
        beads(s, c, e.beams.latest(), true);
        if (s.left && c.u > 0.14) {
          const k = wave(c.u);
          footfall(s, p, c.u * 0.34, STEEL, 0.72, 1, k);
          footfall(s, p, c.u * 0.34, IRON, 0.87, -1, k);
        }
      } else {
        const h = gate(c.u, 0, 0.46);
        const a = d.handPoint('R', s.pt());
        for (let j = 0; j < s.count(6, 2) && s.left; j++) {
          const y = j * 2.31;
          const b = s.polar(p, y, 0.68 + 0.31 * rand(j), 0.26 + 0.98 * rand(j));
          const dip = (0.31 + rand(j + 4) * 0.66) * h;
          const end = s.polar(b, y + 0.6, 0.13 + h * 0.18, -dip);
          s.bend(
            b,
            s.polar(b, y + 0.9, 0.075, -dip * 0.74),
            end,
            j % 3 ? IRON : SAINT,
            SHINE,
            0.174,
            (1 - 0.32 * c.u) * h * 1.67,
            s.count(3, 2),
            0.29,
            0.37,
            j
          );
        }
        if (s.left) s.dot(a, SAINT, 0.199, h * 1.26, SHINE);
      }
    } else if (t >= 0 && t < 0.39) {
      const a = c.pose.hand;
      spall(s, a, t, SAINT, CHIP, s.count(10, 3), 5.14, 2.88, 0.78, 18, 0.39, 1.13);
    }
    return;
  }
  if (c.feint) return;
  const a = d.handPoint('R', s.pt()),
    u = sat(c.u);
  if (t < 0) {
    const k = wave(gate(u, 0.11, 1));
    for (let i = 0; i < s.count(5, 3) && s.left; i++) {
      const angle = 2.4 * i + 0.94 * u,
        r = 1.12 - 0.71 * u;
      const x = r * cos(angle),
        y = r * sin(angle);
      const q = s.at(a, x, y, -0.39);
      const mid = s.at(a, x * 0.71 - y * 0.56, y * 0.71 + x * 0.56, -0.18);
      s.bend(s.mix(a, q, 0.14), mid, q, i % 2 ? IRON : SAINT, SHINE, 0.188, k * 1.41, s.count(4, 1), 0.14, 0.32, i);
    }
  }
  pressure(s, c, 'hand', SAINT, CHIP, t, 0.246, 0.194, 1.21);
  if (c.hasPin && t >= 0 && t < 0.251) {
    const a = c.pin.hand;
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const r = 0.14 + 0.67 * out(t / 0.26);
      s.bend(
        s.at(a, j * r, -0.11, 0.15),
        s.at(a, j * (r + 0.32), 0.33, -0.16),
        s.at(a, j * 0.23, 0.17, -0.81),
        IRON,
        EDGE,
        0.175,
        1.55 * (1 - gate(t, 0.01, 0.251)),
        s.count(4, 2)
      );
    }
  }
}
function palms(s, c, d, e) {
  const last = c.name === 'lastRite',
    t = c.after;
  if (t > 0.6 || c.feint) return;
  const k = gate(c.u, 0.12, 0.89) * (1 - gate(t, 0.074, 0.31));
  const p = d.tellPoint('palms', s.pt());
  if (last && c.form) {
    const a = d.partPoint('core', s.pt());
    wind(s, a, c.u, 1.28);
    drawIn(s, a, c.u, SAINT, EDGE, 1.31, 1.91, s.count(6, 2), 0.94, c.t);
    if (c.u < 0.64) return;
  }
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const part = j === 1 ? 'hand' : 'off',
      a = c.pose[part];
    follow(s, c, part, j === 1 ? SAINT : IVORY, EDGE, 0.194, 1.44 * k, 0.132);
    if (t < 0) {
      const b = s.at(a, j * 0.29, 0.12, -0.21);
      s.bend(b, s.at(p, j * 0.14, 0.22), a, IRON, SHINE, 0.141, k * 1.14, s.count(3, 1));
    }
  }
  if (t < 0 || !c.hasPin) return;
  const start = s.mix(c.pin.hand, c.pin.off, 0.5);
  if (last) catchLight(s, start, t / 0.231, IVORY, 1.59, 1.21);
  else {
    // Push from each palm separately. Curl back in opposing directions
    // on the far side, leaving the vertical lane through gcd unpainted.
    const v = out(t / 0.31),
      hot = 1.68 * (1 - gate(t, 0.055, 0.39));
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const from = j === 1 ? c.pin.hand : c.pin.off;
      const knot = s.at(from, j * (0.26 + v * 0.35), 0.24, 1.92 * v);
      const to = s.at(from, j * (0.42 + 1.51 * v), -0.11, 0.8 * v);
      s.bend(s.at(from, 0, 0, 0.66 * v), knot, to, SAINT, RUSH, 0.256, hot, s.count(5, 2), 0.42, 0.38, j);
      if (!s.low && s.left) {
        const lip = s.at(to, j * 0.27, -0.26, -0.61 * v);
        s.bend(to, s.at(to, j * 0.27, -0.08, 0.11), lip, IRON, FLAME, 0.164, 0.89 * hot, 3);
        s.line(s.at(knot, j * 0.35, -0.32, -0.39), s.at(to, j * 0.08, -0.35, -0.26), IRON, GRAIN, 0.159, hot * 0.71);
      }
    }
  }
  for (let j = 0; j < s.count(last ? 7 : 4, 2) && s.left; j++) {
    const yaw = c.yaw2 + PI * (j % 2 ? -0.5 : 0.5) + 0.54 * cos(j * 2.4);
    const end = s.polar(start, yaw, (last ? 1.57 : 1.06) * out(t / 0.32), sin(2.41 * j) * 0.83 * wave(t / 0.47));
    const mid = s.at(s.mix(start, end, 0.54), 0, 0.12, 0.48);
    s.bend(end, mid, start, j % 2 ? IRON : SAINT, RUSH, 0.178, 1.26 * (1 - gate(t, 0.054, 0.37)), s.count(3, 1));
  }
  if (s.left) spall(s, start, t, IRON, CHIP, s.count(12, 2), 6.91, 3.74, 1.49, 19, 0.48, 1.06);
}
function vigil(s, c, d, e) {
  patina.passingBell(s, c, d, e);
  const v = e.beams.latest(),
    b = d.parts?.arsenal?.B;
  if (!v.live || v.name !== c.name || v.tag !== 'laser' || !s.left || !b) return;
  s.axis(v.to.x - b.px, v.to.z - b.pz);
  // The laser cuts the plates continuously with the foot of the beam.
  const end = s.flat(v.to, 0, 0.13);
  for (let j = 0; j < s.count(6, 2) && s.left; j++) {
    const side = j % 2 ? 1 : -1;
    const len = rand(j + floor(s.now * 24));
    const q = s.at(end, side * (0.13 + 0.34 * len), 0.16 + 0.59 * rand(j + 5), -0.17 - 0.51 * len);
    s.line(end, q, j % 2 ? SAINT : IRON, SHINE, 0.14, 1.37, 0.083, 0.13, j);
  }
  if (s.bits && s.tick) s.bit(end, -s.x * 2.31, 2.55, -s.z * 2.31, IRON, '/', 0.247, -16);
}
function vespers(s, c, d, e) {
  const b = c.b.fsBlitz;
  if (!b) return;
  outlet(s, c, e, 'back', b.last ? 1.94 : 1.14);
  if (b.set !== undefined) {
    const k = wave(c.u);
    follow(s, c, 'foot', IRON, MIST, 0.164, k, 0.146);
    if (s.left) follow(s, c, 'other', SAINT, RUSH, 0.148, k, 0.152);
    return;
  }
  const t = c.after,
    h = gate(t, -0.32, -0.07) * (1 - gate(t, 0.052, 0.33));
  if (t > 0.58) return;
  if (h > 0.071) {
    follow(s, c, 'wing', IRON, FLAME, 0.235, h * 1.45, 0.187, 0.18, 7, 0, 4.91);
    follow(s, c, 'left', SAINT, RUSH, 0.16, h * 1.23, 0.168, 0.21, 7, 0, 4.91);
    whisk(s, c, 'hand', SAINT, h, "'", -13, 0.145);
  }
  if (t < 0 || !c.hasPin || !s.left) return;
  if (b.last) {
    const p = s.flat(c.pin.base);
    splitGround(s, p, t / 0.59, 2.14, s.count(6, 2), SAINT, 1.19, 0.72, 0.26, CHIP);
    if (s.left) spall(s, p, t, IRON, CHIP, s.count(13, 3), 7.48, 4.46, 2.27, 16, 0.54, 1.23);
  } else {
    footfall(s, c.pin.base, t, IRON, 1.63, c.i % 4 === 1 ? 1 : -1, 1.13);
  }
}
export const vestry = {
  layHands: grasp,
  layHandsLift: grasp,
  castOut: palms,
  scourge: grasp,
  scourgeReel: grasp,
  votiveFist: vessel,
  rosary: vessel,
  descent: vessel,
  censerWheel: vessel,
  vespers,
  lastRite: palms,
  vigil,
};
