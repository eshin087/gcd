// The mounted left glove is a separate, mirrored piece. It may turn
// around grip Z, but its centre (including any slide) belongs to the
// animator. Fit the socket and both arm plates to the same drawn pose.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { ease } from './phrases.js';

const v = () => new Vector3();
const axis = v(),
  slot = v(),
  goal = v(),
  old = v(),
  oldPole = v(),
  center = v(),
  prior = v();
const collar = v(),
  sternum = v();
const shoulder = v(),
  elbow = v(),
  pole = v(),
  dir = v(),
  fore = v(),
  ref = v(),
  crown = v();
const left1 = v(),
  left2 = v(),
  right1 = v(),
  right2 = v(),
  right3 = v(),
  fist = v();
const u = v(),
  w = v(),
  z = v(),
  lead = v(),
  out = v(),
  scratch = v();
const q = new Quaternion(),
  arc = new Quaternion();
const base = new Matrix4(),
  rotation = new Matrix4();
const clamp = (x) => Math.max(0, Math.min(1, x));
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const inside = (d, limit) => Math.max(0, 1 - d / limit) ** 2;

function pointDistance(a, b, p) {
  u.subVectors(b, a);
  const t = clamp(w.subVectors(p, a).dot(u) / Math.max(1e-8, u.lengthSq()));
  return w.addScaledVector(u, -t).length();
}
function clearance(a, b, c, d) {
  u.subVectors(b, a);
  z.subVectors(d, c);
  w.subVectors(a, c);
  const i = u.lengthSq(),
    j = z.lengthSq(),
    k = u.dot(z),
    p = w.dot(u),
    r = w.dot(z);
  const det = i * j - k * k;
  let t = det < 1e-9 ? 0 : clamp((k * r - j * p) / det);
  const h = clamp((r + t * k) / Math.max(j, 1e-8));
  t = clamp((k * h - p) / Math.max(i, 1e-8));
  return w.addScaledVector(u, t).addScaledVector(z, -h).length();
}

// The bracers are tapered and offset from the joints. Use the centres
// of the actual proximal and distal edge loops on the segmented gear.
function rightPlate(m) {
  right1.set(-0.027454, -0.075052, -0.012756).applyMatrix4(m);
  right2.set(-0.060243, -0.215106, -0.007788).applyMatrix4(m);
}
function leftPlate(m) {
  left1.set(-0.011299, -0.09847, -0.004205).applyMatrix4(m);
  left2.set(-0.00723, -0.259501, 0.006546).applyMatrix4(m);
}

