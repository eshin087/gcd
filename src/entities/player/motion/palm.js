// The prop, glove and forearm are separate branches in the segmented model.
// Fit the hand in its own coordinates so that a camera change or a mirrored
// actor cannot change the result. Keep the original grip centres and slide.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { put, take } from '../points.js';
import { ease } from './phrases.js';

const v = () => new Vector3();
const inv = new Matrix4(),
  part = new Matrix4(),
  rotate = new Matrix4();
const fore = v(),
  heel = v(),
  target = v(),
  direction = v(),
  up = v(),
  radial = v();
const turn = new Quaternion(),
  flat = new Quaternion(),
  identity = new Quaternion();
const localPoint = v(),
  norm = v();
const support = new Vector3(0.087236, 0.088047, -0.042221);
const sleeve = new Vector3(-0.00723, -0.259501, 0.006546);
const cap = (x, n) => Math.min(n, Math.max(-n, x));

function strength(p) {
  const { state, atk, anim, flurry } = p;
  if ((Number.isFinite(anim.revToss) && anim.revToss < 1) || anim.toss?.eff) return 0;
  if (state === 'parry' && p.parryRun >= 7) return ease((0.21 - p.stateT) / 0.06);
  if (state === 'flurry' && flurry.air && flurry.art === 'heavensplit')
    return ease(p.stateT / 0.055) * (flurry.i === flurry.cuts ? ease((2.18 - p.flurryAnim.u) / 0.42) : 1);
  if (state !== 'attack' || !atk || atk.rip || atk.exec) return 0;
  const { name, windup, active, recovery } = atk.def,
    clip = anim.atkAnim?.clip;
  if (
    !(
      (name === 'rollCut' && clip === 'rollCut') ||
      (name === 'fallingCut' && clip === 'drawCut') ||
      (name === 'risingCut' && clip === 'flatBackhand') ||
      (name === 'whirl' && clip === 'flipCut') ||
      (name === 'stab' && clip === 'straightThrustB') ||
      (name === 'slam' && clip === 'heavyCrush')
    )
  )
    return 0;
  return ease(atk.t / 0.055) * ease((windup + active + recovery - atk.t) / 0.084);
}

