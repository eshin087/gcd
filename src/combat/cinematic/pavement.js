import { sin, cos, min, max, rand, out, gate, sat, wave, fract } from './pen.js';
import {
  CARRY,
  GOLD,
  PEARL,
  IVORY,
  IRON,
  STEEL,
  EDGE,
  CHIP,
  MIST,
  THREAD,
  SHINE,
  GRAIN,
  RUSH,
  CONTACT,
} from './strokes.js';
import { spall, follow, splitGround } from './motion.js';
import { footfall } from './trace.js';
import { scatterRock } from './cutStone.js';

function tileKick(s, c, d, e) {
  const p = c.pose,
    t = c.after,
    K = d.terrain.kick;
  if (c.form && K.up && K.piece?.state === 3) {
    const b = K.piece,
      a = s.pt(b.px, b.py + 0.11, b.pz),
      o = s.pt(K.x0, 0.122, K.z0);
    const stamp = p.foot.distanceToSquared(o) < p.other.distanceToSquared(o) ? p.foot : p.other;
    const h = gate(K.t, 0, 0.19),
      k = 1 - gate(K.t, 0.06, 0.32);
    s.fork(s.flat(stamp), o, GOLD, 0.197, k * 1.8, s.count(4, 2), 0.26, 11);
    if (s.left && K.t < 0.31) {
      for (let i = 0; i < 2 && s.left; i++) {
        const sign = i ? 1 : -1,
          root = s.at(o, 0.38 * sign),
          corner = s.at(a, 0.32 * sign);
        const bow = s.at(s.mix(o, a, 0.61), sign * 0.94, 0.23, -0.37);
        s.ribbon(corner, bow, root, 0, 1 - 0.74 * h, i ? IVORY : IRON, CHIP, 0.207, 1.74 * k, s.count(4, 2), 0.52, i);
      }
    }
    if (s.left && k > 0.1) footfall(s, stamp, K.t, IRON, 0.81, -1, k * 1.31);
    if (s.left && h > 0.01) {
      const press = gate(c.u, 0.52, 0.97),
        v = fract(K.t * 3);
      const m = s.at(s.mix(p.hand, a, 0.41), -0.38 * (1 - press), 0.35, -0.11);
      s.bend(a, m, p.hand, GOLD, EDGE, 0.139 + 0.095 * press, h * (0.98 + 0.57 * press), s.count(6, 3), 0.61, 0.83);
      if (s.left) s.ribbon(p.hand, m, a, v, v + 0.38, IVORY, CONTACT, 0.19, 1.71 * wave(v), s.count(3, 1));
      if (s.left) s.bend(p.hand, s.at(p.wing, -0.24, 0.09), p.wing, GOLD, EDGE, 0.199, h * 1.72, s.count(5, 2));
    }
  }
  const strength = gate(t, -0.133, -0.018) * (1 - gate(t, 0.043, 0.243));
  if (!s.left || strength < 0.04) return;
  s.dot(p.hand, IVORY, 0.259, 1.84 * strength, CONTACT);
  if (t >= 0) {
    // The punch is only the release. Its pressure vents to either
    // side of the wrist while the slab continues under gravity.
    const tip = c.pin.hand,
      v = out((t + 0.016) / 0.19),
      tail = gate(t, 0.014, 0.213);
    for (let i = -1; i <= 1 && s.left; i += 2) {
      const a = s.at(tip, 0.18 * i, 0.09 * i, 0.163);
      const mid = s.at(tip, i * (0.42 + 0.63 * v), i * 0.33, 0.38);
      const b = s.at(tip, i * (0.58 + 0.53 * v), -0.42 * i, -0.73 * v);
      s.ribbon(
        a,
        mid,
        b,
        tail * 0.86,
        0.19 + 0.81 * v,
        i > 0 ? GOLD : IVORY,
        EDGE,
        0.278,
        strength * 1.89,
        s.count(6, 2),
        0.18,
        i + 1
      );
    }
  }
  if (s.left) follow(s, c, 'hand', GOLD, SHINE, 0.231, strength * 1.68, 0.19);
  if (t >= 0 && s.left) spall(s, c.pin.hand, t, IRON, CHIP, s.count(9, 2), 5.69, 2.74, 1.26, 18, 0.239, 1.39);
}

