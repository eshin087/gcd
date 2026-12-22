import { sin, cos, floor, tau, rand, out, gate, wave, spin, fract } from './pen.js';
import {
  GOLD,
  MOON,
  PEARL,
  IVORY,
  IRON,
  STEEL,
  EDGE,
  FLAME,
  CHIP,
  BEAD,
  RAY,
  THREAD,
  SHINE,
  GRAIN,
  RUSH,
  CONTACT,
} from './strokes.js';
import { drawIn, spall, follow, shed } from './motion.js';
import { shot } from './ring.js';

// Tian Lei. Draw the instant of compression on the measured knuckle and
// spend most of the light on air as it breaks around the other fighter.
// A caught strike inherits the contact director's attenuation.
function answer(s, from, k, tone = IVORY, w = 0.244) {
  if (s.left) s.dot(from, tone, w, k * 1.84, CONTACT);
}

// Pressure escaping the guard in the plane of the blow. The tip continues
// moving for a moment after his hand has stopped. Spread never reads as a
// second travelling shot. Facing is re-established by each attack below.
function drive(s, p, t, k, big, up, side, storm) {
  const split = out((t + 0.012) * 6.6),
    lost = gate(t, 0.075, 0.292);
  const power = big ? 1.72 : 1.23,
    lift = up ? 1.49 : 0.11;
  const size = power * (0.76 + 0.54 * split);
  for (let j = 0; j < s.count(big ? 6 : 4, 2) && s.left; j++) {
    const sign = (j & 1 ? -1 : 1) * side,
      odd = j > 1,
      reach = (odd ? 0.69 : 1) * size;
    const x = (j < 2 && sign !== side ? 0.83 : 1) * sign * reach,
      y = (j < 2 ? sign * 0.387 : j < 4 ? -0.39 : 0.72) * reach;
    const z = (0.19 + split * (up ? 0.57 : big ? 0.93 : 0.74)) * reach;
    const lead = s.at(p, x * (up ? 0.55 : 1), lift * reach * split + y, z);
    const root = s.at(p, x * 0.18, y * 0.13, -0.084);
    const hinge = s.at(p, x * 0.91, 0.1 + lift * reach * 0.31 + y * 0.97, -0.31 + z * 0.24);
    const tone = storm ? (j % 2 ? GOLD : PEARL) : odd ? IRON : j ? GOLD : IVORY;
    const h = k * (odd ? 1.13 : 1.81);
    // Peel from the fist after the compression. No frozen spoke.
    s.ribbon(
      root,
      hinge,
      lead,
      lost * 0.93,
      1,
      tone,
      odd ? RUSH : EDGE,
      odd ? 0.16 : big ? 0.349 : 0.24,
      h,
      s.count(3, 2),
      0.26,
      j
    );
    if (j < 2 && !s.low && s.left) {
      const b = s.at(lead, 0.28 * x, 0.07 * sign, 0.21);
      if (storm) s.fork(lead, b, STEEL, 0.108, 1.21 * k, 2, 0.21, j + 2);
      else s.line(lead, b, IRON, CHIP, 0.134, 0.87 * k, 0.037, 0.09, j);
    }
  }
}

function coils(s, c, p, storm) {
  const v = gate(c.open, 0.07, 0.82),
    key = floor(c.t * 21);
  if (v <= 0.02) return;
  const form = c.b.launch || c.last;
  for (let j = 0; j < s.count(form ? 4 : 2, 2) && s.left; j++) {
    const odd = j & 1,
      t = sin(v * 4 + j * 0.82),
      x = odd ? -1 : 1;
    const a = s.at(p, x * (0.13 + 0.29 * (1 - v)), 0.08 * t, -0.07);
    const k = s.at(p, x * (0.53 + v * 0.57), 0.2 + t * 0.62, 0.18);
    const el = s.at(p, x * (0.33 + v * 0.39), 0.44 * t, -0.38 - v * (form ? 0.95 : 0.42));
    if (storm && odd) s.fork(a, el, PEARL, 0.14, 1.33 * v, s.count(5, 2), 0.28, key + j);
    else s.bend(a, k, el, j > 1 ? IRON : GOLD, FLAME, 0.206, 1.23 * v, s.count(3, 2), 0.15, 0.16, j);
  }
}

