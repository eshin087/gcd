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
import { nacre } from './fox.js';

// Paper leaves. The physical copies keep their own velocities, clocks
// and tell colors. A petal can split at a joint or behind a clone but
// cannot stand in for a missing or interrupted copy.
export function leaf(s, p, a, t, w, k, n, fall = false) {
  if (!s.left || k <= 0.03) return;
  const d = t * t;
  const root = s.polar(p, a, 0.15 * w, 0.14 * w);
  const edge = s.polar(p, a + 0.44 * sin(3 * t), w * (0.46 + 0.78 * out(t)), (fall ? -0.74 * d : wave(t) * 0.83) * w);
  const spine = s.at(s.mix(root, edge, 0.55), 0.15 * w, 0.42 * w, -0.06);
  s.bend(edge, spine, root, PEARL, THREAD, 0.159, k * 1.47, n, 0.27, 0.24, a);
  if (!s.low && s.left) {
    const dark = s.polar(spine, a + 1.6, w * 0.17, -0.22 * w);
    s.bend(edge, dark, root, JADE, EDGE, 0.153, 1.12 * k, n, 0.11, 0.31, a);
  }
}
function conjure(s, c) {
  if (!c.feint || !c.act || !c.b.pack) return;
  const t = c.open;
  if (!t) return;
  const up = c.name === 'kiteString',
    both = c.name === 'allAtOnce',
    ring = c.name === 'foxRing';
  const arm = c.pose.off;
  const n = s.count(ring ? 7 : both ? 6 : up ? 3 : 4, 2);
  for (let i = 0; i < n && s.left; i++) {
    const p = i % 2 && both ? c.pose.hand : arm;
    const yaw = c.yaw + (ring || both ? (tau * i) / n : (i - (n - 1) * 0.5) * 0.73);
    leaf(s, p, yaw, t, up ? 0.41 : 0.58, wave(t * 0.92), 2, up);
  }
}
function flank(s, c) {
  if (c.feint) return conjure(s, c);
  const t = c.after;
  if (t < 0 && t > -0.31) {
    follow(s, c, 'tip', PEARL, THREAD, 0.213, gate(t, -0.31, -0.073) * 1.46, 0.17, 0.26);
    follow(s, c, 'off', JADE, EDGE, 0.148, gate(t, -0.27, -0.07), 0.146);
    return;
  }
  if (!c.hasPin || t > 0.43) return;
  for (let j = 0; j < 2; j++) {
    const p = j ? c.pin.off : c.pin.hand;
    for (let i = 0; i < s.count(3, 1) && s.left; i++) {
      const a = c.yaw2 + (j ? 1 : -1) * (0.61 + i * 0.71),
        u = sat(t / 0.39);
      leaf(s, p, a, u, 0.67 + 0.31 * i, 1 - gate(t, 0.09, 0.39), 3);
    }
  }
}
function pile(s, c) {
  if (c.feint) return conjure(s, c);
  const kite = c.name === 'kiteString',
    t = c.after,
    part = kite ? 'footR' : 'off';
  if (t < 0) {
    if (c.open < 0.54) return;
    const k = gate(c.open, 0.52, 0.87);
    follow(s, c, part, PEARL, SHINE, 0.206, k * 1.43, 0.216, 0.24, 6, 0, 5.5);
    follow(s, c, kite ? 'other' : 'hand', JADE, THREAD, 0.173, k * 1.14, 0.178, 0.14, 5, 0.17);
    const q = c.pose.base;
    for (let i = 0; i < s.count(6, 2) && s.left; i++) {
      const a = spin(i) + c.open * 1.74,
        u = fract(c.open * 2.36 + i * 0.41);
      const edge = s.polar(q, a, 0.48 + 0.43 * u, 0.24 + 0.78 * u);
      s.line(
        edge,
        s.polar(edge, a + 0.8, 0.11, 0.52),
        i % 2 ? PEARL : JADE,
        CHIP,
        0.129,
        k * 1.17 * wave(u),
        0.064,
        0.17,
        i
      );
    }
    return;
  }
  if (!c.hasPin || t > 0.63) return;
  const p = s.flat(c.pin.base);
  const n = s.count(kite ? 5 : 7, 3),
    k = 1 - gate(t, 0.12, 0.58);
  for (let i = 0; i < n && s.left; i++) {
    const a = spin(i) + c.yaw2;
    const v = sat((t - i * 0.007) / 0.51);
    const r = (kite ? 0.92 : 1.27) * (1 + 0.57 * rand(i));
    const lift = wave(v),
      lo = r * out(v * 2.58);
    const q = s.polar(p, a + (kite ? -0.17 : 0.37) * v, lo, 0.17 + lift * (0.44 + rand(i + 1) * 0.94));
    const src = s.polar(p, a, r * 0.21, 0.08);
    const crease = s.polar(p, a - 0.21, lo * 0.73, 0.22 + lift * (kite ? 0.28 : 0.46));
    if (s.left) s.bend(q, crease, src, kite ? JADE : IVORY, THREAD, 0.221, k * 1.66, s.count(2, 1), 0.21, 0.2, i);
    if (s.left) leaf(s, q, a, v, r * 0.52, 1.28 * k, s.count(2, 1));
    if (t < 0.13 && i % 2 === 1) shed(s, q, JADE, "'", 3.25, 1.93, i, -9);
  }
}
function twin(s, c, d) {
  if (c.feint) {
    if (c.act) follow(s, c, 'off', PEARL, THREAD, 0.147, 0.96, 0.19);
    return;
  }
  if (!c.hasPin && c.form) {
    // Opposing ovals charge from the two actual centers. Preserve both
    // flanks on low by budgeting three short segments per pearl.
    const body = d.palmPoint(s.pt()),
      u = d.pearl.u;
    if (s.low) {
      s.dot(body, PEARL, 0.25, 1.77 * u, BEAD);
      leaf(s, body, c.yaw + 0.72, c.u, 0.57, u, 2);
    } else nacre(s, body, u, 0.79, false);
    if (c.open > 0.79 && s.left) follow(s, c, 'off', JADE, THREAD, 0.17, 1.24, 0.144);
  }
  if (!c.hasPin || c.after > 0.35) return;
  const v = sat(c.after / 0.35);
  for (let j = 0; j < s.count(5, 2) && s.left; j++) {
    const dir = c.yaw2 + (j - 2) * 0.44;
    const p = s.polar(c.pin.base, dir, 1.23, 0.74);
    leaf(s, p, dir, v, 0.93, 1 - v, 3);
  }
}
function burning(s, c, d) {
  if (!c.i) {
    const k = gate(c.after, -0.17, -0.033) * (1 - gate(c.after, 0.047, 0.22));
    follow(s, c, 'tip', GOLD, EDGE, 0.22, k * 1.33, 0.148, 0.21);
    if (!s.low) follow(s, c, 'hand', JADE, THREAD, 0.166, k * 1.13, 0.182);
    return;
  }
  const f = d.fx._sw;
  if (!f?.alive) {
    if (c.form) {
      const p = s.at(c.pose.base, 0, 0.73, -0.2);
      const first = c.open,
        k = gate(first, 0.21, 0.68);
      for (let i = 0; i < s.count(4, 2) && s.left; i++) {
        const a = c.yaw + PI + (i - 1.5) * 0.32;
        const end = s.polar(p, a, 0.72 + k, 0.48 + sin(1.3 * i) * 0.44);
        s.bend(p, s.polar(p, a - 0.49, 0.41, k * 0.37), end, i % 2 ? GOLD : FIRE, FLAME, 0.206, k, s.count(4, 2));
      }
    }
    return;
  }
  const n = s.count(8, 4);
  for (let i = 0; i < n && s.left; i++) {
    const a = f.a - f.dir * min((f.t / f.T) * tau, i * 0.19);
    const k = (1 - gate(f.t / f.T, 0.76, 1)) * (1 - (0.61 * i) / n);
    const r = f.r * (0.88 - (0.37 * i) / n);
    const b = s.pt(f.x + sin(a) * r, 0.56 + 0.41 * sin(i * 0.47), f.z + cos(a) * r);
    const tip = s.polar(b, a + 0.39, 0.21, 0.51 + rand(i) * 0.42);
    const root = s.polar(b, a, -0.45, -0.22);
    s.bend(tip, b, root, i < 2 ? IRON : i % 3 ? FIRE : JADE, FLAME, 0.261, 1.43 * k, s.count(3, 2), 0.45, 0.47, i);
    if (!s.low && s.left) {
      s.line(tip, s.polar(tip, a - 1.18, 0.49, 0.24), GOLD, THREAD, 0.153, 1.03 * k);
      if (i % 3 === 0) shed(s, tip, IRON, "'", 1.92, 1.83, i);
    }
  }
}
function pounce(s, c, d) {
  const t = c.after,
    fire = d.fx.look3 === 'b' ? JADE : FIRE,
    core = fire === JADE ? PEARL : GOLD;
  if (t < 0) {
    const k = gate(c.u, 0.16, 0.65);
    // At speed the point trails are hard to tell apart. Separate the two
    // folded wrists outwards, staying behind the live attacking hand.
    for (let j = -1; j <= 1; j += 2) {
      const h = j > 0 ? 'hand' : 'off',
        p = c.pose[h];
      // Stop at a fixed distance from each hand even during an unusually
      // fast close. Two wisps should curl behind the charge, never appear
      // to extend its reach.
      const tip = c.pose[h],
        duration = 0.156;
      let last = tip;
      for (let i = 0; i < min(c.n, s.count(5, 2)) && s.left; i++) {
        const past = c.past[i],
          age = (s.now - past.at) / duration;
        if (age > 1 || past.strike !== c.i) break;
        const a = c.anchor(h, past),
          len = tip.distanceToSquared(a);
        if (len < 0.002) continue;
        const stop = len > 2.89,
          q = stop ? s.mix(tip, a, 1.7 / sqrt(len)) : a;
        const strand = s.at(q, j * (0.09 + 0.29 * age), 0.18 * age);
        s.line(
          last,
          strand,
          fire,
          FLAME,
          0.222 * (1 - 0.43 * age),
          k * 1.4 * (1 - 0.61 * age),
          stop ? 0.041 : 0.136,
          stop ? 0.21 : k * 0.82 * (1 - age),
          i
        );
        last = strand;
        if (stop) break;
      }
      if (!s.left) continue;
      const knuckle = s.at(p, j * 0.58, 0.54, -0.37),
        flare = s.at(p, j * 0.88, 0.19, -1.21);
      s.bend(p, knuckle, flare, core, SHINE, 0.242, k * 1.8, s.count(4, 2), 0.26, 0.23, j);
      if (s.left && !s.low) {
        s.bend(p, s.at(knuckle, 0.19 * j, 0.11), s.at(flare, j * 0.39, 0.45, -0.61), fire, FLAME, 0.33, k * 1.41, 4);
        s.line(s.at(p, 0.21 * j, 0.14), s.at(flare, 0.03 * j, -0.21), JADE, THREAD, 0.156, 1.04 * k, 0.036, 0.17);
      }
    }
    return;
  }
  if (!c.hasPin || t > 0.5) return;
  // Walk two claw fans down the actual damage lane [0,2.4]. The palms
  // hand off to a raked strip of ember, leaving the centre readable.
  const u = out(t / 0.199),
    k = 1 - gate(t, 0.07, 0.47),
    n = s.count(3, 2);
  for (let j = -1; j <= 1; j += 2) {
    const a = j > 0 ? c.pin.hand : c.pin.off;
    for (let i = 0; i < n && s.left; i++) {
      const b = s.flat(c.pin.base, j * (0.39 + i * 0.201), 0.142, 0.22 + i * 0.14);
      const e = s.flat(c.pin.base, j * (0.48 + i * 0.38), 0.21 + 0.18 * wave(u), 0.31 + (2.08 - i * 0.192) * u);
      const w = s.at(s.mix(b, e, 0.61), j * 0.12, 0.29 * (1 - u));
      const start = s.mix(a, b, sat(t / 0.095));
      s.bend(
        e,
        w,
        start,
        i === 0 ? core : fire,
        i === 1 ? FLAME : SHINE,
        0.247,
        1.91 * k,
        s.count(3, 2),
        0.39,
        0.36,
        i + j
      );
      if (!s.low && s.left) {
        const q = s.at(e, j * (0.26 + 0.11 * i) * u, (0.21 + 0.16 * i) * wave(sat(t / 0.33)), -0.41);
        s.line(q, e, i ? core : JADE, CHIP, 0.15, 1.37 * k, 0.062, 0.39 * k, i);
      }
    }
    if (!s.low && s.left) {
      const p = s.flat(c.pin.base, j * 0.81, 0.12, 1.34);
      spall(s, p, t, core, CHIP, 6, 4.17, 2.47, 0.87, 15, 0.304, 1.28, j + 1);
    }
  }
}

