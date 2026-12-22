import { floor, gate, out, fract, wave } from './pen.js';
import { GOLD, IVORY, PEARL, IRON, STEEL, EDGE, SHINE, CHIP, FLAME, CARRY, THREAD, RUSH, CONTACT } from './strokes.js';
import { spall, follow } from './motion.js';
import { clasp, push } from './stepWind.js';
import { lash, rise } from './brass.js';
import { lance } from './ring.js';
import { hammer } from './sunPalm.js';

// The light in all three catches comes IN. No attack, target line,
// hammer or pulse on the floor unless the stance really caught a cut.
function reeds(s, c, p, k, v, lock) {
  // The line runs between the low right and raised left palm. Two
  // shallow ripples flatten towards it and stop at the open hand.
  const a = p.hand,
    b = p.off,
    mid = s.mix(a, b, 0.5);
  const l = s.at(mid, -0.94 * v, -0.091, -0.07);
  const r = s.at(mid, 1.21 * v, 0.091, 0.28);
  const u = fract(c.t * 2.4),
    w = wave(u);
  const white = lock ? IVORY : STEEL;
  s.line(mid, l, white, SHINE, 0.19, 1.61 * k, 0.084, 0.42 * k);
  if (s.left) s.line(mid, r, white, SHINE, 0.193, 1.71 * k, 0.087, 0.41 * k);
  if (s.left) s.line(a, b, PEARL, EDGE, 0.171, 1.41 * k, 0.186, 1.69 * k);
  for (let j = 0; j < 2 && s.left; j++) {
    const f = j ? 1 : -1;
    const to = j ? b : a;
    const far = s.at(mid, f * (1.66 - 0.53 * u), 0.044 * f, 0.81 - 0.32 * u);
    const hinge = s.at(mid, f * 0.89, 0.31 * f, v * (1.21 - 0.19 * u));
    s.bend(to, hinge, far, j ? IVORY : PEARL, EDGE, 0.181, (1.07 + 0.57 * w) * k, s.count(4, 2), 0.27, 0.18, j);
    if (s.left && lock) s.dot(to, white, 0.198, 1.86 * k, CONTACT);
    if (s.left && !s.low) {
      const lip = s.at(far, f * 0.13, -0.16, 0.14);
      s.ribbon(
        to,
        s.at(hinge, 0, -0.19, 0.13),
        lip,
        0.11,
        1 - 0.76 * u,
        STEEL,
        THREAD,
        0.157,
        k * 1.42 * w,
        4,
        0.38,
        j + 3
      );
    }
  }
}

function glass(s, c, p, k, v, lock) {
  // Golden Mirror. The far edge of a convex disc tilted to his left
  // lights up first. The nearer edge closes around the one raised hand.
  const a = p.off,
    u = fract(c.t * 2.27),
    sweep = wave(u);
  const foot = s.at(a, -0.41 * v, -1.12 * v, 0.37 * v);
  const head = s.at(a, 0.46 * v, 1.15 * v, -0.31 * v);
  const bright = s.at(a, 1.87 * v, -0.42 * v, 0.37 * v);
  const dark = s.at(a, -1.72 * v, 0.21 * v, -0.38 * v);
  const f = 1 - gate(c.u, 0.021, 0.39);
  s.ribbon(foot, bright, head, 0.37 * f, 0.98, GOLD, SHINE, 0.264, 1.91 * k, s.count(8, 4), 0.38);
  if (s.left) s.ribbon(head, dark, foot, 0.38 * f, 0.88, IRON, EDGE, 0.228, 1.77 * k, s.count(7, 3), 0.29, 7);
  if (s.left) s.line(a, s.at(a, 0.51 * v, 0.37 * v, 0.06), IVORY, SHINE, 0.215, k * 1.79);
  if (s.left && lock) s.dot(a, IVORY, 0.229, 1.93 * k, CONTACT);
  if (!s.low && s.left) {
    // A moving highlight crosses the outer rim. Leave the middle
    // hollow so the open hand remains visible against his amber aura.
    const r = s.q(foot, bright, head, 0.1 + 0.73 * u);
    s.ribbon(foot, bright, head, 0.069 + 0.68 * u, 0.31 + 0.64 * u, IVORY, SHINE, 0.23, 2.09 * k * sweep, 4, 0.51, 11);
    if (s.left)
      s.bend(
        r,
        s.at(r, 0.29, -0.12, 0.049),
        s.at(r, 0.36, 0.72, -0.27),
        IRON,
        FLAME,
        0.202,
        1.44 * k * sweep,
        4,
        0.29,
        0.36,
        9
      );
    if (s.left)
      s.ribbon(
        s.at(foot, -0.29, 0.15),
        s.at(dark, -0.23, 0.21),
        head,
        0.28,
        0.87,
        GOLD,
        THREAD,
        0.165,
        k * 1.49,
        5,
        0.18,
        3
      );
  }
}