function skyHook(s, c, p, t, k, storm) {
  // A whip from below the elbow climbs clear of his hair. Body-height
  // offset comes from the solved shoulder. This arc ends on the fist.
  const rise = out((t + 0.02) * 6.1),
    v = gate(t, 0.047, 0.247);
  const short = c.name === 'skyHammer';
  const top = s.at(p, -0.81 - 0.46 * rise, 0.86 + (short ? 1.44 : 2.07) * rise, 0.33 + 0.63 * rise);
  const half = s.at(p, -1.94 - 0.26 * rise, 0.59 * rise, -0.49);
  const base = s.at(p, -0.39, -0.21, -0.23);
  s.ribbon(base, half, top, v, 1, storm ? PEARL : GOLD, EDGE, 0.332, 1.99 * k, s.count(6, 3), 0.22, c.i);
  if (s.left) s.fork(s.mix(p, top, 0.12 + 0.58 * v), top, STEEL, 0.19, 1.47 * k, s.count(6, 2), 0.33, 7 + c.i);
  if (!s.low && s.left) {
    const apex = s.at(top, short ? 0.34 : -0.24, 0.32, -0.14);
    s.ribbon(
      base,
      s.at(half, -0.69, -0.34, -0.44),
      apex,
      0.09 + v * 0.87,
      0.93,
      storm ? GOLD : IRON,
      FLAME,
      0.25,
      1.47 * k,
      5,
      0.18,
      2
    );
  }
}

function strike(s, c, storm) {
  const leg = c.part === 'footR',
    knee = c.part === 'kneeR',
    left = c.part === 'fistL';
  const upper = c.b.launch || (c.last && c.name === 'thunderGates');
  const palm = c.name === 'heavenEarth' && c.last,
    hook = c.name === 'blastDance' && c.i === 4;
  const moving = leg ? 'foot' : knee ? 'tip' : left ? 'off' : 'hand';
  const arm = c.pose[moving],
    sign = left ? 1 : -1;
  const t = c.after,
    hot = c.form ? gate(c.open, 0.4, 0.97) : 1 - gate(t, 0.041, upper || palm ? 0.29 : 0.201);
  if (hot < 0.045 || !s.left) return;
  if (c.form) {
    if (upper || palm) coils(s, c, arm, storm);
    if (leg || hook) {
      const tail = s.at(arm, -1.42, 0.12, -0.48);
      const mid = s.at(arm, -0.86, 0.12, 0.31);
      s.bend(arm, mid, tail, leg ? GOLD : IRON, EDGE, 0.2, hot * 1.52, s.count(4, 2));
    }
    if (s.left) follow(s, c, moving, storm && left ? PEARL : GOLD, SHINE, 0.234, 1.51 * hot, 0.124, 0.2, 5);
    return;
  }
  if (!c.hasPin) return;
  const p = c.pin[moving];
  s.face(c.yaw2);
  if (t < 0.135) answer(s, p, hot, storm ? STEEL : GOLD, upper ? 0.339 : 0.214);
  if (upper && s.left) skyHook(s, c, p, t, hot, storm);
  if ((leg || hook) && s.left) {
    const u = out((t + 0.012) * 7.25),
      f = gate(t, 0.04, 0.218),
      w = leg ? 2.06 : 1.47;
    // Outside-in across the body. The lead turns around the actual
    // contact rather than drawing the radius of the hit volume.
    const first = s.at(p, -w * (1 - 0.33 * u), leg ? -0.19 : 0.22, -0.95);
    const tip = s.at(p, w * 0.72 * u, leg ? 0.27 : -0.19, -0.42 * u * u);
    s.ribbon(
      first,
      s.at(p, -0.32, 0.09, 0.97),
      tip,
      f,
      1,
      storm ? PEARL : GOLD,
      EDGE,
      0.244,
      1.46 * hot,
      s.count(6, 3),
      0.3,
      5
    );
    if (!s.low && s.left)
      s.ribbon(
        s.at(first, 0.21, -0.27, -0.18),
        s.at(p, 0, -0.1, 0.74),
        tip,
        f + 0.09,
        0.93,
        IRON,
        RUSH,
        0.15,
        1.11 * hot,
        4,
        0.34,
        2
      );
  }
  if (palm && s.left) {
    // Pressure vents to his right first. A lower return travels from
    // the outstretched hand to the leading foot, on the opposite side.
    const h = out(t * 6.6),
      v = gate(t, 0.045, 0.24),
      fold = out((t - 0.021) * 6.32);
    const knee = s.at(p, -0.96 - 0.58 * h, 0.32, 0.29 + 0.38 * h);
    const tip = s.at(p, -0.67 - 0.94 * h, 0.42 - 0.46 * h, 0.41 + 1.57 * h);
    s.ribbon(p, knee, tip, v, 1, PEARL, RUSH, 0.353, hot * 1.78, s.count(5, 3), 0.23, 4);
    const q = s.at(p, 0.54 + 0.57 * fold, -0.22, 0.33 + 0.45 * fold);
    const last = s.flat(p, 0.51 + 1.07 * fold, 0.13, 1.71 * fold);
    if (s.left) s.fork(s.mix(p, q, v * 0.94), q, GOLD, 0.21, hot * 1.71, s.count(5, 2), 0.26, c.i);
    if (s.left) s.fork(q, last, STEEL, 0.166, hot * 1.52, s.count(4, 2), 0.34, 11);
    if (!s.low && s.left) {
      s.fork(s.mix(p, knee, 0.42), s.at(tip, -0.37, 0.28, -0.31), STEEL, 0.15, hot * 1.3, 5, 0.39, 12);
      s.bend(p, s.at(knee, -0.23, -0.79, -0.51), s.at(tip, -0.16, -0.49, -0.31), GOLD, EDGE, 0.24, hot * 1.26, 4);
    }
  } else if (s.left) drive(s, p, t, hot, false, knee, sign, storm);
  if (s.left) follow(s, c, moving, storm ? STEEL : GOLD, RUSH, 0.231, hot * 1.32, 0.126, 0.09, 5);
  if (s.left)
    spall(
      s,
      p,
      t,
      storm ? GOLD : IRON,
      CHIP,
      s.count(9, 2),
      6.1,
      upper ? 5.4 : 2.28,
      2.42,
      14,
      0.29,
      hot * 1.27,
      17 * c.i
    );
}

