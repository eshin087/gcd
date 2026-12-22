import { sin, cos, min, max, rand, out, gate, soft, sat, wave, fract } from './pen.js';
import { GOLD, PEARL, IVORY, IRON, STEEL, EDGE, FLAME, CHIP, THREAD, SHINE, RUSH, CONTACT, CARRY } from './strokes.js';
import { spall, follow } from './motion.js';
import { whisk } from './trace.js';

// The Challenger leads with the naked limb. His gold is caught in
// the displaced air outside the knuckles, no projectile in front.
// The Sunfire form leaves a second, curling hot edge on those cuts.
function files(s, c, p, t, k, kind, seed = 0) {
  if (!s.left || k < 0.04 || t < 0) return;
  const hard = kind === 'uppercut' || kind === 'double' || kind === 'flying';
  spall(
    s,
    p,
    t,
    hard ? IRON : GOLD,
    CHIP,
    s.count(hard ? 10 : 6, 2),
    hard ? 7.43 : 5.61,
    kind === 'uppercut' ? 5.84 : 2.3,
    2.17,
    14,
    0.29,
    1.68 * k,
    seed + 9 * c.i
  );
}

// Drive the first two quick strokes from the outside in. Give the
// roundhouse, back-fist and low kick their own order and sweep plane.
export function lash(s, c, sun = false) {
  if (c.feint || !s.left) return;
  const kind = c.b.mo?.kind,
    t = c.after,
    low = kind === 'sweep',
    knee = kind === 'knee';
  const leg = kind === 'round' || low,
    turn = leg || kind === 'backfist' || kind === 'hook';
  const trailing = kind === 'backfist' || low ? 1 : kind === 'hook' || leg ? -1 : c.part === 'fistL' ? 1 : -1;
  const k = gate(t, leg ? -0.249 : -0.175, -0.017) * (1 - gate(t, 0.035, leg ? 0.247 : 0.177));
  if (k < 0.036) return;
  const start = c.hasPin ? c.pin : c.pose,
    p = start.tip,
    side = trailing;
  const v = out((t + 0.024) * 6.8),
    fade = gate(t, 0.026, 0.21);
  if (c.hasPin) s.face(c.yaw2);
  const tone = sun ? IRON : knee || kind === 'jab' ? IVORY : GOLD;
  const span = leg ? 2.13 : turn ? 1.72 : knee ? 1.33 : 1.16;
  const w = side * span * (0.63 + 0.37 * k);
  const fold = knee ? -0.78 : low ? 0.086 : leg ? 0.39 : turn ? 0.28 : kind === 'jab' ? 0.31 : -0.34;
  const edge = low
    ? s.flat(p, w * 1.64, 0.217, -0.49)
    : s.at(p, w * (turn ? 1.34 : 1.16), fold * (1.13 + v), turn ? 0.39 : 0.13 + 0.26 * v);
  const root = low
    ? s.flat(p, w * 0.78, 0.13, -span * 1.47)
    : s.at(p, w * (turn ? 0.87 : 0.61), fold * (knee ? 0.74 : 0.54), -span * (0.74 + 0.51 * v));
  const end = s.at(p, -w * (turn ? 1.03 : 0.35), -0.67 * fold, turn ? -0.39 : knee ? 0.74 : 1.27);
  if (c.hasPin && t < 0.086) s.dot(p, IVORY, 0.259, 1.96 * k, CONTACT);
  const weight = sun ? 0.291 : low ? 0.228 : leg ? 0.268 : 0.219;
  if (low && s.left) {
    const a = s.flat(p, w * 0.36, 0.165, -0.16),
      b = s.flat(p, w * 1.34, 0.12, -1.96);
    s.bend(a, s.at(a, 1.23, 0.035, -0.23), b, IRON, CHIP, 0.257, 1.47 * k, s.count(4, 2), 0.23, 0.29, 15);
  }
  s.ribbon(p, edge, root, fade * 0.79, 1, tone, turn ? EDGE : SHINE, weight, 1.91 * k, s.count(6, 3), 0.24, c.i);
  if (v > 0.04 && s.left) {
    if (turn) {
      const mid = low ? s.flat(p, -w * 0.67, 0.114, 1.03) : s.at(p, -w * 0.71, -0.38 * fold, 0.57);
      s.ribbon(
        p,
        mid,
        end,
        fade * 0.92,
        v,
        sun ? IVORY : GOLD,
        SHINE,
        weight * 0.93,
        1.85 * k,
        s.count(5, 2),
        0.34,
        c.i + 7
      );
    } else {
      const up = s.at(p, -w * (knee ? 1.62 : 1.01), knee ? 1.36 : -fold * 0.63, 0.24);
      const to = s.at(end, -w * (knee ? 0.54 : 0.23), knee ? 1.16 : -0.71 * fold, -0.41);
      s.ribbon(p, up, to, fade * 0.86, v, IVORY, SHINE, weight * 0.88, 1.77 * k, s.count(4, 2), 0.29, c.i + 7);
    }
  }
  // An off-center lick that outlives the fist, burning upward even
  // when the fist has already been withdrawn.
  if (sun && s.left) {
    const root2 = s.q(p, edge, root, 0.37 + fade * 0.49);
    const high = s.at(root2, w * 0.34, 0.86 + 0.47 * v, -0.64);
    const lick = s.at(root2, w * 0.24, 0.14 + 0.42 * v, 0.31);
    s.bend(root2, lick, high, GOLD, FLAME, 0.262, 1.72 * k, s.count(5, 2), 0.35, 0.19, c.i);
    if (!s.low && s.left) s.fork(root2, s.at(lick, 0.47 * side, 0.49, -0.29), IVORY, 0.155, 1.51 * k, 4, 0.32, 3 * c.i);
  }
  if (s.left && !s.low) {
    const b = s.at(edge, w * 0.19, fold * 0.69, -0.29);
    const a = s.at(p, side * 0.07, 0.04);
    const z = s.at(root, w * 0.16, 0.13, 0.43);
    s.ribbon(a, b, z, 0.133 + fade * 0.67, 0.88, turn ? IVORY : IRON, THREAD, 0.154, 1.52 * k, 5, 0.32, c.i);
  }
  if (!c.hasPin || t < 0.064) {
    if (s.left) follow(s, c, 'tip', IVORY, SHINE, 0.22, 1.72 * k, 0.151, 0.27, 5);
    whisk(s, c, 'tip', tone, k, "'", -8, 0.42);
  }
  files(s, c, p, t, k, kind);
}

