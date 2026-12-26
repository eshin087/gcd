import { sprintForm } from './sprintForm.js';
// Final presentation constraints for the original performance. Inputs are
// the actual action and the current solved graph. No capture indices.
import { Matrix4, Quaternion, Vector3 } from 'three';

import { carrySole, fitKnee } from './footing.js';
import { seatWrist, clearProp } from './handClearance.js';
import { runFlow } from '../runFlow.js';
const v = (...x) => new Vector3(...x),
  q = () => new Quaternion(),
  m = () => new Matrix4();
const unit = v(1, 1, 1),
  z = v(0, 0, 1),
  down = v(0, -1, 0);
const at = (a) => v().setFromMatrixPosition(a);
const rot = (a) => q().setFromRotationMatrix(a).normalize();
const mix = (a, b, w) => a + (b - a) * w;
const ease = (x) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};
const turn = (a, b, r) => (a ? a.clone().rotateTowards(b, r) : b.clone());
const rightEdge = v(-0.060243, -0.215106, -0.007788),
  leftEdge = v(-0.00723, -0.259501, 0.006546);
const rightHeel = v(0.088047, 0.087236, -0.042221).normalize(),
  leftHeel = v(0.087236, 0.088047, -0.042221).normalize();

function actor(frame, parent, position, orientation) {
  frame.solved.compose(position, orientation, unit);
  frame.relative(parent);
}
function base(frame, parent) {
  frame.solved.multiplyMatrices(parent.solved, frame.local);
}
function offset(point, center, limit) {
  return point.sub(center).clampLength(0, limit).add(center);
}
function steer(dir, goal, radians) {
  const arc = q().setFromUnitVectors(dir, goal);
  return dir.clone().applyQuaternion(q().rotateTowards(arc, radians)).normalize();
}
function wrist(h, left, orientation, toward, amount) {
  const palm = left ? h.grip.left : h.grip.right;
  const inlet = left ? leftHeel : rightHeel;
  const local = toward.clone().applyQuaternion(orientation.clone().invert());
  if (palm.rest.lengthSq() < 1e-6) palm.rest.copy(inlet).multiplyScalar(left ? 0.131 : 0.104);
  palm.active = true;
  palm.authored = Math.max(palm.authored || 0, amount);
  palm.weight = Math.max(palm.weight, amount);
  palm.offset.multiplyScalar(1 - amount);
  palm.shift.multiplyScalar(1 - amount);
  palm.flex.slerp(q().setFromUnitVectors(inlet, local), amount);
  palm.cB.lerp(local.multiplyScalar(left ? 0.116 : 0.104), amount);
  if (!left) {
    const fill = h.graph.wrist;
    palm.lining ??= Object.assign(Object.create(fill), { cB: palm.cB, nB: v(), uB: v(), vB: v() });
    for (const k of ['nB', 'uB', 'vB']) palm.lining[k].copy(fill[k]).applyQuaternion(palm.flex);
  }
}