// A volley with an authored close conversion. Check the actual decision
// made at the warning, never infer it from the current separation.
function thrown(s, c, d, e) {
  if (!c.beat?.cut) return shot(s, c, d, e);
  const dual = c.part === 'palms',
    a = c.pose.hand,
    b = c.pose.off;
  if (c.form) {
    const t = gate(c.open, 0.17, 0.85);
    for (let j = 0; j < (dual ? 2 : 1) && s.left; j++) {
      const q = j ? b : a,
        k = j ? 1 : -1;
      const turn = 1.11 + c.open * 4.13,
        w = 1.1 - 0.53 * t;
      const m = s.at(q, k * 1.74 * w, sin(turn) * w, 0.21);
      const fore = s.at(q, k * w * 0.51, cos(turn) * w, -0.74);
      s.bend(q, m, fore, dual && j ? IVORY : GOLD, FLAME, 0.274, 1.57 * t, s.count(6, 3));
      if (s.left) s.dot(q, GOLD, 0.21 + 0.13 * t, t * 1.28, BEAD, j);
    }
    if (dual && s.left) s.fork(a, b, STEEL, 0.127, 1.24 * t, s.count(4, 2), 0.18, floor(c.t * 17));
    return;
  }
  if (!c.hasPin || c.after > 0.38) return;
  const t = c.after,
    h = 1 - gate(t, 0.054, dual ? 0.362 : 0.228),
    p = dual ? s.mix(c.pin.hand, c.pin.off, 0.5) : c.pin.hand;
  s.face(c.yaw2);
  if (t < 0.07) answer(s, p, h, GOLD, dual ? 0.36 : 0.26);
  if (dual) {
    const u = out((t + 0.012) * 6.3);
    for (let i = -1; i <= 1 && s.left; i += 2) {
      const q = i > 0 ? c.pin.off : c.pin.hand;
      s.ribbon(
        q,
        s.at(q, i * 1.91 * u, -0.51 * u, 0.64),
        s.at(p, i * (0.54 + 0.93 * u), 1.22 * u, 0.78),
        gate(t, 0.065, 0.36),
        1,
        IRON,
        FLAME,
        0.31,
        h * 1.85,
        s.count(5, 2),
        0.17,
        7 + i
      );
    }
  }
  drive(s, p, t, h, dual, false, -1, false);
  if (s.left) spall(s, p, t, GOLD, SHINE, s.count(12, 3), 7.2, 3.55, 1.98, 13, 0.397, h * 1.54, 14);
}

