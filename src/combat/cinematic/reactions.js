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

import { evasion } from './evasion.js';
import { CONTACT } from './strokes.js';

// Some duelists enter an authored reaction directly, including the
// training demonstration. Other actors emit stagger with no payload.
// A break, crushed guard or flurry already owns the opening frame.
export function measure(s, e) {
  const d = s.d,
    r = d.brain?.react,
    h = e.contacts.latest(),
    b = e.balance.latest(),
    p = s.p;
  const heavy = (r?.kind === 'stagger' && r !== e.react) || e.staggerAt === s.now;
  const open = d.broken || (h.live && h.name === 'break');
  const crush = b.live && b.name === 'crush' && b.age < 0.163;
  const rise = d.posture > e.posture + 0.01 && e.posture >= 0;
  const hard = heavy && !crush && !open;
  if (hard || (!crush && !open && rise && h.live && h.age < 0.052 && h.name === 'hit' && !h.n && !h.art)) {
    const a = d.position,
      where = d.lockPoint?.(e.scratch) ?? a;
    if (ok(where) && ok(a)) {
      const q = e.balance.add(s.now, hard ? 'stagger' : 'posture', where.x, where.y, where.z, hard ? 0.59 : 0.308);
      q.yaw = d.yaw || 0;
      q.to.copy(a);
      q.a = sat(d.posture / max(1, d.maxPosture || 1));
      q.b = h.live && h.age < 0.1 && !!(h.art || h.move || h.heavy);
      if (!hard) q.p.copy(h.p);
    }
  }
  e.react = r;
  e.posture = d.posture ?? 0;
  if (p.state !== 'knockdown') e.dropped = false;
  else if (!e.dropped && p.stateT >= 0.3) {
    e.dropped = true;
    const reach = p.kdProne ? 0.6 : -0.6;
    const q = e.injury.add(
      s.now,
      'down',
      p.position.x + reach * sin(p.yaw),
      0.087,
      p.position.z + reach * cos(p.yaw),
      0.57
    );
    q.yaw = p.yaw + (p.kdProne ? 0 : PI);
    q.tag = 'fx-knockdown';
  }
}
function buckle(s, q) {
  const t = q.age,
    u = sat(t / q.life),
    v = out(u),
    p = q.p,
    crush = q.name === 'crush',
    slip = q.name === 'posture';
  if (!s.app.allows(crush ? 'gcd-crush' : slip ? 'fx-posture' : 'fx-stagger')) return;
  s.face(q.yaw);
  if (slip) {
    // A narrow bronze line bends toward the point, then closes. It
    // cannot be confused with the spreading gold of an actual break.
    const k = wave(u),
      z = (0.739 + 0.29 * q.a) * (1 - 0.51 * soft(u));
    for (let j = -1; j < 2 && s.left; j += 2) {
      const a = s.at(p, j * z, 0.17, -0.26),
        b = s.at(p, j * z * 0.4, -0.147, 0.063);
      s.line(a, b, GOLD, CONTACT, 0.164, 1.34 * k, 0.074, 0.58 * k);
      if (!s.low && s.left) s.line(a, s.at(a, -j * 0.17, 0.035, -0.12), IVORY, CHIP, 0.129, 0.83 * k);
    }
    return;
  }
  if (crush) {
    const k = 1 - gate(u, 0.062, 0.56);
    if (k > 0.08) s.dot(p, IVORY, 0.29, k * 2, CONTACT);
    for (let j = -1; j < 2 && s.left; j += 2) {
      const a = s.at(p, 0.19 * j * v, -0.27 * v, 0.063),
        b = s.at(a, 0.87 * j * v, -0.47 * v, 0.37 * v);
      s.line(a, b, IRON, CONTACT, 0.232, 1.79 * k, 0.136, 0.69 * k);
      if (s.left) s.line(b, s.at(b, j * 0.26, 0.23 * v, 0.04), GOLD, CHIP, 0.193, 1.54 * k);
    }
    for (let i = 0; i < s.count(11, 4) && s.left; i++) {
      const k = i % 2 ? 1 : -1,
        x = (1.26 + 2.66 * rand(i + 2)) * k;
      s.kick(
        p,
        x * s.z + s.x * 1.39,
        -0.39 + 1.55 * rand(i + 9),
        -x * s.x + s.z * 1.39,
        t - 0.014 * (i % 4),
        12.11,
        i % 3 ? IRON : IVORY,
        0.157,
        1.27 * (1 - u),
        0.068,
        CHIP
      );
    }
    return;
  }
  // A stagger is read from the shoulders and the dragging heel. Keep a
  // finishing blow's flare alone for its first three frames.
  const start = q.b ? 0.118 : 0.0,
    f = gate(t, start, start + 0.068) * (1 - gate(u, 0.24, 0.86));
  const a = s.d.position,
    h = (q.b ? 0.72 : 1.17) * f;
  if (h > 0.04) {
    for (let j = -1; j < 2 && s.left; j += 2) {
      const r = s.at(p, j * (0.38 + 0.41 * v), 0.146 + 0.189 * j, -0.17);
      const c = s.at(r, j * 0.178, 0.13 - 0.47 * u, -0.34 - 0.36 * v);
      s.line(r, c, IVORY, CHIP, 0.184, h * 1.21, 0.087, h * 0.51);
      if (s.left && !s.low)
        s.line(s.at(r, 0.073 * j, 0.186, 0.05), s.at(c, 0.13 * j, 0.019, 0.24), IRON, THREAD, 0.141, h * 0.91);
    }
  }
  if (t < 0.103 || !s.left || a.distanceToSquared(q.to) > 8.3) return;
  const z = s.flat(a, 0.123, 0.106, 0.17);
  for (let i = 0; i < s.count(6, 3) && s.left; i++) {
    const j = i % 2 ? 1 : -1,
      b = s.at(z, j * (0.16 + 0.18 * rand(i)), 0, 0.14);
    const p = s.at(b, j * (0.16 + 0.46 * rand(i + 13)) * v, 0.21 * wave(u) * rand(i + 5), (0.17 + 0.45 * v) * v);
    s.line(b, p, i % 3 ? STEEL : IRON, i % 2 ? GRAIN : MIST, i % 2 ? 0.139 : 0.267, (1 - u) * (0.91 + 0.21 * rand(i)));
  }
}
function body(s, q) {
  if (!q.tag) {
    q.tag = q.c
      ? 'fx-guardBreak'
      : q.name === 'burn' || (q.name === 'fire' && s.p.burnT > 0)
        ? 'fx-burn'
        : q.name === 'crash'
          ? 'fx-crash'
          : s.p.state === 'knockdown'
            ? 'fx-knockdown'
            : 'fx-hit';
  }
  if (!s.app.allows(q.tag)) return;
  const t = q.age,
    p = q.p,
    down = q.name === 'down',
    hard = q.tag === 'fx-knockdown',
    crash = q.tag === 'fx-crash',
    guard = q.tag === 'fx-guardBreak';
  s.face(q.yaw);
  if (down) {
    const u = sat(t / q.life),
      v = out(u),
      k = 1 - gate(u, 0.163, 0.94);
    for (let j = -1; j < 2 && s.left; j += 2) {
      const a = s.at(p, 0.18 * j, 0, 0.12),
        b = s.at(a, 0.88 * j * v, 0.034, 0.11 + 0.42 * v);
      s.line(a, b, STEEL, GRAIN, 0.216, 0.97 * k, 0.124, k * 0.44);
      if (s.left) s.line(b, s.at(b, 0.18 * j, 0.13 + 0.154 * wave(u), -0.09), STEEL, MIST, 0.32, 0.65 * k);
      if (s.tick && t < 0.14) s.bit(b, 1.24 * j * s.z, 0.79, -1.24 * j * s.x, STEEL, "'", 0.17, -7);
    }
    for (let i = 0; i < s.count(9, 3) && s.left; i++) {
      const yaw = q.yaw + 2.94 * sin(i + 2);
      s.kick(
        p,
        sin(yaw) * 3.41,
        0.96 + rand(i) * 0.96,
        cos(yaw) * 3.41,
        t - 0.016 * (i % 4),
        17,
        STEEL,
        0.135,
        k,
        0.047,
        CHIP
      );
    }
    return;
  }
  if (q.tag === 'fx-burn') {
    // A burn pulse never launches a new projectile. Give the shoulder
    // seam a few local cinders. The last warmth dies away in grey.
    const base = bone(s.pt(), s.p.rig?.chest, s.p.position, 0.136);
    const u = sat(t / q.life),
      h = 1 - gate(u, 0.17, 0.93),
      end = s.p.burnT < 0.079;
    for (let i = 0; i < s.count(6, 3) && s.left; i++) {
      const yaw = q.yaw + spin(i),
        a = s.polar(base, yaw, 0.28 + 0.1 * rand(i + 22), -0.23 + 0.41 * rand(i + 3));
      const r = s.polar(a, yaw + 0.18 * sin(u * 7 + i), 0.257 * u, 0.14 + 0.54 * u);
      const k = s.off(r, sin(i + u * 6) * 0.152, 0.22 + 0.26 * h, cos(4 * u + i) * 0.12);
      s.line(
        r,
        k,
        end ? STEEL : i % 3 ? FIRE : IRON,
        end ? MIST : FLAME,
        0.192,
        h * (end ? 0.74 : 1.39),
        0.062,
        h * 0.42
      );
      if (i < 2 && s.tick && u < 0.42)
        s.bit(r, sin(yaw) * 0.51, 0.94 + rand(i), cos(yaw) * 0.56, end ? STEEL : FIRE, "'", 0.26, -1.34);
    }
    return;
  }
  const light = q.tag === 'fx-hit' && !q.b && q.name === 'slash';
  const u = sat(t / (guard ? 0.42 : crash ? 0.387 : hard ? 0.27 : light ? 0.291 : 0.218)),
    k = 1 - gate(u, 0.092, 0.959);
  if (k < 0.03) return;
  const v = out(u),
    ink = guard ? GOLD : crash ? IRON : RED,
    w = guard ? 1.13 : hard || crash || q.b ? 1 : 0.77;
  s.dot(p, guard || crash ? IVORY : IRON, 0.243 * w, 1.72 * k, CONTACT);
  for (let j = -1; j < 2 && s.left; j += 2) {
    const a = s.at(p, j * 0.13, 0.14 * j, 0),
      b = s.at(a, j * (guard ? 0.83 : crash ? 0.61 : 0.31) * v, j * 0.28 * v, 0.74 * v * w);
    s.line(a, b, ink, CONTACT, 0.213 * w, 1.57 * k, 0.108, 0.51 * k);
    if (s.left && guard) {
      const z = s.at(b, j * 0.18, -0.49 * v, -0.121);
      s.line(b, z, STEEL, CHIP, 0.164, 1.52 * k, 0.103, 0.79 * k);
      if (!s.low && s.left) s.line(s.mix(b, z, 0.74), s.at(z, -j * 0.27, -0.09, 0), IRON, EDGE, 0.163, k);
    }
  }
  if (light && s.left) {
    // A hard red corner breaks away from the strike. It travels with
    // the recoil for a few frames, below the next opponent's windup.
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const h = j > 0 ? 0.46 : 0.069,
        x = j * (0.36 + (0.48 + 0.13 * j) * v);
      const tip = s.at(p, x, h - 0.407 * v * v, 0.157 + 0.418 * v);
      const root = s.at(p, x * 0.56, h + 0.064 - 0.272 * v * v, 0.138 + 0.089 * v);
      s.line(tip, root, j < 0 ? RUBY : IRON, CHIP, 0.179, k * 1.38, 0.096, k * 0.81);
    }
  }
  const count = guard || crash ? 13 : hard ? 9 : 5;
  for (let i = 0; i < s.count(count, 3) && s.left; i++) {
    const x = (i % 2 ? 1 : -1) * (0.76 + rand(i + 3) * 2.59),
      a = guard ? 1.44 : crash ? 3.91 : 3.27 * w;
    const speed = a * (0.52 + rand(i + 12) * 0.84);
    s.kick(
      p,
      x * s.z + s.x * speed,
      (crash || guard ? 1.21 : 0.22) + 2.2 * (rand(i + 4) - 0.5),
      -x * s.x + s.z * speed,
      t - 0.008 * (i % 4),
      crash ? 19 : 13.7,
      crash && i % 2 ? STEEL : guard && i % 3 ? IRON : ink,
      0.156 * w,
      1.39 * k,
      0.058,
      crash || guard ? CHIP : THREAD
    );
  }
}