// The glove's raw orientation and the forearm are on separate branches.
// Bring both along the same short arc. The scanned cuff, not the grip
// origin, defines the distal link. Preserve the actual slide on grip Z.
// Project an elbow or a supporting wrist out of the coat on the same
// side of the rib cage as the shoulder. Keep the existing bone length.
function clearPoint(h, point, left, target) {
  const shoulder = at((left ? h.left : h.right).upper.solved);
  const y = at(h.chest.solved),
    start = at(h.pelvis.solved);
  const axis = y.clone().sub(start),
    span = axis.length();
  axis.normalize();
  const d = point.clone().sub(start);
  d.addScaledVector(axis, -Math.max(0, Math.min(span, d.dot(axis))));
  const delta = target - d.length();
  if (delta <= 0) return false;
  const side = shoulder.sub(y).projectOnPlane(axis).normalize();
  const n = d.normalize().addScaledVector(side, 0.47).normalize();
  point.addScaledVector(n, delta * 1.05);
  return true;
}
// Carry the elbow plane into the wrist by the shortest rotation from the
// upper arm. Even folded or foreshortened views have a defined reference.
// The material frame around the prop can then turn independently of the glove.
function palmBand(upper, fore, hand, slot, dir, prior, dt, weight) {
  const aim = down.clone().applyQuaternion(upper);
  const x = v(1, 0, 0).applyQuaternion(upper).applyQuaternion(q().setFromUnitVectors(aim, fore));
  const tangent = fore.clone().cross(x).normalize();
  const prop = hand.clone().multiply(slot.clone().invert());
  const b = z.clone().applyQuaternion(prop);
  const inlet = rightHeel.clone().negate().applyQuaternion(hand);
  const face = inlet.clone().projectOnPlane(b);
  if (face.lengthSq() < 0.0001 || b.dot(fore) < -0.94) return prior;
  face.normalize();
  const curl = face.clone().negate().applyQuaternion(q().setFromUnitVectors(b, fore));
  const raw = Math.atan2(curl.dot(x), curl.dot(tangent));
  // Downweight a reversed pole continuously through +/- pi. History selects the
  // same solution during partial returns, delayed strings and fresh starts.
  const near = 1 - ease((Math.abs(raw) - 1.66) / 1.48);
  const target = Math.max(-1.76, Math.min(1.58, raw * near));
  const ux = x.dot(b),
    uz = tangent.dot(b),
    uy = b.dot(fore);
  const previous = prior?.angle ?? target;
  const velocity = prior?.rate ?? 0;
  const max = dt * 16;
  const hold = prior?.visible;
  let facing = previous;
  if (hold) {
    const from = z.clone().applyQuaternion(hold);
    const move = q().setFromUnitVectors(from, b);
    const heel = rightHeel
      .clone()
      .negate()
      .applyQuaternion(hold)
      .projectOnPlane(from)
      .normalize()
      .applyQuaternion(move);
    const axis = heel.negate().applyQuaternion(q().setFromUnitVectors(b, fore));
    facing = Math.atan2(axis.dot(x), axis.dot(tangent));
    facing += Math.PI * 2 * Math.round((previous - facing) / (2 * Math.PI));
  }
  const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  const speed = dt * 18;
  const predict = previous + velocity * dt * 0.67;
  const test = (theta) => {
    const val = 0.324 * uy + 0.946 * (Math.sin(theta) * ux + Math.cos(theta) * uz);
    const delta = wrap(theta - facing);
    return (
      0.82 * (theta - target) ** 2 +
      1.12 * delta * delta +
      6 * Math.max(0, Math.abs(theta - previous) - max) ** 2 +
      62 * Math.max(0, Math.abs(delta) - speed) ** 2 +
      0.43 * (theta - predict) ** 2 +
      0.16 * (theta - previous) ** 2 +
      13 * Math.max(0, 0.46 - val) ** 2 +
      135 * Math.max(0, 0.265 - val) ** 2
    );
  };
  let best = previous,
    score = Infinity;
  const lo = Math.max(-1.82, previous - max * 1.45),
    hi = Math.min(1.64, previous + max * 1.45);
  for (let i = 0; i <= 48; i++) {
    const a = lo + ((hi - lo) * i) / 48,
      k = test(a);
    if (k < score) {
      score = k;
      best = a;
    }
  }
  const excess = best - previous;
  const wished = previous + excess;
  const spin = raw - wished;
  const strength = ease(weight);
  // Rebuild the visible palm and keep the previous metal cross-section.
  hand.premultiply(q().setFromAxisAngle(b, spin * strength)).normalize();
  slot.copy(prop).invert().multiply(hand);
  const next = rightHeel.clone().negate().applyQuaternion(hand);
  const straight = fore.clone().lerp(next, 0.6).normalize();
  const lock = 0.61 * ease(inlet.angleTo(next) / 1.0);
  dir.lerp(straight, lock * strength).normalize();
  return { visible: hand.clone(), angle: wished, rate: excess / Math.max(0.001, dt) };
}

