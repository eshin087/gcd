// ADR-run-carry. Give the sword its own weight while the feet and torso keep
// the Tripo clock. Stage the arm before the draw graph reads its source so
// a running strike inherits this grip. Never write to the animator or sweep.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { DIM } from '../heroDims.js';
import { TRIPO_ARM_WRIST } from '../tripoHand.js';
import { since } from '../refine.js';
import { ease } from './phrases.js';

const identity = new Quaternion();
const rad = Math.PI / 180;
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const wrist = new Quaternion(...TRIPO_ARM_WRIST).normalize().multiply(new Quaternion().setFromAxisAngle(Z, Math.PI / 2));
const rest = Z.clone().applyQuaternion(wrist);
const chest = new Quaternion(), arm = new Quaternion(), fore = new Quaternion(), hand = new Quaternion();
const chestAt = new Vector3(), old = new Vector3(), saved = new Vector3();
const q = new Quaternion(), blade = new Vector3(), v = new Vector3(), pivot = new Vector3();
const facing = new Quaternion();
// `run` where he runs, as far as he backs off (`b`) the [middle, swing] of `back`; it lags the shoulder by `lag`, rad,
// whichever way the stride's own beat (`phi`) goes.
const quieter = (run, [middle, swing], b, phi, lag) =>
  run + (middle + swing * (Math.cos(phi) * Math.cos(lag) + (1 - 2 * b) * Math.sin(phi) * Math.sin(lag)) - run) * b;

class Local {
  saved = new Matrix4();
  stage(node, position, turn) {
    this.node = node;
    this.auto = node.matrixAutoUpdate;
    this.saved.copy(node.matrix);
    node.matrixAutoUpdate = false;
    node.matrix.compose(position, turn, node.scale);
  }
  restore() {
    this.node.matrix.copy(this.saved);
    this.node.matrixAutoUpdate = this.auto;
  }
}

function endpoint(out, upper, lower, a, b) {
  return out.set(0, -DIM.foreArm, 0).applyQuaternion(b).add(lower.position)
    .applyQuaternion(a).add(upper.position).applyQuaternion(chest).add(chestAt);
}

export class RunCarry {
  line = new Vector3();
  lean = new Quaternion();
  spine = new Local();
  upper = new Local();
  lower = new Local();
  weapon = new Local();

