import { sin, cos, min, max, abs, rand, fract, gate, wave, spin, sat, out, lerp } from './pen.js';
import {
  IRON,
  STEEL,
  GOLD,
  IVORY,
  PEARL,
  GLARE,
  FIRE,
  DUSK,
  RUSH,
  EDGE,
  FLAME,
  MIST,
  SHINE,
  THREAD,
  CHIP,
  RAY,
  GRAIN,
} from './strokes.js';
import { catchLight, wick } from './ceremony.js';

// Use the measured side of each attachment even when folded. The two
// halves of the Hauler can cross the centre line during a transformation.
export function sideOf(s, r, p, fallback) {
  const x = (p.x - r.x) * s.z - (p.z - r.z) * s.x;
  return abs(x) > 0.09 ? (x < 0 ? -1 : 1) : fallback;
}

// Ignition at an attached seam. The dispersed metallic spray bends back
// under gravity. A split in that spray keeps the host visible.
export function weld(s, root, sign, t, dist, hot, seed, count, up = 1) {
  if (t < 0 || t >= 1 || !s.left) return;
  for (let i = 0; i < count && s.left; i++) {
    const j = seed + 3 * i,
      r = rand(j),
      v = t - 0.18 * rand(j + 31);
    if (v < 0 || v > 0.92) continue;
    const x = dist * (0.36 + 0.64 * r) * sign,
      z = dist * (rand(j + 3) - 0.59);
    const y = dist * (0.27 + 0.72 * rand(16 + j)) * up;
    const u = v / 0.92,
      w = max(0, u - 0.31 * (1 - u)),
      h = hot * (1 - u);
    const point = s.at(root, x * u, y * u - 2.13 * u * u, z * u);
    if (point.y < 0.031) continue;
    const back = s.at(root, x * w, y * w - 2.13 * w * w, z * w);
    s.line(
      point,
      back,
      i % 3 === 0 ? IVORY : i % 3 === 1 ? IRON : GOLD,
      CHIP,
      0.137 + r * 0.069,
      h * 1.69,
      0.068,
      h * 0.42,
      j
    );
  }
}

// Vent from under the top shield, across the stack, into open air.
function purge(s, at, sign, time, strength, blue) {
  const v = sat(time),
    u = out(v / 0.6),
    hot = wave(v) * strength;
  if (hot < 0.05 || !s.left) return;
  const color = blue ? STEEL : IRON;
  const lift = blue ? max(0.1, at.y - 0.12) : 1.44;
  const a = s.at(at, sign * (0.19 + u * 0.65), blue ? -0.29 * lift : lift * u * 0.42, -0.39 * u);
  const b = blue ? s.flat(at, sign * 2.39 * u, 0.15, -2.91 * u) : s.at(at, sign * 2.64 * u, lift * u, -0.78 * u);
  // Warm pistons pop out in a short stagger. A relief valve opens above
  // the rim. The faster cycle pushes air into a cold crescent on the road.
  if (blue) {
    s.line(at, b, PEARL, RUSH, 0.436, 1.64 * hot, 0.42, 0.65 * hot);
    if (s.left)
      s.bend(
        b,
        s.at(b, sign * 0.56, 0.07, -0.41),
        s.at(b, sign * 0.02, 0.18, -1.26),
        STEEL,
        MIST,
        0.521,
        1.48 * hot,
        s.count(3, 1),
        0.52,
        0.36
      );
  } else {
    const valve = s.at(at, sign * 1.29 * u, 0.15 * u, -0.11 * u);
    const jet = s.at(valve, sign * 0.69 * u, lift * u, -0.95 * u);
    s.line(at, valve, GOLD, EDGE, 0.318, 1.73 * hot, 0.318, 1.92 * hot);
    if (s.left) s.line(valve, jet, IRON, FLAME, 0.62, 2.16 * hot, 0.24, 0.57 * hot);
    if (!s.low && s.left)
      for (let j = 0; j < 3 && s.left; j++) {
        const vent = s.mix(valve, jet, 0.33 * j),
          shift = fract(v * 3.8 + j * 0.21);
        s.line(
          vent,
          s.at(vent, sign * (0.41 + 0.73 * shift), 0.23 + 0.44 * shift, -0.24),
          j === 0 ? STEEL : IRON,
          j === 0 ? SHINE : CHIP,
          0.168,
          hot * 1.57,
          0.074,
          hot * 0.49,
          j
        );
      }
  }
  if (!s.low) {
    for (let j = 0; j < 3 && s.left; j++) {
      const jolt = fract(2.6 * v + 0.367 * j),
        m = j ? 1 : -1;
      const p = s.mix(a, b, 0.31 + 0.61 * jolt);
      const end = s.at(p, 0.54 * sign, 0.23 + lift * 0.32, -0.64 * jolt + m * 0.37);
      s.line(
        p,
        end,
        blue ? STEEL : IVORY,
        j === 1 ? CHIP : MIST,
        0.36 + 0.128 * j,
        hot * wave(jolt) * 1.12,
        0.16,
        0.22 * hot,
        j
      );
    }
    if (s.left && blue) {
      const pad = s.flat(b, 0, 0.093);
      s.line(pad, s.at(pad, 1.27 * sign, 0.12, -0.23), STEEL, GRAIN, 0.31, 1.28 * hot, 0.136, 0.14 * hot);
    }
  }
}

