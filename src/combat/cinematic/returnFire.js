import { gate, wave, out, floor } from './pen.js';
import { GOLD, PEARL, IVORY, IRON, STEEL, EDGE, CHIP, CONTACT, CARRY, FLAME, SHINE, RUSH } from './strokes.js';
import { follow, spall } from './motion.js';
import { footfall } from './trace.js';
import { lash } from './brass.js';
import { clasp, scythe } from './stepWind.js';
import { seam, surge } from './stillLake.js';

// The deflect is over. On the first unchanged beat he takes the gap
// with one hand. A second, longer, stroke begins with the hip turn.
// Form one steps through a straight crease. Form two turns the crease
// inside out. Form three vents current just wide of the wrist.
function press(s, c, gold, storm, blink) {
  const t = c.after,
    k = gate(t, -0.229, -0.014) * (1 - gate(t, 0.042, 0.263));
  if (!k || !s.left) return;
  const f = c.hasPin ? c.pin : c.pose;
  const p = f.hand;
  if (c.hasPin) s.face(c.yaw2);
  const tone = storm ? PEARL : gold ? IRON : GOLD;
  if (c.form) {
    const swing = s.at(p, -1.18, 0.23, -0.46);
    const point = s.at(f.wing, -0.74, gold ? 0.54 : -0.31, -0.65);
    s.bend(p, swing, point, tone, SHINE, 0.237, 1.76 * k, s.count(5, 3), 0.22, 0.29, 6);
    if (s.left && storm)
      s.fork(p, s.at(swing, -0.33, 0.62, 0.29), IVORY, 0.194, 1.64 * k, s.count(4, 2), 0.29, floor(c.t * 18));
    if (s.left && gold)
      s.bend(
        p,
        s.at(swing, -0.31, 0.34),
        s.at(point, -0.47, 0.56),
        GOLD,
        FLAME,
        0.239,
        1.68 * k,
        s.count(5, 2),
        0.18,
        0.19
      );
    if (s.left) follow(s, c, 'hand', IVORY, RUSH, 0.224, 1.56 * k, 0.112, 0.24, 5);
    return;
  }
  if (!c.hasPin) return;
  if (t < 0.084) s.dot(p, IVORY, 0.271, 1.91 * k, CONTACT);
  const v = out((t + 0.029) * 6.91),
    fading = gate(t, 0.043, 0.248);
  if (!storm && !gold) {
    // The straight return punches a tight trough down the line.
    // The crest rolls NEXT to his arm, unlike Still Water's cut.
    const start = s.at(p, -0.06, -0.06, -0.18);
    const knee = s.at(p, -2.04, 0.32, 0.63);
    const end = s.at(p, -0.21, 0.47, 0.56 + 1.69 * v);
    const fold = s.at(p, 1.24, -0.47, 0.04);
    const knee2 = s.at(p, 0.51, -0.74, v * 1.49);
    s.ribbon(
      start,
      knee,
      end,
      0.83 * fading,
      0.78 + 0.22 * v,
      GOLD,
      CARRY + SHINE,
      0.291,
      1.93 * k,
      s.count(6, 3),
      0.29,
      3
    );
    s.ribbon(start, fold, knee2, 0.91 * fading, 0.91, IVORY, EDGE, 0.237, 1.76 * k, s.count(4, 2), 0.23, 7);
    if (s.left)
      s.ribbon(
        s.at(start, -0.17, -0.062),
        s.at(knee, -0.51, -0.41),
        s.at(end, -0.46, -0.23),
        0.22 + 0.64 * fading,
        0.93,
        IRON,
        RUSH,
        0.207,
        1.58 * k,
        s.count(5, 2),
        0.21,
        11
      );
    if (s.left) s.line(s.mix(p, end, fading), s.at(end, -0.32, -0.17), IVORY, SHINE, 0.172, 1.37 * k);
    if (s.left) spall(s, p, t, GOLD, CHIP, s.count(8, 1), 5.43, 2.16, 2.51, 17, 0.273, k * 1.47, 9);
    return;
  }
  const rake = storm ? 1.44 : 1.75,
    turn = blink ? -1 : 1;
  const side = turn * rake;
  // Start both halves on the SAME palm. A bent gold streak passes
  // the arm. A steep, shorter one vents backwards along the sleeve.
  const outer = s.at(p, -side * (gold ? 1.7 : 1.26), gold ? 0.13 : -0.38, 0.16 + 0.47 * v);
  const point = s.at(p, -side * (gold ? 0.54 : 0.57), gold ? 0.46 : 0.18, 0.76 + v * (blink ? 1.76 : 1.27));
  const other = s.at(p, side * (0.93 + 0.51 * v), blink ? -0.49 : 0.61, 0.27 - 0.36 * v);
  const lip = s.at(p, side * (gold ? 0.84 : 1.21), blink ? -1.29 : storm ? 1.05 : 0.52, -1.76 * v);
  s.ribbon(p, outer, point, 0.91 * fading, 1, tone, CARRY + SHINE, 0.273, k * 1.96, s.count(6, 3), 0.32, 4);
  s.ribbon(
    p,
    other,
    lip,
    0.88 * fading,
    1,
    gold ? GOLD : IVORY,
    EDGE,
    gold ? 0.293 : 0.234,
    k * 1.79,
    s.count(5, 2),
    0.26,
    8
  );
  if (s.left && storm) {
    const joint = s.q(p, outer, point, 0.33 + 0.52 * fading);
    const down = s.flat(joint, -0.74, 0.128, 0.63);
    s.fork(joint, down, PEARL, 0.196, k * 1.76, s.count(5, 2), 0.32, 4);
    if (s.left) s.fork(down, s.at(down, -0.59, 0.054, 0.64), GOLD, 0.18, k * 1.55, s.count(4, 1), 0.37, 3);
    if (!s.low && s.left)
      s.fork(s.mix(p, lip, 0.24), s.at(lip, 0.27, 0.42, 0.26), IVORY, 0.163, 1.54 * k, 5, 0.31, 7 + floor(t * 21));
  } else if (gold && s.left) {
    const start = s.q(p, outer, point, 0.41 + 0.36 * fading);
    const hook = s.at(start, -0.43 * turn, -0.17, 0.23);
    const up = s.at(start, -0.33 * turn, 0.87 + 0.64 * v, -0.64);
    s.bend(start, hook, up, GOLD, FLAME, 0.262, 1.84 * k, s.count(4, 2), 0.31, 0.26, 7);
    if (s.left && !s.low)
      s.ribbon(
        p,
        s.at(other, 0.49 * turn, 0.35),
        s.at(lip, 0.29 * turn, 0.69),
        0.18 + 0.71 * fading,
        0.97,
        IVORY,
        EDGE,
        0.212,
        1.76 * k,
        4,
        0.17,
        12
      );
    if (s.bits) s.bit(start, -4 * turn * s.z, 3.71, 4 * turn * s.x, GOLD, "'", 0.21, -14);
  }
  if (s.left && !s.low)
    s.ribbon(
      p,
      s.at(outer, 0.13, -0.19, -0.27),
      s.at(point, -0.12, -0.44, -0.21),
      0.14 + 0.71 * fading,
      0.89,
      gold ? GOLD : storm ? STEEL : IRON,
      CHIP,
      0.18,
      1.54 * k,
      4,
      0.31,
      4
    );
  if (s.left)
    spall(s, p, t, storm ? STEEL : gold ? IRON : GOLD, CHIP, s.count(10, 2), 6.07, 2.8, 1.66, 16, 0.265, 1.61 * k);
}

