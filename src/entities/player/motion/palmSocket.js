// Presentation-space effector solve for a segmented costume. Read the centres
// of the garment openings, not the much farther IK marker at the grasp.
// All vectors live in the unprojected actor frame unless stated otherwise.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { ease } from './phrases.js';
import { Palm as LegacyPalm } from './palm.js';

const v = () => new Vector3();
const leftCuff = new Vector3(-0.00723, -0.259501, 0.006546);
const rightCuff = new Vector3(-0.060243, -0.215106, -0.007788);
const leftHeel = new Vector3(0.087236, 0.088047, -0.042221);
const rightHeel = new Vector3(0.088047, 0.087236, -0.042221);
const up = new Vector3(0, 1, 0);
const shoulder = v(),
  elbow = v(),
  hand = v(),
  axis = v(),
  line = v(),
  radial = v(),
  desired = v(),
  pole = v(),
  joint = v(),
  socket = v();
const dir = v(),
  old = v(),
  side = v(),
  transverse = v(),
  centre = v(),
  actual = v(),
  from = v(),
  to = v(),
  cross = v(),
  axisY = v(),
  local = v();
const mat = new Matrix4(),
  world = new Matrix4(),
  inv = new Matrix4(),
  rot = new Matrix4();
const turn = new Quaternion(),
  swing = new Quaternion(),
  restQ = new Quaternion();
const cap = (x, n) => Math.min(n, Math.max(-n, x));
const angle = (a, b, n) => Math.atan2(cross.crossVectors(a, b).dot(n), a.dot(b));
function align(frame, a, b, c, d) {
  from.subVectors(b, a).normalize();
  to.subVectors(d, c).normalize();
  rot.makeRotationFromQuaternion(turn.setFromUnitVectors(from, to));
  frame.solved.premultiply(rot).setPosition(c);
}

// Decide which surface of the glove leads the motion. The twist is
// continuous through axial reaches even as the elbow crosses the axis.
function follow(h, p, arm, glove, fit, dt, fresh, amount) {
  const left = fit.left,
    name = p.atk?.def.name,
    t = p.atk?.t;
  world.multiplyMatrices(h.entry.mount.solved, glove.local);
  hand.setFromMatrixPosition(world);
  axis.set(0, 0, 1).transformDirection(world);
  shoulder.setFromMatrixPosition(arm.upper.solved);
  elbow.setFromMatrixPosition(arm.lower.solved);
  line.subVectors(elbow, hand).normalize();
  side.set(left ? 1 : 0, left ? 0 : 1, 0).transformDirection(world);
  // The index roots and the heel are diagonally offset in the source mesh.
  radial.copy(line).projectOnPlane(axis);
  const freedom = radial.length();
  radial.normalize().applyAxisAngle(axis, left ? -0.78 : 0.78);
  const continuing = fit.active && !fresh;
  if (continuing) {
    swing.setFromUnitVectors(fit.z, axis);
    old.copy(fit.back).applyQuaternion(swing).projectOnPlane(axis).normalize();
  } else old.copy(side);
  if (freedom < 1e-5) radial.copy(old);
  let aim = angle(old, radial, axis) * (0.14 + 0.86 * ease((freedom - 0.08) / 0.52));
  if (!left && p.state === 'attack' && !p.atk.rip) {
    let weight = 0;
    if (name === 'risingCut') weight = ease((t + 0.005) / 0.082);
    if (name === 'whirl') weight = 1 - ease((t - 0.21) / 0.09);
    if (name === 'fallingCut') weight = ease((t - 0.214) / 0.09);
    if (weight > 0) {
      desired.copy(up).projectOnPlane(axis);
      weight *= ease(desired.length() / 0.46);
      desired.normalize();
      // The back of the hand travels above the palm through the return.
      // Leave the plane through the overhead turn, keeping the pinkie forward.
      if (name === 'whirl') desired.applyAxisAngle(axis, -0.52 * ease((0.138 - t) / 0.1));
      const delta = angle(old, desired, axis);
      aim = delta + (1 - weight) * Math.atan2(Math.sin(aim - delta), Math.cos(aim - delta));
    }
  }
  const speed = continuing ? dt * (left ? 21 : 31) + 0.025 : Math.PI;
  old.applyAxisAngle(axis, cap(aim, speed));
  // The projected elbow may change side on a single tick. Do not
  // point the heel through the captured prop to satisfy the facing cue.
  const drift = angle(radial, old, axis);
  const poseOver =
    !left && p.state === 'attack' && !p.atk.rip && (name === 'risingCut' || (name === 'whirl' && t < 0.245));
  let margin = poseOver ? 1.8 : 1 + 0.27 * ease((0.5 - freedom) / 0.4);
  if (poseOver && name === 'risingCut') margin -= 0.42 * ease((t - 0.139) / 0.107);
  old.applyAxisAngle(axis, cap(drift, margin) - drift);
  let correction = angle(side, old, axis) * amount;
  if (left) {
    // Ease the transverse slot offset to zero during a closing motion.
    h.pair.swivel += correction;
  }
  glove.local.multiply(mat.makeRotationZ(correction));
  // Keep the glove seated during a reversal. Limit rotation in mount
  // space as well as in chest space so a fast yaw cannot unwind the wrist.
  if (!left && name === 'db:whirl' && continuing) {
    from.set(0, 1, 0).transformDirection(glove.local);
    const d = angle(fit.mountDir, from, axisY.set(0, 0, 1));
    const slow = cap(d, Math.min(2.95, 1.51 + Math.max(0, 0.032 - dt) * 96)) - d;
    correction += slow;
    glove.local.multiply(mat.makeRotationZ(slow));
  }
  fit.mountDir.set(0, 1, 0).transformDirection(glove.local);
  fit.z.copy(axis);
  fit.back.copy(side).applyAxisAngle(axis, correction);
  mat.copy(glove.local);
  if (left) {
    // Keep the authored socket for simulation and align only the drawn mesh.
    const e = mat.elements;
    fit.offset.set(-(e[0] * e[12] + e[1] * e[13]), -(e[4] * e[12] + e[5] * e[13]), 0);
    e[12] = e[13] = 0;
  }
  world.multiplyMatrices(h.entry.mount.solved, mat);
  inv.copy(world).invert();
}

