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
import { bevel, footfall, whisk, pressure } from './trace.js';
import { wick, catchLight, corona, flakes, heelDust } from './ceremony.js';

import { CONTACT } from './strokes.js';

const levels = ['', 'fx-pd1', 'fx-pd2', 'fx-pd3', 'fx-pd3', 'fx-pd5', 'fx-pd5', 'fx-pd7'];

// A skid runs opposite the escaping foot. A lean has no displacement,
// so the glint stays on the guard and the foot never draws a track.
function escape(s, q) {
  const p = s.p,
    h = s.hero,
    now = p.position,
    live = p.state === 'roll',
    t = q.age;
  const lean = q.a === 'fx-lean',
    back = q.a === 'fx-stepBack';
  const u = sat(t / (lean ? 0.417 : back ? 0.37 : 0.44)),
    k = 1 - gate(u, 0.23, 1);
  if (k < 0.07) return;
  s.axis(q.vx, q.vz);
  if (lean) {
    if (!live || !h.drawn) return;
    const f = h.now;
    s.face(p.yaw);
    wick(s, f.tip, f.base, u, STEEL, 0.213, 1.88, 0.54, CONTACT);
    // The time cue bends with the shoulder behind the guard. Follow the
    // torso, including interrupted leans. Nothing extends past the feet.
    const h0 = bone(s.pt(), p.rig?.chest, now, 0.16);
    for (let side = -1; side <= 1 && s.left; side += 2) {
      const a = s.at(h0, 0.31 * side, -0.36, 0.21),
        m = s.at(h0, 0.68 * side, 0.13, 0.037);
      const z = s.at(h0, 0.37 * side, 0.52, -0.26);
      s.ribbon(
        a,
        m,
        z,
        gate(u, 0.04, 0.66),
        gate(u, 0.31, 0.97),
        side < 0 ? MOON : STEEL,
        EDGE,
        0.183,
        1.41 * wave(u),
        s.count(4, 1),
        0.35
      );
    }
    if (s.left) {
      const a = s.mix(f.tip, f.base, soft(u));
      const b = s.at(a, -0.183, 0.039, -0.132);
      s.line(b, s.at(a, 0.186, -0.06, 0.142), MOON, CONTACT, 0.142, 1.46 * wave(u), 0.087, 0.72 * wave(u));
    }
    const arm = s.mix(f.base, f.tip, 0.32);
    if (s.left) s.line(arm, s.at(arm, 0.038, 0.185, -0.29), MOON, THREAD, 0.142, wave(u) * 1.06);
    for (let j = -1; j < 2 && s.left; j += 2) {
      const a = s.flat(now, 0.172 * j, 0.094, 0.032);
      const b = s.at(a, 0.087 * j, 0.025, 0.21 * wave(u));
      s.line(a, b, STEEL, GRAIN, 0.174, k * 0.97);
    }
    return;
  }
  const side = back ? -1 : 1,
    w = back ? 0.87 : 1,
    len = now.distanceTo(q.p);
  const r = out(u),
    from = q.p;
  for (let j = -1; j < 2 && s.left; j += 2) {
    const a = s.at(from, 0.21 * j, 0.019, -0.08),
      b = s.at(a, (0.15 + 0.32 * r) * j, 0.23 * wave(u), -(0.29 + 0.67 * r) * w);
    s.line(a, b, back ? MOON : STEEL, GRAIN, 0.23, 1.31 * k, 0.134, 0.46 * k);
    if (s.left) {
      const c = s.at(b, j * 0.09, 0.088, 0.21);
      s.line(c, b, STEEL, THREAD, 0.147, k * 1.18, 0.084, k * 0.36);
    }
    if (!s.low && s.left) s.line(b, s.at(b, 0.067 * j, 0.068, -0.18), STEEL, MIST, 0.231, 0.58 * k);
    if (t < 0.12 && s.tick) s.bit(a, j * 0.28 - s.x, 0.4 + rand(j + 6), -s.z, STEEL, ',', 0.21, -8.1);
  }
  for (let i = 0; i < s.count(5, 1) && s.left; i++) {
    const j = i % 2 ? 1 : -1,
      side = (1.93 + 1.34 * rand(i + 2)) * j;
    s.kick(
      s.at(from, j * 0.171, 0.024, 0.021),
      s.z * side - s.x * 1.16,
      1.16 + rand(i),
      -s.x * side - s.z * 1.16,
      t - 0.009 * i,
      16,
      STEEL,
      0.161,
      1.37 * k,
      0.071,
      CHIP
    );
  }
  if (live && len > 0.17 && s.left) {
    const a = s.flat(now, side * 0.17, 0.102, -0.11),
      b = s.mix(a, q.p, min(0.81, 0.91 / max(0.02, len)));
    s.line(a, b, back ? STEEL : MOON, THREAD, 0.186, 1.27 * k, 0.105, 0.39 * k);
    if (back && s.left) {
      const f = s.flat(now, -0.28, 0.136, -0.142);
      s.line(f, s.at(f, -0.117, 0.096, -0.42), STEEL, CHIP, 0.17, 1.24 * k);
    }
    if (!s.low && s.left && !back && u < 0.72) {
      const c = s.at(a, -0.24, 0.247, 0);
      s.bend(
        c,
        s.at(c, 0.02, 0.24, -0.284),
        s.at(b, -0.27, 0.263, -0.16),
        MOON,
        THREAD,
        0.156,
        wave(u * 1.19) * 0.93,
        3
      );
    }
  }
}
function slip(s, q) {
  const t = q.age,
    n = q.n,
    k = q.full,
    rank = min(7, n),
    gold = rank >= 5;
  const u = sat(t / (k ? 0.416 : 0.317)),
    v = out(u),
    heat = 1 - gate(u, 0.084, 0.978);
  if (heat < 0.03 || !s.app.allows(k ? levels[rank] : 'fx-pdString')) return;
  s.axis(q.vx, q.vz);
  const p = q.p,
    m = gold ? GOLD : k ? JADE : MOON;
  // The red dodge leaves the hero in a full dissolve. Push the contour
  // beyond the width of the ghost so the empty space remains legible.
  const room = k ? 0.126 + 0.376 * v : 0;
  // Two silver lips opening around an empty shape at the place the
  // attack missed. They move along the escape, never down the attack.
  for (let j = -1; j < 2 && s.left; j += 2) {
    const sign = j === 1 ? 0.71 : 1;
    const a = s.at(p, j * (0.176 + 0.221 * v + room), 0.12 + 0.28 * v, 0.09 + 0.51 * v + 0.39 * room);
    const b = s.at(p, j * (0.23 + 0.207 * v + 1.45 * room), 0.52 + 0.61 * v + 0.29 * room, -0.164);
    const c = s.at(p, j * (0.175 + 0.144 * v + 0.44 * room), 0.81 + 0.49 * v + 0.53 * room, -(0.64 + room) * sign);
    s.bend(a, b, c, m, EDGE, k ? 0.261 : 0.214, heat * 1.6, s.count(5, 2), 0.24, 0.39);
    if (s.left) s.line(a, s.mix(a, b, 0.46), STEEL, SHINE, 0.143, 1.82 * heat);
    if (!s.low && s.left && rank >= 2) {
      const r = s.at(a, j * 0.23, -0.141, -0.27);
      s.line(r, s.at(b, 0.147 * j, 0.064, -0.23), m, THREAD, 0.136, heat * 1.18);
    }
  }
  const total = s.count(3 + rank, rank >= 5 ? 2 : 1);
  for (let i = 0; i < total && s.left; i++) {
    const j = i % 2 ? -1 : 1,
      h = rand(i + 3);
    const start = s.at(p, j * (0.19 + 0.37 * h), 0.18 + rand(i + 2) * 0.97, -0.19 - h * 0.28);
    const x = 1.12 + h * 1.36;
    s.kick(
      start,
      s.z * j * x - s.x,
      0.98 + 1.54 * rand(i),
      -s.x * j * x - s.z,
      t - 0.006 * i,
      8.4,
      i % 3 ? m : IVORY,
      0.137,
      heat * 1.27,
      0.064,
      rank === 7 ? CHIP : THREAD
    );
    if (i < min(n, 3) && s.tick && t < 0.041) s.bit(start, -s.x, 0.71 + h, -s.z, m, rank > 4 ? '+' : "'", 0.173, -4);
  }
}
function streak(s, q) {
  const held = q.name === 'keep',
    u = sat(q.age / q.life),
    heat = 1 - gate(u, 0.14, 0.99);
  if (!s.app.allows(held ? 'fx-streakKept' : 'fx-streakLost')) return;
  const b = s.hero.now,
    live = s.hero.drawn && held;
  s.face(q.yaw);
  if (held && live) {
    wick(s, b.base, b.tip, u, GOLD, 0.185, 1.66, 0.43, CONTACT);
    // Draw two converging highlights on the actual guard. The pieces
    // join the hand. A broken streak throws its pieces the other way.
    if (q.n >= 3) {
      const clasp = s.mix(b.base, b.tip, 0.104);
      for (let j = -1; j <= 1 && s.left; j += 2) {
        const a = s.at(clasp, 0.52 * j, -0.34, -0.06);
        const m = s.at(clasp, 0.47 * j, 0.24, 0.148);
        s.ribbon(a, m, clasp, gate(u, 0, 0.534), gate(u, 0.28, 0.91), GOLD, EDGE, 0.201, 1.56 * wave(u), s.count(4, 1));
      }
    }
  }
  const count = min(q.n, s.count(7, 3)),
    p = live ? b.base : q.p;
  for (let i = 0; i < count && s.left; i++) {
    const side = i % 2 ? 1 : -1,
      k = (i + 0.5) / count;
    if (held && live) {
      const a = s.mix(b.base, b.tip, 0.068 + 0.54 * k);
      const r = s.at(a, 0.083 * side, 0.086 + 0.147 * u, -0.08);
      s.line(a, r, GOLD, CONTACT, 0.117, heat * 0.96);
    } else if (!held) {
      const a = s.at(p, 0.19 * side, 0.19 * k, 0.09);
      const split = q.n >= 3,
        v = split ? out(u) * (0.67 + 0.51 * k) : (0.39 + 0.46 * k) * out(u);
      const b = s.at(a, side * (0.09 + v), u * (0.33 + k) - 2.38 * u * u, -0.58 * u * k);
      const dot = s.at(b, 0.07 * side, 0.16 * (1 - u), 0.08);
      s.line(b, dot, i % 3 ? IRON : IVORY, CHIP, 0.163, heat * 1.47, 0.053, 0.29 * heat, i);
      if (split && s.left) {
        const a = s.at(b, -side * (0.092 + 0.14 * u), 0.19 * u, 0.077);
        s.line(b, a, i % 3 ? IRON : GOLD, EDGE, 0.158, heat * 1.42, 0.068, 0.31 * heat, i);
      }
    }
  }
}
export function evasion(s, e) {
  const a = e.exit.latest(),
    r = e.defense.latest(),
    m = e.tempo.latest();
  if (a.live) slip(s, a);
  if (s.left && r.live && r.tag === 'roll' && s.app.allows(r.a)) escape(s, r);
  if (s.left && m.live) streak(s, m);
}
