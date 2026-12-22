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
  bone,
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
import { wick, catchLight, corona, flakes, heelDust } from './ceremony.js';
import { splinter } from './canopy.js';
import { drain } from './daybreak.js';
import { splinterlight } from './marquee.js';
import { drive, plummet } from './anvil.js';

const materials = {
  ash: IRON,
  interchange: STEEL,
  cinderwood: FIRE,
  code: CODE,
  fox: JADE,
  veil: BLUE,
  ring: GOLD,
  grove: JADE,
  city: GOLD,
  foundry: SAINT,
  starless: VOID,
};
const mask = (v, a, b, k) => gate(v, a, b) * (1 - gate(v, b, k));

// Each victim carries the colour and material it loses into the thrust.
// Leave the half between the two bodies clear. Shape the exit in world
// space from the true tip crossing, not the camera or the arena centre.
function parted(s, q) {
  const t = q.age,
    p = q.p,
    h = 1 - gate(t, 0.09, 0.68);
  if (t > 1.16 || !s.left) return;
  switch (s.id) {
    case 'ash': {
      if (q.move === 'execute' && t > 0.069) {
        // The cut comes out beneath the shoulder. Separate two plates
        // of hot scale from the cold point, with a twist toward the floor.
        const v = gate(t, 0.072, 0.91),
          air = gate(v, 0, 0.18) * (1 - gate(v, 0.33, 0.81));
        const base = s.at(p, 0, 0.08, 0.41);
        // A steel point, flaked on both sides. The two shoulders of
        // the fracture rotate apart as heat runs over their torn edges.
        if (v > 0 && v < 1) {
          const d = out(v / 0.64),
            u = gate(v, 0.21, 0.76);
          const a = s.at(base, -0.13, 0.19, 3.21 * d);
          const b = s.at(base, 0, 0.06, 2.94 * u);
          s.line(b, a, STEEL, RUSH, 0.321, 1.76 * air, 0.061, 1.02 * air);
          if (s.left) s.line(s.at(b, 0.103, 0.04), a, IVORY, SHINE, 0.104, 1.95 * air, 0.053, 1.67 * air);
        }
        for (let i = 0; i < s.count(8, 4) && v < 1 && s.left; i++) {
          const dir = i % 2 ? -1 : 1,
            m = rand(i + 7),
            r = rand(i + 32),
            rake = (0.24 + v) * dir;
          const k = gate(v, 0.023 * i, 0.8 + 0.19 * r),
            d = out(k),
            glow = wave(k) * (0.98 + 0.76 * r);
          const x = dir * (0.63 + 1.34 * m),
            y = 0.53 + 1.92 * r,
            along = 0.59 + 2.41 * rand(i + 51);
          const a = s.at(base, x * d, y * d - 2.31 * k * k, along * d);
          const b = s.at(a, (-0.23 + 0.13 * k) * dir, 0.155 + 0.29 * m - 0.42 * k, -0.54 + 0.53 * k);
          const c = s.at(a, -0.54 * rake, 0.17 - 0.72 * k, -0.21);
          s.line(a, b, i % 3 === 2 ? STEEL : IRON, CHIP, 0.249, glow, 0.086, 0.59 * glow, i);
          if (s.left && (!s.low || i < 2))
            s.line(b, c, i % 2 ? IVORY : GOLD, EDGE, 0.162, 1.27 * glow, 0.051, 0.29 * glow);
          if (!s.low && s.left && i % 2 === 0) s.line(a, c, IRON, THREAD, 0.137, glow);
        }
        if (s.left && t > 0.24)
          wick(
            s,
            s.flat(base, 0, 0.056, 0.1),
            s.flat(base, 0.07, 0.075, 3.72),
            gate(t, 0.24, 0.83),
            IRON,
            0.262,
            1.58,
            0.36,
            CHIP
          );
      }
      if (t < 0.37 && s.left) spall(s, p, t, IRON, CHIP, s.count(10, 3), 8.26, 4.1, 1.39, 11, 0.37, 1.44);
      if (s.left && t > 0.06)
        flakes(s, s.at(p, 0, 0.08, 0.72), (t - 0.06) / 0.87, IVORY, GRAIN, s.count(14, 4), 2.51, 0.74, 0.89, 1.19);
      if (s.left && t > 0.13)
        wick(s, s.flat(p), s.flat(p, 0.14, 0.085, 3.36), (t - 0.13) / 0.81, IRON, 0.29, 1.19, 0.67, GRAIN);
      break;
    }
    case 'interchange': {
      const ch = s.d.h.P;
      // Keep both branches when spark density drops. The short circuit
      // travels out along the two different pod positions, then flicks
      // hot metal out *away* from the steel entry.
      for (let j = 0; j < 2 && s.left; j++) {
        const part = ch.pod[j],
          side = (part.x - ch.chest.x) * s.z - (part.z - ch.chest.z) * s.x < 0 ? -1 : 1;
        if (t < 0.389) s.fork(p, part, STEEL, 0.192, h * 1.26, s.count(4, 1), 0.319, j + floor(t * 18));
        const age = t - 0.064 - 0.119 * j,
          open = out(age / 0.38),
          fault = wave(age / 0.43);
        if (!s.left || age <= 0 || fault < 0.01) continue;
        const edge = s.at(part, side * (0.27 + 0.94 * open), 0.34 + 0.41 * j, 0.24 + 0.39 * open);
        const outflow = s.at(edge, side * (0.39 + open * 0.74), 0.07 + 0.33 * open, 0.34 + open * (j ? 1.27 : 0.69));
        const seam = s.at(edge, side * 0.47, 0.39, 0.05);
        s.bend(part, seam, outflow, GOLD, EDGE, 0.371, 1.87 * fault, s.count(3, 1), 0.32, 0.41, j);
        if (s.left) s.fork(edge, outflow, STEEL, 0.224, 1.62 * fault, s.count(2, 1), 0.42, j + floor(t * 13), CHIP);
      }
      for (let j = 0; j < 2 && s.left; j++) {
        const part = ch.pod[j];
        const side = (part.x - ch.chest.x) * s.z - (part.z - ch.chest.z) * s.x < 0 ? -1 : 1;
        if (t > 0.091) spall(s, part, t - 0.091, IRON, CHIP, s.count(8, 2), 9.3, 3.87, 1.47, 14, 0.68, 1.67, 11 + j);
        if (s.left && t > 0.16)
          wick(
            s,
            s.flat(part),
            s.flat(part, side * 2.68, 0.145, 1.93),
            (t - 0.16) / 0.63,
            IRON,
            0.264,
            1.48,
            0.62,
            EDGE
          );
      }
      break;
    }
    case 'code': {
      // The blade splits the script. First a short silver tear behind
      // the exit, then staggered rows run down the two torn edges.
      for (let i = 0; i < s.count(9, 4) && s.left; i++) {
        const j = i >> 1,
          x = rand(i),
          v = gate(t, 0.033 * j, 0.64 + 0.31 * x + 0.048 * j),
          side = i % 2 ? -1 : 1;
        const p0 = s.at(p, 0.139 * side, 0.22, 0.14);
        const end = s.at(
          p0,
          side * (0.54 + 0.54 * j + 0.29 * x),
          0.67 + 1.43 * rand(i + 3),
          0.91 + 0.67 * j + 0.52 * x
        );
        const w = s.mix(p0, end, out(v));
        w.y -= 1.39 * v * v;
        const k = gate(v, 0, 0.16) * (1 - gate(v, 0.43, 1));
        const fall = s.off(w, 0, -(0.52 + v) * (0.77 + x));
        s.line(w, fall, CODE, DIGITS, 0.203, 1.94 * k, 0.136, 0.61 * k, i);
        if (!s.low && s.left) {
          s.line(w, s.at(w, 0.28 * side, 0.021), JADE, EDGE, 0.142, 1.92 * k);
          if (s.left && v < 0.49 && j % 2 === 0) wick(s, p0, end, v * 2, STEEL, 0.166, 1.69, 0.38, THREAD);
          if (s.bits && k > 0.66) s.bit(fall, side * 0.43, -1.13, 0, CODE, i % 2 ? '1' : '0', 0.25, -6);
        }
      }
      break;
    }
    case 'fox': {
      for (let j = 0; j < s.count(9, 3) && s.left; j++) {
        const side = j % 2 ? -1 : 1,
          k = rand(j + 2),
          v = gate(t, 0.038 * k, 0.71 + 0.34 * k);
        const a = s.at(p, side * (1.07 + 1.48 * k), 0.69 + 0.84 * rand(j + 7), 2.42 * k);
        const b = s.flat(p, side * (0.84 + 1.17 * k), 0.12, 1.42 + 0.78 * k);
        const pearl = s.q(p, a, b, v);
        s.dot(pearl, j % 3 ? PEARL : MOON, 0.128 + 0.198 * k, 1.53 * wave(v), BEAD);
        if (s.left && v < 0.78)
          s.ribbon(p, a, b, v, max(0, v - 0.21), JADE, THREAD, 0.17, 1.22 * wave(v), s.count(2, 1));
      }
      break;
    }
    case 'veil': {
      for (let i = 0; i < s.count(10, 3) && s.left; i++) {
        const yaw = i * 2.41,
          v = gate(t, 0.009 * i, 0.53 + 0.29 * rand(i + 1));
        const start = s.at(p, 0.76 * cos(yaw), 0.87 * sin(yaw), 0.26);
        const end = s.at(p, 2.44 * cos(yaw), 1.81 * sin(yaw), 1.36);
        const b = s.mix(start, end, out(v));
        b.y -= 1.48 * v * v;
        if (b.y < 0.074) continue;
        const v2 = s.at(b, 0.24 * sin(yaw + v), -0.37 * cos(yaw + v), 0.061);
        s.line(b, v2, i % 3 ? BLUE : PEARL, EDGE, 0.218, 1.48 * (1 - v), 0.125, 1 - v);
        if (s.left) wick(s, b, start, v, BLUE, 0.15, 0.93, 0.47, THREAD);
      }
      break;
    }
    case 'ring': {
      s.face(s.d.yaw);
      drain(s, q);
      s.face(q.yaw);
      break;
    }
    case 'grove':
      return splinter(s, q);
    case 'city':
      return splinterlight(s, q);
    case 'foundry': {
      for (let j = 0; j < s.count(7, 3) && s.left; j++) {
        const side = j % 2 ? 1 : -1,
          v = gate(t, 0.03 * rand(j), 0.59 + 0.21 * rand(j + 4));
        const m = s.at(p, side * (0.87 + 1.47 * rand(j)), 0.84 + 1.37 * rand(j + 6), 0.92);
        const b = s.flat(p, side * (1.41 + 1.26 * rand(j)), 0.091, 2.3);
        const point = s.q(p, m, b, v),
          yaw = v * 8 + j;
        const edge = s.at(point, 0.38 * cos(yaw), 0.46 * sin(yaw), 0.11);
        s.line(point, edge, SAINT, EDGE, 0.237, wave(v) * 1.43, 0.141, 0.84 * wave(v), j);
        if (s.left) s.line(edge, s.at(point, -0.23, 0.16, 0.07), IRON, CHIP, 0.157, 1.18 * wave(v));
      }
      if (s.left) spall(s, p, t, IRON, FLAME, s.count(9, 2), 6.41, 4.5, 1.2, 16, 0.51);
      break;
    }
    case 'starless': {
      const k = gate(t, 0.01, 0.79);
      for (let j = 0; j < s.count(4, 2) && s.left; j++) {
        const left = j % 2 ? -1 : 1,
          high = j >= 2;
        const end = s.at(p, left * (high ? 1.58 : 2.26), high ? 1.94 : -0.82, 0.77 + 1.21 * rand(j));
        const b = s.at(p, left * 0.84, high ? 1.73 : -0.067, 1.46);
        s.ribbon(p, b, end, k, max(0, k - 0.51), j % 2 ? RED : VOID, RIFT, 0.288, 1.53 * wave(k), s.count(5, 1));
      }
      if (s.left)
        flakes(
          s,
          s.at(p, 0, 0.13, 0.53),
          gate(t, 0.27, 1.07),
          VOID,
          SHINE,
          s.count(9, 4),
          2.82,
          0.71,
          1.41,
          1.37,
          true
        );
    }
  }
}