// Intersect the two length spheres at the wrist target. Retain the authored
// side of the hinge, with the amount of correction bounded on an extended arm.
function seat(h, arm, fit, amount, p, dt, continues) {
  const cuff = fit.left ? leftCuff : rightCuff;
  const length = cuff.length(),
    upper = arm.a;
  const pivot = fit.left ? leftHeel : rightHeel;
  dir.copy(pivot).normalize();
  local.copy(line).transformDirection(inv);
  turn.setFromUnitVectors(dir, local);
  const theta = restQ.angleTo(turn);
  const over = !fit.left && p.state === 'attack' && p.atk.def.name === 'whirl';
  const capFlex = over ? 1.32 : p.atk?.def.name === 'risingCut' ? 1.19 + 0.23 * ease((p.atk.t - 0.138) / 0.093) : 1.07;
  fit.flex.copy(restQ).slerp(turn, amount * Math.min(0.86, capFlex / Math.max(0.001, theta)));
  // Leave enough transverse room for the heel and the plate. A reach
  // parallel to the shaft needs a bend, not an inlet centred on the shaft.
  transverse.copy(dir).applyQuaternion(fit.flex);
  if (!fit.left && transverse.z < -0.911) {
    transverse.setZ(0).normalize().multiplyScalar(0.412).setZ(-0.911).normalize();
    fit.flex.setFromUnitVectors(dir, transverse);
  }
  fit.shift.set(0, 0, 0);
  socket.copy(pivot).applyQuaternion(fit.flex).applyMatrix4(world);
  // Keep a small space for the lining, with a real point for each cuff.
  socket.addScaledVector(line, fit.left ? 0.001 : 0.008);
  axisY.subVectors(socket, shoulder);
  const d = axisY.length();
  if (d < 0.075) return;
  axisY.divideScalar(d);
  const reach = Math.min(upper + length - 0.001, Math.max(0.08, d));
  pole.subVectors(elbow, shoulder).projectOnPlane(axisY);
  if (pole.lengthSq() < 0.00001) return;
  const along = (reach * reach + upper * upper - length * length) / (2 * reach);
  joint
    .copy(shoulder)
    .addScaledVector(axisY, along)
    .addScaledVector(pole.normalize(), Math.sqrt(Math.max(0, upper * upper - along * along)));
  // Do not create a second elbow swing when a grip switches hands.
  const step = joint.distanceTo(elbow);
  joint.lerp(elbow, 1 - amount * Math.min(0.84, 0.08 / Math.max(0.0001, step)));
  joint.sub(shoulder).setLength(upper).add(shoulder);
  // A tumble can flip the actor by almost a half-turn. Bound the
  // elbow swing in chest space and carry that limit into the first cut.
  if (!fit.left && continues && (p.state === 'roll' || p.atk?.def.name === 'rollCut')) {
    from.copy(fit.hinge).applyMatrix4(h.chest.solved).sub(shoulder).normalize();
    to.subVectors(joint, shoulder).normalize();
    const a = from.angleTo(to);
    if (a > 0.0001) {
      turn.setFromUnitVectors(from, to);
      from.applyQuaternion(swing.identity().slerp(turn, Math.min(1, (dt * 25) / a)));
      joint.copy(shoulder).addScaledVector(from, upper);
    }
  }
  fit.hinge.copy(joint).applyMatrix4(mat.copy(h.chest.solved).invert());
  actual.copy(cuff).applyMatrix4(arm.lower.solved);
  centre.copy(socket).sub(joint).setLength(length).add(joint);
  const swingBy = from.subVectors(actual, elbow).angleTo(to.subVectors(centre, joint));
  const k = amount * Math.min(1, 0.64 / Math.max(0.0001, swingBy));
  desired.copy(actual).sub(elbow).add(joint).lerp(centre, k);
  align(arm.upper, shoulder, elbow, shoulder, joint);
  align(arm.lower, elbow, actual, joint, desired);
  if (!fit.left && p.state === 'attack' && p.atk.def.name === 'risingCut' && !p.atk.rip) {
    from.set(0, -1, 0).transformDirection(arm.lower.solved);
    const k = ease(p.atk.t / 0.045) * ease((0.157 - p.atk.t) / 0.059);
    const y = from.y + k * (cap(from.y, 0.235) - from.y);
    to.copy(from)
      .setY(0)
      .setLength(Math.sqrt(Math.max(0, 1 - y * y)))
      .setY(y);
    rot.makeRotationFromQuaternion(turn.setFromUnitVectors(from, to));
    arm.lower.solved.premultiply(rot).setPosition(joint);
  }
  arm.upper.relative(h.chest);
  arm.lower.relative(arm.upper);
  // The inlet can absorb a small residual, not a rotated or stretched fist.
  actual.copy(cuff).applyMatrix4(arm.lower.solved);
  fit.shift
    .subVectors(actual, socket)
    .transformDirection(inv)
    .multiplyScalar(amount * Math.min(0.019, 0.6 * actual.distanceTo(socket)));
  fit.cB.copy(fit.rest).applyQuaternion(fit.flex).add(fit.shift);
}