function ringBreaker(s, c, d) {
  const p = c.pose,
    t = c.after;
  const h = gate(t, -0.71, -0.153) * (1 - gate(t, 0.036, 0.217));
  if (h > 0.03) {
    for (let i = 0; i < 2 && s.left; i++) {
      const side = i ? 1 : -1,
        a = i ? p.off : p.hand,
        shoulder = i ? p.left : p.wing;
      const g = s.flat(p.base, side * (1.24 - 0.51 * h), 0.127, -0.44);
      const k = s.at(shoulder, side * 1.52, 0.79, -0.92);
      const height = gate(t, -0.53, -0.034);
      s.ribbon(a, k, g, 0, 1 - height * 0.72, i ? IVORY : GOLD, EDGE, 0.298, h * 1.73, s.count(7, 2), 0.26, i);
      if (!s.low && s.left) s.ribbon(a, k, g, 0.22, 0.73, IRON, CHIP, 0.267, h * 1.18, 5, 0.49, 21 + i);
      if (s.left) s.dot(a, GOLD, 0.26, h * 1.98, CONTACT);
    }
  }
  if (t >= 0 && t < 0.359) {
    const o = s.flat(c.pin.base, 0, 0.124, d.terrain.T.ringBreaker.fist);
    const k = out(t / 0.252),
      glow = 1 - gate(t, 0.035, 0.34);
    for (let i = 0; i < 2 && s.left; i++) {
      const side = i ? -1 : 1,
        a = i ? c.pin.off : c.pin.hand;
      if (t < 0.122) s.line(a, o, IVORY, SHINE, 0.25, h, 0.339, h * 1.88);
      const x = s.at(o, side * (0.31 + 0.67 * k), 0.23 * k, -0.34);
      const end = s.at(o, side * (0.42 + 0.88 * k), 1.13 * wave(t / 0.359), -1.21 * k);
      if (s.left) s.bend(o, x, end, GOLD, RUSH, 0.343, glow * 1.77, s.count(4, 2), 0.23, 0.26, i);
    }
    if (s.left) splitGround(s, o, t / 0.34, 1.89, s.count(6, 1), IVORY, 1.36, 0.42, 0.23, SHINE, 0.76);
    if (s.left) spall(s, o, t, IRON, CHIP, s.count(9, 2), 5.58, 4.23, 1.33, 21, 0.31, 1.54);
  }
  if (s.left) follow(s, c, 'hand', GOLD, EDGE, 0.29, h * 1.71, 0.16);
  if (s.left) follow(s, c, 'off', IVORY, EDGE, 0.29, h * 1.74, 0.16);
}

function stoneStorm(s, c, d, e) {
  const p = c.pose,
    t = c.after,
    heavy = c.i > 0;
  let great = null;
  for (const q of e.cargo.list) {
    if (!q.live || q.move !== 'stoneStorm' || q.state !== 3) continue;
    if (q.charged) {
      great = q;
      continue;
    }
    if (!s.left) continue;
    const a = q.p,
      side = a.distanceToSquared(p.hand) < a.distanceToSquared(p.off) ? -1 : 1;
    const hand = side < 0 ? p.hand : p.off;
    const touch = q.pulse;
    const bend = s.at(s.mix(a, hand, 0.5), side * (0.65 - 0.39 * touch), 0.26 + 0.23 * sin(q.age * 5.4), -0.41);
    const k = gate(q.age, 0.0, 0.16);
    const w = fract(q.age * 1.61 + q.id * 0.31);
    s.bend(
      a,
      bend,
      hand,
      GOLD,
      EDGE,
      0.158 + touch * 0.078,
      k * (0.99 + touch * 0.79),
      s.count(4, 1),
      0.37,
      0.78,
      q.id
    );
    if (!s.low && s.left) s.ribbon(hand, bend, a, w, w + 0.36, IVORY, SHINE, 0.166, 1.51 * k * wave(w), 3, 0.38, q.id);
  }
  if (great && s.left) {
    // Only the last stone stays over the crown through the volley.
    // Lines peel off the two palms and wind in opposite directions.
    const a = great.p,
      h = heavy ? gate(c.u, 0.145, 0.97) : 0;
    const v = gate(great.age, 0.07, 0.44);
    for (let i = -1; i <= 1 && s.left; i += 2) {
      const hand = i === 1 ? p.off : p.hand;
      const coil = s.at(a, i * (0.81 + 0.61 * h), 0.317, 0.61 * i);
      const toe = s.at(a, i * 0.26, -0.21, -0.08);
      s.bend(
        toe,
        coil,
        hand,
        i > 0 ? GOLD : PEARL,
        EDGE,
        0.173 + 0.162 * h,
        v * (1.09 + 0.88 * h),
        s.count(6, h > 0.3 ? 3 : 2),
        0.43,
        0.51,
        i + 1
      );
      if (h > 0.19 && s.left) {
        const start = s.at(a, -i * 0.39, 0.05, -0.22 * i);
        const back = s.at(a, i * 0.07, 1.19 + 0.4 * h, 0.93 * i);
        const end = s.at(a, i * (0.54 + 0.67 * h), 0.32, 0.49 * i);
        s.ribbon(start, back, end, 0, h, i > 0 ? IVORY : PEARL, SHINE, 0.197, h * 1.66, s.count(4, 1), 0.26, i + 1);
      }
    }
  }
  const strength = gate(t, -0.19, -0.028) * (1 - gate(t, 0.04, 0.24));
  if (strength < 0.05 || !s.left) return;
  for (let j = 0; j < (heavy ? 1 : 2) && s.left; j++) {
    const key = j ? 'off' : 'hand';
    s.dot(p[key], j ? IVORY : GOLD, 0.28, strength * 1.99, CONTACT);
    if (s.left) follow(s, c, key, heavy ? PEARL : GOLD, EDGE, 0.29, strength * 1.86, 0.18);
  }
  if (t >= 0 && s.left)
    spall(s, c.pin.hand, t, heavy ? PEARL : IVORY, CHIP, s.count(11, 2), 8.91, 4.21, 0.86, 14, 0.34, 1.44);
}

