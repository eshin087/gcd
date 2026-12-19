// Keep the right palm and cuff together across both idle
// transfers. The airborne prop and the underlying action stay untouched.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { ease } from './phrases.js';
import { ANTICS } from '../antics.js';

const v = (...p) => new Vector3(...p),
  q = () => new Quaternion(),
  m = () => new Matrix4();
const pos = (mat) => v().setFromMatrixPosition(mat);
const rot = (mat) => q().setFromRotationMatrix(mat).normalize();
const sub = (a, b) => v().subVectors(a, b);
const cuff = v(-0.060243, -0.215106, -0.007788);
const rest = v(0.088047, 0.087236, -0.042221).normalize();
const z = v(0, 0, 1),
  unit = v(1, 1, 1);
const antic = ANTICS.toss;
const release = antic.release * antic.dur,
  caught = antic.catch * antic.dur;

// Swing the rigid part as a unit about its proximal joint. The parent's
// blended rotation owns the elbow even at partial weights.
function swing(part, start, before, after, w) {
  const turn = q().setFromUnitVectors(before.normalize(), after.normalize());
  part.solved.premultiply(m().makeRotationFromQuaternion(q().slerp(turn, w))).setPosition(start);
}

export function transfer(h, p) {
  const f = p.anim.fidget,
    a = h.right,
    mount = h.entry.mount.solved;
  if (
    !h.actionPose ||
    p.state !== 'idle' ||
    f?.name !== 'toss' ||
    f.cut ||
    !a.glove?.node.visible ||
    !h.graph.wrist ||
    !p.anim.toss?.live
  )
    return null;
  const t = f.t,
    rising = t < (release + caught) / 2,
    flight = p.anim.toss.eff > 0;
  const w = rising
    ? ease((t - release + 0.098) / 0.075) * ease((release + 0.131 - t) / 0.091)
    : ease((t - caught + 0.204) / 0.135) * ease((caught + 0.336 - t) / 0.131);
  if (!w) return null;

  const hand = m().multiplyMatrices(mount, a.glove.local);
  const shoulder = pos(a.upper.solved),
    elbow = pos(a.lower.solved);
  const center = pos(hand),
    axis = z.clone().transformDirection(hand);
  // The segmented costume skips its rest pose while airborne. Keep
  // the opening fingers centred during the initial separation.
  const slide = rising && flight && p.anim.toss.y < 0.127;
  if (slide) {
    axis.copy(z).transformDirection(mount);
    center.copy(pos(mount)).addScaledVector(axis, -0.082 * ease(p.anim.toss.y / 0.11));
  } else if (flight && !rising) {
    // Reach the receiving pose before the transition out of flight.
    // The animator's rest-hand pass is absent in the airborne samples.
    const k = ease((t - caught + 0.16) / 0.14);
    center.lerp(shoulder.clone().add(v(-0.119, -0.056, 0.402)), k);
    // Leave room ahead of the palm for the last part of the arc.
    center.z += 0.032 * ease((t - caught + 0.013) / 0.011);
    axis.lerp(v(-0.04, 0.992, -0.12), k).normalize();
  }

  const b = cuff.length(),
    joint = elbow.clone(),
    wrist = v(),
    direction = v();
  const frame = m();
  for (let i = 0; i < 4; i++) {
    const line = sub(joint, center).normalize();
    const back = line.clone().projectOnPlane(axis).normalize().applyAxisAngle(axis, 0.78);
    frame.makeBasis(v().crossVectors(back, axis), back, axis);
    direction.copy(rest).transformDirection(frame);
    direction.applyQuaternion(q().rotateTowards(q().setFromUnitVectors(direction, line), 0.51));
    if (direction.dot(axis) < -0.71)
      direction
        .projectOnPlane(axis)
        .setLength(Math.sqrt(1 - 0.71 * 0.71))
        .addScaledVector(axis, -0.71);
    wrist.copy(center).addScaledVector(direction, 0.116);

    // Intersect the two measured link spheres, keeping the elbow on
    // the original side of the arm through the transfer.
    const reach = sub(wrist, shoulder);
    const r = Math.min(a.a + b - 0.0001, Math.max(0.08, reach.length()));
    reach.normalize();
    const along = (r * r + a.a * a.a - b * b) / (2 * r);
    const pole = sub(elbow, shoulder).projectOnPlane(reach).normalize();
    joint
      .copy(shoulder)
      .addScaledVector(reach, along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, a.a * a.a - along * along)));
  }
  const old = cuff.clone().transformDirection(a.lower.solved);
  swing(a.upper, shoulder, sub(elbow, shoulder), sub(joint, shoulder), w);
  const hinge = a.lower.node.position.clone().applyMatrix4(a.upper.solved);
  swing(a.lower, hinge, old, sub(wrist, joint), w);
  a.upper.relative(h.chest);
  a.lower.relative(a.upper);
  hand.compose(center, rot(hand).slerp(rot(frame), w), unit);
  a.glove.local.copy(mount).invert().multiply(hand);

  const local = direction.transformDirection(frame.clone().invert());
  const palm = h.grip.right;
  palm.cB.copy(h.graph.wrist.cB).lerp(local.multiplyScalar(0.104), w);
  // Spread the finger curl across approach, contact and settling.
  // Finish the free opening before blending into the closed pad shape.
  const grip = rising ? 1 - 0.88 * ease((t - release + 0.023) / 0.047) : ease((t - caught + 0.047) / 0.065);
  const open = rising ? 1 : ease((caught - 0.047 - t) / 0.09);
  return { authored: w, cB: palm.cB, slide, grip, rising, open };
}
