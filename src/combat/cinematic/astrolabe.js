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
import { stations, hold } from './trench.js';

function falling(s, c, d, e) {
  const rain = c.name === 'glassRain',
    p = c.pose,
    t = c.after;
  if (c.form) {
    hold(s, c, e, rain ? VOID : RUBY, rain ? SHINE : RIFT, p.hand, rain ? 0.134 : 0.189, 1.21);
    const u = gate(c.u, 0.08, 0.94);
    if (rain) {
      for (let j = 0; j < 3 && s.left; j++) {
        const a = s.at(p.hand, (j - 1) * 0.69, 0.51 + sin(j * PI * 0.5) * 0.39);
        wick(s, s.off(a, 0, -0.49), a, gate(u, j * 0.13, 0.63 + j * 0.14), j === 1 ? RUBY : VOID, 0.171, 1.42, 0.51);
      }
    } else {
      drawIn(s, p.hand, u, VOID, RIFT, 1.09, 1.52, s.count(9, 3), 1.19, s.now, 0.26);
      if (s.left) s.dot(p.hand, DUSK, 0.291, 1.64 * wave(u), BEAD);
    }
  }
  pressure(s, c, 'hand', rain ? VOID : RUBY, rain ? SHINE : RIFT, t, 0.212, 0.18, 1.17);
  if (t >= 0 && s.left) {
    if (rain) flakes(s, c.pin.hand, gate(t, 0, 0.57), VOID, SHINE, 10, 1.23, 0.61, 1.66, 0.94, true);
    else spall(s, c.pin.hand, t, RUBY, RIFT, s.count(11, 3), 8.81, 2.02, 0.58, 13, 0.26, 1.34);
  }
}
function plateRupture(s, c) {
  const p = c.pose,
    t = c.after;
  if (c.form) {
    const v = gate(c.u, 0.17, 0.88);
    for (let j = 0; j < s.count(7, 3) && s.left; j++) {
      const b = s.flat(p.base, (j % 2 ? -1 : 1) * 0.56, 0.108, j * 0.32);
      wick(
        s,
        b,
        s.off(b, 0, 0.61 * rand(j)),
        gate(v, j * 0.076, 0.49 + j * 0.071),
        j % 2 ? RUBY : VOID,
        0.138,
        0.93,
        0.53,
        RIFT
      );
    }
  }
  pressure(s, c, 'hand', VOID, RIFT, t, 0.24, 0.179, 1.42);
  if (t >= 0) {
    const q = s.flat(c.pin.hand);
    splitGround(s, q, t / 0.38, 2.24, s.count(6, 2), RUBY, 1.24, 0.26, 0.21, RIFT, 0.68);
    if (s.left) spall(s, q, t, VOID, CHIP, 9, 6.82, 2.96, 0.82, 13, 0.29, 1.16);
  }
}
function plateHalo(s, c, d, e) {
  const t = c.after,
    p = c.pose;
  if (c.form) {
    // Nothing crosses the open side of the plate formation.
    const m = s.mix(p.hand, p.off, 0.5),
      u = gate(c.u, 0.08, 0.95);
    for (let i = 0; i < s.count(7, 2) && s.left; i++) {
      const x = (i % 2 ? -1 : 1) * (0.34 + i * 0.083),
        v = fract(2 * u + i * 0.31);
      const a = s.at(m, x, 0.31 * v - 0.16);
      wick(s, a, s.off(a, 0, 0.63), v, i % 3 ? VOID : RUBY, 0.127, 1.16, 0.47);
    }
    catchLight(s, p.hand, gate(c.u, 0.56, 0.92), RUBY, 1.1, 1.23);
  }
  pressure(s, c, 'hand', RUBY, RIFT, t, 0.229, 0.194, 1.37);
  if (t >= 0) spall(s, c.pin.hand, t, VOID, SHINE, s.count(7, 2), 4.36, 3.19, 1.31, 13, 0.4);
}
function stoneWheel(s, c, d, e) {
  const t = c.after,
    side = c.i & 1,
    p = c.pose;
  if (!c.i) {
    hold(s, c, e, VOID, THREAD, p.hand, 0.144, 0.76);
    wick(s, p.off, p.hand, gate(c.u, 0.07, 0.86), RUBY, 0.183, 1.12);
  } else {
    const v = gate(t, -0.148, -0.03) * (1 - gate(t, 0.05, 0.176));
    if (v > 0.09) {
      const b = side ? 'tip' : 'rear';
      if (b === 'rear' && p.rear.distanceToSquared(p.base) < 0.03) pressure(s, c, 'off', VOID, SHINE, t, 0.171, 0.14);
      else bevel(s, c, b, side ? 'inner' : 'second', side ? RUBY : VOID, IVORY, EDGE, v * 1.16, 0.182, 0.13);
    }
    if (c.last && t >= 0) {
      splitGround(s, c.pin.base, t / 0.36, 1.73, s.count(5, 2), RUBY, 1.21, 0.32, 0.26, RIFT, 0.67);
      spall(s, c.pin.tip, t, IVORY, SHINE, s.count(7, 2), 8.1, 2.2, 0.71, 13, 0.3, 1.39);
    }
  }
}
export function succession(s, c, d, e) {
  const T = d.terrain;
  stations(s, T?.rupt, s.id, 'plateRupture');
  if (!s.left) return;
  for (const q of e.cargo.list) {
    if (!s.left || !q.live || !s.app.allows(q.move)) continue;
    const b = q.source,
      m = q.move;
    if (q.name !== 'throw' || (q.state !== 3 && q.state !== 4) || !b) continue;
    if (m === 'plateHalo') {
      const falling = q.state === 4;
      const a = q.p,
        dir = s.polar(a, spin(q.id), 0.29, 0.19);
      s.line(dir, s.off(dir, 0, falling ? 1.27 : 0.47), falling ? RUBY : VOID, SHINE, 0.158, falling ? 1.36 : 0.67);
    } else if (m === 'glassRain' && q.state === 4) {
      const a = q.p;
      s.line(a, s.at(q.tail, 0, 0.285, -0.06), IVORY, SHINE, 0.124, 1.13, 0.068, 0.41);
    } else if (m === 'stoneWheel' && q.state === 3) {
      const a = q.p,
        v = sat(a.distanceTo(q.old) / 1.17);
      s.line(a, q.old, VOID, RIFT, 0.148, 0.83 * v, 0.059, 0.34 * v);
    }
  }
}
export const astrolabe = { plateHalo, plateRupture, stoneWheel, voidHurl: falling, glassRain: falling };
