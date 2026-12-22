import * as I from './strokes.js';
import { rand as noise, tau as turn, gate as ramp, soft as ease, wave as bell, ok, min, sat } from './pen.js';
import { trace as movingPiece } from './cargo.js';
import { sn, cs, tempo, mark, star, shards, dust, vein, dropLeaf, flow } from './brush.js';

const palm = /jab|hook|cross|palm|fist|knock|snap|hands|flick|tap|hand|clos[eE]Iron/i;
const kick = /heel|kick|knee|stomp|meteorStep|tripoHigh|crane|fordSteps|genuflect|fallingStar/i;
const heavyBeat =
  /haymaker|slam|wheel|axe|tiger|mountain|stomp|knee|shove|falling|tail|genuflect|plant|hammer|guard|rebuke|star|split|claw/i;
function limb(c, id) {
  const n = c.name;
  if (id === 'cinderwood') {
    if (/tail|rearGuard/i.test(n)) return 'rear';
    if (/wing/i.test(n)) return c.i % 2 ? 'left' : 'wing';
    if (/claw|swipe|frenzy|rending/i.test(n)) return c.i % 2 ? 'off' : 'hand';
  }
  if (id === 'interchange' && n === 'tWheel') return 'inner';
  if (id === 'grove' || (id === 'ash' && !kick.test(n))) return 'tip';
  if (id === 'ring' && c.d?._limbSeg && c.b?.part) return 'tip';
  if (/foot|leg|heel|knee/i.test(c.part)) return /L$/.test(c.part) ? 'other' : 'foot';
  if (kick.test(n)) return c.i % 2 ? 'other' : 'foot';
  if (/fist|hand|palm/i.test(c.part)) return /L$/.test(c.part) ? 'off' : 'hand';
  if (id === 'code' || (id === 'fox' && palm.test(n))) return c.i % 2 ? 'off' : 'hand';
  return 'tip';
}
function melee(s, c, d, e, key, h, l, shade) {
  const n = c.name,
    id = s.id,
    part = limb(c, id),
    p = c.anchor(part),
    t = c.after;
  if (!ok(p) || c.aborted || c.feint || !ok(c.pose.base) || !Number.isFinite(t)) return;
  const isKick = kick.test(n),
    tail = id === 'cinderwood' && part === 'rear';
  const full = heavyBeat.test(n) || (c.last && c.size > 2);
  const pin = c.hasPin ? c.anchor(part, c.pin) : p;
  const j = c.i * 47 + n.length * 3,
    phase = t + 0.015;
  const sc = tail ? 1.8 : id === 'interchange' ? 1.55 : full ? 1.08 : 0.81;
  const live = tempo(t, full ? -0.26 : -0.16, -0.038, 0.014, full ? 0.175 : 0.118);
  if (c.hasPin) s.face(c.yaw2);
  const rush = id === 'grove' || id === 'ash';
  const cold = tail || n === 'swipe' || n === 'rearGuard' || n === 'clawCombo' || n === 'rendingFlurry';
  if (cold) {
    h = I.STEEL;
    l = I.MOON;
  }
  const focus = full ? 0.117 : 0.083;
  if (live > 0.03) {
    const hot = 0.6 + live * (full ? 1.45 : 1.24);
    if (t < 0) star(s, p, l, hot * live, focus * 0.79, -0.59);
    flow(
      s,
      c,
      part,
      h,
      rush ? 0.146 : tail ? 0.135 : 0.102,
      live * hot,
      0.061 * sc,
      id === 'code' ? I.DIGITS : tail ? I.THREAD : I.EDGE,
      tail ? 0.35 : 0.11
    );
    if (id === 'veil' && n === 'risePlant') flow(s, c, 'off', I.BLUE, 0.11, live * 1.24, 0.056, I.THREAD, 0.25);
    if (
      id === 'ring' &&
      c.phase > 1 &&
      c.n > 1 &&
      s.left >= 3 &&
      c.past[1].strike === c.i &&
      p.distanceToSquared(c.anchor(part, c.past[1])) < 2.4
    )
      s.fork(s.at(p, 0.04, 0.04), c.anchor(part, c.past[1]), I.BLUE, 0.045, live * 1.2, 3, 0.13, j);
    if (id === 'city' && c.n > 0 && c.past[0].strike === c.i && p.distanceToSquared(c.anchor(part, c.past[0])) < 1.7)
      mark(s, p, c.anchor(part, c.past[0]), I.GLARE, 1.6 * live, 0.047, I.SHINE);
    if (id === 'code' && c.n > 1 && s.left > 1) {
      const q = c.anchor(part, c.past[1]);
      mark(s, q, s.off(q, 0.01, -0.23, 0.02), h, live * 1.22, 0.051, I.DIGITS, 0.11, j);
    }
    if (id === 'fox' && c.n > 1 && p.distanceToSquared(c.anchor(part, c.past[1])) < 2.4) {
      const q = c.anchor(part, c.past[1]);
      mark(s, s.off(q, 0, 0.03), s.at(q, 0.065, 0.14, -0.17), I.PEARL, live * 1.39, 0.05, I.THREAD);
    }
  }
  if (!c.hasPin || t < 0 || t > 0.52) return;
  // A missing target never throws a contact bloom at the player.
  const power = 1 - ramp(phase, 0.027, full ? 0.13 : 0.089);
  const floorHit = (isKick && pin.y < 0.84) || /stomp|genuflect|fallingStar|ironMountain|tWheel|tileKick/i.test(n);
  const base = floorHit ? s.flat(pin, 0, 0.079) : pin;
  if (power > 0.045) star(s, base, l, power * (full ? 2.22 : 1.78), focus * sc, ((j % 5) - 2) * 0.32);
  if (floorHit) {
    if (id === 'veil') dust(s, base, t, 0.4, I.MOON, j, 1.6, 7);
    else vein(s, base, t, sc * 1.13, h, j, 0.32, 3);
    shards(s, base, t, 0.33, h, j, 6, sc * 0.76, 1.03, 2.32);
  } else if (tail) {
    dust(s, base, t, 0.45, I.STEEL, j, 2.4, 7);
    if (t < 0.24)
      for (let i = 0; i < 3; i++) {
        const a = s.at(base, (i - 1) * 0.26, 0.07 * i, 0.31 + t * 3);
        mark(s, a, s.at(a, 0.16, 0.02, -0.45), I.MOON, 0.86 * (1 - t / 0.24), 0.054, I.THREAD);
      }
  } else if (id === 'grove') {
    if (t < 0.125) {
      const a = s.at(pin, -0.42, 0.18, -0.24),
        b = s.at(pin, 0.46, -0.18, 0.28);
      mark(s, s.mix(a, b, (0.56 * t) / 0.125), b, l, 1.68 * (1 - t / 0.125), 0.055, I.SHINE);
    }
    for (let i = 0; i < 3; i++)
      dropLeaf(s, s.at(pin, (i - 1) * (0.055 + 0.8 * t), t * (0.65 + i * 0.2 - t * 2), 0.1 + t), t / 0.5, i + j, 0.102);
  } else if (id === 'code') {
    const u = t / 0.29;
    if (u < 1)
      for (let i = 0; i < s.count(5, 2); i++) {
        const a = s.at(
          pin,
          (i - 2) * (0.051 + u * 0.11),
          0.15 * noise(j + i) - u * u * 0.34,
          0.11 + u * noise(i + 3) * 0.49
        );
        mark(s, a, s.off(a, 0, -0.097 - 0.18 * noise(i), 0), i === 2 ? l : h, 1.56 * (1 - u), 0.047, I.DIGITS, 0.18, i);
      }
  } else if (id === 'veil' || id === 'starless') {
    const u = ramp(t, 0, 0.21);
    for (let i = 0; i < s.count(4, 2); i++) {
      const q = s.at(pin, (i % 2 ? 1 : -1) * (0.05 + u * 0.39), (0.5 - noise(i + j)) * u, 0.04);
      mark(s, q, s.at(q, 0.07, 0.17 * (i % 2 ? -1 : 1), -0.12), i === 2 ? l : h, (1 - u) * 1.44, 0.051, I.RIFT);
    }
  } else {
    const hard = id === 'interchange' || id === 'foundry';
    shards(
      s,
      base,
      t,
      hard ? 0.36 : full ? 0.28 : 0.174,
      h,
      j,
      hard ? 10 : full ? 7 : 4,
      sc * (hard ? 1.01 : 0.75),
      hard ? 0.74 : 0.48,
      hard ? 1.39 : 1.04,
      0,
      id === 'ring' ? I.SHINE : id === 'ash' ? I.FLAME : I.CHIP
    );
    if (hard && full) dust(s, pin, t, 0.36, I.IRON, j, 1.32, 5);
  }
}

