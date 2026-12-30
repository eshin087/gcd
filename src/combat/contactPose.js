// Bounded corrections on top of the animated pose. Work in the chest's
// original coordinates. Inverting its whole matrix also undoes the camera
// shear. A two-handed pose may only swing about the line through both
// shoulders. Every hand, cuff and prop then travels through the same arc.
import * as THREE from 'three';
import { DIM } from '../entities/player/model.js';
import { closestOnSegments } from './clashFx.js';

const vector = () => new THREE.Vector3();
const rotation = () => new THREE.Quaternion();
const identity = rotation();
const yAxis = new THREE.Vector3(0, 1, 0);
const xAxis = new THREE.Vector3(1, 0, 0);
// `?thrust=a`: how far a crossing may turn a level blow (rad): aside at the chest, aside at the shoulder, and up or down
// at the shoulder. The other blade comes the rest of the way to it.
const LEVEL = {
  thrust: { chest: 0.2, arm: 0.32, rise: 0.09 },
  // (a cut turned about his upright only runs further along its own plane)
  cut: { chest: 0.39, arm: 0.84, rise: 0.09 },
};

class Hinge {
  constructor(offset) {
    this.offset = offset;
    this.lean = rotation();
    this.lift = rotation();
    this.turn = rotation();
    this.bodyTurn = rotation();
    this.parent = rotation();
    this.frame = new THREE.Matrix4();
    this.inverse = new THREE.Matrix4();
    this.waist = vector();
    this.neck = vector();
    this.skull = vector();
    this.hit = vector();
    this.axis = vector();
    this.inner = vector();
    this.arm = [vector(), vector(), vector(), vector(), vector(), vector()];
    this.rest = this.arm.map(vector);
    this.a = vector();
    this.b = vector();
    this.hand = vector();
    this.point = vector();
    this.start = vector();
    this.end = vector();
    this.origin = vector();
    this.from = vector();
    this.to = vector();
    this.swing = rotation();
    this.heldLean = rotation();
    this.heldLift = rotation();
    this.saved = [rotation(), rotation(), rotation(), rotation()];
    this.firstLean = rotation();
    this.firstLift = rotation();
    this.grip = vector();
    this.authored = vector();
    this.heldLeanK = rotation();
    this.heldLiftK = rotation();
    this.relative = new THREE.Matrix4();
    this.arc = new THREE.Matrix4();
    this.step = new THREE.Matrix4();
    this.level = '';
    this.upright = vector();
    this.spin = rotation();
    this.unspin = rotation();
  }

  read(rig, edge, from, to, reset = true) {
    this.rig = rig;
    const { chest, sword, arms } = rig;
    this.frame.copy(chest.matrixWorld);
    this.inverse.copy(this.frame).invert();
    // (a fitted figure's joints stand in their matrices, not in their position: HeroMotion.stage)
    if (arms.R.upper.matrixAutoUpdate) this.origin.copy(arms.R.upper.position);
    else this.origin.setFromMatrixPosition(arms.R.upper.matrix);
    if (this.level) this.upright.setFromMatrixColumn(rig.root.matrixWorld, 1).transformDirection(this.inverse);
    this.waist.set(0, -0.02, 0).applyMatrix4(rig.pelvis.matrixWorld);
    this.radius = 0.174 * Math.hypot(this.frame.elements[0], this.frame.elements[1], this.frame.elements[2]);
    this.hand.setFromMatrixPosition(sword.matrixWorld).applyMatrix4(this.inverse);
    const left = this.to.set(0, -DIM.foreArm, 0).applyMatrix4(arms.L.fore.matrixWorld).applyMatrix4(this.inverse);
    this.pair = rig.offHand?.grip?.visible || left.distanceToSquared(this.hand) < 0.24 ** 2;
    for (let i = 0; i < 6; i++) {
      const { upper, fore } = i < 3 ? arms.R : arms.L;
      const node = i % 3 === 0 ? upper : fore;
      this.rest[i].set(0, i % 3 === 2 ? -DIM.foreArm : 0, 0).applyMatrix4(node.matrixWorld).applyMatrix4(this.inverse);
    }
    this.a.set(0, 0, from).applyMatrix4(edge.matrixWorld).applyMatrix4(this.inverse);
    this.b.set(0, 0, to).applyMatrix4(edge.matrixWorld).applyMatrix4(this.inverse);
    if (reset) {
      this.authored.set(0, 0, to).applyMatrix4(edge.matrixWorld);
      this.lean.identity();
      this.lift.identity();
    } else if (this.pair) {
      // The second hand may have closed since the previous frame.
      this.lift.set(this.lift.x, 0, 0, this.lift.w).normalize();
    }
    this.update();
  }

