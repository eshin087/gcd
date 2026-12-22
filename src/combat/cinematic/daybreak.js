// Tian Lei. Hand on the stone, foot planted, arms down and chest open,
// a short contraction, then the actual concussive ring. The native
// front still owns the damage footprint, the stone and the four calls.
import { sin, cos, max, floor, rand, out, gate, wave, fract, spin } from './pen.js';
import { FIRE, GOLD, IVORY, PEARL, STEEL, FLAME, CHIP, THREAD, SHINE, CONTACT } from './strokes.js';

function rise(s, c, p, u, storm) {
  const kindle = gate(u, 0, 0.045),
    lift = gate(u, 0.1, 0.65),
    fold = gate(u, 0.777, 0.945);
  const open = kindle * (1 - fold * 0.89),
    roll = u * (storm ? 6.3 : 4.3);
  // The lowest hand leads. The roots stay planted while their tips
  // lose weight, peel off and rise. Preserve the same two leading
  // flames in both quality settings.
  for (let j = 0; j < s.count(8, 2) && s.left; j++) {
    const f = j === 0 ? -1 : j === 1 ? 1 : sin(spin(j));
    const step = j === 0 ? 0.08 : j === 1 ? 0.33 : rand(421 + j);
    const v = fract(step + roll + 0.26 * u * rand(622 + j));
    const side = f * (0.57 + 0.15 * step + 0.095 * sin(roll * 2 + 5 * j)) * (1 - 0.45 * fold);
    const front = j < 2 ? -0.17 : cos(spin(j)) * 0.6;
    const h = 0.11 + v * (j < 2 ? 0.18 + 0.39 * lift : 0.32 + 0.78 * lift);
    const high = 0.84 + 0.54 * wave(v) + 0.61 * step + lift * (0.67 + 0.35 * sin(4.8 * roll + j));
    const root = s.at(p.base, side * 0.86, h, front);
    const bend = s.at(p.base, side * (1.43 + 0.21 * sin(0.8 + j + 4 * v)), h + 0.51 * high, front - 0.04);
    const tip = s.at(p.base, side * (0.54 + 0.61 * sin(j + roll * 3.8)), h + high, front - 0.19 * v);
    const k = open * (j < 2 ? 0.86 + 0.27 * wave(v) : wave(v) * 0.95);
    // A live coal in the hollow at the bottom of each lick.
    s.bend(
      root,
      bend,
      tip,
      storm || j % 3 ? FIRE : GOLD,
      FLAME,
      (j < 2 ? 0.51 : 0.35) * (1 - 0.25 * v),
      k * 1.27,
      s.count(3, 2),
      0.09,
      0.17,
      31 + j
    );
  }
  const hot = gate(u, 0.05, 0.38) * (1 - 0.43 * fold),
    a = p.hand,
    b = p.off;
  // A spark travels up the braced hand and only then jumps to
  // the opposite fist. In the second change it picks up a blue edge.
  if (s.left) s.dot(a, storm ? IVORY : GOLD, 0.19 + 0.13 * lift + 0.14 * fold, (0.65 * kindle + hot) * 1.27, SHINE);
  if (s.left) s.dot(b, storm ? PEARL : IVORY, 0.26 + 0.13 * fold, (0.78 + fold) * gate(u, 0.21, 0.43) * 1.76, SHINE);
  const r = 1.34 + 0.89 * roll;
  if (storm) {
    const j = floor(14 * c.t),
      charge = gate(u, 0.19, 0.39) * (1 - fold * 0.76);
    const lead = sin(r * 1.9) > 0 ? a : b,
      side = lead === a ? -1 : 1;
    const floorPt = s.at(p.base, side * (0.96 + 0.91 * wave(u)), 0.094, sin(r) * 0.85);
    s.fork(lead, floorPt, PEARL, 0.148, charge * 1.83, s.count(5, 2), 0.46, j);
    s.fork(a, b, STEEL, 0.163, gate(u, 0.59, 0.91) * 1.63, 4, 0.28, j + 83);
  } else {
    // Coils of lamp gold run in under the cinders on the floor.
    for (let j = 0; j < 2 && s.left; j++) {
      const yaw = spin(j) + r,
        v = fract(0.4 * j + u * 2.4);
      s.ribbon(
        s.polar(p.base, yaw, 2.73, 0.14),
        s.polar(p.base, yaw + 1.28, 2.42, 0.27),
        j ? b : a,
        v + 0.34,
        v - 0.33,
        GOLD,
        SHINE,
        0.223,
        open * wave(v) * 1.78,
        s.count(4, 2),
        0.29,
        j
      );
    }
  }
  if (s.bits && open > 0.24) {
    const j = floor(c.t * 31),
      a = spin(j),
      r = 0.42 + 0.26 * rand(j);
    s.bit(
      s.polar(p.base, a, r, 0.25 + rand(j + 7) * 0.84),
      sin(a) * 0.26,
      2.3 + 2.2 * rand(j + 2),
      cos(a) * 0.26,
      j % 3 ? FIRE : GOLD,
      j % 4 ? "'" : '+',
      0.54,
      -1
    );
  }
}