// The arm straightens through the spiral. Its foot remains at the
// original hip height even when the head of the cut rises past him.
export function rise(s, c, sun = false) {
  const t = c.after,
    k = gate(t, -0.31, -0.026) * (1 - gate(t, 0.053, 0.348));
  if (k < 0.04 || c.feint || !s.left) return;
  const p = (c.hasPin ? c.pin : c.pose).tip;
  if (c.hasPin) s.face(c.yaw2);
  const v = out((t + 0.032) * 5.71),
    peel = gate(t, 0.017, 0.306);
  const r = (sun ? 1.43 : 1.18) * (0.67 + 0.33 * k);
  // One tilted rising scythe rather than paired arcs over the head.
  // It unrolls in the uppercut plane from alongside his right boot.
  const a = s.at(p, -1.66 * r, -0.81 - 0.18 * v, -1.36);
  const edge = s.at(p, -1.87 * r, -0.31, 0.26);
  const body = t > -0.081 ? CARRY : 0;
  const high = s.at(p, 1.26 * r, 2.7, 0.24);
  const fold = s.at(p, 1.59 * r, 0.51, 1.18);
  const f = out((t + 0.092) * 4.68);
  if (t < 0.187 && s.left) {
    const unwind = gate(t, 0, 0.186);
    s.ribbon(
      p,
      edge,
      a,
      unwind * 0.91,
      0.98,
      sun ? IRON : GOLD,
      body + SHINE,
      0.283,
      1.93 * k * (1 - unwind),
      s.count(6, 3),
      0.25,
      c.i
    );
    if (s.left && !s.low && t < 0.049) follow(s, c, 'tip', IVORY, RUSH, 0.223, 1.76 * k, 0.19, 0.19, 5);
  }
  if (c.hasPin && t < 0.1 && s.left) s.dot(p, IVORY, 0.324, 1.97 * k, CONTACT);
  s.ribbon(
    p,
    fold,
    high,
    0.93 * peel,
    f,
    sun ? GOLD : IVORY,
    body + SHINE,
    0.322,
    1.93 * k,
    s.count(7, 4),
    0.3,
    c.i + 3
  );
  if (s.left && f > 0.07) {
    const mid = s.at(fold, 0.49 * r, -0.11, -0.37);
    const point = s.at(high, -0.87 * r, -0.14, -0.91);
    s.ribbon(
      p,
      mid,
      point,
      0.09 + 0.79 * peel,
      f,
      sun ? IRON : GOLD,
      sun ? FLAME : EDGE,
      0.219,
      1.84 * k,
      s.count(6, 2),
      0.26,
      c.i + 8
    );
    if (!s.low)
      for (let j = 0; j < 2 && s.left; j++) {
        const from = s.q(p, fold, high, f * (j ? 0.79 : 0.46));
        const to = s.at(from, -0.41 * r, 0.67 + v * 0.74, 0.34 - j * 0.8);
        s.bend(from, s.at(from, 0.28 * r, 0.53), to, j ? IVORY : GOLD, THREAD, 0.148, 1.41 * k, 4, 0.28, 0.19, j);
      }
  }
  if (s.left && c.form) follow(s, c, 'tip', GOLD, SHINE, 0.24, 1.53 * k, 0.176, 0.21, 4);
  files(s, c, p, t, k, 'uppercut', 8);
}