export class Palm extends LegacyPalm {
  z = v();
  mountDir = v();
  hinge = v();
  back = v();
  active = false;
  offset = v();
  fit(h, p, dt, fresh) {
    this.offset.set(0, 0, 0);
    const left = this.left,
      arm = left ? h.left : h.right,
      glove = left ? h.pair.hand : arm.glove;
    const { state, atk, anim } = p,
      clip = anim.atkAnim?.clip;
    const duel = atk?.rip?.db && (state === 'attack' || state === 'heavy');
    const aerial = state === 'flurry' && p.flurry?.art === 'heavensplit' && p.flurry.air;
    const chain =
      state === 'attack' &&
      !atk?.rip &&
      !atk?.exec &&
      ['drawCut', 'flatBackhand', 'flipCut', 'straightThrustB', 'heavyCrush', 'rollCut'].includes(clip);
    const join = state === 'parry' && p.parryRun >= 7;
    const following = this.active && !fresh;
    const end = following && state === 'idle' && p.stateT < 0.39 && anim.fidget?.name !== 'toss';
    const drop = following && state === 'plunge';
    const fill = h.graph.wrist;
    if (left && chain && clip === 'flatBackhand' && !h.graph.off?.mesh.visible) {
      // Follow the open hand around the passing arc, retaining both link lengths.
      const w = ease((atk.t - 0.039) / 0.041) * ease((0.146 - atk.t) / 0.046);
      if (w) {
        elbow.setFromMatrixPosition(arm.lower.solved);
        from.set(0, -1, 0).transformDirection(arm.lower.solved);
        to.copy(from)
          .addScaledVector(up, -0.68 * w)
          .normalize();
        rot.makeRotationFromQuaternion(turn.setFromUnitVectors(from, to));
        arm.lower.solved.premultiply(rot).setPosition(elbow);
        arm.lower.relative(arm.upper);
      }
    }
    if (
      !glove?.node.visible ||
      !fill ||
      glove.node.parent !== h.entry.mount.node ||
      anim.toss?.eff ||
      !(chain || duel || aerial || join || end || drop || state === 'roll')
    ) {
      this.active = false;
      super.fit(h, p, dt, fresh);
      return;
    }
    this.weight = end ? ease((0.39 - p.stateT) / 0.19) : 1;
    this.roll = 0;
    this.rest.copy(left ? leftHeel : fill.cB);
    follow(h, p, arm, glove, this, dt, fresh, this.weight);
    this.active = true;
    this.flex.identity();
    this.shift.set(0, 0, 0);
    this.cB.copy(this.rest);
    seat(h, arm, this, this.weight, p, dt, following);
    if (!left) {
      if (!this.lining) {
        this.lining = Object.create(fill);
        Object.assign(this.lining, { cB: this.cB, nB: v(), uB: v(), vB: v() });
      }
      for (const key of ['nB', 'uB', 'vB']) this.lining[key].copy(fill[key]).applyQuaternion(this.flex);
    }
  }
}
