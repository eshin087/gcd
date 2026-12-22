import { min, max, gate, wave, fract, out, sat } from './pen.js';
import { GOLD, IVORY, IRON, STEEL, DUSK, EDGE, CHIP, MIST, THREAD, SHINE, GRAIN, RUSH } from './strokes.js';
import { spall, follow, splitGround } from './motion.js';
import { footfall } from './trace.js';
import { wick, heelDust } from './ceremony.js';

// Two pressure ridges break over the back of the striking joint. They grow
// broadside to the blow (visible through the hold), run down the cylinder,
// then vent on the return. Leave the front of the joint clear for contact.
function piston(s, c, p, heavy, bronze, leg, k) {
  const t = c.after,
    w = leg ? 0.68 : heavy ? 1 : 0.7,
    hammer = bronze && heavy;
  const hook = c.name === 'haymaker',
    drive = c.name === 'tJab';
  const stretch = out((t + 0.137) / 0.245),
    part = sat((t + 0.071) / 0.285);
  const h = k * (1 - gate(t, 0.079, 0.202)),
    swing = leg || hook;
  const heat = bronze ? IRON : STEEL;
  if (drive || (c.name === 'tString' && !heavy)) {
    // The box_02 left hand turns in near his chin. Vent across its outer
    // face. For box_01, two longer outlets race straight back up the arm.
    for (let j = 0; j < 2 && s.left; j++) {
      const sign = j ? -1 : 1,
        w = drive ? 0.53 : 0.42,
        open = 0.49 + 0.51 * stretch;
      const tip = s.at(
        p,
        sign * (drive ? 0.57 : 1.54) * open,
        drive ? 0.097 + j * 0.23 : 0.57 * sign - 0.06,
        drive ? -0.46 : 0.81 + 0.32 * sign
      );
      const vent = s.at(
        tip,
        sign * (drive ? 0.026 : 0.76) * open,
        drive ? 0.17 + 0.22 * j : 0.59 * sign,
        drive ? -1.92 : -0.78 + 0.26 * sign
      );
      const front = s.at(p, sign * 0.08, -0.05, 0.14);
      s.line(front, tip, STEEL, EDGE, w, (drive ? 1.97 : 1.64) * h, w * 0.53, 1.51 * h, j);
      if (s.left) s.line(tip, vent, IRON, RUSH, 0.333, h * 1.78, 0.13, 0.36 * h, j);
      if (s.left && !s.low) {
        s.line(
          s.at(tip, 0.11 * sign, 0.38, 0.06),
          s.at(vent, 0.26 * sign, 0.51, 0.17),
          drive ? STEEL : IRON,
          THREAD,
          0.26,
          h * 1.81,
          0.09,
          h * 0.51
        );
        for (let i = 0; i < 3 && s.left; i++) {
          const u = fract(0.349 * i + 0.23 * j + 1.27 * part);
          const a = s.mix(tip, vent, u),
            b = s.at(a, sign * (0.39 + u * 0.27), 0.29, -0.69);
          s.line(a, b, IRON, CHIP, 0.167, h * wave(u) * 1.77, 0.082, 0.34 * h, j * 3 + i);
        }
      }
    }
    return;
  }
  if (c.name === 'combo' && heavy) {
    // The hammer drops almost vertically. Split a low, wide wake down
    // both edges of the piston and squirt hot oil out under the hand.
    for (let j = 0; j < 2 && s.left; j++) {
      const sign = j ? 1 : -1,
        x = sign * (0.47 + 0.67 * stretch);
      const a = s.at(p, x * (1.61 - 0.71 * j), 1.78 - 0.65 * j, -0.39),
        rim = s.at(p, x, 0.56 - 0.49 * j, 0.49 - 0.18 * j);
      const end = s.at(p, x * (1.71 + 0.18 * j), -0.72, 0.53 + 0.41 * j);
      s.line(rim, a, STEEL, CHIP, 0.282, 1.54 * h, 0.22, 0.45 * h, j);
      if (s.left) s.line(p, rim, IRON, EDGE, 0.396, 1.68 * h, 0.276, 1.46 * h, j);
      if (s.left)
        s.bend(
          rim,
          s.at(rim, 0.56 * sign, -0.47, 0.37),
          end,
          IRON,
          RUSH,
          0.316,
          1.92 * h,
          s.count(3, 1),
          0.51,
          0.44,
          1 + j
        );
      if (s.left && !s.low)
        s.line(s.at(rim, 0.35 * sign, 0.29), s.at(end, 0.31 * sign, 0.41, -0.16), IVORY, CHIP, 0.189, h * 1.63);
    }
    return;
  }
  for (let j = 0; j < 2 && s.left; j++) {
    const sign = j ? 1 : -1;
    const side = w * sign * (0.37 + 0.74 * stretch) * (hook && j ? 1.29 : 1);
    const foot = leg ? 0.47 : 0;
    const height = (leg ? 0.54 : hammer ? 0.92 : drive ? 0.21 : 0.48) * w;
    const lag = (drive ? 1.68 : swing ? 1.13 : hammer ? 0.71 : 1.24) * (0.42 + 0.73 * stretch);
    const a = s.at(p, sign * 0.066, foot * 0.3, 0.097);
    const tip = s.at(p, side * (1.34 + 0.26 * part), height * (0.46 + 0.41 * stretch) + sign * 0.15, -lag * 0.32);
    const b = s.at(p, side * (hammer ? 1.17 : 0.68), height * 1.41 + foot, -lag);
    s.bend(a, tip, b, heat, EDGE, 0.455 * w, h * (j === 0 ? 2.07 : 1.91), s.count(4, 1), 0.45, 0.23, j);
    if (s.low && s.left) {
      const jolt = s.at(p, side * 0.87, height * 0.58, -lag * 0.32);
      s.line(p, jolt, bronze ? STEEL : IRON, RUSH, 0.372, h * 1.69, 0.139, h * 0.84, j);
    }
    if (!s.low && s.left) {
      const arc = s.q(a, tip, b, 0.31),
        rim = s.at(tip, side * 0.58, 0.18, -0.12);
      const other = s.at(b, side * 0.76, 0.21, -0.39);
      s.bend(arc, rim, other, bronze ? STEEL : IRON, THREAD, 0.249 * w, h * 1.82, 3, 0.41, 0.23, 2 + j);
      for (let n = 0; n < 2 && s.left; n++) {
        const u = fract(part * 1.64 + n * 0.52 + j * 0.21);
        const pt = s.q(arc, rim, other, 0.26 + 0.57 * u);
        s.line(
          pt,
          s.at(pt, sign * (0.26 + 0.34 * u), 0.21, -0.52 - 0.61 * u),
          bronze ? GOLD : STEEL,
          CHIP,
          0.163,
          1.94 * wave(u) * h,
          0.067,
          h * 0.43,
          j * 2 + n
        );
      }
    }
  }
}