function discharge(s, c, d, e) {
  const light = e.lightning.latest();
  if (c.form) {
    const palm = c.part === 'fistL' ? c.pose.off : c.pose.hand;
    coils(s, c, palm, true);
    if (s.left)
      s.fork(
        palm,
        s.at(palm, c.i === 2 ? -1.13 : 1.13, 0.54, -0.34),
        IVORY,
        0.17,
        c.open * 1.37,
        s.count(5, 3),
        0.38,
        floor(c.t * 14)
      );
    return;
  }
  if (!light.live || light.name !== c.name || !s.left) return;
  const a = light.p,
    b = light.to,
    t = light.age,
    k = 1 - gate(t, 0.038, 0.298);
  s.axis(b.x - a.x, b.z - a.z);
  // Even at point blank the outer branches separate from his aura.
  s.line(a, b, GOLD, RAY, 0.225, 1.84 * k, 0.139, k * 1.28);
  for (let j = 0; j < 2 && s.left; j++) {
    const sign = (j ? 1 : -1) * (c.part === 'fistL' ? -1 : 1);
    const n = s.at(s.mix(a, b, 0.41), sign * (1.04 + 0.63 * out(t * 8)), 0.14 + sign * 0.54);
    const color = j ? IVORY : PEARL;
    s.fork(a, n, color, 0.251, 1.91 * k, s.count(5, 2), 0.35, 17 + j);
    s.fork(n, b, color, 0.211, 1.51 * k, s.count(4, 2), 0.24, 2 + j);
  }
  if (s.left) spall(s, b, t, GOLD, SHINE, s.count(9, 2), 5.18, 4.1, 1.72, 15, 0.318, k * 1.36, 12);
}

