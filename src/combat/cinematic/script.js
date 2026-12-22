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
import { RESULT } from '../rules.js';

// Staggered scan lines spool off actual striking points in the same order as
// the motion. The forward-facing surfaces are left for the authored tells.
// Peel a narrow stencil off the outside of the moving limb. Against
// the green floor a lone trail under the player almost disappears.
function outer(s, c, k, side, foot = false) {
  if (k < 0.076 || c.feint || !s.left) return;
  const a = c.pose.tip,
    b = c.pose.inner,
    t = c.after;
  const n = s.count(foot ? 6 : 4, 2),
    v = gate(t, -0.143, 0.044);
  const dx = (a.x - c.pose.base.x) * s.z - (a.z - c.pose.base.z) * s.x;
  if (abs(dx) > 0.123) side = Math.sign(dx);
  const d = foot ? 0.91 : 0.68;
  for (let j = 0; j < n && s.left; j++) {
    const r = (j + 0.42) / n,
      y = rand(j + 11 * c.i);
    const p = s.mix(a, b, r * 0.47);
    const h = 0.29 + 0.36 * y;
    const q = s.at(p, side * d * (0.16 + 0.72 * r) * (0.54 + 0.6 * v), 0.23 + 0.27 * wave(r) - v * 0.26 * r, -0.21 * r);
    const tail = s.at(q, -side * 0.041, -h - 0.36 * r * v, -0.04);
    s.line(q, tail, CODE, DIGITS, 0.183, k * (1.91 - 0.39 * r), 0.109, 0.67 * k, j + 1);
    if (!s.low && j % 2 === 0 && s.left) s.line(q, s.at(q, -side * 0.124, 0.018), JADE, SHINE, 0.147, 1.52 * k);
  }
  if (s.left) {
    const end = s.at(a, d * 0.82 * side, 0.137, -0.17);
    s.bend(a, s.at(a, side * 0.27, 0.207, -0.021), end, JADE, EDGE, 0.196, k * 1.61, s.count(3, 1), 0.21, 0.31);
  }
}
function spools(s, c, k, side, walk = 0) {
  if (k < 0.08) return;
  for (let j = 0; j < min(c.n, s.count(9, 3)) && s.left; j++) {
    const f = c.past[j];
    if (c.i !== f.strike) break;
    const u = (s.now - f.at) / 0.235;
    if (u > 1) break;
    const a = s.at(f.tip, side * (0.09 + u * 0.18), 0.19 + walk * u, -u * 0.1);
    const b = s.at(a, 0, -0.33 - 0.42 * rand(j >> 1) - u * u * 0.38);
    s.line(a, b, CODE, DIGITS, 0.168, k * 1.68 * (1 - u), 0.104, k * 0.48 * (1 - u), j);
    if (j % 3 === 2 && s.bits && s.tick && k > 0.47) s.bit(b, 0, -1.41, 0, CODE, j % 2 ? '0' : '1', 0.23, -3);
  }
}
// A spring is measured where his feet left the wall. A floor spring
// has the same travel, but can't leave a mark floating at pillar height.
function spring(s, c, w) {
  if (!w) return;
  const t = c.after,
    m = c.u,
    y = c.pose.base.y,
    up = !!w.b;
  if (!w.kicked && t < 0) {
    const h = gate(m, 0.03, 0.36);
    follow(s, c, 'foot', JADE, EDGE, 0.202, 1.93 * h, 0.154, 0.34, 5);
    follow(s, c, 'other', CODE, DIGITS, 0.227, 1.92 * h, 0.162, 0.37, 5);
    if (m < 0.37) return;
    if (up) s.axis(w.x - w.b.x, w.z - w.b.z);
    const v = gate(m, 0.37, 0.63);
    const root = s.at(c.pose.base, 0, 0.13, up ? -0.49 : 0);
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const a = s.at(root, j * 0.23, 0.06),
        cap = s.at(a, j * 0.29, 0.21);
      s.line(a, cap, JADE, EDGE, 0.183, 1.98 * v, 0.176, 1.77 * v);
      if (s.left) s.line(a, s.at(a, 0, up ? -min(y, 0.86) : 0.67 * v), CODE, DIGITS, 0.237, 2.12 * v, 0.139, 0.78 * v);
      if (!s.low && s.left) raster(s, s.at(a, j * 0.23, -0.29), 0.63, c.t * 2.74, 1.03, s.count(4, 1), j + 3, 1);
    }
    return;
  }
  if (!w.kicked) return;
  const t0 = c.t - (c.beat?.start ?? 0) - c.lead * (c.d.T.wall?.springAt ?? 0.62);
  if (t0 < 0 || t0 > 0.56) return;
  s.axis(w.dx, w.dz);
  const mark = s.pt(w.fx, up ? w.y0 + 0.09 : 0.117, w.fz);
  const foot = up ? s.at(mark, 0, 0, -0.49) : mark;
  const k = 1 - gate(t0, 0.083, 0.52),
    u = out(t0 / 0.46);
  const n = s.count(8, 2);
  for (let j = 0; j < n && s.left; j++) {
    const side = j % 2 ? 1 : -1,
      f = rand(j + 18),
      h = up ? 0.67 + 0.83 * rand(j) : 1.57;
    const p = s.at(foot, side * (0.19 + 0.94 * f * u), (0.48 + 0.89 * f) * wave(t0 / 0.56), 0.187 * u);
    const lower = s.at(p, side * 0.21, up ? -h : -h * 0.46, -0.11);
    s.line(p, lower, CODE, DIGITS, 0.233, 1.89 * k, 0.163, 0.89 * k, j);
    if (!s.low && s.left) s.line(p, s.at(p, j % 2 ? 0.35 : -0.35, 0.059), JADE, EDGE, 0.159, k * 1.68);
    if (s.bits && s.tick && t0 < 0.167)
      s.bit(p, side * s.z * 2.09, 1.13 + f * 1.3, -side * s.x * 2.09, STEEL, j % 2 ? '1' : '0', 0.27, -10);
  }
  if (t < 0) {
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const a = s.at(c.pose.base, j * 0.32, 0.241);
      const b = s.mix(a, mark, 0.63);
      s.bend(a, s.at(b, 0.24 * j, 0.69), b, JADE, THREAD, 0.204, 1.85 * k, s.count(3, 1));
    }
  }
  s.face(c.yaw);
}
// The first of a pair of kicks travels in the opposite direction
// to the second. Begin at the solved toe. The back of the cut fades
// at the hip, in a different plane for the airborne crossing.
function writtenTurn(s, c, side, k, high) {
  const a = c.pose.tip,
    b = c.pose.base,
    angle = atan2(a.x - b.x, a.z - b.z);
  // The toe can travel more than half a turn during one kick. Four
  // chords read as a box in the side cameras. Keep the contour intact
  // and remove only the softer downstrokes on the cheaper tier.
  const n = 8,
    span = 2.57 + 1.09 * gate(c.after, -0.168, 0.03);
  const r = max(0.56, hypot(a.x - b.x, a.z - b.z));
  const p = s.pt(b.x, a.y, b.z);
  let last = a;
  for (let i = 0; i < n && s.left; i++) {
    const v = (i + 1) / n,
      m = wave(v);
    const q = s.polar(p, angle + side * v * span, r + m * (high ? 0.75 : 1.12), high ? 0.68 * m - 0.84 * v : -0.38 * v);
    const h = (1 - 0.66 * v) * k;
    s.line(last, q, i % 3 === 1 ? CODE : JADE, i % 3 === 1 ? DIGITS : EDGE, 0.221, h * 2.1, 0.184, h * 1.73, i);
    if (s.left && i % (s.low ? 4 : 2) === 0) {
      const lower = s.at(q, 0, -0.44 - rand(i + 9) * 0.62);
      s.line(q, lower, CODE, DIGITS, 0.196, h * 1.96, 0.126, h * 0.71, i + 2);
      if (!s.low && s.bits && v > 0.22) s.bit(lower, 0, -1.18, 0, CODE, i === 2 ? '1' : '0', 0.187, -9);
    }
    last = q;
  }
}
function airborne(s, c, d, e) {
  const t = c.after,
    b = c.b,
    side = /L$/.test(c.part) ? -1 : 1;
  if (c.feint || t > 0.52 || (!c.act && t < 0)) return;
  const heel = b.dropHeel;
  const turn = b.blow === 'tornado',
    cross = b.blow === 'butterfly';
  const assist = c.name === 'wallStep',
    p = c.pose.tip;
  const knee = c.part === 'kneeR' || c.part === 'kneeL',
    back = b.blow === 'flash';
  if (assist) {
    spring(s, c, c.act?.wall);
    if (t < 0 && c.act?.wall && !c.act.wall.kicked) return;
  }
  const v = gate(t, heel ? -0.33 : turn || cross ? -0.29 : -0.181, -0.019) * (1 - gate(t, 0.055, heel ? 0.34 : 0.249));
  if (v > 0.042 && s.left) {
    if (turn || cross) writtenTurn(s, c, side, v, cross);
    if (c.name === 'threeOnAir' && !heel) {
      // Three snapped, alternately handed steps. An empty rung falls
      // away from the foot as the next one replaces it.
      const mark = s.at(p, 0, -0.12, -0.035);
      for (let i = 0; i < s.count(4, 2) && s.left; i++) {
        const a = s.at(mark, 0.23 * i * side, -0.089 * i, -0.11 * i);
        const z = s.at(a, side * (0.97 + 0.25 * c.i), 0.18 * i - 0.12, -0.46);
        const tail = s.at(z, 0, -0.57 - 0.25 * c.i);
        s.line(a, z, i ? CODE : JADE, i ? DIGITS : EDGE, 0.217, v * (2.06 - 0.28 * i), 0.171, v * 1.28, i);
        if (s.left) s.line(z, tail, CODE, DIGITS, 0.177, 1.88 * v, 0.111, 0.71 * v, c.i + i);
      }
    } else if (back || knee || (assist && !heel) || (c.name === 'craneWater' && c.last)) {
      // Flying knee has a knee part and no blow tag in strikes.js.
      // Let the trailing mark clear the player's flank beyond hit stop.
      const lean = knee ? -side : side;
      const buckle = knee ? 0.91 : back ? 0.84 : 0.82;
      const q = s.at(p, lean * (buckle + 0.36 * gate(t, -0.09, 0.061)), back ? 0.53 : knee ? 0.68 : 0.14, -0.4);
      for (let j = 0; j < s.count(4, 2) && s.left; j++) {
        const a = s.at(q, lean * (0.233 * j), 0.13 * j - 0.23, -0.091 * j);
        const tail = s.at(a, -lean * 0.16, back ? -1.4 : knee ? -1.73 : 0.02, -(back ? 0.34 : knee ? 0.71 : 2.09));
        s.line(p, a, JADE, j === 0 ? EDGE : DIGITS, 0.206, 1.94 * v, 0.176, 1.12 * v, j);
        if (s.left) s.line(a, tail, j % 2 ? CODE : JADE, j % 2 ? DIGITS : EDGE, 0.194, 1.86 * v, 0.148, 0.62 * v, j);
      }
    }
    if (heel && t < 0.19) {
      const leading = s.at(p, -0.24, 0.043);
      const h = (1 - gate(t, 0.011, 0.19)) * v;
      const height = 1.27 + 1.27 * gate(c.u, 0.47, 0.91);
      s.line(leading, s.at(leading, 0, height, -0.31), JADE, RUSH, 0.243, 1.94 * h, 0.089, 0.41 * h);
      if (s.left) s.line(p, s.at(p, 0.23, height * 0.74), CODE, DIGITS, 0.235, 2.09 * h, 0.136, 0.67 * h);
    }
    if (heel && t >= 0 && c.hasPin && s.left) {
      // The contact stays at the heel. Only lateral debris moves.
      const fade = 1 - gate(t, 0.082, 0.343);
      s.face(c.yaw2);
      const root = s.flat(c.pin.tip),
        r = out(t / 0.233);
      const storm = c.name === 'stormStep',
        fork = c.name === 'threeOnAir';
      for (let j = 0; j < s.count(9, 4) && s.left; j++) {
        const side = j % 2 ? -1 : 1,
          f = rand(j + 23),
          x = 0.33 + 0.13 * j;
        const end = s.at(root, side * (0.29 + r * x), 0.04, r * (fork ? 0.31 - 0.104 * j : 0.57 - f * 1.31));
        const up = s.at(
          end,
          storm ? side * 0.33 * r : 0,
          (0.44 + (storm ? 1.64 : 0.96) * rand(j + 7)) * (1 - r * 0.27),
          -0.13 * f
        );
        s.line(end, up, CODE, DIGITS, 0.224, fade * 1.99, 0.152, fade * 0.95, 2 * j);
        if (s.left && (!s.low || j % 2)) s.line(end, root, j % 2 ? JADE : STEEL, EDGE, 0.181, 1.94 * fade);
      }
      if (s.bits && t < 0.09) s.bit(root, 0.83, 2.1, -0.52, JADE, '1', 0.25, -15);
    }
    if (s.left) outer(s, c, v, side, true);
    if (s.left)
      bevel(
        s,
        c,
        'tip',
        'base',
        JADE,
        CODE,
        turn ? SHINE : THREAD,
        1.79 * v,
        turn ? 0.212 : 0.165,
        heel ? 0.132 : 0.16,
        0.79
      );
    if (s.left) spools(s, c, v, side, heel ? 0.41 : 0.11);
    if (turn) whisk(s, c, 'tip', JADE, v, '/', -8, 0.35);
  }
  if (t < 0 && s.left) {
    s.scale *= gate(c.u, 0.04, 0.72);
    const a = s.at(p, 0.27 * side, -0.49);
    raster(s, a, turn ? 1.03 : 0.56, c.u, heel ? 1.38 : 0.81, s.count(5, 2), 3 * c.i, 1);
  }
}
function ladder(s, c, d, e) {
  if (c.b.flurry) return flurry(s, c, d, e);
  if (c.last && c.b.iron === 'point') return code.ironRain(s, c, d);
  if (c.b.air || c.b.blow === 'tornado' || c.b.dropHeel || c.b.lift) return airborne(s, c, d, e);
  const t = c.after;
  if (t > 0.33 || c.feint) return;
  const leg = /foot/.test(c.part),
    el = /elbow/.test(c.part),
    side = /L$/.test(c.part) ? -1 : 1;
  const h = gate(t, -0.172, -0.01) * (1 - gate(t, 0.034, 0.248));
  const a = c.pose.tip;
  if (t < 0) {
    s.scale = gate(c.u, 0.07, 0.96);
    raster(s, s.at(a, side * 0.17, -0.28), 0.51, c.u, 0.62, s.count(3, 1), c.i + 6, 1);
    s.scale = 1;
  }
  if (h < 0.08) return;
  const stroke = c.b.blow;
  // The turning heel actually ends in a straight push. Draw the drive
  // back from the heel, as opposed to the outside edge of the round.
  if (leg && stroke === 'spinBack') {
    const r = out((t + 0.135) / 0.224),
      n = s.count(6, 3);
    for (let j = 0; j < n && s.left; j++) {
      const v = j / (n - 1);
      const end = s.at(a, side * (0.24 + v * 0.74) * (0.67 + 0.69 * r), 0.28 * v + 0.13, -0.18 * v);
      const from = s.at(end, side * 0.34, -0.09 - 0.32 * v, -0.49 - (0.67 + v * 0.91) * r);
      if (!j) s.line(a, from, JADE, SHINE, 0.226, 2.04 * h, 0.13, 0.76 * h);
      else s.line(end, from, JADE, v > 0.63 ? DIGITS : EDGE, 0.208, (2.13 - 0.26 * v) * h, 0.154, 0.82 * h, j);
      if (s.left) s.line(end, s.at(end, 0, -0.53 - v * 0.91), CODE, DIGITS, 0.217, h * 1.97, 0.142, 0.71 * h, 6 + j);
    }
  } else if (leg && (stroke === 'round' || stroke === 'side' || stroke === 'front')) {
    const spin = stroke === 'round',
      up = c.name === 'stairKick' || c.name === 'stairKickM';
    const n = s.count(spin ? 6 : 4, 2);
    const f = gate(t, -0.15, 0.09);
    for (let j = 0; j < n && s.left; j++) {
      const v = (j + 1) / n;
      const d = up ? 0.73 + 0.17 * c.i : stroke === 'front' ? 0.82 : 1.19;
      const p = s.at(
        a,
        side * v * (spin ? 1.4 : 1) * d,
        -0.101 + 0.29 * wave(v),
        -(spin ? v * v : 0.7 * v) * (0.48 + 0.81 * f)
      );
      const q = s.at(p, side * 0.29 * v, up ? -0.34 - 0.64 * v : -0.16 * v, -0.37 - 0.56 * v);
      s.line(p, q, CODE, DIGITS, 0.219, h * 1.94, 0.13, 0.63 * h, j);
      if (s.left) s.line(a, p, JADE, j % 2 ? EDGE : THREAD, 0.186, h * 1.56, 0.157, h * 1.87, j);
    }
  } else if (el || stroke === 'hook' || stroke === 'backfist' || (c.name === 'idleHand' && c.i === 2)) {
    // Fold an elbow into a very short chipped edge. Keep the hooked
    // wrist on the outside of a passing rib, even at reduced density.
    const fist = c.name === 'idleHand' && c.i === 2,
      hook = stroke === 'hook';
    const sign = side * (hook || el ? -1 : 1);
    const curl = el ? 0.84 : fist ? 1.67 : hook ? 1.34 : 1.17;
    const cut = s.at(a, sign * curl, 0.24, -0.89);
    s.bend(a, s.at(a, sign * curl, 0.67, 0.09), cut, JADE, el ? CHIP : EDGE, 0.21, 1.95 * h, s.count(6, 3), 0.81, 0.77);
    for (let j = 0; j < s.count(el ? 4 : 6, 2) && s.left; j++) {
      const v = (j + 1) / s.count(el ? 4 : 6, 2);
      const b = s.at(cut, -sign * (1 - v) * 0.76, 0.32 * wave(v), 0.63 * (1 - v));
      const q = s.at(b, el ? sign * 0.39 : 0, el ? -0.36 * rand(j) : -0.76 * rand(j) - 0.42, -0.29);
      s.line(b, q, CODE, el ? CHIP : DIGITS, 0.219, 1.97 * h, 0.13, 0.66 * h, j + 4);
    }
  }
  if (s.left) outer(s, c, h, side, leg);
  if (leg && s.left) bevel(s, c, 'tip', 'base', JADE, CODE, THREAD, 1.49 * h, 0.163, 0.128, 0.79);
  else if (!leg && s.left) pressure(s, c, 'tip', JADE, el ? CHIP : EDGE, t, 0.169, 0.142, 1.16);
  spools(s, c, h, side, c.b.blow === 'front' ? -0.23 : 0);
  if (!leg && !el && s.left) ghost(s, c, 2, -side * 0.293, h, true, side < 0);
  if (c.last && leg && t >= 0 && c.hasPin) {
    s.scale = h;
    raster(s, s.at(c.pin.tip, side * (0.15 + 0.45 * out(t / 0.23)), -0.53), 0.87, t * 2, 1.04, s.count(5, 2), 7);
  }
}
function flurry(s, c, d, e) {
  const t = c.after;
  const roof = c.name === 'oneRoof',
    hundred = c.name === 'hundredHands';
  if (c.last && (roof || hundred)) {
    if (t >= 0) {
      const v = out(t / 0.204),
        k = 1 - gate(t, 0.099, 0.39);
      if (t > 0.57 || !c.hasPin) return;
      // The one-handed push peels laterally from a single palm.
      // Double release sends the lower halves of both stacks down.
      for (let j = 0; j < s.count(hundred ? 12 : 8, 4) && s.left; j++) {
        const side = hundred ? (j % 2 ? 1 : -1) : -1;
        const f = (hundred ? j >> 1 : j) * (s.low ? (hundred ? 3 : 2) : 1);
        const a = hundred ? (side === 1 ? c.pin.off : c.pin.hand) : c.pin.hand;
        const p = s.at(
          a,
          side * (0.13 + 0.257 * f) * (0.23 + 0.87 * v),
          0.67 - 0.09 * f - 2.94 * t * t,
          -0.25 * v - 0.16 * f
        );
        const end = s.at(p, side * 0.079, -(0.53 + 0.83 * rand(j + 8)) * (0.49 + 0.72 * v), 0.14);
        s.line(p, end, CODE, DIGITS, 0.214, 1.91 * k, 0.146, 0.83 * k, j);
        if (!s.low && s.left) s.line(p, s.at(p, 0.26 * side), JADE, EDGE, 0.161, 1.81 * k);
      }
      if (s.left && t < 0.24) follow(s, c, 'hand', JADE, EDGE, 0.23, 1.79 * k, 0.16, 0.26, 5);
      return;
    }
    const k = gate(c.u, 0.14, 0.93);
    ghost(s, c, 1, -0.46, k, true);
    if (hundred && s.left) ghost(s, c, 1, 0.46, k, true, true);
    if (t > -0.18 && s.left) raster(s, s.at(c.pose.tip, 0, -0.42), 0.84, c.u, 0.98, s.count(6, 2), 4, 1);
    return;
  }
  if (!c.b.flurry) return ladder(s, c, d, e);
  if (!c.act) return;
  const pattern = c.b.flurry,
    F = d.flurry.cur,
    active = F?.b === c.beat;
  if (active && F.res === RESULT.PARRIED) return;
  const single = pattern.kind === 'right',
    rain = c.name === 'streakHands',
    storm = c.name === 'stormStep';
  const step = pattern.dur / (pattern.n - 1);
  const beat = max(0, t) / step,
    idx = active ? max(0, F.i - 1) : min(pattern.n - 1, floor(beat));
  const k = gate(t, -0.199, -0.013) * (1 - gate(t, pattern.dur - 0.034, pattern.dur + 0.046));
  if (k < 0.051) return;
  const left = !single && idx % 2 === 1;
  const n = s.count(single ? 4 : 6, 2);
  // The two fast chains own opposing sides. Rain on One Roof writes
  // down one side only. Work from shoulders and real hand points.
  for (let j = 0; j < n && s.left; j++) {
    const side = single ? -1 : (j + idx) % 2 ? 1 : -1;
    const f = j / n,
      b = fract(beat + 0.24 - j * 0.183),
      hot = k * (0.58 + 0.55 * wave(b));
    const frame = c.past[min(c.n - 1, j + 1)];
    const pose = frame?.strike === c.i ? frame : c.pose;
    const arm = side < 0 ? pose.hand : pose.off,
      shoulder = side < 0 ? pose.wing : pose.left;
    const reach = wave(b) * 0.52;
    const width = storm ? 0.57 + 0.48 * f : rain ? 0.74 + 0.74 * f : roof ? 0.71 + 0.94 * f : 0.89 + 0.85 * f;
    const rise = rain ? 0.84 - 1.49 * b : roof ? 0.91 - 1.41 * f : storm ? 0.12 + 0.71 * b : 0.86 - 1.46 * f;
    const elbow = s.at(shoulder, side * width, rise, -0.56 + 0.17 * b);
    const wrist = s.at(arm, side * width * (0.63 + 0.26 * f), rise + 0.071, reach - 0.32);
    const cap = s.at(wrist, -side * 0.267, 0.23, 0.19);
    s.line(elbow, wrist, CODE, DIGITS, 0.209, 1.34 * hot, 0.176, 1.96 * hot, j);
    if (s.left) s.line(wrist, cap, JADE, EDGE, 0.207, 1.93 * hot, 0.103, 1.23 * hot, j);
    if (s.left) s.line(elbow, shoulder, j % 3 ? CODE : JADE, THREAD, 0.164, 1.56 * hot, 0.081, 0.41 * hot, j);
    if (s.left) {
      const tail = s.at(wrist, 0, rain ? -1.11 : -0.61);
      s.line(wrist, tail, CODE, DIGITS, 0.196, 1.93 * hot, 0.115, 0.71 * hot, j);
      if (s.bits && s.tick && rain) s.bit(tail, 0, -2.01, 0, CODE, j % 2 ? '1' : '0', 0.172, -4);
    }
  }
  const live = left ? 'off' : 'hand';
  if (s.left) follow(s, c, live, JADE, THREAD, 0.197, 1.72 * k, 0.095);
  if (s.left) s.dot(c.pose[live], JADE, 0.198, k * 1.79, SHINE);
  whisk(s, c, live, CODE, k, '1', -10);
}
function reload(s, c) {
  const u = sat(c.u);
  if (c.after > 0 || u < 0.04) return;
  // A little clatter of separated characters as the old pair falls,
  // followed by two offset columns feeding into his palms at hip height.
  // No sparks fly into the actual firing lane or toward the player.
  for (let i = 0; i < 2 && s.left; i++) {
    const hand = i ? c.pose.off : c.pose.hand,
      side = i ? -1 : 1;
    const v = sat((u - 0.038 - 0.091 * i) / 0.81);
    const away = out(v * 1.59),
      drop = 1 - gate(v, 0.38, 0.79);
    if (drop > 0.025) {
      const a = s.at(
        hand,
        side * (0.086 + 1.14 * away),
        0.19 * wave(v * 2) - min(hand.y - 0.12, 1.94 * v * v),
        -0.67 * away
      );
      s.line(
        a,
        s.at(a, -side * (0.196 + 0.32 * away), 0.16 * v, -0.082),
        STEEL,
        CHIP,
        0.157,
        drop * 1.47,
        0.076,
        drop * 0.68
      );
      if (!s.low && s.left) s.line(a, s.at(a, side * 0.092, 0.19, -0.23), CODE, DIGITS, 0.162, 1.19 * drop);
    }
    const h = gate(v, 0.079, 0.36) * (1 - gate(u, 0.76, 1));
    if (h < 0.04) continue;
    const n = s.count(4, 2);
    for (let j = 0; j < n && s.left; j++) {
      const f = (j + 0.5) / n,
        r = out((v - 0.13 * f) / 0.88);
      const q = s.at(hand, side * (0.154 + (0.94 - r * 0.63) * f), (0.87 - 0.21 * f) * (1 - r) - 0.077, -0.16 * f);
      const z = s.at(q, side * 0.031, -0.48 * (1 - 0.19 * f), -0.047);
      s.line(q, z, j === 1 ? JADE : CODE, DIGITS, 0.184, 1.88 * h, 0.117, 0.91 * h, j + i * 5);
      if (!s.low && s.left) s.line(q, s.at(q, -side * 0.191, 0.037), JADE, EDGE, 0.137, h * 1.45);
    }
    if (s.left) s.line(hand, s.at(hand, side * 0.357, 0.083, -0.14), JADE, SHINE, 0.159, 1.97 * h, 0.115, 0.92 * h);
  }
}
function mirror(s, c, d, e) {
  if (c.name === 'lessonM') code.lesson(s, c, d, e);
  else if (c.name === 'thousandHandsM') code.thousandHands(s, c, d, e);
  else ladder(s, c, d, e);
  if (s.low || !s.left || c.after > -0.064) return;
  s.scale = 0.67 * wave(c.u);
  const side = /L$/.test(c.part) ? 1 : -1;
  const a = s.at(c.pose.spine, side * 0.48, -0.37, -0.24);
  raster(s, a, 0.41, c.u, 0.94, 3, c.i, 1);
}
function hold(s, c) {
  if (c.i > 0 && !c.feint) {
    // A real counter may be interrupted during its load. Never paint
    // the missed pulse at the origin or at a previous hit.
    if (!c.act && !c.hasPin) return;
    if (c.after >= 0) erase(s, c, c.after, false);
    else ladder(s, c);
    return;
  }
  const u = sat(c.u * 2.24),
    k = gate(c.u, 0.009, 0.24) * (1 - gate(c.exit, 0.01, 0.187));
  if (k < 0.06) return;
  const p = c.pose.hand,
    n = s.count(5, 3);
  const side = (p.x - c.pose.base.x) * s.z - (p.z - c.pose.base.z) * s.x < 0 ? -1 : 1;
  // Fingers of code climb at different rates then freeze in the open
  // space beside his hand. The held breath ends on a catch or a release.
  for (let j = 0; j < n && s.left; j++) {
    const f = (j + 0.25) / n,
      r = rand(j * 9),
      v = gate(u, 0.075 * f, 0.83 + 0.17 * r);
    const end = s.at(p, side * (0.19 + f * 0.78), 0.13 + 0.51 * v - 0.27 * f, 0.047 + 0.092 * r);
    const root = s.at(end, -side * 0.016, -0.19 - 0.48 * wave(f) * v - 0.082 * r);
    s.line(end, root, j === 0 ? JADE : CODE, DIGITS, 0.198, 1.83 * k, 0.135, 0.96 * k, j + 2);
    if (s.left && j === 0) s.line(p, end, JADE, EDGE, 0.177, 1.57 * k, 0.123, 0.69 * k);
  }
  if (s.left)
    s.line(
      s.at(p, side * 0.08, 0.11),
      s.at(p, side * (0.28 + 0.79 * u), 0.095),
      JADE,
      EDGE,
      0.151,
      k * 1.69,
      0.082,
      k * 0.82
    );
}
// Conditional details are independent of the underlying attack and guard.
// They listen to outcomes rather than drawing a second advance warning.
export function reply(s, c, d, e) {
  for (const b of e.shards.list)
    if (b.live && b.tag === 'ink' && s.left) {
      const u = b.age / 0.37,
        wall = b.b && b.name === 'ironRain';
      if (wall && !s.app.responds('fx-wokeRain')) continue;
      s.axis(b.vx, b.vz);
      if (wall) {
        // Each actual stop throws its own short row back toward the source.
        // End at the front of the pillar, even with gcd right behind it.
        const h = 1 - gate(u, 0.18, 0.91),
          r = out(u);
        for (let j = 0; j < s.count(7, 3) && s.left; j++) {
          const side = j % 2 ? -1 : 1;
          const v = rand(j + 13),
            height = 0.49 + 1.16 * v;
          const p = s.at(
            b.p,
            side * r * (0.26 + 0.73 * rand(j)),
            height * wave(u) - 0.59 * u,
            -0.082 - r * (0.64 + 0.76 * v)
          );
          const tail = s.at(p, side * 0.13, -0.58 - v * 0.41, 0.11);
          s.line(p, tail, CODE, DIGITS, 0.209, h * 2.07, 0.143, h * 0.82, j);
          if (s.left && (!s.low || !j))
            s.line(p, s.at(p, -side * 0.19, -0.21, 0.43), j % 3 ? JADE : STEEL, CHIP, 0.212, h * 2.11, 0.128, h * 0.72);
        }
        continue;
      }
      for (let j = 0; j < s.count(3, 2) && s.left; j++) {
        const a = (rand(j + 11) - 0.5) * 2.07;
        const h = 0.073 + 0.37 * rand(j + 2) + 0.39 * (b.a ? 1 : 0);
        const amp = 1 - u;
        const p = s.at(b.p, a * out(u) * 0.51, h * wave(u) - 0.76 * u * u, -(0.14 + rand(j + 16) * 0.57) * out(u));
        s.line(p, s.at(p, 0, -0.38 * amp), j ? CODE : JADE, CHIP, 0.143, amp * 1.83, 0.079, amp * 0.53, j);
      }
    }
  const q = e.hits.latest();
  if (q.live && q.tag === 'player:parry' && q.age < 0.32 && s.left) {
    const key =
      q.move === 'lesson'
        ? 'fx-wokeLesson'
        : q.move === 'ironRain'
          ? 'fx-wokeBullets'
          : q.move === 'wallStep'
            ? 'fx-wokeWall'
            : q.move === 'oneRoof'
              ? 'fx-wokeBurst'
              : '';
    if (key && s.app.responds(key)) {
      const a = q.located ? q.p : s.hero.now.base;
      if (ok(a)) {
        s.face(q.yaw);
        s.scale = 1 - q.age / 0.32;
        const n = q.move === 'lesson' ? 3 : q.move === 'oneRoof' ? 7 : 5;
        if (key === 'fx-wokeBullets') {
          const contact = e.contacts.latest();
          const p = contact.live && ok(contact.p) ? contact.p : a;
          const x = out(q.age / 0.19),
            h = gate(q.age, 0.025, 0.104);
          for (let j = 0; j < s.count(8, 4) && s.left; j++) {
            const dir = j % 2 ? 1 : -1,
              v = j >> 1;
            const b = s.at(
              p,
              dir * (0.51 + x * (0.65 + v * 0.22)),
              0.58 - 0.21 * v - 0.94 * x * x,
              -0.44 - 0.36 * v * x
            );
            s.line(b, s.at(b, -dir * 0.19, -0.82, 0.26), CODE, DIGITS, 0.218, 2.27 * h, 0.139, 0.81 * h, j);
            if (!s.low && s.left) s.line(b, s.at(b, dir * 0.26, 0.16), JADE, EDGE, 0.159, h * 1.86);
          }
        } else
          for (let j = -1; j < 2 && s.left; j += 2) {
            const p = s.at(a, j * (0.24 + q.age * 1.57), -0.41 - q.age, -0.24);
            raster(s, p, 0.54, q.age * 2, 0.74, s.count(n, 2), j + 1);
          }
      }
    }
  }
  const a = e.counters.latest();
  if (
    a.live &&
    s.left &&
    (a.tag === 'dragon:bend' || a.tag === 'dragon:returned') &&
    a.move === 'twoThunders' &&
    s.app.responds('fx-wokeThunder')
  ) {
    const t = a.age,
      k = gate(t, 0, 0.068) * (1 - gate(t, 0.28, 0.56)),
      n = s.count(6, 3);
    // Bend is a successful evasion. Pull the code up and away from
    // the shoulders. The returned shot itself is drawn by the game.
    for (let j = 0; j < n && s.left; j++) {
      const side = j % 2 ? 1 : -1,
        v = (j >> 1) * 0.38;
      const p = s.at(c.pose.spine, side * (0.88 + v + 0.52 * out(t / 0.34)), 0.27 + 2.31 * t + 0.46 * rand(j), -0.41);
      s.line(p, s.at(p, 0, -0.61 - v), CODE, DIGITS, 0.196, k * 1.86, 0.121, k * 0.56, j);
      if (!s.low && s.left) s.line(p, s.at(p, -0.22 * side, 0.043), JADE, EDGE, 0.139, k * 1.69);
    }
  }
  if (
    a.live &&
    a.tag === 'player:perfectDodge' &&
    (a.name === 'leaveFloor' || a.move === 'fallingFist') &&
    s.app.responds('fx-wokeFist')
  ) {
    s.scale = 1 - gate(a.age, 0.09, 0.39);
    raster(s, s.at(s.p.position, 0, 0.15, -0.53), 1.05, a.age * 2, 1.06, s.count(5, 2), 1);
  }
  if (c.name === 'stillHand' && c.i === 0 && c.exit > 0 && c.exit < 0.37 && s.app.responds('fx-wokeStill')) {
    const p = c.pose.hand,
      n = s.count(5, 2),
      h = 1 - gate(c.exit, 0.069, 0.334);
    const side = (p.x - c.pose.base.x) * s.z - (p.z - c.pose.base.z) * s.x < 0 ? -1 : 1;
    for (let i = 0; i < n && s.left; i++) {
      const f = (i + 0.25) / n,
        v = gate(c.exit, 0.044 * f, 0.22 + 0.11 * f);
      const at = s.at(p, side * (0.19 + f * 0.78), 0.64 - 0.27 * f - 1.26 * v, 0.047);
      const tail = s.at(at, 0, -min(max(0, at.y - 0.1), 0.31 + 0.26 * v));
      s.line(at, tail, CODE, DIGITS, 0.191, 1.75 * h, 0.134, 0.69 * h, i + 2);
    }
  }
}
export const script = {
  threeOnAir: airborne,
  skyTurns: airborne,
  oneRoof: flurry,
  hundredHands: flurry,
  stormStep: ladder,
  wallStep: airborne,
  reload,
  lessonM: mirror,
  stairKickM: mirror,
  closeIronM: mirror,
  thousandHandsM: mirror,
  stillHand: hold,
  stairKick: ladder,
  closeIron: ladder,
};

export { airborne, ladder, flurry, spools, outer };