  carry(out, v) {
    return out.copy(v).sub(this.origin).applyQuaternion(this.lift).add(this.origin).applyQuaternion(this.lean);
  }

  /** A turn cut down to what a level blow may take: `max` about his upright (aside), `rise` about anything across it. */
  aside(q, max, rise) {
    const { x, y, z } = this.upright;
    const angle = 2 * Math.atan2(q.x * x + q.y * y + q.z * z, q.w);
    const twist = this.spin.setFromAxisAngle(this.upright, angle);
    if (rise > 0) {
      q.multiply(this.unspin.copy(twist).invert());
      this.limit(q, rise);
    } else q.identity();
    q.multiply(twist.setFromAxisAngle(this.upright, THREE.MathUtils.clamp(angle, -max, max)));
  }

  update() {
    if (this.level) {
      const { chest, arm, rise } = LEVEL[this.level];
      this.aside(this.lean, chest, 0);
      this.aside(this.lift, arm, rise);
    }
    this.originAt(this.neck, 0.205, 0);
    this.originAt(this.skull, 0.455, 0.018);
    this.carry(this.start, this.a).applyMatrix4(this.frame);
    this.carry(this.end, this.b).applyMatrix4(this.frame);
    this.inner.lerpVectors(this.start, this.end, this.offset);
    for (let i = 0; i < 6; i++) {
      const v = this.arm[i];
      if (i < 3 || this.pair) this.carry(v, this.rest[i]);
      else v.copy(this.rest[i]).applyQuaternion(this.lean);
      v.applyMatrix4(this.frame);
    }
  }

  originAt(v, y, z) {
    return v.set(0, y, z).applyQuaternion(this.lean).applyMatrix4(this.frame);
  }

  repel(from, to, radius, own = false) {
    const gap = closestOnSegments(this.start, this.end, from, to, this.hit, this.axis);
    if (gap >= radius - 1e-5) return false;
    this.buried = Math.max(this.buried, radius - gap);
    this.point.copy(this.hit);
    if (gap < 1e-6) this.hit.copy(this.start);
    this.hit.sub(this.axis).setLength(radius).add(this.axis);
    this.close(this.hit, own);
    return true;
  }

  clear(target) {
    // Joint-centred capsules include the sleeve and hood, even when
    // the nearest point on the edge is past the other actor's grip.
    this.buried = 0;
    let moved = false;
    const arm = target.arm;
    for (let i = 0; i < 5; i++) {
      if (i === 2) continue; // the gap between the two arms
      if (this.repel(arm[i], arm[i + 1], target.radius * 0.613)) moved = true;
    }
    if (this.repel(target.waist, target.neck, target.radius * 1.12)) moved = true;
    if (this.repel(target.neck, target.skull, target.radius * 0.91)) moved = true;
    // Only an obstruction by the other actor warrants a different
    // return path. Do not move the other wrist to fix a local sleeve.
    this.crossDepth = this.buried;
    if (this.repel(this.waist, this.neck, this.radius * 1.13, true)) moved = true;
    if (this.repel(this.neck, this.skull, this.radius * 0.98, true)) moved = true;
    return moved;
  }