export class Pair {
  prop = v();
  target = v();
  endpoint = v();
  constructor(graph) {
    this.hand = graph.off && graph.add(graph.off.mesh);
  }
  // The production glove can finish sliding during a paused animation
  // clock. Reuse the fitted turn while retaining its current socket.
  present() {
    const { hand } = this;
    if (!hand) return;
    hand.local.copy(hand.node.matrix);
    if (this.swivel && hand.node.visible) hand.local.multiply(rotation.makeRotationZ(this.swivel));
  }
  solve(actor, dt, fresh, engaged, slam, short) {
    const { graph, left, right, entry, chest, skull } = actor;
    const { hand } = this;
    left.targetPlane = null;
    if (!hand) return;
    this.swivel = 0;
    if (fresh || !engaged || !slam || !right.fill) {
      this.last = null;
      return;
    }
    const { off } = graph;
    const raw = hand.node.rotation.z;
    base.multiplyMatrices(entry.change, hand.source);
    // With fewer samples across the catch, include the whole forearm
    // clearance check below even on a short raise.
    if (short && !right.coarse) {
      // A short catch comes up underneath. Use the angle between the
      // model's forearm line and its wrist centre, in glove coordinates.
      const align = off.foreA - Math.atan2(off.end.y, off.end.x);
      this.swivel = align;
      slot.copy(off.end).applyMatrix4(base.multiply(rotation.makeRotationZ(align)));
      left.goal.copy(left.source).lerp(slot, 0.95).sub(left.start).clampLength(0, left.span).add(left.start);
      this.last = null;
      return;
    }
    base.multiply(rotation.makeRotationZ(-raw));
    center.setFromMatrixPosition(base);
    axis.set(0, 0, 1).transformDirection(base);
    const swing = this.last == null ? 0 : axis.angleTo(this.prop);
    this.prop.copy(axis);
    this.limit = dt * (23 + 20 * this.unwrap) + 0.61 * swing;
    // As the sweep gathers speed, avoid winding the glove farther
    // around the grip just before release. Preserve the normal solve
    // on small motions and very wide, near-opposite samples.
    this.carry = this.sweep ? ease((swing - 0.55) / 0.12) * ease((1.12 - swing) / 0.24) : 0;
    this.slow = dt < 0.004;
    this.cost = Infinity;
    this.raw = raw;
    this.left = left;
    this.off = off;
    crown.copy(skull);
    collar.set(0, -0.015, -0.054).applyMatrix4(actor.head.local).applyMatrix4(chest.solved);
    sternum.set(0, 0.045, -0.024).applyMatrix4(chest.solved);
    rightPlate(right.lower.solved);
    right3.copy(right.fill.cB).applyMatrix4(right.glove.local).applyMatrix4(entry.mount.solved);
    fist.setFromMatrixPosition(right.glove.source);
    q.setFromRotationMatrix(chest.solved).multiply(arc.copy(left.basis).invert());
    old.copy(left.oldAxis).applyQuaternion(q);
    oldPole.copy(left.pole).applyQuaternion(q);
    prior.copy(left.oldElbow).applyQuaternion(q).add(left.start);
    ref.set(1, -0.4, 0.4).transformDirection(chest.solved);
    shoulder.copy(left.start).applyMatrix4(rotation.copy(base).invert());
    this.aim = Math.atan2(shoulder.y, shoulder.x) - Math.atan2(off.end.y, off.end.x);
    this.turn = dt * (short && right.forward < 0.55 ? 18 : 20);
    this.trial(raw);
    this.trial(this.aim);
    if (this.last != null) {
      this.trial(this.last);
      this.trial(this.last + this.limit);
      this.trial(this.last - this.limit);
    }
    for (let i = -12; i < 12; i++) this.trial(raw + (i * Math.PI) / 12);
    const chosen = this.angle;
    for (let i = -3; i <= 3; i++) this.trial(chosen + (i * Math.PI) / 72);
    if (!Number.isFinite(this.cost)) return;
    this.last = this.angle;
    left.goal.copy(this.endpoint);
    // At full extension the sleeve can pass through the hood while the
    // palm still sits beyond reach. Let the shoulder blade carry the
    // grip forward and leave a few mm of bend for the elbow to clear.
    const follow = this.follow;
    if (follow) {
      dir.subVectors(left.goal, left.start).normalize();
      shoulder.copy(left.upper.node.position).applyMatrix4(chest.solved).addScaledVector(dir, 0.015);
      left.start.lerp(shoulder, follow);
      left.goal.lerp(shoulder.addScaledVector(dir, left.span - 0.005), follow);
    }
    left.targetPlane = this.target;
    this.swivel = wrap(this.angle - raw);
  }
  trial(angle) {
    const { left, off, last } = this;
    const delta = last == null ? 0 : wrap(angle - last);
    if (last != null && this.slow && Math.abs(delta) > this.limit + 0.001) return;
    const x = Math.cos(angle),
      y = Math.sin(angle),
      e = off.end;
    slot.set(x * e.x - y * e.y, y * e.x + x * e.y, e.z).applyMatrix4(base);
    goal.copy(left.source).lerp(slot, 0.97).sub(left.upper.position).clampLength(0, left.span).add(left.upper.position);
    dir.subVectors(goal, left.start);
    const reach = Math.min(dir.length(), left.span - 1e-7);
    if (reach <= Math.abs(left.a - left.b)) return;
    dir.normalize();
    goal.copy(left.start).addScaledVector(dir, reach);
    const h = 0.5 * (reach + (left.a * left.a - left.b * left.b) / reach);
    const radius = Math.sqrt(Math.max(0, left.a * left.a - h * h));
    const offset = slot.distanceTo(goal);
    const travel = Math.max(0, Math.abs(delta) - this.limit);
    const nearer =
      inside(slot.distanceTo(fist), 0.128) +
      inside(clearance(slot, center, right1, right2), 0.132) +
      inside(pointDistance(right1, right2, slot), 0.117) +
      2 * inside(pointDistance(center, slot, crown), 0.239);
    // Bound the penalty so actual reach and clearance can still win.
    // Keep the palm steady while the socket is close. At the end of
    // reach allow it to turn, but discourage a single large reversal.
    const follow = this.carry * ease((offset - 0.045) / 0.035);
    const steady = (this.carry - follow) * Math.min(8, 35 * Math.abs(delta)) + this.carry * 36 * travel * travel;
    const turn = this.unwrap || this.relax ? wrap(angle - this.raw) : 0;
    const unfold = 34 * this.unwrap * Math.max(0, 1.67 - turn) ** 2;
    const release = 60 * this.relax * Math.max(0, turn - 0.85) ** 2;
    const score =
      release +
      steady +
      unfold +
      0.42 * (1 - Math.cos(angle - this.raw)) +
      0.18 * delta * delta +
      5 * travel * travel +
      1900 * offset * offset +
      3500 * Math.max(0, offset - 0.023) ** 2 +
      100 * nearer;
    if (score > this.cost) return;
    lead.copy(oldPole).applyQuaternion(q.setFromUnitVectors(old, dir));
    out.copy(left.start).addScaledVector(dir, h);
    fore.copy(slot).sub(center).normalize();
    // Predict the same carried elbow circle as Limb.solve. A straight
    // arm has very little choice here, so allow the grip to turn first.
    for (let i = -2; i <= 2; i++) {
      const step = i * this.turn * 0.5;
      pole.copy(lead).applyQuaternion(arc.setFromAxisAngle(dir, step));
      elbow.copy(out).addScaledVector(pole, radius);
      left1.copy(elbow).lerp(goal, 0.355);
      left2.copy(elbow).lerp(goal, 0.94);
      const tilt = 1 - scratch.subVectors(elbow, goal).normalize().dot(fore);
      const pressure =
        inside(clearance(left1, left2, right1, right2), 0.148) +
        inside(clearance(left1, left2, right2, right3), 0.122) +
        inside(pointDistance(left1, left2, fist), 0.135) +
        inside(pointDistance(left1, left2, right3), 0.115) +
        2 * inside(pointDistance(left1, left2, crown), 0.268) +
        3 * inside(pointDistance(elbow, left2, collar), 0.255) +
        0.5 * inside(pointDistance(elbow, left2, sternum), 0.18);
      const value =
        score +
        1.65 * tilt +
        0.8 * (1 - ref.dot(pole)) +
        70 * pressure +
        8 * elbow.distanceToSquared(prior) +
        1.4 * step * step;
      if (value < this.cost) {
        this.cost = value;
        this.angle = angle;
        this.follow = follow;
        this.target.copy(pole);
        this.endpoint.copy(goal);
      }
    }
  }
}

