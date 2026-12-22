import { sin, cos, min, max, abs, floor, PI, tau, rand, out, gate, sat, wave, spin, fract, empty } from './pen.js';
import {
  GOLD,
  PEARL,
  IVORY,
  IRON,
  STEEL,
  EDGE,
  FLAME,
  CHIP,
  MIST,
  BEAD,
  RAY,
  THREAD,
  SHINE,
  GRAIN,
  RUSH,
} from './strokes.js';
import { copper, scatter } from './highstorm.js';
import { spall, follow, shed, splitGround } from './motion.js';

// Tian Lei's ranged casts. The mobile light is allowed to outlive the
// pose. Never use the pose clock as a proxy for a launch or a collision.
function fan(s, c, net) {
  const u = c.open,
    h = gate(u, 0.08, 0.84),
    n = s.count(net ? 4 : 3, 2);
  // Trace the two forming banks in the space between the fists. They
  // close down to a bright pinch as the palms separate to throw.
  for (let i = 0; i < 2 && s.left; i++) {
    const p = i ? c.pose.off : c.pose.hand,
      l = i ? 1 : -1;
    s.dot(p, i ? GOLD : IVORY, 0.24 + 0.09 * h, 1.62 * h, SHINE, i);
    const v = 1.16 - 0.42 * gate(u, 0.71, 1);
    for (let j = 0; j < n && s.left; j++) {
      const w = j / (n - 1),
        a = (w - 0.5) * 1.8 + u;
      const r = v * (0.77 + 0.36 * w) * h * yoke(u, j);
      const crest = s.at(p, l * r * (net ? 1.36 : 0.72), (0.26 + 0.5 * w) * r, -0.39 * r);
      const q = net
        ? s.at(p, l * r * cos(a), r * sin(a), -0.68)
        : s.at(p, l * (0.51 + r * w), 1.12 * r - 0.68, -1.17 * r);
      s.bend(
        p,
        crest,
        q,
        j === 0 ? IVORY : j === 1 && net ? PEARL : GOLD,
        j === 0 ? SHINE : EDGE,
        0.205,
        h * 1.56,
        s.count(4, 2),
        0.26,
        0.26,
        j
      );
    }
  }
}
function yoke(u, j) {
  return 0.8 + 0.19 * sin(u * 4.1 + j * 3.69);
}
export function spiral(s, c, d, e) {
  const wheel = c.name === 'sunWheel',
    net = c.name === 'stormCage';
  const u = c.open,
    k = gate(u, 0.083, 0.78);
  if (c.form && wheel) {
    const p = c.pose.hand,
      m = 0.35 + 0.56 * k,
      sp = c.t * 10;
    for (let j = 0; j < 2 && s.left; j++) {
      const a = sp + j * PI,
        tip = tooth(s, p, a, m),
        back = tooth(s, p, a - 1.86, m * 0.61);
      s.bend(
        tip,
        tooth(s, p, a - 0.82, m * 1.89),
        back,
        j ? IVORY : GOLD,
        EDGE,
        0.246,
        1.91 * k,
        s.count(6, 3),
        0.33,
        0.36,
        j
      );
      if (s.left)
        s.bend(tip, tooth(s, p, a - 0.91, m * 0.71), p, j ? GOLD : IRON, SHINE, 0.164, 1.54 * k, s.count(4, 2));
    }
    if (!s.low) follow(s, c, 'hand', GOLD, EDGE, 0.28, 1.68 * k, 0.159, 0.1, 8);
    return;
  }
  if (c.form) return fan(s, c, net);
  const z = e.bolts.latest();
  if (!net && z.name === c.name && z.live && z.tag === 'release') {
    const h = 1 - gate(z.age, 0.034, 0.175);
    // Left and right strokes are registered by the actual throw, even
    // if the fairness guard delayed or skipped one.
    const p = z.p,
      m = c.pose.hand.distanceToSquared(p) < c.pose.off.distanceToSquared(p) ? -1 : 1;
    for (let j = 0; j < s.count(3, 2) && s.left; j++) {
      const x = (j & 1 ? -m : m) * (0.34 + 0.32 * j);
      const tip = s.at(p, x * 0.56, 0.27 + 0.21 * j, -0.79 * h);
      s.bend(p, s.at(p, x, 0.13, -0.22), tip, j ? IRON : GOLD, SHINE, 0.199, 1.53 * h, s.count(4, 2), 0.26, 0.11, j);
    }
    spall(s, p, z.age, IVORY, THREAD, s.count(6, 2), 4.2, 1.85, 1.25, 19, 0.24, 0.91);
  }
}

