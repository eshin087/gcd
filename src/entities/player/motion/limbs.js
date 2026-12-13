import * as T from 'three';
import { DIM } from '../heroDims.js';
import { TRIPO_WRIST, tripoGripRoll } from '../tripoClip.js';

const { clamp } = T.MathUtils;
const point = () => new T.Vector3();
const turn = () => new T.Quaternion();
const down = new T.Vector3(0, -1, 0);
const forward = new T.Vector3(0, 0, 1);
const rest = new T.Quaternion(...TRIPO_WRIST).normalize()
  .multiply(turn().setFromAxisAngle(forward, -tripoGripRoll()));
const halfTurn = new T.Quaternion(0, 0, 1, 0);
const inverseRest = rest.clone().invert();
const shortest = a => Math.atan2(Math.sin(a), Math.cos(a));

// Coordinates stay relative to the chest or pelvis throughout. The
// gameplay camera's shear must never enter an arm or leg length.
export class Limb {
  constructor(leg = false) {
    this.leg = leg;
    this.a = leg ? DIM.thigh : DIM.upperArm;
    this.b = leg ? DIM.shin : DIM.foreArm;
    this.limit = this.a + this.b - (leg ? 0.002 : 0.007);
    this.fold = leg ? 0.16 : 0.178;
    this.axis = point();
    this.pole = point();
    this.upper = turn();
    this.lower = turn();
    this.end = turn();
    this.mid = point();
    this.tip = point();
    this.x = point();
    this.y = point();
    this.z = point();
    this.rot = turn();
    this.matrix = new T.Matrix4();
  }

  // Shift the whole grip if an arm is at its limit. Never stretch a
  // forearm or slide just one glove away from the other.
  constrain(base, goal, handle, k) {
    const axis = this.axis.subVectors(goal, base), n = axis.length();
    if (n < 1e-6) return;
    handle.addScaledVector(axis, (clamp(n, this.fold, this.limit) / n - 1) * k);
  }

  solve(base, goal, side, out) {
    const axis = this.axis.subVectors(goal, base);
    const d = clamp(axis.length(), this.fold, this.limit);
    if (axis.lengthSq() < 1e-8) axis.copy(down);
    axis.normalize();
    const a = this.a, b = this.b;
    const along = (a * a - b * b + d * d) / (2 * d);
    // Transport the bend plane from a neutral reach. This stays
    // continuous over a raised hand and an almost straight limb.
    const pole = this.pole;
    if (this.leg) pole.set(side * out, 0, 1);
    else if (side < 0) pole.set(-Math.sin(out), -Math.cos(out), 0);
    else pole.set(out, -1, 0);
    pole.normalize().applyQuaternion(this.rot.setFromUnitVectors(this.leg ? down : forward, axis));
    this.mid.copy(base).addScaledVector(axis, along).addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)));
    this.tip.copy(base).addScaledVector(axis, d);
    const y = this.y.subVectors(base, this.mid).normalize();
    const z = this.z.subVectors(this.tip, this.mid).normalize();
    const x = this.x.crossVectors(y, z).normalize();
    if (this.leg) x.negate();
    const bend = Math.acos(clamp(-y.dot(z), -1, 1));
    z.crossVectors(x, y);
    this.upper.setFromRotationMatrix(this.matrix.makeBasis(x, y, z));
    this.lower.setFromAxisAngle(armX, this.leg ? bend : -bend);
  }
}

const armX = new T.Vector3(1, 0, 0);
const armY = new T.Vector3(0, 1, 0);

export class Grip {
  constructor(r) {
    this.right = new Limb();
    this.left = new Limb();
    this.anchor = r.sword.userData.gripAnchor;
    this.pair = r.sword.userData.gripSwap;
    this.glove = r.skins.find(s => s.hand === r.offHand);
    this.a = point();
    this.b = point();
    this.elbow = point();
    this.axis = point();
    this.rot = turn();
    this.lift = turn();
    this.spin = turn();
    this.sword = turn();
    this.off = turn();
    this.hand = point();
    this.direction = point();
    this.previous = null;
    this.pole = 0;
    this.freeRoll = 0;
    this.twist = 0;
    this.leftRoll = 0;
  }

  // Solve the free rotation around the prop together with the twist
  // available in the bracer. Aiming only at the elbow flips the cuff as
  // the forearm becomes parallel to the prop. At roll t the residual
  // wrist rotation is a*cos(t/2) + b*sin(t/2). Maximise its real part
  // and the part that can rotate around the forearm, with a small bias
  // towards continuity near a straight reach.
  rollTo(joint, facing, prior, dt) {
    const q = this.rot.copy(joint.upper).multiply(joint.lower).invert().multiply(facing);
    const b = this.lift.copy(q).multiply(halfTurn).multiply(inverseRest);
    const a = q.multiply(inverseRest);
    const old = prior ?? 0;
    const w = 0.38, keep = prior === null ? 0 : 0.025;
    const bias = (prior === null ? 0 : this.twist) * 0.30;
    const c = Math.cos(bias), s = Math.sin(bias);
    const k = a.w * c + a.y * s, j = b.w * c + b.y * s;
    const x = (1 - w) * (k * k - j * j) + w * (a.w * a.w + a.y * a.y - b.w * b.w - b.y * b.y);
    const y = 2 * ((1 - w) * k * j + w * (a.w * b.w + a.y * b.y));
    const next = Math.atan2(y + keep * Math.sin(old), x + keep * Math.cos(old));
    if (prior === null) return next;
    return prior + clamp(shortest(next - old), -dt * 26, dt * 26);
  }

