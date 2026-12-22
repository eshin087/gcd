import { out, gate, floor } from './pen.js';
import { GOLD, PEARL, IVORY, IRON, STEEL, EDGE, FLAME, CHIP, THREAD, SHINE, RUSH, CONTACT, CARRY } from './strokes.js';
import { spall, follow } from './motion.js';
import { whisk } from './trace.js';
import { bronze } from './brass.js';
import { mirror } from './stillLake.js';
import { answer } from './returnFire.js';

// In guard the little 'click' of the hand is a narrow point.
// Give the long stepping jab the same bevel but pull it open
// behind the leading elbow, and fly a few loose burrs off it.
function point(s, c) {
  const snap = c.name === 'snapJab',
    cross = c.part === 'fistR';
  const large = cross && c.i === 1;
  const t = c.after;
  const k =
    gate(t, snap ? -0.124 : large ? -0.234 : -0.19, -0.024) * (1 - gate(t, 0.041, snap ? 0.168 : large ? 0.31 : 0.217));
  if (c.feint || k < 0.04 || !s.left) return;
  const f = c.hasPin ? c.pin : c.pose,
    tip = f.tip,
    side = cross ? -1 : 1;
  if (c.hasPin) s.face(c.yaw2);
  const span = snap ? 1.04 : large ? 2.34 : 1.74,
    turn = snap ? 0.41 : cross ? -0.69 : 0.36;
  const length = span * (0.47 + 0.53 * k),
    go = out((t + 0.013) * 6.88);
  const off = gate(t, 0.026, snap ? 0.162 : large ? 0.27 : 0.201);
  const hot = t > -0.078 ? CARRY : 0;
  const q = s.at(tip, length * side * 0.62, length * turn * 0.53, -length * 0.52);
  const end = s.at(tip, length * side * 0.44, length * turn, -length * 0.963);
  const elbow = f.inner;
  const back = s.at(elbow, length * side * 0.13, length * turn * 0.21, -length * 0.19);
  const lead = cross ? GOLD : IVORY;
  const w = large ? 0.32 : snap ? 0.214 : 0.262;
  s.ribbon(tip, q, end, 0.87 * off, 1, lead, hot + SHINE, w, k * 1.89, s.count(5, 2), 0.31);
  if (s.left) s.line(s.mix(tip, back, off), back, cross ? IRON : GOLD, EDGE, w * 0.75, k * 1.56, 0.065, k * 0.29);
  if (c.hasPin && s.left && t < 0.075) s.dot(tip, IVORY, w + 0.05, 2 * k, CONTACT);
  if (!cross && s.left) {
    // When seen from the far side the glove sits behind the blade.
    // Lift one bead along the back of it, then let it catch the cuff.
    const rise = gate(t, snap ? -0.119 : -0.172, 0.094);
    const leadIn = s.mix(f.inner, tip, 0.43 + 0.48 * rise);
    const lip = s.at(leadIn, 0.37 - 0.54 * rise, 0.49 + 0.34 * rise, -0.24);
    const chip = s.at(lip, -0.27, 0.27, -0.47);
    s.bend(leadIn, lip, chip, GOLD, hot + SHINE, 0.213, 1.79 * k * (1 - 0.37 * off), s.count(4, 2), 0.38, 0.25);
  }
  if (go > 0.035 && s.left) {
    // The edge clips through once. No unattached tracer travelling
    // further into empty space if the guard has stepped away.
    const a = s.at(tip, -side * (large ? 1.31 : snap ? 0.75 : 0.87), -0.71 * turn, 0.29);
    const b = s.at(tip, -side * 0.29, -turn * (large ? 1.93 : 1.04), length * 0.75);
    s.ribbon(tip, a, b, 0.91 * off, go, large ? IVORY : GOLD, hot + EDGE, w * 0.93, 1.81 * k, s.count(5, 2), 0.21);
    if (large && s.left) {
      const fold = s.at(a, -0.1, 0.5, -0.57),
        vent = s.at(b, -1.37, 0.54, -1.12);
      s.ribbon(tip, fold, vent, 0.83 * off, go, GOLD, SHINE, 0.24, 1.84 * k, s.count(6, 2), 0.28);
    }
  }
  if (s.left && t < 0.062) follow(s, c, 'tip', IVORY, RUSH, w, 1.68 * k, 0.175, 0.28, 6);
  if (!s.low && s.left) {
    const peel = gate(t, snap ? -0.095 : -0.154, 0.13);
    for (let j = 0; j < (snap ? 2 : 4) && s.left; j++) {
      const u = peel * 0.38 + j * 0.146 + 0.121;
      const chip = s.at(s.q(tip, q, end, u), side * (0.197 + 0.076 * j), 0.064 + 0.16 * (j % 2), -0.083);
      const flick = s.at(chip, side * 0.061, 0.082 + turn * 0.11, -0.19 - 0.141 * peel);
      s.line(chip, flick, j % 2 ? IVORY : GOLD, CHIP, 0.157, k * 1.71 * (1 - 0.138 * j), 0.058, 0.26 * k, j);
    }
    if (!snap && s.left) {
      const p = cross ? f.foot : f.other;
      s.bend(
        s.flat(p),
        s.flat(p, -side * 0.48, 0.14, -0.43),
        s.flat(p, -0.32 * side, 0.13, -1.29),
        IRON,
        CHIP,
        0.179,
        k * 1.28,
        4,
        0.23
      );
    }
  }
  if (c.hasPin && s.left)
    spall(
      s,
      tip,
      t,
      cross ? GOLD : IVORY,
      CHIP,
      s.count(snap ? 5 : large ? 12 : 8, 2),
      large ? 7.19 : 5.24,
      cross ? 3.34 : 1.76,
      1.64,
      15,
      0.257,
      1.67 * k,
      15
    );
}

