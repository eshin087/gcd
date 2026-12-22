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

import { opened } from './canopy.js';

// Lu Wusheng — lacquer, cold iron, a stack of bamboo leaves. The grove
// itself describes the reach of the released air. No painted extension.
export function slip(s, p, side, i, t, h, tone, size = 1) {
  if (!s.left || t <= 0 || t >= 1) return;
  const seed = rand(i + 11),
    turn = side * (t * 3.7 + 3 * seed);
  const u = out(t),
    v = wave(t),
    w = sin(turn) * 0.25 * size;
  const center = s.at(
    p,
    side * ((0.29 + 0.84 * seed) * u + 0.15 * sin(turn)) * size,
    (1.2 * seed + 0.45) * v - t * t,
    0.4 * u * size
  );
  const root = s.at(center, -w, -0.11 * cos(turn), 0.16 * cos(turn)),
    tip = s.at(center, w, 0.11 * cos(turn), -0.16 * cos(turn));
  s.line(root, tip, tone, EDGE, (0.118 + 0.075 * abs(cos(turn))) * size, v * h, 0.046, v * h * 0.41, i);
  if (!s.low && s.left && abs(w) > 0.09)
    s.bend(root, s.at(center, w * 0.21, 0.145 * size, 0.125), tip, JADE, GRAIN, 0.095, h * 0.74 * v, 2, 0.11, 0.12, i);
}
export function edge(s, c, d, intense) {
  if (!d._tipOk || !ok(d._tip) || !ok(d._hilt)) return;
  const t = c.after,
    end = intense ? 0.236 : 0.151;
  if (t < -0.108 || t > end) return;
  const head = c.pose.tip,
    knob = d._hilt;
  const v = gate(t, -0.105, -0.03) * (1 - gate(t, 0.018, end));
  s.line(head, knob, STEEL, EDGE, intense ? 0.206 : 0.158, 1.56 * v, 0.058, 0.62 * v);
  // Reverse in the same beat naturally shortens the visible edge.
  if (s.left)
    follow(s, c, 'tip', IVORY, EDGE, intense ? 0.19 : 0.145, v * 1.32, intense ? 0.129 : 0.099, 0.19, 6, 0, 2.95);
  if (s.left && v > 0.52 && intense) s.heat(head, 0.295, 1.54 * v, 'steel');
}
export function inhale(s, c, d, autumn) {
  if (c.feint || !c.form || c.open < 0.14) return;
  const p = ok(d._mouth) ? d._mouth : c.pose.hand,
    u = gate(c.u, 0.14, 1);
  const k = wave(u),
    h = 0.25 + 0.63 * u;
  if (c.u > 0.94) return;
  const a = ok(d._hiltDir) ? d._hiltDir : null;
  if (a && s.left) {
    const end = s.off(p, a.x * 0.2, a.y * 0.2, a.z * 0.2);
    s.line(p, end, IVORY, EDGE, 0.124, h);
  }
  if (s.left) s.dot(p, STEEL, 0.142 + 0.079 * u, 0.27 + 0.69 * u, SHINE);
  if (!s.low && c.open < 0.71) {
    const base = c.pose.base;
    for (let j = 0; j < (autumn ? 3 : 2) && s.left; j++) {
      const side = j & 1 ? 1 : -1;
      const v = fract(u * 0.92 + rand(j + 2) * 0.71);
      const l = side * (0.55 + (1 - v) * 1.52);
      s.line(
        s.at(base, l, 0.18 + 0.5 * k, 0.35),
        s.at(base, l + side * 0.226, 0.29 + 0.44 * k, 0.41),
        autumn ? GOLD : JADE,
        EDGE,
        0.142,
        k * 0.85
      );
    }
  }
}
function draw(s, c, d) {
  const a = c.name === 'threeAutumns';
  inhale(s, c, d, a);
  if (c.feint) return;
  edge(s, c, d, true);
  if (!c.hasPin || c.after > 0.59) return;
  const t = c.after,
    back = c.load.base,
    end = c.pin.base,
    l = hypot(back.x - end.x, back.z - end.z);
  const side = c.i % 2 ? 1 : -1;
  s.face(c.yaw2);
  if (l > 0.38 && s.left) {
    const k = 1 - gate(t, 0.036, 0.253);
    const start = s.at(back, 0.18 * side, 0.93),
      p = s.at(end, 0.18 * side, 1.04);
    // The ink closes over the space he has already crossed.
    s.line(p, start, STEEL, EDGE, 0.142, k, 0.058, 0.12 * k);
    if (!s.low)
      for (let j = 0; j < 3 && s.left; j++) {
        const q = s.mix(start, p, 0.23 * j + 0.26);
        s.line(q, s.at(q, side * 0.12, 0.24 * rand(j), -0.39), a ? GOLD : IVORY, THREAD, 0.106, k * 0.6);
      }
  }
  if (c.name === 'oneBreath' && t >= 0 && s.left) {
    // A chipped jade leaf flickers between the guard and the bare point.
    // The glint travels the swept metal, then the leaves break away from it.
    const v = 1 - gate(t, 0.048, 0.223),
      tip = c.pin.tip;
    if (v > 0.01) {
      const glint = s.mix(c.pin.hand, tip, out(t / 0.106));
      s.line(glint, s.at(glint, 0.048, 0.44 * v, -0.065), IVORY, SHINE, 0.196, 1.88 * v, 0.026, 0.31 * v);
      if (s.left) s.line(glint, s.at(glint, -0.054, -0.39 * v, 0.078), JADE, SHINE, 0.151, 1.58 * v, 0.042, 0.26 * v);
      if (s.left && t > 0.045) s.heat(tip, 0.32, v * 1.46, 'steel');
    }
    for (let j = 0; j < s.count(5, 2) && s.left; j++) {
      const anchor = s.mix(c.pin.hand, tip, 0.28 + 0.16 * j);
      slip(
        s,
        anchor,
        j === 2 ? -side : side,
        j + 12,
        (t - 0.018 * j) / 0.47,
        1.3,
        j === 2 ? IVORY : JADE,
        j === 3 ? 1.24 : 0.93
      );
    }
  }
  if (t < 0.14 && s.left && ok(d._tip)) {
    const p = c.pin.tip,
      v = 1 - gate(t, 0.036, 0.141);
    s.line(p, s.off(p, s.viewX * 0.37, 0.03, s.viewZ * 0.37), IVORY, EDGE, 0.133, 1.54 * v);
    if (s.left) s.line(p, s.off(p, -s.viewX * 0.37, -0.03, -s.viewZ * 0.37), IVORY, EDGE, 0.133, 1.54 * v);
  }
}
function late(s, c, d) {
  if (c.form) {
    const v = c.open;
    if (v > 0.24 && s.left) follow(s, c, 'tip', STEEL, EDGE, 0.122, 0.83 * v, 0.09, 0.17, 4);
    if (v > 0.44 && s.left) s.line(c.pose.tip, c.pose.hand, IVORY, THREAD, 0.143, 0.88 * v);
  }
  edge(s, c, d, false);
}
function leaves(s, c, d) {
  if (c.feint) return;
  const v = gate(c.after, -0.18, -0.052) * (1 - gate(c.after, 0.025, 0.17));
  if (v > 0) {
    const head = c.pose.tip;
    if (s.left) follow(s, c, 'tip', c.last ? IVORY : STEEL, EDGE, 0.177, v * 1.46, 0.127, 0.13, 6, 0, 2.56);
    if (s.left && d._tipOk && ok(d._hilt))
      s.line(head, d._hilt, c.last ? STEEL : JADE, EDGE, 0.158, v * 1.35, 0.058, v * 0.37);
    if (s.left && v > 0.51) s.heat(head, 0.21, 0.98 * v, 'steel');
  }
  if (c.trigger) {
    const q = s.sig.echos.add(s.now, 'leaves', c.pin.tip.x, c.pin.tip.y, c.pin.tip.z, 0.55);
    q.yaw = c.yaw;
    q.a = c.i;
    q.b = c.last;
  }
  const q = s.sig.echos.latest();
  if (q.live && q.name === 'leaves') {
    s.face(q.yaw);
    // A turn of the cut leaf briefly shows its gold underside. The final
    // pair sail in opposite directions from the point where steel stopped.
    // The rich contour separates them from the vertical green background.
    const sign = q.a % 2 ? -1 : 1,
      u = sat(q.age / 0.536);
    const start = q.p,
      turn = out(u * 1.15),
      h = wave(u);
    for (let i = 0; i < (q.b ? 2 : 1) && s.left; i++) {
      const side = i ? -sign : sign;
      const width = (q.b ? 2.38 : 1.61) * side * turn;
      const stem = s.at(start, width * 0.91, h * (i ? 1.37 : 0.79) - 0.72 * u * u, -0.51 * u);
      const tilt = cos(5.1 * u + i * 0.81),
        hot = (q.b ? 2.07 : 1.64) * h;
      const peak = s.at(stem, 0.42 * side, 0.62 * tilt, 0.39);
      const tip = s.at(stem, 0.77 * side, 0.11 * tilt, 0.56);
      s.bend(stem, peak, tip, tilt > 0.11 ? JADE : GOLD, EDGE, 0.296, hot, s.count(3, 1), 0.32, 0.61, q.a + i);
      if (s.left && !s.low) {
        s.bend(
          stem,
          s.at(stem, 0.31 * side, -0.29 * tilt, -0.08),
          tip,
          IVORY,
          THREAD,
          0.184,
          hot * 0.87,
          2,
          0.26,
          0.39,
          i
        );
        if (s.left && u < 0.41)
          s.line(stem, s.at(stem, -0.74 * side * turn, -0.17, -0.13), JADE, THREAD, 0.176, hot * 0.92);
      }
    }
    const n = s.count(q.b ? 7 : 4, q.b ? 4 : 2);
    for (let j = 0; j < n && s.left; j++) {
      const f = j === 0 ? 1 : j % 2 ? -1 : 1;
      slip(
        s,
        q.p,
        f * sign,
        3 * q.a + j,
        (q.age - 0.023 * j) / 0.48,
        j === 0 ? 1.81 : 1.28,
        j === 0 ? IVORY : j % 2 ? JADE : GOLD,
        q.b ? 1.48 : 1.14
      );
    }
  }
}
// The attack owns the line clock, so a delayed cut survives a new stance
// while a cancelled one can never leave a false cut behind.
export function calligraphy(s, c, d, e) {
  if (s.app.allows('lateRain')) {
    for (const l of d.late?.lines ?? empty) {
      if (!l.live || s.left < 2) continue;
      const sec = l.at - d.late.t,
        k = gate(sec, 0.83, 0.06);
      const a = s.pt(l.ax, 0.295, l.az),
        b = s.pt(l.bx, 0.295, l.bz);
      const n = s.mix(a, b, 0.054 + 0.16 * k),
        m = s.mix(b, a, 0.054 + 0.16 * k);
      // Match both short ends to the marked line. No parallel warning.
      s.line(a, n, IVORY, EDGE, 0.14, 0.53 + 0.43 * k);
      s.line(b, m, IVORY, EDGE, 0.14, 0.53 + 0.43 * k);
      if (!s.low && k > 0.25 && s.left) {
        for (let j = 1; j <= 3 && s.left; j++) {
          const p = s.mix(a, b, 0.24 * j + 0.064),
            v = fract(k + j * 0.37);
          s.line(s.off(p, 0, 1.22 * (1 - v)), s.off(p, 0, 1.22 * (1 - v) + 0.36), STEEL, THREAD, 0.117, 0.74 * wave(v));
        }
      }
    }
  }
  for (let i = 0; i < 3 && s.left; i++) {
    const q = e.shards.latest(i);
    // These have their own measured flight, keyed to the same cut.
    if (!q.live || q.name === 'moonRise' || q.name === 'thousandLi' || !s.app.allows(q.name)) continue;
    const a = q.p,
      b = q.to,
      t = q.age;
    const l = a.distanceTo(b);
    if (l < 0.18) continue;
    s.axis(b.x - a.x, b.z - a.z);
    const k = 1 - gate(t, 0.028, 0.221);
    if (q.name === 'heldBreath') {
      opened(s, q);
      continue;
    }
    const late = q.tag === 'late',
      autumn = q.name === 'threeAutumns',
      j0 = max(0, q.a);
    if (late && s.left) {
      s.line(a, b, STEEL, EDGE, 0.175, k * 1.65, 0.167, k * 1.5);
      if (!s.low && s.left) {
        for (let j = 0; j < 7 && s.left; j++) {
          const p = s.mix(a, b, rand(j + 23)),
            u = sat((t - j * 0.009) * 4);
          if (u <= 0 || u >= 1) continue;
          s.line(
            s.off(p, 0, 0.88 * u),
            s.off(p, 0, -0.79 * u),
            j % 3 ? IVORY : JADE,
            EDGE,
            0.13,
            1.14 * wave(u),
            0.054,
            0.14
          );
        }
      }
    } else if (k && s.left) {
      const end = s.mix(a, b, min(0.36, 0.94 / l));
      const side = autumn ? (j0 % 2 ? 1 : -1) : 1;
      s.line(a, end, STEEL, EDGE, 0.182, k * 1.32, 0.135, 0.55 * k);
      if (s.left)
        s.bend(
          a,
          s.at(a, side * 0.26, 0.07, 0.26),
          s.at(end, side * 0.23, 0.16, 0.21),
          autumn ? GOLD : IVORY,
          THREAD,
          0.138,
          k,
          s.count(3, 1)
        );
    }
    const n = s.count(late ? 7 : autumn ? 6 + 2 * j0 : 5, late ? 3 : autumn ? 4 : 3);
    for (let j = 0; j < n && s.left; j++) {
      const u = (t - 0.014 * j) / (0.4 + 0.2 * rand(j + 12));
      if (u <= 0 || u > 1) continue;
      const v = late ? (j + 0.37) / n : min(autumn ? 0.77 : 0.49, ((j + 0.42) * (autumn ? 0.397 : 0.215)) / l);
      const p = s.mix(a, b, v);
      const side = (j + j0) % 2 ? 1 : -1;
      const tone = autumn ? (j % 2 ? GOLD : j0 === 2 ? IRON : IVORY) : j % 3 ? JADE : IVORY;
      if (autumn) {
        // Copper edges lift off the exact crossing in pairs. The second
        // half rolls further into the bamboo while the first half falls.
        const q = s.at(p, (0.21 + 0.24 * j0) * side * out(u * 2), 0.36 * wave(u), 0.075 * side);
        slip(s, q, side, j + j0 * 5, u, 1.72, tone, 1.58);
        if (s.left && !s.low && j % 3 === 2) {
          const v = s.at(q, side * (0.69 + 0.74 * u), 0.61 * wave(u), -0.1);
          s.line(
            v,
            s.at(v, 0.237 * side * cos(u * 7), 0.24 * sin(u * 7), -0.18),
            GOLD,
            GRAIN,
            0.143,
            1.43 * wave(u),
            0.066,
            0.43 * wave(u)
          );
        }
      } else slip(s, p, side, j + j0 * 5, u, 0.97, tone);
      if (!s.low && t < 0.119 && j % 3 === 0) shed(s, p, tone, '/', 1.22, 1.5, j0 + 5 * j + t, -4.6);
    }
  }
}
export const grove = { oneBreath: draw, threeAutumns: draw, lateRain: late, leaves };
