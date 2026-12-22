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

import { obsidian, cutting } from './obsidian.js';

// Negative space between two strokes makes a darker, colder afterimage.
// The blade that moved first loses its outline before the second peaks.
function fold(s, c, t, h, side, part, height = 1) {
  if (!s.left || h < 0.051 || t < -0.25 || t > 0.33 || c.feint) return;
  const n = s.count(7, 2);
  for (let j = 0; j < min(c.n, n) && s.left; j++) {
    const f = c.past[j],
      v = (s.now - f.at) / 0.17;
    if (v > 1 || f.strike !== c.i) break;
    const p = f[part],
      a = s.at(p, side * (0.072 + 0.17 * v), -0.091, -0.052);
    const q = s.at(a, side * 0.11, -height * (0.19 + 0.19 * rand(j + 3)) * (1 - 0.38 * v), -0.14);
    s.line(a, q, side < 0 ? VOID : RED, RIFT, 0.141, h * (1.41 - v), 0.068, h * 0.13, j);
    if (s.tick && j === 3 && s.bits) s.bit(q, side * s.z, -0.86, -side * s.x, VOID, "'", 0.26, -3);
  }
}
function swallow(s, c, d, e) {
  const q = e.displaced.latest(),
    t = c.after;
  if (q.live && q.name === c.name && q.age < 0.348) {
    const u = q.age / 0.348,
      h = 1 - gate(u, 0.13, 1),
      side = c.i % 2 ? 1 : -1;
    const both = c.name === 'voidWaltz';
    const n = s.count(both ? 5 : 4, 2);
    for (let j = 0; j < n && s.left; j++) {
      const moving = j % 2,
        base = moving ? q.to : q.p;
      const rise = moving ? u : 1 - u;
      const yaw = q.yaw + side * (j * 1.84 + rise * 1.27);
      const r = 0.23 + rise * (both ? 0.79 : 0.58);
      const a = s.polar(base, yaw, r, 0.11);
      const b = s.polar(base, yaw + 0.43 * side, r * 0.68, 1.07 + rand(1 + j) * 0.86);
      const mid = s.polar(base, yaw + 0.34 * side, r * 0.34, 0.89);
      s.bend(b, mid, a, moving ? RED : VOID, RIFT, 0.19, h * (moving ? 1.34 : 0.86), s.count(4, 1), 0.34, 0.51, j);
    }
  }
  if (!c.feint) cutting(s, c, d, e, c.last ? 1.08 : 0.9);
  if (c.last && c.hasPin && t >= 0 && t < 0.41 && s.left) {
    const p = c.pin.tip,
      u = t / 0.41;
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const a = s.at(p, j * out(u) * 0.78, -0.31 + 0.54 * wave(u), -0.31);
      s.fork(p, a, j < 0 ? RED : VOID, 0.129, 1.31 * (1 - u), s.count(4, 1), 0.137, j + floor(t * 22), RIFT);
    }
  }
}
function first(s, c, d, e) {
  if (c.feint) {
    const k = wave(c.u);
    if (k > 0.09 && ok(d._hilt)) wick(s, c.pose.tip, d._hilt, c.u, DUSK, 0.136, k * 0.87, 0.26, EDGE);
    return;
  }
  const fall = c.name === 'skyfall',
    t = c.after;
  const h = gate(t, fall ? -0.33 : -0.116, -0.024) * (1 - gate(t, 0.036, 0.243));
  cutting(s, c, d, e, fall ? 1.17 : 0.91);
  if (fall) {
    if (t < 0.043) {
      const b = c.pose.base,
        u = c.u;
      for (let j = -1; j <= 1 && s.left; j += 2) {
        const x = s.at(b, j * 0.31, 0.59, -0.2);
        const y = s.at(x, j * (0.137 + 0.22 * u), 0.79 + 0.37 * u, -0.76 - 0.57 * u);
        s.bend(x, s.at(x, 0.12 * j, 0.25, -0.81), y, j < 0 ? RED : VOID, RUSH, 0.194, wave(u) * 1.31, s.count(4, 1));
      }
    }
    if (c.hasPin && t >= 0 && t < 0.49) {
      const p = s.flat(c.pin.tip);
      if (s.left) splitGround(s, p, t / 0.49, 1.57, s.count(4, 2), VOID, 0.92, 0.6, 0.28, RIFT, 0.69);
      if (s.left) spall(s, p, t, RED, CHIP, s.count(8, 3), 4.1, 2.66, 1.23, 17, 0.413, 1.09);
    }
  } else if (c.last && s.left) {
    fold(s, c, t, h, 1, 'tip');
    if (t < 0.131 && t > -0.12) whisk(s, c, 'tip', RED, h, '-', -3, 0.33);
  } else if (c.i > 1 && t < 0.073) fold(s, c, t, h * 0.83, -1, 'tip', 0.78);
}
function twin(s, c, d, e) {
  if (c.feint) return;
  const hit = c.b,
    left = hit.left || c.part === 'off';
  if (hit.release) return obsidian.parting(s, c, d, e);
  if (hit.ring && c.part === 'feet') return obsidian.vigilFall(s, c, d, e);
  const t = c.after,
    h = gate(t, -0.187, -0.039) * (1 - gate(t, 0.035, 0.194));
  const rush = c.name === 'wingedPursuit',
    wheel = c.name === 'pinwheel',
    gale = c.name === 'gale';
  const both = hit.zone?.kind === 'ring';
  if (both && s.left && d._ptsOk && ok(d._offHilt)) {
    // An offhand flash is drawn *only* on dual-contact spins. It mirrors
    // the actual second hilt, not an invented reflection of the main one.
    s.line(c.pose.off, d._offHilt, VOID, EDGE, 0.181, h * 1.54, 0.098, h * 0.42);
    follow(s, c, 'off', VOID, RIFT, 0.187, h * 1.38, 0.127, 0.18, 6);
  }
  cutting(s, c, d, e, rush ? 0.99 : gale ? 1.08 : 0.94);
  const part = left ? 'off' : 'tip',
    side = left ? -1 : 1;
  if (t > 0.34) return;
  if (wheel && hit.lift) {
    follow(s, c, 'foot', VOID, RIFT, 0.145, 1.21 * h, 0.151);
    follow(s, c, 'other', RED, RUSH, 0.13, h, 0.136);
  }
  if (rush && hit.dash && h > 0.15 && s.left) {
    const wing = left ? 'left' : 'wing';
    follow(s, c, wing, left ? VOID : RED, RUSH, 0.154, 1.17 * h, 0.159, 0.18, 6);
    whisk(s, c, part, left ? VOID : RED, h, "'", -8, 0.26);
  }
  if (!gale || hit.lift || both) fold(s, c, t, h, side, part, wheel ? 1.02 : rush ? 0.76 : 0.86);
  if (gale && both && t >= 0 && t < 0.264 && c.hasPin && s.left) {
    footfall(s, c.pin.base, t, VOID, 1.24, side, 0.86, RIFT);
  }
}
export function backEdge(s, c, d, weight = 1) {
  const t = c.after;
  if (c.feint || !d._ptsOk || !ok(d._backHilt) || !ok(d._backTip)) return;
  const h = weight * gate(t, -0.162, -0.034) * (1 - gate(t, 0.029, 0.181));
  if (h < 0.059 || !s.left) return;
  s.line(d._backTip, d._backHilt, VOID, EDGE, 0.187, h * 1.46, 0.115, h * 0.61);
  follow(s, c, 'rear', VOID, RIFT, 0.161, h * 1.24, 0.146, 0.18, 6);
  if (!s.low && s.left && h > 0.61) whisk(s, c, 'rear', RED, h, "'", -4);
}
function pole(s, c, d, e) {
  if (c.feint) return;
  const b = c.b;
  if (b.release) return obsidian.rift(s, c, d, e);
  if (b.ring && c.part === 'feet') return obsidian.vigilFall(s, c, d, e);
  const t = c.after,
    walk = c.name === 'walkingMountain',
    mill = c.name === 'mill',
    grind = c.name === 'grindingWheel';
  const spin = b.zone?.kind === 'ring';
  const weight = spin ? 1.15 : mill ? 0.88 : 0.99;
  backEdge(s, c, d, weight);
  cutting(s, c, d, e, spin ? 1.11 : 0.94);
  if (c.hasPin && t < 0.314 && s.left && (walk || mill)) {
    const p = c.pin.base,
      l = c.load.base.distanceTo(p);
    if (l > 0.23) {
      const side = c.i % 2 ? -1 : 1;
      s.face(c.yaw2);
      footfall(s, p, t, walk ? IRON : VOID, walk ? 1.43 : 0.96, side, walk ? 1.09 : 0.92, CHIP);
    }
  }
  if (t > 0.228 || t < -0.164) return;
  const h = gate(t, -0.134, -0.041) * (1 - gate(t, 0.047, 0.19));
  if (spin && s.left) fold(s, c, t, h, -1, 'rear', grind ? 1.16 : 0.74);
  if (grind && c.last && s.left) {
    s.fork(c.pose.tip, d._hilt, RED, 0.158, h * 1.19, s.count(5, 2), 0.134, floor(t * 21));
  } else if (!mill && !walk && !grind && b.lift && s.left) {
    follow(s, c, 'foot', RED, THREAD, 0.174, h * 1.32, 0.172, 0.21);
  }
}
export function guardLight(s, c, d, k) {
  if (!s.left || k < 0.06 || !d._ptsOk || d.phase !== 4) return;
  const transform = d.rig.sword.matrixWorld;
  const a = s.pt(-0.22, 0, 0.162).applyMatrix4(transform);
  const b = s.pt(0.22, 0, 0.162).applyMatrix4(transform);
  s.line(a, b, RED, EDGE, 0.174, k * 1.58, 0.158, k * 1.34);
  if (k > 0.64 && s.bits) s.bit(c.i % 2 ? a : b, 0, 1.35, 0.21, IVORY, '*', 0.163, -4);
}
function verdict(s, c, d, e) {
  if (c.feint) return;
  const t = c.after,
    v = c.name === 'voidWaltz';
  const h = gate(t, -0.186, -0.031) * (1 - gate(t, 0.036, 0.239));
  if (v) swallow(s, c, d, e);
  else cutting(s, c, d, e, c.last ? 1.21 : 0.98);
  guardLight(s, c, d, h);
  if (!s.left || h < 0.07) return;
  if (c.last) {
    const p = c.pose.tip;
    s.fork(p, c.pose.inner, IVORY, 0.13, h * 1.47, s.count(6, 2), 0.11, floor(18 * t));
    fold(s, c, t, h, c.i % 2 ? 1 : -1, 'tip', 1.18);
  } else if (!v && c.i % 2) {
    fold(s, c, t, h, -1, 'tip', 0.91);
  }
}
export const aphelion = {
  skyfall: first,
  veiledHand: first,
  hollowStep: swallow,
  tempest: twin,
  gale: twin,
  pinwheel: twin,
  wingedPursuit: twin,
  cyclone: pole,
  mill: pole,
  walkingMountain: pole,
  grindingWheel: pole,
  judgment: verdict,
  voidWaltz: verdict,
};
