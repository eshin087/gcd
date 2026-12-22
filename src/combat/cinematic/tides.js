import { abs, cos, sin, PI, tau, hypot, max, min, floor, fract, out, gate, sat, wave, rand } from './pen.js';
import { GOLD, PEARL, IVORY, IRON, STEEL, EDGE, CHIP, BEAD, RAY, THREAD, SHINE, GRAIN, RUSH } from './strokes.js';
import { spall } from './motion.js';

export const isTide = k => k === 'heavenTide' || k === 'twinTide' || k === 'risingTide' || k === 'tideSweep';

// Charged at the ribs, sighted down the opposite arm. The great beam
// also charges at the right palm until both come together at release.
export function tides(s, c, d) {
  if (!c.form) return;
  const bm = c.b?.beam;
  if (!bm) return;
  const great = bm.kind === 'great',
    sweep = bm.kind === 'sweep',
    twin = bm.kind === 'twin';
  const mirror = bm.side === 'L',
    side = mirror ? 1 : -1;
  const p = bm.cup ? s.mix(c.pose.hand, c.pose.off, 0.5) : mirror ? c.pose.off : c.pose.hand;
  const k = gate(c.u, 0.042, 0.73),
    crush = gate(c.u, 0.59, 0.95);
  if (great) {
    // Before the blink all of the light stays with the desaturating
    // arena. Do not bridge the two positions with a false line of fire.
    if (c.beat?._blinked) undertow(s, c, p);
    return;
  }
  const tone = mirror ? PEARL : GOLD;
  s.dot(p, tone, 0.24 + 0.31 * k, 1.74 * k, BEAD);
  // An abrupt palm gathers in short bands. The sweep gathers on
  // a lateral scythe under the forearm. Neither predicts his turn.
  const n = s.count(twin ? 4 : 5, 2);
  for (let j = 0; j < n && s.left; j++) {
    const a = (tau * j) / n + side * (0.73 + c.t * 3.17),
      x = cos(a),
      y = sin(a);
    const w = (0.76 + 0.96 * k + 0.54 * rand(j + 3)) * (1 - 0.56 * crush);
    const tail = s.at(p, (sweep ? 1.8 : 1) * x * w, (sweep ? 0.42 : 0.76) * y * w, -(0.57 + 0.59 * rand(j)) * w);
    const crest = s.at(p, (x - 0.91 * y * side) * w * 0.83, (y + 0.97 * x * side) * w * 0.72, -w * 0.18);
    const hue = j === 0 ? IVORY : j === 1 && twin ? (mirror ? GOLD : IRON) : tone;
    s.bend(p, crest, tail, hue, twin ? EDGE : SHINE, 0.215 + 0.121 * k, k * 1.96, s.count(5, 3), 0.15, 0.24, j);
    if (!s.low && s.left) {
      const alpha = fract(c.t * 2.2 + j * 0.283);
      const head = s.q(tail, crest, p, alpha);
      const reach = s.q(tail, crest, p, max(alpha - 0.36, 0));
      s.fork(head, reach, j % 2 ? IRON : tone, 0.166, k * wave(alpha) * 1.72, 3, 0.33, j + floor(c.t * 15));
    }
  }
  if (s.left && crush > 0.16) s.heat(p, 0.79, 1.52 * crush, 'void');
}

function undertow(s, c, p) {
  const u = gate(c.u, 0.1, 0.84),
    lock = gate(c.u, 0.68, 0.842);
  const pinch = gate(c.u, 0.78, 0.98);
  const size = (0.67 + 0.66 * u) * (1 - 0.66 * pinch);
  const arm = c.pose.base;
  // Fast bright heads pull the sand up into tall curling crests and
  // converge from both sides. The central strip is left for the sight.
  const n = s.count(6, 3);
  const pull = c.t * (1.32 + 0.46 * u);
  s.dot(p, GOLD, 0.38 + 0.33 * u, 1.36 + 0.49 * u, BEAD);
  for (let j = 0; j < n && s.left; j++) {
    const side = j % 2 ? 1 : -1,
      h = j >> 1;
    const v = fract(pull + j * 0.423 + rand(j + 31) * 0.24);
    const rot = 1.3 * u + 0.84 * j;
    const r = (1.1 + 2.31 * rand(j + 19) + h * 0.71 + sin(rot)) * size;
    const f = (2.67 + 3.19 * rand(j) + h * 1.38 + 1.37 * cos(rot)) * size;
    const height = (1.93 + rand(j + 93) * 3.27) * size;
    const start = s.flat(arm, r * side, 0.117, f);
    const bend = s.at(
      arm,
      side * (r * 1.21 + 0.88 + 1.64 * cos(rot)),
      height * (0.72 + 0.46 * wave(v) + 0.51 * h),
      (0.31 + 0.39 * sin(rot)) * f
    );
    const t = min(1, v * 1.41),
      trail = max(0, v * 1.41 - 0.71);
    const gain = (0.72 + 0.81 * u + 0.36 * wave(v)) * (1 - lock * 0.31);
    const col = j === 0 || j === 3 ? PEARL : j === 2 || j === 5 ? IRON : GOLD;
    s.ribbon(
      start,
      bend,
      p,
      t,
      trail,
      col,
      j % 3 === 1 ? SHINE : RUSH,
      0.274 + 0.093 * u,
      1.18 * gain,
      s.count(4, 3),
      0.23,
      j
    );
    if (!s.low && s.left && t > 0.25) {
      const lead = s.q(start, bend, p, t);
      const br = s.q(start, bend, p, max(0, t - 0.38));
      const tip = s.at(br, side * (0.4 + 0.47 * rand(j)), height * 0.097, 0.24);
      s.fork(lead, tip, j % 3 ? GOLD : IVORY, 0.172, gain, 3, 1.31, j + floor(17 * c.t));
    }
    if (s.tick && s.bits && v < 0.26) {
      const root = s.q(start, bend, p, v);
      s.bit(root, -3 * s.x - side * s.z * 1.69, 3.12 + rand(j) * 3, -3 * s.z + side * s.x * 1.69, col, "'", 0.33, -11);
    }
  }
  if (s.left && u > 0.2) s.heat(p, 0.73 + 0.39 * u, 1.48 * u, 'void');
}