// Circular blows have a flat opening and a curled return. Spin heel
// starts on his LEFT in the clip (footR has already crossed his back).
// Read the side from the clip or beat, never from a screen direction.
function turn(s, c, style = 1) {
  const snap = c.name === 'snapHook',
    spin = c.name === 'clipSpinKick';
  const kind = c.b.mo?.kind;
  const leg = kind === 'round',
    back = kind === 'backfist';
  const side = spin || back || c.part === 'fistL' ? 1 : -1;
  const t = c.after,
    k =
      gate(t, snap ? -0.132 : spin ? -0.32 : leg ? -0.246 : -0.196, -0.023) *
      (1 - gate(t, 0.042, snap ? 0.192 : spin ? 0.346 : leg ? 0.269 : 0.224));
  if (c.feint || k < 0.033 || !s.left) return;
  const f = c.hasPin ? c.pin : c.pose,
    p = f.tip;
  if (c.hasPin) s.face(c.yaw2);
  const open = out((t + 0.031) * (spin ? 4.87 : 6.67));
  const cool = gate(t, 0.017, spin ? 0.321 : snap ? 0.173 : leg ? 0.22 : 0.21);
  const final = back || (style > 1 && c.last);
  const span = (spin ? 2.17 : leg ? 2.07 : snap ? 1.37 : back ? 1.92 : final ? 1.83 : 1.64) * (0.54 + 0.46 * k);
  const width = spin ? 0.312 : final ? 0.312 : leg ? 0.284 : snap ? 0.224 : 0.259;
  const tone = style === 3 ? PEARL : style === 2 || spin ? IRON : back ? IVORY : GOLD;
  const hot = t > -0.082 ? CARRY : 0;
  const slope = spin ? 0.74 : back ? -0.61 : leg ? -0.41 : side > 0 ? -0.31 : 0.29;
  const left = span * side;
  const edge = s.at(p, left * 1.21, slope, 0.07 + 0.27 * k);
  const rear = s.at(p, left * (spin ? 0.57 : 0.72), 0.53 * slope, -span * (spin ? 1.11 : 1.04));
  const mid = s.at(p, -left * 0.79, -slope * 0.51, 0.37 + 0.34 * open);
  const end = s.at(p, -left * (final ? 1.42 : 1.14), -slope * 0.91, -0.31 - (final ? 0.29 : 0.53) * open);
  const flick = 1 - gate(t, 0.015, spin ? 0.247 : leg ? 0.204 : 0.171);
  if (c.hasPin && t < 0.08) s.dot(p, IVORY, width + 0.041, k * 1.95, CONTACT);
  if (s.left && flick > 0.033)
    s.ribbon(p, edge, rear, 0.94 * cool, 1, tone, hot + SHINE, width, 1.94 * k * flick, s.count(7, 3), 0.34, c.i);
  if (s.left && open > 0.033)
    s.ribbon(
      p,
      mid,
      end,
      0.9 * cool,
      open,
      style === 2 ? GOLD : style === 3 ? STEEL : IVORY,
      hot + EDGE,
      width * 0.91,
      1.92 * k,
      s.count(6, 3),
      0.24,
      c.i + 3
    );
  if (final && s.left) {
    const rate = out((t + 0.061) * 6.48);
    const rise = style === 3 ? -1.15 : style === 2 ? 0.74 : 1.08;
    const over = s.at(mid, -0.34 * side, rise, 0.296);
    const finish = s.at(end, -0.09 * side, rise * 0.37, -0.41);
    const flame = style === 3 ? PEARL : style === 2 ? IVORY : GOLD;
    s.ribbon(p, over, finish, 0.81 * cool, rate, flame, hot + SHINE, 0.218, 1.86 * k, s.count(5, 2), 0.38, c.i + 3);
    if (style === 3 && s.left && !s.low) {
      const end2 = s.at(finish, -0.27 * side, -0.38, -0.71);
      s.fork(s.q(p, over, finish, 0.81 * rate), end2, IVORY, 0.179, k * 1.67 * rate, 6, 0.38, 11 + floor(18 * t));
    }
  }
  if ((spin || leg || style > 1) && s.left) {
    const q = s.q(p, edge, rear, 0.28 + 0.64 * cool);
    if (style === 3) {
      s.fork(
        q,
        s.at(q, side * 0.46, 0.92, -0.29),
        GOLD,
        0.178,
        1.76 * k,
        s.count(5, 2),
        0.28,
        c.i * 12 + floor(t * 19)
      );
    } else {
      const fold = s.at(mid, -0.16 * side, 0.36, -0.31);
      const flow = s.at(end, -side * 0.46, 0.36 + open * 0.59, 0.39);
      s.ribbon(
        p,
        fold,
        flow,
        0.78 * cool,
        open,
        style === 2 ? GOLD : IRON,
        style === 2 ? FLAME : THREAD,
        width * 0.81,
        1.76 * k,
        s.count(6, 2),
        0.27
      );
    }
  }
  if (t < 0.084 && s.left) follow(s, c, 'tip', IVORY, SHINE, width * 0.92, k * 1.81, leg ? 0.245 : 0.148, 0.27, 8);
  if (s.left && !s.low) {
    const hinge = s.at(edge, side * (leg ? 0.51 : 0.32), -0.29, -0.19);
    const tail = s.at(rear, side * 0.58, -0.11, 0.14);
    s.ribbon(p, hinge, tail, 0.12 + 0.76 * cool, 0.96, leg ? GOLD : IRON, THREAD, 0.157, 1.59 * k * flick, 5, 0.17, 7);
  }
  if (s.left && c.hasPin) {
    // Brass torn away in the tangent of the turn, short of a beam.
    const point = s.q(p, mid, end, 0.58 * open);
    s.face(c.yaw2 - side * 1.22);
    spall(
      s,
      point,
      t,
      style === 3 ? PEARL : GOLD,
      CHIP,
      s.count(leg ? 10 : 6, 2),
      leg ? 6.3 : 4.79,
      2.28,
      1.14,
      14,
      0.33,
      1.71 * k,
      7 * c.i
    );
  }
  if (t < 0.039) whisk(s, c, 'tip', tone, k, "'", -9, 0.41);
}