function armed(h, last, dt, w, run, relax, rise) {
  const a = h.right,
    slot = a.glove,
    mount = h.entry.mount;
  const start = at(a.upper.solved),
    raw = mount.solved.clone().multiply(slot.local);
  const rawEnd = rightEdge.clone().applyMatrix4(a.lower.solved);
  const upper = turn(last?.upper, rot(a.upper.solved), dt * 23);
  const lower = turn(last?.lower, rot(a.lower.solved), dt * 26);
  const elbow = a.lower.node.position.clone().applyQuaternion(upper).add(start);
  if (w > 0.1 && clearPoint(h, elbow, false, 0.202)) {
    const aim = elbow.clone().sub(start).normalize();
    align(upper, down, aim);
    elbow.copy(start).addScaledVector(aim, a.lower.node.position.length());
  }
  actor(a.upper, h.chest, start, upper);
  actor(a.lower, a.upper, elbow, lower);
  const end = rightEdge.clone().applyMatrix4(a.lower.solved);
  const fore = end.clone().sub(elbow).normalize();
  const hand = turn(last?.hand, rot(raw), dt * 27);
  const target = at(raw).sub(rawEnd);
  if (target.lengthSq() < 1e-7) target.copy(fore);
  const distance = mix(target.length(), 0.116, w);
  let dir = target.normalize();
  if (last) dir = steer(last.dir, dir, dt * 28);
  // Keep the visible heel inside a bend cone, even on the first
  // recovery sample. A turning glove must not pull the cuff backwards.
  dir = steer(fore, dir, mix(Math.PI, 0.91, w));
  const slotQ = rot(slot.local);
  if (h.pair.hand.node.visible) {
    // During a reversal the forward glove has to pass beneath the
    // supporting forearm. Guide by the shared prop axis in actor space.
    const a = z.clone().applyQuaternion(slotQ.clone().invert()).applyQuaternion(hand);
    const across = ease((a.x - 0.49) / 0.414) * ease((0.78 - a.y) / 0.29);
    if (across > 0.001 && a.y > -0.4) {
      const ideal = v(a.x, 0, a.z).setLength(0.917).setY(-0.399).normalize();
      hand.premultiply(q().slerp(q().setFromUnitVectors(a, ideal), across));
    }
  }
  seatWrist(hand, slotQ, dir, fore, w);
  let prop = hand.clone().multiply(slotQ.clone().invert());
  const center = end.clone().addScaledVector(dir, distance);
  const shift = clearProp(h, center, prop, last?.shift, dt, h.pair.hand.node.visible, w);
  let bend;
  if (shift.lengthSq() > 0.000002) {
    end.add(shift);
    bend = hinge(start, end, elbow, a.lower.node.position.length(), rightEdge.length(), last?.bend, dt);
    fore.copy(end).sub(elbow).normalize();
    align(upper, down, elbow.clone().sub(start).normalize());
    align(lower, rightEdge, fore);
    actor(a.upper, h.chest, start, upper);
    actor(a.lower, a.upper, elbow, lower);
    seatWrist(hand, slotQ, dir, fore, w);
    prop = hand.clone().multiply(slotQ.clone().invert());
  }
  const control = hand.clone(),
    rawDir = dir.clone(),
    carry = lower.clone();
  const roll = last && w > 0 ? palmBand(upper, fore, hand, slotQ, dir, last.roll, dt, w) : null;
  if (roll) {
    // Share wrist deflection with the forearm. Aiming the entire wrist
    // with the prop can put the cuff at its limit for a complete gesture.
    const u = rightHeel.clone().negate().applyQuaternion(hand);
    const shiftAngle = w * Math.max(0, u.angleTo(fore) - 0.859);
    if (shiftAngle > 0.0001) {
      const across = steer(fore, u, Math.min(0.172, shiftAngle * 0.401));
      align(lower, rightEdge, across);
      fore.copy(across);
      actor(a.lower, a.upper, elbow, lower);
      end.copy(rightEdge).applyMatrix4(a.lower.solved);
      const h2 = steer(u, fore, Math.min(0.296, shiftAngle * 0.535));
      hand.premultiply(q().setFromUnitVectors(u, h2));
      const normal = fore.clone().lerp(h2, 0.63).normalize();
      dir.lerp(normal, Math.min(1, 0.286 + 2.74 * shiftAngle)).normalize();
    }
    if (last.roll?.visible) hand.copy(last.roll.visible.clone().rotateTowards(hand, dt * 28));
    seatWrist(hand, slotQ, dir, fore, w);
    prop = hand.clone().multiply(slotQ.clone().invert());
    roll.visible.copy(hand);
    const loc = at(slot.local);
    slot.local.compose(loc, slotQ, unit);
  }
  // Around a shared grip, the heel of the lead glove has thickness.
  // Let the rear palm turn on its own axis to keep its thumb web out
  // of the other sleeve during a compressed gather into release.
  if (h.pair.hand.node.visible && h.performance.stride?.token[0] === 'C') {
    const local = elbow.clone().sub(end).addScaledVector(dir, -distance).applyQuaternion(hand.clone().invert());
    const theta = Math.atan2(local.y, local.x);
    const gain = ease((theta - 0.79) / 0.46) * ease((2.38 - theta) / 0.51) * ease((local.z + 0.205) / 0.161);
    if (gain > 0) {
      const twist = q().setFromAxisAngle(z, 0.418 * gain);
      slotQ.multiply(twist);
      hand.multiply(twist);
      slot.local.compose(at(slot.local), slotQ, unit);
    }
  }
  // Use the visible inlet in every pose. A canned post-animation direction
  // persisted at the wrist limit during the gather, rest and sprint.
  const flexAxis = rightHeel.clone().negate().applyQuaternion(hand);
  const goal = fore.clone().lerp(flexAxis, 0.606).normalize();
  const revision = steer(fore, goal, 0.607);
  const shaft = z.clone().applyQuaternion(prop);
  const axial = revision.dot(shaft);
  if (Math.abs(axial) > 0.612) {
    revision
      .projectOnPlane(shaft)
      .setLength(0.790857)
      .addScaledVector(shaft, Math.sign(axial) * 0.612);
  }
  if (flexAxis.angleTo(revision) > 0.472) revision.copy(steer(flexAxis, revision, 0.472));
  // When the arm has nearly unwound under the fixed grip, share the
  // remaining bend with the forearm. Preserve bone lengths and wrist seam.
  const relief = Math.min(0.21, Math.max(0, fore.angleTo(revision) - 0.648));
  if (relief > 1e-5) {
    const ideal = steer(fore, revision, relief);
    align(lower, rightEdge, ideal);
    fore.copy(ideal);
    actor(a.lower, a.upper, elbow, lower);
    end.copy(rightEdge).applyMatrix4(a.lower.solved);
  }
  dir.copy(revision.normalize());
  if (h.pair.hand.node.visible) {
    // Include both ends of the shared hold before the final two-link solve.
    // During a rapid turn of the rear hand the other socket can fall just
    // outside the off arm's reach even with both wrists individually seated.
    const travel = at(h.pair.hand.local).sub(at(slot.local)).applyQuaternion(prop);
    const support = at(h.left.upper.solved);
    const line = end.clone().addScaledVector(dir, distance).add(travel).sub(support);
    const span = h.left.lower.node.position.length() + leftEdge.length() + 0.116;
    // At full extension the wrist of the supporting hand can aim back
    // through the other glove. Reserve space for flexion as the two
    // hands line up with the shoulder on a charged release.
    const loaded = h.performance.stride?.token[0] === 'C';
    const fold = loaded ? ease((line.dot(shaft) / Math.max(0.001, line.length()) - 0.57) / 0.31) : 0;
    const excess = line.length() - (span - 0.015 - 0.043 * fold);
    if (excess > -0.006) {
      const move = excess > 0.006 ? excess : (excess + 0.006) ** 2 / 0.024;
      end.addScaledVector(line.normalize(), -move);
      bend = hinge(start, end, elbow, a.lower.node.position.length(), rightEdge.length(), last?.bend, dt);
      fore.copy(end).sub(elbow).normalize();
      align(upper, down, elbow.clone().sub(start).normalize());
      align(lower, rightEdge, fore);
      actor(a.upper, h.chest, start, upper);
      actor(a.lower, a.upper, elbow, lower);
    }
  }
  // A straight arm has no reliable cross-product pole. Keep a small
  // signed flexion component rather than crossing the straight-arm limit.
  if (!h.pair.hand.node.visible) {
    const axis = down.clone().applyQuaternion(upper);
    const plane = z.clone().applyQuaternion(upper);
    const flex = Math.atan2(plane.dot(fore), axis.dot(fore));
    const excess = 0.07 - flex;
    // Carry the hinge through a near-straight reversal. Crossing
    // the incoming threshold abruptly can add a full flexion in a
    // single display step while the hand itself turns smoothly.
    const blend = ease((flex + 0.74) / 0.55);
    if (excess > -0.055 && blend > 0) {
      const angle = blend * (excess > 0.055 ? excess : (excess + 0.055) ** 2 / 0.22);
      fore.applyAxisAngle(v(-1, 0, 0).applyQuaternion(upper), angle);
      align(lower, rightEdge, fore);
      actor(a.lower, a.upper, elbow, lower);
      end.copy(rightEdge).applyMatrix4(a.lower.solved);
    }
  }
  // The running-light arc used to turn the elbow through the chest on
  // the return. Use the continuous two-link fit of that same original
  // sweep, preserving its timing, boot contacts and two live shoulders.
  const previousUpper = upper.clone();
  if (run != null && run > 0 && run < sprintForm.length - 1) {
    const s = Math.floor(run),
      alpha = run - s;
    const a0 = sprintForm[s],
      a1 = sprintForm[s + 1],
      frame = rot(h.chest.solved);
    const pose = (j) =>
      q().fromArray(a0, j).normalize().slerp(q().fromArray(a1, j).normalize(), alpha).premultiply(frame);
    const blend = ease(run / 5.4) * ease((46 - run) / 5.8);
    upper.slerp(pose(0), blend);
    lower.slerp(pose(4), blend);
    hand.slerp(pose(8), blend);
    const line = v().fromArray(a0, 12).lerp(v().fromArray(a1, 12), alpha).normalize().applyQuaternion(frame);
    dir.lerp(line, blend).normalize();
    elbow.copy(a.lower.node.position).applyQuaternion(upper).add(start);
    actor(a.upper, h.chest, start, upper);
    actor(a.lower, a.upper, elbow, lower);
    end.copy(rightEdge).applyMatrix4(a.lower.solved);
    fore.copy(end).sub(elbow).normalize();
    const axis = z.clone().applyQuaternion(prop);
    const goal = z.clone().applyQuaternion(hand);
    prop.premultiply(q().setFromUnitVectors(axis, goal));
    slotQ.copy(prop).invert().multiply(hand);
    const location = at(slot.local);
    slot.local.compose(location, slotQ, unit);
  }
  // The existing light -> heavy continuation has a long high finish.
  // Its original single-arm pole can turn the supporting shoulder and
  // the blade through one another. Follow the upward momentum outside
  // the hood. Solve the second hand only after this pose is complete.
  if (rise) {
    const t = rise.t - rise.def.windup,
      until = rise.def.active + rise.def.recovery - t;
    const gain = ease((t + 0.012) / 0.129) * ease((until - 0.03) / 0.163);
    if (gain > 0) {
      const tail = ease((t - 0.128) / 0.277);
      const arm = v(-0.48 - 0.16 * tail, -0.2 - 0.25 * tail, 0.88).normalize();
      const joint = v(0.33 + 0.18 * tail, 0.507 - 0.214 * tail, 0.82).normalize();
      const axis = v(0.388 - 0.68 * tail, 0.86 - 0.24 * tail, 0.29 + 0.43 * tail).normalize();
      const towards = joint.clone().projectOnPlane(axis).normalize();
      const inlet = towards.multiplyScalar(0.949).addScaledVector(axis, -rightHeel.z).normalize();
      const lift = align(upper.clone(), down, arm);
      const arc = align(lower.clone(), rightEdge, joint);
      upper.slerp(lift, gain);
      lower.slerp(arc, gain);
      elbow.copy(a.lower.node.position).applyQuaternion(upper).add(start);
      actor(a.upper, h.chest, start, upper);
      actor(a.lower, a.upper, elbow, lower);
      end.copy(rightEdge).applyMatrix4(a.lower.solved);
      fore.copy(end).sub(elbow).normalize();
      const desired = align(hand.clone(), z, axis);
      const palm = rightHeel.clone().negate().applyQuaternion(desired).projectOnPlane(axis).normalize();
      desired.premultiply(q().setFromUnitVectors(palm, inlet.clone().projectOnPlane(axis).normalize()));
      hand.slerp(desired, gain);
      dir.lerp(inlet.clone().lerp(joint, 0.42), gain).normalize();
      seatWrist(hand, slotQ, dir, fore, 1);
      prop.copy(hand).multiply(slotQ.clone().invert());
    }
  }
  // Dampen a pressure change through the whole chain once both hands
  // are clear. Blending the palm alone would stretch the cuff. Preserve
  // both link lengths and the mount-to-glove transform on each update.
  let rest;
  if (relax != null && !h.pair.hand.node.visible && run == null) {
    const history = last?.rest,
      share = 1 - Math.exp(-dt * (25 + 98 * ease((relax - 0.55) / 0.45)));
    if (history) {
      upper.copy(history.upper.clone().slerp(upper, share));
      lower.copy(history.lower.clone().slerp(lower, share));
      prop.copy(history.prop.clone().slerp(prop, share));
      // Preserve the single axial degree of freedom of the glove.
      // Independent world-space smoothing can roll its fingers inside.
      slotQ.copy(history.slot.clone().slerp(slotQ, share));
      hand.copy(prop).multiply(slotQ);
      dir.copy(history.dir.clone().lerp(dir, share).normalize());
      slot.local.compose(at(slot.local), slotQ, unit);
      elbow.copy(a.lower.node.position).applyQuaternion(upper).add(start);
      actor(a.upper, h.chest, start, upper);
      actor(a.lower, a.upper, elbow, lower);
      end.copy(rightEdge).applyMatrix4(a.lower.solved);
    }
    rest = { upper: upper.clone(), lower: lower.clone(), prop: prop.clone(), slot: slotQ.clone(), dir: dir.clone() };
  }
  const origin = end.addScaledVector(dir, distance);
  origin.sub(at(slot.local).applyQuaternion(prop));
  actor(mount, h.body, origin, prop);
  base(slot, mount);
  wrist(h, false, hand, dir.clone().negate(), w);
  return { rest, upper: previousUpper, lower: carry, hand: control, dir: rawDir, shift, bend, roll };
}