// The rendered call supplies the actual end after guard and scenery.
// A drawn width compensates for the old emitter's loss at low heat,
// so use the real strip width carried alongside the two anchors.
export function foam(s, c, d, e) {
  const B = d.ki?.beams?.B,
    q = e.beams.latest();
  if (!B || q.name !== 'beam' || q.tag !== B.attack || !s.left) return;
  const a = q.p,
    b = q.to,
    r = 0.5 * q.c;
  s.axis(b.x - a.x, b.z - a.z);
  if (!B.on) {
    const t = s.now - q.at;
    // The bank breaks up in place at the end. No streak ever connects
    // different swept angles. These are dull falling flecks, not warnings.
    for (let j = 0; j < s.count(18, 5) && s.left; j++) {
      const z = rand(j + 37),
        p = s.mix(a, b, z),
        side = j % 2 ? 1 : -1;
      const lead = s.at(p, r * side * 0.51, 0.23 * rand(5 + j));
      const dx = side * (1.31 + rand(j) * 1.63);
      s.kick(
        lead,
        s.x * 1.97 + s.z * dx,
        0.76 + 2.86 * rand(j + 6),
        s.z * 1.97 - s.x * dx,
        t,
        19,
        j % 3 ? GOLD : IRON,
        0.207,
        1.33 * (1 - gate(t, 0, 0.45)),
        0.053,
        GRAIN
      );
    }
    return;
  }
  if (!q.live) return;
  const big = B.kind === 'great',
    comb = B.kind === 'sweep',
    twin = B.kind === 'twin';
  const split = B.phase === 'split',
    clash = B.phase === 'clash';
  const l = hypot(b.x - a.x, b.z - a.z);
  if (l < 0.21) return;
  const side = twin && B.side === 'L' ? -1 : 1;
  const heat = side < 0 ? PEARL : GOLD;
  const k = min(1, q.b / 0.72),
    w = r * (0.65 + 0.35 * k);
  const t = B.t + (clash || split || B.phase === 'surge' ? B.clashT : 0) + (B.fadeT || 0);
  // A thin continuous current down the axis, with brief wakes moving
  // at different speeds down its banks. Keep the ending contracted
  // on the block, the parry or the parting point itself.
  const pinch = clash || split || B.guardAt;
  const bright = 1.7 * k,
    warm = big ? 0.49 : 0.287;
  s.line(a, b, GOLD, RUSH, warm, bright, warm * 0.66, bright * 0.84);
  if (s.left) s.dot(a, heat, warm * 1.9, k * 1.82, BEAD);
  if (s.left && !pinch) s.dot(b, heat, 0.61 * w, 1.84 * k, SHINE);
  if (!s.left) return;
  if (comb) {
    breaker(s, a, b, w, k, t, l, B.sign);
  } else {
    // Open crests, alternating the bank that leads. Each knot is
    // sampled on the beam it belongs to. It cannot lead past the tip.
    const n = s.count(big ? 5 : twin ? 4 : 5, 2);
    const span = big ? 7.07 : twin ? 6.48 : 4.31;
    const turns = t * (big ? 0.95 : twin ? 2.17 : 1.57);
    for (let j = 0; j < n && s.left; j++) {
      const dir = (j % 2 ? 1 : -1) * side;
      const u = fract(turns + (j + 0.27) / n);
      const angle = side * (u * (big ? 12.23 : 7.33) + j * 1.67 - t * (twin ? 12.54 : 6.21));
      const edge = (big ? 0.35 + 0.23 * sin(angle) : twin ? 0.41 + 0.25 * sin(angle) : 0.68 + 0.19 * sin(angle)) * w;
      const h = 0.34 * cos(angle) * w,
        depth = min(l * u, span);
      const fade = gate(u, 0, 0.09) * (1 - gate(u, pinch ? 0.862 : 0.935, 1));
      const f = s.mix(a, b, u),
        v = big ? 0.19 : twin ? 0.61 : 0.17;
      const lip = s.at(f, dir * edge, h);
      const crest = s.at(
        f,
        dir * w * (big ? 1.52 : twin ? 1.78 : 1.69),
        h + w * (0.23 + 0.39 * cos(angle)),
        -v * depth
      );
      const end = s.at(f, dir * (twin ? -0.61 : 0.09) * w, -h, -depth);
      const col = big
        ? j % 3 === 0
          ? PEARL
          : j % 3 === 1
            ? GOLD
            : IRON
        : twin
          ? j % 2
            ? heat
            : IVORY
          : j % 2
            ? GOLD
            : IRON;
      const cut = k * fade * (1.79 + 0.27 * cos(1.12 * angle));
      s.bend(
        lip,
        crest,
        end,
        col,
        big ? RUSH : SHINE,
        big ? 0.373 : twin ? 0.272 : 0.281,
        cut,
        s.count(4, 3),
        0.21,
        0.27,
        j
      );
      if (!s.low && s.left) {
        const rail = s.at(f, dir * edge * 0.91, h + 0.03 * w, -depth * 0.041);
        const spark = s.at(f, dir * 1.05 * w, 0.17 * w, -depth * 0.58);
        if (big) {
          const root = s.at(f, dir * w * 0.37, h * 0.41, -0.6 * depth);
          const end = s.at(f, dir * w * 0.97, h + 0.27, -0.13 * depth);
          s.fork(root, end, j % 2 ? PEARL : IVORY, 0.158, 0.87 * cut, 4, 0.71 * w, j + floor(17 * t));
        } else s.fork(rail, spark, heat, 0.183, 1.15 * cut, 2, 0.53 * w, j + floor(18 * t));
      }
      if (s.bits && s.tick && fade > 0.4) {
        s.bit(
          lip,
          4.78 * s.x + dir * s.z * 1.26,
          1.41 + rand(j) * 0.92,
          4.78 * s.z - dir * s.x * 1.26,
          col,
          "'",
          0.21,
          -7
        );
      }
    }
  }
  if (s.left && !pinch) {
    const v = fract(t * 4.31);
    spall(s, b, v * 0.23, heat, CHIP, s.count(8, 2), 8.6, 3.7, 2.45, 12, 0.28, k * 1.51);
  }
}