function current(s, c, p, k, v, lock) {
  const step = floor(c.t * 14);
  for (let j = 0; j < 2 && s.left; j++) {
    const side = j ? 1 : -1,
      a = j ? p.off : p.hand;
    const q = fract(c.t * 2.17 + j * 0.59);
    const root = s.at(a, side * (1.05 - 0.29 * q) * v, 0.57 - 0.23 * q, -(0.43 + 0.56 * q) * v);
    const bend = s.at(a, side * (0.49 + 0.29 * q) * v, 0.14, -0.49 * v);
    // Hooks of current travel down the outside of each open arm.
    // Terminate at its own heel, never at the approaching player.
    const heel = s.flat(a, 0.44 * side, 0.097, -0.45);
    const kink = s.at(a, side * 0.79 * v, -0.21, -0.039);
    const h = k * (1.61 + 0.24 * wave(q));
    s.fork(a, kink, PEARL, 0.214, h, s.count(4, 2), 0.197, 7 * j + step);
    if (s.left) s.fork(kink, heel, j ? GOLD : PEARL, 0.177, k * 1.54, s.count(4, 1), 0.22, j * 11 + step);
    if (s.left) s.fork(a, bend, j ? STEEL : GOLD, 0.176, 1.57 * k, s.count(4, 1), 0.162, j * 17 + 7 + step);
    if (s.left && lock) s.dot(a, PEARL, 0.211, 1.89 * k, CONTACT);
    if (!s.low && s.left) s.fork(s.mix(root, bend, q), bend, STEEL, 0.123, k * wave(q) * 1.57, 4, 0.29, 21 * j + step);
  }
}

function hold(s, c, gold, storm) {
  // Use gameplay's fraction of the actual timed hold, including a
  // randomly extended wait. Remain open only through the catch window.
  const from = c.b.stance.from ?? 0.3,
    lock = !!c.act && c.u >= from && c.u < 1;
  if (c.exit > 0) {
    // Leave the last reflection behind where his palms WERE. The
    // stance and its bright edge stop together, even while recovering.
    if (c.exit > 0.237 || !c.n) return;
    const v = gate(c.exit, -0.017, 0.248),
      k = 1 - gate(c.exit, 0, 0.228);
    s.face(c.yaw);
    for (let j = 0; j < (gold ? 1 : 2) && s.left; j++) {
      const p = j ? c.prev.hand : c.prev.off,
        f = j ? -1 : 1;
      const a = s.at(p, f * (0.35 + 0.18 * v), -0.92 * v, -0.073);
      const b = s.at(p, f * (0.72 + 0.21 * v), -0.17 - 0.96 * v, 0.13);
      s.line(a, b, storm ? PEARL : gold ? GOLD : IVORY, SHINE, 0.19, k * 1.53, 0.109, k * 0.49, j);
      if (s.left)
        s.line(
          s.at(a, -f * 0.16, -0.28, -0.1),
          s.at(a, 0.19 * f, -0.29, 0.24),
          gold ? IRON : STEEL,
          CHIP,
          0.159,
          k * 1.29
        );
    }
    return;
  }
  const v = gate(c.u, 0.02, from + 0.063),
    k = gate(c.u, 0.031, from) * (lock ? 1 : 0.48);
  if (k < 0.027 || !s.left) return;
  if (gold) glass(s, c, c.pose, k, v, lock);
  else if (storm) current(s, c, c.pose, k, v, lock);
  else reeds(s, c, c.pose, k, v, lock);
}