// Measure and transport the elbow plane while the two inlets share the
// prop. The forearm rotation maps the actual asymmetric rim to the inlet.
function align(orientation, local, axis) {
  const old = local.clone().normalize().applyQuaternion(orientation);
  return orientation.premultiply(q().setFromUnitVectors(old, axis));
}
function hinge(start, end, mid, a, b, old, dt, boot, tumbling) {
  const line = end.clone().sub(start);
  const d = Math.min(a + b - 0.001, Math.max(Math.abs(a - b) + 0.002, line.length()));
  if (line.lengthSq() < 1e-9) line.copy(down);
  line.normalize();
  const pole = mid.clone().sub(start).projectOnPlane(line);
  if (pole.lengthSq() < 1e-7) pole.set(1, 0, 0.4).projectOnPlane(line);
  pole.normalize();
  if (boot) pole.copy(fitKnee(line, pole, v(1, 0, 0).applyQuaternion(boot), old, dt, tumbling));
  else if (old) {
    const carried = old.pole.clone().applyQuaternion(q().setFromUnitVectors(old.line, line));
    const angle = Math.atan2(carried.clone().cross(pole).dot(line), carried.dot(pole));
    pole.copy(carried).applyAxisAngle(line, Math.max(-dt * 20, Math.min(dt * 20, angle)));
  }
  const along = 0.5 * (d + (a * a - b * b) / d);
  mid
    .copy(start)
    .addScaledVector(line, along)
    .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)));
  end.copy(start).addScaledVector(line, d);
  return { line, pole };
}