function breakSky(s, c, p, t, storm) {
  const root = c.pin.base,
    call = 1 - gate(t, 0.068, 0.37),
    rise = out(t / 0.28);
  // Leave the centre open as he throws his head back. Only one
  // discharge climbs past the hair. Pull the base off his hand
  // with the strike, then reel the tip upwards into the sky.
  if (call > 0.04) {
    const yaw = c.yaw2;
    const high = s.at(root, -0.93 - 1.25 * rise, 2 + rise * (storm ? 8.3 : 5.5), -0.91);
    const elbow = s.at(root, -2.02, 2.28 + rise, -1.25);
    const foot = s.mix(c.pin.hand, high, gate(t, 0.08, 0.43) * 0.89);
    if (storm)
      s.fork(foot, high, PEARL, 0.16 + 0.065 * call, 2.11 * call, s.count(8, 4), 0.94, 31 + floor(19 * t), SHINE);
    else
      s.bend(
        foot,
        s.mix(elbow, high, gate(t, 0.05, 0.4) * 0.91),
        high,
        GOLD,
        FLAME,
        0.51,
        2.14 * call,
        s.count(6, 3),
        0.11,
        0.19
      );
    // Emphasize the line of the broken floor, in the wake of the
    // live front. Never spread beyond its radius.
    for (let j = 0; j < s.count(9, 3) && s.left; j++) {
      const v = rand(j + 7),
        age = t - 0.079 * v;
      if (age < 0) continue;
      const heat = gate(age, 0, 0.061) * (1 - gate(age, 0.123, 0.28 + v * 0.073));
      const a = yaw + spin(j) + 0.19 + 0.18 * v,
        r = (0.66 + 5.2 * out(age / 0.34)) * (0.74 + 0.24 * rand(j + 6));
      const b = s.polar(root, a, r, 0.131 + 0.31 * rand(j));
      const tip = s.polar(root, a + 0.078, r + 0.17 + 0.31 * v, 0.17 + 0.53 * v);
      s.line(
        b,
        s.polar(root, a - 0.124, r * (0.88 - 0.16 * v), 0.123),
        storm && j % 3 ? PEARL : FIRE,
        THREAD,
        0.204,
        heat * 1.79,
        0.056,
        0.38 * heat,
        j
      );
      if (!s.low && s.left) s.line(tip, s.mix(tip, b, 0.37), IVORY, CHIP, 0.145, heat * 1.59, 0.08, 0.48 * heat, j);
    }
  }
  // The residual mark on each hand is different in the new form.
  const k = 1 - gate(t, 0.66, 1.24);
  for (let j = 0; j < 2 && s.left; j++) {
    const hand = j === 0 ? p.hand : p.off,
      sign = j === 0 ? -1 : 1;
    const top = s.at(hand, sign * 0.09, 0.59 + 0.32 * sin(16 * t + j * 2.9), -0.23);
    if (storm && j === 1) s.fork(hand, top, PEARL, 0.14, k * 1.61, s.count(4, 1), 0.19, 47 + floor(17 * t));
    else
      s.bend(hand, s.at(hand, sign * 0.23, 0.47, -0.08), top, FIRE, FLAME, 0.3, k * 1.53, s.count(3, 1), 0.09, 0.12, j);
  }
  for (let j = 0; j < s.count(14, 4) && s.left; j++) {
    const v = t - 0.036 * j,
      angle = spin(j),
      speed = 1.48 + rand(56 + j) * 2.38;
    if (v <= 0 || v > 0.83) continue;
    s.kick(
      s.polar(root, angle, 0.71, 0.31),
      speed * sin(angle),
      2 + rand(j) * 4.92,
      speed * cos(angle),
      v,
      10.4,
      storm && j % 4 === 1 ? PEARL : j % 3 ? GOLD : FIRE,
      0.135,
      1.7 * (1 - gate(v, 0.22, 0.78)),
      0.064,
      CHIP
    );
  }
}