// The elbow and the back-fist cut three times across the side of the
// torso. All three end on the descending foot before the floor opens.
export function rake(s, c, sun = false) {
  if (c.feint || !s.left) return;
  const drop = c.b.mo?.kind === 'axe',
    elbow = c.part === 'elbowR' || c.part === 'elbowL';
  const t = c.after,
    u = out((t + 0.018) * 5.81),
    v = gate(t, 0.014, drop ? 0.285 : 0.186);
  const k = gate(t, drop ? -0.35 : -0.207, -0.013) * (1 - gate(t, 0.056, drop ? 0.286 : 0.19));
  if (c.hasPin) s.face(c.yaw2);
  const p = (c.hasPin ? c.pin : c.pose).tip,
    side = elbow ? -1 : 1;
  if (k > 0.05) {
    const r = drop ? 1.24 : 1.63;
    for (let i = 0; i < 3 && s.left; i++) {
      const j = i === 0 ? 0 : i === 1 ? -1 : 1;
      const left = side * (r + j * 0.31),
        height = 0.58 * j;
      const contact = drop ? s.at(p, 0.262 * j, -0.06, -0.067 * j) : s.at(p, 0.086 * j, 0.21 * j, 0.017 * j);
      const mid = drop
        ? s.at(p, -1.49 + 0.57 * j, 1.31 + 0.56 * k, 0.27 + u * 0.52)
        : s.at(p, left * (elbow ? 1.23 : 1.46), height + (elbow ? -0.24 : 0.63), elbow ? -0.89 : 0.24);
      const tail = drop
        ? s.at(p, -0.77 + j * 0.83, 1.48 + 0.96 * k, (-1.74 - 0.42 * j) * k)
        : s.at(p, (elbow ? 1.38 : 1.01) * left, height + (elbow ? 0.57 : -0.36), -2.17 + 0.22 * j);
      const hard = i === 0;
      const tone = sun ? (hard ? IVORY : IRON) : hard ? GOLD : i === 1 ? IVORY : IRON;
      const grade = (drop && t > -0.084 ? CARRY : 0) + (hard ? SHINE : EDGE);
      s.ribbon(
        contact,
        mid,
        tail,
        v * 0.93,
        1,
        tone,
        grade,
        hard ? 0.251 : 0.194,
        (hard ? 1.92 : 1.75) * k,
        s.count(5, 2),
        0.23,
        i + 4
      );
      if (!drop && s.left && !s.low && u > 0.043) {
        const end = s.at(contact, -left * (elbow ? 0.35 : 0.84), -0.4 + height * 0.41, 0.93 - 0.16 * j);
        s.ribbon(
          contact,
          s.at(contact, -left * 0.76, 0.092, 1.02),
          end,
          v * 0.81,
          u,
          tone,
          THREAD,
          0.194,
          1.61 * k,
          3,
          0.21,
          i
        );
      }
    }
    if (!drop || !c.hasPin) {
      if (s.left) follow(s, c, 'tip', IVORY, RUSH, 0.244, k * 1.67, 0.163, 0.28, 5);
      whisk(s, c, 'tip', GOLD, k, '*', -9, 0.47);
      files(s, c, p, t, k, 'elbow');
      return;
    }
  }
  if (!drop || !c.hasPin || t > 0.49 || !s.left) return;
  // Three splayed splits. The centre moves first and the fall off
  // reaches the ends last, with room for the exposed floor in between.
  const start = s.flat(p, 0, 0.13),
    cool = gate(t, 0.068, 0.491);
  if (t < 0.091 && s.left) s.dot(start, GOLD, 0.33, 2.09 * k, CONTACT);
  for (let i = 0; i < 3 && s.left; i++) {
    const j = i === 0 ? 0 : i === 1 ? -1 : 1;
    const open = out((t + 0.007 - 0.012 * i) * 5.37);
    const end = s.at(start, (j * 1.97 - 0.42) * open, 0.084, (j === 1 ? 0.49 : j < 0 ? 1.27 : 2.16) * open);
    const fold = s.at(start, (j * 0.96 - 0.37) * open, 0.089, (j === 1 ? 0.15 : 1.32) * open);
    const h = 1 - cool;
    s.fork(s.mix(start, fold, cool), fold, sun ? IRON : GOLD, 0.223, 1.8 * h, s.count(3, 1), 0.28, i);
    if (s.left)
      s.fork(s.mix(fold, end, cool * 0.78), end, i ? GOLD : IVORY, 0.196, 1.89 * h, s.count(3, 1), 0.38, i + 7);
    if (s.left && !s.low) {
      const spike = s.at(fold, j * 0.29 - 0.31, (0.31 + 0.8 * wave(u)) * (1 - cool), -0.18);
      s.line(fold, spike, sun ? GOLD : IRON, sun ? FLAME : CHIP, 0.227, 1.72 * h);
    }
  }
  if (s.left) spall(s, start, t, GOLD, CHIP, s.count(15, 3), 7.14, 5.23, 1.69, 17, 0.47, 1.67);
}