// The visible wrist needs room to pass the collar on the belt before
// the constraint closes. The projection follows the moving pelvis.
function height(points, orientation) {
  if (!points?.length) return 0.07;
  const e = m().makeRotationFromQuaternion(orientation).elements;
  let y = -Infinity;
  for (let j = 0; j < points.length; j += 3)
    y = Math.max(y, -e[1] * points[j] - e[5] * points[j + 1] - e[9] * points[j + 2]);
  return y;
}
function step(h, p, leg, last, dt, load, root, inv, tumbling, release = 0) {
  const { upper, lower, foot, left, a, b } = leg;
  const sole = p.anim.tripoFeet?.soles?.[left ? 1 : 0];
  const points = sole?.length ? sole : leg.skin;
  const hip = at(upper.solved),
    knee = at(lower.solved),
    ankle = at(foot.solved);
  const raw = rot(foot.solved),
    clearance = ankle.y - height(points, raw);
  // A low stance sometimes drives the knee over a flat boot. Allow
  // the heel to lift about the toe before the sides of the shin and
  // boot fold into one another. Keep the raw yaw and lateral roll.
  const shank = knee.clone().sub(ankle).normalize().applyQuaternion(raw.clone().invert());
  const incline = Math.atan2(shank.y, shank.z);
  const near = Math.max(!left ? load : 0, ease((0.18 - clearance) / 0.13));
  const ankleFlex = near * ease((shank.z - 0.38) / 0.39) * Math.max(0, Math.min(0.64, 0.87 - incline));
  if (ankleFlex > 0) raw.multiply(q().setFromAxisAngle(v(1, 0, 0), ankleFlex));
  const orientation = turn(last?.orientation, raw, dt * (tumbling ? 34 : 21));
  const bottom = height(points, orientation);
  // The rear boot in the charged lunge must land after the dash. As
  // the pelvis rises keep the toe down until the step back under it.
  if (!left && load > 0) {
    ankle.y = mix(ankle.y, bottom, load);
    const planar = Math.hypot(ankle.x - hip.x, ankle.z - hip.z);
    const room = Math.sqrt(Math.max(0, (a + b - 0.009) ** 2 - (ankle.y - hip.y) ** 2));
    if (planar > room) {
      ankle.x = hip.x + ((ankle.x - hip.x) * room) / planar;
      ankle.z = hip.z + ((ankle.z - hip.z) * room) / planar;
    }
  } else ankle.y = bottom + Math.max(0, clearance);
  if (last) {
    const rate = tumbling ? 16 : load > 0 ? 8.6 : 11;
    offset(ankle, last.ankle, rate * dt);
    ankle.y = Math.max(bottom, ankle.y);
  }
  // Lock a true material point through short weight transfers. Release
  // it if the authored step or a turn takes the mark out of reach.
  let mark;
  if (!tumbling && ankle.y - bottom < 0.009 && points?.length) {
    const first = last?.mark;
    let vertex = first?.vertex;
    if (!vertex) {
      let low = Infinity;
      const scan = v();
      for (let j = 0; j < points.length; j += 3) {
        const y = scan.fromArray(points, j).applyQuaternion(orientation).y;
        if (y < low) {
          low = y;
          vertex = v().fromArray(points, j);
        }
      }
    }
    const toe = vertex.clone().applyQuaternion(orientation);
    const world = toe.clone().add(ankle).applyMatrix4(root);
    if (first && first.world.distanceTo(world) < 0.048) {
      const desired = first.world.clone().applyMatrix4(inv).sub(toe).setY(bottom);
      if (desired.distanceTo(hip) < a + b - 0.002) {
        // Hand off the few residual centimetres under the boot as
        // contact relaxes. A hard release when the clip expires would
        // move the shoe in a single idle frame.
        ankle.lerp(desired, 1 - release);
        mark = first;
      }
    }
    mark ??= { vertex, world };
  }
  const reach = a + b - 0.0005;
  const radius = Math.sqrt(Math.max(0, reach * reach - (hip.y - ankle.y) ** 2));
  const xz = ankle.clone().sub(hip).setY(0);
  if (xz.length() > radius) {
    xz.setLength(radius);
    ankle.x = hip.x + xz.x;
    ankle.z = hip.z + xz.z;
    ankle.y = Math.max(ankle.y, hip.y - reach);
    mark = null;
  }
  if (tumbling && p.stateT < 0.15) {
    const push = ease((hip.z - ankle.z - 0.414) / 0.154);
    ankle.y = Math.max(ankle.y, bottom + 0.03 * push);
  }
  const carry =
    tumbling || !points?.length
      ? null
      : carrySole(last?.carry, points, m().makeRotationFromQuaternion(orientation), ankle, bottom, root, dt);
  const bend = hinge(hip, ankle, knee, a, b, tumbling ? null : last?.bend, dt, orientation, tumbling);
  const up = align(rot(upper.solved), down, knee.clone().sub(hip).normalize());
  const shin = align(rot(lower.solved), down, ankle.clone().sub(knee).normalize());
  actor(upper, h.pelvis, hip, up);
  actor(lower, upper, knee, shin);
  actor(foot, lower, ankle, orientation);
  return { orientation, ankle, bend, mark, carry };
}