  close(other, own = false) {
    // A short alternating projection, stopping at the original joint limits.
    // Corrections are capped absolutely, never by a per-frame velocity.
    const a = this.from.copy(this.point).applyMatrix4(this.inverse);
    const b = this.to.copy(other).applyMatrix4(this.inverse);
    if (a.lengthSq() < 1e-8 || b.lengthSq() < 1e-8) return;
    const q = this.turn.setFromUnitVectors(a.normalize(), b.normalize());
    this.swing.identity().slerp(q, own ? 0 : this.pair ? 0.39 : 0.22);
    this.lean.premultiply(this.swing);
    this.limit(this.lean, 0.39);
    this.swing.copy(this.lean).invert();
    a.copy(this.point).applyMatrix4(this.inverse).applyQuaternion(this.swing).sub(this.origin);
    b.copy(other).applyMatrix4(this.inverse).applyQuaternion(this.swing).sub(this.origin);
    if (this.pair) {
      a.x = b.x = 0;
      if (a.lengthSq() > 1e-5 && b.lengthSq() > 1e-5) {
        const angle = Math.atan2(a.y * b.z - a.z * b.y, a.dot(b));
        this.lift.premultiply(q.setFromAxisAngle(xAxis, angle * 0.45));
      }
    } else {
      this.swing.identity().slerp(q.setFromUnitVectors(a.normalize(), b.normalize()), 0.55);
      this.lift.premultiply(this.swing);
    }
    this.limit(this.lift, this.pair ? 0.76 : 0.84);
    this.update();
  }

  limit(q, max) {
    const angle = q.angleTo(identity);
    if (angle > max) q.slerp(identity, 1 - max / angle);
  }

  hold() {
    this.heldLean.copy(this.lean);
    this.heldLift.copy(this.lift);
  }

  fade(k, bias = 0) {
    this.lean.copy(this.heldLean).slerp(identity, 1 - k);
    this.lift.copy(this.heldLift).slerp(identity, 1 - k);
    if (this.pair) this.lift.set(this.lift.x, 0, 0, this.lift.w).normalize();
    else if (bias) {
      this.lift.premultiply(this.turn.setFromAxisAngle(xAxis, bias));
      this.limit(this.lift, 0.84);
    }
    this.update();
  }

  apply(weight) {
    const { body, chest, arms, sword } = this.rig;
    const [torso, right, left, prop] = this.saved;
    torso.copy(chest.quaternion);
    right.copy(arms.R.upper.quaternion);
    left.copy(arms.L.upper.quaternion);
    prop.copy(sword.quaternion);
    this.grip.copy(sword.position);
    // The prop lives under the body, not the arm. Express the same
    // rotation about the same pivot in its own parent's coordinates.
    const relative = this.inverse.copy(body.matrixWorld).invert().multiply(this.frame);
    this.parent.setFromRotationMatrix(relative);
    this.firstLean.copy(this.lean);
    this.firstLift.copy(this.lift);
    this.lean.slerp(identity, 1 - weight);
    this.lift.slerp(identity, 1 - weight);
    this.carry(sword.position, this.hand).applyMatrix4(relative);
    this.bodyTurn.copy(this.parent).multiply(this.lean).multiply(this.lift).multiply(this.parent.invert());
    sword.quaternion.premultiply(this.bodyTurn);
    chest.quaternion.multiply(this.lean);
    arms.R.upper.quaternion.premultiply(this.lift);
    if (this.pair) arms.L.upper.quaternion.premultiply(this.lift);
    this.lean.copy(this.firstLean);
    this.lift.copy(this.firstLift);
    chest.updateMatrixWorld(true);
    sword.updateMatrixWorld(true);
  }