// The default shot field already supplies the turbulent envelope. Each
// small dart gets a separate, much shorter quill, with light at its tip.
export function quill(s, q, left) {
  const net = q.attack === 'stormCage',
    hang = q.phase === 'hang';
  const n = hang ? gate(0.44 - (q.delay - q.age), 0, 0.43) : 1;
  const a = q.seed + q.age * (hang ? 3.92 : 10.8);
  s.axis(q.dx, q.dz);
  if (hang) {
    const r = 0.47 + 0.61 * n;
    for (let j = 0; j < 2 && s.left > left; j++) {
      const x = r * cos(a + j * PI),
        y = r * sin(a + j * PI);
      const k = s.at(q, x * 1.47 - y * 0.83, y * 1.47 + x * 0.83, -0.36);
      const b = s.at(q, -y * 0.81, x * 0.81, -0.43 - 0.53 * n);
      s.bend(
        s.at(q, x, y, 0.13),
        k,
        b,
        j === 0 ? GOLD : PEARL,
        SHINE,
        0.202,
        1.31 + 0.44 * n,
        min(3, s.left - left),
        0.42,
        0.39,
        j
      );
    }
    return;
  }
  const L = min(q.path, net ? 2.4 : 1.39);
  if (L < 0.02 || s.left <= left) return;
  const w = net ? 0.69 : 0.36,
    v = gate(L, 0, 0.75);
  const down = q.y < 1.1 ? 0.157 : 0;
  const end = s.at(q, 0, 0.055 + down, -L);
  s.line(q, end, net ? GOLD : IVORY, RUSH, net ? 0.38 : 0.28, 1.78, 0.093, 0.21);
  for (let j = 0; j < 2 && s.left > left; j++) {
    const dir = j ? -1 : 1;
    const x = (0.78 + 0.25 * cos(a)) * dir * w,
      y = w * dir * sin(a);
    const tip = s.at(q, x, y * 0.49);
    const b = s.at(q, x * 1.8 * v, y, -0.53 * L);
    const c = s.at(end, -x * 0.08, y * 0.2);
    s.bend(
      tip,
      b,
      c,
      net && j === 1 ? PEARL : j ? GOLD : IRON,
      SHINE,
      net ? 0.21 : 0.179,
      v * 1.73,
      min(s.left - left, s.count(3, 1)),
      0.36,
      0.28,
      j
    );
  }
  if (!s.low && s.left > left) s.line(s.flat(q), s.flat(end), GOLD, GRAIN, 0.264, 0.87, 0.094, 0.1);
}
// The next pod charges just before its release, including at reduced
// detail. A suspended charge has no travel direction until it is aimed.
export function punctuate(s, q) {
  if (q.attack === 'goldenRain') {
    s.axis(q.dx, q.dz);
    s.line(s.at(q, 0, 0.035, 0.19), s.at(q, 0, 0, -min(1.04, q.path)), GOLD, SHINE, 0.368, 1.91, 0.172, 0.6);
    return;
  }
  const waiting = q.phase === 'hang',
    h = waiting ? gate(0.49 - q.delay + q.age, 0, 0.49) : 1;
  if (waiting) {
    // Maintain a minimum at tiny and distant settings. The next
    // sphere pulls a pale filament above the ring.
    s.dot(q, GOLD, 0.62 + 0.146 * h, 1.07 + 0.32 * h, BEAD);
    if (h > 0.05 && s.left) {
      s.axis(q.dx, q.dz);
      const t = 0.29 + 0.72 * h;
      s.line(
        s.at(q, 0.56 * t, 0.46 * t),
        s.at(q, 0.85 * t, 1.77 * t, -0.64),
        IVORY,
        SHINE,
        0.26 + 0.114 * h,
        (1.44 + 0.36 * h) * gate(h, 0, 0.35),
        0.077,
        0.27 * h
      );
    }
  } else s.line(s.off(q, 0, 0.49), s.off(q, 0, 0.96), IVORY, SHINE, 0.397, 1.84, 0.09, 0.19);
}
function tooth(s, q, a, r, h = 0) {
  // Match _drawDisc's two rotating notches and its slightly tilted rim.
  return s.off(q, r * cos(a), r * 0.094 * sin(a) + h, r * 0.9 * sin(a));
}
function wheels(s, q) {
  const back = q.phase === 'back',
    stop = back && q.wait > 0;
  const live = !q.done,
    spin = q.spin,
    pulse = stop ? 1 - gate(q.wait, 0, q.hang) : 0;
  const heat = live ? 1 : 0.43,
    r = 0.854;
  const color = back ? PEARL : GOLD;
  s.axis(q.dx, q.dz);
  for (let j = 0; j < 2 && s.left; j++) {
    const a = spin + j * PI,
      lead = tooth(s, q, a, r);
    // Each blade curls into the eye. The leading edge winds up at
    // the turn, while the translation wakes disappear completely.
    const knot = tooth(s, q, a - 0.88, r * (1.96 + pulse * 0.42), 0.12);
    const wing = tooth(s, q, a - 1.96, r * 0.91, -0.031);
    s.bend(lead, knot, wing, color, SHINE, 0.273, heat * 1.87, s.count(5, 2), 0.41, 0.49, j);
    if (s.left)
      s.bend(
        lead,
        tooth(s, q, a - 1.65, 0.57),
        q,
        j ? GOLD : IVORY,
        EDGE,
        0.214,
        heat * 1.79,
        s.count(4, 1),
        0.54,
        0.63,
        j
      );
    if (!live || !s.left) continue;
    if (stop) {
      s.bend(
        tooth(s, q, a, r + 0.08),
        tooth(s, q, a - 0.54, r * 1.93),
        tooth(s, q, a - 1.37, r * 1.42),
        j ? PEARL : GOLD,
        RAY,
        0.155,
        1.37,
        s.count(4, 2),
        0.43,
        0.37
      );
    } else {
      const w = j ? r : -r;
      const len = back ? (q.leg ? 1.16 : 2.19) : min(q.path, 2.12);
      const tip = s.at(q, w, 0.02),
        end = s.at(q, w * 0.74, 0.07, -len);
      const crest = s.at(q, w * 1.59, 0.106, -0.44 * len);
      s.bend(tip, crest, end, back ? PEARL : IRON, RUSH, 0.298, 1.66, s.count(5, 2), 0.25, 0.21, j);
    }
  }
  if (!s.low && live && s.left) {
    s.dot(s.flat(q), back ? PEARL : IRON, 0.83, 0.85, MIST);
    if (s.bits && s.tick) shed(s, tooth(s, q, spin, r), GOLD, '/', 0.61, 1.24, spin, 3);
  }
}

