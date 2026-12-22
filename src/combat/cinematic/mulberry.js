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

// Wen Yao folds paper and moonlight. Close-range attacks get a crease
// instead of the round pearl used by his projectiles. The two sides of
// each leaf turn at different times as it falls.
function paper(s, p, t, side, r, up, amount, seed = 0) {
  if (t <= 0 || t > 0.59 || !s.left) return;
  for (let i = 0; i < amount && s.left; i++) {
    const q = rand(seed + i + 3),
      v = (t - i * 0.014) / (0.313 + q * 0.19);
    if (v <= 0 || v >= 1) continue;
    const a = rand(seed - i + 36),
      h = tent(v, 0.136);
    const turn = PI * (v * (1.72 + 1.2 * a) + q);
    const tip = s.at(
      p,
      side * (0.27 + q * 0.61) * r * out(v) + 0.144 * sin(turn),
      wave(v) * up * (0.57 + 0.71 * a) - min(0.66, p.y - 0.09) * v * v,
      (a - 0.53) * r * out(v)
    );
    const fold = s.at(tip, 0.131 * side * cos(turn), 0.173 - 0.076 * sin(turn), 0.139 * sin(turn));
    const next = s.at(fold, 0.186 * side * cos(turn + 0.87), -0.087 * sin(turn), 0.047);
    s.line(fold, tip, i % 3 ? MOON : PEARL, THREAD, 0.209, 1.51 * h, 0.11, 0.64 * h, i);
    if (!s.low && s.left) s.line(fold, next, i % 3 ? JADE : IVORY, SHINE, 0.139, h * 1.23, 0.082, h * 0.41);
  }
}
// The lead side of this rig is +x in the local facing basis. Never put
// heat in front of the fist to compensate for a blocked camera. Turn
// the folded end back along the outside of the actual striking limb.
function paw(s, c, weight, sharp = false) {
  const t = c.after;
  if (c.feint || t > 0.534) return;
  const knee = c.name === 'snapKnee',
    upper = c.name === 'streakFlurry' && c.last;
  const hook = (c.name === 'tripoWeave' && !c.i) || (c.name === 'streakFlurry' && c.i === 2);
  const lead = c.part === 'fistL',
    j = lead ? 1 : -1;
  const p = c.pose.tip,
    root = c.pose.inner;
  const h = gate(t, sharp ? -0.113 : hook ? -0.211 : -0.172, -0.029) * (1 - gate(t, 0.025, sharp ? 0.145 : 0.204));
  if (h > 0.018 && s.left) {
    const k = weight * h;
    const spread = (sharp ? 0.85 : 1.21) * weight;
    const lean = gate(t, -0.118, 0.093);
    const swing = hook ? 0.29 + 0.67 * lean : 0;
    const tail = s.at(
      root,
      j * (spread + swing),
      knee ? -0.37 : upper ? -0.92 : hook ? 0.21 : 0.34 * (1 - lean),
      hook ? -0.39 : -0.34 - 0.47 * lean
    );
    const fold = s.at(
      s.mix(root, p, 0.28),
      j * (0.41 + spread * 0.41 + swing * 0.47),
      knee ? -0.19 : upper ? -0.73 : hook ? 0.21 : 0.29,
      -0.063
    );
    const rib = s.at(fold, j * 0.27, knee ? 0.33 : upper ? 0.58 : -0.48, -0.083);
    const light = lead || knee ? JADE : MOON;
    s.bend(p, fold, tail, light, EDGE, 0.264, 1.67 * k, s.count(5, 2), 0.55, 0.51, c.i);
    if (s.left) s.bend(p, rib, tail, lead || knee ? PEARL : JADE, THREAD, 0.239, 1.82 * k, s.count(4, 2), 0.39, 0.37);
    if (s.left && !s.low) {
      const seam = s.at(tail, -j * 0.12, upper ? 0.53 : knee ? 0.46 : -0.22, 0.46);
      s.line(tail, seam, MOON, SHINE, 0.186, k * 1.72, 0.077, 0.49 * k);
      if (s.left) s.line(seam, root, light, THREAD, 0.182, k * 1.56);
    }
    if (s.left) s.dot(p, PEARL, 0.189 * weight, h * 1.66, SHINE);
    if (s.left) bevel(s, c, 'tip', 'inner', light, MOON, SHINE, k * 1.48, 0.201, sharp ? 0.107 : 0.132, 0.51);
    whisk(s, c, 'tip', MOON, k, "'", -3, 0.32);
  }
  if (c.hasPin && s.left) {
    const x = c.pin.tip;
    const a = s.at(x, j * (knee ? 0.52 : 0.29), knee ? -0.06 : 0.13, -0.17);
    paper(
      s,
      a,
      t,
      j,
      weight * (upper ? 1.08 : 1.38),
      upper ? 1.23 : sharp ? 0.44 : 0.63,
      s.count(sharp ? 3 : 5, 2),
      4 * c.i
    );
    if (t > 0 && s.left && (knee || upper)) {
      const open = out(t / 0.302),
        hot = 1 - gate(t, 0.076, 0.362);
      const point = s.at(x, -j * (0.07 + 0.78 * open), open * (upper ? 1.71 : 1.04), -0.29 * open);
      s.bend(point, s.at(x, -j * 1.28, 0.16, -0.12), x, JADE, SHINE, 0.24, hot * 1.59, s.count(4, 2), 0.37, 0.22);
    }
  }
}
function fan(s, c, large = false) {
  if (c.feint) return;
  const t = c.after;
  if (t < 0) return paw(s, c, 1.09);
  if (!c.hasPin || !s.left || t > 0.51) return;
  const h = 1 - gate(t, 0.073, large ? 0.43 : 0.37),
    v = out(t / (large ? 0.29 : 0.23));
  const r = (large ? 1.98 : 1.68) * v;
  // The counter folds back towards the forearms like a pair of guard
  // shutters. Three Paws opens through the final palm only.
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const root = large ? (j > 0 ? c.pin.off : c.pin.tip) : c.pin.tip;
    const knuckle = s.at(root, j * r * 0.72, large ? 0.74 : -0.65, -0.11);
    const tip = s.at(root, j * r, 0.217 + (large ? -0.44 : 0.62) * v, -0.27 - 0.44 * v);
    const rim = s.at(root, j * 0.47 * r, large ? -0.74 : 0.42, -0.46);
    s.bend(tip, knuckle, root, large ? MOON : JADE, EDGE, 0.281, h * 1.93, s.count(5, 2), 0.67, 0.57);
    if (s.left) s.bend(tip, rim, root, large ? JADE : PEARL, THREAD, 0.232, h * 1.88, s.count(4, 2), 0.74, 0.39);
    if (!s.low && s.left) {
      const edge = s.at(tip, j * 0.37, 0.34 * v, -0.09);
      s.line(edge, tip, large ? PEARL : GOLD, SHINE, 0.205, h * 1.97, 0.115, 0.94 * h);
      if (s.left) s.bend(edge, s.at(knuckle, -j * 0.19, 0.28), root, MOON, CHIP, 0.156, h * 1.41, 3);
      if (s.left) paper(s, root, t, j, large ? 1.99 : 1.62, 0.81, 3, 3 * j);
    }
  }
}
function dancer(s, c, high = false, wide = false) {
  const t = c.after;
  if (t > 0.56 || c.feint) return;
  const sweep = c.name === 'sweepingBrush',
    spin = c.name === 'tripoSpin';
  const h = gate(t, wide ? -0.276 : -0.196, -0.035) * (1 - gate(t, 0.042, wide ? 0.284 : 0.224));
  if (h > 0.043) {
    // Read ankle and knee directly. The engine selects the idle hand
    // again in recovery. It must never pull the end of the kick with it.
    const tip = c.pose.foot,
      root = c.pose.base;
    if (high && s.left) {
      // The right shin folds almost parallel to the line of sight in
      // the high kick. Unfurl the fold at the outside of the knee.
      // Take its impression at impact as the heel tucks under the body.
      const mark = c.hasPin ? c.pin : c.pose;
      const a = mark.foot,
        knee = mark.inner;
      const turn = gate(t, -0.16, 0.19);
      const pressure = h * (spin ? 1.83 : 1.98),
        side = spin ? 0.54 : 0.96;
      const hem = s.at(knee, side - 0.14 * turn, spin ? -0.39 + 0.83 * turn : -0.97 + 0.97 * turn, -0.24 - 0.34 * turn);
      const edge = s.at(knee, side * 0.88, 0.13 + 0.51 * turn, 0.056);
      const fold = s.at(hem, -0.48, -0.21, 0.29);
      s.bend(a, edge, hem, spin ? MOON : JADE, EDGE + CARRY, 0.263, pressure, s.count(5, 2), 0.74, 0.69);
      if (s.left)
        s.bend(a, fold, hem, spin ? JADE : PEARL, THREAD + CARRY, 0.199, pressure * 0.94, s.count(4, 2), 0.72, 0.58);
      if (s.left && !s.low)
        s.line(hem, s.at(hem, -0.25, 0.13, 0.28), spin ? PEARL : GOLD, SHINE, 0.203, pressure * 0.85);
    }
    const radius = hypot(tip.x - root.x, tip.z - root.z),
      a = atan2(tip.x - root.x, tip.z - root.z);
    const reach = max(0.711, min(1.59, radius + 0.31));
    // A low foot sweeps one way, a high turning heel the other. The
    // nearest past ankle decides which side of the arc is trailing.
    let sweepAngle = 0,
      behind = a;
    for (let i = 0; i < min(12, c.n); i++) {
      const f = c.past[i];
      if (f.strike !== c.i || s.now - f.at > 0.198) break;
      const x = f.foot.x - f.base.x,
        z = f.foot.z - f.base.z;
      if (hypot(x, z) < 0.22) continue;
      const prev = atan2(x, z),
        turn = prev - behind;
      sweepAngle += atan2(sin(turn), cos(turn));
      behind = prev;
    }
    const sign = sweepAngle < 0 ? -1 : 1;
    const arc =
      sign * min(2.79, abs(sweepAngle) + (sweep ? 0.61 : spin ? 0.38 : 0.18) * gate(abs(sweepAngle), 0.01, 0.43));
    const n = s.count(wide ? 9 : 6, 3);
    const floor = s.flat(root, 0, sweep ? 0.12 : tip.y);
    let start = tip,
      lift = tip,
      pressure = 1.83 * h;
    for (let i = 1; i <= n && s.left; i++) {
      const u = i / n,
        theta = a + u * arc;
      const rise = sweep ? 0.08 * wave(u) : spin ? 0.31 * u - 0.19 * wave(u) : -0.77 * u;
      const end = s.polar(floor, theta, lerp(radius, reach, u) + 0.36 * wave(u), rise);
      const top = s.polar(
        floor,
        theta,
        lerp(radius, reach, u) + 0.17 * wave(u),
        rise + (high ? 0.21 : -0.16) * wave(u)
      );
      const next = h * (1.85 - 1.37 * u);
      s.line(
        start,
        end,
        i > n * 0.32 ? JADE : MOON,
        i > n * 0.45 ? EDGE + CARRY : EDGE,
        0.264,
        pressure,
        0.223 - 0.091 * u,
        next,
        3
      );
      if (!s.low && s.left) s.line(lift, top, PEARL, THREAD, 0.18, 1.48 * pressure * 0.62, 0.133, next, i);
      start = end;
      lift = top;
      pressure = next;
    }
    if (s.left) {
      const r = s.at(start, sign * 0.17, sweep ? 0.29 : 0.41, -0.06);
      s.line(start, r, sweep ? GOLD : JADE, CHIP, 0.23, h * 1.43);
    }
    if (s.left && !s.low) follow(s, c, 'foot', PEARL, SHINE, 0.173, h * 1.4, 0.21, 0.21, 7, 0.48);
    whisk(s, c, 'foot', JADE, h, "'", -4.1, 0.21);
  }
  if (c.hasPin && s.left) {
    const a = c.pin.foot,
      low = s.flat(c.pin.base),
      u = out(t / 0.34);
    if (sweep) {
      const angle = atan2(a.x - low.x, a.z - low.z),
        k = 1 - gate(t, 0.088, 0.49);
      for (let i = 0; i < s.count(7, 3) && s.left; i++) {
        const side = i % 2 ? 1 : -1,
          yaw = angle + side * (0.42 + 0.36 * i);
        const q = s.polar(low, yaw, 0.77 + u * 1.16, 0.035 + 0.21 * wave(u));
        const b = s.polar(q, yaw + 0.74, 0.41 + 0.27 * u, 0.45 * wave(u));
        s.line(q, b, i % 2 ? GOLD : MOON, SHINE, 0.21, k * 1.77);
        if (s.left && !s.low) paper(s, q, t, side, 0.91, 0.54, 1, i);
      }
    }
    if (s.left) paper(s, a, t, high ? 1 : -1, wide ? 1.87 : 1.49, high ? 0.63 : 0.79, s.count(wide ? 7 : 5, 2), c.i);
    if (wide && s.left) paper(s, a, t, high ? -1 : 1, 1.27, 0.63, s.count(5, 1), c.i + 11);
  }
}
function gatePaw(s, c) {
  const t = c.after;
  paw(s, c, 1.07);
  if (c.form && s.left) {
    const p = c.pose.off,
      q = c.pose.spine;
    wick(s, q, p, gate(c.u, 0.38, 0.79), PEARL, 0.159, 1.02, 0.41);
  }
}
function rain(s, c) {
  if (c.i && c.u < 0.86 && c.pose.base.distanceToSquared(c.load.base) > 0.18) {
    paper(s, c.load.spine, c.u * 0.617, c.i % 2 ? -1 : 1, 0.94, 0.59, s.count(7, 2), 10 * c.i);
  }
  if (c.i === 1) return dancer(s, c);
  paw(s, c, c.last ? 1.24 : 0.96);
  if (c.last && c.hasPin && s.left) paper(s, c.pin.tip, c.after, -1, 0.91, 1.11, s.count(6, 2), 22);
}
function lunge(s, c) {
  paw(s, c, 1.23);
  const t = c.after;
  if (c.form && c.u > 0.43) {
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const a = s.at(c.pose.spine, j * 0.28, 0.17, -0.07);
      const b = s.at(c.pose.base, j * 0.49, 0.41, -0.79);
      wick(s, a, b, gate(c.u, 0.38, 1), JADE, 0.172, 1.16, 0.71, THREAD);
    }
  }
  if (c.hasPin && s.left) footfall(s, c.pin.base, t, MOON, 1.17, -1, 0.78, GRAIN);
}
export const mulberry = {
  foxBite: lunge,
  snapJab: (s, c) => paw(s, c, 0.93, true),
  snapKnee: (s, c) => {
    paw(s, c, 1.09, true);
    if (c.hasPin) paper(s, c.pin.tip, c.after, -1, 0.67, 0.65, s.count(3, 1), 3);
  },
  brushstrokes: (s, c) => (c.last ? fan(s, c) : paw(s, c, 0.89)),
  sweepingBrush: (s, c) => dancer(s, c, false, true),
  riposte: (s, c) => fan(s, c, true),
  streakFlurry: rain,
  tripoJab: gatePaw,
  tripoWeave: (s, c) => (c.i ? paw(s, c, 1.19) : gatePaw(s, c)),
  tripoHigh: (s, c) => dancer(s, c, true),
  tripoSpin: (s, c) => dancer(s, c, true, true),
};