// A piston leaves an oil edge and an independent hot inner streak. The
// centerline uses measured joint history, including a fast wheel kick.
function steel(s, c, part, heavy, reverse = false) {
  const p = c.pose[part],
    u = c.u,
    t = c.after;
  const leg = part === 'foot' || part === 'rear',
    axe = part === 'rear',
    size = heavy ? 1 : 0.8;
  const k = gate(t, heavy ? -0.263 : -0.191, -0.036) * (1 - gate(t, 0.036, heavy ? 0.277 : 0.201));
  const sign = part === 'off' ? -1 : 1,
    tone = reverse ? IRON : STEEL;
  if (t < -0.071) {
    const q = leg ? s.mix(c.pose.base, c.pose.spine, 0.38) : s.mix(c.pose.spine, c.pose.head, 0.28);
    const j = s.mix(q, p, 0.63);
    const tip = s.at(p, sign * 0.094, 0.151);
    wick(s, j, tip, gate(u, 0.43, 0.89), IRON, 0.312, 1.51, 0.43, THREAD);
    if (s.left && !s.low) {
      wick(s, s.at(j, sign * 0.29, 0.13), p, gate(u, 0.62, 0.93), STEEL, 0.219, 1.34, 0.26, SHINE);
      if (heavy && u > 0.44 && s.left) {
        const m = s.at(p, sign * 0.34, 0.08);
        wick(s, p, s.at(m, sign * 0.092, 0.47, -0.11), fract(3.18 * u), DUSK, 0.291, 0.94, 0.57, MIST);
      }
    }
  }
  if (k < 0.043 || !s.left) return;
  s.face(c.yaw);
  follow(
    s,
    c,
    part,
    tone,
    reverse ? RUSH : EDGE,
    (axe ? 0.692 : leg ? 0.459 : 0.537) * size,
    k * (leg && !axe ? 1.61 : 1.87),
    heavy ? 0.209 : 0.153,
    0.24,
    7,
    0,
    5.3
  );
  if (s.left && !axe) piston(s, c, p, heavy, reverse, leg, k);
  if (axe && s.left && t < 0.008) {
    const toe = c.pose.foot;
    const strong = gate(t, -0.176, -0.061);
    for (let i = -1; i <= 1 && s.left; i += 2) {
      const start = s.at(p, i * 0.19, 0.084, -0.03);
      const side = s.at(s.mix(p, toe, 0.5), i * 0.57, 0.31, -0.08);
      const past = c.n ? c.past[min(c.n - 1, 2)].rear : p;
      s.line(start, side, GOLD, EDGE, 0.408, 2.01 * strong, 0.318, 0.81 * strong);
      if (s.left) s.line(side, s.at(past, i * 0.87, 0.6), STEEL, CHIP, 0.371, 1.63 * strong, 0.084, 0.36 * strong);
    }
  }
  if (!s.low && s.left) {
    follow(
      s,
      c,
      part,
      reverse ? STEEL : IRON,
      THREAD,
      0.311 * size,
      k * 1.59,
      heavy ? 0.242 : 0.194,
      0.23,
      7,
      sign * 0.54,
      5.4
    );
    if (leg || heavy) follow(s, c, part, STEEL, GRAIN, 0.234, k * 1.21, 0.181, 0.28, 5, -sign * 0.59, 5.4);
  }
  if (!c.hasPin || !s.left || axe) return;
  const pin = c.pin[part];
  s.face(c.yaw2 + (leg ? 1.23 : sign * 0.53));
  spall(
    s,
    pin,
    t,
    IRON,
    CHIP,
    s.count(heavy ? 9 : 7, 2),
    leg ? 8.1 : 7.29,
    3.42,
    1.38,
    15,
    heavy ? 0.33 : 0.24,
    1.56,
    c.i
  );
}