export function ascend(s, c, d, n, u, t) {
  s.face(c.hasPin ? c.yaw2 : d.yaw);
  if (t < 0) rise(s, c, c.pose, u, n === 3);
  else if (c.hasPin) breakSky(s, c, c.pose, t, n === 3);
}

// At rest the visible hand ends are closer together than the tips of
// the folded sleeves. Separate the two ends as he opens his arms.
function fist(s, a, left) {
  const d = s.d;
  return d?._ptsOk && d.tellPoint ? d.tellPoint(left ? 'fistL' : 'fistR', s.pt()) : left ? a.off : a.hand;
}

export function unfold(s, a, q, u, t) {
  s.face(q.yaw);
  const right = fist(s, a, false),
    left = fist(s, a, true),
    fold = s.mix(left, right, 0.5);
  if (u < 0.55) {
    // First the opening eye. No horizontal tell or floating icon.
    const sight = wave((u - 0.071) / 0.391);
    const eye = s.at(a.head, -0.109, 0.091, 0.245);
    if (s.left) s.line(eye, s.at(eye, 0.236, 0.029, -0.01), GOLD, CONTACT, 0.225, 2.22 * sight, 0.128, 1.27 * sight);
    if (s.left) s.dot(s.at(fold, 0, 0, 0.063), GOLD, 0.254, 2.07 * wave((u - 0.22) / 0.345), CONTACT);
  }
  for (let i = 0; i < 2 && s.left; i++) {
    const side = i ? 1 : -1,
      h = i ? left : right,
      hand = gate(u, 0.38 + i * 0.03, 0.71),
      guard = gate(u, 0.697, 0.984);
    const k = gate(u, 0.344, 0.557) * (1 - gate(t, 0.013 + i * 0.085, 0.417 + i * 0.141));
    // Heat rolls down the arms, spilling away from each fist as
    // the hands drop. It hooks under the arm as he raises the guard.
    const b = s.at(h, side * (0.14 + 0.79 * hand), 0.51 - 0.99 * guard, -0.06 - 0.19 * hand);
    const tip = s.at(h, side * (0.06 + 0.46 * hand), 0.8 - 1.48 * guard, -0.22 - 0.36 * hand);
    s.bend(h, b, tip, i ? GOLD : FIRE, FLAME, 0.361, k * 1.89, s.count(5, 2), 0.106, 0.141, i);
    if (s.left) s.dot(h, i ? IVORY : GOLD, 0.266, 1.95 * k, SHINE);
    if (!s.low && s.left) {
      const elbow = s.at(b, side * 0.08, 0.16, 0.14),
        tail = s.at(tip, 0.22 * side, -0.17, -0.11);
      s.ribbon(h, elbow, tail, guard + 0.09, guard - 0.47, i ? FIRE : GOLD, SHINE, 0.162, 1.67 * k, 3, 0.25, 18 + i);
    }
  }
  // The stance bottoms out on the 1.25 s pose key.
  for (let i = 0; i < s.count(12, 2) && s.left; i++) {
    const left = i % 2 === 1,
      ground = s.flat(left ? a.other : a.foot),
      side = left ? 1 : -1;
    const v = q.age - 1.193 - 0.08 * rand(i + 3),
      k = gate(v, 0, 0.09) * (1 - gate(v, 0.13, 0.59));
    if (k <= 0) continue;
    const x = (0.91 + 0.79 * rand(i + 13)) * side,
      depth = -0.7 + 1.15 * rand(i + 51);
    const p = s.at(ground, x * out(v / 0.61), 0.36 * wave(v / 0.44) * rand(i + 9), depth * out(v / 0.49));
    s.line(p, s.mix(p, ground, 0.39), i % 3 ? GOLD : FIRE, i > 1 ? CHIP : THREAD, 0.171, k * 1.55, 0.066, 0.39 * k, i);
  }
}

