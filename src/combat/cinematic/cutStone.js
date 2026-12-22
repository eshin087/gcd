import { sin, cos, abs, min, max, floor, wave, gate, sat, out, rand, fract } from './pen.js';
import {
  CARRY,
  CONTACT,
  SHINE,
  RUSH,
  EDGE,
  GRAIN,
  THREAD,
  CHIP,
  MIST,
  GOLD,
  PEARL,
  IVORY,
  STEEL,
  IRON,
} from './strokes.js';
import { spall } from './motion.js';

// The carry mesh is a small cut from the paving, never the full paving
// radius. Sample its six real corners before the bevel and surface noise.
// Turn them with the live pivot. One ridge keeps flashing as the opposite
// edge rolls out of sight. No camera-facing reticle.
const xs = [],
  zs = [];
for (let i = 0; i < 6; i++) {
  const a = (i * 6.283) / 6 + sin(i * 2.3) * 0.35,
    r = 0.42 * (0.8 + 0.25 * abs(sin(i * 1.7 + 0.4)));
  xs.push(cos(a) * r);
  zs.push(sin(a) * r);
}
function ridge(s, b, i, top = true) {
  const v = s.pt(xs[i], top ? 0.207 : 0.009, zs[i]);
  if (b.pivot) v.applyQuaternion(b.pivot.quaternion);
  return s.off(v, b.px, max(0, b.py), b.pz);
}
function rock(q) {
  return (
    q.source?.kind === 'tile' &&
    (!q.move || q.move === 'tileKick' || q.move === 'stoneStorm' || q.move === 'ringBreaker')
  );
}
export function goldRim(s, q) {
  if (!rock(q)) return false;
  const b = q.source,
    shot = q.state === 4,
    air = s.d.terrain;
  let dim = shot && b.blast <= 0.31,
    heavy = false,
    charge = 0;
  if (shot) {
    for (const f of air.fly) {
      if (f.live && f.piece === b) {
        heavy = f.knockdown;
        dim = dim || f.quiet;
        break;
      }
    }
  } else if (q.move === 'stoneStorm') {
    const storm = air.storm,
      c = s.app.course;
    for (const h of storm.hold)
      if (h.piece === b) {
        heavy = h.slot < 0;
        charge = heavy
          ? c.i > 0
            ? gate(c.u, 0.36, 0.99)
            : 0
          : h.at >= 0
            ? gate(storm.t - h.at, -0.235, 0.0)
            : h.slot === 0
              ? gate(c.u, 0.72, 0.97)
              : 0;
        break;
      }
  }
  q.charged = heavy;
  q.dull = dim;
  q.pulse = charge;
  q.hot = dim
    ? 0.52
    : q.move === 'ringBreaker'
      ? 1.06
      : shot
        ? heavy
          ? 2.24
          : q.move
            ? 1.91
            : 1.48
        : 1.17 + 0.67 * charge;
  const light = q.hot;
  const a = ridge(s, b, 0),
    corner = ridge(s, b, 1),
    z = ridge(s, b, 3, false);
  const r = dim ? 0.18 : shot ? (heavy ? 0.326 : 0.254) : 0.191 + 0.044 * charge;
  s.line(
    a,
    corner,
    heavy ? PEARL : !q.move ? IVORY : GOLD,
    shot ? CONTACT + CARRY : CONTACT,
    r,
    light,
    r * 0.87,
    0.94 * light,
    q.id
  );
  if (!s.left || dim || q.move === 'ringBreaker' || (s.low && !shot && q.move === 'stoneStorm')) return true;
  s.line(
    z,
    ridge(s, b, 4, false),
    heavy ? GOLD : IVORY,
    shot ? CONTACT + CARRY : CONTACT,
    r,
    0.97 * light,
    r * 0.76,
    0.82 * light,
    q.id
  );
  return true;
}