  // World roll around the grip is unconstrained by the path of the
  // tip. Turn the gauntlet towards its elbow. Retain the last reliable
  // roll if the forearm points straight down the grip.
  azimuth(joint, facing, prior, dt) {
    const v = this.elbow.subVectors(joint.mid, joint.tip).applyQuaternion(this.rot.copy(facing).invert());
    if (Math.hypot(v.x, v.y) < 0.032 && prior !== null) return prior;
    const target = Math.atan2(v.y, v.x);
    if (prior === null) return target;
    return prior + clamp(shortest(target - prior), -dt * 26, dt * 26);
  }

  solve(r, pose, dt, fresh) {
    const a = this.right, b = this.left, pair = T.MathUtils.smoothstep(pose.pair, 0.03, 0.93);
    const A = r.arms.R.upper.position, B = r.arms.L.upper.position;
    const hand = this.hand.copy(pose.hand);
    const facing = pose.edge;
    // Open the right elbow in front of the body when the grip crosses
    // the chest. Keep the downwards bend during a tuck or retreat.
    const across = T.MathUtils.smoothstep(pose.hand.x, -0.28, 0);
    const opening = T.MathUtils.smoothstep(pose.pole, 0.44, 0.74);
    const pole = pose.pole + opening * (1.18 * across - 0.06);
    this.pole = fresh ? pole : this.pole + clamp(pole - this.pole, -16 * dt, 16 * dt);
    this.slide = pair * this.pair.s;
    const right = this.a, left = this.b;
    const reach = this.glove;
    let roll = fresh ? null : this.previous;
    let leftRoll = fresh ? null : this.leftRoll;
    this.sword.copy(facing).multiply(this.spin.setFromAxisAngle(forward, roll ?? 0));
    this.off.setFromAxisAngle(forward, leftRoll ?? 0);

    for (let i = 0; i < 4; i++) {
      right.copy(this.anchor);
      right.z -= this.slide;
      right.applyQuaternion(this.sword).add(hand);
      left.copy(reach.end).applyQuaternion(this.off).applyQuaternion(this.sword).add(hand);
      a.constrain(A, right, hand, 1);
      if (pair > 0.75) b.constrain(B, left, hand, 4 * pair - 3);
      right.copy(this.anchor);
      right.z -= this.slide;
      right.applyQuaternion(this.sword).add(hand);
      left.copy(reach.end).applyQuaternion(this.off).applyQuaternion(this.sword).add(hand);
      left.lerp(pose.free, 1 - pair);
      a.solve(A, right, -1, this.pole);
      b.solve(B, left, 1, pair > 0.01 ? 0.78 : 0.52);
      if (i === 3) break;
      roll = this.rollTo(a, facing, fresh ? null : this.previous, dt);
      this.sword.copy(facing).multiply(this.spin.setFromAxisAngle(forward, roll));
      if (pair > 0.01) {
        leftRoll = this.azimuth(b, this.sword, fresh || pair < 0.95 ? null : this.leftRoll + reach.foreA, dt) - reach.foreA;
        this.off.setFromAxisAngle(forward, leftRoll);
      }
    }
    this.previous = roll;
    this.leftRoll = leftRoll ?? 0;

    // Limit sleeve twist independently of the palm. It has no effect
    // on the elbow plane, wrist position or either prop anchor.
    const wrist = this.lift.copy(a.upper).multiply(a.lower).invert().multiply(this.sword).multiply(inverseRest);
    const start = fresh ? 0 : this.twist;
    const twist = clamp(start + shortest(2 * Math.atan2(wrist.y, wrist.w) - start), -1.65, 1.65);
    this.twist = fresh ? twist : this.twist + clamp(twist - this.twist, -22 * dt, 22 * dt);
    a.lower.multiply(this.rot.setFromAxisAngle(armY, this.twist));

    // The free glove is a closed fist. Align its thumb side with
    // the top of the forearm when it comes up to balance the step.
    const up = this.axis.copy(armY).applyQuaternion(this.rot.copy(b.upper).multiply(b.lower).invert());
    const z = this.direction.copy(forward).applyQuaternion(rest);
    const desired = shortest(Math.atan2(up.x, up.z) - Math.atan2(-z.x, z.z));
    const next = clamp(desired, -1.35, 1.35);
    this.freeRoll = fresh ? next : this.freeRoll + clamp(next - this.freeRoll, -12 * dt, 12 * dt);
    b.lower.multiply(this.rot.setFromAxisAngle(armY, 0.64 * this.freeRoll));
    b.end.setFromAxisAngle(armY, 0.36 * this.freeRoll);
  }
}