// The last sun is a hot, tilted lip behind the kneeling figure. It
// opens from the sinking hands, fails from one end and breaks into
// heavy drops before the face touches the floor.
export function sunset(s, a, d, q, t, f) {
  const down = gate(t, 0.046, 0.74),
    fall = gate(t, 0.89, 2.28);
  const e = out(down),
    core = s.at(q.p, -0.17 + 0.43 * fall, 1.04 - 0.98 * fall, -0.79 + 0.97 * fall);
  const R = (0.35 + 1.14 * e) * (1 - 0.64 * fall);
  const h = gate(t, 0.097, 0.664) * (1 - gate(t, 1.16, 2.21)),
    jolt = 1 - gate(t, 0.37, 1.14);
  const right = fist(s, a, false),
    left = fist(s, a, true);
  if (t < 1.16) {
    // The punch armour opens just once, the same current as the
    // ascension, losing its connection with the right hand first.
    for (let i = 0; i < 2 && s.left; i++) {
      const hand = i ? left : right,
        side = i ? 1 : -1;
      const shoulder = i ? a.left : a.wing;
      const b = s.at(s.mix(shoulder, hand, 0.5), side * (0.59 - 0.22 * down), 0.29, -0.15);
      s.bend(hand, b, shoulder, i ? FIRE : GOLD, FLAME, 0.38, 1.77 * jolt, s.count(4, 1), 0.22, 0.31, i);
    }
    if (s.left && t < 0.64)
      s.fork(
        left,
        s.mix(right, left, gate(t, 0.31, 0.57)),
        STEEL,
        0.167,
        1.7 * (1 - gate(t, 0.17, 0.59)),
        s.count(5, 1),
        0.29,
        floor(19 * t)
      );
  }
  // A broken sun crest on the right leans into the floor. Sample
  // its circumference with the warm side opening first, leaving
  // space for a low reflection on the tiles below the hands.
  const count = s.count(13, 6),
    width = (1.88 + 1.59 * e - 1.12 * fall) / count;
  for (let i = 0; i < count && s.left && h > 0.026; i++) {
    const m = (i + 0.5) / count,
      theta = 3.21 - (i + 1) * width - 1.21 * down + 1.58 * fall;
    const k = gate(t, 0.71 + 0.54 * m, 1.59 + 0.37 * m);
    const r = R * (1.04 + 0.058 * sin(16 * m + 1.43 * t));
    const skew = 0.91 - 0.73 * fall,
      dist = k * (0.32 + 0.91 * rand(i + 77)),
      base = s.at(core, -0.41 * down, 0.19 * e, -0.08);
    const p = s.at(
      base,
      r * cos(theta) - dist,
      (skew * sin(theta) + 0.143 * cos(theta)) * r - dist,
      -0.58 * r * sin(theta)
    );
    const next = theta + width * (0.91 - 0.65 * k + 0.13 * sin(i * 17)),
      r2 = r - 0.043 + 0.19 * k;
    const b = s.at(
      base,
      r2 * cos(next) - dist,
      (skew * sin(next) + 0.143 * cos(next)) * r2 - dist,
      -0.58 * r2 * sin(next)
    );
    // As it opens, hold the far end at the sinking left hand.
    const start = gate(t, 0.096, 0.57);
    if (start < 1) {
      p.lerp(left, (1 - start) * m * 0.94);
      b.lerp(left, (1 - start) * m * 0.84);
    }
    if (max(p.y, b.y) < 0.05) continue;
    const weight = wave(m);
    const sun = h * (1 - 0.42 * k) * (0.63 + 1.31 * weight + 0.21 * cos(12 * t + 6 * m));
    s.line(
      p,
      b,
      i % 4 === 0 || k > 0.47 || m < 0.26 ? FIRE : GOLD,
      i % 3 ? FLAME : SHINE,
      0.155 + 0.253 * weight,
      sun,
      0.106 + 0.14 * weight,
      sun * 0.84,
      i
    );
    if (s.left && !s.low) {
      const flame = s.at(p, 0.29 * cos(theta) + 0.19, 0.54 * sin(theta) - k, -0.41 * sin(theta));
      s.line(p, flame, FIRE, FLAME, 0.267, sun * 0.89, 0.063, 0.15 * sun, i);
    }
    if (s.bits && k > 0.13 && k < 0.67 && p.y > 0.2 && i % 3 === 0) {
      s.bit(p, 1.1 * cos(theta), 0.21 - 0.92 * k, -0.58 * sin(theta), i % 2 ? GOLD : FIRE, i % 2 ? '/' : "'", 0.46, -6);
    }
  }
  if (t > 0.67) {
    const foot = s.flat(q.p, 0, 0.099, 0.22);
    for (let i = 0; i < 2 && s.left; i++) {
      const hand = i ? left : right,
        sgn = i ? 1 : -1,
        v = gate(t, 1.42 + 0.26 * i, 2.43 + i * 0.15);
      const ground = s.flat(hand, sgn * (0.47 + 0.86 * v), 0.122, -0.43);
      const k = gate(t, 0.71, 1.74) * (1 - gate(t, 2.22, 2.83));
      // A twist of the current survives long enough to arc down
      // from the hands. It dies at the instant they hit the ground.
      const a = s.mix(hand, ground, 0.95 * gate(v, 0.24, 1));
      const knee = s.at(a, sgn * 0.54, 0.32 * wave(v + 0.23), -0.28);
      s.bend(a, knee, ground, i ? FIRE : GOLD, THREAD, 0.251, 1.93 * k, s.count(3, 1), 0.33, 0.44, i + 67);
    }
    for (let i = 0; i < s.count(16, 5) && s.left; i++) {
      const j = rand(34 + i),
        turn = rand(18 + i),
        sign = i % 2 ? -1 : 1;
      const age = t - 1.94 - 0.33 * j,
        heat = gate(age, 0, 0.081) * (1 - gate(age, 0.21, 0.66 + 0.28 * turn));
      if (age < 0 || heat < 0.04) continue;
      const origin = s.at(foot, sign * (0.5 + 0.31 * turn), 0, 0.07 - j * 0.19);
      const yaw = sign * (0.96 + 1.31 * j),
        x = sin(yaw),
        z = cos(yaw);
      const dist = (0.91 + 1.43 * turn) * out(age / 0.81);
      const low = s.off(origin, dist * x, 0.47 * wave(age / (0.31 + 0.42 * j)) * turn, dist * z);
      const k = heat * 1.87 * (1 - gate(f, 0.79, 0.98));
      s.line(
        low,
        s.off(low, -x * (0.17 + 0.41 * j), 0.13 * sin(age * 14 + i), -z * 0.35),
        i % 4 ? FIRE : IVORY,
        i % 2 ? CHIP : THREAD,
        0.17 + 0.08 * j,
        k,
        0.071,
        k * 0.21,
        i
      );
    }
    if (s.bits && t > 1.82 && t < 2.75) {
      const j = floor(t * 29),
        r = rand(j + 9),
        a = spin(j),
        v = 0.67 + 2.13 * r;
      s.bit(
        j % 2 ? left : right,
        sin(a) * v,
        1.14 + 2.37 * r,
        cos(a) * v,
        j % 2 ? GOLD : FIRE,
        j % 3 ? "'" : '+',
        0.52,
        -8.7
      );
    }
  }
}

