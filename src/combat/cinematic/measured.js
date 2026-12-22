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
import { inhale, edge, slip } from './grove.js';

// Lu Wusheng. The bare draw has no path hit. Keep its only visible line on
// the blade itself. Each of the other draws has a measured cut segment.
function dark(s, c, d) {
  if (c.feint) return;
  const t = c.after;
  if (c.form && c.u < 0.83) {
    // Blades of grass fold edge-on toward the scabbard. Let the
    // last of the colour go *before* the black cue takes over.
    const p = c.pose.base,
      knob = ok(d._mouth) ? d._mouth : c.pose.hand;
    const heat = wave(gate(c.u, 0.04, 0.756));
    for (let j = 0; j < s.count(5, 2) && s.left; j++) {
      const u = gate(c.u, 0.033 + j * 0.037, 0.624 + j * 0.031),
        dir = spin(j + 3) + 1.31 * u;
      const root = s.polar(p, dir, 0.72 + rand(81 + j) * 1.32, 0.17);
      const head = s.mix(root, knob, u),
        half = 0.56 - 0.45 * u;
      const tip = s.polar(head, dir + 0.54, half, 0.11 + 0.26 * wave(u));
      s.bend(
        head,
        s.polar(head, dir + 0.83, half * 0.61, 0.22),
        tip,
        j === 2 ? IVORY : JADE,
        EDGE,
        0.207,
        1.32 * heat,
        s.count(3, 1),
        0.21,
        0.33,
        j
      );
    }
    return;
  }
  edge(s, c, d, true);
  if (t < -0.045 || t > 0.67 || !d._tipOk) return;
  const a = d._hilt,
    b = c.pose.tip,
    k = gate(t, -0.045, -0.011) * (1 - gate(t, 0.035, 0.213));
  if (ok(a) && s.left) {
    const tip = s.mix(a, b, 0.78 + 0.17 * gate(t, -0.04, 0.109));
    const x = s.viewX * 0.49,
      z = s.viewZ * 0.49;
    s.line(s.off(tip, -x, 0.12, -z), s.off(tip, x, -0.12, z), IVORY, EDGE, 0.158, 1.74 * k, 0.062, 0.73 * k);
    if (s.left) s.dot(tip, STEEL, 0.281, k * 1.83, SHINE);
  }
  if (!c.hasPin) return;
  s.face(c.yaw2);
  // The dark draw damages a sector at the stop. Nothing connects his
  // starting point to his new position. A leaf caught at the tip opens,
  // hangs in the short silence and breaks off into the shadow.
  const p = c.pin.tip,
    u = gate(t, 0.018, 0.614),
    turn = out(t / 0.51);
  const root = s.at(p, -0.26 * turn, 0.61 * wave(u) - 1.12 * u * u, -0.27 * turn);
  const point = s.at(root, 0.28 + 0.94 * turn, 0.11 + 0.69 * cos(5 * u), -0.69 * turn);
  const k2 = wave(gate(t, 0, 0.61)),
    glint = gate(t, 0, 0.04) * (1 - gate(t, 0.22, 0.47));
  if (s.left)
    s.bend(root, s.at(root, 0.32, 0.95, -0.29), point, IVORY, EDGE, 0.298, 1.94 * glint, s.count(5, 2), 0.2, 0.51);
  if (s.left)
    s.bend(root, s.at(root, 0.81, -0.29, -0.37), point, JADE, EDGE, 0.279, 1.81 * k2, s.count(4, 2), 0.27, 0.31);
  for (let j = 0; j < s.count(6, 3) && s.left; j++) {
    const f = (t - 0.029 * j) / 0.508;
    slip(s, p, j % 2 ? -1 : 1, j + 14, f, 1.44, j && j !== 4 ? JADE : STEEL, j === 4 ? 1.66 : 1.21);
  }
}
function moon(s, c, d, e) {
  inhale(s, c, d, false);
  if (c.feint) return;
  const t = c.after;
  if (c.form && c.open > 0.22 && c.open < 0.91) {
    // A broken reflection under the bent knee. The rim draws into the
    // crouch as the hand closes. Leave the click blue and unobstructed.
    const u = gate(c.open, 0.22, 0.91),
      k = 1 - u;
    const a = s.flat(c.pose.hand, 0.13),
      b = s.at(a, 0.75 * k, 0.033, -0.16);
    const tip = s.at(a, 0.18 * k, 0, 1.59 * k);
    s.bend(b, s.at(a, 1.62 * k, 0.04, 0.85 * k), tip, IVORY, EDGE, 0.192, wave(u) * 1.16, s.count(5, 2), 0.33, 0.26);
    if (!s.low && s.left) s.bend(tip, s.at(a, 0.41 * k, 0.01, 0.72 * k), b, JADE, THREAD, 0.144, wave(u) * 0.99, 4);
  }
  edge(s, c, d, true);
  if (!c.hasPin || t > 0.68) return;
  s.face(c.yaw2);
  const q = e.shards.latest();
  const u = q.live && q.name === c.name ? q.age : t;
  const v = out(u / 0.351),
    w = gate(u, 0.022, 0.278);
  const low = s.flat(c.pin.base, 0.17, 0.13, 0.68),
    crest = c.pin.tip;
  // Blade, arc and reflection share two endpoints in space. The outer
  // edge is offset only to the open side, leaving room for the player.
  const knot = s.at(s.mix(low, crest, 0.55), 2.87 + 0.38 * v, 0.85, 0.72);
  const h = 1 - gate(u, 0.082, 0.332);
  if (h > 0.025 && s.left) {
    s.ribbon(crest, knot, low, 0.04 * w, 1 - 0.7 * w, IVORY, EDGE, 0.331, h * 1.86, s.count(9, 3), 0.16, 2);
    if (s.left && !s.low) {
      const inner = s.at(knot, -0.71, 0.07, -0.084);
      s.ribbon(crest, inner, low, 0.16 * w, 1 - 0.66 * w, JADE, EDGE, 0.249, h * 1.78, 6, 0.16, 5);
      s.line(crest, s.at(crest, 0.18, 0.36, -0.14), STEEL, SHINE, 0.275, h * 1.88, 0.04, h * 0.13);
    }
  }
  if (!s.left) return;
  if (u < 0.26) {
    const a = s.at(low, 0.89 * v, 0.013, -0.17);
    s.bend(low, s.at(low, 1.31 * v, 0.03, 0.66 * v), a, JADE, EDGE, 0.231, h * 1.72, s.count(3, 1));
  }
  for (let j = 0; j < s.count(7, 3) && s.left; j++) {
    const f = (u - 0.012 * j) / (0.336 + 0.177 * rand(j));
    if (f <= 0 || f >= 1) continue;
    const base = s.q(crest, knot, low, 0.18 + 0.115 * j);
    const k = rand(j + 62),
      tilt = 0.28 + 0.31 * k;
    const p = s.at(base, (0.25 + k * 0.74) * out(f), (0.45 + k) * wave(f) - f * f * (base.y + 0.2), -0.12 * wave(f));
    if (p.y <= 0.052) continue;
    const z = s.at(p, 0.12 - 0.26 * f, tilt * (f * 2 - 1), 0.14);
    s.line(p, z, j % 3 ? STEEL : JADE, EDGE, 0.185, 1.72 * wave(f), 0.044, 0.38 * wave(f), j);
    if (!s.low && s.left && j % 2 === 0) s.dot(p, IVORY, 0.183, 1.46 * wave(f), SHINE);
  }
}
function li(s, c, d, e) {
  inhale(s, c, d, true);
  if (c.feint) return;
  edge(s, c, d, true);
  const q = e.shards.latest(),
    t = q.age;
  if (!q.live || q.name !== c.name || t > 0.75) return;
  const a = q.p,
    b = q.to,
    h = 1 - gate(t, 0.061, 0.302);
  s.axis(b.x - a.x, b.z - a.z);
  if (h > 0.034 && s.left) {
    s.line(b, a, IVORY, EDGE, 0.193, 1.71 * h, 0.134, 0.82 * h);
    if (s.left) s.line(s.off(b, 0, 0.094), s.off(a, 0, 0.108), JADE, THREAD, 0.136, 1.21 * h, 0.075, 0.54 * h);
    // A glint returns along an already completed cut. Both ends stay
    // pinned even if the fighter turns before the fronds fall.
    const u = out(t / 0.286),
      m = s.mix(b, a, u);
    if (s.left) s.line(s.at(m, 0.15, 0.32), s.at(m, -0.15, -0.31), STEEL, SHINE, 0.217, 1.86 * h, 0.081, 0.87 * h);
    if (!s.low && s.left) s.line(m, s.mix(b, a, max(0, u - 0.14)), STEEL, EDGE, 0.188, 1.88 * h);
  }
  // At the near end a narrow jade edge separates first. Each half curls
  // away at its own speed and shows the warm underside as it turns over.
  const n = s.count(9, 5);
  for (let j = 0; j < n && s.left; j++) {
    const f = (j + 0.48) / n,
      w = (t - 0.014 - 0.113 * f) * 1.79;
    if (w <= 0 || w >= 1) continue;
    const k = rand(j + 33),
      p = s.mix(a, b, f),
      side = j % 2 ? -1 : 1;
    const r = s.at(p, side * (0.33 + k * 0.91) * out(w * 1.63), 0.23 * wave(w), -0.26 * w);
    slip(s, r, side, j + 31, w, 1.82, j % 3 ? JADE : IVORY, 1.61);
    if (!s.low && s.left) {
      const turn = cos(4.8 * w + 2 * k),
        crown = s.at(p, -side * (0.54 + k * 0.84) * out(w), 0.24 + 0.73 * wave(w) - w * w, 0.26);
      const point = s.at(crown, -side * 0.26, turn * 0.43, 0.69);
      s.bend(
        crown,
        s.at(crown, -side * 0.4, turn * 0.35, 0.13),
        point,
        turn > 0 ? STEEL : GOLD,
        EDGE,
        0.191,
        1.52 * wave(w),
        2,
        0.16,
        0.38,
        j
      );
    }
  }
}
export const measured = { lightless: dark, moonRise: moon, thousandLi: li };

export function cleanDraw(s, c, d) {
  if (c.feint) return;
  const t = c.after;
  if (c.form && c.u < 0.83) return;
  edge(s, c, d, true);
  if (t < -0.045 || t > 0.67 || !d._tipOk) return;
  const a = d._hilt,
    b = c.pose.tip,
    k = gate(t, -0.045, -0.011) * (1 - gate(t, 0.035, 0.213));
  if (ok(a) && s.left) {
    const tip = s.mix(a, b, 0.78 + 0.17 * gate(t, -0.04, 0.109));
    const x = s.viewX * 0.49,
      z = s.viewZ * 0.49;
    s.line(s.off(tip, -x, 0.12, -z), s.off(tip, x, -0.12, z), IVORY, EDGE, 0.158, 1.74 * k, 0.062, 0.73 * k);
    if (s.left) s.dot(tip, STEEL, 0.281, k * 1.83, SHINE);
  }
}