// For the blink in Golden Gates, show the new heel first and run the
// light up the striking side only. No new wall between opponents.
function gates(s, c, d, e) {
  if (c.feint || !s.left) return;
  const kind = c.b.mo?.kind,
    sun = c.name === 'goldenGates';
  if (kind === 'uppercut') return rise(s, c, sun);
  if (kind === 'axe') return rake(s, c, true);
  if (kind !== 'palm') return lash(s, c, sun);
  if (c.b.blink && !c.beat?._blinked) return;
  const q = e.displaced.latest(),
    t = c.after;
  if (q.live && q.name === c.name && q.age < 0.299) {
    const v = out(q.age / 0.31),
      f = gate(q.age, 0.01, 0.32);
    const heel = s.flat(q.to, -0.34, 0.11);
    const edge = s.at(q.to, -1.97, 0.54, -0.61);
    const tip = s.at(q.to, -1.12, 2.17, 0.31);
    s.ribbon(heel, edge, tip, f * 0.91, v, IVORY, SHINE, 0.227, 1.74 * (1 - f), s.count(6, 3));
    if (!s.low && s.left)
      s.ribbon(
        heel,
        s.at(edge, -0.34, 0.42),
        s.at(tip, 0.41, 0.28, -0.42),
        f,
        v,
        IRON,
        FLAME,
        0.229,
        1.73 * (1 - f),
        5
      );
  }
  lash(s, c, sun);
}
export const bronze = {
  gates,
  goldenGates: gates,
  tiger: (s, c) => rake(s, c),
  hundred,
  ironMountain,
  meteorStep,
  piercingPalm,
  splitFist,
};

// Hundred Hands is a rapid short combination. Echo the outside arm in
// bent, elbow-length facets. The last stroke gathers all the traces
// into a single thrust. The blue charge is still the only lock cue.
export function hundred(s, c) {
  if (c.feint || !s.left) return;
  const t = c.after,
    finish = c.last;
  const intense = finish ? 1 : 0.61 + c.i * 0.051;
  const k = gate(t, finish ? -0.28 : -0.183, -0.025) * (1 - gate(t, 0.038, finish ? 0.34 : 0.187));
  if (k < 0.047) return;
  if (c.hasPin) s.face(c.yaw2);
  const frame = c.hasPin ? c.pin : c.pose,
    left = c.part === 'fistL';
  const limb = left ? 'off' : 'hand',
    hand = frame[limb],
    lead = left ? 1 : -1;
  const a = frame[left ? 'left' : 'wing'];
  const origin = finish ? s.mix(a, frame.left, 0.5) : a;
  const cool = gate(t, 0.033, finish ? 0.326 : 0.16);
  if (t >= 0 && t < 0.08) s.dot(hand, IVORY, finish ? 0.341 : 0.23, k * 1.88, CONTACT);
  const n = s.count(finish ? 5 : c.i < 2 ? 3 : 4, finish ? 3 : 2);
  for (let i = 0; i < n && s.left; i++) {
    const back = i;
    const side = lead;
    const height = finish
      ? i === 0
        ? 1.19
        : i === 1
          ? -0.66
          : i === 2
            ? 0.27
            : i === 3
              ? 0.71
              : -0.21
      : back === 0
        ? 0.74
        : back === 1
          ? -0.57
          : back === 2
            ? 0.16
            : 1.16;
    const u = out((t + 0.14 - 0.024 * back) * 5.09);
    const w =
      side *
      (finish ? (i === 0 ? 1.62 : i === 1 ? 1.78 : i === 2 ? 2.67 : i === 3 ? 2.35 : 2.13) : 1.22 + 0.21 * back) *
      (0.77 + 0.23 * k);
    const shoulder = s.at(origin, w * 0.235, 0.33 * height, -0.21);
    const elbow = s.at(
      origin,
      w * (finish ? 1.03 : 0.91),
      height * (finish ? 1.31 : 0.67),
      -0.81 + 0.79 * u + (finish ? -0.68 * height : 0)
    );
    const fist = s.at(
      hand,
      w * (finish ? 0.78 - 0.47 * u : 0.76),
      height * intense * (finish ? 1.16 - 0.57 * u : 1),
      -0.89 + 1.26 * u + 0.83 * cool - 0.11 * back + (finish ? -0.42 * height : 0)
    );
    const point = s.at(fist, -side * 0.24, 0.04 - 0.27 * height, 0.26);
    const tint = finish ? (i === 0 ? IVORY : i === 3 ? IRON : GOLD) : left ? IVORY : GOLD;
    const h = (1.61 + 0.11 * intense - 0.127 * back) * k;
    const grade = finish && t > -0.072 ? CARRY : 0;
    if (!s.low || !finish) {
      s.line(s.mix(shoulder, elbow, cool), elbow, IRON, THREAD, 0.12, 0.61 * h, 0.209, 0.87 * h, i);
    }
    const fore = s.mix(elbow, fist, cool);
    if (finish && s.left) {
      const kink = s.at(elbow, -0.17 * side, 0.48 * height, 0.71);
      s.bend(fore, kink, fist, tint, grade + EDGE, 0.205, 0.98 * h, s.count(3, 1), 0.82, 0.83, i);
    } else if (s.left) s.line(fore, fist, tint, grade + EDGE, 0.165, 0.78 * h, 0.208, h, i);
    if (s.left) s.line(fist, point, tint, grade + SHINE, 0.204, h, 0.13, h * 0.51, i);
    if (!s.low && s.left) {
      const trail = s.at(elbow, side * 0.26, 0.13, -0.41);
      s.line(s.at(fist, side * 0.16, 0.13), trail, tint, THREAD, 0.142, 1.41 * k);
    }
  }
  if (s.left) follow(s, c, limb, IVORY, RUSH, 0.21, 1.65 * k, 0.183, 0.24, 6);
  if (finish && s.left && t >= 0) {
    const v = out(t / 0.204);
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const fold = s.at(hand, j * 0.76, 0.11 + 0.33 * j, 0.36);
      const end = s.at(hand, j * 0.23, 0.19 * j, 0.41 + 1.31 * v);
      s.ribbon(hand, fold, end, cool * 0.83, v, GOLD, SHINE, 0.233, 1.72 * k, s.count(5, 1), 0.37, j);
    }
  }
  files(s, c, hand, t, k, 'palm', 21);
}