  apply(p, dt, reset) {
    const { anim, rig: r, state } = p;
    const clip = anim.tripoClip, sw = r.sword, anchor = sw.userData.gripAnchor;
    const loco = state === 'run' || state === 'sprint';
    const leaving = state === 'idle' || state === 'block' || state === 'heal' || (state === 'roll' && p.rollBack);
    const follow = this.tracking && !reset;
    const finishing = this.settling === state && !reset;
    this.settling = null;
    this.tracking = false;
    if (reset) {
      this.weight = 0;
      this.backstep = false;
      this.line.set(0, 0, 0);
    }
    this.guarding = state === 'block' && !reset && (this.guarding || this.weight > 0.04);
    this.backstep = state === 'roll' && p.rollBack && (this.backstep || this.weight > 0.04);
    if (
      !clip?.sw?.carry || !anchor || !sw.userData.swordGlove || (!loco && !leaving) ||
      anim.toss?.eff || anim.fidget?.name || anim.stow > 0.05
    ) {
      this.guarding = this.backstep = false;
      this.weight = 0;
      return false;
    }
    // (`?heroStance=c` and on: way.js takes him from how he is drawn to the guard, which stands where it is going from the first
    // tick. Eased out here as well, the blade went there two ways at once: 0.59 m of its point in a tick, and a dead stop)
    if (state === 'block' && anim.armsIn && since('heroStance', 'c')) {
      this.guarding = false;
      this.weight = 0;
      return false;
    }
    // Keep the running arm through the speed minimum of a pivot. Ease
    // off as the walk, brake or guard takes over. No time passes on repaint.
    const gait = clip.kStop ?? clip.kLast ?? 0;
    // A locked sprint still uses just one hand. When the sprint is
    // released the locked jog brings back its two-hand fighting stance.
    // (out of the run with a foe locked on the sword trails: it comes round his side first, lockRun.js)
    const free = state === 'sprint' && !r.offHand.grip.visible ? clip.w * (anim.lockRun?.round ?? 1) : anim.tripoArmW || 0;
    const want = ease((free - 0.08) / 0.85) * ease(gait);
    if (reset || this.weight == null) this.weight = loco ? want : 0;
    else if (dt > 0) this.weight = Math.max(this.weight - 6 * dt, Math.min(loco ? this.weight + 9 * dt : this.weight, want));
    if (this.weight < 0.001 && !finishing) return false;
    // Relinquish the arm before the second hand closes around the hilt.
    const w = state === 'block' ? this.weight * (1 - ease(p.stateT / 0.1)) : this.weight;
    const { upper, fore: lower } = r.arms.R;
    // Two right-foot cycles in the source clip. The shoulder moves
    // first, the elbow folds behind it, the steel crests after the fist.
    const beat = (clip.u - 0.12) * (4 * Math.PI);
    let swing = (36 - 22 * Math.cos(beat + 0.66)) * rad;
    let fold = (51 + 32 * Math.cos(beat - 0.91)) * rad;
    let pitch = (-10 + 22 * Math.cos(beat - 0.46)) * rad;
    let yaw = (-14 + 1.8 * Math.sin(beat - 0.18)) * rad, out = 21;
    // With a foe locked on (lockRun.js, `b`) all of it turns with his
    // chest. As he backs off the stride runs back to front, but the
    // elbow and the steel still follow the shoulder, in a closer swing.
    const { lockRun } = anim;
    const turned = lockRun?.turn(anim) ?? 0;
    const own = lockRun?.T.carry, locked = own ? lockRun.share(anim) : 0;
    if (locked > 0) {
      const off = Math.min(1, Math.max(0, lockRun.back)) * locked, phi = beat + 0.66;
      pitch += ((own.pitch[0] + own.pitch[1] * Math.cos(beat - 0.46)) * rad - pitch) * locked;
      swing += ((own.swing[0] - own.swing[1] * Math.cos(phi)) * rad - swing) * locked;
      fold += ((own.fold[0] + own.fold[1] * Math.cos(beat - 0.91)) * rad - fold) * locked;
      swing += ((own.back.swing[0] - own.back.swing[1] * Math.cos(phi)) * rad - swing) * off;
      fold = quieter(fold / rad, own.back.fold, off, phi, 1.57) * rad;
      pitch = quieter(pitch / rad, own.back.pitch, off, phi, 1.12) * rad;
      yaw += (own.back.yaw * rad - yaw) * off;
      yaw -= own.left.toward * rad * Math.min(1, Math.max(0, turned / 1.22));
      pitch += own.left.up * rad * ease(turned / 0.65);
      out += own.left.out * ease(turned / 0.95);
    }
    // Keep the shoulder attached to the twisting chest. Shape the arc
    // in the body's frame to keep the blade outside the advancing knee.
    chest.copy(r.pelvis.quaternion).multiply(r.spine.quaternion);
    // On an abrupt reversal the gait passes through walk for a few
    // ticks. Ease the combined hip and spine turn, keeping both sockets
    // and the original support leg. Straight strides stay below this rate.
    this.tracking = state === 'sprint' && w > 0.35;
    if (this.tracking && follow && this.lean.angleTo(chest) > 8 * dt + 1e-6) {
      chest.copy(this.lean.rotateTowards(chest, 8 * dt));
      this.spine.stage(r.spine, r.spine.position, q.copy(r.pelvis.quaternion).invert().multiply(chest));
      this.adjusted = true;
    }
    this.lean.copy(chest);
    chestAt.copy(r.chest.position).applyQuaternion(chest)
      .add(v.copy(r.spine.position).applyQuaternion(r.pelvis.quaternion)).add(r.pelvis.position);
    chest.multiply(r.chest.quaternion);
    arm.setFromAxisAngle(Z, -out * rad).multiply(q.setFromAxisAngle(X, swing)).multiply(q.setFromAxisAngle(Y, 9 * rad));
    fore.setFromAxisAngle(X, -fold);
    // Roll around the forearm to put the measured grip as close as
    // possible to the requested line. Only the residual goes to the wrist.
    blade.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    v.copy(blade).applyQuaternion(q.copy(arm).multiply(fore).invert());
    fore.multiply(q.setFromAxisAngle(Y, Math.atan2(v.x, v.z) - Math.atan2(rest.x, rest.z)));
    hand.copy(arm).multiply(fore).multiply(wrist);
    hand.premultiply(q.setFromUnitVectors(v.copy(Z).applyQuaternion(hand), blade));
    hand.multiply(q.copy(sw.userData.swordGlove.quaternion).invert());
    if (turned) {
      arm.premultiply(facing.setFromAxisAngle(Y, turned));
      hand.premultiply(facing);
    }

    // Interpolate the joint rotations, never the endpoints of the bones.
    // Carry the residual socket offset of an outgoing two-hand pose.
    arm.premultiply(q.copy(chest).invert());
    arm.slerp(upper.quaternion, 1 - w);
    fore.slerp(lower.quaternion, 1 - w);
    hand.slerp(sw.quaternion, 1 - w);
    // During the brake and rising guard the glove rolls around the grip.
    // Let the blade finish turning even if the gait faded a frame earlier.
    // A new action takes control immediately.
    const axis = blade.copy(Z).applyQuaternion(hand);
    if ((state === 'block' || state === 'idle') && this.line.lengthSq() > 0.5) {
      const limit = dt * (state === 'block' ? 15 : 9);
      const angle = axis.angleTo(this.line);
      if (angle > limit + 1e-6) {
        this.settling = state;
        q.setFromUnitVectors(axis, this.line).slerp(identity, limit / angle);
        hand.premultiply(q);
        axis.applyQuaternion(q);
      }
    }
    this.line.copy(axis);
    v.copy(anchor).applyMatrix4(sw.userData.swordGlove.matrix);
    endpoint(old, upper, lower, upper.quaternion, lower.quaternion)
      .sub(sw.position).sub(saved.copy(v).applyQuaternion(sw.quaternion));
    endpoint(pivot, upper, lower, arm, fore).sub(v.applyQuaternion(hand)).addScaledVector(old, w - 1);
    this.upper.stage(upper, upper.position, arm);
    this.lower.stage(lower, lower.position, fore);
    this.weapon.stage(sw, pivot, hand);
    this.active = true;
    (this.adjusted ? r.spine : upper).updateMatrixWorld(true);
    sw.updateMatrixWorld(true);
    return true;
  }
  restore() {
    if (!this.active) return;
    this.active = false;
    this.upper.restore();
    this.lower.restore();
    this.weapon.restore();
    if (this.adjusted) {
      this.adjusted = false;
      this.spine.restore();
      this.spine.node.updateMatrixWorld(true);
    } else this.upper.node.updateMatrixWorld(true);
    this.weapon.node.updateMatrixWorld(true);
  }
}