  /** The same turn, on joints drawn from their matrices (the hero's fitted figure, motion/graph.js). The graph takes
   *  them back itself; every sleeve, glove and piece of cloth fitted after this follows. */
  turnFitted(weight) {
    const { body, chest, arms, sword } = this.rig;
    if (!(weight > 0)) return;
    const lean = this.heldLeanK.identity().slerp(this.lean, weight);
    const lift = this.heldLiftK.identity().slerp(this.lift, weight);
    const at = this.from.setFromMatrixPosition(arms.R.upper.matrix);
    const relative = this.relative.copy(body.matrixWorld).invert().multiply(chest.matrixWorld);
    // chest space: about the shoulder, then about the chest's own joint
    const arc = this.arc.makeRotationFromQuaternion(lean);
    arc.multiply(this.step.makeTranslation(at.x, at.y, at.z));
    arc.multiply(this.step.makeRotationFromQuaternion(lift));
    arc.multiply(this.step.makeTranslation(-at.x, -at.y, -at.z));
    sword.matrix.premultiply(arc.premultiply(relative).multiply(this.step.copy(relative).invert()));
    chest.matrix.multiply(this.step.makeRotationFromQuaternion(lean));
    this.turnLimb(arms.R.upper, lift);
    if (this.pair) this.turnLimb(arms.L.upper, lift);
  }

  turnLimb(node, turn) {
    const e = node.matrix.elements, x = e[12], y = e[13], z = e[14];
    node.matrix.premultiply(this.step.makeRotationFromQuaternion(turn));
    e[12] = x;
    e[13] = y;
    e[14] = z;
  }

  restore() {
    const { chest, arms, sword } = this.rig;
    const [torso, right, left, prop] = this.saved;
    chest.quaternion.copy(torso);
    arms.R.upper.quaternion.copy(right);
    arms.L.upper.quaternion.copy(left);
    sword.quaternion.copy(prop);
    sword.position.copy(this.grip);
    chest.updateMatrixWorld(true);
    sword.updateMatrixWorld(true);
  }
}

export class ContactPose {
  constructor() {
    // Keep the crossing away from the gloves. The longer opposing
    // prop needs more room between its grip and the crossing.
    this.turn = new THREE.Euler();
    this.hero = new Hinge(0.12);
    this.foe = new Hinge(0.35);
    this.point = vector();
  }

  read(p, d, reset = true) {
    const a = this.hero, b = this.foe;
    a.read(p.rig, p.rig.blade ?? p.rig.sword, DIM.bladeBase, DIM.drawnTip, reset);
    b.read(d.rig, d.rig.sword, d.kit.blade.guard, d.kit.blade.tip, reset);
  }

  prepare(k) {
    const a = this.hero, b = this.foe;
    a.lift.setFromAxisAngle(xAxis, -0.62 * k);
    b.lift.setFromEuler(this.turn.set(-0.65 * k, -0.45 * k, -0.26 * k));
    b.lean.setFromEuler(this.turn.set(-0.14 * k, -0.25 * k, -0.2 * k));
    a.update();
    b.update();
  }

  solve(p, d, fresh, kind, high = false) {
    // Re-use the last solution while the animation arrives. Starting
    // the search from rest every tick can flip between two valid arcs.
    this.read(p, d, fresh);
    const a = this.hero, b = this.foe;
    const parry = !high && fresh && kind === 'parry' && a.pair && !b.pair;
    if (fresh) {
      // A low catch near the opposing hand avoids pulling the entire
      // incoming arm overhead just to bridge a short distance.
      a.offset = 0.13;
      b.offset = parry ? 0.095 : 0.35;
      if (high && a.pair && !b.pair) {
        a.offset = 0.135;
        b.offset = 0.16;
        a.lift.setFromAxisAngle(xAxis, -0.4);
        b.lift.setFromAxisAngle(yAxis, -0.55);
        a.lean.setFromAxisAngle(yAxis, 0.32);
        b.lean.setFromAxisAngle(yAxis, -0.28);
      } else if (parry) {
        a.lift.setFromAxisAngle(xAxis, -0.34);
        b.lift.setFromAxisAngle(xAxis, -0.42);
      }
      a.update();
      b.update();
    }
    let gap = this.relax();
    // At a glancing angle the torso can sit between two solutions.
    // Prefer the shorter arc that also keeps both sleeves clear.
    const score = this.cost(gap, parry);
    if (gap > 0.038 || (parry && score > 0.018)) {
      const homeA = a.offset, homeB = b.offset;
      a.firstLean.copy(a.lean);
      b.firstLean.copy(b.lean);
      a.firstLift.copy(a.lift);
      b.firstLift.copy(b.lift);
      a.lean.identity(); b.lean.identity();
      if (parry) {
        a.lift.setFromAxisAngle(xAxis, -0.54);
        a.lean.setFromAxisAngle(yAxis, -0.25);
        b.lift.identity();
      } else {
        a.offset = 0.132;
        b.offset = 0.2;
        b.lift.setFromAxisAngle(b.pair ? xAxis : yAxis, -0.25);
        a.lift.setFromAxisAngle(xAxis, -0.41);
      }
      a.update(); b.update();
      const retry = this.relax();
      if (this.cost(retry, parry) < score) gap = retry;
      else {
        a.offset = homeA;
        b.offset = homeB;
        a.lean.copy(a.firstLean); b.lean.copy(b.firstLean);
        a.lift.copy(a.firstLift); b.lift.copy(b.firstLift);
        a.update(); b.update();
        this.measure();
      }
    }
    this.point.lerpVectors(a.point, b.point, 0.5);
    return gap;
  }