// The image in the mirror disappears at the old palm. The copy opens
// one plane at a time at the NEW footfall. The second blink marks the
// landing position, and never drags a strike between the two points.
export function seam(s, c, q, storm = false) {
  if (!q?.live || q.name !== c.name || q.age > c.lead * c.u + 0.047 || q.age > 0.31 || c.after >= -0.19 || !s.left)
    return;
  const t = q.age,
    u = out(t / 0.23),
    fade = gate(t, 0.04, 0.32),
    k = (1 - fade) * gate(-c.after, 0.19, 0.33);
  const sign = c.i % 2 ? 1 : -1;
  const root = s.at(q.to, sign * 0.44, 0.14, -0.22);
  const knee = s.at(q.to, sign * (1.97 + 0.53 * u), 1.57, -0.64);
  const head = s.at(q.to, sign * 0.31, 2.36, -0.07);
  const rim = s.q(root, knee, head, 0.11 + u * 0.69);
  const heel = s.at(q.to, -sign * (0.41 + 0.74 * u), 0.16, -0.49);
  s.ribbon(
    root,
    knee,
    head,
    0.88 * fade,
    0.27 + 0.73 * u,
    storm ? PEARL : IVORY,
    SHINE,
    0.268,
    1.91 * k,
    s.count(6, 3),
    0.39,
    7
  );
  if (s.left) s.fork(s.mix(root, heel, fade), heel, storm ? GOLD : IRON, 0.213, 1.71 * k, s.count(4, 1), 0.29, 11);
  if (!s.low && s.left) {
    s.fork(
      rim,
      s.at(rim, sign * 0.36, 0.57 + u * 0.31, 0.54),
      storm ? STEEL : GOLD,
      0.162,
      1.43 * k,
      4,
      0.27,
      floor(c.t * 14)
    );
    const fold = s.at(q.p, -sign * 0.31, 0.29, 0.07);
    const tip = s.at(q.p, sign * 0.17, 2.31, 0.29);
    const side = s.at(q.p, -sign * 1.56 * (1 - u), 0.71, 0.02);
    s.ribbon(fold, side, tip, u * 0.69, 0.93, storm ? STEEL : GOLD, EDGE, 0.222, 1.36 * k, 6, 0.24, c.i);
  }
}

export function drivePalm(s, c, storm = false) {
  const t = c.after,
    k = gate(t, -0.29, -0.016) * (1 - gate(t, 0.062, 0.327));
  if (!k || !s.left) return;
  const p = c.hasPin ? c.pin.hand : c.pose.hand;
  if (c.hasPin) s.face(c.yaw2);
  if (c.form) {
    // The thin still line returns at waist height. It buckles only
    // when the palm drives through, so a clash can interrupt it.
    const v = out((t + 0.297) * 3.61),
      r = 1.91 - 0.84 * v;
    for (let j = 0; j < 2 && s.left; j++) {
      const sign = j ? 1 : -1;
      const hinge = s.at(p, sign * r, 0.32 * sign, 0.34);
      const corner = s.at(p, sign * r * 1.26, 0.25 * sign, -0.83);
      s.bend(
        p,
        hinge,
        corner,
        storm && j ? PEARL : j ? IVORY : GOLD,
        SHINE,
        0.219,
        1.65 * k,
        s.count(5, 2),
        0.27,
        0.15,
        j
      );
    }
    if (s.left) follow(s, c, 'hand', GOLD, RUSH, 0.207, 1.48 * k, 0.131, 0.19, 5);
    return;
  }
  if (!c.hasPin) return;
  if (t < 0.079 && s.left) s.dot(p, IVORY, 0.28, 2.02 * k, CONTACT);
  push(s, c, p, 'palm', k, storm);
  if (s.left) spall(s, p, t, storm ? PEARL : GOLD, CHIP, s.count(8, 2), 6.32, 3.24, 2.4, 16, 0.314, 1.52 * k, 16);
}

