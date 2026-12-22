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
import { knuckles, crest, bite } from './terrestrial.js';
import { whiteHeart, jet } from './cinderwood.js';

import { whip, furrow } from './lash.js';
function jaws(s, c, d, kind, heat) {
  const long = kind === 'lungeBite' || kind === 'rearBite';
  if (kind === 'rearBite' && c.form && c.u < 0.82) {
    const a = gate(c.u, 0.22, 0.83);
    const src = d.rig.pt.neckBase ?? c.pose.spine;
    // The longer hold is voiced by a slow intake, not a premature snap.
    wick(s, src, c.pose.head, a, IRON, 0.28, 1.03, 0.39, FLAME);
    if (!s.low && a > 0.14) flakes(s, c.pose.tip, a, IRON, GRAIN, 6, 0.77, 0.39, 0.71, 0.91);
  }
  bite(s, c, d, heat, long);
  if (long && s.left && c.hasPin) footfall(s, c.pin.hand, c.after, IRON, 1.52, -1, 0.86);
}
function beat(s, c, d, e) {
  const b = c.beat;
  if (!b || c.after > 0.81) return;
  if (c.name === 'rearGuard') {
    furrow(s, c, d, e);
    if (!s.left) return;
  }
  const entry = c.act?.hits?.[b.hit],
    kind = entry?.spec?.kind ?? c.name;
  const t = c.after,
    hot = c.name === 'cinderRake',
    w = entry?.wi ?? b.wi ?? 0;
  switch (kind) {
    case 'bite':
    case 'lungeBite':
    case 'rearBite':
      jaws(s, c, d, kind, hot ? 2 : c.name === 'clawCombo' || kind === 'rearBite' ? 1 : 0);
      break;
    case 'swipe':
    case 'claw':
    case 'overhead':
    case 'emberRake':
      knuckles(s, c, d, b, hot ? 2 : c.name === 'swipe' || c.name === 'rendingFlurry' ? 1 : 0, kind === 'overhead');
      if (c.name === 'snapSwipe' || !s.left) break;
      if (hot && c.hasPin) {
        const toe = c.pin[w ? 'hand' : 'off'];
        if (kind === 'overhead') corona(s, c.pose[w ? 'hand' : 'off'], t / 0.64, FIRE, 1.35, 1.18);
        else if (toe.y < 1.68) heelDust(s, s.flat(toe), t, IRON, 1.41, 1.24);
      } else if (c.name === 'swipe' && c.hasPin) {
        const p = c.pin[w ? 'hand' : 'off'];
        if (p.y < 1.37) footfall(s, p, t, IVORY, 1.74, w ? -1 : 1, 1.03, CHIP);
      }
      break;
    case 'tailWhip':
    case 'tailSweep':
    case 'tailJab':
    case 'tail':
    case 'tailSlam':
      whip(s, c, d, kind, hot ? FIRE : c.name === 'tail' ? IVORY : c.name === 'pivotLash' ? GOLD : IRON);
      break;
    case 'wing':
    case 'wingSweep': {
      const push = kind === 'wing';
      crest(s, c, d, w, !push, false);
      if (!c.hasPin || !s.left || t > 0.36) break;
      const p = c.pin[w ? 'wing' : 'left'];
      s.face(c.yaw2 + (w ? -1 : 1) * (push ? 0.62 : 1.12));
      for (let j = 0; j < s.count(push ? 4 : 2, 2) && s.left; j++) {
        const a = s.flat(p, j * 0.39 - 0.61, 0.11 + 0.18 * j, -0.46);
        const b = s.at(a, j * 0.24 - 0.47, 0.29, j % 2 ? 2.77 : 2.09);
        wick(s, a, b, (t - 0.037 * j) / 0.233, j % 2 ? STEEL : IVORY, 0.228, push ? 1.23 : 0.92, 0.62, RUSH);
      }
      break;
    }
    case 'fireSnap':
      if (c.form) whiteHeart(s, c, d, c.u, 1.17);
      else if (e.jets.latest().live && e.jets.latest().age < 0.077) jet(s, c, e.jets.latest(), 0.85);
      break;
  }
}
export const keratin = {
  bite: beat,
  swipe: beat,
  clawCombo: beat,
  rendingFlurry: beat,
  hesitantMaw: beat,
  wingBuffet: beat,
  tailLash: beat,
  tail: beat,
  pivotLash: beat,
  rearGuard: beat,
  cinderRake: beat,
  snapSwipe: beat,
};