// One impact after the reposition. Reverse a pair of real, independent
// hand paths, then spread along the tile behind each fist. World-up
// lightning is offset from the camera axis to keep its descent readable.
export function hammer(s, c, storm) {
  const v = c.open,
    t = c.after;
  if (c.form) {
    const k = gate(v, 0.34, 0.91);
    if (!k) return;
    for (let j = 0; j < 2 && s.left; j++) {
      const part = j ? 'hand' : 'off',
        p = c.pose[part],
        sign = j ? -1 : 1;
      const top = s.at(p, sign * (0.51 + 0.26 * k), 0.28 + 1.54 * k, -0.42 - 1.07 * k);
      const knee = s.at(p, sign * (0.48 + 0.38 * k), 1.36 * k, 0.46 * k);
      s.bend(p, knee, top, j ? GOLD : storm ? PEARL : IVORY, EDGE, 0.278, 1.67 * k, s.count(5, 2), 0.12, 0.07, j);
      follow(s, c, part, j ? IVORY : GOLD, RUSH, 0.213, 1.18 * k, 0.14, 0.16, 4);
      if (!s.low && s.left) s.fork(p, top, storm ? MOON : IRON, 0.142, k * 1.19, 5, 0.29, floor(c.t * 18) + j * 17);
    }
    return;
  }
  if (!c.hasPin || t > 0.62) return;
  const hot = 1 - gate(t, 0.045, 0.276),
    rise = out(t * 5.1),
    dust = 1 - gate(t, 0.091, 0.561);
  const floorPoint = s.flat(s.mix(c.pin.hand, c.pin.off, 0.5));
  s.face(c.yaw2);
  if (hot > 0.04) {
    for (let j = 0; j < 2 && s.left; j++) {
      const p = j ? c.pin.hand : c.pin.off,
        sign = j ? -1 : 1;
      const top = s.at(p, sign * (1.23 + rise * 0.48), 3.81, -1.86);
      const knee = s.at(p, sign * (1.16 + 0.66 * rise), 2.14, 0.39);
      // Hot cuffs peel down behind the wrists and extinguish there.
      s.ribbon(
        p,
        knee,
        top,
        0,
        1 - 0.56 * rise,
        j ? GOLD : storm ? PEARL : IVORY,
        EDGE,
        0.357,
        1.98 * hot,
        s.count(5, 2),
        0.11,
        6 + j
      );
      if (s.left) s.line(p, s.at(floorPoint, sign * 0.18), STEEL, SHINE, 0.218, 1.48 * hot, 0.13, 1.21 * hot);
    }
    if (storm && s.left)
      s.fork(floorPoint, s.at(floorPoint, 0.32, 3.92, -1.12), PEARL, 0.188, 1.76 * hot, s.count(7, 2), 0.37, 5);
  }
  const n = s.count(storm ? 6 : 5, 2);
  for (let j = 0; j < n && s.left; j++) {
    const sign = j % 2 ? -1 : 1,
      w = rand(j + 9),
      z = (j < 2 ? (j === 0 ? 1.16 : 0.2) : -0.57 - 0.47 * w) * (0.18 + 1.27 * rise);
    const kick = out((t - 0.018 * (j % 3)) * 5.83);
    const a = s.at(floorPoint, 0.32 * sign, 0, 0.06);
    const hinge = s.at(a, sign * (0.49 + 0.49 * kick), 0.094, z * 0.21 - 0.5 * w);
    const b = s.at(a, (0.52 + (1.87 + 0.22 * w - j * 0.21) * kick) * sign, 0.09 + (0.41 + 0.76 * w) * wave(kick), z);
    if (storm) s.fork(a, b, j % 2 ? GOLD : PEARL, 0.201, 1.37 * dust, s.count(3, 2), 0.47, j);
    else
      s.ribbon(
        a,
        hinge,
        b,
        gate(t, 0.1, 0.57),
        1,
        j < 2 ? IRON : GOLD,
        EDGE,
        0.291,
        dust * 1.89,
        s.count(3, 2),
        0.43,
        j
      );
    if (!s.low && s.left) s.line(b, s.off(b, 0.23 * sign, w * (0.19 + 0.98 * hot), 0.1), IVORY, CHIP, 0.167, dust);
  }
  if (s.left) spall(s, floorPoint, t, IRON, CHIP, s.count(10, 3), 5.23, 4.8, 2.67, 17, 0.57, dust * 1.39);
}