function lift(s, c) {
  const t = c.after,
    leg = c.last,
    k = gate(t, leg ? -0.214 : -0.169, -0.014) * (1 - gate(t, 0.052, leg ? 0.244 : 0.196));
  if (!k || !s.left) return;
  const pose = c.hasPin ? c.pin : c.pose;
  if (c.hasPin) s.face(c.yaw2);
  const p = pose.tip;
  if (c.hasPin && t < 0.074) s.dot(p, IVORY, 0.224, 1.85 * k, CONTACT);
  if (leg) {
    scythe(s, c, p, 'round', k, false);
    if (s.left && t >= 0) footfall(s, pose.other, t, GOLD, 0.83, -1, 1.16, CHIP);
  } else {
    const v = out((t + 0.034) * 7.4),
      cut = gate(t, 0.03, 0.189);
    const root = s.at(p, -1.62 - 0.23 * v, 0.34, -0.89);
    const peak = s.at(p, -0.62, 1.28 + v * 1.31, -0.94 - 0.37 * v);
    // The round kick reverses the motion. Give its short knee a
    // rising outside hook and a thin wake shearing off underneath.
    s.ribbon(p, root, peak, 0.89 * cut, 1, GOLD, CARRY + SHINE, 0.307, 1.93 * k, s.count(6, 4), 0.33, 5);
    const low = s.at(p, -1.46, -0.076, 0.36);
    const offset = s.at(p, -1.36, 0.51, -0.76);
    s.ribbon(p, low, offset, 0.78 * cut, 0.96, IRON, EDGE, 0.216, k * 1.77, s.count(4, 2), 0.34, 12);
    if (s.left)
      s.bend(p, s.at(p, 0.83, 0.22, 0.48), s.at(p, 0.41, 0.81, 1.24), IVORY, RUSH, 0.214, k * 1.56, s.count(4, 2));
    if (s.left && c.form) s.line(p, pose.foot, GOLD, SHINE, 0.217, 1.62 * k, 0.164, k * 0.74, 7);
  }
  if (s.left && t < 0.07) follow(s, c, 'tip', IVORY, RUSH, 0.231, k * 1.73, 0.163, 0.16, 5);
  if (s.left && c.hasPin)
    spall(s, p, t, leg ? GOLD : IRON, CHIP, s.count(8, 1), 5.67, leg ? 2.93 : 4.82, 1.63, 15, 0.26, 1.56 * k, 9);
}

