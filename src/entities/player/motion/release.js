// The idle flourish rotates the prop about an offset pivot in body space.
// Its glove rides the same rigid batch, so a detached grip carries the
// whole hand with it. Reconstruct just the hand frame before that lift.
// The finisher moves a different child and never enters this code path.
import { Vector3, Quaternion, Matrix4 } from 'three';

const point = new Vector3(),
  pivot = new Vector3(),
  offset = new Vector3();
const rotation = new Quaternion(),
  axis = new Vector3(0, 0, 1);
const ghost = new Matrix4(),
  inverse = new Matrix4();

export class Release {
  delta = new Matrix4();
  hold = new Quaternion();
  palm = new Quaternion();
  point = new Vector3();
  prepare(p, actor, fresh) {
    const carry = !fresh && this.active;
    this.active = false;
    const flight = p.anim.toss;
    const {
      right,
      body,
      entry: { mount },
    } = actor;
    right.recall = null;
    const sword = mount.node,
      grip = sword.userData.gripAnchor;
    if (!flight || !(flight.eff > 0.001) || !right.glove || !grip || sword.parent !== body.node) return;
    const home = !flight.live && flight.eff <= 0.5;
    if (home && p.anim.stow < 0.995) {
      // The first visible returning grip can turn through more than a
      // right angle between draws. Supply the previous actual palm so
      // the axial fit can avoid adding an extra spin at that handoff.
      if (carry) {
        rotation.setFromRotationMatrix(inverse.extractRotation(right.glove.source));
        right.recall = this.palm.invert().multiply(rotation);
      }
      return;
    }
    // A cut-short throw stays at full displacement for the first half
    // of the recall. During the second half the grip is already home.
    const k = flight.live ? flight.eff : home ? 0 : 1;
    rotation.setFromAxisAngle(axis, -flight.ang * k).multiply(sword.quaternion);
    pivot.set(0, 0, flight.piv).add(grip);
    point
      .copy(sword.position)
      .add(offset.copy(pivot).applyQuaternion(sword.quaternion))
      .sub(offset.copy(pivot).applyQuaternion(rotation))
      .sub(offset.set(flight.x, flight.y, flight.z).multiplyScalar(k));
    if (carry && !flight.live) {
      // Spread a sudden attack or block across the remaining recall,
      // using the fully hidden midpoint as the last free hand sample.
      const remaining = Math.max(0, flight.eff - 0.35);
      const weight = remaining / (Math.max(1e-6, this.eff - flight.eff) + remaining);
      point.lerp(this.point, weight);
      rotation.slerp(this.hold, weight);
    }
    this.eff = flight.eff;
    this.point.copy(point);
    this.hold.copy(rotation);
    ghost.compose(point, rotation, sword.scale).premultiply(body.source);
    // The original hand target can sit outside the arm's reach at the
    // apex. Constrain it without changing either segment or the throw.
    const goal = right.goal.copy(grip).applyMatrix4(ghost);
    offset.subVectors(goal, right.upper.position).clampLength(0, right.span).add(right.upper.position).sub(goal);
    goal.add(offset);
    ghost.setPosition(point.setFromMatrixPosition(ghost).add(offset));
    right.glove.source.multiplyMatrices(ghost, right.glove.node.matrix);
    this.delta.multiplyMatrices(inverse.copy(mount.source).invert(), ghost);
    this.active = true;
  }
  apply(right) {
    if (this.active) {
      right.glove.local.premultiply(this.delta);
      // Keep the free glove's fitted turn, including its axial correction.
      rotation.setFromAxisAngle(axis, right.lastRoll - right.lastRaw);
      this.palm.setFromRotationMatrix(inverse.extractRotation(right.glove.source)).multiply(rotation);
    }
  }
}