// Iron Mountain: the collar catches air like a prow. Each raised palm
// stamps the air separately before it peels away with the knockback.
function ironMountain(s, c) {
  const t = c.after,
    both = c.b.mo?.kind === 'double';
  const k = gate(t, both ? -0.249 : -0.22, -0.024) * (1 - gate(t, 0.063, both ? 0.391 : 0.226));
  if (k < 0.036 || c.feint || !s.left) return;
  if (c.hasPin) s.face(c.yaw2);
  const f = c.hasPin ? c.pin : c.pose;
  const peel = gate(t, 0.026, both ? 0.348 : 0.215);
  const u = out((t + 0.023) * 5.8);
  if (!both) {
    const a = f.tip;
    const plate = s.at(a, 0.92 + 0.66 * k, 0.22, -0.19 - 0.28 * u);
    const lower = s.at(a, 0.34, -0.88, -1.43);
    const upper = s.at(a, -0.23, 0.67, -1.71);
    s.bend(a, plate, lower, IVORY, SHINE, 0.295, 1.86 * k, s.count(6, 3), 0.34, 0.36);
    s.bend(a, s.at(plate, -0.13, 0.28), upper, GOLD, EDGE, 0.244, 1.82 * k, s.count(5, 2), 0.24, 0.32);
    if (!s.low && s.left)
      s.bend(a, s.at(plate, 0.56, 0.13), s.at(lower, 0.67, 0.61, -1.18), IRON, THREAD, 0.22, 1.57 * k, 5);
    if (s.left) follow(s, c, 'tip', IVORY, SHINE, 0.243, 1.73 * k, 0.174, 0.21, 6);
    files(s, c, a, t, k, 'shoulder', 6);
    return;
  }
  for (let j = 0; j < 2 && s.left; j++) {
    const side = j ? 1 : -1,
      p = j ? f.off : f.hand;
    const tone = j ? GOLD : IVORY;
    const w = side * (1.23 + 1.08 * u);
    const end = s.at(p, side * (0.68 + 0.32 * u), j ? 0.74 : -0.19, -0.75 + 0.39 * u);
    const mid = s.at(p, w * 0.71, j ? 0.42 : 0.13, 0.48);
    const hot = t > -0.058 ? CARRY : 0;
    const expel = 1 - gate(t, 0.016, 0.114);
    if (expel > 0.02)
      s.ribbon(p, mid, end, peel, 0.96, tone, hot + SHINE, 0.291, 1.87 * k * expel, s.count(5, 2), 0.22);
    if (u > 0.03 && s.left) {
      const b = s.at(p, w * (j ? 1.09 : 1.18), j ? -0.064 : 0.23, 0.066 + (j ? 0.49 : 0.67) * u);
      const curl = s.at(p, side * (j ? 0.71 : 0.88), j ? -0.04 : 0.16, 0.11 + 3.37 * u);
      s.ribbon(p, curl, b, peel * 0.89, u, tone, SHINE, 0.296, 1.94 * k, s.count(5, 3), 0.22);
      if (!s.low && s.left) {
        const lip = s.at(b, -side * 0.43, j ? -0.63 : 0.31, 0.46);
        s.ribbon(p, s.at(curl, side * 0.71, 0.31, -0.7), lip, peel * 0.85, u, IRON, THREAD, 0.164, 1.54 * k, 4);
      }
    }
    if (s.left && !s.low) follow(s, c, j ? 'off' : 'hand', tone, RUSH, 0.239, 1.51 * k, 0.127, 0.18, 4);
  }
  const center = s.mix(f.hand, f.off, 0.5);
  if (c.hasPin && s.left) files(s, c, center, t, k, 'double', 7);
}