function glassCut(s, c, gold, storm) {
  if (!c.act?.beats?.[0].caught || c.i !== 1 || c.age < 0.05 || !s.left) return;
  const t = c.u * c.lead,
    k = 1 - gate(t, 0.016, 0.224);
  if (!k || c.beat?._blinked) return;
  const a = c.load.off,
    v = out(t / 0.24);
  const h = gold ? 1.24 : 0.46;
  for (let j = 0; j < 2 && s.left; j++) {
    const side = j ? 1 : -1;
    const at = storm && !j ? c.load.hand : a;
    const top = s.at(at, side * (1.56 - v * 0.96), side * h, 0.49 - 0.72 * v);
    const turn = s.at(at, side * (1.33 - 1.21 * v), -side * h * 0.22, 0.9 - 0.76 * v);
    if (storm) s.fork(at, top, j ? GOLD : PEARL, 0.178, 1.68 * k, s.count(5, 2), 0.34, 8 * j + floor(c.t * 17));
    else
      s.ribbon(
        at,
        turn,
        top,
        v * 0.59,
        0.97,
        j ? IVORY : gold ? GOLD : PEARL,
        SHINE,
        0.231,
        1.75 * k,
        s.count(5, 2),
        0.27,
        j
      );
    if (!s.low && s.left)
      s.line(top, s.at(top, side * 0.57, 0.23 - 0.41 * v, -0.13), gold ? IRON : STEEL, CHIP, 0.144, 1.55 * k);
  }
}

function chargeHeel(s, c) {
  // For Thunder Mirror the descent hooks over the heel. Conduct the
  // first discharge down the ankle, then fracture inside the 2.6m disk.
  const t = c.after;
  if (!s.left || t < -0.338 || t > 0.48) return;
  const hit = c.hasPin,
    p = hit ? c.pin.foot : c.pose.foot;
  const k = gate(t, -0.344, -0.04) * (1 - gate(t, 0.046, 0.274)),
    v = out((t + 0.012) * 6);
  if (hit) s.face(c.yaw2);
  if (k > 0.043) {
    const toe = hit ? s.flat(p, 0, 0.11) : p;
    const crown = s.at(toe, 0.46 - v * 1.33, 2.18 + 0.68 * v, -1.52);
    const ridge = s.at(toe, -1.47, 1.18 + 0.78 * v, 0.33 + 0.38 * v);
    s.ribbon(
      toe,
      ridge,
      crown,
      gate(t, 0.046, 0.267) * 0.81,
      1,
      PEARL,
      CARRY + SHINE,
      0.366,
      2.11 * k,
      s.count(6, 3),
      0.29,
      12
    );
    if (s.left) {
      const arm = s.q(toe, ridge, crown, 0.47);
      const end = s.at(arm, -0.73, 0.68, 0.52);
      s.fork(arm, end, GOLD, 0.191, k * 1.74, s.count(4, 1), 0.32, 8 + floor(c.t * 14));
    }
    if (!s.low && s.left)
      s.fork(toe, s.at(crown, -0.65, -0.19, -0.34), STEEL, 0.184, 1.66 * k, 7, 0.38, floor(c.t * 16));
  }
  if (!hit || !s.left) return;
  const start = s.flat(p, 0, 0.13),
    peel = gate(t, 0.071, 0.462),
    heat = 1 - peel;
  for (let j = 0; j < s.count(4, 2) && s.left; j++) {
    const side = j % 2 ? 1 : -1,
      w = out((t - 0.011 * j + 0.019) * 5.53);
    const bend = s.at(start, side * (0.39 + 0.58 * w), 0.027, j === 1 ? -0.73 : 0.41);
    const edge = s.at(
      start,
      side * (j >= 2 ? 0.81 : 1.89) * w,
      0.094 + wave(w) * 0.36,
      (j === 0 ? 0.95 : j === 1 ? -0.43 : j === 2 ? -1.67 : 2.08) * w
    );
    s.line(s.mix(start, bend, peel), bend, GOLD, EDGE, 0.269, 1.97 * heat, 0.223, 1.57 * heat, j);
    if (s.left)
      s.fork(
        s.mix(bend, edge, 0.78 * peel),
        edge,
        j === 1 ? GOLD : PEARL,
        0.21,
        1.94 * heat,
        s.count(4, 2),
        0.49,
        j + 4
      );
    if (!s.low && s.left)
      s.line(edge, s.at(edge, side * 0.36, 0.71 * heat, 0.43), j ? PEARL : IRON, CHIP, 0.19, heat * 1.74);
  }
  if (s.left) spall(s, start, t, GOLD, CHIP, s.count(11, 3), 6.4, 4.72, 1.93, 18, 0.439, 1.53 * heat);
}