export function answer(s, c, d, e) {
  if (c.feint || !s.left) return;
  if (c.b.ki === 'bolt') return hopBolt(s, c, d, e);
  if (c.name === 'riposteKnee') return lift(s, c);
  const storm = c.name === 'riposte3',
    blink = c.name === 'riposteVanish';
  const gold = c.name === 'riposte2' || blink;
  if (c.last) return press(s, c, gold, storm, blink);
  if (c.b.blink) {
    if (!c.beat?._blinked) {
      if (c.b.blink.sign) clasp(s, c);
      return;
    }
    seam(s, c, e.displaced.latest(), storm);
  }
  if (gold && c.part === 'fistL' && s.left) {
    // A more pointed answering stroke starting at the left knuckle.
    // Lift the short end clear of the standing aura on his left side.
    const t = c.after,
      k = gate(t, -0.144, -0.024) * (1 - gate(t, 0.041, 0.19));
    if (k) {
      const p = (c.hasPin ? c.pin : c.pose).tip;
      const end = s.at(p, 1.97, 0.54, -1.11);
      const bend = s.at(p, 1.42, 0.31, 0.57);
      s.ribbon(
        p,
        bend,
        end,
        0.81 * gate(t, 0.043, 0.178),
        1,
        IVORY,
        CARRY + SHINE,
        0.261,
        k * 1.94,
        s.count(6, 3),
        0.34,
        3
      );
      if (s.left)
        s.bend(p, s.at(bend, 0.29, -0.29), s.at(end, 0.089, -0.44, 0.51), IRON, FLAME, 0.197, k * 1.71, s.count(4, 1));
    }
  }
  if (storm && s.left) {
    const t = c.after,
      k = gate(t, -0.161, -0.019) * (1 - gate(t, 0.022, 0.178));
    if (k) {
      const p = (c.hasPin ? c.pin : c.pose).hand;
      const tip = s.at(p, -1.63, 0.94, -0.91 + 0.56 * wave(k));
      s.fork(p, tip, PEARL, 0.218, 1.81 * k, s.count(6, 3), 0.36, 11 + floor(c.t * 21));
    }
  }
  lash(s, c, gold);
}

// At distance the travel along the hop is readable. Keep the actual
// lightning as a thin core. A second, jointed seam touches it twice,
// changing direction sharply at each junction. Branches are open and
// go dark before the centre, especially against the brighter tiles.
function hopBolt(s, c, d, e) {
  if (c.form) return surge(s, c, d, e);
  const q = e.lightning.latest();
  if (!q.live || q.name !== c.name || q.age > 0.33 || !s.left) return;
  const a = q.p,
    b = q.to,
    t = q.age;
  const span = a.distanceTo(b);
  if (span < 3.26) return surge(s, c, d, e);
  const gap = Math.min(1.21, span * 0.179);
  const rise = out(t / 0.158),
    h = 1 - gate(t, 0.05, 0.222),
    k = 1 - gate(t, 0.021, 0.164);
  const shift = floor(t * 23);
  s.axis(b.x - a.x, b.z - a.z);
  const knee = s.at(s.mix(a, b, 0.31), -0.71 * gap, 0.51 * gap, -0.27);
  const joint = s.mix(a, b, 0.47);
  const spur = s.at(s.mix(a, b, 0.68), gap * 0.81, -0.33, -0.18);
  const join = s.mix(a, b, 0.82);
  const heat = h * 1.84;
  // The hard corners stay legible at reduced quality by reserving
  // one span for the second hinge, before lighting any branches.
  s.fork(a, knee, PEARL, 0.226, heat, s.count(5, 2), 0.31, shift);
  s.fork(knee, joint, STEEL, 0.208, heat, s.count(4, 1), 0.26, shift + 6);
  s.fork(joint, spur, GOLD, 0.231, heat, s.count(5, 2), 0.32, shift + 13);
  s.fork(spur, join, IVORY, 0.221, heat, s.count(4, 1), 0.39, shift + 4);
  s.fork(join, b, PEARL, 0.244, heat, s.count(3, 1), 0.34, shift + 24);
  if (k > 0.043 && s.left) {
    const up = s.at(knee, -0.43 - 0.06 * rise, 0.62, 0.51);
    const rim = s.at(up, -0.43, 0.23, Math.min(1.26, span * 0.145));
    s.fork(knee, up, PEARL, 0.186, k * 1.61, s.count(3, 1), 0.27, shift + 8);
    if (s.left) s.fork(up, rim, STEEL, 0.159, k * 1.32, s.count(3, 1), 0.39, shift + 18);
    if (!s.low && s.left) {
      const down = s.at(spur, 0.41, -0.34, 0.39);
      s.fork(spur, down, IVORY, 0.204, k * 1.64, 3, 0.22, shift + 31);
      if (s.left) s.fork(down, s.at(down, 0.21, 0.52, 0.67), IRON, 0.139, k * 1.33, 3, 0.36, shift + 45);
    }
  }
  if (s.left) s.dot(b, IVORY, 0.246, h * 2.03, CONTACT);
  if (s.left) spall(s, b, t, GOLD, CHIP, s.count(9, 3), 6.45, 5.1, 2.28, 18, 0.318, 1.55, 9);
}