// Two torn banks with a lower, dark bed, like the furrow left by a
// plough. The roll of the edge lags behind the lifting side of the tile.
function heave(s, q) {
  const t = q.age,
    u = out((t + 0.017) / 0.374),
    seed = q.id;
  const f = (q.b ? 0.43 : 1) * (1 - gate(t, 0.061, 0.52));
  if (f < 0.061) return;
  s.axis(q.vx, q.vz);
  const hot = 1 - gate(t, 0.032, 0.26);
  for (let j = 0; j < 2 && s.left; j++) {
    const m = rand(seed * 7 + j),
      sign = j === 1 ? 1 : -1;
    const v = wave((t + 0.036) / (0.34 + 0.098 * m));
    const r = sign * (0.34 + 1.04 * u),
      x = 0.14 + 0.63 * u;
    const root = s.at(q.p, sign * (0.13 + 0.81 * u), 0.0, -x * 0.77);
    const top = s.at(q.p, r, 0.04 + v * (1.09 + 0.93 * m), 0.17 + 0.41 * u);
    const toes = s.at(q.p, sign * (0.24 + 0.58 * u), 0.06, x);
    const fall = gate(t, 0.085, 0.422);
    s.line(
      top,
      s.mix(root, top, fall * 0.59),
      j ? GOLD : IVORY,
      SHINE + CARRY,
      0.266 + 0.102 * m,
      1.92 * f,
      0.274,
      f * 0.86,
      q.id + j
    );
    if (s.left) s.line(s.mix(top, toes, 0.13), toes, GOLD, CHIP + CARRY, 0.31, 1.77 * f, 0.22, f * 1.27, seed);
    if (!s.low && s.left) {
      const g = s.at(root, sign * (0.44 + 0.35 * m) * u, 0.039, -0.57);
      const lip = s.at(top, (m - 0.12) * 0.79 * sign, -0.061, 0.19);
      s.line(lip, g, IRON, MIST, 0.527, f * 1.33, 0.62, f * 0.61, seed + j);
      if (s.left) s.fork(toes, g, GOLD, 0.19, 1.49 * f, 3, 0.35, seed + j, SHINE + CARRY);
      if (s.left) s.line(top, lip, STEEL, CHIP, 0.151, hot * 1.86, 0.109, 0.93 * f, seed + 7);
    }
  }
  if (hot > 0.07 && s.left) {
    const p = s.at(q.p, 0, 0.055, 0.21 * u);
    s.line(p, s.at(p, 0, 0.39 * hot, 0.6), IVORY, EDGE, 0.34, 1.92 * hot);
  }
  if (s.left) spall(s, q.p, t, IVORY, CHIP, s.count(8, 1), 7.34, 6.51, 1.7, 26, 0.41, f * 1.56, seed * 81);
}
export function seams(s, c, d, e) {
  const R = d.terrain?.line;
  if (R?.live && !R.quiet && s.app.allows(R.attack)) {
    s.axis(R.dx, R.dz);
    for (let i = 0; i < R.n && s.left; i++) {
      if (R.done[i]) continue;
      const t = R.t - R.at[i];
      if (t < -0.32) break;
      const o = s.pt(R.x[i], 0.123, R.z[i]);
      const v = gate(t, -0.32, -0.016),
        side = i & 1 ? 1 : -1;
      const a = s.at(o, -0.51 * side, 0.018, -0.35 - v * 0.36);
      const b = s.at(o, side * 0.69, 0.015, -0.24 + 0.68 * v);
      s.fork(a, b, GOLD, 0.167, 1.48 * v, s.count(5, 1), 0.31, i, SHINE);
      if (!s.low && s.left) s.line(o, s.at(o, -side * 0.31, 0.36 * v, 0.48), IVORY, GRAIN, 0.26, 1.28 * v);
      break;
    }
  }
  for (let i = 0; i < e.slate.n && s.left; i++) {
    const q = e.slate.latest(i);
    if (!q.live) continue;
    if (q.name === 'heave') {
      if (s.app.allows(q.tag)) heave(s, q);
      continue;
    }
    const material = q.tag ? s.app.allows(q.tag) : s.app.responds('world-tile');
    if (material || q.c) scatterRock(s, q, material);
  }
}
export const pavement = { tileKick, ringBreaker, stoneStorm };