export class Palm {
  weight = 0;
  shift = v();
  roll = 0;
  flex = new Quaternion();
  rest = v();
  cB = v();
  constructor(left) {
    this.left = left;
  }
  // The fitting rotation is a presentation offset. Never feed the result
  // back to the two-bone solver or increment it on a paused frame.
  fit(actor, p, dt, fresh) {
    const left = this.left,
      arm = left ? actor.left : actor.right;
    const glove = left ? actor.pair.hand : arm.glove,
      mount = actor.entry.mount;
    const fill = actor.graph.wrist;
    const prev = fresh ? 0 : this.roll;
    this.weight = this.roll = 0;
    if (!glove?.node.visible || !fill || glove.node.parent !== mount.node) return;
    const state = p.state,
      toss = p.anim.toss;
    this.rest.copy(left ? support : fill.cB);
    inv.multiplyMatrices(mount.solved, glove.local).invert();
    part.multiplyMatrices(inv, arm.lower.solved);
    fore.set(0, 1, 0).transformDirection(part);
    heel.copy(left ? sleeve : fill.cA).applyMatrix4(part);
    // In flight the detached glove can pivot freely about its own inlet.
    // Raise the entire hand, leaving the point sewn into the sleeve fixed.
    if (!left && state === 'idle' && toss?.live && toss.eff > 0 && p.anim.fidget?.name === 'toss') {
      const t = p.anim.fidget.t;
      const w = ease((t - 0.666) / 0.089) * ease((1.65 - t) / 0.17);
      direction.copy(this.rest).normalize();
      turn.setFromUnitVectors(direction, fore);
      turn.rotateTowards(identity, Math.max(0, turn.angleTo(identity) - 0.77));
      turn.slerp(identity, 1 - w);
      target.copy(this.rest).applyQuaternion(turn).negate().add(this.rest);
      glove.local.multiply(rotate.makeRotationFromQuaternion(turn).setPosition(target));
      return;
    }
    const amount = strength(p);
    if (!amount) return;
    this.weight = amount;
    const rising = state === 'parry' ? 0.55 : p.atk?.def.name === 'rollCut' ? 0.44 * ease((p.atk.t - 0.17) / 0.085) : 0;
    up.set(0, 1, 0).transformDirection(inv);
    target.copy(heel).normalize().multiplyScalar(0.42).addScaledVector(fore, 0.58).addScaledVector(up, -rising);
    radial.copy(this.rest).setZ(0).normalize();
    const reach = Math.hypot(target.x, target.y);
    const error = Math.atan2(radial.x * target.y - radial.y * target.x, radial.x * target.x + radial.y * target.y);
    let correction = cap(error, 1.32) * ease(reach / 0.34) * amount;
    // When the grip points along the arm, the elbow alone can't tell which
    // side of the palm is up. Carry the arc through the change of facing.
    let carry = 0,
      angle = 0;
    if (!left && state === 'attack') {
      const t = p.atk.t,
        name = p.atk.def.name;
      if (name === 'fallingCut') {
        carry = ease((t - 0.1) / 0.038) * ease((0.202 - t) / 0.043);
        angle = 2.34 - 1.15 * ease((t - 0.13) / 0.048);
      } else if (name === 'rollCut') {
        carry = ease((t - 0.22) / 0.055) * ease((0.419 - t) / 0.068);
        angle = 2.3 - 0.71 * ease((t - 0.231) / 0.109);
      }
    }
    if (carry) {
      const current = Math.atan2(glove.local.elements[1], glove.local.elements[0]);
      const diff = Math.atan2(Math.sin(angle - current), Math.cos(angle - current));
      correction += (cap(diff, 1.58) - correction) * carry;
    }
    // In a near-axial reach the transverse target may pass through zero.
    // Dampen that ambiguity instead of flipping the fingers to the other side.
    const limit = dt * 29 + (state === 'parry' ? 0.28 : 0.015);
    correction = cap(prev + cap(correction - prev, limit), 1.58 * amount);
    if (!left && p.atk?.def.name === 'slam') correction *= 0.3;
    this.roll = correction;
    if (left) actor.pair.swivel += correction;
    glove.local.multiply(rotate.makeRotationZ(correction));
    inv.multiplyMatrices(mount.solved, glove.local).invert();
    part.multiplyMatrices(inv, arm.lower.solved);
    fore.set(0, 1, 0).transformDirection(part);
    heel.copy(left ? sleeve : fill.cA).applyMatrix4(part);
    up.set(0, 1, 0).transformDirection(inv);
    // Skin the heel around a second joint behind the knuckles. Keep the
    // finger pads independent of the palm, especially during a tight fold.
    target
      .copy(heel)
      .normalize()
      .multiplyScalar(0.28)
      .addScaledVector(fore, 0.72)
      .addScaledVector(up, -rising)
      .normalize();
    direction.copy(this.rest).normalize();
    turn.setFromUnitVectors(direction, target);
    const theta = identity.angleTo(turn);
    this.flex.copy(identity).slerp(turn, amount * Math.min(0.95, 0.52 / Math.max(0.001, theta)));
    this.cB.copy(this.rest).applyQuaternion(this.flex);
    // A short fitted socket shares the lateral travel with the cloth.
    this.shift
      .copy(heel)
      .addScaledVector(fore, -0.009)
      .sub(this.cB)
      .multiplyScalar(0.39)
      .clampLength(0, 0.016)
      .multiplyScalar(amount);
    this.cB.add(this.shift);
    if (!left) {
      if (!this.lining) {
        this.lining = Object.create(fill);
        Object.assign(this.lining, { cB: this.cB, nB: v(), uB: v(), vB: v() });
      }
      for (const key of ['nB', 'uB', 'vB']) this.lining[key].copy(fill[key]).applyQuaternion(this.flex);
    }
  }
  skin(hand, points, normals) {
    if (!this.weight) return;
    if (!this.points) {
      this.points = points.slice();
      this.normals = normals.slice();
      this.weights = new Float32Array(points.length / 3);
      radial.copy(this.rest).setZ(0).normalize();
      for (let i = 0; i < this.weights.length; i++) {
        localPoint.fromArray(hand.points, 3 * i);
        this.weights[i] = ease((localPoint.dot(radial) - 0.041) / 0.065);
      }
    }
    this.points.set(points);
    this.normals.set(normals);
    for (let i = 0; i < this.weights.length; i++) {
      const k = 3 * i,
        w = this.weights[i];
      if (!w) continue;
      flat.copy(identity).slerp(this.flex, w);
      take(localPoint, points, k).applyQuaternion(flat).addScaledVector(this.shift, w);
      // (Math.hypot makes an object at every call: only near the bound.)
      const near = localPoint.x * localPoint.x + localPoint.y * localPoint.y < 0.0019;
      const radius = near ? Math.hypot(localPoint.x, localPoint.y) : 1;
      if (radius < 0.043) {
        const floor = Math.min(0.043, Math.hypot(points[k], points[k + 1]));
        const t = Math.max(1, floor / Math.max(0.0001, radius));
        localPoint.x *= t;
        localPoint.y *= t;
      }
      put(localPoint, this.points, k);
      put(take(norm, normals, k).applyQuaternion(flat), this.normals, k);
    }
  }
}