export function mirror(s, c, d, e) {
  const gold = c.name === 'goldenMirror',
    storm = c.name === 'thunderMirror';
  if (c.i === 0 && c.b.stance) return hold(s, c, gold, storm);
  if (c.feint || !s.left) return;
  // The bolt is a genuine zone hit. Follow the game's measured endpoints
  // for its one strike, including cover or a miss. A returned bolt
  // still uses the independent return animation.
  if (c.b.ki === 'bolt') {
    surge(s, c, d, e);
    if (s.left && c.form) glassCut(s, c, gold, true);
    return;
  }
  if (c.i === 1) glassCut(s, c, gold, storm);
  if (!s.left) return;
  if (c.b.blink) {
    if (!c.beat?._blinked) {
      if (c.b.blink.sign) clasp(s, c);
      return;
    }
    seam(s, c, e.displaced.latest(), storm);
    if (!s.left) return;
  }
  if (!gold && !storm) {
    if (!c.last) lash(s, c);
    else drivePalm(s, c);
  } else if (storm) chargeHeel(s, c);
  else if (c.last) shatter(s, c);
  else rise(s, c, true);
}

// Compress the mirror shape into the gap between the two knuckles.
// It shears into hot sections on the actual impact, and cools from
// the inside out. Stagger the release of the far, dimmer fragments.
function shatter(s, c) {
  if (c.form) return hammer(s, c, false);
  const t = c.after;
  if (!c.hasPin || t > 0.61 || !s.left) return;
  const a = c.pin.hand,
    b = c.pin.off;
  const hot = 1 - gate(t, 0.044, 0.241),
    v = out(t * 6.69),
    fade = gate(t, 0.088, 0.498);
  const hub = s.flat(s.mix(a, b, 0.5), 0, 0.14);
  s.face(c.yaw2);
  if (hot > 0.047) {
    for (let j = 0; j < 2 && s.left; j++) {
      const sign = j ? 1 : -1,
        p = j ? b : a;
      const heel = s.flat(p);
      const fold = s.at(p, sign * 2.08, 1.41, 0.91 + v * 0.27);
      const back = s.at(p, -sign * 0.31, 2.73, -1.81);
      s.ribbon(
        heel,
        fold,
        back,
        0,
        0.98 - 0.67 * v,
        j ? GOLD : IVORY,
        CARRY + SHINE,
        0.346,
        2.08 * hot,
        s.count(6, 2),
        0.26,
        7 + j
      );
      if (!s.low && s.left) s.line(p, s.at(heel, 0.39 * sign, 0.07, 0.073), GOLD, SHINE, 0.286, hot * 1.85);
    }
  }
  for (let j = 0; j < s.count(5, 2) && s.left; j++) {
    const side = j % 2 ? 1 : -1;
    const open = out((t + 0.017 - 0.016 * j) * 5.41);
    const dist = j === 1 ? 2.11 : j === 0 ? 2.38 : j === 4 ? 0.67 : 1.36;
    const z = j === 1 ? -1.71 : j === 0 ? 1.31 : j === 4 ? 2.64 : j === 2 ? -1.86 : 1.32;
    const joint = s.at(hub, side * (0.26 + 1.14 * open), 0.057, z * 0.37 * open);
    const root = s.at(hub, side * 0.24, 0.064, 0);
    const edge = s.at(hub, side * dist * open, 0.062 + 0.41 * wave(open), z * open);
    const e = 1 - fade;
    if (j < 2) {
      s.line(s.mix(root, joint, fade), joint, GOLD, SHINE, 0.326, 1.78 * e, 0.284, 1.96 * e, j);
      // A curl of reflected light at the outer rim of each broken
      // section. Keep the other side flat against the floor.
      const knee = s.at(joint, 0.47 * side, 0.47 + 0.76 * wave(open), z * 0.83);
      s.ribbon(joint, knee, edge, fade * 0.71, 1, j ? IRON : IVORY, EDGE, 0.295, 2.1 * e, s.count(5, 2), 0.29, 9 + j);
      if (s.left && !s.low) {
        const spur = s.at(edge, side * 0.27, 0.32 + 1.21 * wave(open), -0.41);
        s.line(edge, spur, j ? IVORY : GOLD, CHIP, 0.193, 1.6 * e, 0.106, 0.37 * e, j);
      }
    } else s.ribbon(root, joint, edge, fade * 0.88, 1, j === 3 ? IVORY : IRON, EDGE, 0.224, e * 1.63, 3, 0.24, j);
  }
  if (s.left) spall(s, hub, t, GOLD, CHIP, s.count(12, 3), 6.54, 5.01, 2.5, 18, 0.564, 1.74, 11);
}

