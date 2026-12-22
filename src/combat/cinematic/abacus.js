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
import { code, raster, ghost, erase } from './code.js';
import { airborne, ladder, flurry, spools, outer } from './script.js';

// Xin Yi's columns are small and mechanical around real joints. Let
// legwork erase rows close to the floor. Short replies print only once.
function palm(s, c, d, kind = 0) {
  if (c.feint) return;
  const t = c.after,
    sign = kind === 2 ? -1 : 1;
  if (t < 0) {
    const p = c.pose,
      k = gate(c.u, 0.21, 0.89);
    for (let j = 0; j < 2 && s.left; j++) {
      const side = j ? -1 : 1,
        a = j ? p.off : p.hand;
      const b = s.at(a, side * (0.47 - 0.26 * k), 0.14 + side * 0.17, -0.13);
      wick(s, b, a, gate(c.u, 0.3 + j * 0.09, 0.938), CODE, 0.204, 1.47, 0.56, DIGITS);
      if (!s.low) ghost(s, c, 1 + j, side * (0.14 + 0.18 * (1 - k)), wave(k), true, !!j);
    }
    if (t > -0.17) {
      pressure(s, c, 'tip', JADE, EDGE, t, 0.19, 0.14, 1.27);
      if (s.left) spools(s, c, k, sign);
    }
  } else if (c.hasPin && t < 0.47) {
    const q = c.pin.tip;
    if (kind === 1) erase(s, c, t, false);
    else {
      // Rows shear apart at the hand, like a ledger being torn.
      const n = s.count(kind === 2 ? 5 : 4, 2),
        f = out(t / 0.244),
        heat = 1 - gate(t, 0.08, 0.389);
      s.face(c.yaw2);
      for (let i = 0; i < n && s.left; i++) {
        const r = rand(i + kind),
          h = (i / n - 0.42) * 0.96,
          spread = f * (0.45 + 0.61 * r);
        for (let side = -1; side <= 1 && s.left; side += 2) {
          const pt = s.at(q, side * spread, h + 0.08 - t * t * 4.64, -0.32 * f);
          const end = s.at(pt, -side * 0.14, -0.22 - r * 0.36);
          s.line(pt, end, CODE, DIGITS, 0.214, 1.69 * heat, 0.131, 0.57 * heat, i);
          if (!s.low && s.left) s.line(pt, s.at(pt, -side * 0.29, -0.021), JADE, SHINE, 0.122, 1.31 * heat);
        }
      }
      if (s.left && t < 0.19) catchLight(s, q, t / 0.19, JADE, 0.75, 1.22);
    }
    if (kind === 2 && s.left) footfall(s, c.pin.base, t, CODE, 1.19, -1, 0.97, DIGITS);
  }
}
function weave(s, c, d, e) {
  const b = c.b,
    t = c.after;
  if (c.name === 'ironLeap') {
    code.ironRain(s, c, d);
    if (!c.last && s.left && c.form) {
      const p = c.pose;
      for (let j = -1; j <= 1 && s.left; j += 2) {
        const a = j === 1 ? p.foot : p.other;
        wick(s, s.flat(a), a, gate(c.u, 0.11, 0.96), CODE, 0.186, 1.42, 0.74, DIGITS);
      }
    }
    return;
  }
  if (b.blow === 'palm') return palm(s, c, d, c.name === 'answer3' ? 2 : c.name === 'answer' ? 1 : 0);
  if (b.flurry) return flurry(s, c, d, e);
  if (b.iron === 'point') return code.ironRain(s, c, d);
  if (c.feint || t > 0.571) return;
  const blink = c.name === 'streakHands3',
    sweep = c.name === 'craneWater';
  if (blink && c.i && c.u < 0.68 && c.load.base.distanceToSquared(c.pose.base) > 0.14) {
    const k = wave(c.u / 0.68);
    s.scale = k;
    raster(s, s.at(c.load.base, 0, 0.269), 0.93, c.u * 1.5, 1.28, s.count(6, 2), c.i);
    s.scale = 1;
  }
  if (b.air || b.lift) {
    airborne(s, c, d, e);
    if (sweep && t < 0.01 && !s.low && s.left) {
      const p = c.pose;
      const foot = c.i === 1 ? 'foot' : 'other';
      follow(s, c, foot, CODE, DIGITS, 0.173, 1.36 * wave(c.u), 0.137, 0.21, 6);
      if (s.left && c.form) wick(s, s.flat(p[foot]), p[foot], gate(c.u, 0.18, 0.89), JADE, 0.131, 1, 0.38, THREAD);
    }
    if (c.name === 'moonOver' && c.i === 1 && t >= 0 && t < 0.311) {
      const k = 1 - gate(t, 0.013, 0.29);
      s.scale = k;
      raster(s, s.at(c.pin.tip, 0.31, -0.32), 0.57, t * 4, 0.89, s.count(5, 1), 21, 1);
    }
    return;
  }
  if (c.name === 'snapHands' && t < 0.151) {
    const h = gate(t, -0.098, 0) * (1 - gate(t, 0.017, 0.147)),
      side = c.i === 1 ? -1 : 1;
    pressure(s, c, 'tip', JADE, SHINE, t, 0.154, 0.129, 1.15);
    outer(s, c, h, side);
    spools(s, c, h, side, 0.14 * c.i);
    if (c.last) ghost(s, c, 2, 0.31, h, true);
    return;
  }
  ladder(s, c, d, e);
  if (!s.left || !c.hasPin || t > 0.29) return;
  if ((c.last && c.name === 'longLesson') || (c.name === 'streakHands2' && c.last)) {
    s.scale = 1 - gate(t, 0.054, 0.28);
    const a = c.pin.base,
      side = c.name === 'longLesson' ? -1 : 1;
    for (let i = 0; i < s.count(5, 2) && s.left; i++) {
      const p = s.at(a, side * (0.22 + i * 0.164), 0.072, -0.14 * i);
      wick(s, s.at(p, 0, 0.98 - rand(i) * 0.46), p, (t - i * 0.017) / 0.197, CODE, 0.17, 1.57, 0.81, DIGITS);
    }
  } else if (c.name === 'quickFoot' && !c.i) footfall(s, c.pin.base, t, CODE, 0.72, -1, 0.97, DIGITS);
}
export const abacus = {
  idleHand: weave,
  craneWater: weave,
  moonOver: weave,
  longLesson: weave,
  brushOff: weave,
  ironLeap: weave,
  snapHands: weave,
  quickFoot: weave,
  answer: weave,
  answer2: weave,
  answer3: weave,
  streakHands: weave,
  streakHands2: weave,
  streakHands3: weave,
};