// A level flying kick, never the high plunge of Comet Heel. The
// hooked wake springs from the trailing heel towards the launch foot.
// The other heel folds the air along its actual outward travel.
function meteorStep(s, c) {
  const t = c.after,
    k = gate(t, -0.379, -0.034) * (1 - gate(t, 0.09, 0.327));
  if (k < 0.03 || !s.left || c.feint) return;
  if (c.hasPin) s.face(c.yaw2);
  const f = c.hasPin ? c.pin : c.pose,
    toe = f.tip;
  const scrape = gate(t, 0.011, 0.247),
    v = out((t + 0.031) * 6.41);
  const root = f.other;
  const dist = min(4.5, root.distanceTo(c.load.other));
  const bend = s.at(root, 1.36, -0.41, -1.4);
  const back = s.at(root, 0.76, 0.66, -1.33 - 0.76 * dist);
  const thin = 1 - gate(t, 0, 0.214);
  s.ribbon(root, bend, back, 0.81 * scrape, 1, IRON, FLAME, 0.293, 1.63 * k * thin, s.count(5, 2), 0.21);
  if (!s.low)
    s.ribbon(
      root,
      s.at(bend, -0.53, -0.28),
      s.at(back, -0.47, 0.32, 0.22),
      scrape,
      0.97,
      GOLD,
      THREAD,
      0.174,
      1.57 * k * thin,
      4
    );
  if (s.left) {
    const curl = s.at(toe, -1.48, -0.97 + 0.48 * k, -0.16);
    const end = s.at(toe, -0.48, 0.34, -1.29 - 1.07 * k);
    s.ribbon(toe, curl, end, 0.84 * scrape, 1, GOLD, CARRY + SHINE, 0.321, 1.93 * k, s.count(6, 3), 0.24);
    if (s.left && !s.low)
      s.ribbon(toe, s.at(curl, -0.71, 0.23), s.at(end, -1.03, 0.14), 0.71 * scrape, 1, IVORY, EDGE, 0.17, 1.47 * k, 4);
  }
  if (s.left && t < 0.076) follow(s, c, 'tip', IVORY, SHINE, 0.255, 1.82 * k, 0.21, 0.22, s.low ? 2 : 6);
  if (c.hasPin && s.left) {
    const mid = s.at(toe, -1.74, 0.18, 0.89);
    const wave = s.at(toe, -0.93, -0.81, 1.71);
    s.ribbon(toe, mid, wave, scrape * 0.81, v, IVORY, EDGE, 0.266, 1.91 * k, s.count(6, 2), 0.24);
    files(s, c, toe, t, k, 'flying', 9);
  }
  whisk(s, c, 'other', IRON, k, "'", -6, 0.38);
  whisk(s, c, 'tip', GOLD, k, '*', -11, 0.56);
}

// Piercing Palm keeps its full length behind the leading wrist until
// impact. Two wakes come to a needle point. An intercepted thrust
// dies with the charge and groundWire takes over at the planted boot.
export function piercingPalm(s, c) {
  if (c.feint || c.aborted || !s.left) return;
  const t = c.after,
    k = gate(t, -0.551, -0.117) * (1 - gate(t, 0.041, 0.323));
  if (k < 0.036) return;
  if (c.hasPin) s.face(c.yaw2);
  const f = c.hasPin ? c.pin : c.pose;
  const p = f.hand,
    v = out((t + 0.018) * 5.19),
    cool = gate(t, 0.024, 0.282);
  const coil = gate(t, -0.308, -0.019);
  const h = 1 - gate(t, 0.049, 0.235);
  const hot = t > -0.119 ? CARRY : 0;
  if (t < 0.064) {
    const a = s.at(f.inner, -0.38, 0.21, -0.13);
    s.line(p, a, IVORY, hot + SHINE, 0.264, k * 1.87, 0.119, k * 0.63);
  }
  // A single thread twists into a needle around the axis of the
  // thrust. It never crosses in front of the red warning or the palm.
  const n = s.count(17, 7);
  const theta = 3.56 - c.t * 7.44;
  const collar = 0.64 + 0.29 * coil;
  if (h > 0.08 && s.left) {
    const needle = s.at(p, -0.24, 0.04, -0.99 - 1.22 * coil);
    s.line(p, needle, IVORY, hot + SHINE, 0.217, k * 1.91 * h, 0.074, k * 0.59 * h);
  }
  let from = p;
  for (let i = 1; i <= n && s.left && h > 0.03; i++) {
    const u = i / n,
      twist = theta + 9.44 * u;
    const w = collar * wave(0.68 * u) * (1 + 0.39 * cool);
    const point = s.at(p, w * cos(twist), 0.82 * w * sin(twist), -u * (1.24 + 1.98 * coil));
    const burn = 1 - 0.72 * u * u;
    const light = 1.93 * k * burn * h * gate(u + 0.31 * cool, cool - 0.24, cool + 0.11);
    s.line(
      from,
      point,
      u < 0.54 ? GOLD : IRON,
      hot + EDGE,
      0.247 - 0.125 * u,
      light,
      0.243 - 0.137 * u,
      light * 0.95,
      i
    );
    if (i % 2 && i > 3 && i < n && s.left && !s.low) {
      const chip = s.at(point, 0.19 * cos(twist), 0.17 * sin(twist), -0.87);
      s.line(
        s.mix(point, from, 0.17),
        chip,
        u > 0.56 ? GOLD : IVORY,
        hot + THREAD,
        0.17,
        1.11 * light,
        0.076,
        light * 0.36,
        i
      );
    }
    from = point;
  }
  if (c.hasPin && s.left) {
    const back = s.at(p, -0.31, 0.12, -0.14);
    const exit = s.at(p, -0.77 + 1.53 * v, -0.62 + 0.56 * v, 0.12 + 0.66 * v);
    const joint = s.at(p, 0.12, 0.08, 0.91 * v);
    s.bend(s.mix(back, joint, cool), joint, exit, IVORY, EDGE, 0.234, 1.87 * k, s.count(4, 2), 0.23, 0.28);
  }
  if (s.left && t < 0.064) follow(s, c, 'hand', IVORY, SHINE, 0.262, 1.83 * k, 0.176, 0.25, 6);
  if (t >= 0 && s.left) files(s, c, p, t, k, 'palm', 33);
  if (c.form && !s.low && s.left) {
    const u = fract(c.t * 3);
    const point = s.at(p, -0.81 * (1 - u), 0.63 * (1 - u), -1.42 * (1 - u));
    s.bend(point, s.at(p, -0.29, 0.058, -0.38), p, IVORY, THREAD, 0.192, 1.63 * k * wave(u), 4);
  }
}