// The heel lifts high on the step across. Use the supporting foot
// for a low pivot, and rake a silver tongue up the outside of the shin.
function stamp(s, c, style = 1) {
  const t = c.after,
    heel = c.part === 'footR',
    long = c.name === 'clipSideKick';
  const k =
    gate(t, long ? -0.341 : heel ? -0.248 : -0.175, -0.031) * (1 - gate(t, 0.053, long ? 0.326 : heel ? 0.241 : 0.209));
  if (!s.left || c.feint || k < 0.038) return;
  const f = c.hasPin ? c.pin : c.pose,
    p = f.tip;
  if (c.hasPin) s.face(c.yaw2);
  const fade = gate(t, 0.013, long ? 0.287 : 0.196),
    outward = out((t + 0.037) * (long ? 4.98 : 5.88));
  const up = gate(t, long ? -0.29 : -0.187, 0.021);
  const gap = long ? 1.56 : heel ? 1.3 : 1.06;
  const tip = s.at(p, -gap * (0.8 + 0.37 * up), long ? -0.17 : heel ? -0.27 : 0.42, long ? 0.239 : -0.63);
  const root = long ? s.flat(p, -0.71, 0.164, -1.54) : s.at(p, -gap * 0.78, heel ? -0.37 : 0.23, -gap * 1.81);
  const part = style === 3 ? STEEL : style === 2 ? IRON : IVORY;
  const hot = t > -0.082 ? CARRY : 0;
  if (t < 0.089 && c.hasPin) s.dot(p, IVORY, heel ? 0.334 : 0.273, 2 * k, CONTACT);
  if (s.left)
    s.ribbon(p, tip, root, 0.9 * fade, 1, part, hot + SHINE, heel ? 0.316 : 0.259, k * 1.91, s.count(6, 3), 0.3, c.i);
  if (outward > 0.04 && s.left) {
    const rim = s.at(p, gap * (long ? 0.56 : 0.97), long ? 1.88 : heel ? 0.65 : -0.69, 0.13 + 0.48 * outward);
    const to = s.at(
      p,
      gap * (long ? 0.22 : 0.92),
      long ? 1.44 : heel ? -0.17 : -0.34,
      -0.18 + (long ? 0.54 : 1.14) * outward
    );
    s.ribbon(
      p,
      rim,
      to,
      0.87 * fade,
      outward,
      style === 3 ? PEARL : GOLD,
      hot + EDGE,
      heel ? 0.29 : 0.241,
      1.89 * k,
      s.count(6, 3),
      0.28,
      c.i + 12
    );
  }
  if (s.left && style === 3) {
    const q = s.q(p, tip, root, 0.4 + 0.52 * fade);
    s.fork(s.at(q, -0.37, 0.72, -0.71), q, GOLD, 0.206, 1.71 * k, s.count(5, 2), 0.27, c.i + floor(t * 22));
    if (s.left && !s.low) s.fork(p, s.at(p, 0.31, 1.24, 0.27), PEARL, 0.17, 1.57 * k, 5, 0.41, 13);
  } else if (s.left) {
    const turn = s.at(tip, -0.47, long ? -0.26 : 0.46, 0.076);
    const wick = s.at(root, -0.72, long ? 0.41 : 0.56, long ? 0.57 : -0.71);
    s.ribbon(
      p,
      turn,
      wick,
      0.09 + 0.81 * fade,
      1,
      style === 2 ? GOLD : IRON,
      style === 2 ? FLAME : THREAD,
      0.218,
      1.73 * k,
      s.count(5, 2),
      0.32,
      4
    );
  }
  if (s.left && heel) {
    const start = s.flat(f.other),
      knee = s.flat(f.other, 0.88, 0.178, -0.19);
    s.bend(start, knee, s.flat(f.other, 0.39, 0.12, -1.36), GOLD, CHIP, 0.233, 1.59 * k, s.count(5, 1), 0.24);
  }
  if (s.left && t < 0.057) follow(s, c, 'tip', IVORY, SHINE, 0.231, 1.79 * k, 0.191, 0.27, 6);
  if (s.left && c.hasPin)
    spall(
      s,
      p,
      t,
      style === 3 ? PEARL : GOLD,
      CHIP,
      s.count(heel ? 10 : 7, 2),
      6.14,
      long ? 4.26 : 2.07,
      1.31,
      14,
      0.336,
      1.72 * k,
      8 * c.i
    );
}

