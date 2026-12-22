import { rand, out, gate, sat, wave, spin } from './pen.js';
import { JADE, IVORY, BLUE, RED, STEEL, EDGE, CHIP, RIFT, THREAD, SHINE, RUSH } from './strokes.js';
import { spall, follow, shed } from './motion.js';
import { bevel, whisk, pressure } from './trace.js';
import { wick, flakes } from './ceremony.js';
import { gap, recoilAge } from './crease.js';

function gather(s, p, u, width, k, n, angle) {
  if (!s.left || u < 0.01 || u >= 1) return;
  const hot = wave(u) * k;
  for (let j = 0; j < n && s.left; j++) {
    const a = angle + spin(j) + u * 0.6;
    const t = gate(u, 0.027 * j, 0.81 + 0.16 * rand(j));
    const w = (1 - t) * width;
    const a1 = s.polar(p, a, w, (rand(j + 11) - 0.5) * w * 1.4);
    const end = s.mix(p, a1, 0.39);
    wick(s, a1, end, gate(u, 0.024 * j, 1), BLUE, 0.181, hot * 1.62, 0.71, RIFT);
  }
}
// The empty center between each building and releasing edge belongs to
// the two silhouettes. Use the actual hands for two-handed blows and pin
// the pressure at the last instant of extension, independent of recoil.
function discharge(s, c, t) {
  if (!c.hasPin || !s.left || t > 0.333) return;
  const counter = c.name === 'notEvenClose',
    pairing = c.name === 'twoHands';
  const side = c.name === 'feintPalm',
    kick = c.part === 'footR' || c.part === 'footL';
  const cross = c.name === 'fourSides',
    end = c.name === 'threeCount';
  const u = sat(t / 0.326),
    v = 0.42 + 0.58 * out(u * 1.61),
    h = 1 - gate(u, 0.21, 1);
  if (h < 0.09) return;
  const reach = counter ? 1.43 : pairing ? 1.25 : side ? 1.19 : cross && c.last ? 1.52 : end ? 1.21 : 1.09;
  const tilt = counter ? -0.37 : pairing ? -0.33 : side ? -0.78 : end ? 0.62 : kick ? 0.26 : 0.58;
  const tone = end && c.b.tell === 'blue' ? BLUE : RED;
  s.face(c.yaw2);
  for (let i = 0; i < 2 && s.left; i++) {
    const j = i ? 1 : -1,
      spread = reach * v * (pairing ? (i ? 0.53 : 0.74) : i === (side ? 1 : 0) ? 1 : end ? 0.34 : 0.59);
    const p = pairing ? (i ? c.pin.off : c.pin.hand) : c.pin.tip;
    const a = s.at(p, j * v * 0.097, 0.09 * j * tilt, -0.067);
    // The guard-counter folds back on itself, the shove goes forward.
    const ahead = counter ? 0.45 - 0.83 * v : pairing ? (i ? 1.26 : 1.03) * v : kick ? -0.46 * v : -0.24 * v;
    const b = s.at(a, j * spread, (j * tilt - (pairing ? 0.39 : 0.15)) * spread, ahead);
    const k = s.at(
      a,
      j * 0.64 * spread,
      (pairing ? 0.009 : end ? -0.15 : counter ? 0.59 : 0.32) * v + j * tilt * 0.32,
      counter ? 0.43 : pairing ? 0.79 : 0.22
    );
    const w = pairing || counter ? 0.31 : kick ? 0.267 : 0.249;
    if (pairing) {
      const strip = s.at(k, j * 0.26, 0.19, 0.22);
      s.ribbon(a, strip, b, 0.12 * gate(u, 0.14, 0.55), 1, RED, RIFT, w, h * 1.88, s.count(4, 2), 0.42, i);
      if (s.left) wick(s, k, b, u * 1.64, STEEL, 0.148, h * 1.37, 0.59);
    } else s.bend(a, k, b, tone, RIFT, w, h * 1.98, s.count(5, 2), 0.62, 0.63, i + c.i);
    if (s.left && !s.low) {
      const x = s.q(a, k, b, 0.38);
      const end = s.at(b, j * 0.27, 0.21 * j, -0.21);
      wick(s, x, end, (u + 0.082) * 1.21, STEEL, 0.184, h * 1.91, 0.66);
      if (s.left && u < 0.51 && s.bits) s.bit(b, s.z * j * 1.44, 0.76 * j, -s.x * j * 1.44, tone, "'", 0.184, -5);
      if (s.left && counter) {
        const elbow = s.at(b, -j * 0.12, -0.16, -0.296);
        const curl = s.at(elbow, -j * 0.67, -0.31, 0.12);
        s.bend(b, elbow, curl, JADE, SHINE, 0.204, h * 1.63 * wave(u), 3, 0.34, 0.59);
      }
    }
  }
  if (pairing || counter || (cross && c.last)) {
    const pin = pairing ? s.mix(c.pin.hand, c.pin.off, 0.5) : c.pin.tip;
    if (s.left) flakes(s, pin, u, RED, CHIP, s.count(7, 2), 1.29, 0.44, 0.93, 1.32);
  }
}