export function flareOut(s, c) {
  const storm = c.name === 'heavenEarth';
  const v = c.open,
    t = c.after,
    r = c.b.ring ?? 4.5;
  if (c.form) {
    const k = gate(v, 0.11, 0.84);
    if (k < 0.01) return;
    const base = s.flat(c.pose.base);
    // Draws through the soles, tightens against the back as he dips.
    for (let j = 0; j < s.count(7, 3) && s.left; j++) {
      const yaw = spin(j),
        u = fract(0.32 * j + c.t * 1.44),
        d = (1 - k) * 1.71 + 0.82;
      const foot = s.polar(base, yaw, d * (1 + 0.4 * (1 - u)), 0.08);
      const elbow = s.polar(base, yaw - 0.72, d * 0.81, 0.5);
      const top = s.polar(base, yaw + 0.13, 0.43 + 0.27 * u, 1.17 + 1.25 * k);
      if (storm) s.fork(foot, top, j % 2 ? GOLD : PEARL, 0.171, k * 1.49, s.count(5, 2), 0.39, floor(c.t * 15) + j);
      else
        s.ribbon(
          foot,
          elbow,
          top,
          u * 0.38,
          0.59 + 0.41 * u,
          j % 3 ? GOLD : IRON,
          FLAME,
          0.283,
          k * (1.76 - 0.6 * u),
          s.count(4, 2),
          0.19,
          j
        );
    }
    if (s.left) drawIn(s, base, v, IRON, GRAIN, 0.68, 2.74, s.count(9, 2), 1.21, c.t);
    return;
  }
  if (!c.hasPin || t > 0.66) return;
  const base = s.flat(c.pin.base),
    hot = 1 - gate(t, 0.029, 0.325),
    after = 1 - gate(t, 0.156, 0.61);
  const lift = out(t * 4.62),
    press = out(t * 3.89);
  if (!storm) {
    // Gold and vermilion tongues twist up around a dark core. Only
    // their tips rise, leaving the actual expanding rim to mark danger.
    for (let j = 0; j < s.count(7, 3) && s.left; j++) {
      const yaw = spin(j) + 0.47 * lift,
        rise = 0.54 + 0.5 * rand(j + 2);
      const a = s.polar(base, yaw, 0.69 + 0.44 * press, 0.12);
      const k = s.polar(a, yaw - 0.66, 1.31 * lift, 0.82 + 1.15 * lift);
      const b = s.polar(base, yaw + 0.44, 1.08 - 0.25 * lift, 0.37 + (2.2 + rise) * lift);
      s.ribbon(
        a,
        k,
        b,
        gate(t, 0.16, 0.59) * 0.98,
        0.38 + 0.62 * lift,
        j % 3 === 1 ? GOLD : IRON,
        FLAME,
        0.398 * rise,
        1.74 * after,
        s.count(4, 2),
        0.14,
        j
      );
    }
  }
  const n = s.count(6, storm ? 4 : 2);
  for (let j = 0; j < n && s.left; j++) {
    const yaw = spin(j + 1),
      u = rand(21 + j),
      l = press * r * (0.66 + 0.27 * u);
    const root = s.polar(base, yaw + 0.24, l * 0.49, 0.25 + 0.58 * hot);
    const end = s.polar(base, yaw, l, 0.26 + 0.16 * hot);
    if (storm) {
      const v = s.polar(end, yaw + 1.47, 0.73 + 0.49 * u, 0.59 * hot);
      // A rolling flash follows the shock instead of a second ring.
      s.fork(root, end, j % 3 === 1 ? GOLD : PEARL, 0.284, after * 1.81, s.count(4, 2), 0.69, j);
      if (s.left && !s.low) s.bend(end, s.off(v, 0, 1.32 * hot), v, STEEL, RUSH, 0.196, after * 1.52, 2, 0.09, 0.11, j);
    } else s.line(end, root, GOLD, RUSH, 0.243, 1.71 * hot, 0.086, 0.21 * hot, j);
    if (s.bits && t < 0.17) shed(s, end, storm ? STEEL : IRON, '/', 1.77 + u, 1.25, j * 7);
  }
  if (s.left) spall(s, base, t, storm ? GOLD : IRON, SHINE, s.count(10, 2), 6.4, 3.8, 2.91, 14, 0.58, 1.29);
}

export function gateFight(s, c, d, e) {
  if (!s.left) return;
  const storm = c.name === 'thunderGates' || c.name === 'heavenEarth';
  if (c.b.ki === 'bolt') return discharge(s, c, d, e);
  if (c.b.release) return thrown(s, c, d, e);
  if (c.b.burst) return flareOut(s, c);
  if (c.b.ring) return hammer(s, c, storm);
  strike(s, c, storm);
}