// The wake flares at both edges and blows off as sand. Sample the true
// ballistic arc at fixed ages so the stream has the same length at 30,
// 60 and 120 Hz. The last centre and pivot keep the nose on the rock.
import { BREAK } from '../../world/breakTuning.js';
function rockTail(s, b, t, side, y) {
  return s.pt(
    b.px - b.vx * t + side * s.z,
    max(0.09, b.py - b.vy * t - 0.5 * BREAK.thrown.gravity * t * t + 0.133 + y),
    b.pz - b.vz * t - side * s.x
  );
}
export function fringe(s, q) {
  if (!rock(q)) return false;
  if (q.dull || q.move === 'ringBreaker') return true;
  const b = q.source,
    shot = q.state === 4,
    p = q.p,
    h = q.hot,
    heavy = q.charged;
  if (shot) s.axis(b.dx, b.dz);
  if (shot && b.t > 0.002) {
    const span = min(b.t, heavy ? 0.231 : q.move ? 0.172 : 0.13);
    // Two burning shoulders, one always a shorter, cooler echo.
    for (let i = 0; i < 2 && s.left; i++) {
      const side = i ? 1 : -1,
        t = span * (i ? 0.67 : 1),
        r = heavy ? 0.36 : i ? 0.227 : 0.293;
      const a = s.at(p, 0.32 * side, 0.025);
      const m = rockTail(s, b, t * 0.51, side * (r + 0.34), 0.255 * sin(b.ang * 2.15 + side));
      const end = rockTail(s, b, t, (heavy ? 0.89 : 0.67) * side, 0.26 * side);
      s.bend(
        a,
        m,
        end,
        heavy && i ? PEARL : i ? IVORY : GOLD,
        CARRY + (i ? EDGE : RUSH),
        r,
        h * (i ? 0.89 : 1),
        s.count(4, s.left > 4 ? 2 : 1),
        0.16,
        0.16,
        q.id + i
      );
    }
    if (s.left && s.bits && s.tick) {
      const k = sin(b.t * 29 + q.id);
      const sand = rockTail(s, b, span * 0.72, k * 0.44, 0.139);
      s.bit(
        sand,
        b.vx * 0.14 + k * s.z,
        0.31 - k,
        b.vz * 0.14 - k * s.x,
        heavy ? PEARL : IRON,
        k > 0 ? '-' : '.',
        0.262,
        -9
      );
    }
    if (heavy) {
      const turn = b.ang * 2.23;
      for (let j = -1; j <= 1 && s.left; j += 2) {
        const a = s.at(p, 0.31 * cos(turn) * j, 0.31 * sin(turn) * j);
        const m = rockTail(s, b, span * 0.48, j * 1.92 * sin(turn), j * 1.92 * cos(turn));
        const end = rockTail(s, b, span, -j * 1.07 * cos(turn), -j * 1.07 * sin(turn));
        s.bend(a, m, end, j === 1 ? PEARL : GOLD, SHINE + CARRY, 0.257, 1.81, s.count(6, 2), 0.29, 0.51, j);
        // The falling mass combs out the illuminated side of the sand.
        if (!s.low && s.left) {
          const near = s.q(a, m, end, 0.43);
          const edge = s.at(near, j * 0.33, 0.17 * sin(turn + j), -0.2);
          s.fork(near, edge, IVORY, 0.182, 1.37, 3, 0.29, q.id + j + floor(11 * b.t), CHIP);
        }
      }
    }
  }
  if (!s.low && s.left) {
    const v = shot ? b.t : q.age;
    for (let n = 0; n < 2 && s.left; n++) {
      const i = n ? 3 : 0,
        a = ridge(s, b, i + 1, !n);
      const tip = ridge(s, b, i + 2, !n);
      s.line(a, tip, n ? GOLD : heavy ? PEARL : STEEL, CONTACT, 0.191, h, 0.12, 0.59 * h, q.id);
      if (s.left) s.line(n ? ridge(s, b, 0) : ridge(s, b, 3, false), tip, IRON, EDGE, 0.145, 0.75 * h, 0.105, 0.52 * h);
    }
    if (shot) {
      for (let n = 0; n < 5 && s.left; n++) {
        const i = q.id + n,
          j = fract(v * 3.86 + rand(i)),
          span = j * min(v, 0.196);
        const k = (n & 1 ? 1 : -1) * (0.21 + rand(i + 3) * (0.24 + 0.45 * j)),
          tilt = rand(i + 21) - 0.45;
        const u = rockTail(s, b, span, k, tilt);
        const r = rockTail(s, b, min(v, span + 0.044), k * 1.12, tilt + 0.137);
        s.line(u, r, n % 3 ? IRON : IVORY, CHIP, 0.188, h * (1 - j * 0.86), 0.061, 0.46 * (1 - j), i);
      }
    } else {
      // Loose grains fall back as the piece rises.
      const k = gate(p.y, 0.19, 0.73);
      for (let i = 0; i < 3 && s.left; i++) {
        const u = fract(v * 2.44 + rand(q.id + i)),
          m = ridge(s, b, 2 * i, false);
        const tail = s.off(m, 0.23 * u * sin(i * 11), -0.91 * u * u, 0.18 * u * cos(i * 9));
        if (tail.y > 0.11) s.line(tail, s.off(tail, 0, 0.17 * u), IRON, CHIP, 0.177, h * k * wave(u), 0.068, 0.24, i);
      }
    }
  }
  return true;
}

