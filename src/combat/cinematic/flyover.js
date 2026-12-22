import { PI, cos, sin, min, max, abs, hypot, sat, rand, out, gate, wave, spin, fract } from './pen.js';
import { STEEL, GOLD, GLARE, IVORY, EDGE, SHINE, RUSH, RAY, THREAD, GRAIN, CHIP, CARRY, CONTACT } from './strokes.js';
import { spall, follow } from './motion.js';
import { whisk } from './trace.js';
import { metal } from './sunstrike.js';

// Only the portion of the street he has really flown over catches
// light. The wider spray in the second lane trails his new direction.
// Its forked tips kick up strips of water, then break into white cells.
function bow(s, p, dist, amount, wide, tone, side) {
  if (dist < 0.49 || amount < 0.033) return;
  const strip = min(6.93, dist),
    swell = sat(strip / 3.64);
  for (let j = -1; j < 2 && s.left; j += 2) {
    const near = s.flat(p, 0.26 * j, 0.083, -0.116);
    const lip = s.flat(p, j * (0.27 + (wide ? 1.131 : 0.788) * swell), 0.139, -0.37 * strip);
    const outer = s.flat(p, j * (0.31 + (wide ? 1.97 : 1.37) * swell), 0.097, -strip);
    const h = amount * (j === side ? 1 : 0.74);
    const to = j === side ? tone : STEEL;
    s.bend(near, lip, outer, to, CARRY + THREAD, 0.214, h * 1.74, s.count(3, 1), 0.27, 0.19, j);
    if (!s.low)
      for (let i = 0; i < 3 && s.left; i++) {
        const v = 0.15 + 0.31 * i,
          k = 0.091 + 0.26 * rand(i + 2) * swell;
        const edge = s.q(near, lip, outer, v);
        const top = s.at(edge, (0.11 + k) * j, k * 1.43, -min(strip * 0.16, 0.436));
        s.line(edge, top, IVORY, CHIP, 0.149, h * (1.33 - 0.53 * v), 0.071, 0.22 * h, i);
        if (s.tick && i === 0 && amount > 0.6) s.bit(edge, j * 2.37, 1.28 + rand(j + 7), -0.42, to, '/', 0.234, -9.7);
      }
  }
}
function rollout(s, c, d, hue) {
  const t = c.u,
    v = wave(t),
    j = (c.i >> 1) % 2 ? -1 : 1;
  const h = v * (c.i === 0 ? 0.77 : 1.02);
  if (h < 0.026) return;
  follow(s, c, 'foot', STEEL, CARRY + RUSH, 0.173, 1.48 * h, 0.105, 0.21, 6);
  follow(s, c, 'other', hue, CARRY + RUSH, 0.181, 1.57 * h, 0.171, 0.27, 7);
  if (s.left) follow(s, c, j === 1 ? 'left' : 'wing', IVORY, THREAD, 0.184, h * 1.39, 0.127, 0.12, 6);
  const M = c.beat?._back;
  if (!M || !s.left) return;
  const p = c.pose.base;
  s.axis(M.tx - M.x0, M.tz - M.z0);
  bow(s, p, hypot(M.x0 - p.x, M.z0 - p.z), h * 0.71, false, hue, j);
  if (c.i && s.left && t < 0.69) {
    const v = out(t / 0.657);
    // A curling slip at the far end records each actual turn.
    const start = s.pt(M.x0, 0.127, M.z0);
    const through = s.at(start, j * (1.34 + 0.82 * v), 0.194, 0.933);
    const wake = s.at(start, j * (0.42 + 1.02 * v), 0.139, 1.41 + 1.35 * v);
    s.ribbon(start, through, wake, v, max(0, v - 0.43), STEEL, CHIP, 0.245, (1 - gate(t, 0.18, 0.68)) * 1.59, 4);
  }
}
function pass(s, c, d) {
  const turn = c.i >> 1,
    side = turn % 2 ? 1 : -1,
    t = c.after,
    last = turn === 2;
  const hue = metal(d);
  if (c.b.halPass === 'back') return rollout(s, c, d, hue);
  const G = c.beat?._go;
  if (!G?.fixed) {
    const call = gate(c.u, 0.079, 0.36);
    if (call > 0.04)
      for (let j = -1; j <= 1 && s.left; j += 2) {
        const p = j < 0 ? c.pose.hand : c.pose.off;
        const edge = s.at(p, 0.168 * j, 0.038, -0.136);
        s.line(p, edge, j === side ? hue : STEEL, CARRY + CONTACT, 0.179, 1.31 * call, 0.077, 0.28 * call, j);
        if (s.left) s.line(edge, s.at(edge, 0.38 * j, 0.119, -0.69), IVORY, THREAD, 0.124, 0.99 * call);
      }
    return;
  }
  s.axis(G.dx, G.dz);
  const h = 1 - gate(t, 0.081, 0.347),
    p = c.pose.base;
  const distance = max(0, (p.x - G.x) * G.dx + (p.z - G.z) * G.dz);
  const accent = last ? GLARE : hue;
  const wake = gate(distance, 0, 2.617) * h;
  if (wake > 0.023 && s.left) {
    // Leave the coloured tell on the torso. Peel a white edge off
    // the striking arm and a thinner, warmer one from the far heel.
    const limb = c.pose.tip;
    const release = gate(t, -0.154, -0.012);
    const snap = s.at(limb, 0.066 * side, 0.072, -0.044);
    s.line(limb, snap, hue, CARRY + CONTACT, 0.198, 1.72 * wake, 0.102, 0.72 * wake);
    if (s.left)
      follow(s, c, 'tip', STEEL, CARRY + RUSH, 0.214 + 0.043 * release, wake * 1.96, 0.132, 0.172, 6, 0, 2.687);
    if (s.left)
      follow(
        s,
        c,
        side < 0 ? 'foot' : 'other',
        accent,
        CARRY + RUSH,
        last ? 0.238 : 0.207,
        wake * 1.81,
        last ? 0.207 : 0.152,
        0.185,
        7,
        0,
        2.71
      );
    if (!s.low && s.left)
      follow(s, c, side < 0 ? 'left' : 'wing', IVORY, EDGE, 0.154, wake * 1.412, 0.074, 0.16, 5, 0, 2.62);
    if (s.bits) whisk(s, c, 'foot', STEEL, wake, '/', -8, 0.127);
    if (s.left && (!s.low || t < 0 || t > 0.125)) bow(s, p, distance, wake * (0.646 + 0.45 * release), last, hue, side);
    if (s.left && !s.low) {
      const reach = min(3.15, distance);
      for (let j = -1; j <= 1 && s.left; j += 2) {
        const leaf = j === 1 ? c.pose.left : c.pose.wing;
        const b = s.at(leaf, j * 0.183, 0.04, -0.043);
        const m = s.at(leaf, j * 0.34 * reach, 0.265, -reach * 0.51);
        const e = s.at(leaf, (0.516 + 0.24 * release) * reach * j, 0.27, -reach);
        s.bend(b, m, e, j === side ? accent : STEEL, CARRY + THREAD, 0.18, 1.63 * wake, 3, 0.14, 0.116, j);
      }
    }
  }
  if (t < 0 || t > 0.471 || !c.hasPin || !s.left) return;
  // Pulse at the fist, fixed pressure on the true crossing. Keep the
  // two events separate once the glove has gone through the target.
  const v = out(t / 0.269),
    k = 1 - gate(t, 0.039, 0.374);
  const a = c.pin.tip;
  if (t < 0.114) s.dot(a, IVORY, 0.267, (1 - gate(t, 0.026, 0.114)) * 1.89, CONTACT);
  const mark = s.pt(G.tx, 0.107, G.tz);
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const r = (0.34 + v * (last ? 2.111 : 1.27)) * j;
    const b = s.at(mark, r, 0.138 + 0.346 * wave(t / 0.352), 0.332);
    const knee = s.at(mark, 1.23 * r, 0.376 + 0.52 * wave(t / 0.376), -0.281);
    const end = s.at(mark, 1.28 * r, 0.187, -0.78 - v);
    s.bend(b, knee, end, j > 0 ? STEEL : hue, CARRY + RUSH, 0.281, k * 1.96, s.count(3, 1), 0.268, 0.21, j);
    if (!s.low && s.left) s.line(s.flat(b), s.flat(knee), IVORY, CHIP, 0.214, k * 1.32);
  }
  if (s.left) spall(s, c.pin.tip, t, STEEL, CHIP, s.count(7, 2), last ? 6.28 : 4.51, 2.31, 1.23, 16, 0.29, 1.37, turn);
}
function skipped(s, c, q, hue) {
  const t = q.age,
    u = sat(t / 0.271),
    rush = out(t / 0.168),
    h = 1 - gate(t, 0.031, 0.266);
  if (h < 0.024) return;
  s.axis(q.to.x - q.p.x, q.to.z - q.p.z);
  const k = h * (0.84 + 0.11 * c.i),
    step = min(1, hypot(q.to.x - q.p.x, q.to.z - q.p.z) * 0.27);
  for (let i = 0; i < s.count(6, 2) && s.left; i++) {
    const j = i % 2 === 0 ? -1 : 1;
    // Ragged strips fall into the departure shadow, leaving a break
    // before the fresh highlights jump to the new shoulder and hip.
    const f = (i >> 1) * 0.37;
    const o = s.at(q.p, j * (0.23 + 0.51 * rand(i + 11)) * (1 - rush), 0.143 + (1.63 - 0.73 * f) * (1 - u), 0.11);
    const tip = s.at(o, j * (0.16 + 0.19 * rand(i)), 0.178 + 0.46 * f, 0.35 * step);
    s.line(o, tip, STEEL, CHIP, 0.187, h * 1.38, 0.038, 0.39 * h, i);
    if (!s.low && s.left) {
      const m = s.flat(q.p, j * (0.17 + 0.24 * u), 0.093, 0.13 - 0.31 * f);
      s.line(m, s.at(m, j * (0.21 + 0.53 * u), 0.017, -0.391), IVORY, THREAD, 0.168, 1.53 * h, 0.069, 0.418 * h, i);
    }
    if (s.left) {
      const anchor = i < 2 ? (j > 0 ? c.pose.left : c.pose.wing) : i < 4 ? c.pose.spine : c.pose.base;
      const p = s.at(anchor, 0.167 * j, i < 2 ? 0.056 : 0.18, -0.037);
      const m = s.at(p, j * (0.55 - 0.31 * rush), 0.07, -0.33 * step);
      const e = s.at(m, 0.16 * j, 0.24 + 0.68 * rand(i + 8), -step * (0.49 + 0.291 * rand(i + 4)));
      s.bend(p, m, e, i < 2 ? hue : STEEL, CARRY + RUSH, 0.215, k * 1.91, s.count(3, 2), 0.19, 0.23, i);
    }
  }
  if (s.bits && h > 0.31) {
    s.bit(q.p, -s.z, 0.99, -s.x, STEEL, '|', 0.27, -5);
    s.bit(q.to, s.z, 1.84, -s.x, hue, '/', 0.28, -7);
  }
  s.face(c.yaw);
}
// The right heel rises from the other side of his planted foot.
// Wrap the stroke back around the ankle, then release it off the toe.
// A flat reflection answers the lower lip just after the kick folds.
function heel(s, c, h, hue) {
  const t = c.after,
    p = c.pose.tip,
    turn = gate(t, -0.168, 0.017),
    roll = gate(t, 0.012, 0.193);
  const size = 0.37 + 0.71 * turn + 0.147 * roll;
  const shoulder = s.at(p, -1.91 * size, 0.61 * size, (0.12 - 0.17 * roll) * size);
  const tail = s.at(p, -1.073 * size, 0.883 * size, -1.94 * size);
  const drag = gate(t, 0.015, 0.229) * 0.644;
  s.ribbon(
    p,
    shoulder,
    tail,
    drag,
    0.657 + 0.343 * turn,
    hue,
    CARRY + EDGE,
    0.279,
    1.89 * h * (1 - 0.39 * roll),
    s.count(7, 3),
    0.17,
    c.i
  );
  if (!s.low && s.left) {
    const low = s.at(shoulder, -0.263, -0.11, -0.12);
    const bottom = s.at(tail, 0.741, -0.557, -0.42);
    s.ribbon(
      p,
      low,
      bottom,
      0.018 + 0.527 * roll,
      0.4 + 0.599 * turn,
      STEEL,
      CARRY + RUSH,
      0.159,
      1.716 * h,
      5,
      0.15,
      c.i
    );
  }
  if (t <= 0.002 || !c.hasPin || !s.left) return;
  const pp = c.pin.tip,
    v = out(t / 0.239),
    crest = gate(t, 0.002, 0.072);
  const a = s.flat(pp, -0.137 - 0.41 * v, 0.149, 0.067);
  const b = s.flat(pp, -1.19 - v * 0.68, 0.126, 0.087);
  const d = s.flat(pp, -1.34 - 0.43 * v, 0.104, -1.18 - 0.49 * v);
  s.ribbon(a, b, d, roll * 0.81, min(1, 0.23 + v), IVORY, CHIP, 0.192, h * crest * 1.63, s.count(4, 1), 0.26, c.i);
}
function blink(s, c, d, e) {
  const q = e.displaced.latest(),
    t = c.after,
    hue = metal(d);
  if (q.live && q.name === c.name && q.age < 0.272) skipped(s, c, q, hue);
  const kick = c.last,
    hook = c.i === 1,
    hard = c.i === 2;
  const v = gate(t, kick ? -0.214 : -0.156, -0.029) * (1 - gate(t, 0.043, kick ? 0.264 : 0.183));
  if (v < 0.036 || !s.left) return;
  const p = c.pose.tip,
    inside = c.pose.inner,
    side = c.i === 0 ? 1 : -1;
  const tone = kick ? IVORY : hard ? hue : STEEL;
  const h = v * (kick ? 1.2 : hard ? 1.05 : 0.89);
  const reach = kick ? 0.197 : hook ? 0.156 : 0.112;
  const extended = s.mix(inside, p, kick ? 1.26 : 1.14);
  s.line(extended, p, tone, CARRY + CONTACT, kick ? 0.212 : 0.17, h * 1.84, 0.135, h * 0.93, c.i);
  if (s.left) follow(s, c, 'tip', tone, CARRY + RUSH, kick ? 0.26 : 0.22, h * 1.99, reach, 0.246, 8);
  if (kick && s.left) heel(s, c, h, hue);
  // Expose the fastest side of the pose to the high camera, where
  // the forearm overlaps the other fighter in the middle of a hook.
  // These peel away behind the elbow. No extra reach beyond the toe.
  if (!kick && s.left) {
    const snap = gate(t, -0.139, -0.021);
    const known = hook ? 1.21 : hard ? 0.931 : 0.718;
    const ribbon = s.mix(inside, p, 0.586);
    const bend = s.at(ribbon, side * known * (0.43 + 0.32 * snap), 0.227, hook ? 0.187 : -0.162);
    const tip = s.at(
      ribbon,
      side * known * (0.73 + 0.32 * snap),
      hook ? 0.618 : 0.258,
      -(hook ? 0.57 : 0.69 + 0.363 * snap)
    );
    s.bend(
      p,
      bend,
      tip,
      hook || hard ? hue : STEEL,
      CARRY + RUSH,
      hook ? 0.266 : 0.213,
      h * 1.89,
      s.count(5, 2),
      0.221,
      0.21,
      c.i
    );
    if (s.left && !s.low) {
      const second = s.at(tip, 0.12 * side, 0.12 + 0.14 * snap, -0.168);
      s.bend(ribbon, bend, second, IVORY, CARRY + CHIP, 0.154, 1.45 * h, 3, 0.216, 0.24, c.i);
    }
  }
  if (!kick && !s.low && s.left) follow(s, c, 'inner', hue, THREAD, 0.132, h * 1.13, reach * 0.82, 0.18, 6);
  if (s.bits) whisk(s, c, 'tip', tone, v, '|', -8, 0.201);
  if (!kick && s.left) {
    // The hook rolls around the guard. The jab and cross stroke
    // straight back along the forearm.
    const wake = s.mix(p, inside, 1.68);
    const arc = s.at(wake, side * (hook ? 0.63 : 0.074), hook ? 0.244 : 0.126, hook ? 0.391 : -0.39);
    const lock = s.at(wake, side * (hook ? 0.99 : 0.126), -0.11, hook ? -0.378 : -0.668);
    s.bend(p, arc, lock, IVORY, CARRY + THREAD, 0.184, h * 1.74, s.count(5, 2), 0.218, 0.22, c.i);
  }
  if (!c.hasPin || t < 0 || !s.left) return;
  s.face(c.yaw2);
  const edge = c.pin.tip;
  if (kick) {
    for (let j = -1; j < 2 && s.left; j += 2) {
      const x = out(t / 0.286),
        a = s.at(edge, 0.341 * j, 0.118 * j, 0.168);
      const apex = s.at(a, (0.264 + 0.67 * x) * j, 0.268 * j, 0.174);
      const flap = s.at(edge, (0.441 + 0.82 * x) * j, 0.314 * j, -0.751);
      s.bend(a, apex, flap, j < 0 ? STEEL : IVORY, CARRY + CHIP, 0.238, h * 1.59, s.count(4, 1), 0.19, 0.16, j);
    }
  }
  if (s.left)
    spall(
      s,
      edge,
      t,
      hard ? hue : STEEL,
      CHIP,
      s.count(kick ? 12 : 8, 3),
      kick ? 6.18 : 4.9,
      2.42,
      hook ? 1.58 : 0.962,
      15,
      0.369,
      h * 1.75,
      c.i
    );
}
export const flyover = { flyBy: pass, flyBy2: pass, flyBy3: pass, blink };
