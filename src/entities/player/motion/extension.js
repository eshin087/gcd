// Draw pass only. Keep the two link lengths, place the clavicle within
// its socket and turn the elbow on the resulting bend circle. The solved
// transforms include the earlier wrist fit. Never write to the IK history.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { ease, bell } from './phrases.js';

const v = () => new Vector3();
const shoulder = v(),
  mid = v(),
  end = v(),
  axis = v(),
  pole = v(),
  delta = v();
const start = v(),
  elbow = v(),
  wrist = v(),
  origin = v(),
  from = v(),
  to = v();
const spin = new Quaternion(),
  transform = new Matrix4();

function align(bone, a, b, c, d) {
  from.subVectors(b, a).normalize();
  to.subVectors(d, c).normalize();
  transform.makeRotationFromQuaternion(spin.setFromUnitVectors(from, to));
  bone.solved.premultiply(transform).setPosition(c);
}

export function carryArm(h, p) {
  const a = p.atk,
    clip = p.anim.atkAnim?.clip,
    arm = h.right;
  if (!arm.glove || a?.rip || a?.exec || p.anim.toss?.eff) return;
  const name = a?.def.name,
    t = a?.t;
  let plane = 0,
    reach = 0,
    slide = 0,
    turn = 0;
  if (p.state === 'attack' && name === 'fallingCut' && clip === 'drawCut' && a.def.windup === 0.09) {
    // Lead with the elbow through the opening sweep. Spread the rotation
    // of the forearm plate over the follow-through.
    reach = bell(t, 0.079, 0.145, 0.247);
    plane = -0.51 * reach;
    turn = 0.4 * bell(t, 0.04, 0.103, 0.15) - 0.49 * bell(t, 0.119, 0.159, 0.252);
  } else if (p.state === 'attack' && name === 'risingCut' && clip === 'flatBackhand' && a.def.windup === 0.09) {
    // Carry the bend out of the vertical plane as the fist passes forward.
    reach = ease((t - 0.068) / 0.042) * ease((0.18 - t) / 0.046);
    plane = -0.49 * ease((t - 0.069) / 0.049) * ease((0.223 - t) / 0.102);
    turn = 0.24 * bell(t, 0.071, 0.124, 0.193);
  } else if (p.state === 'attack' && name === 'whirl' && clip === 'flipCut' && a.def.windup === 0.1) {
    // Clear the temple, unfold on the descending arc, then let the
    // original recovery carry the elbow into the next gather.
    reach = bell(t, 0.097, 0.163, 0.246);
    plane = -0.28 * bell(t, 0.031, 0.079, 0.128) - 0.72 * bell(t, 0.089, 0.156, 0.228);
    turn = 0.59 * bell(t, 0, 0.04, 0.07) - 0.41 * bell(t, 0.066, 0.143, 0.225);
  } else if (p.state === 'attack' && name === 'slam' && clip === 'heavyCrush') {
    // Raise the bent elbow under the mounted palm. Lead with the wrist
    // through the downstroke. Both palms retain their paired placement.
    plane = -0.49 * bell(t, 0.109, 0.185, 0.25) + 0.4 * bell(t, 0.218, 0.287, 0.391);
    slide = 0.014 * bell(t, 0.2, 0.286, 0.389);
    turn = 0.32 * bell(t, 0.102, 0.183, 0.255);
    plane += 0.47 * ease((t - 0.44) / 0.2);
  } else if (p.state === 'idle' && clip === 'heavyCrush' && p.stateT < 0.14) {
    plane = 0.47 * ease((0.14 - p.stateT) / 0.14);
  } else return;
  if (!plane && !reach && !slide && !turn) return;
  const { upper, lower, b } = arm;
  shoulder.setFromMatrixPosition(upper.solved);
  mid.setFromMatrixPosition(lower.solved);
  end.set(0, -b, 0).applyMatrix4(lower.solved);
  axis.subVectors(end, shoulder);
  const d = axis.length();
  if (d < 0.08 || d >= arm.span - 0.0001) return;
  axis.divideScalar(d);
  pole.subVectors(mid, shoulder).projectOnPlane(axis);
  if (pole.lengthSq() < 1e-7) return;
  pole.normalize().applyAxisAngle(axis, plane);
  // Consume only the available slack, without hardening a near-straight arm.
  const room = ease((arm.span - d) / 0.075);
  slide = (slide + 0.014 * reach) * room;
  origin.copy(upper.node.position).applyMatrix4(h.chest.solved);
  start.copy(shoulder).addScaledVector(axis, -slide).sub(origin).clampLength(0, 0.015).add(origin);
  delta.copy(axis).multiplyScalar(h.graph.off?.mesh.visible ? 0 : 0.024 * reach * room);
  wrist.copy(end).add(delta);
  axis.subVectors(wrist, start);
  const span = axis.length();
  if (span >= arm.span || span < 0.08) return;
  axis.divideScalar(span);
  const along = (span * span + arm.a * arm.a - b * b) / (2 * span);
  pole.projectOnPlane(axis).normalize();
  elbow
    .copy(start)
    .addScaledVector(axis, along)
    .addScaledVector(pole, Math.sqrt(arm.a * arm.a - along * along));
  align(upper, shoulder, mid, start, elbow);
  align(lower, mid, end, elbow, wrist);
  if (turn) lower.solved.multiply(transform.makeRotationY(turn));
  upper.relative(h.chest);
  lower.relative(upper);
}
