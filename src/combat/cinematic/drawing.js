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
import { bevel, footfall, whisk, pressure } from './trace.js';
import { wick, catchLight, corona, flakes, heelDust } from './ceremony.js';

// Each stroke is written by the blade. Lantern ash pinches narrow on a
// thrust and falls off the outside of turns. Nothing joins flit endpoints.
function petals(s, p, t, k, w, seed = 0) {
  if (t <= 0 || t > 0.43) return;
  for (let j = 0; j < s.count(7, 2) && s.left; j++) {
    const v = (t - 0.026 * (j % 3)) / 0.37;
    if (v < 0 || v >= 1) continue;
    const a = spin(j + seed) + v * 0.83,
      r = (0.24 + rand(j + seed + 31) * 0.57) * w * out(v);
    const a1 = s.off(p, r * sin(a), 0.34 * wave(v) - min(0.72, p.y - 0.086) * v * v, r * cos(a));
    const l = 0.09 + 0.17 * rand(j + 1),
      h = tent(v, 0.114);
    const b = s.polar(a1, a + 1.94, l, 0.116 * cos(a + 8 * v));
    s.line(a1, b, j % 4 ? k : IVORY, j % 3 ? GRAIN : THREAD, 0.177, h * 1.37, 0.079, h * 0.31, j);
  }
}
// A shaving unwinds along the metal as it reaches the end of its travel.
// Work along the solved blade and its last short sample, never along
// an ideal arc between actors. The inner edge stays a clear grey.
function caughtEdge(s, c) {
  if (c.after < -0.056) return false;
  const moment = s.app.sig.contacts.latest();
  // Suppressing the brighter fold only during the binding flash let it
  // spring back on a guard in slow motion. Keep it spent through this beat.
  return (
    moment.live &&
    moment.age < 0.31 &&
    moment.age <= max(0.079, c.after + 0.119) &&
    (moment.name === 'guard' || moment.name === 'parry' || moment.name === 'break') &&
    moment.p.distanceToSquared(c.pose.base) < 14
  );
}
function hone(s, c, metal, v, weight, form) {
  const t = c.after;
  if (!s.left || !c.n || c.feint || t < -0.107 || t > 0.217 || s.scale < 0.23 || caughtEdge(s, c)) return;
  const p = c.pose,
    point = p.tip,
    hand = p.hand;
  let i = min(c.n - 1, 6);
  const hold = weight > 0.96 ? 0.146 : 0.097;
  while (i > 0 && (c.past[i].strike !== c.i || s.now - c.past[i].at > hold)) i--;
  const f = c.past[i];
  if (f.strike !== c.i || f.tip.distanceToSquared(point) > 27) return;
  const rise = gate(t, -0.084, 0.007),
    fall = gate(t, 0.042, hold + 0.061);
  const h = rise * (1 - fall);
  if (h < 0.054) return;
  const roll = gate(t, -0.012, hold),
    left = (c.i & 1) !== 0;
  const face = c.name === 'riposte' || (c.name === 'crane' && !c.last) ? 1 : -1;
  const side = (left ? -1 : 1) * face,
    shed = weight * (0.48 + 0.52 * roll);
  const a = s.mix(hand, point, 1.052);
  const end = s.mix(f.hand, f.tip, 1.169 + 0.12 * roll * weight);
  const path = s.mix(hand, f.hand, 0.54),
    spine = s.mix(a, end, 0.54);
  // The fold narrows as it unrolls. Give oblique cuts a high corner
  // on one side of the grey blade instead of a pair of parallel arcs.
  const bend = s.mix(path, spine, 1.1 + 0.16 * weight);
  const b = s.at(bend, side * (0.17 + 0.28 * shed), 0.21 * weight - 0.18 * roll, 0.09);
  const c0 = s.at(end, side * 0.186 * shed, 0.118 - 0.174 * shed, -0.13 * shed);
  const gold = metal === FIRE ? FIRE : metal === IVORY ? GOLD : IRON;
  const tone = form === 1 ? IVORY : form === 2 ? FIRE : form === 3 ? IRON : gold;
  const width = (form === 2 ? 0.321 : 0.289) * v;
  s.bend(a, b, c0, tone, form === 2 ? FLAME : SHINE, width, 2.12 * h, s.count(5, 2), 0.42, 0.48, c.i);
  if (!s.left) return;
  const lift = weight * (0.31 + 0.47 * roll),
    mid = s.q(a, b, c0, 0.61);
  const tip = s.at(c0, side * lift, 0.35 * lift, 0.133);
  // A torn glint ejects tangent to the new rim, then unpicks itself.
  const inside = s.mix(mid, tip, -0.14);
  s.line(inside, tip, form === 2 ? IRON : IVORY, THREAD, 0.232 * v, 1.61 * h, 0.083, 0.37 * h, 1 + c.i);
  if (s.low) return;
  const count = form === 1 ? 2 : 4;
  for (let j = 0; j < count && s.left; j++) {
    const k = rand(c.i * 7 + j),
      p = s.q(a, b, c0, (j + 0.63) / count);
    const tail = s.at(p, side * (0.11 + 0.35 * k) * shed, (0.23 + 0.48 * k - 0.31 * roll) * shed, -0.28 * roll * k);
    const head = s.mix(p, tail, roll);
    s.line(
      head,
      s.mix(p, tail, roll + 0.43),
      j % 2 ? IVORY : gold,
      CHIP,
      0.205 * v,
      1.79 * h,
      0.061,
      0.41 * h,
      c.i + j
    );
  }
}
// A thin point separates two curls that fall back over the guard.
// The long red version stays neutral until the red warning is active.
// Restore the ordinary pressure just before contact with a guard.
function drawPoint(s, c, red, short) {
  const t = c.after,
    p = c.pose,
    tip = p.tip;
  const v = gate(t, red ? -0.095 : -0.147, 0.076),
    h = gate(t, red ? -0.109 : -0.144, -0.026) * (1 - gate(t, short ? 0.029 : 0.063, short ? 0.161 : 0.224));
  if (h < 0.049 || !s.left || s.scale < 0.25 || caughtEdge(s, c)) return;
  const pressure = h * (red ? 0.65 + 0.35 * gate(t, -0.021, 0.074) : 1);
  const size = red ? 1.09 : short ? 0.77 : 0.94;
  const from = s.mix(p.hand, tip, 0.946);
  let i = min(c.n - 1, 6);
  while (i >= 0 && (s.now - c.past[i].at > 0.131 || c.past[i].strike !== c.i)) i--;
  const old = i < 0 || c.past[i].hand.distanceToSquared(p.hand) > 7.7 ? p.hand : c.past[i].hand;
  const fin = s.mix(old, p.hand, 0.18);
  const main = c.name === 'riposte' || c.name === 'hesitate' ? -1 : 1;
  const late = gate(t, 0.026, short ? 0.149 : 0.193);
  for (let j = 0; j < 2 && s.left; j++) {
    const side = (j ? -1 : 1) * main,
      lead = side * (0.324 + 0.567 * v) * size * (j ? 1 : 0.62);
    const a = s.at(
      s.mix(from, p.hand, 0.047 + 0.52 * late + (j ? 0 : 0.23)),
      side * (0.097 + 0.29 * late),
      0.04,
      -0.067
    );
    const peak = s.at(s.mix(p.hand, tip, j ? 0.53 : 0.29), lead * 1.12, 0.21 * side + 0.15 * v, -0.37 * v);
    const curl = s.at(fin, lead * (j ? 1.02 : 0.76), j ? 0.16 : -0.13, j ? -0.19 - 0.86 * v : -0.134 - 0.28 * v);
    const color = red ? (j ? FIRE : IRON) : j ? GOLD : IVORY;
    s.bend(
      a,
      peak,
      curl,
      color,
      j ? SHINE : THREAD,
      0.269 * size,
      (j ? 1.98 : 1.73) * pressure,
      s.count(5, 2),
      0.23,
      0.23,
      j
    );
    if (!s.low && s.left) {
      const w = s.q(a, peak, curl, 0.57);
      const ridge = s.at(w, lead * 0.29, 0.09 + 0.19 * v, -0.43 * v);
      s.line(w, ridge, red ? GOLD : IRON, CHIP, 0.229, pressure * 1.89, 0.08, pressure * 0.55, j);
      if (s.left)
        s.line(
          ridge,
          s.at(curl, -0.016, 0.131, -0.27),
          color,
          GRAIN,
          0.189,
          pressure * 1.46,
          0.075,
          0.33 * pressure,
          j
        );
    }
  }
}
// The planted chop leaves a short seam with ash slipping to one side.
// A landing drives the ash up from both ends of the blade's real mark.
function heelWake(s, c, jump) {
  const t = c.after,
    p = c.pose;
  if (t < -0.38 || t > 0.41 || !s.left || s.scale < 0.23 || caughtEdge(s, c)) return;
  if (jump && t < 0.066 && c.n) {
    const l = gate(t, -0.365, -0.199) * (1 - gate(t, -0.059, 0.073));
    let i = min(c.n - 1, 6);
    while (i > 0 && (s.now - c.past[i].at > 0.174 || c.past[i].strike !== c.i)) i--;
    const f = c.past[i];
    if (f.strike === c.i && l > 0.046) {
      for (let j = 0; j < 2 && s.left; j++) {
        const side = j ? -1 : 1,
          key = j ? 'foot' : 'other';
        const tip = p[key],
          before = f[key],
          k = min(1, tip.distanceTo(before) * 1.24);
        const bend = s.at(s.mix(tip, before, 0.5), side * 1.43, 0.19 + 0.47 * k, -0.23);
        const exit = s.at(before, side * (1.04 + 0.41 * k), 0.42 + 0.38 * k, -0.62 * k);
        s.bend(
          tip,
          bend,
          exit,
          j ? IVORY : GOLD,
          j ? GRAIN : SHINE,
          0.288,
          l * (1.47 + 0.62 * k),
          s.count(4, 2),
          0.51,
          0.36,
          j
        );
        if (s.left && !s.low)
          s.line(s.q(tip, bend, exit, 0.38), s.at(exit, 0.31 * side, 0.11, 0.17), IRON, CHIP, 0.182, 1.54 * l);
      }
    }
  }
  if (!c.hasPin || !s.left || t < 0.008) return;
  const base = s.flat(c.pin.tip),
    r = jump ? 1.53 : 1.12,
    v = out(t / 0.34),
    h = 1 - gate(t, 0.063, 0.379);
  const w = wave(t / 0.33);
  for (let j = 0; j < 2 && s.left; j++) {
    const side = j ? -1 : 1,
      amount = jump ? 1 : j ? 0.49 : 1;
    const lip = s.at(base, side * 0.17, 0.06, -0.02);
    const hinge = s.at(base, side * v * r * amount * 0.87, 0.24 + 0.113 * w, -0.26 * v * r);
    const end = s.at(base, side * v * r * amount * 1.54, 0.072 + w * w * 0.49 * amount, -1.04 * v * r);
    s.bend(lip, hinge, end, j ? IRON : GOLD, jump ? CHIP : GRAIN, 0.321, 1.78 * h, s.count(3, 1), 0.38, 0.57, j);
    if (!s.low && s.left)
      s.line(
        s.q(lip, hinge, end, 0.58),
        s.at(end, side * 0.11, 0.083 + 0.63 * w, -0.17),
        IVORY,
        CHIP,
        0.214,
        1.52 * h,
        0.09,
        0.21 * h,
        j
      );
  }
}
function nip(s, c, k = IVORY, v = 1, tail = 0.135, shade = GOLD, point = false) {
  if (c.feint) return;
  const t = c.after,
    h = gate(t, -0.119, -0.021) * (1 - gate(t, 0.017, tail));
  if (h < 0.043 || !s.left) return;
  const p = c.pose,
    light = k === FIRE ? GOLD : k;
  s.line(p.tip, p.hand, light, EDGE, 0.182 * v, h * 1.48, 0.092, h * 0.37);
  if (!point && s.left) {
    const short =
      c.name === 'swallow' || (c.name === 'streakFlurry' && !c.last) || (c.name === 'partingWind' && !c.last);
    const form =
      k === FIRE
        ? 2
        : (c.name === 'swallow' && c.i) || c.name === 'fallingStar' || (c.name === 'crane' && c.last)
          ? 1
          : c.name === 'riposte' || (c.name === 'crane' && c.i === 1)
            ? 3
            : 0;
    hone(s, c, k, v, short ? 0.74 : c.last ? 1.14 : 1, form);
  }
  bevel(s, c, 'tip', 'hand', light, shade, k === FIRE ? FLAME : SHINE, 1.39 * h, 0.203 * v, tail, 0.6);
  whisk(s, c, 'tip', shade, h, "'", -4);
}
function needle(s, c, red = false, short = false) {
  if (c.feint) return;
  const p = c.pose,
    t = c.after,
    k = red ? FIRE : IVORY,
    u = c.u;
  wick(s, p.hand, p.tip, gate(u, red ? 0.71 : 0.48, 1), k, 0.21, 1.37, 0.41, EDGE);
  drawPoint(s, c, red, short);
  nip(s, c, k, red ? 1.18 : 0.97, short ? 0.122 : 0.164, red ? IRON : GOLD, true);
  if (c.hasPin) {
    petals(s, c.pin.tip, t, red ? IRON : GOLD, short ? 0.72 : 1.18, c.i);
    if (s.left) wick(s, c.pin.hand, c.pin.tip, t / 0.114, red ? IRON : GOLD, 0.205, 1.42, 0.68, SHINE);
    if (!short) footfall(s, c.pin.base, t, GOLD, red ? 1.16 : 0.79, red ? -1 : 1, 0.86, GRAIN);
  }
}
function chop(s, c, jump = false) {
  const t = c.after,
    u = c.u;
  heelWake(s, c, jump);
  wick(s, c.pose.hand, c.pose.tip, gate(u, 0.43, 0.95), GOLD, 0.168, 1.05, 0.44);
  nip(s, c, IVORY, jump ? 1.32 : 1.19, 0.197, IRON);
  if (c.hasPin) {
    const a = s.flat(c.pin.tip, 0, 0.107);
    footfall(s, a, t, IRON, jump ? 1.37 : 0.84, -1, 1.23, GRAIN);
    footfall(s, a, t, GOLD, jump ? 1.14 : 0.66, 1, 1.01, GRAIN);
    if (jump) heelDust(s, c.pin.base, t, STEEL, 1.23, 0.86);
    petals(s, c.pin.tip, t, GOLD, 0.95);
  }
}
function vanishing(s, c) {
  // Leave a marking in the cloth's former position during each flit.
  const a = c.load,
    p = c.pose,
    u = c.u;
  if (!s.left || c.feint || u > 0.85 || a.base.distanceToSquared(p.base) < 0.13) return;
  const v = u / 0.85,
    h = wave(v),
    side = c.i % 2 ? -1 : 1;
  // A sparse print on the previous shoulder, opening away from the
  // occupied side and fading before the crossing. Do not redraw a blade
  // from the departing pose at the position of the new one.
  const shoulder = s.at(a.spine, 0.23 * v * side, 0.073 + 0.31 * v, -0.09 * v);
  s.line(a.head, shoulder, STEEL, GRAIN, 0.321, h * 1.35, 0.207, h * 0.58);
  if (s.left) {
    const arm = s.at(a.hand, side * 0.22, 0.13 * v, -0.19 * v);
    s.bend(
      a.hand,
      shoulder,
      s.at(shoulder, side * 0.62, 0.085 + 0.37 * v, -0.45 * v),
      IRON,
      THREAD,
      0.233,
      1.45 * h,
      s.count(3, 1),
      0.16,
      0.38
    );
    if (!s.low && s.left) {
      s.line(arm, a.tip, STEEL, GRAIN, 0.231, h * 1.17, 0.107, 0.55 * h);
      if (s.left) s.line(a.off, s.at(a.off, side * 0.25 * v, 0.72 * v, -0.45 * v), IVORY, CHIP, 0.213, h * 1.37);
    }
  }
  petals(s, a.spine, u * 0.485, STEEL, 1.18, c.i);
}
function turn(s, c, extra) {
  if (c.last) return chop(s, c, true);
  nip(s, c, c.i ? GOLD : IVORY, 1.21, 0.194, c.i ? IRON : GOLD);
  if (c.hasPin) petals(s, c.pin.tip, c.after, GOLD, 1.23, c.i);
  if (!s.low) pressure(s, c, 'off', GOLD, GRAIN, c.after, 0.126, 0.14, 0.57);
}
function swallow(s, c) {
  if (c.last) return needle(s, c, false, true);
  nip(s, c, c.i ? IVORY : GOLD, 0.9, 0.119);
  if (c.hasPin) petals(s, c.pin.tip, c.after, c.i ? GOLD : IVORY, 0.61, c.i + 1);
}
function hesitate(s, c) {
  if (c.feint || c.i === 0) return;
  if (c.i === 1) return needle(s, c);
  nip(s, c, GOLD, 0.83, 0.108, IVORY);
}
function string(s, c) {
  vanishing(s, c);
  if (c.last) return needle(s, c, false, true);
  const red = c.i === 3;
  nip(s, c, red ? FIRE : c.i === 1 ? GOLD : IVORY, red ? 1.23 : 0.96, red ? 0.152 : 0.121, red ? IRON : GOLD);
  if (c.hasPin) petals(s, c.pin.tip, c.after, red ? IRON : GOLD, red ? 1.16 : 0.59, c.i);
}
function scatter(s, c) {
  if (c.i) vanishing(s, c);
  const large = c.last || !c.i;
  nip(s, c, large ? GOLD : c.i % 2 ? IVORY : IRON, large ? 1.17 : 0.93, large ? 0.158 : 0.128, c.last ? FIRE : GOLD);
  if (c.hasPin) petals(s, c.pin.tip, c.after, c.last ? IRON : GOLD, large ? 1.11 : 0.62, c.i);
}
function part(s, c) {
  const close = c.beat?.cut;
  if (!c.last || close) {
    nip(s, c, c.last ? GOLD : IVORY, c.last ? 1.22 : 0.98, c.last ? 0.174 : 0.132);
    if (c.hasPin) petals(s, c.pin.tip, c.after, GOLD, c.last ? 0.96 : 0.72, c.i);
    return;
  }
  wick(s, c.pose.hand, c.pose.tip, gate(c.u, 0.42, 1), GOLD, 0.195, 1.28, 0.48);
  nip(s, c, GOLD, 1.06, 0.11, IVORY);
  if (c.hasPin) footfall(s, c.pin.base, c.after, IVORY, 0.85, -1, 0.72, GRAIN);
}
export function partingFlights(s, c, d) {
  const pool = d.fx?.crescents ?? empty;
  let count = 0;
  for (const b of pool) if (b.alive && !b.done && b.attack === 'partingWind') count++;
  if (!count || !s.app.allows('partingWind')) return;
  for (const b of pool) {
    if (!b.alive || b.done || b.attack !== 'partingWind' || !s.left) continue;
    s.axis(b.dx, b.dz);
    const p = s.pt(b.x, 0.59, b.z),
      half = b.half ?? 1,
      u = gate(b.age, 0.01, 0.119);
    const room = floor(s.left / count--);
    // A single fold peels over the high side, leaving the opposite
    // tip low and bare. Its tail follows the cut through the air.
    for (let i = 0; i < min(2, room); i++) {
      const j = i ? -1 : 1;
      const end = s.at(p, j * half, j * 0.23, -0.16);
      s.bend(
        s.at(p, 0, 0.075, 0.51),
        s.at(p, j * half * 0.74, 0.044 + j * 0.27, 0.42),
        end,
        IVORY,
        SHINE,
        0.26,
        1.67,
        room >= 10 ? 3 : room >= 6 ? 2 : 1,
        0.64,
        0.72
      );
      if (room >= 4 || (!i && room === 3)) {
        const q = s.at(p, (i ? -0.42 : 0.83) * half, i ? -0.368 : 0.61, -1.04 * u);
        const last = s.at(p, i ? -0.74 : 0.31, i ? -0.42 : 0.46, -(i ? 1.19 : 2.12) * u);
        s.bend(
          end,
          q,
          last,
          i ? GOLD : STEEL,
          i ? THREAD : EDGE,
          i ? 0.245 : 0.31,
          1.78 * u,
          room >= 14 ? 4 : room >= 8 ? 2 : 1,
          0.37,
          0.19
        );
        if (room >= 16) s.line(q, s.at(last, -0.19, 0.13, 0.21), STEEL, GRAIN, 0.21, 1.1 * u);
      }
    }
  }
}
export const drawing = {
  plumThrust: (s, c) => needle(s, c),
  fallingAsh: (s, c) => chop(s, c),
  fallingStar: (s, c) => chop(s, c, true),
  piercingAsh: (s, c) => needle(s, c, true),
  swallow,
  crane: turn,
  hesitate,
  partingWind: part,
  streakFlurry: scatter,
  riposte: (s, c) => (c.i ? needle(s, c, false, true) : nip(s, c, GOLD, 1.11)),
  ashString: string,
};