// Set the falling palms apart from the vertical sky strikes. The air
// rolls outward off each wrist. The two curves split at the real landing.
export function volley(s, c, d, e) {
  const u = c.open;
  if (c.i === 0) {
    if (!c.form) return;
    const k = gate(u, 0.12, 0.86);
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const p = j < 0 ? c.pose.hand : c.pose.off;
      s.dot(p, GOLD, 0.27 + 0.11 * k, 1.73 * k, SHINE);
      for (let n = 0; n < s.count(3, 1) && s.left; n++) {
        const lift = 0.7 + (1.38 + 0.61 * n) * k;
        const a = s.at(p, j * (0.48 + 0.39 * n) * k, lift, -0.38 * n);
        s.fork(p, a, n === 1 ? PEARL : GOLD, 0.177, k * 1.54, s.count(5, 3), 0.34, n * 21 + j + floor(c.t * 15));
      }
    }
    return;
  }
  const t = c.after;
  if (c.form) {
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const limb = j === 1 ? 'off' : 'hand',
        a = c.pose[limb];
      const r = gate(u, 0.27, 0.84),
        l = gate(u, 0.46, 1);
      const tip = s.at(a, j * (1.63 + 0.43 * r), 0.5 + l * 2.53, -0.82 * r);
      s.bend(
        a,
        s.at(a, j * (1.92 + 0.66 * l), -0.11, -0.13),
        tip,
        GOLD,
        SHINE,
        0.347,
        r * 1.95,
        s.count(6, 3),
        0.18,
        0.17,
        j
      );
      if (s.left) {
        const b = s.at(tip, -0.46 * j, 0.78 * l, -0.32);
        s.fork(a, b, IRON, 0.181, r * 1.72, s.count(5, 2), 0.39, 3 * j + floor(12 * c.t));
      }
      if (!s.low) follow(s, c, limb, IVORY, EDGE, 0.333, 1.65 * r, 0.173, 0.32, 6);
    }
    return;
  }
  if (t > 0.66 || !c.hasPin) return;
  const land = e.leaps.latest();
  const p = s.flat(land.tag === 'dragon:land' && land.move === c.name && land.live ? land.p : c.pin.base);
  const k = 1 - gate(t, 0.059, 0.34),
    pulse = out(t / 0.21);
  const r = c.b.ring ?? 2.8;
  s.face(c.yaw2);
  if (k > 0.055)
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const hand = j < 0 ? c.pin.hand : c.pin.off;
      const end = s.at(p, j * r * (0.37 + 0.58 * pulse), 0.28 + 1.42 * pulse, -0.67);
      const angle = s.flat(p, j * r * 0.86, 0.13, 0.28);
      s.bend(hand, angle, end, IRON, EDGE, 0.43, k * 1.97, s.count(5, 2), 0.27, 0.51, j);
      if (s.left)
        s.bend(
          s.at(end, 0, -0.08, 0.41),
          s.at(angle, 0.17 * j, 0.72, -0.31),
          s.at(p, j * 0.49, 0.13),
          GOLD,
          SHINE,
          0.21,
          k * 1.82,
          s.count(4, 2),
          0.52,
          0.7,
          j
        );
      if (!s.low && s.left) s.fork(hand, angle, IVORY, 0.197, k * 1.4, 4, 0.293, j);
    }
  if (s.left) splitGround(s, p, t / 0.66, r, s.count(5, 2), GOLD, 1.33, 0.31, 0.16, GRAIN, 0.82);
  if (s.left) spall(s, p, t, IRON, CHIP, s.count(14, 4), 5.9, 4.68, 3.1, 16, 0.59, 1.53);
}
function thunder(s, d, e) {
  // Use the named strike, not the actor's current move. The sixth
  // strike can be discharging as he starts the final descent.
  for (const q of d.fx?.strikes ?? empty) {
    if (!q.alive || !s.left || !s.app.allows(q.attack)) continue;
    if (q.attack === 'thunderfall') {
      copper(s, q, max(0, s.left - s.count(21, 6)));
      continue;
    }
    if (q.attack !== 'skyVolley') continue;
    const k = gate(q.t / q.at, 0.22, 0.99),
      p = s.pt(q.x, 0.17, q.z);
    if (k < 0.08) continue;
    const u = floor(q.t * 15);
    const a = s.off(p, 0.17, 0.75 + k * 1.81, -0.16);
    s.fork(p, a, GOLD, 0.201, k * 1.42, s.count(4, 1), 0.48, u + q.x);
    if (s.left && q.flashed) {
      const b = s.off(a, 0.57 * sin(q.x * 6), 0.6, 0.43 * cos(q.z));
      s.fork(s.mix(p, a, 0.39), b, PEARL, 0.174, k * 1.44, s.count(3, 1), 0.48, u + q.z);
    }
  }
  for (const q of e.shards.list) {
    if (q.live && q.name === 'thunderfall' && s.left && s.app.allows(q.name)) {
      scatter(s, q, max(0, s.left - s.count(23, 6)), true);
      continue;
    }
    if (!q.live || q.name !== 'skyVolley' || !s.left || q.age > 0.391 || !s.app.allows(q.name)) continue;
    const t = q.age,
      h = 1 - gate(t, 0.033, 0.24),
      k = out(t * 7.8);
    const p = q.p;
    for (let j = 0; j < s.count(4, 2) && s.left && h > 0.04; j++) {
      const a = spin(j) + q.at;
      const b = s.polar(p, a, q.a * (0.17 + 0.65 * k), 1.18 + 2.68 * rand(j + q.at));
      const stem = s.polar(p, a, q.a * 0.42 * k, 0.25 + 0.53 * k);
      s.fork(stem, b, j % 2 ? PEARL : IVORY, 0.19, h * 1.72, s.count(4, 2), 0.44, floor(t * 15) + j);
      if (s.left) s.line(p, stem, GOLD, SHINE, 0.225, h * 1.62);
    }
    spall(s, p, t, GOLD, SHINE, s.count(8, 2), 6.7, 4.28, 2.94, 19, 0.391, 1.37, q.at);
  }
}