// The bolt has a very short flight. Let its branches rise out of
// the forearm and collapse at the measured end. No second projectile.
export function surge(s, c, d, e) {
  if (c.form) {
    lance(s, c, d, e);
    const u = c.open,
      k = gate(u, 0.19, 0.78),
      j = floor(c.t * 18);
    if (!s.left || !k) return;
    const p = c.pose.hand;
    const wrist = s.at(p, -0.74 - 0.19 * k, 0.51, -0.39);
    const cuff = s.at(p, -0.51, 0.24 + 0.47 * k, -1.33);
    s.fork(p, wrist, PEARL, 0.218, k * 1.81, s.count(4, 2), 0.29, j);
    if (s.left) s.fork(wrist, cuff, IVORY, 0.16, k * 1.57, s.count(4, 1), 0.34, j + 7);
    if (!s.low && s.left) s.fork(cuff, c.pose.wing, GOLD, 0.173, k * 1.63, 4, 0.23, j + 13);
    return;
  }
  const q = e.lightning.latest();
  if (!q.live || q.name !== c.name || q.age > 0.31 || !s.left) return;
  const a = q.p,
    b = q.to,
    t = q.age,
    cut = gate(t, 0.027, 0.201),
    heat = 1 - cut;
  s.axis(b.x - a.x, b.z - a.z);
  const n = floor(t * 23);
  const junction = s.mix(a, b, 0.43);
  const knee = s.at(junction, -0.83, 0.69, -0.093);
  const tail = s.at(junction, 0.81, -0.44, 0.26);
  s.fork(a, b, PEARL, 0.259, 1.96 * heat, s.count(7, 3), 0.35, n + 17, CARRY + SHINE);
  if (s.left) s.fork(s.mix(a, knee, cut), knee, STEEL, 0.181, 1.74 * heat, s.count(5, 2), 0.52, n + 6);
  if (s.left) {
    const torn = s.at(s.mix(knee, b, 0.45), -0.68, 0.46, 0.17);
    s.fork(knee, s.mix(torn, knee, cut * 0.83), PEARL, 0.168, 1.63 * heat, s.count(4, 1), 0.47, n + 13);
  }
  if (s.left)
    s.fork(s.mix(tail, b, 0.31), s.at(tail, 0.44, -0.17, 0.12), GOLD, 0.156, 1.41 * heat, s.count(4, 1), 0.37, n + 31);
  if (s.left) s.fork(tail, b, IVORY, 0.173, 1.59 * heat, s.count(6, 2), 0.41, n + 38);
  if (s.left) s.dot(b, IVORY, 0.249, 1.89 * heat, CONTACT);
  if (s.left) spall(s, b, t, GOLD, CHIP, s.count(12, 3), 7.12, 4.77, 2.71, 16, 0.321, 1.57, 11);
}