export function startup(s, d, q, u, t) {
  const p = d.h.P;
  s.face(d.h.yaw);
  const glint = gate(u, 0.08, 0.46),
    bright = wave(glint);
  // The visor opens out along the true head plane, then the shoulders follow.
  if (bright > 0.05) {
    const eye = s.at(p.head, 0, 0.13, 0.54);
    s.line(s.at(eye, -0.77 * glint), s.at(eye, 0.77 * glint), GOLD, SHINE, 0.205, 1.86 * bright, 0.205, 1.86 * bright);
    if (!s.low && s.left) catchLight(s, eye, glint, IRON, 2.27, 1.73);
  }
  for (let j = 0; j < 2 && s.left; j++) {
    const v = u - 0.101 * j,
      at = p.pod[j],
      side = sideOf(s, p.chest, at, j ? 1 : -1);
    wick(s, p.chest, at, (v - 0.11) / 0.36, GOLD, 0.33, 1.86, 0.67, EDGE);
    if (v > 0.15 && v < 0.82 && s.left) {
      const open = (v - 0.15) / 0.67,
        h = wave(open),
        rise = out(open);
      const stack = s.at(at, 0.49 * side, 0.34, -1.39 * rise);
      const exhaust = s.at(stack, 0.58 * side, 2.17 * rise, -1.51 * rise);
      s.line(at, stack, IRON, RUSH, 0.428, 1.82 * h, 0.381, 0.98 * h, j);
      if (s.left)
        s.bend(
          stack,
          s.at(stack, side * 0.91, 0.87, -0.93),
          exhaust,
          STEEL,
          MIST,
          0.54,
          1.48 * h,
          s.count(4, 1),
          0.84,
          0.28
        );
      if (!s.low && s.left) s.line(stack, s.mix(stack, exhaust, 0.64), GOLD, CHIP, 0.189, 1.41 * h, 0.09, 0.44 * h, j);
    }
    if (!s.low) weld(s, p.fist[j], side, (v - 0.36) / 0.41, 2.88, 0.99, j + 4, 4);
  }
  if (t > -0.54 && t < 0.26)
    for (let j = 0; j < 2 && s.left; j++) {
      const foot = s.flat(p.foot[j]),
        side = sideOf(s, p.chest, foot, j ? 1 : -1);
      const snap = (t + 0.54) / 0.8;
      s.line(
        foot,
        s.at(foot, side * 1.67, 0.23, -1.61),
        STEEL,
        GRAIN,
        0.395,
        1.53 * wave(snap),
        0.159,
        0.25 * wave(snap)
      );
      if (!s.low) weld(s, foot, side, snap, 2.78, 1.03, 17 + j, 5, 1.24);
    }
}

export function pressureTest(s, c, d, t, n) {
  // Every form is already available. What changes is the pace, not the
  // mesh. Phase 2 is a single heavy double-stroke; phase 3 fires twice.
  if (t < 0 || t > 1.65) return;
  s.face(d.h.yaw);
  const h = d.h.P,
    blue = n === 3;
  const active = !!d.move;
  const force = active ? 0.42 : 1;
  for (let j = 0; j < 2 && s.left; j++) {
    const sign = j ? 1 : -1,
      v = t - (blue ? 0.078 : 0.14) * j;
    const arm = h.fist[j],
      pad = h.pod[j],
      toe = h.burner[j];
    const side = sideOf(s, h.chest, arm, sign);
    const front = blue ? pad : arm,
      tip = blue ? toe : pad;
    wick(s, h.chest, front, v / 0.39, blue ? STEEL : GOLD, 0.369, 1.96 * force, 0.68);
    wick(s, front, tip, (v - 0.18) / 0.41, IVORY, 0.37, 1.85 * force, 0.71);
    // A ram vents out behind each forearm. A later phase uses a colder,
    // faster pair of short pressure tests at the lower housings.
    if (v > 0.29) {
      const f = blue ? (v < 0.79 ? (v - 0.29) / 0.49 : (v - 0.79) / 0.68) : (v - 0.29) / 1.13;
      purge(s, tip, sideOf(s, h.chest, tip, side), f, force * (blue ? 1.26 : 1.07), blue);
    }
  }
  for (let j = 0; j < 2 && s.left; j++) {
    const v = t - 0.14 * j,
      sign = sideOf(s, h.chest, h.fist[j], j ? 1 : -1),
      arm = h.fist[j];
    if (blue) {
      const belt = h.pod[j],
        toward = h.burner[j];
      const u = gate(v, 0.32, 0.86);
      for (let i = 0; i < s.count(3, 1) && s.left; i++) {
        const k = v - 0.17 * i;
        const at = s.at(s.mix(belt, toward, u), sign * (0.7 + 0.29 * i), 0.18, -0.32 * i);
        if (k > 0.23 && k < 1.07)
          s.line(at, s.at(at, sign * 0.33, -0.14, -1.52), PEARL, THREAD, 0.194, 1.36 * wave((k - 0.23) / 0.84) * force);
      }
      if (!s.low && s.left) weld(s, h.burner[j], sign, (v - 0.73) / 0.61, 3.49, force, 23 + j, 5);
    } else {
      const v2 = (v - 0.42) / 0.83;
      weld(s, arm, sign, v2, 4.48, 1.47 * force, 2 + j, s.count(8, 1), 0.81);
      if (!s.low && s.left) {
        const ground = s.flat(h.foot[j]);
        wick(s, ground, s.at(ground, sign * 1.31, 0.12, 1.49), v2, GOLD, 0.276, 1.45 * force, 0.71, GRAIN);
      }
    }
  }
}
