// Round two. The closed hand's facets share positions across material seams.
// Work on the existing cut, after the usual curl. Leave the open hand,
// attachment, finger roots, thumb base and contact-side skin in place.
import { ease } from './phrases.js';
import { tips } from './relax.js';

export function handWeight(p) {
  const { state, anim, atk, flurry } = p;
  if (anim.toss?.eff || (Number.isFinite(anim.revToss) && anim.revToss < 1)) return 0;
  if (state === 'flurry' || state === 'plunge') {
    if (flurry?.art !== 'heavensplit' || !flurry.air) return 0;
    return state === 'plunge' ? 1 : ease(p.stateT / 0.015);
  }
  if (state === 'idle') {
    const f = anim.fidget;
    return f?.name === 'toss' && !f.cut ? ease((f.t - 1.75) / 0.11) * ease((2.64 - f.t) / 0.13) : 0;
  }
  if (!atk || (state !== 'attack' && state !== 'heavy')) return 0;
  const { name, windup, active, recovery } = atk.def;
  const clip = anim.atkAnim?.clip;
  const t = atk.t;
  const envelope = ease(t / 0.052) * ease((windup + active + recovery - t) / 0.083);
  if (state === 'heavy') {
    return name === 'db:thrust' && !p.rig.offHand.grip.visible ? envelope * ease((t - windup - active) / 0.053) : 0;
  }
  if (name === 'db:risingCut' && clip === 'fallingBackhand') return envelope;
  if (atk.rip || atk.exec) return 0;
  return (name === 'slam' && clip === 'heavyCrush') ||
    (name === 'risingCut' && clip === 'flatBackhand') ||
    (name === 'rollCut' && clip === 'rollCut')
    ? envelope
    : 0;
}

export function seatFingers(points, indices, left) {
  // Read all five connected sections in the same gloved-hand space.
  // The support hand's rest cut exchanges the two transverse axes.
  const local = points.slice();
  if (left)
    for (let i = 0; i < points.length; i += 3) {
      local[i] = points[i + 1];
      local[i + 1] = points[i];
    }
  const { count, fingers, root } = tips(local, indices);
  const centers = new Map();
  for (let i = 0; i < count; i++) {
    const id = root(i);
    if (!fingers[id]) continue;
    const z = local[3 * i + 2];
    const group = centers.get(id) || [z, z];
    group[0] = Math.min(group[0], z);
    group[1] = Math.max(group[1], z);
    centers.set(id, group);
  }
  if (centers.size !== 4) return false;
  for (let i = 0; i < count; i++) {
    const group = centers.get(root(i));
    if (!group) continue;
    const k = 3 * i,
      x = local[k],
      y = local[k + 1],
      z = local[k + 2];
    const mid = 0.5 * (group[0] + group[1]);
    const radius = Math.hypot(x, y),
      arc = Math.atan2(-y, -x);
    // Shorten the long fans between fingers. Seat the last joint in
    // succession, taking less travel under the thumb and at the pinkie.
    const w = ease((0.02 - y) / 0.037);
    const tip = ease((arc - 0.32) / 1.56);
    const curl = mid > 0.035 ? 0.11 : mid > 0 ? 0.435 : mid > -0.023 ? 0.278 : 0.135;
    const turn = w * tip * curl;
    const pressed = ease((radius - 0.027) / 0.013);
    const r = radius - w * (0.0038 + 0.0016 * tip) * pressed;
    points[k + (left ? 1 : 0)] = -r * Math.cos(arc + turn);
    points[k + (left ? 0 : 1)] = -r * Math.sin(arc + turn);
    const thickness = (z - mid) * (0.17 + 0.09 * tip);
    points[k + 2] = z + w * (thickness - 0.088 * (mid - 0.005));
  }
  return true;
}