// Heaven's Lantern. Ground currents remain readable even if the high
// part of the orb has already risen above the gameplay camera.
export function lantern(s, c, d, e) {
  const q = e.lens.latest();
  if (!c.form || !q.live || q.name !== 'orb') return;
  const u = c.u,
    k = gate(u, 0.015, 0.56),
    clench = gate(u, 0.77, 0.986),
    b = c.pose.base;
  const tier = s.count(6, 3),
    r = q.a;
  const face = d.yaw;
  // Each current peels off one tile and rises along one bowed stroke.
  // The crest never crosses his core. Contrasting pulses climb the bend.
  for (let j = 0; j < tier && s.left; j++) {
    const l = j % 2 ? 1 : -1;
    const a = face + l * (1.03 + 0.66 * (j >> 1) + 0.51 * u);
    const root = s.polar(s.flat(b), a, (1.93 + 2.39 * k + 1.07 * rand(23 + j)) * (1 - 0.59 * clench), 0.036);
    const end = s.polar(q.p, a - 0.27 * l, r * 0.79, -0.58 * r);
    const crest = s.polar(s.flat(b), a + l * 0.66, 1.87 + 1.94 * k + 0.89 * rand(j) - clench, 1.3 + 0.37 * q.p.y);
    const t = fract(u * 2.74 + 0.314 * j);
    const col = j === 1 || j === 4 ? PEARL : j % 3 ? GOLD : IRON;
    const hot = (0.37 + 0.64 * k) * (0.94 + 0.54 * wave(t)) * (1 - 0.34 * clench);
    s.ribbon(
      root,
      crest,
      end,
      min(1, t * 1.34),
      max(0, t * 1.34 - 0.57),
      col,
      SHINE,
      0.279,
      hot * 1.51,
      s.count(5, 3),
      0.29,
      j
    );
    if (!s.low && s.left) {
      const tag = s.q(root, crest, end, 0.04 + 0.1 * t);
      s.bend(
        tag,
        s.mix(root, tag, 0.23),
        s.polar(root, a + 0.59, 0.7),
        GOLD,
        GRAIN,
        0.265,
        hot * 1.38,
        2,
        0.19,
        0.17,
        j
      );
    }
    if (s.tick && s.bits && t < 0.25)
      s.bit(root, -sin(a) * 1.94, 3.45 + 1.18 * rand(j), -cos(a) * 1.93, col, "'", 0.22, 0.3);
  }
}
// The sun has a hot equator and a broken crown. At release stretch the
// back of that crown up the incoming path, never past the front of the orb.
function crown(s, q, L) {
  const p = q.p,
    r = q.a,
    t = s.now,
    back = L.phase === 'back',
    push = L.phase === 'push';
  const fly = L.phase !== 'gather',
    n = s.count(fly ? 6 : 5, 3);
  if (fly && L.s) s.axis(L.s.dx, L.s.dz);
  const y = fly && !back && !push && L.s ? min(1.3, max(0, (L.s.y0 - L.s.yTo) / L.s.yLen)) : 0;
  const speed = fly && !push ? gate(L.s?.age ?? 0, 0, 0.15) : 0;
  const spin = t * (back ? -5 : push ? 1.77 : fly ? 3.46 : 2.79);
  for (let j = 0; j < n && s.left; j++) {
    const a = spin + (tau * j) / n,
      h = sin(a),
      x = cos(a),
      f = 0.84 + 0.24 * rand(91 + j);
    const old = r * (1.25 + 0.96 * speed) * f;
    const point = s.at(p, r * 0.93 * x, r * 0.93 * h, r * 0.26);
    const tilt = r * (1.39 + 0.37 * f);
    const crest = s.at(p, tilt * (x - 0.51 * h), tilt * (h + 0.51 * x) + old * y * 0.25, -r * 0.35);
    const tail = s.at(p, -0.48 * r * h, 0.48 * r * x + old * y, -old);
    const color = back ? (j % 2 ? IVORY : PEARL) : j === 0 ? PEARL : j % 2 ? GOLD : IRON;
    const gain = (push ? 0.79 : fly ? 1.16 : 1) * q.b;
    s.bend(point, crest, tail, color, SHINE, 0.31, 1.68 * gain, s.count(5, 3), 0.22, 0.21, j);
    if (!s.low && s.left && j % 2 === 0) {
      const b = s.at(point, -h * 0.78 * r, x * 0.78 * r, -0.22 * r);
      s.line(point, b, color, EDGE, 0.219, 1.86 * gain, 0.11, 0.73 * gain, j);
    }
  }
  if (fly && speed && s.left) {
    const z = r * 1.91 * speed;
    s.line(s.at(p, 0, 0.24 * y, -0.24), s.at(p, 0, z * y, -z), back ? PEARL : GOLD, RUSH, 0.39, 1.57);
  }
}
function prominence(s, q) {
  const p = q.p,
    t = q.age,
    r = q.a;
  const sky = q.tag === 'him',
    held = q.tag === 'guard';
  const n = s.count(6, 3),
    lift = sky ? 1.17 : held ? 0.62 : 1;
  const color = sky ? PEARL : held ? IVORY : GOLD;
  // A set of vents opens from the impact itself, one after the other.
  // As the flash recedes just the tops split into small cooling flecks.
  for (let j = 0; j < n && s.left; j++) {
    const u = t - 0.11 * rand(j);
    if (u < 0 || u > 0.73) continue;
    const x = out(u / 0.22),
      a = (tau * j) / n + 0.11 + rand(12 + j) * 0.46;
    const h = (1 - gate(u, 0.081, 0.59)) * (sky ? 0.94 : lift);
    const head = x * (0.32 + wave(u / 0.76) * (0.9 + 1.49 * rand(j + 8))) * lift;
    const w = r * (0.69 + 0.52 * rand(j + 5)) * (held ? 0.77 : sky ? 0.95 : 1.04);
    const crest = s.polar(p, a + 0.13, w * x, head);
    const elbow = s.polar(p, a - 0.32, w * (x + 0.264), 0.14 * head);
    const root = s.polar(p, a - 0.09, w * (0.11 + 0.61 * gate(u, 0.16, 0.51)), 0.036 + head * 0.133);
    // Once broken, the flame loses its stem. Separate the rising
    // chips with irregular gaps instead of leaving a pinwheel.
    const breakAt = gate(u, 0.092, 0.33);
    const tail = 0.98 - 0.67 * breakAt;
    s.ribbon(
      crest,
      elbow,
      root,
      0,
      tail,
      j % 2 ? color : sky ? IVORY : IRON,
      breakAt > 0.67 ? CHIP : j % 2 ? SHINE : FLAME,
      0.27 - 0.057 * breakAt,
      1.63 * h,
      s.count(breakAt > 0.5 ? 2 : 4, 2),
      0.28,
      j
    );
    if (s.left && breakAt > 0.32) {
      const l = u - 0.07;
      const base = s.polar(p, a - 0.19, w * 0.63, 0.53);
      s.kick(
        base,
        4 * sin(a + 0.25),
        3.71 + 2.8 * rand(14 + j),
        4 * cos(a + 0.25),
        l,
        16,
        color,
        0.175,
        1.79 * h,
        0.051,
        CHIP
      );
    } else if (!s.low && s.left && h > 0.18) {
      s.line(
        crest,
        s.polar(crest, a + 0.72, 0.34, 0.24 + rand(j) * 0.78),
        color,
        THREAD,
        0.211,
        1.62 * h,
        0.088,
        0.13,
        j
      );
    }
    if (s.tick && s.bits && u < 0.183)
      s.bit(crest, 2.31 * sin(a), 1.52 + rand(j) * 2.15, 2.31 * cos(a), color, "'", 0.37, -12);
  }
  if (s.left && !sky) splitGround(s, p, t / 0.86, r, s.count(4, 2), GOLD, 1.35, -0.23, 0.28, GRAIN, 0.91);
  if (s.left) spall(s, p, t, color, GRAIN, s.count(13, 4), 6.4, 6.2, 3.2, 15, 0.82, 1.47);
}
export function tempest(s, c, d, e) {
  const L = d.ki?.shots?.lantern,
    q = e.lens.latest(),
    h = e.shards.latest();
  if (q.live && q.name === 'orb' && L?.on && s.app.allows('skyLantern')) crown(s, q, L);
  else if (h.live && h.name === 'lantern' && s.app.allows('skyLantern')) prominence(s, h);
  for (const b of d.fx?.shots ?? empty) {
    if (b.alive && b.kind === 'disc' && s.left && s.app.allows(b.attack)) wheels(s, b);
  }
  if (s.left) thunder(s, d, e);
}