// Turn the entire arm about shoulder-to-hand. Both endpoints stay fixed,
// including the exact 24 cm left wrist and 27 cm hand guide.
const a0 = v(),
  a1 = v(),
  b0 = v(),
  b1 = v(),
  poleL = v(),
  poleR = v();
const adjust = new Matrix4();
const back = v(),
  ribs = v(),
  test = v();

function insideRibs(arm, axis, turn, reach) {
  test.copy(arm.mid).sub(arm.start).applyQuaternion(q.setFromAxisAngle(axis, turn)).add(arm.start);
  return Math.max(0, reach - clearance(test, arm.goal, back, ribs)) ** 2;
}
function swingPlate(a, b, arm, axis, turn) {
  q.setFromAxisAngle(axis, turn);
  a.sub(arm.start).applyQuaternion(q).add(arm.start);
  b.sub(arm.start).applyQuaternion(q).add(arm.start);
}

function align(arm, axis, angle, chest) {
  if (Math.abs(angle) < 1e-6) return;
  adjust.makeRotationAxis(axis, angle);
  adjust.setPosition(scratch.copy(arm.start).applyMatrix4(adjust).negate().add(arm.start));
  arm.upper.solved.premultiply(adjust);
  arm.lower.solved.premultiply(adjust);
  arm.upper.relative(chest);
  arm.lower.relative(arm.upper);
}