// Falling heel, paired hands and a plant are three different compressions.
// Keep the first vertical. The other two push either along the fall of
// both hands or sideways along the asphalt, inside the original warning.
function plummet(s, c, heel, hands, t) {
  const k = gate(t, -0.177, -0.014) * (1 - gate(t, 0.04, 0.178));
  if (k < 0.04) return;
  for (let i = 0; i < (hands ? 2 : 1) && s.left; i++) {
    const j = i ? 1 : -1,
      part = hands ? pair[i] : heel ? 'tip' : 'foot';
    const p = (c.hasPin ? c.pin : c.pose)[part];
    const length = heel ? 1.65 : hands ? 0.98 : 0.62;
    const m = s.at(p, j * (heel ? 0.68 : 0.42), length * 0.61, heel ? -0.46 : 0.026);
    const b = s.at(p, j * (heel ? 0.51 : 0.26), length, -0.21);
    s.bend(
      p,
      m,
      b,
      heel ? STEEL : RED,
      RUSH,
      heel ? 0.29 : 0.24,
      k * 1.72,
      s.count(5, hands ? 1 : 2),
      0.36,
      0.39,
      j + 1
    );
    if (!s.low && s.left && (!heel || c.d._part === c.part))
      follow(s, c, part, heel ? RED : STEEL, RIFT, 0.201, k * 1.66, 0.165, 0.11, 5);
    if (!s.low && s.left) wick(s, b, p, gate(t, -0.162, 0.072), JADE, 0.148, 1.53, 0.73);
  }
}
function quake(s, c, type, t) {
  const heel = type === 'axe',
    hands = type === 'plant',
    stomp = !heel && !hands;
  const pt = heel ? c.pose.tip : hands ? s.mix(c.pose.hand, c.pose.off, 0.5) : c.pose.foot;
  if (c.form) {
    gather(s, pt, gate(c.u, heel ? 0.188 : 0.32, 0.87), heel ? 1.17 : 1.37, 1.15, s.count(6, 2), c.yaw);
    plummet(s, c, heel, hands, t);
    return;
  }
  if (!c.hasPin || t > 0.59) return;
  s.face(c.yaw2);
  const p = s.flat(heel ? c.pin.tip : hands ? s.mix(c.pin.hand, c.pin.off, 0.5) : c.pin.foot);
  const h = 1 - gate(t, 0.068, 0.436),
    u = 0.28 + 0.72 * out(t / (stomp ? 0.33 : 0.289));
  plummet(s, c, heel, hands, t);
  if (hands) for (const part of pair) wick(s, c.pin[part], s.flat(c.pin[part]), t / 0.15, RED, 0.27, 1.67, 0.69, RUSH);
  if (heel) {
    // Split along a single deep axial cut with quick hooked branches.
    for (let i = 0; i < 3 && s.left; i++) {
      const j = i === 0 ? -1 : 1,
        k = i === 1 ? -0.84 : i ? 0.6 : 0.08;
      const q = s.at(p, u * k, 0.06, u * j * (i === 0 ? 0.91 : 1.44));
      const hinge = s.at(s.mix(p, q, 0.48), j * 0.29, 0.23 * u, 0.082);
      s.bend(p, hinge, q, i === 0 ? STEEL : RED, RIFT, 0.269, h * 1.92, s.count(4, 2), 0.47, 0.57, i);
      if (s.left && !s.low) {
        const crack = s.flat(q, k * 0.67, 0.12, 0.29 * j);
        s.fork(q, crack, RED, 0.138, h * 1.29, 3, 0.127, i, EDGE);
        wick(s, hinge, s.off(hinge, k * 0.39, 0.58), t / 0.33, IVORY, 0.18, h * 1.44, 0.52, CHIP);
      }
    }
  } else if (hands) {
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const point = s.flat(j < 0 ? c.pin.hand : c.pin.off);
      const q = s.at(point, 1.28 * j * u, 0.128, 0.82 * u);
      const k = s.at(point, 0.34 * j, 0.36 * u, 1.07 * u);
      s.bend(point, k, q, RED, RIFT, 0.292, h * 2.01, s.count(4, 2), 0.58, 0.55, j + 1);
      if (s.left && !s.low) {
        const high = s.at(q, 0.48 * j, 0.67, -0.13);
        wick(s, q, high, t / 0.38, STEEL, 0.169, 1.53 * h, 0.69, CHIP);
        s.fork(point, s.at(point, j * (0.52 + u), 0.03, -0.66 * u), JADE, 0.152, h * 1.36, 3, 0.11, 2 + j, THREAD);
      }
    }
  } else {
    // Compression travels in fractures across the direction of the
    // crossing. Each slab breaks in place, then only the fragments move.
    const n = s.count(5, 3),
      cool = gate(t, 0.085, 0.362);
    for (let i = 0; i < n && s.left; i++) {
      const delay = rand(i + 5) * 0.044;
      const edge = out((t + 0.021 - delay) / 0.186);
      if (edge < 0.04) continue;
      const j = i % 2 ? -1 : 1,
        w = 0.63 + 0.68 * rand(51 + i);
      const lead = i === 2 ? -0.77 : i === 3 ? -1.59 : i === 4 ? 1.17 : i ? 1.74 : 0.32;
      const side = i === 2 ? 0.54 : i === 3 ? 1.16 : i === 4 ? 0.7 : i ? 0.56 : 1;
      const a = s.flat(p, j * 0.17, 0.094, 0.11 * lead);
      const b = s.flat(a, j * side * w * edge, 0.104, edge * lead * (i === 4 ? 0.19 : 0.63));
      const c1 = s.flat(a, j * edge * side * (1.07 * w + 0.57), 0.113, edge * lead * (i === 0 ? 1.64 : 0.49));
      const end = s.flat(a, j * edge * side * (0.88 * w + (i === 2 ? 0.32 : 0.97)), 0.106, edge * lead);
      const gain = h * (0.89 + 0.21 * rand(i + 9));
      if (!s.low) {
        s.line(a, b, RED, RIFT, 0.161, h * 0.77, 0.234, gain * 1.68, i);
        if (s.left) s.line(b, c1, RED, RIFT, 0.238, gain * 1.65, 0.193, gain * 1.01, i);
      } else s.line(a, c1, RED, RIFT, 0.217, gain * 1.44, 0.174, gain * 1.14, i);
      if (s.left) s.line(c1, end, i === 2 ? STEEL : RED, EDGE, 0.177, gain * 1.31, 0.084, 0.36 * h, i);
      if (!s.low && s.left) {
        const lift = s.at(c1, j * 0.27, 0.091 + 0.31 * wave(t / 0.37), -0.19);
        wick(s, c1, lift, t / 0.294, STEEL, 0.188, 1.51, 0.64, CHIP);
        const q = s.at(end, j * (0.13 + cool * 0.26), (0.24 + 0.35 * rand(i)) * wave(t / 0.319), 0.15 * lead);
        wick(s, end, q, t / 0.338, STEEL, 0.14, 1.39, 0.49, CHIP);
      }
    }
  }
  if (s.left)
    spall(
      s,
      p,
      t,
      STEEL,
      CHIP,
      s.count(9, 2),
      heel ? 3.77 : 5.84,
      heel ? 4.26 : 3.18,
      hands ? 1.76 : 2.79,
      18,
      0.46,
      1.42,
      c.i
    );
}
const pair = ['hand', 'off'];
function strike(s, c, d, e) {
  const t = recoilAge(s, c),
    b = c.b;
  if (t > 0.61) return;
  if (b.wjBlink && t < -0.093) gap(s, c, e.displaced.latest(), false, b.wjBlink.side ?? (c.i % 2 ? -0.29 : 0.28));
  if (c.feint) return;
  if (b.wjQuake) return quake(s, c, b.wjQuake, t);
  const p = c.pose.tip,
    both = b.wjHands === 'RL',
    knee = c.part === 'kneeR' || c.part === 'kneeL',
    leg = knee || c.part === 'footR' || c.part === 'footL';
  const hot = b.wjWeight === 'heavy',
    hard = both || c.name === 'notEvenClose' || b.wjCrash;
  const waving = b.tell === 'blue';
  const k = gate(t, -0.154, -0.022) * (1 - gate(t, 0.031, hot ? 0.193 : 0.146));
  const side = c.part === 'footL' || c.part === 'fistL' || c.part === 'kneeL' ? 1 : -1;
  if (c.form && hot) gather(s, p, gate(c.u, 0.31, 0.88), hard ? 1.16 : 0.84, 1.12, s.count(hard ? 6 : 4, 2), c.yaw);
  if (hot) discharge(s, c, t);
  if (k < 0.055) return;
  // Do not let the glint reset on an idle arm at the end of a kick.
  const active = d._part === c.part;
  const shade = c.form ? (waving ? BLUE : b.tell === 'red' ? RED : JADE) : hot ? RED : BLUE;
  const endPoint = c.hasPin ? c.pin.tip : p;
  if (leg && !hot && s.left) {
    const turn = (c.name === 'tooSlow' || c.name === 'fourSides' || c.name === 'threeCount') && c.i === 1;
    const rising = c.name === 'risePlant',
      j = turn ? -side : side;
    const a = s.at(endPoint, j * 0.14, knee ? 0.02 : -0.06, -0.03);
    const b = s.at(
      endPoint,
      j * (knee ? 0.95 : turn ? 1.18 : 0.82),
      knee ? -0.76 : turn ? -0.05 : 0.47,
      turn ? -0.85 : -0.39
    );
    const m = s.at(endPoint, j * 0.71, knee ? (rising ? 0.48 : 0.25) : turn ? 0.24 : -0.24, turn ? 0.29 : -0.21);
    s.bend(a, m, b, shade, RIFT, knee ? 0.28 : 0.249, k * 1.92, s.count(5, 2), 0.56, 0.61, c.i);
    if (s.left) wick(s, b, a, gate(t, -0.137, 0.101), IVORY, 0.177, 1.58, 0.69);
    if (!s.low && s.left) {
      if (turn || rising) {
        const inner = s.at(endPoint, j * 0.45, turn ? -0.31 : 0.32, -0.08);
        s.bend(inner, m, b, JADE, EDGE, 0.152, k * 1.38, 4, 0.32, 0.46);
      }
      if (s.bits) shed(s, m, BLUE, "'", 1.53, 1.69, 2);
    }
  }
  if (!hot && !leg && s.left) {
    // Too Slow's last beat comes from underneath. The uppercut lifts a
    // single cold filament up the outside of the reaching hand.
    const high = c.name === 'tooSlow' && c.last;
    const q = s.at(endPoint, side * (high ? 0.55 : 0.71), high ? -0.89 : 0.26, -0.23);
    const m = s.at(endPoint, side * 0.89, high ? 0.09 : -0.18, 0.074);
    s.bend(endPoint, m, q, shade, RIFT, 0.257, k * 1.85, s.count(4, 2), 0.41, 0.63, c.i);
    if (high && s.left) {
      // After the hook, a twist out of the last hand. Keep it inside
      // the rise of the arm until the fist is actually up.
      const v = gate(t, -0.038, 0.115);
      const origin = s.at(endPoint, -0.21 * side, -0.41, 0.22);
      const away = s.at(endPoint, -side * (0.67 + 0.26 * v), 0.76 * v, 0.43 * v);
      const bend = s.at(endPoint, -side * (1.11 + 0.21 * v), -0.41, 0.54);
      s.bend(origin, bend, away, c.hasPin ? BLUE : JADE, EDGE, 0.288, k * 1.89, s.count(6, 3), 0.54, 0.59);
      if (s.left) wick(s, q, endPoint, gate(t, -0.13, 0.107), STEEL, 0.173, 1.76, 0.63);
      if (s.left && !s.low) wick(s, bend, away, gate(t, -0.012, 0.154), IVORY, 0.165, 1.66, 0.64);
    }
  }
  if (active || both) {
    if (both) {
      for (const part of pair) pressure(s, c, part, shade, RIFT, t, 0.213, 0.172, 1.19);
    } else if (leg) {
      bevel(s, c, 'tip', 'inner', shade, STEEL, RIFT, k * 1.81, knee ? 0.239 : 0.216, hot ? 0.161 : 0.132, 0.67);
      if (s.left) follow(s, c, 'tip', hot ? IVORY : BLUE, SHINE, 0.143, k * 1.43, 0.154, 0.27, 6, knee ? 0.19 : -0.24);
      whisk(s, c, 'tip', shade, k, "'", -3);
    } else pressure(s, c, 'tip', shade, hot ? RIFT : EDGE, t, 0.216, 0.148, 1.29);
  }
  if (!hot && c.hasPin && s.left && t < 0.18) {
    const q = c.pin.tip,
      j = c.i % 2 ? -1 : 1;
    wick(s, q, s.at(q, 0.846 * j, knee ? 0.72 : 0.48, -0.21), t / 0.18, BLUE, 0.203, 1.41, 0.69, RIFT);
  }
}
export const refraction = {
  flick: strike,
  kneeShove: strike,
  threeCount: strike,
  axeHeel: strike,
  palm: strike,
  notEvenClose: strike,
  tooSlow: strike,
  fourSides: strike,
  risePlant: strike,
  stomp: strike,
  twoHands: strike,
  feintPalm: strike,
};
