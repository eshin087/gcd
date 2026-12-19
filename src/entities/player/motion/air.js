// Draw-only support for two gestures. The usual two-bone solve owns the
// endpoints and the paired grip still takes over on the final raise.
import { Vector3, Matrix4, Quaternion } from 'three';
import { ease } from './phrases.js';

const shift = new Vector3(),
  hinge = new Matrix4();
const palm = new Quaternion(),
  rest = new Quaternion();

export class AirPose {
  guide = [0, 0, 0, 0];

  prepare(p, actor, engaged, guide) {
    actor.right.highCut = 0;
    this.free = this.settle = 0;
    const g = this.guide;
    const f = p.anim.fidget;
    // Once the toss has been caught, keep the elbow behind the falling
    // wrist. Release before the idle pose resumes or as soon as it is cut.
    if (p.state === 'idle' && f?.name === 'toss' && !f.cut && !p.anim.toss?.eff && f.t > 1.83 && f.t < 2.64) {
      g[0] = -0.37;
      g[1] = -0.3;
      g[2] = -1;
      g[3] = this.settle = ease((f.t - 1.83) / 0.16) * ease((2.64 - f.t) / 0.21);
      return g;
    }
    if (engaged || p.state !== 'flurry' || p.flurry?.art !== 'heavensplit' || !p.flurry.air || p.flurry.i >= 2)
      return guide;

    const u = p.flurryAnim.u;
    actor.right.highCut = (p.flurry.i ? 0.35 : 1) * ease((2.05 - u) / 0.44);
    // Let the open arm balance the first pass below the shoulder. Work
    // in rib space so the pose follows the airborne change of facing.
    if (!p.flurry.i) {
      this.free = ease((u - 1.04) / 0.45) * ease((2.24 - u) / 0.39);
      actor.left.goal.addScaledVector(shift.set(-0.028, -0.129, 0.099).applyQuaternion(actor.ribs), this.free);
    }
    g[0] = -1;
    g[1] = -0.56;
    g[2] = -0.3;
    g[3] = (p.flurry.i ? 0.4 : 0.6 * ease((u - 1) / 0.4)) * ease((2.24 - u) / 0.34);
    return g;
  }

  finish({ left, right, chest }) {
    if (this.free) {
      const wrist = left.wrist;
      wrist.local.compose(wrist.node.position, palm.copy(left.swivel).slerp(rest, 0.65 * this.free), wrist.node.scale);
    }
    if (this.settle) {
      // Aim the upper sleeve along the elbow hinge. Counter the axial
      // turn in the child so the bracer and the catch keep their pose.
      const m = hinge.copy(right.upper.solved).invert().multiply(right.lower.solved).elements;
      const roll = Math.atan2(-m[4], -m[6]);
      right.upper.solved.multiply(hinge.makeRotationY(roll * this.settle));
      right.upper.relative(chest);
      right.lower.relative(right.upper);
    }
  }
}