// Keep the rest and approach wrists on the same inlet as the actions.
// Leave authored releases, tricks and props entirely in the stock system.
export function fitRest(h, p, dt) {
  if (
    !['idle', 'run', 'sprint'].includes(p.state) ||
    p.anim.fidget?.name ||
    p.anim.toss?.eff ||
    p.anim.stow > 0.05 ||
    h.pair.hand?.node.visible ||
    !h.right.glove ||
    !h.graph.wrist
  )
    return;
  armed(h, null, dt, 1);
  h.grip.left.authored = 1;
}
export function blendDeparture(h, p, dt, c, prior) {
  if (p.anim.stow > 0.05 || !h.right.glove || !h.graph.wrist || h.pair.hand?.node.visible) return;
  const relax = (!c || c.stage === 'run') && ['idle', 'run', 'sprint'].includes(p.state);
  const RF = runFlow();
  const next = {};
  for (const [key, a] of [
    ['right', h.right],
    ['left', h.left],
  ]) {
    const left = key === 'left',
      last = prior?.[key];
    const upper = rot(a.upper.solved),
      lower = rot(a.lower.solved);
    const slot = h.right.glove,
      mount = h.entry.mount;
    const loc = left ? null : slot.local.clone();
    const hand = left ? lower.clone().multiply(rot(a.wrist.local)) : rot(mount.solved).multiply(rot(loc));
    const pin = left ? null : rightEdge.clone().applyMatrix4(a.lower.solved);
    const dir = left ? null : at(mount.solved.clone().multiply(loc)).sub(pin).normalize();
    const twist = left ? null : rot(loc);
    // `?runFlow=a`: the fitting of the moving sword arm (off the thigh, the
    // ribs, a straight elbow) comes on within a frame where its rule does. Let
    // it drift from where it was in relation to the simulated arm instead.
    // (Not while a cut still blends back: the simulated arm leaps there.)
    const from = !left && RF && !h.performance.tail && { upper: rot(a.upper.source), lower: rot(a.lower.source), hand: rot(mount.source) };
    if (relax && last?.from && from) {
      const held = (key) => from[key].clone().multiply(last.from[key].clone().invert()).multiply(last[key]);
      const was = { upper: held('upper'), lower: held('lower'), hand: held('hand') };
      const wide = Math.max(upper.angleTo(was.upper), lower.angleTo(was.lower), hand.angleTo(was.hand));
      const share = wide > 0 ? Math.min(1, Math.max((dt * RF.drift) / wide, 1 - Math.exp(-dt * RF.settle))) : 1;
      if (share < 1) {
        const start = at(a.upper.solved);
        upper.slerp(was.upper, 1 - share);
        lower.slerp(was.lower, 1 - share);
        hand.slerp(was.hand, 1 - share);
        twist.slerp(last.twist, 1 - share);
        const elbow = a.lower.node.position.clone().applyQuaternion(upper).add(start);
        actor(a.upper, h.chest, start, upper);
        actor(a.lower, a.upper, elbow, lower);
        pin.copy(rightEdge).applyMatrix4(a.lower.solved);
        const fore = rightEdge.clone().transformDirection(a.lower.solved);
        dir.copy(steer(fore, dir, 0.633));
        seatWrist(hand, twist, dir, fore, 1);
        const prop = hand.clone().multiply(twist.clone().invert());
        const slide = at(loc);
        const origin = pin.clone().addScaledVector(dir, 0.116).sub(slide.clone().applyQuaternion(prop));
        actor(mount, h.body, origin, prop);
        slot.local.compose(slide, twist, unit);
        base(slot, mount);
        wrist(h, false, hand, dir.clone().negate(), 1);
      }
    }
    // (`?runFlow=a`: a cut's return to the run is smooth by itself. Held to these
    // speeds the arm fell behind it, and caught up through the hip.)
    if (relax && last && !h.performance.tail?.flow) {
      const start = at(a.upper.solved);
      // After a sprint stop the stock gait clock can rephase twice
      // as forward movement restarts. Keep both arms in the last
      // visible swing while the feet exchange support, then ease out.
      const departure = h.performance.contacts?.[0]?.depart;
      const lag = departure ? 0.143 * Math.min(1, Math.max(0, (16 - departure.age) / 10.5)) : 0;
      const mix = Math.min(
        1,
        dt /
          Math.max(
            lag,
            upper.angleTo(last.upper) / 22,
            lower.angleTo(last.lower) / 25,
            hand.angleTo(last.hand) / 25,
            left ? 0 : twist.angleTo(last.twist) / 23,
            left ? 0 : dir.angleTo(last.dir) / 28,
            left ? 0 : pin.distanceTo(last.pin) / 12,
            0.00001
          )
      );
      if (mix < 1) {
        upper.slerp(last.upper, 1 - mix);
        lower.slerp(last.lower, 1 - mix);
        const elbow = a.lower.node.position.clone().applyQuaternion(upper).add(start);
        actor(a.upper, h.chest, start, upper);
        actor(a.lower, a.upper, elbow, lower);
        hand.slerp(last.hand, 1 - mix);
        if (left) {
          const fore = down.clone().applyQuaternion(lower),
            to = down.clone().applyQuaternion(hand);
          align(hand, down, steer(fore, to, 0.58));
          a.wrist.local.compose(a.wrist.node.position, lower.clone().invert().multiply(hand), a.wrist.node.scale);
          base(a.wrist, a.lower);
        } else {
          twist.slerp(last.twist, 1 - mix);
          const fore = rightEdge.clone().transformDirection(a.lower.solved);
          pin.copy(rightEdge).applyMatrix4(a.lower.solved);
          const aim = steer(last.dir, dir, dir.angleTo(last.dir) * mix);
          dir.copy(steer(fore, aim, 0.633));
          seatWrist(hand, twist, dir, fore, 1);
          const prop = hand.clone().multiply(twist.clone().invert());
          const slide = at(loc);
          const origin = pin.clone().addScaledVector(dir, 0.116).sub(slide.clone().applyQuaternion(prop));
          actor(mount, h.body, origin, prop);
          slot.local.compose(slide, twist, unit);
          base(slot, mount);
          wrist(h, false, hand, dir.clone().negate(), 1);
        }
      }
    }
    next[key] = { upper, lower, hand, dir, twist, pin, from };
  }
  next.feet = h.feet.map((leg, j) => {
    const last = prior?.feet[j];
    if (
      relax &&
      last &&
      (last.orientation.angleTo(rot(leg.foot.solved)) > dt * 23 || last.ankle.distanceTo(at(leg.foot.solved)) > dt * 13)
    ) {
      const root = m().compose(h.rig.root.position, h.rig.root.quaternion, h.rig.root.scale);
      return step(h, p, leg, last, dt, 0, root, root.clone().invert(), false, 1);
    }
    return { orientation: rot(leg.foot.solved), ankle: at(leg.foot.solved) };
  });
  return next;
}
