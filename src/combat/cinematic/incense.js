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

// Shen Hui's quick work is a brush moving in three dimensions. Restrict
// the white nib to the moving end, leave the sword and wrist unobscured.
function edge(s, c, tone, ember, width, life, scale = 1) {
  if (c.feint) return 0;
  const t = c.after,
    k = gate(t, -0.128, -0.017) * (1 - gate(t, 0.036, life));
  if (k <= 0) return 0;
  const p = c.pose.tip,
    base = c.pose.hand;
  s.line(p, base, tone, EDGE, width, 1.52 * k * scale, 0.064, 0.26 * k);
  if (s.left) follow(s, c, 'tip', tone, SHINE, width, k * 1.21 * scale, life * 0.86, 0.12, 6);
  if (s.left && !s.low && ember !== tone)
    follow(
      s,
      c,
      'tip',
      ember,
      ember === FIRE ? FLAME : THREAD,
      width * 1.41,
      k * 1.05 * scale,
      life,
      0.16,
      6,
      c.i % 2 ? 0.152 : -0.156
    );
  if (s.left && k > 0.33) s.heat(p, width * 1.69, 1.47 * k * scale, ember === FIRE ? 'fire' : 'steel');
  return k;
}
function plume(s, c, tone, power, side, hang) {
  const u = c.after / hang;
  if (u < 0 || u > 0.99 || !s.left) return;
  s.face(c.yaw2);
  const p = c.pin.tip,
    v = out(u),
    amp = power * (1 - gate(u, 0.17, 1));
  const n = s.count(4, 2);
  for (let j = 0; j < n && s.left; j++) {
    const size = power * (0.44 + 0.67 * rand(j + 11));
    const x = (0.22 + 0.38 * j) * side;
    const q = s.at(p, x * (0.41 + 0.51 * v), size * v, 0.44 * v);
    const f = s.at(p, x * (0.55 + 0.72 * v), size * (0.04 + v), 0.02);
    const k = s.at(q, side * 0.39, -0.36, -0.18);
    s.bend(f, k, p, j % 2 ? tone : IVORY, EDGE, 0.139, 1.16 * amp, s.count(4, 2), 0.21, 0.12, j);
    if (!s.low && s.left) s.line(f, q, tone, CHIP, 0.111, amp * 0.92);
    if (j < 2 && v < 0.48) shed(s, q, tone, "'", 1.18, 1.47, j + c.i * 3, -4.64);
  }
}
function rain(s, c) {
  if (c.feint) return;
  if (c.last) return point(s, c);
  const t = c.after,
    back = c.i === 3,
    dir = c.i === 1 || c.i === 5 ? 1 : -1;
  if (!edge(s, c, back ? GOLD : IVORY, back ? FIRE : MOON, back ? 0.237 : 0.181, 0.233, 1.09)) return;
  if (!c.hasPin || t > 0.255) return;
  s.face(c.yaw2);
  const release = out(t / 0.146),
    swing = c.pose.tip,
    hot = 1 - gate(t, 0.059, 0.253);
  // Break the reflected edge into an uneven waterfall of letters. The
  // held overhand throws its two halves apart instead of across the body.
  const u = s.mix(c.pose.inner, swing, 1.14);
  const span = s.at(s.mix(c.pin.tip, swing, 0.62), dir * (0.25 + 0.42 * release), 0.23 + 0.29 * release);
  s.bend(
    u,
    span,
    c.pin.tip,
    back ? GOLD : IVORY,
    EDGE,
    back ? 0.27 : 0.221,
    hot * 1.68,
    s.count(4, 2),
    0.24,
    0.39,
    c.i
  );
  for (let j = 0; j < s.count(back ? 10 : 6, back ? 4 : 3) && s.left; j++) {
    const z = rand(j + 16 * c.i),
      w = sat((t - 0.044 * z) / 0.24),
      side = back ? (j % 2 ? 1 : -1) : dir;
    const foot = back ? c.pin.tip : s.mix(c.pin.tip, swing, j / 7);
    const dx = (0.41 + (back ? floor(j / 2) : j) * 0.247 + 0.34 * w) * side;
    const p = s.at(
      foot,
      dx * (0.39 + 0.69 * release),
      (0.64 + 0.91 * z) * wave(w * 0.92) - 1.22 * w * w,
      0.082 + 0.41 * z
    );
    if (p.y < 0.061) continue;
    s.line(
      p,
      s.at(p, -side * 0.096, 0.31 + 0.37 * z, -0.12),
      back && j % 3 ? GOLD : IVORY,
      THREAD,
      0.176,
      1.53 * hot,
      0.052,
      0.19 * hot,
      j
    );
  }
}
function point(s, c) {
  if (c.feint) return;
  const short = c.name === 'needleDart',
    t = c.after,
    last = !short && c.last;
  const end = short ? 0.163 : last ? 0.263 : 0.19;
  if (t < -0.157 || t > end) return;
  const p = c.pose.tip,
    from = c.pose.inner,
    k = gate(t, -0.145, -0.016) * (1 - gate(t, 0.051, end));
  const a = s.mix(from, p, 0.19);
  // Keep every stroke inside the thrust plane. The paired threads
  // close from outside the occluded tip onto the bright third of the steel.
  s.line(p, a, IVORY, SHINE, last ? 0.229 : 0.19, 2.07 * k, 0.085, 0.71 * k);
  if (k < 0.06) return;
  s.axis(p.x - from.x, p.z - from.z);
  const fade = gate(t, -0.067, 0.042),
    w = last ? 0.58 : short ? 0.34 : 0.424,
    n = last ? 4 : 2;
  for (let j = 0; j < n && s.left; j++) {
    const dir = (j + c.i) % 2 ? -1 : 1,
      tint = last ? (j % 2 ? GOLD : IRON) : short ? IVORY : j ? IVORY : MOON;
    const x = w * dir * (j < 2 ? 1 : 0.64);
    const edge = s.at(s.mix(a, p, 0.84), x * 0.43, 0.086 * dir, 0.048);
    const sink = s.at(a, x * (0.29 + 0.73 * fade), j < 2 ? 0.058 : -0.19, -0.146);
    const corner = s.at(s.mix(a, p, 0.51), x * (1.58 - 0.3 * fade), dir * (j < 2 ? 0.211 : -0.156), 0.082);
    s.bend(
      edge,
      corner,
      sink,
      tint,
      j < 2 ? EDGE : THREAD,
      j < 2 ? 0.173 : 0.128,
      1.61 * k,
      s.count(3, last ? 1 : 2),
      0.26,
      0.31,
      j
    );
  }
  if (s.left && c.hasPin) {
    const h = 1 - gate(t, 0.019, 0.177),
      gold = last || c.name === 'ashRain';
    if (h > 0.02) {
      const e = s.mix(from, p, 0.95);
      // No detached spears. Two short glints, both behind the point.
      for (let i = -1; i <= 1 && s.left; i += 2) {
        const q = s.at(e, i * w * (0.58 + 0.88 * out(t / 0.17)), 0.24 * i, -0.15);
        s.line(e, q, gold ? GOLD : STEEL, RUSH, 0.2, 1.79 * h, 0.049, 0.28 * h);
      }
      if (s.left) s.heat(p, last ? 0.373 : 0.32, 1.58 * h, 'steel');
    }
    if (last && s.left) spall(s, c.pin.tip, t, GOLD, SHINE, s.count(7, 2), 5.27, 2.52, 1.03, 14, 0.24, 1.39, c.i);
  }
  if (s.left) follow(s, c, 'tip', last ? GOLD : STEEL, THREAD, 0.153, k, 0.121, 0.12, 4);
}
function willow(s, c) {
  const t = c.after;
  if (c.feint || t < -0.126 || t > 0.212) return;
  const tip = c.pose.tip,
    k = gate(t, -0.126, -0.026) * (1 - gate(t, 0.042, 0.212));
  s.line(tip, c.pose.inner, IVORY, SHINE, 0.181, 1.69 * k, 0.076, 0.41 * k);
  if (c.n && t > -0.061) {
    const z = c.past[min(c.n - 1, 4)],
      u = out((t + 0.031) / 0.16);
    // Wind off the actual rising tip, then bend down with the flick.
    const old = s.mix(z.inner, z.tip, 1.122),
      outer = s.mix(c.pose.inner, tip, 1.155);
    const h = s.at(s.mix(old, outer, 0.51), -0.48 - 0.41 * u, 0.17 + 0.38 * wave(u), 0.214);
    s.bend(outer, h, old, GOLD, EDGE, 0.228, 1.94 * k, s.count(6, 3), 0.23, 0.28, c.i);
    if (s.left) {
      const leaf = s.at(outer, -0.21 * u, 0.34 * u, -0.04);
      s.bend(outer, leaf, s.mix(old, h, 0.52), IVORY, THREAD, 0.17, 1.43 * k, s.count(4, 2), 0.18, 0.24);
    }
    if (s.left && t > 0) spall(s, outer, t, IRON, SHINE, s.count(4, 2), 3.53, 2.72, 0.54, 18, 0.18, 1.31);
  }
  if (s.left) follow(s, c, 'tip', MOON, EDGE, 0.204, k * 1.37, 0.156, 0.13, 6);
}
function glide(s, c) {
  if (c.feint) return;
  const zig = c.name === 'zigzag',
    dual = c.name === 'twinEmbers',
    f = zig ? (c.i === 1 ? -1 : 1) : dual ? -1 : 1;
  if (dual && c.i === 1) return homing(s, c);
  const t = c.after,
    u = c.open,
    fire = zig || dual;
  if (t < -0.19) {
    const tight = gate(u, 0.08, 0.72);
    s.line(c.pose.tip, c.pose.hand, fire ? IRON : IVORY, EDGE, 0.159, tight * 0.92);
    if (!fire && u < 0.51) drawIn(s, c.pose.tip, u * 1.71, MOON, THREAD, 0.36, 1.33, s.count(5, 2), 0.93, c.t);
  }
  const h = gate(t, zig ? -0.38 : -0.32, -0.099) * (1 - gate(t, 0.07, 0.33));
  if (h > 0 && c.n) {
    const n = s.count(zig ? 2 : 3, dual ? 1 : 2);
    for (let j = 0; j < n && s.left; j++) {
      const side = (j % 2 ? 1 : -1) * f;
      const lag = c.past[min(c.n - 1, j + 4)];
      if (lag.strike !== c.i) continue;
      const p = s.at(c.pose.base, (dual ? 0.31 : 0.43) * side, 0.29 + 0.51 * j);
      const b = s.at(lag.base, (dual ? 0.45 : zig ? 0.67 : 0.81) * side, 0.33 + 0.54 * j);
      if (p.distanceToSquared(b) < 0.09) continue;
      const knot = s.at(s.mix(p, b, 0.54), side * (zig ? 0.68 : dual ? 0.09 : 0.54), 0.22);
      s.bend(
        p,
        knot,
        b,
        zig ? FIRE : j ? IVORY : dual ? IRON : MOON,
        j !== 0 ? THREAD : RUSH,
        dual ? 0.181 : zig ? 0.224 : 0.255,
        h * (dual ? 1.09 : 1.54),
        s.count(4, 2),
        0.18,
        0.12,
        j
      );
    }
  }
  const v = edge(s, c, IVORY, fire ? FIRE : MOON, 0.212, 0.209);
  if (v && c.hasPin && s.left) {
    if (zig) spall(s, c.pin.tip, t, IRON, CHIP, s.count(8, 3), 5.45, 2.77, 1.54, 14, 0.24, v);
    else plume(s, c, dual ? FIRE : GOLD, dual ? 1.08 : 1.22, f, 0.24);
  }
}
function petals(s, c) {
  if (c.feint) return;
  if (c.b.zone?.kind === 'line') return point(s, c);
  const flit = c.name === 'flitLotus';
  if (flit && c.last) return homing(s, c);
  const t = c.after;
  if (flit && c.b.flit && c.open > 0) {
    const u = c.open;
    if (u < 0.52) {
      const p = c.load.base;
      for (let i = 0; i < s.count(6, 2) && s.left; i++) {
        const a = spin(i) + u,
          r = 0.41 + 0.71 * u;
        const q = s.polar(p, a, r, (i % 3) * 0.34 + u);
        s.line(q, s.polar(q, a + 0.68, 0.22, 0.36), i % 2 ? IVORY : MOON, CHIP, 0.146, 1.11 * (1 - u / 0.52));
      }
    }
  }
  edge(s, c, flit ? IVORY : GOLD, flit ? MOON : FIRE, 0.161, 0.161);
  if (!c.hasPin || t > 0.27) return;
  const sgn = c.i % 2 ? -1 : 1;
  if (!flit && s.left && t < 0.213) {
    // A pinched ivory petal pulls off the outside of each actual cut,
    // with its cool face on the return. Do not bridge the teleports.
    const v = out(t / 0.17),
      k = 1 - gate(t, 0.053, 0.213),
      reach = c.i === 4 ? 1.47 : 1;
    const tip = c.pose.tip,
      old = c.pin.tip;
    const p = s.mix(old, tip, 0.54);
    const q = s.at(p, sgn * (0.28 + 0.84 * v) * reach, (0.086 + 0.68 * v) * reach, -0.069);
    const m = s.mix(tip, q, 0.54);
    s.bend(
      tip,
      s.at(m, -sgn * 0.08, 0.33, 0.29),
      q,
      c.i === 4 ? GOLD : IVORY,
      EDGE,
      0.243,
      1.84 * k,
      s.count(5, 2),
      0.46,
      0.51
    );
    if (s.left)
      s.bend(
        q,
        s.at(m, sgn * 0.24, -0.35, -0.159),
        tip,
        c.i % 2 ? MOON : IRON,
        THREAD,
        0.18,
        1.36 * k,
        s.count(4, 2),
        0.28,
        0.31
      );
  }
  if (flit || c.i % 3 !== 2) plume(s, c, flit ? MOON : GOLD, flit ? 1.14 : 0.96, sgn, 0.241);
  else if (s.left) {
    s.face(c.yaw2);
    spall(s, c.pin.tip, t, FIRE, CHIP, s.count(12, 4), 4.84, 2.64, 1.79, 13, 0.269, 1.37, c.i);
  }
}
function homing(s, c) {
  if (c.feint) return;
  const t = c.after,
    u = c.open,
    ash = c.name === 'flitLotus',
    two = c.name === 'twinEmbers';
  if (t < 0) {
    const p = s.mix(c.pose.hand, c.pose.tip, 0.72);
    drawIn(s, p, u, ash ? MOON : IRON, GRAIN, 1.65, 1.36, s.count(8, 2), 0.91, c.t);
    if (s.left) follow(s, c, 'tip', ash ? IVORY : FIRE, SHINE, 0.214, 1.13 * u, 0.164);
    return;
  }
  if (!c.hasPin || t > 0.58) return;
  const k = 1 - gate(t, 0.08, 0.58),
    v = out(t / 0.324);
  const n = s.count(two ? 4 : ash ? 6 : 5, two ? 2 : 3),
    r = c.b.ring ?? 2.7;
  for (let i = 0; i < n && s.left; i++) {
    const a = c.yaw2 + ((i + 0.37) * tau) / n,
      dir = two && i % 2 ? -1 : 1;
    const p = s.polar(c.pin.base, a, r * (0.43 + 0.41 * v), 0.161);
    const edge = s.polar(
      c.pin.base,
      a + dir * (0.28 + 0.37 * v),
      r * (0.72 + 0.18 * v),
      ash ? 0.47 + v * 0.67 : 0.17 + 0.46 * wave(v)
    );
    const from = s.polar(c.pin.base, a - dir * 0.43, 0.38 + 0.28 * v, 0.25);
    s.bend(
      edge,
      p,
      from,
      ash ? IVORY : i % 2 ? IRON : FIRE,
      ash ? EDGE : FLAME,
      0.24,
      k * (1.12 + 0.37 * v),
      s.count(4, 2),
      0.23,
      0.12,
      i
    );
    if (!s.low && s.left) {
      s.bend(
        edge,
        s.polar(c.pin.base, a - 0.075, r * 0.41, 0.18),
        from,
        ash ? MOON : GOLD,
        THREAD,
        0.151,
        k,
        2,
        0.12,
        0.14,
        i
      );
      if (v < 0.64) shed(s, edge, ash ? MOON : GOLD, "'", 1.85, 1.51, t * 11 + i, -7);
    }
  }
  if (t < 0.17 && s.left) follow(s, c, 'tip', ash ? IVORY : FIRE, SHINE, 0.182, 1.11 * k, 0.124);
}
function whirl(s, c) {
  if (c.last) return homing(s, c);
  const t = c.after;
  edge(s, c, GOLD, FIRE, 0.251, 0.228);
  if (t < -0.21 || t > 0.32 || !c.n) return;
  const k = gate(t, -0.21, -0.03) * (1 - gate(t, 0.034, 0.31));
  const n = s.count(6, 2);
  for (let i = 0; i < n && i < c.n && s.left; i++) {
    const a = c.past[i],
      v = (s.now - a.at) / 0.241;
    if (v > 0.99 || a.strike !== c.i) break;
    const p = a.tip;
    const tail = s.at(p, 0.15 * sin(5 * i + t * 24), 0.97 * wave(v), -0.236 * v);
    s.line(p, tail, i % 2 ? IRON : FIRE, FLAME, 0.221, k * 1.14, 0.07, 0.15, i);
    if (!s.low && v < 0.25) shed(s, tail, GOLD, "'", 1.54, 1.22, i + t, -3.2);
  }
}
function cross(s, c) {
  if (c.last) return point(s, c);
  edge(s, c, c.i === 1 ? GOLD : IVORY, FIRE, c.i === 1 ? 0.237 : 0.191, 0.205);
  if (!c.hasPin || c.after > 0.24) return;
  const p = c.pin.tip,
    t = c.after;
  if (c.i < 2 && s.left) {
    const k = 1 - gate(t, 0.072, 0.238),
      v = out(t / 0.131),
      past = c.past[min(3, max(0, c.n - 1))];
    const source = s.mix(c.pose.inner, c.pose.tip, 1.16),
      a = c.n ? past.tip : p;
    const point = s.at(s.mix(a, source, 0.51), (c.i ? 1 : -1) * 0.63, v * 0.65, 0.41);
    s.bend(source, point, a, c.i ? GOLD : IVORY, RUSH, 0.258, k * 1.75, s.count(5, 2), 0.36, 0.14);
    if (c.i === 1 && s.left) {
      const face = s.at(p, 0, 0.21, -0.15);
      s.bend(
        face,
        s.at(face, -0.71, 0.46, 0.35),
        s.at(face, -1.18 * v, 0.09, 0.04),
        IRON,
        FLAME,
        0.209,
        k * 1.68,
        s.count(4, 2)
      );
    }
  }
  s.face(c.yaw2 + (c.i === 1 ? PI * 0.5 : 0));
  spall(s, p, t, c.i === 2 ? GOLD : IRON, SHINE, s.count(8, 3), 5, 2.25, c.i === 2 ? 1.45 : 0.46, 17, 0.249, 1.21, c.i);
}
function fall(s, c) {
  const t = c.after;
  if (t < 0) {
    const u = gate(c.open, 0.41, 0.76),
      k = gate(c.open, 0.58, 0.94);
    if (!u) return;
    const tip = c.pose.tip;
    s.line(tip, c.pose.hand, GOLD, EDGE, 0.194, 1.46 * u, 0.063, 0.48 * u);
    follow(s, c, 'tip', FIRE, FLAME, 0.29, 1.46 * u, 0.229);
    if (k > 0) {
      for (let j = 0; j < s.count(4, 2) && s.left; j++) {
        const side = j % 2 ? -1 : 1,
          r = side * (0.26 + 0.13 * j);
        const source = s.at(tip, r * 0.37, 0.08, -0.043),
          tail = s.at(tip, r * 2.05, 1.18 + k * 1.55, -0.53 - j * 0.21);
        s.bend(
          source,
          s.at(source, r * 1.72, 0.64, -0.3),
          tail,
          j === 1 ? GOLD : FIRE,
          FLAME,
          0.262,
          1.63 * k,
          s.count(4, 2),
          0.16,
          0.11,
          j
        );
      }
    }
    return;
  }
  if (!c.hasPin || t > 0.62) return;
  const p = s.flat(c.pin.base, 0, 0.11, 0.18),
    v = 1 - gate(t, 0.063, 0.33);
  s.line(p, s.at(p, 0.03, 2.94, -0.12), IVORY, RUSH, 0.345, 1.52 * v, 0.126, 0.082);
  // A book closing. Two sheets fold onto the floor beside the sword.
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const k = out(t / 0.31),
      tip = s.at(p, j * (0.17 + 1.31 * k), 1.9 * (1 - k) + 0.16, -0.26);
    s.bend(p, s.at(p, j * 0.81, 0.27, 0.17), tip, FIRE, FLAME, 0.312, 1.72 * v, s.count(5, 2));
    if (s.left) {
      const root = s.at(p, 0.44 * j, 0.129, 0.083),
        fold = s.at(tip, 0.11 * j, 0.27, 0.39);
      s.bend(
        fold,
        s.at(root, 0.86 * j, 0.11, 0.29),
        root,
        GOLD,
        RUSH,
        0.26,
        1.86 * v,
        s.count(4, 2),
        0.24,
        0.27,
        j + 1
      );
      if (!s.low && s.left)
        s.line(fold, s.at(fold, 0.22 * j, 0.72 * wave(k), -0.16), IVORY, SHINE, 0.154, v * 1.6, 0.068, v * 0.21);
    }
  }
  if (s.left) spall(s, p, t, IRON, CHIP, s.count(17, 4), 4.74, 5.41, 2.65, 16, 0.6, 1.29);
}
export function burns(s, c, d) {
  const lines = d.moveFx?.lines ?? empty;
  let n = 0;
  for (const l of lines) if (l.alive && s.app.allows(l.attack)) n++;
  for (const l of lines) {
    if (!l.alive || !s.app.allows(l.attack) || !s.left) continue;
    const p = s.pt(l.ax, 0.128, l.az),
      b = s.pt(l.bx, 0.128, l.bz),
      t = l.age;
    const strength = 1 - gate(t, l.life - 0.58, l.life);
    const v = !l.act ? gate(t, l.arm - 0.18, l.arm + 0.06) : 0;
    const a = min(s.left, Math.ceil(s.left / n--));
    // One taper inside the true extent of each burning line. The spaces
    // between the four chords of Heaven-Splitting Fall are real escapes.
    s.line(p, b, IRON, GRAIN, 0.159, strength * (0.65 + 0.45 * v), 0.13, 0.49 * strength, l.id);
    for (let i = 0; i < min(7, a - 1) && s.left; i++) {
      const u = (i + 0.44) / min(7, a - 1),
        r = rand(i + 17 * l.id);
      const f = fract(r + t * (1.83 + 0.65 * r));
      const x = s.mix(p, b, u);
      s.line(
        x,
        s.off(x, 0.11 * sin(i + f * 7), 0.19 + 0.4 * wave(f), -0.057),
        v && i % 2 ? GOLD : FIRE,
        FLAME,
        0.196,
        strength * (0.56 + 0.54 * wave(f)) * (0.87 + 0.22 * v),
        0.061,
        0.11 * strength,
        i
      );
      if (i === 0 && v > 0.5 && f > 0.9) shed(s, x, GOLD, "'", 0.92, 0.45, i + l.id, -2);
    }
  }
}
export const incense = {
  ashRain: rain,
  severingWind: glide,
  twinEmbers: glide,
  needles: point,
  petals,
  emberWhirl: whirl,
  heavenFall: fall,
  burningCross: cross,
  zigzag: glide,
  flitLotus: petals,
  needleDart: point,
  wristFlick: willow,
};