// A hard bright entry and two broken ridges of accelerated air. The broad
// part of the slit stays on the far side of the victim.
function stab(s, q) {
  const p = q.p,
    t = q.age,
    end = q.move === 'fx-killDash';
  const k =
    (s.id === 'ring' || s.id === 'grove' || s.id === 'city') && !end
      ? 0.76 * (1 - gate(t, 0.031, 0.137))
      : 1 - gate(t, 0.041, 0.286);
  if (t < 0.37) {
    const target = s.at(p, 0, 0.15, (end ? 3.89 : 2.13) * out(t / 0.24) + 0.51);
    const shoulder = s.mix(q.to, p, 0.48);
    s.line(shoulder, target, STEEL, RUSH, 0.178, 1.64 * k, 0.089, 1.12 * k);
    if (s.left) s.dot(p, IVORY, 0.265, 1.61 * k, BEAD);
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const b = s.at(p, j * (0.39 + 0.64 * out(t / 0.32)), j * 0.34, 0.91);
      const x = s.at(p, j * 0.14, 0, 0.29);
      s.ribbon(
        x,
        b,
        target,
        0.41 + 0.53 * out(t / 0.24),
        max(0, t * 3.74),
        j === 1 ? IVORY : STEEL,
        THREAD,
        0.158,
        k * 1.09,
        s.count(3, 1),
        0.39
      );
    }
  }
  if (end && s.id === 'starless' && s.left && t < 0.76) {
    // Two trailing cuts detach from the same contact as the dash crosses.
    // Keep the centre empty as the contact slows to a standstill.
    const u = out(t / 0.54),
      z = gate(t, 0.018, 0.167) * (1 - gate(t, 0.24, 0.72));
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const point = s.at(p, j * (0.16 + 0.59 * u), 0.02 + 0.11 * j, 3.34 * u);
      const tail = s.at(p, j * (0.34 + 0.73 * u), j * (0.09 + 0.16 * u), 0.69 + 1.07 * u);
      s.line(point, tail, j < 0 ? IVORY : PEARL, EDGE, 0.209, 1.64 * z, 0.062, 0.42 * z, j + 2);
      if (s.left) s.line(tail, s.at(tail, 0.38 * j, 0.26 * j, -0.78), RED, CHIP, 0.173, 1.59 * z, 0.061, 0.42 * z);
    }
  }
  if (s.left) parted(s, q);
  if (s.left && !s.low && t < 0.47 && t > 0.11) spall(s, p, t - 0.11, IVORY, SHINE, 5, 5.51, 3.7, 0.71, 12, 0.41, 1.09);
}
function plunge(s, q) {
  if (!q.cascade && s.id === 'cinderwood' && q.style === 'plunge') return drive(s, q);
  const t = q.age,
    deep = q.crit,
    p = q.p;
  const x = s.c.pose.head;
  if (t < 0.44) {
    const k = 1 - gate(t, 0.093, 0.44);
    const high = s.off(p, 0, (deep ? 4.17 : 2.7) * k + 0.28);
    s.line(p, high, STEEL, RUSH, deep ? 0.47 : 0.35, k * 1.93, 0.092, 0.89 * k);
    if (s.left) s.dot(p, IVORY, 0.47, 2.16 * k, FLAME);
    // Only a Skyfall chain has hanging cuts collapsing into this entry.
    // Break the warm rim out of the cool centre in two long, falling fans.
    if (q.cascade && s.left && s.app.allows('gcd-skyfall')) {
      const v = out(t / 0.387),
        g = 1 - gate(t, 0.131, 0.417);
      for (let i = 0; i < s.count(8, 4) && s.left; i++) {
        const d = i % 2 ? -1 : 1,
          side = d * (1.41 + 2.41 * rand(i + 2)),
          along = (i % 4 < 2 ? -1 : 1) * (0.44 + 2.67 * rand(i + 9));
        const h = 0.26 + 1.42 * rand(i + 3);
        const a = s.at(p, side * v, h * v - 1.93 * v * v, along * v);
        const z = s.at(p, side * max(0, v - 0.39), h * v - 0.82 * v * v, along * max(0, v - 0.39));
        s.line(a, z, i % 3 ? IRON : IVORY, i % 2 ? EDGE : SHINE, 0.284, 1.69 * g, 0.096, 0.48 * g, i);
      }
    }
    if (s.left) spall(s, p, t, deep ? IRON : STEEL, SHINE, s.count(11, 3), 8.47, 5.61, 2.81, 18, 0.44, 1.47);
  }
  if (t > 0.061 && s.left) {
    const u = gate(t, 0.061, deep ? 0.93 : 0.61);
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const wing = j < 0 ? s.c.pose.hand : s.c.pose.off;
      const b = s.mix(x, wing, 0.89),
        mid = s.mix(x, wing, 0.51);
      mid.y += 0.96;
      mid.x += j * 0.63 * s.z;
      mid.z -= j * 0.63 * s.x;
      s.ribbon(
        x,
        mid,
        b,
        u,
        max(0, u - 0.42),
        deep ? IRON : MOON,
        deep ? FLAME : EDGE,
        deep ? 0.37 : 0.27,
        1.57 * wave(u),
        s.count(6, 2)
      );
    }
  }
  if (t > 0.21 && s.left && deep) flakes(s, x, gate(t, 0.21, 1.17), FIRE, CHIP, s.count(15, 4), 3.37, 0.92, 1.47, 1.34);
}