// Mountain-Splitting Fist compresses a slow pull of angular fragments
// into the right hand. The hold varies so let the charge breathe right
// up to the warning. It never sends a wave forwards on a feint.
function splitFist(s, c, d, e) {
  if (c.feint || !s.left) return;
  const t = c.after;
  if (t > 0.674) return;
  if (c.hasPin) s.face(c.yaw2);
  const f = c.hasPin ? c.pin : c.pose,
    a = f.hand;
  if (c.form && t < -0.078) {
    const glow = gate(c.u, 0.015, 0.41) * (1 - gate(t, -0.457, -0.126));
    const pole = c.t * 3.17;
    const coil = gate(c.u, 0.14, 0.807);
    const grip = 0.67 + 0.29 * coil + 0.071 * sin(10 * c.t);
    for (let j = 0; j < 3 && s.left && glow > 0.02; j++) {
      const u = pole + 2.093 * j;
      const radius = 1.61 - 0.56 * coil;
      const mid = s.at(a, radius * 1.54 * cos(u), radius * 1.33 * sin(u), -0.31 - 0.24 * coil);
      const tip = s.at(a, 2.13 * radius * cos(u + 0.91), 1.54 * radius * sin(u + 0.91), -1.48 + 0.39 * j);
      const roll = fract(c.t * 1.23 + j * 0.31);
      s.ribbon(
        a,
        mid,
        tip,
        0.031 + 0.17 * (1 - roll),
        0.42 + 0.46 * (1 - roll),
        j === 0 ? IRON : GOLD,
        j === 1 ? THREAD : EDGE,
        0.201,
        glow * grip * (j === 1 ? 1.48 : 1.73),
        s.count(5, 2),
        0.27,
        j + 1
      );
    }
    for (let j = 0; j < s.count(10, 2) && s.left && glow > 0.023; j++) {
      const p = fract(c.t * (0.57 + 0.33 * rand(j)) + j * 0.618),
        w = rand(j + 88);
      const dist = 1 - p * p,
        h = wave(p);
      const theta = 3.67 * j + pole * 0.53 + p * 1.27;
      const pos = s.at(
        a,
        dist * cos(theta) * (1.89 + w),
        dist * (sin(theta) * 1.44 + 0.51 * h),
        -(0.58 + 1.47 * w) * dist
      );
      const turn = theta + c.t * 3.04;
      const knuckle = s.at(pos, 0.29 * cos(turn), 0.256 * sin(turn), -0.04);
      const color = j % 3 ? GOLD : IVORY;
      s.line(pos, knuckle, color, CHIP, 0.198, 1.83 * glow * h, 0.109, h * glow, j);
      if (s.left && !s.low)
        s.line(pos, s.at(pos, -0.14 * sin(turn), 0.209 * cos(turn), -0.16), IRON, EDGE, 0.121, glow * h * 1.56);
    }
    if (s.left && glow > 0.064) s.dot(a, GOLD, 0.234 + 0.14 * coil, 1.74 * glow, SHINE);
  }
  const lash = gate(t, -0.142, -0.009) * (1 - gate(t, 0.074, 0.26));
  if (lash > 0.06) {
    const peel = gate(t, 0.011, 0.23);
    const leg = s.at(a, -2.04, 0.34, -0.77);
    const edge = s.at(a, -0.87, 0.92, -3.48);
    s.ribbon(a, leg, edge, 0.94 * peel, 1, GOLD, CARRY + SHINE, 0.368, 2.02 * lash, s.count(6, 2), 0.23);
    if (!s.low) {
      if (s.left) follow(s, c, 'hand', IVORY, CARRY + RUSH, 0.281, 1.83 * lash, 0.22, 0.18, 6, 0, 7.8);
      if (s.left)
        s.ribbon(a, s.at(leg, -0.72, -0.43), s.at(edge, 0.17, 0.46, 1.12), peel, 1, IRON, FLAME, 0.26, 1.82 * lash, 5);
    }
    if (t < 0.07 && s.left) s.dot(a, IVORY, 0.349, 2.07 * lash, CONTACT);
  }
  if (!c.hasPin || !s.left) return;
  // The black blow has an authored centre, sometimes a step ahead
  // of his knuckles. Carry the cross there and only then split it.
  let tile = null;
  for (let i = 0; i < e.drops.n; i++) {
    const q = e.drops.latest(i);
    if (q.live && q.name === 'blast' && q.age <= t + 0.074 && q.p.distanceToSquared(a) < 7.84) {
      tile = q.p;
      break;
    }
  }
  const p = tile ?? s.flat(a),
    u = out(t * 5.21),
    heat = 1 - gate(t, 0.092, 0.539);
  const w = gate(t, 0.035, 0.368),
    drive = out((t + 0.018) * 6.41);
  if (t < 0.146 && s.left) s.line(a, s.mix(a, p, drive), GOLD, CARRY + SHINE, 0.288, 2.11 * lash, 0.274, 1.73 * lash);
  // Split a seam along the direction of travel. Broken banks turn
  // away from it at different speeds, and cool from inside to out.
  const n = s.count(5, 3);
  const slag = 1 - gate(t, 0.229, 0.674);
  for (let j = 0; j < n && s.left; j++) {
    const dir = j % 2 ? -1 : 1,
      front = j === 0;
    const rate = out((t + 0.014 - 0.014 * j) * (5 - 0.23 * j));
    const rise = wave(gate(t, 0.002 * j, 0.35 + 0.024 * j)) * (j === 1 ? 0.91 : 0.51);
    const side = front ? -0.37 : dir * (j > 2 ? (j === 3 ? 3.46 : 3.11) : j === 1 ? 1.72 : 2.11);
    const l = front ? 3.36 : j === 1 ? 1.89 : j === 2 ? 2.39 : j === 3 ? -0.47 : -0.93;
    const bend = s.at(p, side * 0.49 * rate, 0.14 + 0.21 * rise, (front ? 1.43 : l * 0.54 - 0.29 * dir) * rate);
    const end = s.at(p, side * rate, 0.061 + 0.33 * rise, l * rate);
    const seed = 7 * j;
    const tint = front ? IVORY : j % 2 ? IRON : GOLD;
    const start = s.mix(p, bend, 0.21 * w);
    const glow = (0.16 + 0.84 * heat) * slag;
    const breakAt = s.at(s.mix(bend, end, 0.32), dir * 0.29 * rate, 0.021, -0.23 * rate);
    const hot = front ? 1.96 : 1.68;
    s.line(start, bend, tint, EDGE, 0.291, 1.71 * glow, 0.194, 1.84 * slag, seed);
    if (s.left)
      s.line(
        bend,
        s.low ? end : breakAt,
        j === 1 ? IRON : GOLD,
        SHINE,
        0.203,
        hot * slag,
        s.low ? 0.067 : 0.16,
        (s.low ? 0.73 : 1.58) * glow,
        seed
      );
    if (!s.low && s.left) {
      s.line(breakAt, end, j % 2 ? IRON : GOLD, THREAD, 0.18, 1.53 * slag, 0.057, 0.68 * glow, seed);
      const spur = s.at(breakAt, dir * 0.41, 0.033, 0.72);
      if (s.left) s.line(breakAt, spur, IRON, EDGE, 0.136, 1.51 * glow, 0.063, 0.36 * glow, seed);
      const outcrop = s.at(bend, dir * 0.42, 0.072 + rise, -0.67);
      if (s.left) s.line(outcrop, bend, tint, CHIP, 0.158, 1.42 * heat, 0.232, 1.67 * heat, seed);
    }
  }
  if (s.left && heat > 0.05) spall(s, p, t, GOLD, CHIP, s.count(15, 3), 8.78, 5.62, 2.19, 16, 0.51, 1.92 * heat, 17);
  if (s.tick && s.bits && t > 0.037 && t < 0.219) {
    const side = sin(53 * t) > 0.1 ? -1 : 1;
    s.bit(p, 4.3 * s.x + 3.48 * side * s.z, 4.21 - 0.83 * u, 4.3 * s.z - 3.48 * side * s.x, IRON, '%', 0.37, -12);
  }
}