// When the slab actually fractures, the two rims peel in different
// directions. Angular splinters cartwheel out of the moving front.
// The hit on gcd is independent and measured at his chest on that tick.
export function scatterRock(s, q, material) {
  if (!s.left) return;
  const h = q.age,
    f = 1 - gate(h, 0.061, 0.556),
    heavy = q.b === 2;
  const scale = heavy ? 1.49 : q.tag ? 1 : 0.81,
    quiet = q.b === 1 ? 0.44 : 1;
  const gain = f * quiet;
  const thin = gate(h, 0.05, 0.43),
    u = out((h + 0.025) / 0.365),
    r = wave((h + 0.031) / 0.39);
  const tone = heavy ? PEARL : !q.tag ? IRON : GOLD;
  s.axis(q.vx, q.vz);
  if (q.c && h < 0.26 && s.app.responds('fx-ascTile')) {
    const t = out((h + 0.03) / 0.271),
      m = 1 - gate(h, 0.037, 0.234);
    for (let i = -1; i <= 1 && s.left; i += 2) {
      const base = s.at(q.to, i * 0.219, -0.15, 0.03);
      const shoulder = s.at(q.to, i * (0.32 + t * 0.36), 0.25 + t * 0.63, 0.73 * t);
      const end = s.at(q.to, i * (0.51 + 0.36 * t), 0.13 + 0.52 * t, 0.64 + 1.34 * t);
      s.ribbon(
        base,
        shoulder,
        end,
        t * t * 0.74,
        1,
        i === 1 ? STEEL : IVORY,
        CHIP,
        0.282,
        m * 1.77,
        s.count(4, 2),
        0.27,
        i + 3
      );
    }
  }
  if (!material) return;
  // The great stone skids along one fault and throws an uneven train of
  // wedges up from the lip. Each chip spins about its own falling centre.
  if (heavy && h < 0.51) {
    const strike = s.at(q.p, -0.11, 0.021, -0.14);
    const crack = s.at(q.p, -u * 2.85, 0.014, -0.46 * u);
    const k = 1 - gate(h, 0.069, 0.27);
    s.fork(s.mix(strike, crack, thin * 0.67), crack, GOLD, 0.207, k * 1.79, s.count(5, 1), 0.523, 11, SHINE);
    if (!s.low && s.left) {
      const edge = s.at(crack, 0.14, 0.53 * r, -0.35);
      s.line(edge, s.mix(q.p, crack, 0.53 + 0.27 * thin), IRON, MIST, 0.577, 1.71 * k, 0.32, 0.55 * k, 5);
    }
    for (let j = 0; j < s.count(7, 3) && s.left; j++) {
      const sign = j === 1 || j === 4 ? -1 : 1;
      const delay = j * 0.009,
        m = rand(q.id * 7 + j);
      const age = h - delay;
      if (age < 0) continue;
      const d = (j === 0 ? 1.15 : j === 1 ? 1.6 : 0.73 + m) * sign;
      const up = j === 0 ? 13.7 : j === 1 ? 6.1 : 6.8 + 5.11 * m;
      const y = age * (up - age * 24);
      if (y < -0.03) continue;
      const slip = out(age / 0.611),
        v = sat(age / 0.46);
      const center = s.at(q.p, d * (0.19 + 1.13 * slip), y, -(0.46 + 1.98 * m) * slip);
      const a = age * (7.71 + 3 * m) + j * 1.31;
      const w = j === 0 ? 0.48 : j === 1 ? 0.36 : 0.276;
      const tip = s.at(center, cos(a) * w, sin(a) * w, -0.63 * w);
      const tail = s.at(center, -cos(a) * w, -sin(a) * w, 0.63 * w);
      s.line(
        tip,
        tail,
        j === 0 ? PEARL : j % 2 ? GOLD : IVORY,
        j === 0 ? SHINE : CHIP,
        w * 0.72,
        2.11 * f,
        w * 0.33,
        1.21 * f,
        j
      );
      if (!s.low && s.left) {
        const other = s.at(center, -w * sin(a), w * cos(a), -0.17);
        s.line(tip, other, IRON, CHIP, w * 0.51, 1.58 * f, 0.087, 0.65 * f, j + 4);
        if (j < 2 && s.left && y > 0.21) {
          const root = s.mix(strike, center, thin * 0.81);
          s.line(tail, root, j ? GOLD : PEARL, THREAD, w * 0.48, 1.94 * (1 - v), 0.103, 0.51 * (1 - v), 9 + j);
        }
      }
    }
  }
  for (let j = 0; j < 2 && s.left; j++) {
    const side = j ? -1 : 1,
      k = side * scale * (j ? 0.81 : 1.13),
      v = rand(q.id + j);
    const a = s.at(q.p, k * (0.21 + 0.48 * u), 0.14 * r, 0.22 * u);
    const peak = s.at(q.p, k * (0.23 + 0.91 * u), scale * r * (0.57 + 0.64 * v), (0.53 + 0.73 * j) * u * scale);
    const end = s.at(q.p, k * (0.52 + 1.17 * u), 0.24 * r, scale * (0.9 + 0.4 * v + 0.5 * j) * u);
    const top = s.mix(peak, a, thin * 0.57);
    s.line(
      top,
      s.mix(a, peak, 0.16 + 0.59 * thin),
      j ? GOLD : tone,
      SHINE,
      0.239 * scale,
      gain * 1.78,
      0.193 * scale,
      gain * 0.88,
      q.id + j
    );
    if (s.left)
      s.line(top, s.mix(end, peak, 0.16 + 0.41 * thin), IVORY, CHIP, 0.284 * scale, gain * 1.74, 0.099, gain * 0.42, j);
    if (!s.low && s.left) {
      const base = s.flat(q.p, k * 0.21, 0.121, -0.14 * u);
      const fan = s.flat(end, k * u * (0.13 + 0.43 * v), 0.131, (-0.41 + 0.91 * j) * u);
      s.fork(s.mix(base, fan, 0.59 * thin), fan, tone, 0.148, gain * 1.29 * (1 - thin), 4, 0.492, q.id + j, SHINE);
      if (s.left) s.line(s.mix(end, peak, 0.25), fan, IRON, MIST, 0.53 * scale, gain * 0.92, 0.47, 0.34 * gain, j);
    }
  }
  if (!s.left) return;
  spall(s, q.p, h, tone, CHIP, s.count(12, 3), 7.51 * scale, 5.67 * scale, 1.94, 21, 0.5, 1.88 * quiet, q.id);
  if (!s.low && s.left) spall(s, q.p, h - 0.041, STEEL, SHINE, 8, 5.11, 3.17, 1.37, 18, 0.37, 1.42 * quiet, q.id + 39);
}