// The native flash and inversion play on a different clock from the
// camera hold. Keep the entry needle at contact. Open the returning
// cuts only as the print comes back. Their count is the live combo's.
function sheaf(s, q, b) {
  const p = q.p,
    t = q.age;
  if (t < 0.183 || t >= 1.13 || !s.left) return;
  const blows = min(7, max(1, q.count)),
    rank = blows > 5 ? 1 : blows > 3 ? 0.71 : 0.46;
  const u = sat((t - 0.183) / 0.91),
    g = gate(u, 0, 0.15) * (1 - gate(u, 0.49, 0.94));
  if (!s.left) return;
  const hot = b ? BLUE : IRON,
    rim = b ? MOON : IVORY;
  // One draw from shoulder to release. A short cold bevel travels
  // behind a much broader colored blade, over the remote half only.
  const start = s.at(p, 0, 0.046, 0.16);
  const tip = s.at(p, b ? -0.11 : 0.04, 0.21 + 0.19 * rank, 2.61 + 2.27 * rank);
  const shaft = s.mix(start, tip, out(u / 0.56));
  if (u > 0.041 && g > 0.06) {
    s.line(shaft, s.mix(start, tip, gate(u, 0.15, 0.87)), hot, RUSH, 0.393, 1.79 * g, 0.218, 0.46 * g, blows);
    if (s.left && !s.low) s.line(shaft, s.mix(start, shaft, 0.35), rim, EDGE, 0.197, 1.97 * g, 0.068, 0.24 * g);
  }
  // Propagate down an asymmetric comb. Adjacent blades are pitched
  // to read separately in profile too. Keep every point on low.
  const mid = (blows - 1) * 0.5;
  for (let i = 0; i < blows && s.left; i++) {
    const lane = (i - mid) / max(1, mid);
    const bias = abs(lane),
      dir = lane < 0 ? -1 : 1;
    const dt = t - 0.201 - (b ? 0.026 * i : 0.063 * bias + 0.022 * (i % 3)),
      v = sat(dt / (0.666 + 0.041 * (i % 4)));
    if (v <= 0 || v >= 1) continue;
    const intensity = gate(v, 0, 0.17) * (1 - gate(v, 0.51, 1));
    const lead = out(v / 0.87),
      trail = gate(v, 0.18, 0.97);
    const r = rand(i + 36),
      m = rand(i + 4);
    const reach = b
      ? blows === 1
        ? 1.91
        : (1.93 + 1.35 * rank) * lane + 0.58
      : (1.92 + 1.58 * rank) * lane * (0.85 + 0.41 * r);
    const rise = (i % 2 ? 1.13 : 0.07) + 0.37 * lane + 0.91 * rand(8 + i);
    const depth = 0.78 + (1.95 + 1.71 * rank) * (1 - 0.79 * bias) + 0.81 * m;
    const bend = b ? -1.94 - 0.56 * m + 0.47 * lane : dir * 0.84;
    const h = s.at(p, 0.17 * lane, 0.093, 0.46);
    const joint = s.at(h, reach * 0.43 + bend, (b ? 1.17 : 0.21) + rise * 0.68, b ? depth * 0.48 : depth * 0.7);
    const end = s.at(h, reach, rise - 0.82 * v * v, depth);
    const edge = s.q(h, joint, end, lead),
      stem = s.q(h, joint, end, trail);
    const split = s.q(h, joint, end, 0.63 * lead + 0.37 * trail);
    const width = (0.183 + 0.101 * m) * (1 - 0.41 * v);
    if (b) {
      // A parry of a blue sign bends back across the line. The five
      // narrow curves ripple in succession, turning from cold blue
      // to white where they hook. Keep the outer sweep even on one.
      const compact = blows >= 6;
      const n = s.low ? (blows < 3 ? 3 : blows <= 5 || i < 2 ? 2 : 1) : compact ? 3 : 5;
      s.ribbon(h, joint, end, trail, lead, BLUE, RAY, width * 1.09, 1.79 * intensity, n, 0.38, i);
      if (s.left && (!s.low || (blows <= 3 && i === 0))) {
        const light = s.q(h, joint, end, 0.63 * lead + 0.37 * trail);
        const thorn = s.at(light, -0.39 + 0.18 * m, 0.21 + 0.22 * r, 0.06);
        s.line(light, thorn, i % 2 ? MOON : BLUE, SHINE, 0.143, 1.71 * intensity, 0.057, 0.31 * intensity, i);
        if (!s.low && s.left) {
          s.line(
            light,
            s.q(h, joint, end, 0.91 * lead + 0.09 * trail),
            i % 2 ? STEEL : BLUE,
            EDGE,
            0.147,
            1.62 * intensity,
            0.064,
            0.42 * intensity,
            i
          );
          if (!compact && s.left && v > 0.33)
            s.line(
              edge,
              s.at(edge, 0.26 * r, 0.28, -0.21),
              BLUE,
              CHIP,
              0.19,
              1.91 * intensity,
              0.083,
              0.42 * intensity,
              i
            );
        }
      }
      continue;
    }
    const key = i % 2 ? IRON : GOLD;
    // The bright seam shifts toward the middle of the blade as the
    // point tears free. Preserve a sparse cellular edge on low.
    s.line(s.low ? stem : split, edge, key, THREAD, width, 1.85 * intensity, 0.044, 0.85 * intensity, i);
    if (s.left && !s.low)
      s.line(split, stem, key, i % 2 ? RUSH : EDGE, width, 1.75 * intensity, 0.103, 0.37 * intensity, i);
    if (s.left && (!s.low || i % 2 === 0)) {
      const barb = s.at(split, 0.108 * dir, 0.037, 0.03);
      s.line(barb, s.mix(edge, split, 0.17), rim, SHINE, width * 0.63, 1.79 * intensity, 0.047, 0.35 * intensity, i);
    }
    if (!s.low && s.left && v > 0.22) {
      const chip = s.at(edge, dir * (0.086 + 0.52 * v), 0.19 - 0.51 * v * v, 0.59 * v);
      s.line(
        chip,
        s.at(chip, -0.18 * dir, -0.09, -0.21),
        hot,
        CHIP,
        0.153,
        1.74 * intensity,
        0.091,
        0.72 * intensity,
        7 + i
      );
      if (s.left && i % 2 === 0)
        s.line(
          split,
          s.at(split, -0.46 * dir, 0.26, -0.31),
          key,
          CHIP,
          0.188,
          1.56 * intensity,
          0.072,
          0.36 * intensity,
          i
        );
    }
  }
  if (s.left && t > 0.44)
    flakes(
      s,
      s.flat(p, 0, 0.081, 1.56),
      gate(t, 0.44, 1.074),
      b ? STEEL : IRON,
      CHIP,
      s.count(9, 3),
      2.75,
      0.78,
      0.76,
      1.46
    );
}

