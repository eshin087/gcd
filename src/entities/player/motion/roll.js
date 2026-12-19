// Draw both elbows back on the rise out of the roll. The fixed grip
// leads the right elbow forward as the cut passes across the chest.
import { Quaternion, Vector3 } from 'three';
import { ease } from './phrases.js';

const right = [0, 0, 0, 1],
  left = [0.19, -0.82, -1, 1];
const fold = { right, left, align: 0 };
const v = new Vector3(),
  down = new Vector3(0, -1, 0);
const turn = new Quaternion(),
  orient = new Quaternion();

function rollingCut(p) {
  return (
    p.state === 'attack' &&
    p.atk?.def.name === 'rollCut' &&
    !p.atk.rip &&
    !p.atk.exec &&
    p.anim.atkAnim?.clip === 'rollCut'
  );
}

export function foldRoll(p, pose, engaged, dt, fresh) {
  if (engaged) return;
  // Only gather once the light is queued on a forward roll.
  const ready = p.state === 'roll' && !p.rollLean && !p.rollBack && p.buf?.action === 'light';
  if (!ready && !rollingCut(p)) return;
  const d = p.atk?.def;
  const u = ready ? 0 : p.atk.t / d.windup;
  const swing = ready ? -1 : (p.atk.t - d.windup) / d.active;
  const out = ready ? -1 : (p.atk.t - d.windup - d.active) / d.recovery;
  const weight = ready ? ease((p.stateT - 0.3) / 0.07) : ease((1 - out) / 0.37);
  if (!weight) return;

  // As the palm crosses the chest, room for a backward bend runs out.
  // Let the elbow fall below the fist and come around with the grip.
  const load = ease((u - 0.25) / 0.47) * ease((0.25 - swing) / 0.21);
  const sweep = ease((u - 0.89) / 0.32) * ease((0.7 - out) / 0.35);
  const pass = ease((swing - 0.71) / 0.66) * ease((0.56 - out) / 0.22);
  const relax = ease((out - 0.19) / 0.62);
  right[0] = -0.48 - 0.52 * load - 0.1 * sweep - 0.6 * pass - 0.72 * relax;
  right[1] = -1 + 0.72 * load - 1.3 * sweep + 1.81 * pass;
  right[2] = -1 + 1.33 * load + 0.62 * sweep + 0.86 * pass + 0.78 * relax;
  right[3] = left[3] = weight;

  // Let the elbow follow the lift of the primary palm. Carry only the
  // changing shoulder-to-hand axis, and stop on the held pose.
  if (!fresh && swing > 0 && swing < 0.64) {
    const arm = pose.right;
    v.subVectors(arm.goal, arm.start)
      .normalize()
      .applyQuaternion(orient.copy(pose.ribs).invert())
      .applyQuaternion(arm.basis);
    const lift = ease((swing - 0.12) / 0.18) * ease((0.64 - swing) / 0.25);
    const lead = Math.min(0.26, dt * 14, 0.61 * v.angleTo(arm.oldAxis));
    arm.pole.applyAxisAngle(arm.oldAxis, lift * lead);
  }

  // Carry the free glove past the raised knee, then close to the ribs.
  // Leave the original lead and release on the incoming and outgoing poses.
  const draw = ease((u - 0.64) / 0.85) * ease((0.5 - out) / 0.49);
  const shift = ease(u / 0.33) * ease((0.83 - out) / 0.4);
  v.set(0.269 + 0.15 * ease((0.83 - u) / 0.68), -0.036 + 0.028 * draw, 0.135 + 0.034 * draw);
  pose.left.goal.lerp(v.applyMatrix4(pose.chest.solved), 0.85 * shift);
  fold.align = 0.63 * ease(u / 0.82) * weight;
  return fold;
}

export function rollWrist(arm, alignment) {
  const { wrist, swivel } = arm;
  if (!wrist || !alignment) return;
  // Rotate the open glove toward the forearm about its wrist pivot.
  // Use its own cuff-to-palm direction and preserve the finger pose.
  v.set(-0.33, -0.94, 0.125).normalize().applyQuaternion(swivel);
  turn.setFromUnitVectors(v, down);
  orient.identity().slerp(turn, alignment).multiply(swivel);
  const n = wrist.node;
  wrist.local.compose(n.position, orient, n.scale);
}

// Roll the ribs into the draw, then release the shoulder as the palm
// rises. Fit this through the normal reach test without storing the
// extra angle in the underlying movement or its follow-up.
const shoulder = new Float64Array(5);
export function rollShoulder(p, drive, engaged) {
  if (engaged || !rollingCut(p)) return drive;
  const { t, def } = p.atk;
  const u = t / def.windup;
  const swing = (t - def.windup) / def.active;
  const weight = ease((u - 0.1) / 0.74) * ease((0.4 - swing) / 0.35);
  if (!weight) return drive;
  shoulder.set(drive);
  shoulder[1] += 8 * weight;
  return shoulder;
}