// A crease runs from the posed foot (or fist) over the back of each
// living copy. It can open outside the ring but never bridge two bodies.
// Two edges are enough to keep the same folded shape on five-way low.
function fold(s, team, h, t, u, share) {
  const name = h.pack.attack,
    high = name === 'buryingLeaves',
    all = name === 'allAtOnce';
  const kick = name === 'kiteString',
    arc = name === 'foxRing',
    pair = name === 'twinFall';
  const side = all || arc ? 1 : h.k % 2 ? 1 : -1;
  s.face(h.yaw);
  const foot = s.pt().copy(team._tipOf(h));
  const v = sat(t / (high ? 0.43 : 0.28));
  if (v >= 1) return;
  const gain = (0.45 + 0.55 * gate(u, 0.07, 0.43)) * (1 - gate(v, 0.01, 0.91));
  const power = gain * (t < 0 && h.flashed ? 0.83 : 1);
  const pass = out(v * 2.16),
    wind = wave(u),
    wind2 = wave(v);
  // Each fold turns inside out at the footfall. The first rake belongs
  // to the moving limb. The lighter underside hangs back, then fans out.
  const body = s.pt(h.x, h.y + 0.72, h.z);
  const tip = s.at(foot, side * 0.048, 0.055, -0.05);
  const knee = s.at(body, side * 0.45, kick ? -0.42 : 0.06, -0.34);
  const back = s.at(body, 0, 0.015, -0.21);
  let ear, hinge;
  if (kick) {
    const rise = gate(u, 0.59, 1);
    ear = s.at(back, side * (0.65 + 0.22 * rise), -0.47 + 0.36 * wind, -(0.97 + 0.68 * wind));
    hinge = s.at(back, side * (0.49 + 0.28 * rise), -0.58 + 0.073 * rise, -0.18 - 0.57 * wind);
    ear.y -= 0.24 * pass;
    hinge.y -= 0.15 * pass;
    tip.y += 0.51 * pass;
  } else if (arc) {
    ear = s.at(back, 0.98 + 0.54 * wind, 0.33 + 0.24 * wind, -1.15 - 0.49 * wind);
    hinge = s.at(back, 0.83 + 0.29 * wind, 0.39, 0.06);
    ear.x += s.x * 0.48 * pass;
    ear.z += s.z * 0.48 * pass;
    ear.y -= 0.67 * pass;
  } else {
    const sway = pair ? 0.88 : all ? 0.61 : 0.42;
    const endRise = high ? 1.48 : all ? 0.78 : 1.21;
    const length = all ? 1.37 : pair ? 1.24 : 0.78;
    ear = s.at(
      back,
      side * (sway * (0.67 + 0.68 * wind) + 0.66 * pass),
      endRise + wind * 0.5 - (high ? 1.42 : 1.09) * pass,
      -(length + 0.41 * wind + 0.32 * pass)
    );
    hinge = s.at(back, side * (sway + 0.39 * wind + 0.39 * pass), 0.29 + 0.33 * wind - 0.71 * pass, -0.44);
  }
  if (t >= 0 && !arc) {
    if (kick) hinge.y += wind2 * 0.48;
    else {
      const low = s.flat(body, 0, 0.14, 0.48);
      tip.lerp(low, pass);
      ear.y += wind2 * (high ? 0.11 : 0.39);
    }
  }
  // The bright crease fits inside a broader jade stroke. Let it split
  // where the sheet turns so a grazing view still reads as paper.
  const hot = pair ? 1.65 : kick ? 1.79 : arc ? 1.57 : 1.44;
  const tone = high ? IVORY : kick ? JADE : arc ? MOON : PEARL;
  const underside = kick ? PEARL : JADE;
  // The cue over the whole formation would otherwise blank out all of
  // its outer edges, including the ones several metres beyond the cue.
  // Only the trailing green half keeps its color, never the inner edge.
  const tailShape = high || all ? CARRY + EDGE : EDGE;
  const bend = gate(u, 0.17, 0.67);
  hinge.lerp(tip, 0.12 + 0.27 * (1 - bend));
  knee.lerp(ear, 0.13);
  const before = s.left;
  // Two calls for the low crest, a genuine taper for standard quality.
  if (share < 4) {
    s.line(tip, hinge, tone, EDGE, 0.21, power * hot, 0.184, 1.06 * power, h.k + 4);
    if (share >= 2 && s.left) s.line(hinge, ear, underside, tailShape, 0.26, power * 1.64, 0.075, 0.55 * power, h.k);
    if (share === 3 && s.left) s.line(knee, ear, tone, THREAD, 0.194, 1.42 * power, 0.038, 0.28 * power);
    return;
  }
  const ctrl = s.at(
    s.mix(tip, hinge, 0.54),
    side * (arc ? 0.39 : 0.18),
    kick ? -0.52 : pair ? -0.32 : 0.26,
    arc ? 0.47 : -0.23
  );
  const tail = s.at(s.mix(hinge, ear, 0.45), side * (arc ? 0.62 : 0.3), high ? 0.14 : -0.24, arc ? 0.04 : -0.23);
  s.bend(tip, ctrl, hinge, tone, EDGE, 0.2, power * hot, 2, 1.09, 0.65, h.k);
  s.bend(hinge, tail, ear, underside, tailShape, 0.244, 1.63 * power, 2, 0.22, 0.32, h.k);
  if (share >= 5 && s.left) {
    s.line(knee, ear, high ? MOON : PEARL, THREAD, 0.16, 1.37 * power, 0.049, 0.38 * power, h.k);
  }
  if (share >= 7 && s.left) {
    const vane = s.at(hinge, -side * 0.31, kick ? 0.27 : 0.32, -0.18);
    const tip2 = s.at(ear, side * 0.37, kick ? 0.31 : 0.47, 0.16);
    s.bend(knee, vane, tip2, high ? IVORY : JADE, THREAD, 0.192, 1.34 * power, 2, 0.21, 0.2, h.k + 2);
  }
  if (share >= 10 && s.left) {
    const mid = s.q(hinge, tail, ear, 0.29 + 0.55 * fract(u + h.k * 0.38 + 0.42 * v));
    leaf(s, mid, h.yaw + side * (2.2 - 0.57 * u), 0.25 + 0.52 * wind, 0.57, power, 1, kick);
    if (s.left) s.line(ear, s.at(ear, side * 0.28, kick ? 0.36 : -0.22, -0.34), MOON, CHIP, 0.142, 1.57 * power);
  }
  if (share >= 13 && before - s.left + 3 <= share && s.left) {
    const q = s.at(hinge, -side * 0.42, -0.19, -0.51);
    s.bend(tip, q, s.at(ear, -side * 0.29, 0.11, 0.56), JADE, THREAD, 0.157, 1.24 * power, 3, 0.1, 0.2, h.k + 5);
  }
}
function paper(s, team, h, count) {
  const name = h.pack.attack,
    t = team.clock - h.impact,
    u = sat(1 + t / max(0.05, h.W));
  const fall = h.blow === 'dive',
    lift = h.blow === 'upkick',
    ring = h.blow === 'cross';
  if (name === 'paperDive' || name === 'paperSlam' || name === 'paperUpkick' || name === 'paperCross') {
    return solo(s, team, h, t, u, name);
  }
  if (
    name === 'twinFall' ||
    name === 'buryingLeaves' ||
    name === 'allAtOnce' ||
    name === 'kiteString' ||
    name === 'foxRing'
  ) {
    return fold(s, team, h, t, u, count);
  }
  s.face(h.yaw);
  const toe = s.pt().copy(team._tipOf(h));
  const p = s.pt(h.x, h.y + 0.84, h.z);
  if (t < 0) {
    const k = (0.45 + 0.63 * gate(u, 0, 0.52)) * (h.flashed ? 0.68 : 1);
    const side = h.k % 2 ? 1 : -1;
    const q = s.pt(lerp(h.ax, h.x, 0.48), min(3, max(h.y, h.ay)) + 0.74, lerp(h.az, h.z, 0.48));
    const yaw = h.yaw + 0.61 * side;
    const w = lift ? 0.69 : 0.57;
    const end = s.at(p, side * 0.47, lift ? -0.43 : 0.38, -0.57);
    if (s.left) s.line(toe, end, lift ? JADE : PEARL, EDGE, 0.173, k * 1.37, 0.059, 0.18 * k, h.i);
    if (count > 1 && s.left) {
      const a = s.at(q, side * 0.23, 0.36, -0.36);
      const ctrl = s.at(s.mix(a, p, 0.52), side * 0.3, fall ? 0.29 : 0.63);
      s.bend(p, ctrl, a, ring ? MOON : JADE, THREAD, 0.176, 1.08 * k, min(3, count - 1), 0.21, 0.15, h.i);
    }
    if (count > 5 && s.left) leaf(s, end, yaw, u, w, 0.91 * k, 2, lift);
    return;
  }
  if (t > 0.38) return;
  const v = sat(t / 0.36);
  const r = 0.74;
  const start = fall ? s.flat(p, 0, 0.14) : toe;
  const q = s.at(start, (h.k % 2 ? 1 : -1) * r * out(v * 2.24), lift ? 1.53 * out(v * 2.7) : wave(v) * 0.64, 0.23);
  s.line(q, start, ring ? MOON : JADE, lift ? RUSH : CHIP, 0.175, 1.37 * (1 - v), 0.075, 0.17, h.i);
  if (count >= 4 && s.left) leaf(s, q, h.yaw, v, r, 1 - v, 2);
  if (count > 8 && s.left) spall(s, start, t, PEARL, CHIP, min(count - 5, 8), 3.52, 2.35, 1.25, 14, 0.32, 1.08, h.i);
}
// Each independent copy has a body and an attack clock of its own. Sample
// that copy instead of moving its effect to the summoner's pose.
function solo(s, team, h, t, u, name) {
  const dive = name === 'paperDive',
    up = name === 'paperUpkick',
    slam = name === 'paperSlam';
  s.face(h.yaw);
  const palm = s.pt().copy(slam ? team._palmOf(h) : team._tipOf(h));
  const body = s.pt(h.x, h.y + 0.87, h.z);
  const k = (0.31 + 0.69 * gate(u, 0.03, 0.61)) * (1 - gate(t, 0.043, 0.29));
  if (k < 0.035) return;
  const lift = wave(u),
    open = out(t / 0.278);
  // Keep the white cue at the point of the active limb. The inner
  // crease ends at that joint, while the paper folds back past the body.
  // Distinct silhouettes hold even looking along the line of attack.
  if (slam && t >= 0) {
    // Let the two high folds fly apart and touch the paving
    // before they split. Keep the last pair on the narrow tier too.
    const ease = out(t / 0.143);
    if (ease < 0.991) {
      for (let j = -1; j <= 1 && s.left; j += 2) {
        const at = s.at(palm, j * 0.215, 0.063, -0.02);
        const tail = s.at(body, j * (0.58 + 1.28 * ease), 1.31 - 1.84 * ease, -0.68 + 0.64 * ease);
        const fold = s.at(body, j * 1.36, 0.34 - 0.81 * ease, 0.49);
        s.bend(at, fold, tail, JADE, EDGE, 0.242, (1 - ease) * 1.81, s.count(4, 1), 0.71, 0.43);
        if (!s.low && s.left) s.line(tail, fold, PEARL, THREAD, 0.219, (1 - ease) * 1.69);
      }
    }
    const p = s.flat(palm),
      n = s.count(6, 4),
      spark = k * gate(t, 0, 0.068);
    for (let j = 0; j < n && s.left; j++) {
      const yaw = h.yaw + ((j + 0.5) * tau) / n,
        r = 0.12 + open * (1.38 + 0.44 * rand(j));
      const foot = s.polar(p, yaw, r, 0.13 + 0.29 * wave(open));
      const snag = s.polar(p, yaw - 0.36, r * 0.71, 0.68 * open);
      const crest = s.polar(foot, yaw - 0.46, 0.48 * open, 0.25 + (0.52 + 0.69 * rand(j + 4)) * open);
      s.bend(
        foot,
        snag,
        s.mix(palm, p, open),
        j % 2 ? PEARL : MOON,
        EDGE,
        0.213,
        spark * 1.68,
        s.count(ease < 0.991 ? 1 : 2, 1),
        0.83,
        0.43,
        j
      );
      if (s.left)
        s.bend(
          foot,
          s.at(foot, 0, 0.52, -0.16),
          crest,
          JADE,
          FLAME,
          0.283,
          spark * 1.82,
          s.count(ease < 0.991 ? 1 : 2, 1),
          0.34,
          0.26,
          j
        );
      if (!s.low && s.left) {
        const lip = s.polar(foot, yaw + 0.45, 0.59 * open, 0.41 + 0.47 * wave(open));
        s.line(crest, lip, PEARL, THREAD, 0.151, spark * 1.53);
        if (s.left) s.line(foot, lip, MOON, CHIP, 0.179, spark * 1.46);
      }
    }
    return;
  }
  if (!dive && !up && !slam) {
    // The cross peels one wide sheet behind the elbow. A shorter blue
    // return folds under the knuckles, never leading them into the hit.
    const back = s.at(body, 1.17 + 0.63 * lift, 0.24 + 0.44 * lift, -1.12);
    const root = s.at(body, 0.54, 0.17, -0.39);
    const knot = s.at(palm, 1.19 + 0.81 * open, 0.06, -0.39);
    const crease = s.at(root, 0.81, -0.18 + 0.39 * open, 0.48);
    const tip = s.at(back, 0.67 * open, 0.33 * open, 0.51 * open);
    s.bend(palm, knot, tip, JADE, EDGE, 0.29, 1.87 * k, s.count(7, 3), 0.39, 0.52);
    if (s.left) s.bend(palm, crease, tip, PEARL, THREAD, 0.251, 1.79 * k, s.count(6, 3), 0.33, 0.48);
    if (s.left) s.line(root, s.at(tip, 0.16, 0.27), MOON, EDGE, 0.211, k * 1.74, 0.082, 0.76 * k);
    if (!s.low && s.left) {
      const ridge = s.at(knot, 0.24, 0.22, -0.27);
      s.bend(root, ridge, s.at(tip, 0.21, 0.41), JADE, THREAD, 0.21, k * 1.34, 4, 0.42, 0.35);
      if (s.left) leaf(s, tip, h.yaw + 2.34, u, 0.86, k, 3);
    }
  } else {
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const side = j * (slam ? 0.76 : dive ? 0.47 : 1);
      const at = s.at(palm, side * (slam ? 0.28 : 0.075), 0.063, -0.02);
      let fold, tail;
      if (slam) {
        fold = s.at(body, j * (1.36 + 0.34 * lift), 0.34, 0.49);
        tail = s.at(body, j * 0.58, 1.31 + 0.31 * lift, -0.68);
      } else if (dive) {
        fold = s.at(body, side * (0.93 + 0.62 * open), 0.13 + 0.29 * lift, -0.47);
        tail = s.at(body, side * (1.25 + 0.56 * lift + open), 1.49 + 0.51 * lift - 1.16 * open, -1.35 - 0.32 * lift);
      } else {
        fold = s.flat(body, side * (0.78 + 0.24 * lift), 0.07, -0.61);
        tail = s.flat(body, side * (1.08 + 0.67 * open), 0.143 + 0.71 * open, -1.27 - 0.28 * lift);
      }
      const point = s.mix(fold, tail, 0.24 + 0.31 * lift);
      const ink = j < 0 ? PEARL : MOON;
      s.bend(
        at,
        fold,
        tail,
        dive ? PEARL : JADE,
        EDGE,
        dive ? 0.195 : 0.242,
        k * (dive ? 1.47 : 1.81),
        s.count(5, 2),
        0.71,
        0.37
      );
      if (s.left)
        s.bend(
          point,
          s.at(fold, side * 0.33, 0.47, -0.16),
          at,
          dive ? JADE : ink,
          THREAD,
          0.309,
          k * 1.86,
          s.count(4, 2),
          0.36,
          0.47
        );
      if (!s.low && s.left) {
        const lip = s.at(tail, side * 0.41, up ? 0.46 : 0.22, -0.09);
        s.line(lip, point, ink, THREAD, 0.159, k * 1.42, 0.093, 0.37 * k);
        if (s.left) s.line(tail, lip, dive ? JADE : MOON, CHIP, 0.204, k * 1.81);
        if (s.left) leaf(s, tail, h.yaw + j * 2.23, 0.31 + 0.43 * open, 0.66, k * 0.94, 2, up);
      }
    }
  }
  if (t >= 0 && s.bits) s.bit(palm, s.z * 1.67, up ? 2.61 : 1.34, -s.x * 1.67, JADE, "'", 0.235, -11);
}
export function paperFox(s, c, d) {
  const team = d.clones;
  if (!team) return;
  let n = 0;
  for (const h of team.list) if (h.alive && h.state === 'pack' && h.pack && s.app.allows(h.pack.attack)) n++;
  for (const h of team.list) {
    if (!s.left || !h.alive) continue;
    if (h.state === 'twin' && s.app.allows('twinPearl')) {
      s.face(h.yaw);
      const t = team.clock - h.impact,
        u = sat((t + h.W) / (0.8 * h.W));
      if (t < 0) {
        const p = team.cinematicPearl(h, s.pt());
        nacre(s, p, u, 0.74, false);
      } else {
        const p = s.at(h, 0, 0.42, 1.4);
        for (let i = 0; i < s.count(4, 2) && s.left; i++) leaf(s, p, h.yaw + i * 1.3, t / 0.27, 0.67, 1 - t / 0.27, 2);
      }
    }
    if (h.state === 'pack' && h.pack && s.app.allows(h.pack.attack)) paper(s, team, h, max(1, floor(s.left / n--)));
  }
}
export const origami = {
  twinFall: conjure,
  buryingLeaves: pile,
  foxRing: flank,
  allAtOnce: conjure,
  kiteString: pile,
  twinPearl: twin,
  burningBrush: burning,
  foxPounce: pounce,
};