const edgeRelief = new Set([
  'city-riposte',
  'ring-splitFist',
  'ring-goldenGates',
  'code-stillHand',
  'veil-risePlant',
  'ring-stillWater',
  'grove-tapStone',
  'ash-riposte',
  'ring-goldenMirror',
  'code-answer',
  'ring-riposte2',
  'ring-snapJab',
  'ring-clipJab',
  'ring-clipHook',
  'ring-clipCross',
  'ring-clipSideKick',
  'code-streakHands',
  'code-streakHands2',
  'code-streakHands3',
  'ring-snapHook',
  'code-hundredHands',
  'code-thousandHandsM',
  'code-threeOnAir',
  'code-closeIronM',
  'code-stairKickM',
  'code-wallStep',
  'code-lessonM',
  'veil-fiveSides',
  'veil-passThrough',
  'veil-lazyStep',
  'veil-behindYou',
  'veil-longStep',
  'grove-resheathe',
  'grove-answerDraw',
]);
// A hard rim skims the last visible knuckle or blade for a few frames.
// Use the measured contact depth rule only on that small surface.
function firingEdge(s, c, key, h, l) {
  const t = c.after;
  if (c.aborted || c.feint || t < -0.132 || t > 0.197) return;
  const id = s.id,
    part = key === 'grove-resheathe' ? 'hand' : id === 'veil' ? c.part : limb(c, id);
  const cur = c.anchor(part),
    held = t >= 0 && c.hasPin ? c.anchor(part, c.pin) : cur;
  if (!ok(held)) return;
  const v = tempo(t, -0.132, -0.042, 0.022, 0.169);
  const q = c.i % 2 ? 1 : -1,
    vertical = kick.test(c.name),
    dir = vertical ? 0.93 : (0.31 + 0.134 * ((c.i + key.length) % 4)) * q;
  const theta = dir + q * 0.08 * ramp(t, -0.08, 0.048),
    x = cs(theta),
    y = sn(theta);
  const tip = held;
  const width = id === 'code' ? 0.41 : id === 'veil' ? 0.51 : 0.46;
  // An asymmetric edge is brighter than an expanding disk and clears the player's profile.
  const a = s.at(tip, width * q * x, (vertical ? 1 : q) * width * y, 0.023);
  const b = s.at(tip, -width * 0.67 * q * x, -width * 0.67 * q * y, -0.026);
  mark(s, s.mix(tip, a, 0.12), a, h, 2.27 * v, 0.096, I.CONTACT, 0.39, 2);
  mark(s, tip, b, l, 2.14 * v, 0.081, I.CONTACT, 0.27, 4);
  if (v > 0.041 && s.left) s.dot(tip, l, 0.143, 2.36 * v, I.CONTACT);
  if (s.low || t < -0.034) return;
  const u = ramp(t, -0.028, 0.197),
    size = 0.18 + 0.53 * u;
  for (let i = 0; i < 4 && s.left; i++) {
    const k = c.i * 19 + i * 3,
      side = i % 2 ? 1 : -1,
      r = size * (0.76 + noise(k + 2) * 0.64);
    const dx = side * r,
      dz = (noise(k + 8) - 0.24) * r;
    const pc = s.at(tip, dx, r * (noise(k + 3) - 0.52) + u * (0.31 - 0.4 * u), dz);
    const tail = id === 'code' ? s.off(pc, 0, 0.153 - 0.03 * u) : s.mix(pc, tip, 0.31 * (1 - u) + 0.063);
    mark(s, pc, tail, i === 2 ? l : h, (1 - u) * 1.94, 0.072, id === 'code' ? I.DIGITS : I.SHINE, 0.15, i);
  }
}