function plant(s, c, axe) {
  const t = c.after,
    part = axe ? 'rear' : 'foot';
  if (axe && t < 0.037) steel(s, c, part, true, true);
  if (c.form && !axe) {
    const q = c.pose.foot;
    const h = wave(gate(c.u, 0.24, 0.94));
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const r = s.at(q, j * 0.39, 0.064);
      if (q.y > 0.34)
        wick(
          s,
          r,
          s.at(r, j * 0.21, -min(q.y - 0.141, 0.91), -0.38),
          fract(c.u * 3 + j * 0.16),
          IRON,
          0.236,
          h * 1.67,
          0.63,
          CHIP
        );
    }
    if (t > -0.22) follow(s, c, 'foot', STEEL, RUSH, 0.57, gate(t, -0.23, -0.031) * 1.81, 0.145);
  }
  if (!c.hasPin || t > 0.58 || !s.left) return;
  const slam = s.app.sig.drops.latest();
  const hit = slam.live && slam.tag === 'boss' && slam.name === 'slam' && slam.age < 0.59;
  const p = s.flat(hit ? slam.p : c.pin[part]),
    r = axe ? 2.84 : 3.55;
  const hot = 1 - gate(t, axe ? 0.084 : 0.037, axe ? 0.28 : 0.24),
    n = out((t + (axe ? 0.053 : 0.016)) / (axe ? 0.176 : 0.231));
  // Blade-thin V below the axe, two broad rolling sheets from a whole
  // boot. Avoid a second complete warning circle on top of the black cue.
  s.face(c.yaw2);
  if (axe) {
    const a = c.pin.rear;
    // A held-out heel on the tipping animation crosses the road above
    // ground. Join the heel and the actual road response on one cut.
    if (s.left) s.line(p, a, IVORY, EDGE, 0.54, hot * 1.89, 0.31, 0.77 * hot);
    if (s.left)
      s.line(p, s.at(p, 0, 0.14, 3.27 * out((t + 0.04) / 0.166)), IRON, RUSH, 0.81, 2.16 * hot, 0.25, 0.94 * hot);
    if (t > 0.005)
      for (let k = 0; k < s.count(6, 2) && s.left; k++) {
        const i = k & 1 ? 1 : -1,
          f = out((t + 0.06) / (0.253 + 0.032 * k));
        const a = s.at(p, i * (0.14 + 0.137 * k), 0.1 + 0.34 * (k % 3), 0.34 + 0.58 * f);
        const e = s.at(a, i * f * (0.74 + k * 0.309), 0.13 + f * 0.12, (2.26 - 0.19 * k + 0.14 * i) * f);
        s.line(a, e, k % 3 ? IRON : STEEL, k % 2 ? CHIP : EDGE, 0.311, 1.74 * hot, 0.118, 0.65 * hot, k);
      }
  }
  for (let i = -1; i <= 1 && s.left; i += 2) {
    const kick = i * r * (0.18 + 0.71 * n);
    const a = s.flat(p, i * 0.16, 0.089, 0.11);
    const b = s.at(p, kick * 0.59, axe ? 0.41 : 0.51, axe ? 0.53 : -0.57);
    const e = s.at(p, kick, axe ? 0.51 : 0.12, axe ? 1.57 : 0.29);
    s.bend(a, b, e, axe ? IRON : STEEL, RUSH, axe ? 0.49 : 0.67, hot * 2.08, s.count(4, 1), 0.47, 0.38, i + 1);
    if (s.left) {
      const mark = s.at(b, 0.17 * i, 0.24, -0.49);
      s.line(
        mark,
        s.at(e, i * 0.21, 0.23 + 0.21 * n, -0.62),
        axe ? STEEL : IRON,
        CHIP,
        0.257,
        1.47 * hot,
        0.15,
        0.53 * hot
      );
    }
  }
  if (s.left) splitGround(s, p, t / 0.51, r, s.count(axe ? 4 : 6, 2), IRON, 1.48, c.yaw2, 0.21, CHIP, axe ? 0.56 : 1);
  if (s.left) {
    if (axe) {
      const q = c.pin.foot;
      s.axis(q.x - p.x, q.z - p.z);
    } else s.face(c.yaw2);
    spall(
      s,
      p,
      t,
      STEEL,
      CHIP,
      s.count(13, 4),
      axe ? 8.13 : 10.33,
      axe ? 4.69 : 4.13,
      axe ? 0.93 : 3.13,
      22,
      0.437,
      1.47,
      4
    );
  }
  if (s.left) heelDust(s, p, t, DUSK, r * 0.9, 0.94);
}
function jab(s, c) {
  const j = c.i === 0;
  steel(s, c, j ? 'off' : 'hand', !j, !j);
  if (c.name === 'combo' && j && c.hasPin && s.left) footfall(s, c.pin.other, c.after, STEEL, 0.84, -1, 0.92);
}
export const diecast = {
  haymaker: (s, c) => {
    steel(s, c, 'hand', true);
    if (c.hasPin && s.left) footfall(s, c.pin.foot, c.after, IRON, 1.41, 1);
  },
  combo: jab,
  stomp: (s, c) => plant(s, c, false),
  tJab: (s, c) => steel(s, c, 'off', false),
  tOverhand: (s, c) => steel(s, c, 'off', true, true),
  tString: jab,
  tWheel: (s, c) => steel(s, c, 'foot', true),
  tAxe: (s, c) => plant(s, c, true),
};