function breaker(s, a, b, w, k, t, len, turn) {
  const rail = s.at(a, w * turn * 0.32),
    tip = s.at(b, w * turn * 0.91);
  const middle = s.at(s.mix(a, b, 0.45), w * turn * 1.19);
  s.bend(rail, middle, tip, GOLD, SHINE, 0.28, k * 1.74, s.count(6, 2), 0.74, 0.93);
  const n = s.count(7, 2);
  for (let j = 0; j < n && s.left; j++) {
    const u = fract(0.81 * t + j / n),
      y = 0.43 * sin(t * 12 + j * 2.41);
    const p = s.mix(a, b, u),
      c = s.at(p, w * turn, y);
    const reach = min(len * u, 1.81 + 0.66 * rand(j));
    const knot = s.at(c, w * turn * 0.66, 0.41 * y, -reach * 0.62);
    const tail = s.at(c, -w * turn * 0.57, -y, -reach);
    const h = k * wave(u) * (1.73 + rand(j) * 0.61);
    s.bend(c, knot, tail, j % 3 ? GOLD : PEARL, SHINE, 0.312, h, s.count(3, 2), 0.21, 0.26, j);
    // Sparks skim low on the advancing side. Re-sample the actual
    // angle each frame rather than painting long-lived swept wedges.
    if (!s.low && s.left) {
      const toe = s.flat(c, 0, 0.087);
      const curl = s.at(toe, -turn * w * 0.73, 0.48, -0.64 * reach);
      s.line(toe, curl, IRON, GRAIN, 0.336, 1.18 * h, 0.116, 0.24 * h, j);
      if (s.left)
        s.line(
          s.at(c, 0.18 * turn, 0.06),
          s.at(knot, -turn * 0.17, 0.19),
          j % 2 ? PEARL : GOLD,
          RAY,
          0.208,
          1.3 * h,
          0.084,
          0.2 * h
        );
    }
  }
}