// Each real impact has one centre, including when the hold spans
// several frames. The blade can already be elsewhere during recoil.
export function guardSuns(s, q, e) {
  const t = q.age,
    blue = q.c === 'blue';
  if (q.first) {
    const blade = s.hero.now;
    q.to.copy(s.mix(blade.base, blade.tip, 0.45));
    q.yaw = s.p.yaw;
    for (let j = 0; j < e.contacts.n; j++) {
      const g = e.contacts.latest(j);
      if (g.at < q.at - 0.023) break;
      if (g.live && g.name === 'guard' && g.at === q.at) {
        q.to.copy(g.p);
        q.yaw = g.yaw;
        break;
      }
    }
    q.first = false;
  }
  s.face(q.yaw);
  const hand = q.to,
    tilt = sin(q.at * 7.1),
    heavy = blue ? 1.43 : 1;
  const pulse = 1 - gate(t, 0.025, blue ? 0.28 : 0.204);
  const run = out(t / (blue ? 0.243 : 0.174)),
    fade = gate(t, 0.055, blue ? 0.32 : 0.254);
  // Split away from the incoming line. Leave a window for the next
  // shot down the middle and let the last block run farther out.
  for (let i = 0; i < 2 && s.left; i++) {
    const side = i ? 1 : -1,
      x = side * (1.73 + 0.23 * side * tilt) * heavy;
    const b = s.at(hand, x * 0.44, 0.67 + 0.26 * side, heavy * (0.52 + 0.18 * tilt));
    const edge = s.at(hand, x, 0.23 + 0.61 * side * tilt, heavy * (0.39 + 0.84 * side));
    const v = 0.26 + 0.74 * run;
    s.ribbon(
      hand,
      b,
      edge,
      v,
      fade,
      blue ? PEARL : i ? IVORY : STEEL,
      SHINE,
      blue ? 0.27 : 0.223,
      2.03 * pulse,
      s.count(4, 2),
      0.213,
      4 + i
    );
    if (!s.low && s.left) {
      const bend = s.at(b, 0.133 * side, 0.233, -0.155),
        end = s.at(edge, -0.07 * side, -0.34, -0.16);
      s.ribbon(hand, bend, end, v - 0.133, fade - 0.045, FIRE, THREAD, 0.146, pulse * 1.66, 3, 0.24, 43 + i);
    }
  }
  for (let j = 0; j < s.count(10, 4) && s.left; j++) {
    const side = j % 2 ? -1 : 1,
      u = t - 0.011 * rand(j + 3),
      v = rand(23 + j);
    if (u < 0 || u > 0.29) continue;
    const speed = side * (2.75 + 3.52 * v) * heavy,
      z = 0.76 + 4.55 * rand(7 + j);
    s.kick(
      hand,
      s.z * speed + s.x * z,
      0.51 + 4.79 * rand(j + 14),
      s.z * z - s.x * speed,
      u,
      19,
      j % 3 ? GOLD : FIRE,
      0.165,
      1.84 * (1 - gate(u, 0.057, 0.29)),
      0.056,
      CHIP
    );
  }
}

