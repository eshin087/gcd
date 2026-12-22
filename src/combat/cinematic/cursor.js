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
import { raster, ghost, erase } from './code.js';

function lowWind(s, c) {
  const t = c.after,
    p = c.pose.foot,
    k = gate(t, -0.22, -0.041) * (1 - gate(t, 0.112, 0.316));
  if (!k) return;
  // A broad sweep is still only ankle height. Read the rotation from
  // the moving right foot so a pivot on the left won't shift the stroke.
  const a = atan2(p.x - c.pose.base.x, p.z - c.pose.base.z);
  const base = s.flat(c.pose.base, 0, 0.176),
    r = c.b.ring;
  const q = s.polar(base, a, r * (0.34 + 0.55 * gate(t, -0.065, 0.017)));
  if (s.left) s.line(p, q, JADE, EDGE, 0.218, 1.91 * k, 0.199, k * 1.95);
  follow(s, c, 'footR', CODE, DIGITS, 0.264, 1.91 * k, 0.21, 0.52);
  if (!c.hasPin || !s.left) return;
  const v = out((t + 0.021) / 0.213),
    n = s.count(7, 3);
  const length = 1.43 + 2.37 * v;
  for (let j = 0; j < n && s.left; j++) {
    const f = j / n,
      l = a + length * f;
    const end = s.polar(base, l, (0.89 - 0.16 * f) * r),
      gain = (1 - f * 0.68) * k;
    const cap = s.polar(base, l + (0.46 * length) / n, 0.91 * r, 0.032);
    const next = s.polar(base, l + (0.93 * length) / n, (0.92 - 0.24 * f) * r);
    s.bend(end, cap, next, j % 2 ? JADE : CODE, j % 2 ? EDGE : DIGITS, 0.245, 2.09 * gain, 2, 0.56, 0.62, j);
    if (s.left && (!s.low || s.left > 2 * (n - j - 1))) {
      const top = s.at(end, 0, (0.24 + 0.41 * rand(j + 3)) * (1 - f * 0.6));
      s.line(end, top, CODE, DIGITS, 0.191, 2.01 * gain, 0.131, 0.74 * gain, j + 2);
      if (s.bits && s.tick && !s.low)
        s.bit(end, cos(l) * -2.3, 0.69 + rand(j), sin(l) * 2.3, CODE, j % 2 ? '1' : '0', 0.165, -8);
    }
    if (!s.low && s.left) s.line(s.polar(base, l, r, 0.047), cap, STEEL, THREAD, 0.14, gain * 1.88);
  }
}
function wheel(s, c, d) {
  const u = c.open,
    t = c.after;
  if (t < 0) {
    const k = gate(u, 0, 0.43);
    // One strip represents the firing arm. A second follows the
    // drawing foot in opposition. Never project the held axis early.
    for (let b = 0; b < 2 && s.left; b++) {
      const p = b ? c.pose.other : c.pose.hand;
      const side = b ? 1 : -1;
      const q = s.at(p, side * (0.72 + 0.52 * wave(u)), 0.45 * sin(tau * u + side), -0.15);
      s.line(p, q, b ? JADE : CODE, b ? EDGE : DIGITS, 0.249, 2.13 * k, 0.191, 1.62 * k);
      if (s.left) s.line(q, s.at(q, 0, -0.51 - 0.32 * wave(u)), CODE, DIGITS, 0.219, 1.84 * k, 0.147, 0.59 * k, b);
      if (!s.low && s.left) {
        const h = s.at(q, side * 0.09, 0.13, -0.34);
        s.line(q, h, IVORY, CHIP, 0.143, 1.77 * k);
        if (s.bits) s.bit(q, 0, -0.9, 0, CODE, b ? '0' : '1', 0.18, -3);
      }
    }
    follow(s, c, 'hand', CODE, DIGITS, 0.267, 1.93 * k, 0.21, 0.39);
    follow(s, c, 'other', JADE, EDGE, 0.209, 2.02 * k, 0.202, 0.31);
    s.scale = k;
    if (s.left) raster(s, s.at(c.pose.hand, 0, -0.39), 0.38, u * 1.54, 0.57, s.count(3, 1), 5);
    return;
  }
  if (!c.hasPin || t > 0.38) return;
  const k = 1 - gate(t, 0.061, 0.31),
    n = s.count(8, 3);
  s.face(c.yaw2);
  const p = s.flat(c.pin.base, 0, 0.208, 0.16);
  const to = s.flat(c.pin.base, 0, 0.19, c.b.zone.r);
  s.line(p, to, JADE, RAY, 0.19, k * 1.55, 0.101, k * 1.16);
  s.line(c.pin.hand, p, CODE, DIGITS, 0.194, k * 1.39);
  for (let i = 0; i < n && s.left; i++) {
    const x = (i + 0.41) / n,
      v = sat((t - 0.09 * x) / 0.26);
    const q = s.at(s.mix(p, to, x), i % 2 ? 0.44 : -0.44);
    const f = s.at(q, 0, (0.42 + 0.72 * rand(i)) * wave(v));
    s.line(f, q, CODE, DIGITS, 0.22, 1.97 * (1 - v), 0.177, 0.81 * (1 - v), i + 32);
    if (!s.low && s.left) s.line(f, s.at(f, 0.13 * (i % 2 ? 1 : -1), 0, 0.142), JADE, CHIP, 0.137, k * 1.06);
    if (v < 0.31 && i % 3 === 1) shed(s, q, CODE, '0', 1.66, 1.16, i, -14);
  }
}
function thunders(s, c, d) {
  const t = c.after,
    i = c.i,
    lead = t < 0;
  if (t > 0.37 || d._bendT > 0 || (!c.act && lead)) return;
  // Iron alternates hands across casts, including across different moves.
  // A used hand has already given up the turn when its shot is drawn.
  const left = (d.iron?.hand === 1) === lead && d.phase >= 2;
  const pin = s.sig.bolts.latest();
  const p = !lead && pin.live && pin.name === c.name && pin.tag === 'release' ? pin.p : d.muzzlePoint(left, s.pt());
  if (!ok(p)) return;
  const k = lead ? gate(c.u, 0.06, 0.64) : 1 - gate(t, 0.042, 0.33);
  const v = lead ? 1 - gate(c.u, 0.28, 0.98) : out(t * 6);
  // Two iron runners slide past one another in opposite directions.
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const side = j * (0.23 + v * (0.75 + i * 0.39));
    const x = s.at(p, side, 0.14 * j * v),
      end = s.at(x, side * 0.49, 0.09, -0.86);
    s.line(x, end, j === 1 ? CODE : STEEL, j === 1 ? DIGITS : EDGE, 0.217, k * 2.01, 0.162, k * 1.41);
    const a = s.at(x, 0, 0.31 + 0.27 * v),
      b = s.at(x, 0, -0.31 - 0.27 * v);
    if (s.left) s.line(a, b, CODE, DIGITS, 0.215, k * 1.97, 0.155, 1.22 * k, i + j);
    const corner = j > 0 ? a : b;
    if (s.left) s.line(corner, s.at(corner, -0.33 * j, 0, 0.16), JADE, SHINE, 0.157, 1.84 * k);
    if (!s.low && s.left) {
      s.line(s.at(end, 0, -0.59), end, STEEL, CHIP, 0.171, k, 0.156, k * 1.66);
      if (s.left) s.line(x, s.at(x, -0.37 * side), STEEL, RAY, 0.155, 1.41 * k);
      if (i && s.left) raster(s, s.at(end, 0, -0.61), 0.48, c.t * 1.67, 0.97, 3, j + 6);
    }
  }
  if (lead) {
    if (i && s.left) ghost(s, c, 3, 0.29, k * 0.72, false, left);
    return;
  }
  if (t < 0.16 && s.left) s.line(p, s.at(p, 0, 0.04, 0.32), JADE, SHINE, 0.238, k * 1.92);
  s.scale *= k;
  if (s.left) raster(s, s.at(p, 0, -0.53), 1.28, t * 2.7, 0.91, s.count(i ? 8 : 5, 1), i * 7);
  if (s.left) spall(s, p, t, STEEL, CHIP, s.count(9, 2), 5.16, 2.12, 1.32, 18, 0.31, 1.19);
}
function hands(s, c, d) {
  const t = c.after,
    right = d.handPoint(false, s.pt()),
    i = c.i;
  if (t > 0.43 || !ok(right)) return;
  if (t < 0) {
    const k = gate(c.u, 0.09, 0.55);
    const f = i ? 1 : -1;
    s.scale *= k;
    // Loose wrists rise from below. The helix closes around the actual
    // open hand before the projectile is born.
    for (let side = -1; side <= 1 && s.left; side += 2) {
      const rot = f * (c.u * 3.13 - 0.65),
        wide = 1.49 - 0.92 * c.u;
      const elbow = s.at(c.pose.spine, side * wide, -0.43, -0.43);
      const wrist = s.at(right, side * (0.51 + 0.41 * wide), side * 0.65 * sin(rot), -0.19);
      const heel = s.at(wrist, -side * 0.31, 0.17, 0.09);
      s.bend(
        elbow,
        s.at(elbow, side * 0.72, 0.48),
        wrist,
        CODE,
        DIGITS,
        0.201,
        1.77,
        s.count(3, 1),
        1.07,
        1.24,
        2 + side
      );
      if (s.left) s.line(wrist, heel, JADE, EDGE, 0.21, 1.81, 0.17, 1.46);
      for (let n = 0; n < s.count(4, 1) && s.left; n++) {
        const q = s.at(heel, side * (n - 1.5) * 0.109, 0, 0.04);
        s.line(
          q,
          s.at(q, -side * (0.17 - 0.084 * n), 0.38 + 0.15 * wave(n / 3), 0.27),
          n === 2 ? JADE : CODE,
          n === 2 ? EDGE : DIGITS,
          0.149,
          1.65,
          0.096,
          0.94,
          n
        );
      }
    }
    const n = s.count(5, 2);
    for (let j = 0; j < n; j++) {
      const a = spin(j) + f * c.u * 1.61;
      const p = s.at(right, cos(a) * 1.39, sin(a) * 1.17, -0.18);
      const r = s.at(right, cos(a + 0.64) * 0.65, sin(a + 0.64) * 0.78, 0.22);
      const u = fract(c.u * 1.4 + j * 0.549);
      s.ribbon(p, r, right, u, max(0, u - 0.49), CODE, DIGITS, 0.212, 1.94 * wave(u), s.count(3, 2), 0.44, j);
    }
    if (s.left) ghost(s, c, 4, f * 0.31, k, true);
    if (s.left) s.dot(right, JADE, 0.23, 1.54 * gate(c.u, 0.52, 0.93), SHINE);
  } else {
    const k = 1 - gate(t, 0.061, 0.37);
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const origin = c.pin.hand;
      const end = s.at(origin, j * (0.42 + out(t * 6) * 1.21), 0.32 - 0.41 * t, -0.14);
      s.bend(end, s.at(end, -0.21 * j, -0.61), origin, CODE, DIGITS, 0.24, 2.01 * k, s.count(3, 1), 0.68, 0.64);
      if (s.left) s.line(end, s.at(end, 0, -0.81), JADE, EDGE, 0.178, k * 1.67);
    }
    follow(s, c, 'hand', CODE, DIGITS, 0.22, 1.77 * k, 0.19, 0.47);
    if (s.left) ghost(s, c, 3, i ? 0.43 : -0.43, k, true);
    if (s.left) {
      s.scale = k;
      raster(s, s.at(c.pin.hand, 0, -0.54), 1.19, t * 2, 0.91, s.count(7, 2), i * 11);
    }
  }
}
function send(s, c, d, e) {
  // The suspended bolts have distinct positions, but there is only one
  // return window. Maintain that separation until the simultaneous hit.
  if (c.form) {
    let j = 0;
    const u = gate(c.u, 0.04, 0.83);
    for (const h of d.source.held) {
      const f = h.s,
        side = j++ - 1;
      if (!f || !s.left) continue;
      const breath = 0.78 + 0.22 * cos(c.t * 12 + side * 2.09) * (1 - u);
      const p = s.pt(f.x, f.y, f.z);
      const a = s.at(p, side * 0.052, 0.17);
      const b = s.at(p, side * (0.11 + 0.21 * u), -(0.63 + 0.58 * breath + 0.32 * u));
      s.dot(p, JADE, 0.309, 2.41 + 0.22 * u, BEAD);
      if (s.left) s.line(a, b, CODE, DIGITS, 0.207, 1.87 * (breath + 0.36 * u), 0.139, 0.73, side + 3);
      if (s.left) s.line(s.at(p, 0, 0.164), s.at(p, 0, -0.156), STEEL, SHINE, 0.184, 2.37, 0.16, 2.06, side);
      if (!s.low && s.left) {
        s.line(s.at(p, -0.29), s.at(p, 0.29), JADE, EDGE, 0.132, 1.83, 0.114, 1.58, side);
        const a = side < 0 ? c.pose.off : c.pose.hand;
        s.bend(p, s.at(p, side * 0.37, -0.48, -0.47), a, JADE, THREAD, 0.167, 1.46 * u, 3);
        if (s.left) s.line(b, s.at(b, side * 0.228, 0.016), JADE, EDGE, 0.144, 1.54 * breath);
        if (s.bits) s.bit(b, 0, -0.97, 0, CODE, side ? '1' : '0', 0.185, -3);
      }
    }
    return;
  }
  let index = 0;
  for (const q of e.shards.list) {
    if (!q.live || q.name !== 'sentBack' || !s.left) continue;
    const t = q.age,
      u = gate(t, 0.057, 0.261),
      k = 1 - gate(t, 0.047, 0.3);
    if (u >= 1) continue;
    const p = s.mix(q.p, q.to, u);
    // Retract from the old ends only after the full paths have lit.
    s.line(
      p,
      q.to,
      index === 1 ? STEEL : JADE,
      index === 1 ? SHINE : RAY,
      index === 1 ? 0.134 : 0.171,
      1.72 * k,
      0.082,
      0.88 * k,
      index
    );
    if (s.left) s.line(p, s.at(p, 0, -0.84), CODE, DIGITS, 0.189, 1.89 * k, 0.109, 0.53 * k, index);
    if (!s.low) {
      for (let j = 1; j < 6 && s.left; j++) {
        const b = s.mix(p, q.to, j / 6);
        const v = (index + 1) * 9 + j;
        const tail = s.at(b, 0, -(0.21 + 0.31 * rand(v) + 1.7 * t));
        s.line(s.at(b, 0, 0.087), tail, CODE, DIGITS, 0.138, k * (1.55 - 0.41 * u), 0.084, 0.38 * k, v);
      }
    }
    if (index === 0 && s.left) spall(s, q.to, t, CODE, CHIP, s.count(9, 3), 4.42, 3.01, 2.93, 17, 0.29, 1.71);
    index++;
  }
}
function suspended(s, c, k) {
  // Split trails keep a gap around the body. A drifting column drops
  // away from each sole, then loses one last letter while he hangs.
  const n = s.count(4, 2);
  for (let side = -1; side <= 1 && s.left; side += 2) {
    const p = side === 1 ? c.pose.other : c.pose.foot;
    const b = s.at(p, side * 0.57, 0.14, -0.18);
    s.line(p, b, JADE, EDGE, 0.233, 2.03 * k, 0.179, k * 1.54);
    for (let j = 0; j < n && s.left; j++) {
      const v = fract(c.t * (1.03 + 0.22 * j) + 0.276 * j + 0.1 * side);
      const q = s.at(b, side * (0.27 * j + 0.19 * v + 0.1 * sin(c.t * 7 + j)), -0.15 - 1.19 * v, -0.13 * j);
      const tail = s.at(q, 0, -0.64 - 0.81 * v);
      tail.y = max(0.088, tail.y);
      const gain = k * (0.55 + 0.64 * wave(v));
      s.line(q, tail, CODE, DIGITS, 0.216, 1.84 * gain, 0.163, 0.81 * gain, j);
      if (!s.low && s.left) {
        s.line(q, s.at(q, -side * 0.183, 0.019), JADE, SHINE, 0.127, 1.91 * gain);
        if (s.bits && v > 0.32) s.bit(q, side * 0.24, -1.28, 0, CODE, j % 2 ? '1' : '0', 0.245, -4);
      }
    }
    if (s.left) s.line(s.at(p, side * 0.29, 0.91), b, CODE, DIGITS, 0.18, 1.67 * k, 0.142, 0.82 * k);
  }
}
function rise(s, c) {
  const t = c.after,
    p = c.pose.base;
  if (c.b.rise) {
    const u = c.open;
    if (t < 0) {
      const k = wave(u * 0.81);
      for (let j = 0; j < 2; j++) {
        const q = j ? c.pose.foot : c.pose.other;
        s.line(q, s.at(q, 0, 0.29 + k * 0.48), CODE, DIGITS, 0.157, k * 1.22);
        drawIn(s, s.flat(q), u, CODE, DIGITS, 0.35, 1.43, s.count(4, 1), 0.84, c.t);
      }
      return;
    }
    const v = out(t / 0.34);
    if (p.y > 0.48) suspended(s, c, gate(p.y, 0.48, 1.36));
    for (let i = 0; i < s.count(10, 4) && s.left; i++) {
      const a = spin(i),
        r = c.b.zone.r * 0.71 * v;
      const b = s.polar(s.flat(c.pin.base), a, r, 0.019);
      const q = s.at(b, 0, 0.49 + (0.39 + 1.6 * rand(i)) * v);
      s.line(q, b, CODE, DIGITS, 0.184, (1 - v * 0.67) * 1.34, 0.142, 0.71, i);
      if (!s.low && s.left) s.line(q, s.at(q, 0.17), JADE, THREAD, 0.138, 1.13);
    }
    return;
  }
  if (c.feint) {
    suspended(s, c, 1);
    return;
  }
  const dive = c.b.fist;
  if (t < 0) {
    const k = gate(c.u, 0.33, 0.85);
    if (c.u < 0.82) suspended(s, c, 1 - gate(c.u, 0.43, 0.82));
    s.scale *= k;
    for (let i = -1; i <= 1 && s.left; i += 2) {
      const q = s.at(p, i * 0.39, 0.49);
      s.line(q, s.at(q, 0, 1.67), CODE, DIGITS, 0.237, 1.86, 0.15, 0.79);
    }
    if (dive) {
      const q = c.pose.hand;
      follow(s, c, 'hand', JADE, THREAD, 0.183, 1.42, 0.241, 0.18, 8, 0, 6);
      raster(s, q, 1.24, c.t, 1.1, s.count(7, 2), 1);
    } else follow(s, c, 'spine', CODE, DIGITS, 0.23, 1.36, 0.2, 0.26, 7, 0, 6);
    return;
  }
  if (t > 0.66) return;
  if (dive) {
    const k = 1 - gate(t, 0.089, 0.52),
      v = out(t / 0.24);
    const p = s.flat(c.pin.base);
    s.line(p, s.at(p, 0, 2.58), JADE, RUSH, 0.29, k * 1.47, 0.071, k * 0.17);
    for (let j = 0; j < s.count(8, 3) && s.left; j++) {
      const a = spin(j),
        q = s.polar(p, a, 2.34 * v, 0.091);
      s.line(s.at(q, 0, (0.18 + 1.36 * rand(j)) * wave(t / 0.52)), q, CODE, DIGITS, 0.19, k * 1.66, 0.113, 0.7 * k, j);
      if (!s.low && s.left) s.line(q, s.polar(q, a, -0.77 * v), JADE, EDGE, 0.158, k);
    }
    spall(s, p, t, IVORY, CHIP, s.count(13, 3), 6.41, 3.48, 2.6, 15, 0.51, 1);
  } else {
    const k = 1 - gate(t, 0.29, 0.54);
    for (let j = 0; j < 2; j++) {
      const hand = j ? 'off' : 'hand';
      follow(s, c, hand, CODE, DIGITS, 0.24, 1.36 * k, 0.19, 0.12, 7, 0, 6.5);
      if (!s.low) follow(s, c, hand, JADE, THREAD, 0.16, 1.46 * k, 0.16, 0.18, 7, 0.19, 6.5);
    }
  }
}
function dive(s, c) {
  const t = c.after,
    u = c.open;
  if (t < 0) {
    const dark = gate(u, 0.03, 0.51) * (1 - gate(u, 0.69, 0.89));
    const n = s.count(10, 4);
    for (let j = 0; j < n && s.left; j++) {
      const side = j % 2 ? -1 : 1,
        v = fract(c.t * (0.83 + 0.48 * rand(j)) + rand(43 + j));
      const p = c.pose.spine;
      const a = s.at(p, side * (2.74 + 1.51 * rand(j)), 1.45 * sin(j * 7.67), -0.98);
      const b = s.at(p, side * 0.47, 0.36 * side, -0.36);
      const end = s.at(p, 0.15 * side, 0.17);
      s.ribbon(
        a,
        b,
        end,
        v,
        v - 0.34 - 0.17 * u,
        j % 3 ? CODE : JADE,
        j % 3 ? DIGITS : EDGE,
        0.238,
        1.99 * wave(v) * dark,
        s.count(3, 1),
        0.48,
        j
      );
      if (!s.low && s.left) s.line(a, s.at(a, 0, -0.55), DUSK, RIFT, 0.22, dark);
    }
  }
  if (t > -0.197 && t < 0.13) {
    const k = gate(t, -0.197, -0.06) * (1 - gate(t, 0.022, 0.13));
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const q = j === 1 ? c.pose.hand : c.pose.off;
      const edge = s.at(q, j * (0.63 + 0.37 * gate(t, -0.11, 0.043)), 0.23, -0.56);
      const old = c.past[min(c.n - 1, 3)];
      const tail = old ? s.at(old.spine, j * 0.81, 0.18, -0.39) : s.at(edge, 0, 0, -1.43);
      s.line(q, edge, STEEL, EDGE, 0.181, 1.89 * k, 0.177, 1.41 * k);
      if (s.left) s.line(edge, tail, CODE, RIFT, 0.342, 1.84 * k, 0.176, 0.71 * k);
      if (!s.low && s.left) s.line(edge, s.at(edge, 0, -0.91), CODE, DIGITS, 0.207, 1.95 * k, 0.116, 0.7 * k);
    }
    follow(s, c, 'hand', CODE, DIGITS, 0.229, k * 1.91, 0.166, 0.32, 7, 0, 7.2);
    follow(s, c, 'off', JADE, THREAD, 0.169, k * 1.62, 0.147, 0.19, 7, 0, 7.2);
    if (!s.low) follow(s, c, 'spine', DUSK, RIFT, 0.47, k * 1.29, 0.22, 0.43, 8, 0, 7.2);
  }
  if (c.hasPin && s.left) erase(s, c, t, true);
}
export function cascade(s, c, d) {
  for (const q of d.fx.shots ?? empty) {
    if (!q.alive || q.done || !q.bolt || !s.left || !s.app.allows(q.attack)) continue;
    const p = s.pt(q.x, q.y, q.z);
    const sign = q.returned ? -1 : 1;
    const v = min(1.54, q.path ?? 0) * sign;
    s.axis(q.dx, q.dz);
    s.dot(p, JADE, 0.221, 1.84, SHINE);
    for (let i = -1; i <= 1 && s.left; i += 2) {
      const a = s.at(p, i * 0.154, 0.126, 0),
        b = s.at(p, i * 0.22, -0.093, -v);
      s.bend(a, s.at(a, i * 0.29, 0.21, -0.47 * v), b, CODE, DIGITS, 0.17, 1.46, s.count(3, 1), 0.44, 0.42, i);
      if (!s.low && s.left) s.line(b, s.at(b, 0, -0.51), CODE, DIGITS, 0.145, 0.97);
    }
  }
  const f = d.source?.front;
  if (f?.live && s.app.allows(f.attack)) {
    const n = s.count(12, 5),
      p = s.pt(f.x, 0.071, f.z);
    for (let j = 0; j < n && s.left; j++) {
      const a = (tau * (j + 0.2)) / n,
        r = f.r;
      const b = s.polar(p, a, r);
      const h = 0.46 + 0.62 * rand(j);
      s.line(s.at(b, 0, h), b, CODE, DIGITS, 0.184, 1.32, 0.126, 0.81, j);
      if (!s.low && s.left) s.line(b, s.polar(p, a + 0.13, r - 0.15), JADE, EDGE, 0.171, 0.95);
    }
  }
}
export const cursor = {
  lowWind,
  turningWheel: wheel,
  twoThunders: thunders,
  pushingHands: hands,
  sentBack: send,
  leaveFloor: rise,
  diveWithin: dive,
};