function replenish(s, q) {
  const p = s.p,
    h = s.hero.now,
    empty = q.name === 'empty',
    camp = q.name === 'rest',
    retry = q.name === 'retry';
  if (!s.app.allows(empty ? 'fx-empty' : camp ? 'fx-rest' : retry ? 'fx-retry' : 'fx-heal')) return;
  const t = max(0, q.age - (retry ? 0.423 : 0)),
    u = sat(t / (retry ? 1.4 : q.life)),
    v = out(u),
    k = 1 - gate(u, 0.29, 0.97);
  if (!u) return;
  s.face(p.yaw);
  if (empty) {
    const root = s.at(p.position, -0.425, 0.98, -0.097);
    const from = s.at(root, -0.093, 0.173, 0.026),
      to = s.at(root, 0.077, -0.191, 0.078);
    const piece = s.at(root, -0.204 - 0.16 * v, -0.083 - 0.18 * u * u, -0.104);
    s.line(from, s.mix(from, to, v), IRON, CONTACT, 0.192, 1.69 * k, 0.11, k * 0.69);
    if (s.left) s.line(root, s.at(root, 0.105, 0.137, 0.062), GOLD, CONTACT, 0.142, 1.47 * k);
    if (s.left) s.line(piece, s.at(piece, 0.143, -0.083, 0.04), IRON, CHIP, 0.151, 1.25 * k);
    if (s.left) s.dot(s.at(root, -0.139, -0.21 - 0.35 * u * u, -0.072), GOLD, 0.143, k * 1.34, CHIP);
    return;
  }
  if (camp || retry) {
    const b = s.g.world?.bonfire;
    const p = q.p;
    // From the hearth to the player at rest, from the floor
    // up after a respawn. No beam to the bonfire if he is far away.
    for (let side = -1; side < 2 && s.left; side += 2) {
      const f = sat((u - (side === 1 ? 0.106 : 0.0)) * 1.23);
      const a = s.at(p, side * 0.37, 0.102, -0.24);
      const m = s.at(p, side * (retry ? 1.43 : 1.14), 0.86, -0.42);
      const z = s.at(p, side * 0.24, retry ? 2.26 : 1.82, 0.08);
      const tip = s.q(a, m, z, soft(f));
      if (s.left && f > 0.01)
        s.line(
          tip,
          s.q(a, m, z, soft(max(0, f - 0.16))),
          retry ? STEEL : IRON,
          FLAME,
          0.246,
          1.64 * wave(f),
          0.128,
          0.67 * wave(f)
        );
      if (!s.low && s.left)
        s.ribbon(a, m, z, gate(f, 0.16, 0.99), soft(f), retry ? MOON : GOLD, THREAD, 0.144, wave(f) * 1.42, 3);
    }
    if (camp && b && hypot(b.x - p.x, b.z - p.z) < 4.6) {
      const a = s.pt(b.x, 0.42, b.z),
        z = s.off(p, 0, 0.84, 0);
      for (let i = 0; i < s.count(3, 1) && s.left; i++) {
        const f = sat(t / (0.69 + 0.191 * i)),
          m = s.at(s.mix(a, z, 0.5), 0.91 * sin(i * 3.01 + 1), 0.86 + 0.54 * rand(i + 2), -0.093);
        s.ribbon(
          a,
          m,
          z,
          max(0, f * 1.38 - 0.48),
          min(1, f * 1.38),
          i % 3 ? IRON : GOLD,
          FLAME,
          0.236,
          1.81 * k * wave(f),
          s.count(4, 2)
        );
      }
    }
    for (let i = 0; i < s.count(9, camp ? 4 : 6) && s.left; i++) {
      const a = spin(i + 1),
        f = sat((u - 0.27 * rand(i + 1)) * 1.37),
        y = 0.084 + (0.77 + 1.06 * rand(i)) * (1 - (1 - f) ** 2);
      const from = s.polar(p, a + 0.39 * f, (retry ? 1.16 : 1.31) * (0.99 - 0.54 * f), y);
      const top = s.off(from, 0, 0.093 + 0.32 * rand(i + 3), 0);
      s.line(
        from,
        top,
        retry ? (i % 3 ? MOON : GOLD) : i % 2 ? IRON : IVORY,
        retry ? THREAD : CHIP,
        0.193,
        1.61 * wave(f) * k
      );
      if (i % 5 === 0 && s.tick && f > 0.22 && f < 0.77)
        s.bit(top, 0.114 * sin(i), 0.91, 0.136 * cos(i), camp ? IRON : GOLD, ':', 0.31, -0.74);
    }
    return;
  }
  const base = p.position;
  const chest = bone(s.pt(), p.rig?.chest, base, 0.21);
  if (u < 0.42) {
    const flask = bone(s.pt(), p.rig?.flask, chest, 0.044);
    if (p.rig?.flask?.visible && flask.distanceToSquared(chest) < 1.71) {
      catchLight(s, flask, sat(u / 0.42), GOLD, 1.08, 1.33);
      if (s.left) s.line(flask, s.at(flask, -0.176, 0.195, -0.143), IVORY, SHINE, 0.17, 1.33 * wave(u / 0.42));
    }
  }
  for (let j = -1; j < 2 && s.left; j += 2) {
    const a = s.at(base, j * 0.489, 0.157, -0.11);
    const m = s.at(base, j * (0.97 + 0.23 * v), 0.81, 0.22 * j);
    const b = s.at(chest, j * 0.238, 0.27, 0.046);
    s.ribbon(a, m, b, gate(u, 0.073, 0.917), gate(u, 0.017, 0.578), JADE, THREAD, 0.241, k * 1.54, s.count(6, 2));
    if (t < 0.54 && s.tick) s.bit(s.q(a, m, b, soft(u)), 0.16 * j, 1.15, 0.034, JADE, "'", 0.27, -3.14);
  }
  for (let i = 0; i < s.count(8, 3) && s.left; i++) {
    const f = sat((u - 0.29 * rand(i + 8)) * 1.53),
      a = spin(i) + f * 0.61;
    const p = s.polar(base, a, 0.48 - 0.18 * f, 0.13 + (1.12 + 0.59 * rand(i)) * soft(f));
    s.line(p, s.off(p, 0.01, 0.171, 0.028), i % 3 ? JADE : GOLD, CHIP, 0.131, 1.27 * wave(f));
  }
}
export function reception(s, c, d, e) {
  const hit = e.injury.latest(),
    b = e.balance.latest(),
    q = e.status.latest();
  if (hit.live) body(s, hit);
  if (s.left) evasion(s, e);
  if (s.left && q.live) replenish(s, q);
  if (s.left && b.live) buckle(s, b);
}
