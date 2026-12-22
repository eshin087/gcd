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
import { wick, catchLight, corona, flakes, heelDust } from './ceremony.js';
import { raster } from './code.js';
import { dew } from './canopy.js';
import { startup } from './intake.js';
import { rouse } from './scalefire.js';
import { unfold } from './daybreak.js';
import { overture } from './marquee.js';

// Collision remains upright. The visible lean is substantial at the
// crossing camera, especially between the belt and the raised fingers.
// Lift a point on the measured barrier through the same transform that
// the game's sword contacts use, before adding any reflected light.
function risingRim(s, d, S, x, y) {
  const r = (S.rx + 0.073) * x;
  const twist = 0.27 - 0.78 * y;
  const width = r * cos(twist),
    depth = r * sin(twist) + 0.26 * y;
  const height = 0.5 * S.top + (0.5 * S.top + 0.213) * y;
  return d.drawnPoint(
    s.pt(S.px + s.viewX * width + s.viewZ * depth, S.fy + height, S.pz + s.viewZ * width - s.viewX * depth)
  );
}
function ritual(s, c, d, e, q, u, t) {
  const a = c.pose,
    p = a.base,
    v = q.age;
  switch (s.id) {
    case 'ash': {
      // Banked coals wake in the cracks behind him. A pair of opposed
      // arcs draw the hot tips in to meet the steel, palm first.
      const slab = s.flat(p);
      if (u < 1) {
        wick(s, a.hand, a.tip, gate(u, 0.44, 0.89), IVORY, 0.251, 1.87, 0.48);
        catchLight(s, a.tip, (u - 0.76) / 0.24, IVORY, 1.83, 1.45);
        for (let j = 0; j < 2 && s.left; j++) {
          const side = j ? -1 : 1,
            v = gate(u, 0.07 + j * 0.09, 0.77 + j * 0.13),
            k = gate(u, 0.01, 0.24) * (1 - gate(u, 0.78, 0.99));
          const root = s.at(slab, side * 2.77, 0.03, -1.64 + 0.54 * j);
          const knuckle = s.at(slab, side * 2.15, 2.27 + j * 0.53, 1.49);
          const end = s.mix(a.hand, a.tip, 0.13 + 0.61 * gate(u, 0.53, 0.93));
          const head = s.q(root, knuckle, end, v);
          if (s.left)
            s.ribbon(
              root,
              knuckle,
              end,
              v,
              max(0, v - 0.65),
              j ? IRON : FIRE,
              FLAME,
              0.372,
              k * 1.88,
              s.count(6, 2),
              0.09,
              j
            );
          if (!s.low && s.left)
            s.ribbon(root, knuckle, end, v, max(0, v - 0.29), GOLD, EDGE, 0.149, 2.09 * k, 3, 0.14, j);
          if (!s.low && s.left) s.dot(head, IVORY, 0.171, 1.92 * k, BEAD, j);
        }
        const stretch = 0.86 + 0.14 * wave(u);
        for (let j = 0; j < s.count(7, 2) && s.left; j++) {
          const v = fract(u * 1.19 + 0.34 * j),
            yaw = spin(j + 1);
          const root = s.polar(slab, yaw, (1.4 + 1.33 * rand(j)) * stretch, 0.09);
          const end = s.polar(root, yaw + 0.67, 0.49, 0.22 + v * 2.35);
          s.line(
            end,
            s.off(end, 0.13, -0.53, -0.21),
            j % 3 ? IRON : GOLD,
            j % 2 ? GRAIN : FLAME,
            0.197,
            wave(u) * wave(v) * 1.69,
            0.062,
            0.19 * wave(u),
            j
          );
        }
      }
      if (t > -0.18) heelDust(s, a.foot, t + 0.18, IRON, 1.32, 1.29);
      break;
    }
    case 'cinderwood':
      return rouse(s, d, v);
    case 'interchange':
      return startup(s, d, q, u, t);
    case 'code': {
      const hand = a.hand,
        T = d._introT ?? v,
        age = v - 2.3;
      // The two curls land at 1.9 and 2.3. Streams nearest the palm
      // turn first. Nothing leaves the room until the beckon is complete.
      if (!d._beckoned && T < 2.3) {
        const power = gate(T, 0.48, 1.41),
          turn = gate(T, 0.86, 1.62);
        const pulse = wave(gate(T, 1.68, 2.08)) + wave(gate(T, 2.09, 2.48));
        if (T < 1.91) wick(s, a.wing, hand, gate(T, 0.81, 1.88), CODE, 0.229, 1.91, 0.49, DIGITS);
        for (let j = -1; j <= 1 && s.left; j += 2) {
          const side = j * (2.57 + 0.24 * turn);
          for (let n = 0; n < s.count(4, 2) && s.left; n++) {
            const w = fract((T - 0.46) * (0.62 + 0.13 * n) + 0.3 * n);
            const f = s.at(a.spine, side * (1.26 - w * 0.18), 1.01 + sin(n * 11.7), -0.49);
            const b = s.at(hand, side * 0.31, -1.27 + 1.54 * turn, -0.16);
            const h = power * wave(w) * 1.97;
            s.ribbon(
              f,
              b,
              hand,
              w,
              w - 0.19 - 0.18 * pulse,
              n === 1 ? JADE : CODE,
              n === 1 ? EDGE : DIGITS,
              0.239,
              h,
              s.count(3, 1),
              0.39,
              n
            );
            if (s.left) s.line(f, s.at(f, 0, -0.41 - 0.87 * w), CODE, DIGITS, 0.184, h * 0.83, 0.134, h * 0.26, n);
          }
        }
        if (s.left) s.dot(s.at(hand, 0, 0.07, 0.079), JADE, 0.24 + 0.14 * pulse, 2.19 * pulse, BEAD);
      } else if (d._beckoned && age >= -0.05) {
        const k = 1 - gate(age, 0.12, 0.77),
          u = out(max(0, age) * 1.46);
        for (let j = -1; j <= 1 && s.left; j += 2) {
          // Two words split apart and drop with the rewriting tiles.
          const b = s.at(p, j * (0.43 + 4.37 * u), 0.121, -0.53 + 1.26 * u);
          const lower = s.flat(b, 0, 0.095, -1.23),
            upper = s.flat(b, 0, 0.095, 1.23);
          s.line(lower, upper, JADE, EDGE, 0.197, 1.83 * k, 0.198, 1.83 * k);
          for (let n = 0; n < s.count(7, 3) && s.left; n++) {
            const q = s.mix(lower, upper, rand(n + 16));
            const h = (0.77 + 1.96 * rand(n + 6)) * (1 - 0.73 * u);
            const seed = s.at(q, -j * (0.51 + rand(n + 13)) * (1 - u), h);
            s.line(seed, q, CODE, DIGITS, 0.224, k * 1.47, 0.197, k * 1.97, n);
            if (!s.low && s.left) s.line(q, s.at(q, -j * 0.35), STEEL, EDGE, 0.151, k * 1.41);
          }
        }
        if (s.left) flakes(s, s.flat(p), age / 0.84, CODE, DIGITS, s.count(6, 2), 2.16, 0.72, 1.14, 1.38);
      }
      break;
    }
    case 'fox': {
      // The four papers tear .42 s apart. A curled offcut peels
      // off each seat, turns point-first, then rejoins the waking body.
      for (let j = 0; j < e.clones.n && s.left; j++) {
        const echo = e.clones.latest(j);
        if (!echo.live || echo.source !== 'intro' || echo.b !== 'pop') continue;
        const k = echo.age / 0.711;
        if (k >= 1) continue;
        const z = echo.p.z - p.z,
          x = echo.p.x - p.x,
          left = x * s.z - z * s.x > 0;
        const start = s.off(echo.p, 0, 0.67),
          end = left ? a.hand : a.off;
        const turn = s.off(start, 0.77 * x + 0.85 * z, 2.65, 0.77 * z - 0.85 * x);
        const v = out(k * 0.77),
          f = gate(k, 0.012, 0.22) * (1 - gate(k, 0.69, 0.994));
        const head = s.q(start, turn, end, v);
        s.ribbon(start, turn, end, v, max(0, v - 0.54), JADE, FLAME, 0.455, f * 2.14, s.count(5, 2), 0.23);
        if (s.left) s.line(head, s.q(start, turn, end, v - 0.18 * v), PEARL, EDGE, 0.177, f * 2.06);
        if (!s.low && s.left) {
          const trace = s.off(turn, -0.88 * z, 0.14 + 0.47 * v, 0.88 * x);
          s.ribbon(start, trace, end, v, max(0, v - 0.51), MOON, THREAD, 0.243, f * 1.71, 4);
          if (s.left) s.dot(head, PEARL, 0.256, f * 1.69, BEAD);
          if (s.left) flakes(s, start, k, JADE, CHIP, 4, 0.98, 0.91, 1.12, 1.32);
        }
      }
      const h = gate(u, 0.27, 0.92);
      if (h > 0 && h < 1) {
        // The final pair clasp at the nape as he rises.
        for (let side = -1; side < 2 && s.left; side += 2) {
          const top = s.at(a.head, side * 0.26, 0.35, -0.32),
            base = s.at(a.base, side * 0.28, 0.16, -0.29);
          const k = s.at(a.spine, side * (3.73 - h), 0.51, -0.89);
          s.ribbon(base, k, top, h, max(0, h - 0.62), JADE, THREAD, 0.326, 1.65 * wave(h), s.count(3, 1));
        }
      }
      if (s.left) catchLight(s, a.hand, gate(u, 0.54, 0.97), PEARL, 1.46);
      if (s.left && t > -0.22)
        flakes(s, s.flat(a.hand), (t + 0.22) / 0.82, MOON, GRAIN, s.count(7, 2), 1.11, 0.38, 1.11, 1.22);
      break;
    }
    case 'veil': {
      // Raise two broken edges of the very barrier that will craze and
      // fall away at defeat. Both use the game's shell measurement.
      const f = d.fx,
        S = f._shell(d);
      if (!S.ok) return;
      const v = gate(u, 0.12, 0.799),
        h = gate(u, 0.09, 0.33) * (1 - gate(u, 0.79, 0.97));
      const hand = d.handPoint('R', s.pt());
      if (u < 0.98)
        for (let j = -1; j <= 1 && s.left; j += 2) {
          const side = v + (j > 0 ? 0.058 : 0);
          let a = PI * (min(0.994, side) - 0.5);
          let last = risingRim(s, d, S, j * cos(a), sin(a));
          const n = s.count(7, 3);
          for (let i = 1; i <= n && s.left; i++) {
            a = PI * (max(0, side - (0.53 * i) / n) - 0.5);
            const m = i / n;
            const next = risingRim(s, d, S, j * cos(a), sin(a));
            const bright = h * (2.07 - 1.28 * m);
            s.line(
              last,
              next,
              i === 1 ? STEEL : BLUE,
              EDGE,
              0.252 - 0.073 * m,
              bright + 0.23 * h,
              0.233 - 0.081 * m,
              bright,
              i
            );
            if (!s.low && s.left && i % 2 === 0) {
              const chip = risingRim(s, d, S, j * cos(a) * 1.51, sin(a) * 1.16 - 0.11);
              const edge = s.mix(last, chip, 0.74);
              s.line(edge, chip, BLUE, CHIP, 0.189, h * 1.72);
            }
            last = next;
          }
          if (!s.low && s.left) {
            const heel = s.flat(p, 2.81 * j, 0.073, -0.66);
            s.ribbon(
              heel,
              s.at(p, 2.44 * j, 0.087, 1.49),
              s.at(p, 0.3 * j, 0.349, 0.28),
              v,
              max(0, v - 0.54),
              BLUE,
              THREAD,
              0.241,
              h * 1.78,
              4,
              0.24
            );
            if (s.bits && v > 0.16 && v < 0.91) s.bit(last, -j * s.viewX, 0.44, -j * s.viewZ, BLUE, '.', 0.319, -3);
          }
        }
      if (u > 0.49 && s.left) {
        const cap = risingRim(s, d, S, 0, 1);
        const k = gate(u, 0.52, 0.94);
        s.ribbon(
          cap,
          s.at(cap, 0.96, -0.68, 0.16),
          hand,
          k,
          max(0, k - 0.49),
          STEEL,
          THREAD,
          0.193,
          1.68 * wave(k),
          s.count(4, 2)
        );
      }
      if (s.left && t > -0.47) catchLight(s, hand, (t + 0.47) / 0.799, BLUE, 1.41, 1.55);
      break;
    }
    case 'ring':
      return unfold(s, a, q, u, t);
    case 'grove':
      return dew(s, d, a, q);
    case 'city':
      return overture(s, d, a, q, u, t);
    case 'foundry': {
      const core = d.partPoint('core', s.pt());
      // Relays close in sequence. Points on the dark floor lead into
      // the palms, the palms prime the core, then the face lights.
      for (let j = -1; j <= 1 && s.left; j += 2) {
        const lag = j === 1 ? 0.065 : 0,
          span = gate(u, 0.07 + lag, 0.79 + lag);
        const palm = d.drawPoint(j === 1 ? 'palmR' : 'palmL', s.pt());
        const foot = s.flat(a.base, 1.62 * j, 0.11, 0.82);
        const lift = s.at(palm, j * 1.67, 0.82, 0.12);
        const from = s.flat(foot, 1.66 * j, 0.098, 1.27);
        wick(s, from, foot, gate(u, 0.03 + lag, 0.35 + lag), IRON, 0.25, 1.77, 0.61, RUSH);
        s.ribbon(
          foot,
          lift,
          palm,
          span,
          max(0, span * 1.65 - 0.65),
          SAINT,
          EDGE,
          0.26,
          1.67 * wave(span),
          s.count(5, 2),
          0.36
        );
        wick(s, palm, core, gate(u, 0.46 + lag, 0.86), SAINT, 0.236, 1.79, 0.75, EDGE);
        if (!s.low) heelDust(s, foot, (u - 0.21 - lag) * 2.58, IRON, 1.21, 1.38);
      }
      wick(s, core, a.head, gate(u, 0.59, 0.92), SAINT, 0.24, 1.42);
      catchLight(s, a.head, gate(u, 0.63, 0.976), IVORY, 2.07, 1.34);
      flakes(s, p, gate(u, 0.31, 1), SAINT, GRAIN, s.count(8, 3), 1.67, 0.73, 2.19, 1.04, true);
      break;
    }
    case 'starless': {
      const top = s.at(q.p, 0, 0.94),
        rise = gate(v, 0.26, 1.42);
      if (rise < 1) {
        for (let j = 0; j < s.count(5, 2) && s.left; j++) {
          const pt = s.polar(top, spin(j), 0.94 + 0.81 * rand(j), 1.36);
          wick(s, s.flat(pt), pt, rise, VOID, 0.251, 1.36, 0.48, RIFT);
        }
      }
      if (v > 1.48 && v < 2.56) {
        const k = wave(gate(v, 1.48, 2.56));
        for (let j = -1; j <= 1 && s.left; j += 2) {
          const start = s.at(a.spine, j * 0.31);
          const end = s.at(start, 0.62 * j, 0.79, -2.14 * k);
          s.bend(
            start,
            s.at(start, j * 1.14, 0.52, -0.84),
            end,
            j === 1 ? RED : VOID,
            THREAD,
            0.259,
            k * 1.32,
            s.count(4, 2)
          );
        }
      }
      const fall = e.leaps.latest();
      if (fall.live && fall.tag === 'dragon:land') {
        heelDust(s, fall.p, fall.age, VOID, 1.57, 1.1);
        if (s.left) flakes(s, fall.p, fall.age / 0.87, RED, CHIP, s.count(10, 3), 1.37, 0.64, 0.87, 0.93);
      }
      if (s.left && d.lit > 0.09 && ok(d._hilt)) wick(s, d._hilt, a.tip, (t + 0.57) / 0.68, RED, 0.171, 1.39);
      break;
    }
  }
}
export function entrance(s, c, d, e, q) {
  const t = q.age - q.b;
  if (t > 0.92 || (t > 0 && c.act && c.name !== 'intro')) return;
  ritual(s, c, d, e, q, sat(q.age / max(0.1, q.b)), t);
}