// Exit charge leaves by the wrists and grounds on the tiles. The two
// paths turn at different times, below the follow-through of the cut.
export function drain(s, q) {
  const t = q.age;
  if (t > 0.68) return;
  const pose = s.c.pose,
    grip = q.p;
  const pr = 1 - gate(t, 0.27, 0.641);
  for (let i = 0; i < 2 && s.left; i++) {
    const a = fist(s, pose, i === 1),
      j = i ? 1 : -1;
    const h = gate(t, 0.023, 0.14 + i * 0.04),
      v = out((t - 0.071 - i * 0.034) / 0.37);
    // The palms stop the stroke before it spills out over the stone.
    const glow = gate(t, 0.021, 0.107) * pr;
    if (t < 0.29) {
      const lip = s.at(s.mix(grip, a, 0.55), j * 0.38, 0.28, -0.14);
      s.ribbon(grip, lip, a, h, gate(t, 0.125, 0.29), i ? GOLD : IVORY, SHINE, 0.167, glow * 1.62, s.count(4, 1));
    }
    if (s.left && t > 0.08) {
      const ground = s.flat(a, j * (0.51 + 0.78 * v), 0.091, 0.21 + 0.61 * v);
      const knee = s.at(a, 0.41 * j, -0.06, 0.34);
      const to = s.q(a, knee, ground, v);
      s.fork(
        s.mix(a, to, gate(t, 0.27, 0.55)),
        to,
        i ? GOLD : IVORY,
        0.141,
        glow * 1.43,
        s.count(5, 2),
        0.29,
        i + floor(14 * t),
        THREAD
      );
      if (s.left && v > 0.64) {
        const target = s.at(ground, j * (0.42 + 0.84 * h), 0.06, 0.58 * j);
        const e = gate(t, 0.224, 0.605);
        s.line(s.mix(ground, target, e), ground, i ? FIRE : GOLD, THREAD, 0.181, 1.48 * glow, 0.062, 0.48 * glow, i);
      }
      if (s.bits && v > 0.87 && pr > 0.47) s.bit(ground, 2.71 * j, 2.14, 0.19, j < 0 ? GOLD : FIRE, '*', 0.194, -9);
    }
  }
  for (let i = 0; i < s.count(8, 2) && s.left; i++) {
    const yaw = q.yaw + spin(5 + i),
      k = rand(3 + i),
      sp = 2.1 + 3.2 * k;
    s.kick(
      grip,
      sp * sin(yaw),
      0.64 + 3.18 * rand(i + 21),
      sp * cos(yaw),
      t - 0.069,
      13,
      GOLD,
      0.158,
      1.79 * pr,
      0.062,
      CHIP
    );
  }
}
