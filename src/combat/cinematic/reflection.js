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
  CARRY,
} from './strokes.js';
import { drawIn, spall, follow, shed, rayPair, splitGround } from './motion.js';
import { bevel, footfall, whisk, pressure } from './trace.js';
import { wick, catchLight, corona, flakes, heelDust } from './ceremony.js';

import { leaf } from './origami.js';

// Two new crescents close over the wrists, split at the actual double
// strike, and shed the gold points of the flower on the way down.
function ladder(s, c) {
  const t = c.after;
  if (t > 0.63 || c.feint) return;
  if (t < 0) {
    const rise = gate(c.u, 0.06, 0.48);
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const part = j > 0 ? 'off' : 'hand',
        a = c.pose[part];
      const tip = s.at(a, j * (0.77 + 0.63 * wave(c.u)), 0.49 + rise * 0.74, -1.36);
      const curl = s.at(a, j * (1.51 + 0.44 * wave(c.u)), 0.074, -0.21);
      s.bend(a, curl, tip, JADE, EDGE + CARRY, 0.293, rise * 1.66, s.count(6, 2), 0.42, 0.34);
      if (s.left)
        s.bend(tip, s.at(curl, -0.18 * j, 0.39), a, PEARL, THREAD, 0.24, rise * 1.76, s.count(4, 2), 0.36, 0.41);
      if (!s.low && s.left) follow(s, c, part, j > 0 ? JADE : PEARL, SHINE, 0.214, rise * 1.46, 0.156, 0.19, 5);
      whisk(s, c, part, PEARL, rise, "'", -5);
    }
    return;
  }
  if (!c.hasPin) return;
  const centre = s.mix(c.pin.off, c.pin.hand, 0.5),
    hot = 1 - gate(t, 0.134, 0.61);
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const start = j === 1 ? c.pin.off : c.pin.hand;
    const n = s.count(3, 2);
    for (let i = 0; i < n && s.left; i++) {
      const petal = s.low ? 2 * i : i,
        u = sat((t - 0.013 * petal) / 0.49),
        v = out(u * 1.53);
      const dir = c.yaw2 + j * (0.69 + 0.81 * petal + 0.38 * v);
      const R = (1.72 + 0.43 * wave(0.5 * petal)) * v;
      const p = s.polar(centre, dir, R, (1.21 - 0.27 * petal) * wave(u) - 0.79 * u * u);
      const fold = s.polar(centre, dir - 0.51 * j, R * 0.74, 0.49 * wave(u) - 0.55 * v);
      const high = s.polar(centre, dir + j * 0.34, R * 0.58, (0.36 + 0.31 * petal) * wave(u));
      const h = hot * (1 - 0.083 * petal);
      s.bend(p, fold, start, petal === 1 ? JADE : PEARL, THREAD, 0.29, 1.87 * h, s.count(2, 1), 0.49, 0.44, petal);
      if (s.left)
        s.bend(
          p,
          high,
          start,
          petal === 1 || (s.low && i === 0) ? GOLD : JADE,
          EDGE,
          0.263,
          1.74 * h,
          s.count(2, 1),
          0.36,
          0.32,
          petal
        );
      if (s.low || !s.left) continue;
      s.line(
        p,
        s.polar(p, dir - 0.19 * j, 0.62 * wave(u), 0.41 * wave(u)),
        GOLD,
        SHINE,
        0.221,
        h * 1.89,
        0.081,
        h * 0.39
      );
      if (s.left) s.line(p, s.at(p, 0.03, 0.35), IVORY, CHIP, 0.175, h * 1.77);
      if (s.bits && t < 0.161) shed(s, p, GOLD, "'", 1.71, 1.32, petal + j, -8);
    }
  }
  if (s.left) catchLight(s, centre, t / 0.224, PEARL, 1.32, 0.94);
}
// Use the actual successful trade, not just b.swap. A move which
// could not find a standable position has no second reflection.
function transposition(s, c, e) {
  for (let m = 0; m < e.clones.n && s.left; m++) {
    const q = e.clones.latest(m);
    if (!q.live || q.name !== 'spawn' || q.source !== 'swap' || q.age > 0.45) continue;
    const v = q.age / 0.45,
      press = gate(v, 0, 0.09) * (1 - gate(v, 0.52, 1));
    if (press <= 0) break;
    const offset = out(v * 1.43);
    const angle = atan2(q.to.x - q.p.x, q.to.z - q.p.z);
    for (let j = -1; j <= 1 && s.left; j += 2) {
      // The pale curl escapes the old body and descends as it pops.
      const root = s.off(q.p, 0, 1.02 - 0.43 * offset);
      const elbow = s.polar(root, angle + j * 1.96, 0.69 + 1.16 * offset, 0.27);
      const rim = s.polar(root, angle + j * 1.46 - 0.68 * offset, 0.72 + 0.53 * offset, 1.16 - 0.39 * offset);
      s.bend(root, elbow, rim, MOON, THREAD, 0.264, 1.69 * press, s.count(3, 1), 0.66, 0.56);
      // The green curl on the arriving figure winds into the shoulder.
      const shoulder = c.pose.spine,
        spread = 1 - 0.74 * gate(v, 0.38, 1);
      const turn = s.at(shoulder, j * 1.85 * spread, -0.42, -0.84);
      const peak = s.at(shoulder, j * 1.22 * spread, 0.34 + v, -0.84 * spread);
      if (s.left) s.bend(peak, turn, shoulder, JADE, EDGE, 0.291, press * 1.96, s.count(4, 1), 0.46, 0.23);
      if (!s.low && s.left) {
        s.line(peak, s.at(peak, 0.34 * j, 0.62, -0.49), PEARL, THREAD, 0.185, 1.64 * press);
        if (s.left) s.line(rim, s.polar(rim, angle + j * 1.89, 0.47, 0.37), MOON, CHIP, 0.23, 1.73 * press);
      }
    }
    break;
  }
}
function exchange(s, c, d, e) {
  const t = c.after;
  if (t > 0.49 || c.feint) return;
  const v = gate(t, -0.218, -0.029) * (1 - gate(t, 0.073, 0.296));
  const leg = c.name === 'changingPlaces';
  if (c.b.swap) transposition(s, c, e);
  const part = leg ? 'foot' : 'tip',
    p = c.pose[part];
  if (v > 0.045 && s.left) {
    const knee = c.i === 2,
      last = !leg && c.last,
      j = c.i === 0 ? -1 : 1;
    const u = gate(t, -0.127, 0.189),
      w = wave(u);
    const rim = s.at(
      p,
      last ? 0.54 : leg ? -0.93 - 0.49 * w : j * (0.55 + 0.49 * w),
      last ? -1.51 : knee ? -0.91 : leg ? 0.37 : 0.19,
      -0.77 - 0.56 * w
    );
    const crease = s.at(p, last ? 0.77 : leg ? -1.17 : j * 0.88, last ? -0.64 : knee ? -0.49 : leg ? 0.49 : 0.21, 0.01);
    s.bend(p, crease, rim, last ? PEARL : JADE, last ? SHINE : EDGE, 0.293, v * 1.83, s.count(5, 2), 0.28, 0.32, c.i);
    if (s.left)
      s.bend(
        rim,
        s.at(crease, j * 0.21, 0.41, -0.31),
        p,
        last ? JADE : MOON,
        THREAD,
        0.215,
        v * 1.69,
        s.count(4, 2),
        0.31,
        0.38,
        c.i
      );
    if (leg) {
      if (s.left) bevel(s, c, 'foot', 'base', PEARL, JADE, SHINE, 1.75 * v, 0.228, 0.179, 0.68);
      whisk(s, c, 'foot', MOON, v, '*', -5);
    } else {
      if (s.left) pressure(s, c, 'tip', knee ? JADE : PEARL, knee ? CHIP : SHINE, t, 0.217, 0.184, 1.31);
      if (s.left) leaf(s, rim, c.yaw + j * 1.84, sat(0.33 + t * 2.44), last ? 0.91 : 0.51, v, 2, knee);
    }
  }
  if (t >= 0 && c.hasPin && s.left && (c.b.swap || c.last)) {
    spall(s, c.pin[part], t, MOON, CHIP, s.count(5, 2), 3.81, 1.91, 0.73, 11, 0.33, 1.25, c.i + 4);
  }
}
export function bloom(s, c, d, e) {
  const a = e.hits.latest();
  if (
    a.live &&
    a.tag === 'player:parry' &&
    a.age < 0.51 &&
    ((a.name === 'allAtOnce' && s.app.responds('fx-foxAll')) || (a.name === 'foxRing' && s.app.responds('fx-foxRound')))
  ) {
    const u = a.age / 0.51;
    for (const q of e.clones.list) {
      if (!q.live || q.name !== 'pop' || abs(q.at - a.at) > 0.1 || !s.left) continue;
      const dx = q.p.x - a.p.x,
        dz = q.p.z - a.p.z;
      const yaw = atan2(dx, dz);
      const b = s.polar(q.p, yaw, 0.56 * out(u), 0.55 + wave(u) * 0.91);
      leaf(s, b, yaw + 1.43, u, 0.77, 1.26 * (1 - u), s.count(3, 1), true);
      if (s.left) leaf(s, b, yaw - 1.13, u, 0.58, 1 - u, 2);
      if (s.bits && a.age < 0.16) s.bit(b, dx * 1.12, 1.72, dz * 1.12, PEARL, "'", 0.29, -12);
    }
  }
  const q = e.counters.latest();
  if (!q.live) return;
  s.face(q.yaw);
  if (q.name === 'pass' && s.app.responds('fx-foxHowl')) {
    const u = q.age / 0.48;
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const a = s.at(q.p, j * (0.49 + 0.85 * out(u)), 0.43 * wave(u), 0.17);
      leaf(s, a, q.yaw + 1.68 * j, u, 0.74, 1 - u, 3);
    }
  } else if (q.name === 'breakPearl' && s.app.responds('fx-foxPearlBurst')) {
    const v = q.age / 0.72,
      h = 1 - gate(v, 0.15, 0.94);
    catchLight(s, q.p, q.age / 0.23, PEARL, 1.74, 1.18);
    for (let j = 0; j < s.count(8, 3) && s.left; j++) {
      const yaw = q.yaw + j * 2.39;
      const b = s.polar(q.p, yaw, (0.52 + 0.81 * rand(j)) * out(v), 0.88 * wave(v) - v * v * 1.43);
      s.line(b, s.mix(b, q.p, 0.37), j % 2 ? JADE : PEARL, RUSH, 0.158, h * 1.29);
      leaf(s, b, yaw, v, 0.54 * wave(v) + 0.23, h, 2, true);
      if (s.bits && q.age < 0.088) s.bit(b, 2 * sin(yaw), 3 * rand(j + 4), 2 * cos(yaw), MOON, '*', 0.41, -13);
    }
  }
}
export const reflection = { moonLadder: ladder, changingPlaces: exchange, relay: exchange };