export function sleeveRoom(actor, dt, fresh, finish, flick) {
  const { left, right, chest, pair } = actor;
  if (!right.fill || !pair.hand) return 0;
  if (fresh) pair.turnL = pair.turnR = 0;
  const l = pair.turnL || 0,
    r = pair.turnR || 0;
  rightPlate(right.lower.source);
  leftPlate(left.lower.source);
  const source = clearance(left1, left2, right1, right2);
  const target = Math.min(0.115, source + 0.003);
  rightPlate(right.lower.solved);
  leftPlate(left.lower.solved);
  const gap = clearance(left1, left2, right1, right2);
  // Preserve the room in the source where a carried elbow would cut
  // through the torso. Keep the original clearance during authored tucks.
  back.copy(actor.spine.position);
  ribs.set(0, 0.2, 0).applyMatrix4(chest.source);
  const nearL = Math.min(0.155, clearance(left.lower.position, left.source, back, ribs));
  const nearR = Math.min(0.155, clearance(right.lower.position, right.source, back, ribs));
  back.setFromMatrixPosition(actor.spine.solved);
  ribs.set(0, 0.2, 0).applyMatrix4(chest.solved);
  if (
    gap >= target &&
    !l &&
    !r &&
    clearance(left.mid, left.goal, back, ribs) >= nearL - 0.009 &&
    clearance(right.mid, right.goal, back, ribs) >= nearR - 0.009
  )
    return gap;
  poleL.subVectors(left.goal, left.start).normalize();
  poleR.subVectors(right.goal, right.start).normalize();
  // At full grip the inside edge can remain caught even at the last
  // sample. Give only that edge a little more room as the gap closes.
  const extra = finish && r < -0.42 ? Math.min(0.08, 8 * Math.max(0, 0.074 - gap)) : 0;
  const step = 0.145;
  let rating = Infinity,
    L = 0,
    R = 0,
    room = gap;
  // Use the unmodified pose as a clearance reference. Prefer to adjust
  // the free arm, keeping any wrist turn small on a constrained grip.
  for (let i = -4; i <= 4; i++) {
    const x = i * step;
    a0.copy(left1);
    a1.copy(left2);
    swingPlate(a0, a1, left, poleL, x);
    const tL = insideRibs(left, poleL, x, nearL);
    for (let j = -3; j <= 3; j++) {
      const y = j * step - (j === -3 ? extra : 0);
      b0.copy(right1);
      b1.copy(right2);
      swingPlate(b0, b1, right, poleR, y);
      const d = clearance(a0, a1, b0, b1);
      const tR = insideRibs(right, poleR, y, nearR);
      const movement = (x - l) ** 2 + (y - r) ** 2;
      const excessL = Math.max(0, Math.abs(x - l) - dt * 13);
      const excessR = Math.max(0, Math.abs(y - r) - dt * 11);
      const cost =
        Math.max(0, target - d) ** 2 * 6200 +
        Math.max(0, Math.min(target, 0.074) - d) ** 2 * 35000 +
        x * x +
        2 * y * y +
        movement * 0.55 +
        29 * (excessL * excessL + excessR * excessR) +
        340 * (tL + tR);
      if (cost < rating) {
        rating = cost;
        L = x;
        R = y;
        room = d;
      }
    }
  }
  pair.turnL = L;
  pair.turnR = R;
  align(left, poleL, L, chest);
  // As the free hand comes back after the flick, the first inward step
  // can leave the inner edges touching. Refine only the right elbow
  // around its fixed endpoints. Keep the discrete history for the next draw.
  if (flick && source >= target && R === -step && room < target) {
    R -= ease((right.goal.z - 0.17) / 0.04) * Math.min(0.06, 12 * (target - room));
  }
  align(right, poleR, R, chest);
  return room;
}

const restored = new Quaternion(),
  local = new Vector3(),
  scale = new Vector3();
function mixPart(frame, k) {
  if (!frame) return;
  const n = frame.node;
  if (!k) {
    frame.local.copy(n.matrix);
    return;
  }
  frame.local.decompose(local, restored, scale);
  local.lerp(n.position, 1 - k);
  restored.slerp(n.quaternion, 1 - k);
  frame.local.compose(local, restored, scale);
}

function roomCost(arm, fore) {
  rightPlate(adjust.makeRotationFromQuaternion(fore).setPosition(arm.mid));
  const d = clearance(left1, left2, right1, right2);
  return 12000 * Math.max(0, arm.clearance - d) ** 2;
}

export function easeMount(actor, k) {
  const { right, body } = actor;
  mixPart(actor.head, k);
  mixPart(actor.spine, k);
  mixPart(actor.chest, k);
  mixPart(right.upper, k);
  mixPart(right.lower, k);
  const chain = rotation
    .copy(body.source)
    .multiply(actor.pelvis.local)
    .multiply(actor.spine.local)
    .multiply(actor.chest.local);
  right.upper.solved.multiplyMatrices(chain, right.upper.local);
  right.lower.solved.multiplyMatrices(right.upper.solved, right.lower.local);
  right.mid.setFromMatrixPosition(right.lower.solved);
  right.sleeve.setFromRotationMatrix(right.upper.solved).normalize();
  leftPlate(actor.left.lower.source);
  rightPlate(right.lower.source);
  right.clearance = Math.min(0.128, clearance(left1, left2, right1, right2));
  right.roomCost = roomCost;
}

export function fadeGrip(actor, k) {
  const { left, pair } = actor;
  pair.turnL = pair.turnR = 0;
  mixPart(left.upper, k);
  mixPart(left.lower, k);
  mixPart(left.wrist, k);
}