// flit is a change of side by the duelist brain, NOT his sign blink.
// Keep its real ash afterimage. Pick out the *new* ankle, then run
// a hooked line up the striking side. Keep the lane across gcd bare.
function shadows(s, c) {
  if (c.feint || c.aborted || !s.left) return;
  const form = c.name === 'streakFlurry3' ? 3 : c.name === 'streakFlurry2' ? 2 : 1;
  const kind = c.b.mo?.kind;
  if (c.b.flit) {
    if (!c.beat?._flit) return;
    const t = c.t - c.beat.start;
    if (t >= 0 && t < 0.32) {
      const k = 1 - gate(t, 0.073, 0.32),
        v = out((t + 0.033) / 0.29);
      const p = c.pose,
        side = kind === 'backfist' || kind === 'round' ? 1 : -1;
      const start = s.flat(p.base, side * 0.36, 0.133);
      const turn = s.at(start, side * 1.64, 0.26, -0.67);
      const to = s.at(start, side * 0.76, 1.77, -0.91);
      const tail = gate(t, 0.047, 0.27);
      s.ribbon(
        start,
        turn,
        to,
        tail * 0.82,
        v,
        form === 3 ? PEARL : form === 2 ? GOLD : IVORY,
        SHINE,
        0.259,
        k * 1.79,
        s.count(6, 3),
        0.37,
        c.i
      );
      if (form === 3 && s.left) {
        const point = s.q(start, turn, to, v * 0.86);
        s.fork(point, s.at(point, -side * 0.51, 0.46, 0.41), GOLD, 0.179, k * 1.74, s.count(4, 1), 0.23, 3 + c.i);
      } else if (!s.low && s.left) {
        s.ribbon(
          start,
          s.at(turn, side * 0.48, -0.296, -0.14),
          s.at(to, 0.04, -0.47, -0.49),
          tail * 0.8,
          v,
          form === 2 ? IRON : GOLD,
          form === 2 ? FLAME : THREAD,
          0.183,
          k * 1.54,
          5,
          0.28
        );
      }
    }
  }
  if (kind === 'round' || kind === 'hook' || kind === 'backfist') return turn(s, c, form);
  stamp(s, c, form);
}
function hook(s, c) {
  turn(s, c);
}
function high(s, c) {
  stamp(s, c);
}
export const electrum = {
  ...bronze,
  stillWater: mirror,
  goldenMirror: mirror,
  thunderMirror: mirror,
  riposte: answer,
  riposte2: answer,
  riposte3: answer,
  riposteKnee: answer,
  riposteVanish: answer,
  riposteBolt: answer,
  snapJab: point,
  snapHook: hook,
  streakFlurry: shadows,
  streakFlurry2: shadows,
  streakFlurry3: shadows,
  clipJab: point,
  clipHook: hook,
  clipCross: point,
  clipSideKick: high,
  clipSpinKick: hook,
};
