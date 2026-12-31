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

// Wen Yao. A pearl is a point of unchanging light between opposing crescents.
// The same moon splits into three in flight and nine at the spirit's jaw.
export function nacre(s, p, u, w, large, throttle = 1) {
  if (!(u > 0 && ok(p))) return;
  const n = s.count(large ? 3 : 2, 2),
    m = s.count(large ? 8 : 6, 3);
  const grow = (0.28 + 0.72 * gate(u, 0, 0.88)) * (1 - 0.23 * gate(u, 0.82, 1));
  const pulse = (0.41 + 0.73 * u) * throttle;
  for (let i = 0; i < n; i++) {
    const tilt = i === 1 ? -0.98 : i === 2 ? 0.12 : 0.9;
    const k = w * grow * (0.97 + 0.21 * sin(i * 7 + u * 5));
    const lean = i % 2 ? -1 : 1;
    let v = null;
    for (let j = 0; j <= m && s.left; j++) {
      const q = j / m,
        a = (s.now * 2.57 + 4.13 * q) * (i === 2 ? -1 : 1) + i * 2.16;
      const y = k * sin(a) * sin(tilt);
      const z = k * sin(a) * cos(tilt);
      const b = s.at(p, k * cos(a), y, z);
      if (j) {
        const h = 0.28 + 0.85 * wave(q * 0.88 + 0.06);
        s.line(
          v,
          b,
          i === 0 ? PEARL : i === 1 ? JADE : MOON,
          i === 2 ? EDGE : THREAD,
          0.095 + 0.096 * h,
          pulse * h * 1.26,
          0.113,
          h * pulse,
          j
        );
      }
      v = b;
    }
    if (s.bits && u > 0.51)
      s.bit(v, s.z * lean * 0.65, 0.57, -s.x * lean * 0.65, i === 1 ? JADE : MOON, "'", 0.28, -1.4);
  }
  if (u > 0.34 && s.left) {
    s.dot(p, PEARL, 0.29 + 0.28 * grow, pulse * 1.96, BEAD);
    if (large && !s.low) {
      const x = w * grow * 0.74;
      s.line(s.at(p, -x), s.at(p, x), IVORY, SHINE, 0.106, pulse * 1.46, 0.085, pulse * 0.79);
    }
  }
}
function crescent(s, c, d) {
  if (c.feint || !c.act) {
    if (c.feint) follow(s, c, 'off', JADE, THREAD, 0.117, 0.88, 0.14);
    return;
  }
  if (d.pearl?.charging && c.form) {
    const p = d.palmPoint(s.pt());
    const rain = c.name === 'pearlRain',
      u = d.pearl.u;
    nacre(s, p, u, rain ? 0.81 : 0.97, false);
    // Reflected moons spiral away from the pearl before the bat.
    if (rain) {
      for (let i = -1; i < 2; i += 2) {
        const k = gate(u, 0.35, 1);
        const end = s.at(p, i * k * 1.06, 0.27 * sin(u * 5), -0.49 * k);
        s.bend(end, s.at(p, i * 0.71, 0.74), p, JADE, THREAD, 0.18, k * 1.27, s.count(4, 1));
      }
    } else {
      const army = d.clones,
        from = s.pt();
      if (army)
        for (let i = 0; i < army.list.length && s.left >= 2; i++) {
          if (!army.chestPoint(i, from)) continue;
          const m = s.at(s.mix(from, p, 0.64), 0.19, 0.58);
          const v = fract(2.21 * s.now + i * 0.57);
          s.ribbon(from, m, p, v, v - 0.19, PEARL, EDGE, 0.162, 1.38 * wave(v), s.count(3, 1), 0.13, i);
        }
    }
  } else if (c.after >= 0 && c.after < 0.237) {
    follow(s, c, 'off', PEARL, SHINE, 0.183, 1.34 * (1 - c.after / 0.237), 0.154);
  }
}
function swallow(s, c, d) {
  if (!c.form) return;
  const hand = d._hs?.[0];
  if (!ok(hand)) return;
  const u = c.u,
    p = s.off(hand, 0, 0.6 + 0.9 * u, 0);
  nacre(s, p, u, 1.6, true, 1.23);
  // When his selves close in, the corona pulls in, then drops with him.
  if (u < 0.84) {
    const n = s.count(6, 2);
    for (let j = 0; j < n && s.left; j++) {
      const a = (j * tau) / n + c.yaw0;
      const low = s.polar(c.enter.base, a, 1.54 + 0.8 * rand(j), 0.16);
      const mid = s.polar(c.enter.base, a + 0.82, 2.11, p.y * 0.83);
      const k = fract(u * 1.94 + j * 0.3819),
        h = wave(k) * 1.32;
      s.ribbon(low, mid, p, k, k - 0.215, JADE, FLAME, 0.228, h, s.count(2, 1), 0.19, j);
    }
  } else if (!s.low) {
    for (let j = -1; j <= 1; j += 2) {
      const q = s.at(p, j * 0.44);
      s.bend(q, s.at(q, j * 0.57, 1.43), s.at(q, j * 0.19, 2.32, -0.68), PEARL, THREAD, 0.172, 1.19, 4);
    }
  }
}
function breakMoon(s, q, room) {
  const p = q.p,
    t = q.age,
    u = t / 0.84;
  const large = q.name === 'greatPearl',
    rain = q.name === 'pearlRain';
  const k = 1 - gate(u, 0.14, 0.91);
  if (!k || !room) return;
  const r = q.a * (large ? 1 : 0.96);
  const n = min(large ? 9 : rain ? 4 : 6, max(1, floor(room / (s.low ? 2 : 4))));
  const span = out(t * (large ? 4 : 6.7));
  for (let i = 0; i < n && s.left; i++) {
    const a = (i * tau) / n + 0.24 + (i % 2 ? 0.19 : 0),
      b = rand(9 + i);
    const l = span * r * (0.69 + 0.29 * b),
      rise = wave(u) * (0.49 + b) * (large ? 1.49 : rain ? 0.68 : 1.02);
    const head = s.polar(p, a, l, rise + 0.07);
    const at = s.polar(p, a - 0.5, l * 0.79, 0.28 * rise);
    const end = s.polar(p, a - 0.71, l * 0.37, 0.02);
    const m = large ? JADE : i % 2 ? JADE : PEARL;
    s.bend(head, at, end, m, EDGE, large ? 0.249 : 0.176, k * 1.69, s.count(2, 1), 0.16, 0.21, i);
    if (s.left && room >= n * 2) {
      const a1 = s.polar(head, a + 0.97, 0.33 * span, 0.57 * wave(u));
      const a2 = s.polar(head, a + 1.64, 0.69 * span, 0.97 * wave(u));
      s.bend(head, a1, a2, i % 2 ? PEARL : MOON, THREAD, 0.137, k * 1.28, s.count(2, 1), 0.23, 0.22, i);
    }
    if (t > 0.07 && t < 0.16 && i % 2 === 0) shed(s, head, PEARL, "'", 1.46, 1.51, i, -7);
  }
}
function fly(s, q, u, out) {
  out.x = q.x0 + (q.tx - q.x0) * u;
  out.z = q.z0 + (q.tz - q.z0) * u;
  out.y = q.y0 * (1 - u) + 0.9 * u + 2.2 * u * (1 - u);
  return out;
}
export function pearls(s, c, d, e) {
  const p = d.pearl;
  // The actual live flag includes the last frames *after* the warning.
  // Never depend on the existence of a charge action or a flash.
  if (p?.flying && !p.quiet && s.app.allows(p.attack)) {
    // The hazardous silhouettes get first claim on the existing heat pass,
    // including hot cells under the red cue. Keep this independent of orbit view.
    for (let j = 0; j < p.n && s.left; j++) {
      const q = p.shots[j];
      if (q.live) s.heat(q, p.flashed ? 0.677 : 0.763, 2.14, 'steel');
    }
    for (let j = 0; j < p.n && s.left; j++) {
      const q = p.shots[j];
      if (!q.live) continue;
      const here = s.pt(q.x, q.y, q.z),
        u = sat(q.t / q.T);
      const l = hypot(q.tx - q.x0, q.tz - q.z0);
      s.axis(q.tx - q.x0, q.tz - q.z0);
      const age = min(0.27, 2.31 / max(1, l)),
        f = gate(u, 0, 0.16);
      const b = fly(s, q, max(0, u - age * 0.54), s.pt());
      const tail = fly(s, q, max(0, u - age), s.pt());
      let room = floor(s.left / max(1, p.n - j));
      const n = min(s.low ? 1 : 4, max(0, room - 1));
      for (let i = 0; i < n; i++) {
        const v = (i + 0.54) / n;
        const w = fly(s, q, max(0, u - v * age * (p.flashed ? 0.55 : 0.83)), s.pt());
        s.heat(w, 0.63 - v * 0.28, 1.63 - 0.94 * v, 'void');
      }
      room -= n;
      if (room < 1) continue;
      s.line(here, b, PEARL, RAY, 0.295, 1.93, 0.118, 1.09);
      if (room >= 2) s.line(b, tail, JADE, FLAME, 0.195, 1.27, 0.061, 0.21);
      if (room >= 3) {
        const a = s.at(here, 0.18 * (j % 2 ? 1 : -1), 0.13);
        s.line(a, s.at(b, 0.18 * (j % 2 ? 1 : -1), 0.06), IVORY, THREAD, 0.169, 1.42);
      }
      if (room >= 7) {
        const turn = j % 2 ? -1 : 1;
        for (let i = -1; i <= 1; i += 2) {
          const a = s.at(here, i * 0.21, 0.07);
          const t = s.at(tail, i * 0.25, 0.27 * i * turn);
          s.bend(
            a,
            s.at(b, i * 0.69, 0.3 * i * turn),
            t,
            i === 1 ? MOON : JADE,
            THREAD,
            0.159,
            1.37 * f,
            2,
            0.18,
            0.37,
            j
          );
        }
        if (room >= 8 && s.left) s.dot(here, PEARL, 0.354, 1.9, BEAD, j);
        if (room > 9) s.line(s.at(here, -0.31, 0.11), s.at(here, 0.31, 0.11), MOON, SHINE, 0.137, 1.67);
      }
      if (f > 0.7) s.bit(b, -s.x * 0.8, 0.94, -s.z * 0.8, PEARL, "'", 0.18, -8);
    }
  }
  for (const q of e.shards.list) {
    if (q.live && s.left && s.app.allows(q.name)) breakMoon(s, q, q.name === 'pearlRain' ? s.count(12, 3) : s.left);
  }
}
function verdict(s, c, d) {
  const h = d.howl,
    B = h?.B,
    P = h?.spirit.P;
  if (!P || P.k <= 0.01 || !c.act || c.feint) return;
  const jaw = P.jaw;
  if (!ok(jaw)) return;
  const k = P.k,
    charge = gate(c.u, 0.38, 0.94);
  const ends = s.count(9, 3);
  for (let i = 0; i < ends && s.left; i++) {
    const id = s.low ? i * 3 + 1 : i,
      path = P.tails[id];
    const z = path.length - 1,
      a = path[z],
      b = path[z - 1];
    if (!ok(a) || !ok(b)) continue;
    const u = fract(s.now * 0.93 + i * 0.236),
      f = s.mix(b, a, u);
    const from = s.mix(f, a, 0.34);
    const gain = wave(u) * k * (B.on ? 1.08 : 1.36);
    s.line(from, s.polar(from, id, 0.37, 0.54 + u * 0.61), IRON, FLAME, 0.316, gain, 0.116, 0.13 * gain, i);
    if (!s.low) s.line(f, b, GOLD, EDGE, 0.244, gain * 0.74);
    if (i % 3 === 0 && gain > 0.61) s.bit(f, 0.7, 1.13, 0.3, IRON, "'", 0.31, -0.8);
  }
  if (B.on) {
    if (h.held.on || h.held.waits) return; // (on the hero's blade: drawn there, combat/shotcut)
    s.axis(B.dx, B.dz);
    const k = B.k,
      drop = s.pt(B.ox + B.dx * B.len, 0.18, B.oz + B.dz * B.len);
    // The strands stay outside the hot cylinder. Shortening the far
    // segments keeps the escape channel visible during the sweep.
    for (let i = -1; i <= 1; i += 2) {
      const a = s.at(jaw, i * 0.61, 0.31),
        b = s.at(s.mix(jaw, drop, 0.27), i * B.w * 0.91, -0.39);
      const k0 = s.at(s.mix(a, b, 0.43), i * 0.72, 0.37);
      s.bend(a, k0, b, IRON, FLAME, 0.47, k * 1.43, s.count(4, 2));
      if (!s.low) {
        const m = s.at(s.mix(jaw, drop, 0.61), i * B.w * 0.82, -0.11);
        const x = fract(s.now * 2.44 + i * 0.3);
        s.ribbon(b, s.at(s.mix(b, m, 0.52), i * 0.3, 0.42), m, x, x - 0.31, GOLD, THREAD, 0.219, 1.41 * k, 3, 0.14, i);
      }
      if (s.left)
        s.line(
          s.at(P.eye[i > 0 ? 1 : 0], 0, 0.1),
          s.at(P.eye[i > 0 ? 1 : 0], i * 0.43, 0.32),
          GOLD,
          SHINE,
          0.161,
          1.72 * k
        );
    }
  } else if (c.form && charge > 0) {
    // Dark sun stays black. Tattered arcs die into it from both cheeks.
    for (let i = 0; i < s.count(4, 2); i++) {
      const a = s.polar(jaw, i * PI * 0.5 + s.now, 1.51 + 0.83 * charge, 0.85);
      const m = s.polar(jaw, i * PI * 0.5 + s.now + 1, 1.74, 1.16);
      const u = fract(1.31 * s.now + i * 0.248);
      s.ribbon(
        a,
        m,
        jaw,
        u,
        u - 0.63,
        i % 2 ? IRON : GOLD,
        FLAME,
        0.32,
        1.56 * charge * wave(u),
        s.count(5, 3),
        0.28,
        i
      );
    }
  } else if (!c.form && k > 0.05) {
    drawIn(s, jaw, 1 - k, IRON, FLAME, -1.41, 2.22, s.count(9, 4), k, s.now);
  }
}
export const fox = { foxPearl: crescent, greatPearl: swallow, pearlRain: crescent, foxVerdict: verdict };