  cost(gap, parry) {
    if (!parry) return gap;
    const a = this.hero, b = this.foe;
    const travel = Math.max(a.end.distanceToSquared(a.authored), b.end.distanceToSquared(b.authored));
    return Math.max(0, gap - 0.012) + Math.max(a.buried, b.buried) + travel * 0.012;
  }

  measure() {
    const a = this.hero, b = this.foe;
    return closestOnSegments(a.inner, a.end, b.inner, b.end, a.point, b.point);
  }

  relax() {
    const a = this.hero, b = this.foe;
    let gap = this.measure();
    for (let i = 0; i < 26; i++) {
      if (gap > 0.012) {
        a.close(b.point);
        b.close(a.point);
      }
      const first = a.clear(b);
      const blocked = b.clear(a) || first;
      if (gap < 0.012 && !blocked) break;
      gap = this.measure();
    }
    return gap;
  }

  // The blend out of a crossing can cut through a shoulder, even
  // when both end poses clear it. Separate on the actual blended pose.
  // Use the same held rotations for every sample to avoid accumulating
  // correction or snapping back to the crossing when the actors part.
  recover(k, first) {
    const a = this.hero, b = this.foe;
    if (first) {
      a.hold();
      b.hold();
    }
    a.fade(k);
    b.fade(k);
    let loss = this.separate();
    if (loss <= 0.004 || b.pair) return;

    // Trapped between an elbow and the torso. Try moving the incoming
    // wrist above or below the obstruction, keeping the joint limits.
    for (let side = 1; side >= -1; side -= 2) {
      a.firstLean.copy(a.lean); a.firstLift.copy(a.lift);
      b.firstLean.copy(b.lean); b.firstLift.copy(b.lift);
      a.fade(k);
      b.fade(k, side * 0.25);
      const next = this.separate();
      if (next + 0.001 < loss) {
        loss = next;
        if (loss <= 0.004) break;
      } else {
        a.lean.copy(a.firstLean); a.lift.copy(a.firstLift);
        b.lean.copy(b.firstLean); b.lift.copy(b.firstLift);
        a.update(); b.update();
      }
    }
  }

  separate() {
    const a = this.hero, b = this.foe;
    for (let i = 0; i < 16; i++) {
      const moved = b.clear(a);
      if (!a.clear(b) && !moved) break;
    }
    return Math.max(a.crossDepth, b.crossDepth);
  }

  // `fitted`: the hero's half is turned into his fitted joints as they are shown (Graph.show), not here.
  apply(k, fitted = false) {
    this.fitted = fitted;
    if (!fitted) this.hero.apply(k);
    this.foe.apply(k);
  }

  restore() {
    if (!this.fitted) this.hero.restore();
    this.foe.restore();
  }
}