// Sunbreaker. The visible charge circles the fist, opens into a fan
// behind his elbow and collapses into a single line in the black stop.
export function breakSun(s, c) {
  if (!s.left) return;
  if (c.form) {
    const u = c.open,
      k = gate(u, 0.043, 0.73),
      dash = gate(u, 0.86, 1);
    const p = c.pose.hand,
      b = c.pose.wing;
    if (k < 0.023) return;
    const orbit = c.t * 4.28,
      span = 0.86 + 0.39 * k - 0.68 * dash;
    s.dot(p, GOLD, 0.24 + 0.21 * k, k * 1.63, BEAD);
    for (let i = 0; i < s.count(5, 2) && s.left; i++) {
      const a = orbit + (tau * i) / s.count(5, 2),
        x = cos(a) * span,
        y = sin(a) * span;
      const d = i % 2 ? -0.46 : 0.35;
      const outer = s.at(p, x + 0.78 * y, y - 0.78 * x, d - 0.34 - 0.84 * dash);
      const fin = s.at(p, x * 0.94 - y * 0.78, y * 0.94 + x * 0.78, d * 0.58 - 1.23 * dash);
      const tone = i === 0 ? STEEL : i % 2 ? GOLD : IRON;
      s.bend(p, outer, fin, tone, i & 1 ? FLAME : EDGE, 0.261, k * 1.78, s.count(4, 2), 0.19, 0.22, i);
      if (!s.low && s.left) s.line(fin, s.at(fin, -0.21 * y, 0.34 * x, -0.41), GOLD, GRAIN, 0.169, 0.93 * k);
    }
    if (s.left) s.fork(p, b, IVORY, 0.17, k * 1.27, s.count(5, 2), 0.31, floor(c.t * 17));
    if (dash > 0.02) {
      // Pin to the covered distance. No outrunning the actual fist.
      const d = c.enter.hand.distanceTo(p);
      for (let j = -1; j <= 1 && s.left; j += 2) {
        s.bend(
          p,
          s.at(p, j * 1.56, 0.27, -d * 0.38),
          s.at(p, j * 0.54, 0.09, -d),
          GOLD,
          RUSH,
          0.27,
          1.58 * dash,
          s.count(4, 2),
          0.11,
          0.1
        );
      }
    } else if (s.left) drawIn(s, p, u, IVORY, SHINE, 1.37, 3.77, s.count(9, 2), 1.2, c.t);
    return;
  }
  const t = c.after;
  if (!c.hasPin || t > 0.66) return;
  const p = c.pin.hand,
    a = c.enter.hand,
    k = 1 - gate(t, 0.061, 0.312);
  const u = out((t + 0.012) * 4.92),
    wake = 1 - gate(t, 0.12, 0.582);
  s.axis(p.x - a.x, p.z - a.z);
  if (k > 0.05) {
    answer(s, p, k, STEEL, 0.38);
    const dist = p.distanceTo(a);
    if (dist > 0.6 && s.left) {
      const last = s.mix(a, p, gate(t, 0.04, 0.292));
      s.line(p, last, GOLD, SHINE, 0.31, k * 1.53, 0.161, 0.64 * k);
      if (s.left && !s.low) s.fork(p, last, IRON, 0.162, 1.26 * k, 5, 0.36, 4);
    }
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const root = s.at(p, j * 0.19, 0.18, -0.14);
      const tip = s.at(p, j * (0.68 + 1.44 * u), 0.17 + 0.49 * j, -0.45 - 1.94 * u);
      const hinge = s.at(p, j * (1.27 + 1.41 * u), 0.54 + 0.43 * j, 0.61 + 1.27 * u);
      s.ribbon(
        root,
        hinge,
        tip,
        gate(t, 0.093, 0.315),
        1,
        j < 0 ? GOLD : IVORY,
        EDGE,
        0.336,
        k * 1.93,
        s.count(6, 2),
        0.14,
        j + 1
      );
    }
  }
  for (let j = 0; j < s.count(6, 2) && s.left; j++) {
    const sign = j & 1 ? -1 : 1,
      z = (0.74 - 0.63 * j) * u,
      spread = sign * (0.41 + u * (1.71 - 0.146 * j));
    // Punch a moving wedge into the shower of tiles, then sift it back.
    const rim = s.flat(p, spread, 0.17 + 0.46 * wave(u), z);
    const tail = s.flat(p, spread * 1.44, 0.13 + wave(u) * 0.93, z - 0.49 - 0.8 * u);
    s.bend(
      rim,
      s.at(rim, sign * 0.47, 0.42, -0.14),
      tail,
      j % 2 ? GOLD : IRON,
      FLAME,
      s.low ? 0.34 : 0.267,
      wake * 1.82,
      s.count(3, 2),
      0.22,
      0.34,
      j
    );
    if (s.bits && s.tick && t < 0.15) shed(s, rim, GOLD, '/', 2.37, 2.11, j * 5);
  }
  if (s.left) spall(s, p, t, IRON, SHINE, s.count(14, 3), 8.1, 3.2, 2.88, 17, 0.54, wake * 1.4, 5);
}