// Track each real blow. Leave the central wound and the game's hold intact.
// Multi-hit accents face in the direction of the solved edge velocity.
function finalBlow(s, q) {
  const p = q.p,
    t = q.age,
    n = q.n,
    b = q.move === 'gcd-deathblowBlue',
    last = q.last;
  const hue = b ? BLUE : n % 2 ? STEEL : IRON;
  const v = gate(t, 0.018, last ? 0.69 : 0.24);
  if (t < (last ? 0.224 : 0.21)) {
    const h = (1 - v) * (last ? 1.66 : 1.1),
      w = last ? 0.236 : 0.146;
    if (!q.bare) {
      const unit = max(0.11, hypot(q.vx, q.vy, q.vz)),
        r = (last ? 1.51 : 0.88) / unit;
      const tip = s.off(p, q.vx * r, q.vy * r, q.vz * r);
      const tail = s.off(p, -q.vx * r * 0.54, -q.vy * r * 0.54, -q.vz * r * 0.54);
      s.line(p, tip, hue, EDGE, w, h, 0.094, 0.41 * h);
      if (s.left) s.line(p, tail, IVORY, SHINE, w * 0.87, h);
    }
    if (s.left && last)
      wick(s, s.at(p, 0, 0.15, 0.24), s.at(p, 0.06, 0.46, 3.25), v * 1.3, hue, 0.248, 1.56, 0.82, RUSH);
    if (s.left && n < 6 && !q.bare && !last) spall(s, p, t, hue, SHINE, s.count(6, 2), 5.62, 2.64, 1.22, 12, 0.24, h);
  }
  if (last) return sheaf(s, q, b);
  if (!s.left || t >= 0.322) return;
  const side = q.cut?.includes('rising') ? 1 : q.cut?.includes('falling') ? -1 : n % 2 ? 1 : -1;
  const tick = gate(t, 0.01, 0.313),
    push = out(tick / 0.82),
    fade = gate(tick, 0.16, 1);
  const edge = s.at(p, 0.29 * side, 0.096, 0.21);
  const knee = s.at(p, 1.17 * side, 0.73, 0.74);
  const point = s.at(p, (1.73 + 0.057 * n) * side, 0.73 * side + 0.16, 1.18);
  const f = wave(tick);
  s.ribbon(edge, knee, point, push, fade, hue, EDGE, 0.261, 1.89 * f, s.count(4, 2), 0.31);
  if (s.left && f > 0.18) {
    const hit = s.q(edge, knee, point, push);
    const after = s.at(hit, 0.18 * side, 0.11, 0.09);
    s.line(after, s.mix(hit, edge, 0.45), b ? MOON : IVORY, SHINE, 0.164, 1.51 * f, 0.062, 0.38 * f);
  }
}
function lastCut(s, q) {
  const p = q.p,
    t = q.age,
    v = gate(t, 0, 0.54);
  if (v < 1) {
    const side = q.vy > 0 ? 1 : -1;
    const k = 1 - gate(t, 0.042, 0.34);
    for (let j = -1; j < 2 && s.left; j += 2) {
      const dest = s.at(p, j * 2.96 * side, j * 1.68, 1.29);
      const knot = s.at(p, 1.23 * j * side, j * 1.26, 0.37);
      s.ribbon(p, knot, dest, out(v), v, IVORY, EDGE, 0.224, 1.42 * wave(v), s.count(5, 2));
    }
    if (s.left) s.dot(p, STEEL, 0.287, 1.82 * k, BEAD);
    spall(s, p, t, materials[s.id], CHIP, s.count(8, 3), 6.62, 2.41, 1.38, 12, 0.52, 1.26);
  }
}
function openGuard(s, q) {
  const p = q.p,
    t = q.age,
    k = gate(t, 0.006, 0.43);
  if (t < 0.16) catchLight(s, p, (t + 0.021) / 0.18, GOLD, 1.39);
  if (t < 0.214 && s.left) {
    // Small amber compression in the gap. The break scatters into the
    // air around the shoulder rather than hanging over the face.
    const v = 1 - gate(t, 0.028, 0.214),
      r = 0.31 + 0.43 * out(t / 0.214);
    s.heat(s.at(p, 0, 0.18), r, 1.15 * v, 'fire');
    if (s.left) s.dot(p, GOLD, r * 0.93, 1.58 * v, CHIP);
  }
  // Opposed plates buckle, break their symmetry and shed their corners.
  for (let i = 0; i < s.count(7, 3) && s.left && k < 1; i++) {
    const side = i % 2 ? -1 : 1,
      v = rand(i + 3);
    const root = s.at(
      p,
      side * (0.13 + k * (0.77 + 1.49 * v)),
      k * (v * 2.09 - 0.41) - 0.31 * k * k,
      0.63 * k * rand(i + 6)
    );
    const top = s.at(root, side * 0.41 * (1 - 0.69 * k), 0.39 * v, 0.17);
    s.line(root, top, i % 3 ? IRON : GOLD, EDGE, 0.188, 1.39 * wave(k), 0.116, 0.47 * wave(k), i);
    if (!s.low && s.left) s.line(top, s.at(root, 0.11, -0.23), IVORY, CHIP, 0.146, 1.11 * wave(k));
  }
  if (s.left) spall(s, p, t, IRON, CHIP, s.count(14, 4), 7.21, 4.27, 2.84, 15, 0.47, 1.28);
  if (s.left && t > 0.1) flakes(s, s.flat(p), (t - 0.1) / 0.48, STEEL, GRAIN, s.count(8, 2), 1.98, 0.81, 0.38, 0.96);
}
export function finisher(s, c, d, e) {
  for (let i = 0; i < e.contacts.n && s.left; i++) {
    const q = e.contacts.latest(i);
    if (!q.live) continue;
    const k = q.move;
    s.face(q.yaw);
    if (q.name === 'break') {
      if (s.app.allows('fx-break')) openGuard(s, q);
      continue;
    }
    if (!k || !s.app.allows(k)) continue;
    if (q.n) finalBlow(s, q);
    else if (k === 'gcd-plunge' || k === 'gcd-execute') plunge(s, q);
    else if (k === 'execute' || k === 'fx-killDash') stab(s, q);
    else if (k === 'fx-lastcut') lastCut(s, q);
  }
}
function drop(s, h) {
  const p = s.p,
    pl = p.pl,
    f = p.plungeAnim?.u ?? 0,
    pose = h.now;
  const phase = pl.phase,
    heavy = pl.exec,
    tone = heavy ? IRON : STEEL;
  s.face(p.yaw);
  if (phase === 1) {
    catchLight(s, pose.tip, f, IVORY, 1.46);
    for (let i = 0; i < s.count(6, 2) && s.left; i++) {
      const a = spin(i),
        source = s.polar(pose.body, a, 1.91, 1.13 * rand(5 + i));
      wick(s, source, pose.tip, gate(f, 0, 0.91), tone, 0.156, 1.21, 0.43, RUSH);
    }
  } else if (phase === 2) {
    if (s.id === 'cinderwood' && !p.flurry?.pending) return plummet(s, h, heavy, f);
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const root = s.at(pose.tip, 0.16 * j, 0.15),
        top = s.at(root, 0.64 * j, 1.94 + 2.17 * f, -0.17);
      s.bend(root, s.at(root, j * 0.54, 1.28), top, tone, RUSH, 0.26, 1.32, s.count(5, 1));
    }
    h.trail(s, IVORY, EDGE, 0.26, 1.52, 0.16, 5, 1, true);
  } else if (phase === 3) {
    const h = 1 - gate(f, 0.16, 0.81),
      w = heavy ? 0.294 : 0.18;
    s.line(pose.tip, pose.base, IVORY, SHINE, w, 1.42 * h);
  } else if (phase === 4) {
    h.trail(s, STEEL, EDGE, 0.171, 1.24 * wave(f), 0.194, 9, 1, true);
    if (s.left) h.trail(s, tone, CHIP, 0.118, 0.86 * wave(f), 0.12, 5, 0.63, true);
  } else if (phase === 5) heelDust(s, pose.body, f * 0.62, STEEL, 1.51, 1.09);
}
function fallen(s, h) {
  const p = s.p,
    v = p.stateT;
  if (v > 2.94 || !validNumber(v)) return;
  const body = h.now.body,
    point = s.at(body, 0, 0.71, -0.06);
  if (v < 0.64) {
    wick(s, h.now.tip, h.now.base, v / 0.61, JADE, 0.189, 1.36, 0.39);
    if (!p.deadDown) wick(s, point, s.flat(body), gate(v, 0.19, 0.59), STEEL, 0.181, 1.12);
  }
  const chest = bone(s.pt(), p.rig?.chest, body, 0.16);
  if (!p.deadDown) {
    // Match the game's own two contacts, including the first quiet knee.
    heelDust(s, body, v - 0.5, IRON, 1.32, 1.41);
    const t = v - 1.38;
    if (t >= 0 && t < 0.49) {
      const u = out(t / 0.49),
        k = 1 - gate(t, 0.047, 0.47);
      const p0 = s.flat(body, 0, 0.08, 0.6);
      for (let j = -1; j <= 1 && s.left; j += 2) {
        const a = s.at(p0, j * (0.22 + 0.94 * u), 0.12 * wave(u), 0.12 * u);
        const b = s.at(p0, j * (0.17 + 0.54 * u), 0.061, -0.36 * u);
        s.line(a, b, IVORY, CHIP, 0.294, 1.96 * k, 0.11, 0.56 * k);
        if (!s.low && s.left) {
          s.bend(a, s.at(a, j * 0.29, 0.22, 0.13), s.at(a, j * 0.47, 0.016, 0.14), STEEL, THREAD, 0.192, 1.67 * k, 3);
        }
      }
    }
  }
  // Cloth stitches pull loose at the shoulder, turning from jade to silver
  // as the game itself loses colour. A grounded death skips both impacts.
  const age = v - (p.deadDown ? 0.11 : 0.45);
  if (age <= 0) return;
  const u = sat(age / 1.04);
  if (u < 1 && s.left) {
    const a = s.at(chest, 0.31, 0.06, 0.11);
    const b = s.at(chest, 1.18, 0.66, -0.05);
    const c = s.at(chest, 0.38, 1.14 + u, -0.79 + 0.26 * u);
    s.ribbon(
      c,
      b,
      a,
      1 - gate(u, 0, 0.82),
      1 - gate(u, 0.26, 1),
      MOON,
      THREAD,
      0.203,
      1.94 * wave(u),
      s.count(5, 2),
      0.32,
      2
    );
  }
  // The upper scraps have already come free when the body hits. Their
  // trajectory curls diagonally away without following the chest down.
  const t = age / 2.39;
  for (let i = 0; i < s.count(17, 7) && s.left; i++) {
    const m = rand(i + 34),
      lane = rand(i + 5),
      seed = rand(i + 50);
    const u = sat((t - 0.42 * rand(3 + i)) / (0.26 + 0.32 * m));
    if (u <= 0 || u >= 1) continue;
    const f = out(u),
      side = (lane - 0.43) * (0.53 + 2.41 * f) - u * (0.85 + 0.76 * m);
    const a = s.at(chest, side, 0.09 + u * (1.38 + 1.66 * m), (seed - 0.49) * 2.67 * f + 0.44 * u);
    a.y = lerp(a.y, 0.48 + 2.91 * u + 0.81 * m, gate(u, 0.19, 0.74));
    const b = s.at(a, 0.15 * u, -0.14 - 0.09 * m, 0.065 * lane);
    s.line(
      a,
      b,
      i % 4 ? STEEL : JADE,
      i % 4 ? CHIP : THREAD,
      0.157 + 0.131 * seed,
      wave(u) * 1.76,
      0.083,
      0.51 * wave(u),
      i
    );
  }
}
export function execution(s, c, d, e) {
  const p = s.p,
    h = s.hero,
    k = h.key,
    f = h.now;
  if (!k || !s.app.allows(k)) return;
  s.face(p.yaw);
  if (k === 'fx-death') return fallen(s, h);
  if (k === 'gcd-plunge' || k === 'gcd-execute') return drop(s, h);
  const dash = k === 'fx-killDash',
    execute = k === 'execute' || dash;
  const n = p.db?.i ?? 0,
    last = !execute && p.db?.n === n + 1;
  const tone = execute ? IVORY : k === 'gcd-deathblowBlue' ? MOON : n % 2 ? IRON : STEEL;
  const a = p.atk,
    r = a?.def;
  if (!r || !h.drawn) return;
  const u = gate(a.t, 0, max(0.042, r.windup || 0)),
    v = h.at;
  const push = gate(v, -0.126, 0.021) * (1 - gate(v, 0.033, (r.active ?? 0.08) + 0.12));
  if (v < 0) {
    wick(s, f.base, f.tip, u, tone, 0.156, 1.29, 0.61);
    if (last && s.left) catchLight(s, f.tip, gate(u, 0.27, 0.91), tone, 0.91);
  }
  if (push < 0.03) return;
  if (s.left) s.line(f.tip, f.base, tone, EDGE, execute ? 0.249 : 0.182, push * 1.41, 0.075, 0.36 * push);
  if (s.left)
    h.trail(
      s,
      tone,
      execute ? RUSH : EDGE,
      execute ? 0.241 : 0.203,
      push * 1.26,
      last ? 0.143 : 0.102,
      s.count(7, 3),
      1
    );
  if (dash && s.left) {
    const v = s.at(f.body, 0, 0.71, -1.74);
    for (let i = -1; i < 2 && s.left; i += 2) {
      const a = s.at(f.body, 0.29 * i, 0.77);
      s.line(a, s.at(v, i * 0.51), STEEL, RUSH, 0.183, push);
    }
  }
}
