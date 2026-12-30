// A glove is a short physical link, not a point on a handle. Constrain
// its direction at the attachment, then fit the fabric to the result.
// All vectors are expressed relative to the actor's upright root.
import { Vector3, Quaternion } from 'three';
const v = (...x) => new Vector3(...x),
  q = () => new Quaternion();
const origin = (a) => v().setFromMatrixPosition(a);
const Z = v(0, 0, 1),
  F = v(0.088047, 0.087236, -0.042221).normalize().negate();
function clamp(x, a, b) {
  return Math.max(a, Math.min(x, b));
}
function steer(a, b, r) {
  const turn = q().setFromUnitVectors(a, b);
  return a.clone().applyQuaternion(q().rotateTowards(turn, r)).normalize();
}
/** The way from the wrist to the fist, `c`, brought within what the glove, the hilt in it and the forearm allow. */
export function fitWrist(c, inlet, axis, fore, band, cap, most, times) {
  // Alternating projections onto two spherical caps and the grip band.
  // The chosen branch is pinned by the inlet even for a foreshortened grip.
  for (let i = 0; i < times; i++) {
    c.copy(steer(inlet, c, cap));
    const h = c.dot(axis);
    if (Math.abs(h) > band) {
      c.projectOnPlane(axis);
      if (c.lengthSq() < 0.00001) c.copy(inlet).projectOnPlane(axis);
      c.setLength(Math.sqrt(1 - band * band)).addScaledVector(axis, Math.sign(h) * band);
    }
    c.copy(steer(fore, c, most));
  }
  return c;
}
export function seatWrist(hand, slot, dir, fore, weight = 1, reach = 0) {
  if (weight <= 0) return;
  const axis = Z.clone().applyQuaternion(slot.clone().invert()).applyQuaternion(hand);
  const inlet = F.clone().applyQuaternion(hand);
  const c = dir.clone();
  const change = c.angleTo(inlet),
    dot = Math.abs(c.dot(axis));
  const band = 0.604 + 0.143 * reach,
    cap = 0.493 + 0.048 * reach;
  if (change < cap + 0.005 && dot < band + 0.005 && c.angleTo(fore) < 0.83) return;
  fitWrist(c, inlet, axis, fore, band, cap, 0.816, 3);
  const before = hand.clone();
  const att = steer(c, inlet, cap + 0.019);
  hand.premultiply(q().setFromUnitVectors(inlet, att));
  const now = Z.clone().applyQuaternion(slot.clone().invert()).applyQuaternion(hand);
  const guardBand = band + 0.036;
  if (Math.abs(now.dot(c)) > guardBand) {
    const normal = now.clone().projectOnPlane(c).normalize();
    const next = normal
      .multiplyScalar(Math.sqrt(1 - guardBand * guardBand))
      .addScaledVector(c, Math.sign(now.dot(c)) * guardBand);
    hand.premultiply(q().setFromUnitVectors(now, next));
  }
  hand.slerp(before, 1 - weight);
  dir.lerp(c, weight).normalize();
}
// Keep a continuous path past the jacket when one action is buffered
// during another. Slerping two safe end poses can pass through the chest.
// Test the grip, the supporting hand and the blade around the spine.
export function clearProp(h, starting, prop, was, dt, paired, active) {
  if (active <= 0) return v();
  const tail = origin(h.pelvis.solved),
    top = origin(h.chest.solved);
  const y = top.clone().sub(tail),
    span = y.length();
  if (span < 0.04) return v();
  y.divideScalar(span);
  const z = Z.clone();
  if (h.turned) z.applyAxisAngle(v(0, 1, 0), h.turned);
  z.projectOnPlane(y);
  const rolling = h.graph.inversion;
  if (rolling) return roomInTuck(h, starting, prop, was, dt);
  if (z.lengthSq() < 0.45) return v();
  z.normalize();
  const x = v().crossVectors(y, z);
  const shaft = Z.clone().applyQuaternion(prop);
  const move = was ? was.clone().multiplyScalar(Math.exp(-dt * 26.2)) : v();
  const temp = v(),
    d = v();
  const shift = h.right.glove.local.elements[14];
  const test = (t, r) => {
    d.copy(starting).add(move).addScaledVector(shaft, t).sub(tail);
    const height = d.dot(y);
    d.addScaledVector(y, -clamp(height, 0, span));
    const len = d.length();
    if (len >= r) return;
    // Keep the route through the forward half space until both wrists
    // have cleared. At the flank allow the original trailing rotation.
    const side = d.dot(x),
      front = d.dot(z);
    if (front < -0.055 && !paired && Math.abs(side) > 0.103) {
      move.addScaledVector(d, (r - len) / Math.max(len, 0.02));
      return;
    }
    const f = clamp(side / r, -1, 1);
    temp
      .copy(z)
      .addScaledVector(x, f * 0.86)
      .normalize();
    const projection = d.dot(temp);
    const gap = Math.sqrt(Math.max(0, projection * projection + r * r - len * len)) - projection;
    // (running across his facing, a foe locked on, the hand goes round his side: straight out of him, never through; fitRest)
    const across = h.across || 0;
    move.addScaledVector(temp, gap * (1 - across));
    if (across) move.addScaledVector(d, (across * (r - len)) / Math.max(len, 0.02));
  };
  for (const t of [0, -0.083, -0.165, 0.091, 0.187, 0.285, 0.393, 0.53, 0.73])
    test(
      t - shift,
      Math.abs(t) < 0.1 && paired ? 0.229 : t === 0 ? 0.228 : t < -0.16 && !paired ? 0.226 : t < 0 ? 0.192 : 0.174
    );
  // Check the lower end relative to the actual mount, including the
  // change of slot during a hand-off. Move the arm as a unit at rest.
  for (const { upper, lower, left } of h.feet) {
    const hip = origin(upper.solved),
      vector = origin(lower.solved).sub(hip),
      len = vector.length();
    vector.normalize();
    for (const t of [-0.165, -0.09, 0, 0.1]) {
      d.copy(starting)
        .add(move)
        .addScaledVector(shaft, t - shift)
        .sub(hip);
      const along = clamp(d.dot(vector), 0, len);
      d.addScaledVector(vector, -along);
      const radius = (t === 0 || (t < 0 && paired) ? 0.18 : 0.155) - (0.022 * along) / Math.max(0.05, len);
      const r = d.length();
      if (r < radius) {
        const outward = x.clone().multiplyScalar(left ? 1 : -1);
        const force = d
          .normalize()
          .addScaledVector(outward, paired ? 0.08 : 0.48)
          .normalize();
        move.addScaledVector(force, (radius - r) * 1.05);
      }
    }
  }
  if (paired) {
    // Check the final raised knee, including the wide cuff. The lower
    // glove cannot be pushed away from the grip independently. Move the
    // whole assembly slightly up and ahead in the narrowing pocket.
    for (const leg of h.feet) {
      const joint = origin(leg.lower.solved);
      const up = v(0, 1, 0).addScaledVector(z, 0.8).normalize();
      for (const t of [0, -0.123]) {
        const p = starting
          .clone()
          .add(move)
          .addScaledVector(shaft, t - shift);
        const d = p.sub(joint),
          r = 0.211;
        if (d.length() >= r + 0.021) continue;
        const normal = up.clone().addScaledVector(d, 1.06).normalize();
        const along = d.dot(normal);
        const plus = r * r - d.lengthSq();
        const force = Math.sqrt(Math.max(0, along * along + plus)) - along;
        if (plus >= 0 || along > 0)
          move.addScaledVector(normal, force > 0.029 ? force : force > -0.029 ? (force + 0.029) ** 2 / 0.116 : 0);
      }
    }
  }
  if (paired) {
    const off = origin(h.pair.hand.local).sub(origin(h.right.glove.local)).applyQuaternion(prop);
    const reach = starting.clone().add(move).add(off).sub(origin(h.left.upper.solved));
    const n = reach.length();
    if (n > 0.625) move.addScaledVector(reach, 0.625 / n - 1);
  }
  return move.clampLength(0, 0.302).multiplyScalar(active);
}

// The shins cross in projection while the camera stays upright. Use
// the actual lower links rather than an estimated world-up elbow pole.
function roomInTuck(h, point, turn, last, dt) {
  const move = last ? last.clone().multiplyScalar(Math.exp(-dt * 21)) : v();
  const shaft = Z.clone().applyQuaternion(turn);
  const near = v();
  for (const segment of [
    ['upper', 'lower'],
    ['lower', 'foot'],
  ]) {
    for (const leg of h.feet) {
      const a = origin(leg[segment[0]].solved),
        axis = origin(leg[segment[1]].solved).sub(a);
      const len = axis.length();
      axis.normalize();
      for (const t of [-0.17, -0.1, -0.045, 0]) {
        near.copy(point).addScaledVector(shaft, t).add(move).sub(a);
        near.addScaledVector(axis, -clamp(near.dot(axis), 0, len));
        const r = t > -0.09 ? 0.188 : 0.173;
        if (near.length() < r) {
          const side = point.x < 0 ? -1 : 1;
          const b = near.x * side;
          const gap = Math.sqrt(Math.max(0, b * b + r * r - near.lengthSq())) - b;
          move.x += side * gap;
        }
      }
    }
  }
  return move.clampLength(0, 0.245);
}