// Only the moving object carries colour. A held rock gets shifting facets, never a static tail.
function debrisFlight(s, e, key, h, l) {
  const rock = key === 'starless-glassRain',
    club = key === 'cinderwood-tailBat';
  for (const q of e.cargo.list) {
    if (!q.live || !movingPiece(s, q) || !s.left) continue;
    const p = q.p,
      t = q.age,
      z = q.state === 4,
      k = sat(p.distanceTo(q.tail) * 1.3);
    if (!z) {
      const spin = s.now * 10 + q.id * 1.7;
      mark(
        s,
        s.polar(p, spin, 0.29, 0.07),
        s.polar(p, spin + 0.46, 0.28, 0.155),
        rock ? I.BLUE : I.STEEL,
        0.59 + 0.23 * sn(spin),
        0.044
      );
      continue;
    }
    const color = club ? I.STEEL : rock ? I.MOON : l;
    const tip = s.mix(p, q.to, -0.035);
    s.dot(tip, color, 0.115, 1.75, I.SHINE);
    if (k < 0.055) continue;
    mark(s, p, s.mix(p, q.tail, 0.78), color, k * 1.98, 0.082, I.SHINE, 0.1);
    if (!s.low) {
      const v = (q.id % 2 ? 1 : -1) * 0.146;
      const a = s.at(p, v, 0.03),
        b = s.at(q.tail, v, 0.04);
      mark(s, a, b, club ? I.IRON : h, k * 1.23, 0.047, rock ? I.RIFT : I.EDGE, 0.21);
      if (k > 0.48) mark(s, s.at(q.to, -v, 0.025), s.at(q.old, -v, 0.065), color, 0.75 * k, 0.038, I.THREAD);
    }
  }
}
function ghostSteps(s, c, h, l, paper) {
  const n = min(c.n, 9);
  for (let i = 1; i < n && s.left; i += 3) {
    const f = c.past[i],
      v = s.now - f.at;
    if (v > 0.18 || f.move !== c.name || f.base.distanceToSquared(c.pose.base) < 0.044) continue;
    const u = 1 - v / 0.18,
      a = f.spine,
      b = s.at(a, 0.02, 0.17, -0.18);
    mark(s, a, b, h, 0.97 * u, 0.069, paper ? I.EDGE : I.MIST);
    if (i > 2 && !s.low) {
      mark(s, f.hand, s.mix(f.hand, f.spine, 0.37), l, 1.02 * u, 0.045, I.THREAD);
      mark(s, f.foot, s.mix(f.foot, f.base, 0.45), h, 0.72 * u, 0.059, I.CHIP);
    }
  }
}
// Alternating wings, landing weight and displaced air belong to different joints.
function dragonRush(s, c, d, e, n, p, t) {
  const charge = n === 'charge' || n === 'pounce',
    wing = n === 'wingRend' || n === 'roar',
    tail = n === 'tailBat';
  const dive = /skyHammer|diveBomb|leap/.test(n);
  const j = 31 + c.i * 11,
    u = tempo(t, -0.49, -0.09, 0.03, 0.27);
  if (n === 'roar') {
    const a = p.tip;
    for (let i = 0; i < s.count(8, 3); i++) {
      const off = (s.now * 3.36 + i * 0.618) % 1;
      const q = s.at(
        a,
        (i % 2 ? 1 : -1) * off * (0.28 + noise(i) * 0.77),
        off * (noise(5 + i) * 0.88 - 0.4),
        off * 1.67
      );
      mark(s, q, s.mix(q, a, 0.21), i % 3 === 0 ? I.FIRE : I.IVORY, u * bell(off) * 1.73, 0.068, I.RUSH);
    }
    star(s, a, I.GOLD, u * 1.68, 0.173, 0.14);
  } else if (tail) {
    flow(s, c, 'rear', I.MOON, 0.147, 1.6 * u, 0.107, I.THREAD, 0.19);
    star(s, p.rear, I.IVORY, tempo(t, -0.13, -0.028, 0.031, 0.091) * 1.91, 0.132, -0.54);
  } else if (dive || charge || wing) {
    for (let i = 0; i < 2; i++) {
      const part = wing || dive ? (i ? 'left' : 'wing') : i ? 'off' : 'hand',
        tip = c.anchor(part);
      flow(s, c, part, dive ? I.FIRE : I.STEEL, 0.132, u * 1.73, 0.086, wing ? I.THREAD : I.EDGE);
      if (u > 0.05 && c.n > 1) {
        const a = c.anchor(part, c.past[1]);
        if (tip.distanceToSquared(a) < 6.2) mark(s, s.off(tip, 0, 0.088), s.off(a, 0, 0.14), I.IVORY, u * 1.18, 0.044);
      }
      if (charge && c.n > 1 && tip.y < 1.1)
        dust(s, tip, (s.now * 1.3 + i * 0.14) % 0.31, 0.31, I.IRON, i + 39, 1.18, 5);
    }
  } else {
    const part = c.i % 2 ? 'off' : 'hand',
      a = c.anchor(part);
    flow(s, c, part, n === 'cinderFlurry' ? I.FIRE : I.STEEL, 0.118, u * 2.03, 0.089, I.EDGE);
    star(s, a, I.GOLD, u * 1.61, 0.114, -0.72);
    if (c.n && c.past[0].strike === c.i)
      for (let i = -1; i <= 1; i += 2) {
        const b = c.anchor(part, c.past[0]);
        if (b.distanceToSquared(a) < 4)
          mark(s, s.at(a, i * 0.136, 0, 0.04), s.at(b, i * 0.13, 0.04), I.IVORY, u * 1.52, 0.048, I.EDGE);
      }
  }
  if (!c.hasPin || t < 0 || t > 0.71) return;
  const a = tail ? c.pin.rear : wing ? [c.pin.wing, c.pin.left][c.i % 2] : c.i % 2 ? c.pin.off : c.pin.hand;
  if (!wing || n !== 'roar') {
    star(s, a, tail ? I.MOON : I.GOLD, 2.16 * (1 - ramp(t, 0.022, 0.128)), tail ? 0.154 : 0.203, -0.45);
    shards(s, a, t, 0.41, dive ? I.FIRE : I.STEEL, j, 9, dive ? 2.05 : 1.32, 1.07, 1.42);
  }
  if (charge || dive || wing || tail) {
    for (let i = 0; i < 2; i++) {
      const b = tail ? a : wing ? (i ? c.pin.left : c.pin.wing) : i ? c.pin.off : c.pin.hand;
      if ((tail || wing) && b.y > 3.4) continue;
      dust(s, b, t, 0.61, I.IRON, j + i * 7, dive ? 2.8 : 1.97, 7);
      if (dive) vein(s, b, t, 1.94, I.GOLD, j + i * 7, 0.51, 3);
    }
  }
}
function arts(s, c, d, e, key, h, l, shade) {
  const id = s.id,
    n = c.name,
    p = c.pose,
    t = c.after;
  if (!ok(p.base) || c.aborted || !Number.isFinite(t)) return;
  const u = tempo(t, -0.34, -0.068, 0.032, 0.185);
  const j = 23 + c.i * 31 + n.length,
    delay = c.hasPin && t >= 0;
  if (id === 'cinderwood') return dragonRush(s, c, d, e, n, p, t);
  if (id === 'ash') {
    const air = /glide|leap|wind|ghost|Feint/i.test(n);
    if (air) ghostSteps(s, c, I.IRON, l, false);
    if (n === 'mirrorFeint' && c.feint) {
      star(s, p.tip, I.MOON, bell(c.u) * 1.26, 0.091, 0.2);
      return;
    }
    melee(s, c, d, e, key, h, l, shade);
    const a = kick.test(n) ? p.foot : p.tip;
    if (u > 0.06)
      for (let i = 0; i < s.count(4, 1); i++) {
        const v = (s.now * 3.2 + i * 0.29) % 1,
          b = s.at(a, (noise(j + i) - 0.5) * v * 0.63, v * 0.49, -v * 0.39);
        mark(s, b, s.off(b, 0.016, 0.069, 0), i === 0 ? I.GOLD : h, u * bell(v) * 1.52, 0.045, I.FLAME);
      }
    if (delay && /Kick|glide|leaping/.test(n)) dust(s, c.pin.foot, t, 0.364, I.IRON, j, 1.33, 5);
  } else if (id === 'grove') {
    const back = n === 'resheathe';
    if (!back) flow(s, c, 'tip', I.IVORY, 0.099, u * 2.13, 0.058, I.SHINE);
    const a = back ? p.hand : p.tip;
    if (t < 0.02) star(s, a, l, u * 1.67, 0.087, back ? -0.64 : 0.27);
    if (delay && t < 0.57) {
      const pin = back ? c.pin.hand : c.pin.tip;
      if (t < 0.112) star(s, pin, l, 1.95 * (1 - t / 0.112), 0.138, 0.37);
      const ct = back ? 2 : n === 'returning' ? 6 : 3;
      for (let i = 0; i < s.count(ct, 2); i++) {
        const r = noise(j + i),
          v = t / 0.57;
        const m = s.at(pin, (i % 2 ? 1 : -1) * v * (0.27 + r), v * (0.35 + r * 0.49 - 0.86 * v), v * (0.57 - r));
        dropLeaf(s, m, v, i + j, 0.064 + r * 0.032, i % 2 ? I.JADE : I.MOON);
      }
    }
  } else if (id === 'veil') {
    ghostSteps(s, c, I.BLUE, I.MOON, false);
    const a = c.anchor(c.part);
    star(s, a, l, u * 1.82, 0.114, 1.12);
    flow(s, c, c.part, h, 0.105, u * 1.47, 0.069, I.RIFT);
    if (delay) {
      const b = c.anchor(c.part, c.pin),
        v = ramp(t, 0, 0.238);
      for (let i = 0; i < s.count(5, 2); i++) {
        const k = s.polar(b, i * 2.4, (1 - v) * 0.42, 0.17 * cs(i + j));
        mark(s, k, s.mix(k, b, 0.59), i === 3 ? I.MOON : I.BLUE, (1 - v) * 1.38, 0.048, I.RIFT);
      }
    }
  } else if (id === 'code') {
    const leg = /Kick|Air|Roof|wallStep/.test(n),
      hand = leg ? (c.i % 2 ? 'foot' : 'other') : c.i % 2 ? 'off' : 'hand';
    const a = c.anchor(hand);
    flow(s, c, hand, I.CODE, 0.114, 1.88 * u, 0.064, I.DIGITS, 0.22);
    star(s, a, l, u * 1.82, 0.096, 0.27);
    const reload = n === 'reload';
    if (reload || t < 0.067)
      for (let i = 0; i < s.count(reload ? 7 : 4, 2); i++) {
        const v = (s.now * 2.71 + i * 0.379) % 1,
          b = s.at(reload ? p.spine : a, (i % 2 ? 1 : -1) * (0.067 + 0.064 * i), 0.28 - 0.61 * v, -0.061);
        mark(s, b, s.off(b, 0, 0.096 + 0.138 * noise(i)), h, bell(v) * u * 1.36, 0.046, I.DIGITS, 0.26, i);
      }
    if (delay && t < 0.24) {
      const b = c.anchor(hand, c.pin);
      shards(s, b, t, 0.226, h, j, 7, 0.84, 0.63, 1.31, 0, I.DIGITS);
      if (leg) dust(s, b, t, 0.239, I.IRON, j, 1.07, 5);
    }
  } else if (id === 'fox') {
    ghostSteps(s, c, I.MOON, I.PEARL, true);
    const dive = /Slam|Dive/.test(n),
      leg = /Ladder/.test(n);
    const hand = leg ? 'foot' : c.i % 2 ? 'off' : 'hand',
      a = c.anchor(hand);
    flow(s, c, hand, h, 0.113, 1.84 * u, 0.064, I.THREAD);
    star(s, a, l, u * 1.8, 0.107, -0.34);
    if (delay && t < 0.43) {
      const q = c.anchor(hand, c.pin);
      for (let i = 0; i < s.count(5, 2); i++) {
        const v = t / 0.43,
          pc = s.at(q, (i % 2 ? 1 : -1) * v * (0.39 + noise(j + i)), v * (0.74 - v * 0.75), v * 0.48);
        const b = s.at(pc, 0.078 * sn(8 * v + i), 0.105 * cs(8 * v + i), 0.047);
        mark(s, b, pc, i % 2 ? h : l, (1 - v) * 1.62, 0.067, I.EDGE);
      }
      if (dive) vein(s, q, t, 1.52, I.PEARL, j, 0.33, 3);
    }
  } else if (id === 'ring') {
    const smash = n === 'ringBreaker' || n === 'tileKick';
    const part = n === 'tileKick' ? 'foot' : smash ? 'hand' : c.part;
    const a = c.anchor(part);
    if (!smash) ghostSteps(s, c, I.BLUE, I.GOLD, false);
    flow(s, c, part, h, 0.092, u * 1.96, 0.072, I.SHINE);
    star(s, a, l, u * 1.96, 0.124, -0.6);
    if (c.n && u > 0.12 && a.distanceToSquared(c.anchor(part, c.past[0])) < 2.09)
      s.fork(s.off(a, 0, 0.083), c.anchor(part, c.past[0]), I.BLUE, 0.046, u * 1.45, 3, 0.096, j);
    if (delay) {
      const b = c.anchor(part, c.pin);
      if (smash) vein(s, b, t, n === 'tileKick' ? 1.27 : 2.53, h, j, 0.53, 4);
      shards(s, b, t, 0.31, h, j, smash ? 10 : 5, smash ? 1.61 : 1.07, 0.81, smash ? 1.97 : 1.17);
    }
  } else if (id === 'foundry') {
    const reel = /Reel|scourge|Wheel/.test(n),
      a = reel ? p.tip : c.i % 2 ? p.off : p.hand;
    const flames = n === 'vespers' || n === 'vigil';
    if (!flames) flow(s, c, reel ? 'tip' : c.i % 2 ? 'off' : 'hand', I.IRON, 0.123, u * 1.49, 0.081, I.CHIP);
    const k = flames ? tempo(t, -0.59, -0.21, 0.04, 0.39) : u;
    if (flames) s.dot(a, I.GOLD, 0.119, k * 1.82, I.CONTACT);
    else star(s, a, I.GLARE, k * 1.87, 0.134, 0.45);
    for (let i = 0; i < s.count(6, 2) && k > 0.1; i++) {
      const v = (s.now * 2.46 + i * 0.386) % 1;
      s.dot(
        s.at(a, (noise(i * 7) - 0.5) * 0.38, v * 0.44, (noise(i + 1) - 0.5) * v * 0.34),
        i % 2 ? h : I.GOLD,
        0.055,
        bell(v) * k * 1.38,
        I.GRAIN
      );
    }
    if (delay && !flames) shards(s, reel ? c.pin.tip : c.pin.hand, t, 0.39, h, j, 8, 1.31, 1.03, 1.71);
  } else if (id === 'city') {
    const tower = n === 'throughTower';
    const a = tower ? p.spine : p.hand;
    star(s, a, I.GLARE, u * 1.81, 0.18, -0.28);
    flow(s, c, tower ? 'spine' : 'hand', h, 0.134, u * 1.72, 0.092, I.THREAD);
    if (delay) {
      const b = tower ? c.pin.spine : c.pin.hand;
      for (let i = 0; i < 2; i++) {
        s.face(d.yaw + (i ? 1 : -1) * 1.18);
        shards(s, b, t, 0.47, i ? l : I.STEEL, j + i, 6, 2.32, 1.68, 0.81);
      }
      dust(s, b, t, 0.59, I.STEEL, j, 2.57, 7);
    }
  } else if (id === 'starless') {
    star(s, p.hand, I.PEARL, u * 1.67, 0.127, 0.72);
    const lift = n === 'glassRain';
    for (let i = 0; i < s.count(6, 2) && u > 0.1; i++) {
      const v = (s.now * 2.57 + i * 0.27) % 1,
        b = s.polar(p.hand, i * 2.4, 0.33 * (1 - v), 0.39 * (1 - v));
      mark(s, b, s.off(b, 0, lift ? 0.17 : -0.12), I.BLUE, bell(v) * u * 1.48, 0.058, I.RIFT);
    }
    if (delay && !lift) vein(s, c.pin.hand, t, 2.4, h, j, 0.62, 5);
  }
}

// Transitions are timed from actual wake, change and defeat callbacks. A form
// change must not leave a world-space hazard where the boss used to stand.

export { limb, melee, edgeRelief, firingEdge, arts, debrisFlight, dragonRush, palm };
