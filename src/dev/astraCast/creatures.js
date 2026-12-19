// ADR-astra-cast. Keep the dragon's mouth, paws and claws and the machine's
// striking fists on the authored paths. Neither skeleton is a human duelist.
import { Vector3, Quaternion, Matrix4 } from 'three';
import { WHEEL_R } from '../../entities/enemies/hauler/body.js';
import { arch, ease, sat } from './shapes.js';
import { bracePaws, fittedWyrm, pawContacts } from './pawSupport.js';
import { bottom, clearFold, compressFold, fittedHauler } from './foldSupport.js';

const axis = new Vector3(), v = new Vector3();
const delta = new Quaternion(), counter = new Quaternion();
const inverse = new Matrix4();

// Turn the middle of a two-link chain around the line joining its ends.
// Counter-rotate the last joint so all descendants keep their source frame.
function bow(draw, a, b, c, angle) {
  if (!a || b?.parent !== a || c?.parent !== b || Math.abs(angle) < 1e-6) return;
  axis.copy(c.position).multiply(b.scale).applyQuaternion(b.quaternion).add(b.position);
  if (!(axis.lengthSq() > 1e-10)) return;
  draw.save(a);
  draw.save(c);
  delta.setFromAxisAngle(axis.normalize(), angle);
  a.quaternion.multiply(delta);
  counter.copy(b.quaternion).invert().multiply(delta.invert()).multiply(b.quaternion);
  c.quaternion.premultiply(counter);
}

function twist(draw, a, b, angle) {
  if (!a || b?.parent !== a || Math.abs(angle) < 1e-6 || !b.position.lengthSq()) return;
  draw.save(a);
  draw.save(b);
  delta.setFromAxisAngle(axis.copy(b.position).normalize(), angle);
  a.quaternion.multiply(delta);
  b.quaternion.premultiply(delta.invert());
}

export class WyrmPose {
  constructor(d) {
    this.d = d;
    this.arms = d.model.arms;
    this.legs = d.model.legs;
    this.bones = null;
    this.feet = null;
    this.holdPaws = false;
  }

  reset() {
    this.holdPaws = false;
  }

  bind() {
    const bones = this.bones = {};
    const fitted = fittedWyrm(this.d.glb);
    this.d.glb.holder.traverse(o => {
      if (fitted && o.isSkinnedMesh && !this.feet) this.feet = pawContacts(o);
      if (o.isBone) bones[o.name.replace(/^tripo(::)?/, '')] = o;
    });
    const limb = (prefix, side) => ({
      side, base: bones[prefix + 1], bend: bones[prefix + 2], end: bones[prefix + 3],
    });
    this.arms = [limb('0_Left_Limb_', 1), limb('0_Right_Limb_', -1)];
    this.legs = [limb('1_Left_Limb_', 1), limb('1_Right_Limb_', -1)];
  }

  apply(draw) {
    const weight = this.brace(draw);
    const d = this.d;
    if (!this.feet?.length || !d.glb?.ready) return weight;
    const action = d.brain.action;
    // A stagger can interrupt a deep breath. Keep supporting the crouch
    // until the paws clear the floor, including the first idle frame.
    if (action?.name === 'breath') this.holdPaws = true;
    else if ((action && action.name !== 'stagger') || (d.state !== 'combat' && d.state !== 'staggered')) this.holdPaws = false;
    if (this.holdPaws) {
      const before = draw.count;
      if (before) d.glb.holder.updateMatrixWorld(true);
      bracePaws(draw, d, this.feet);
      if (!action && draw.count === before) this.holdPaws = false;
    }
    return weight;
  }

  brace(draw) {
    const d = this.d, m = d.model, a = d.brain.action;
    if (d.glb?.ready && !this.bones) this.bind();
    const b = this.bones;
    if (!a || d.state === 'dying' || d.state === 'dead') return 0;
    const u = sat(a.t / Math.max(a.dur || 0, 0.01));
    const fire = a.name === 'breath' || a.name === 'fireball' || a.name === 'furnaceMaw';
    const wind = a.phase === 'windup' ? arch(u) : 0;
    const vent = a.phase === 'active' && fire ? arch(u) : 0;
    const easeOut = a.phase === 'recovery' ? arch(u) : 0;
    const load = wind * (fire ? 1 : 0.56) - vent * 0.82 + easeOut * 0.32;
    if (Math.abs(load) < 0.0001) return 0;
    const k = (a.side < 0 ? -1 : 1) * load;
    if (b) {
      bow(draw, b.Spine_0, b.Spine_1, b.Spine_2, 0.093 * k);
      twist(draw, b.bone_4, b.bone_5, -0.078 * k);
      bow(draw, b.wyrmTail_3, b.wyrmTail_4, b.wyrmTail_5, -0.12 * k);
    } else {
      twist(draw, m.chest, m.neckBase, 0.046 * k);
      // Turn the shoulder and wing mounts back with the ribcage twist.
      for (const arm of m.arms) this.mount(draw, arm.shoulder);
      for (const wing of m.wings) this.mount(draw, wing.root);
      bow(draw, m.neck[2], m.neck[3], m.neck[4], -0.09 * k);
      bow(draw, m.tail[3], m.tail[4], m.tail[5], -0.12 * k);
    }
    // Only the breathing brace opens the front elbows. The owner's pad roll,
    // swipe, bite and tail strikes keep their existing striking joints.
    if (fire) for (const l of this.arms) {
      bow(draw, l.base ?? l.humerus, l.bend ?? l.forearm, l.end ?? l.hand, 0.12 * l.side * load);
    }
    for (const l of this.legs) {
      bow(draw, l.base ?? l.thigh, l.bend ?? l.shin, l.end ?? l.meta, -0.105 * l.side * load);
    }
    return Math.abs(load);
  }

  mount(draw, node) {
    draw.save(node);
    node.position.applyQuaternion(delta);
    node.quaternion.premultiply(delta);
  }
}

// A tread is centred 0.02 above the tyre, with a 0.09 m high block in
// hauler/parts.js. The tank rolls on a track, never on its folded wheels.
const tread = WHEEL_R + 0.02 + 0.045;
const road = new Set(['truck', 'car', 'bike']);
// The axle can pass through the road as the cab rears and the rear legs
// unfold. At the hip, clearance is a*cos(theta)+b*sin(theta) in the plane of
// its hinge. Take the first admissible arc, keeping the chain lengths fixed.
function foldFloor(hip, point, height) {
  const e = hip.matrixWorld.elements;
  v.setFromMatrixPosition(point.matrixWorld).applyMatrix4(inverse);
  const a = e[5] * v.y + e[9] * v.z, b = e[9] * v.y - e[5] * v.z;
  const h = height - e[13] - e[1] * v.x;
  if (a >= h) return 0;
  const radius = Math.hypot(a, b);
  if (radius < 1e-5) return 0;
  const theta = Math.atan2(b, a);
  return Math.max(0, (theta < 0 ? theta + 2 * Math.PI : theta) - Math.acos(Math.max(-1, Math.min(1, h / radius))));
}

// Rigid batching keeps the source meshes on their joints. Use their actual
// tread and boot vertices (including bank angle) for the last few centimetres.
function surfaces(node) {
  const result = [];
  node.traverse(o => {
    if (o.isMesh && o.geometry?.attributes.position && !o.userData.rigidBatch) result.push(o);
  });
  return result;
}

// The sculpt's legs are shorter than the block rig's. Its crouches can
// put the entire rigid boot under the road. Keep the horizontal footprint,
// hinge lengths and boot attitude by shortening the reach at the knee.
const upper = new Vector3(), lower = new Vector3(), bend = new Vector3();
const thigh = new Quaternion(), shin = new Quaternion(), leg = new Quaternion();
function support(draw, link, weight) {
  const { hip, knee, ankle, faces } = link;
  const lift = -bottom(faces) * weight;
  if (!(lift > 1e-5)) return;
  inverse.copy(hip.parent.matrixWorld).invert();
  upper.copy(knee.position).applyQuaternion(hip.quaternion);
  leg.copy(hip.quaternion).multiply(knee.quaternion);
  lower.copy(ankle.position).applyQuaternion(leg);
  const a = upper.length(), b = lower.length();
  axis.setFromMatrixPosition(ankle.matrixWorld);
  axis.y += lift;
  axis.applyMatrix4(inverse).sub(hip.position);
  const c = axis.length();
  if (c >= a + b || c <= Math.abs(a - b) + 1e-5) return;
  axis.normalize();
  const along = (a * a + c * c - b * b) / (2 * c);
  // Preserve the source bend as the reach changes. Extend a nearly
  // straight leg's ill-defined pole with its toe direction. A planted
  // foot can turn across the knee in the deeper crouches.
  bend.addVectors(upper, lower).normalize();
  v.copy(upper).addScaledVector(bend, -upper.dot(bend));
  const amount = ease(v.length() / (0.26 * a));
  v.normalize().applyQuaternion(delta.setFromUnitVectors(bend, axis));
  if (link.toe) bend.copy(link.toe.position);
  else bend.set(0, 0, 1);
  bend.applyQuaternion(ankle.quaternion).applyQuaternion(leg);
  bend.addScaledVector(axis, -bend.dot(axis));
  v.lerp(bend.normalize(), 1 - amount);
  if (v.lengthSq() < 1e-9) return;
  v.setLength(Math.sqrt(Math.max(0, a * a - along * along))).addScaledVector(axis, along);
  thigh.setFromUnitVectors(upper.normalize(), bend.copy(v).normalize());
  shin.setFromUnitVectors(lower.normalize(), axis.multiplyScalar(c).sub(v).normalize());
  draw.save(hip);
  draw.save(knee);
  draw.save(ankle);
  hip.quaternion.premultiply(thigh);
  shin.multiply(leg);
  knee.quaternion.copy(hip.quaternion).invert().multiply(shin);
  ankle.quaternion.premultiply(shin.invert().multiply(leg));
}

export class HaulerPose {
  constructor(d) {
    this.d = d;
    const J = d.h.J;
    this.links = ['L', 'R'].map(s => ({
      hip: J['hip' + s], knee: J['kn' + s], ankle: J['an' + s], rear: J['w2' + s],
      faces: surfaces(J['an' + s]),
    }));
    this.tires = d.h.wheels.map(node => ({ node, faces: surfaces(node) }));
    this.legs = [...surfaces(J.hipL), ...surfaces(J.hipR)];
    this.fitFold = fittedHauler(d.h);
    const t = d.h.tripo;
    if (t) {
      const get = n => t.bones[t.index[n]];
      this.boots = ['Left', 'Right'].map(s => ({
        hip: get(s + 'UpLeg'), knee: get(s + 'Leg'), ankle: get(s + 'Foot'),
        toe: get(s + 'ToeBase'), faces: surfaces(get(s + 'Foot')),
      }));
      this.arms = ['Left', 'Right'].map(s => [get(s + 'Arm'), get(s + 'ForeArm'), get(s + 'Hand')]);
    }
  }

  reset() {}

  apply(draw) {
    const h = this.d.h;
    if (this.fitFold && h.clip) compressFold(draw, h, h.tripo.shown ? this.boots : this.links);
    const weight = this.form(draw);
    if (this.fitFold && h.clip && !h.tripo.shown && road.has(h.clip.b)) clearFold(draw, h, this.links, this.tires);
    return weight;
  }

  form(draw) {
    const h = this.d.h, J = h.J, clip = h.clip;
    const form = clip?.b ?? h.mode;
    if (h.tripo?.shown) {
      const t = h.act;
      const k = t ? arch(t.t / Math.max(0.01, t.def.dur)) : clip ? arch(h.clipT / clip.dur) : 0;
      const move = this.d.move;
      // The sculpt is already visible for the last frames of the return
      // fold. Fit it immediately so the knees do not jump when the move ends.
      if (!h.alt) {
        // Toe and heel strikes own their full source pose. A stomp is a
        // ground ring. Fit its boot vertically at the original x/z, leaving
        // the ring, the dust and the cached collision point untouched.
        const hit = move?.def.hits?.find(o => o.part === 'footR' || o.part === 'heelR');
        const right = hit ? ease((Math.abs(move.t - hit.at) - 0.06) / 0.14) : 1;
        support(draw, this.boots[0], 1);
        support(draw, this.boots[1], right);
      }
      if (!k) return 0;
      for (let i = 0; i < this.arms.length; i++) {
        const arm = this.arms[i];
        bow(draw, arm[0], arm[1], arm[2], (i ? -0.14 : 0.18) * k);
      }
      return k;
    }
    const k = h.formK(form);
    // On either side of the body swap, bend the block boots around the
    // road footprint before the legs fold away into the chassis.
    if (clip && k < 0.22) for (const link of this.links) support(draw, link, ease((0.22 - k) / 0.04));
    if (road.has(form) || form === 'tank') {
      // Keep the axle close to horizontal. The cab still pitches independently
      // as the spring compresses. Lift off with the wheelie on the return.
      const roll = form === 'tank' ? 0 : clip ? clip.fwd ? ease((k - 0.49) / 0.18) : ease((k - 0.86) / 0.14) : 1;
      if (!roll && clip?.fwd) return 0;
      draw.save(J.hips);
      draw.save(J.waist);
      J.hips.rotation.x -= 0.86 * h._lean * roll;
      J.waist.rotation.x += form === 'tank' ? 0.46 * h._lean * k : 0.68 * h._lean * roll;
      J.waist.position.y -= 0.075 * Math.abs(h._lean / 0.08) * roll;
      J.hips.updateMatrixWorld(true);
      if (clip && !clip.fwd && k > 0.35) {
        for (const link of this.links) {
          const { hip, knee, ankle, rear } = link;
          inverse.copy(hip.matrixWorld).invert();
          const arc = Math.max(
            foldFloor(hip, knee, 0.30 * h.scale),
            foldFloor(hip, ankle, 0.33 * h.scale),
            foldFloor(hip, rear, tread * h.scale * rear.scale.y)
          );
          if (arc > 0) {
            draw.save(hip);
            hip.rotateX(Math.min(1.65, arc));
            hip.updateMatrixWorld(true);
          }
        }
      }
      if (clip && !clip.fwd) {
        const low = bottom(this.legs);
        if (low < 0) {
          J.hips.position.y += Math.min(0.48, -low) / h.body.matrixWorld.elements[5];
          J.hips.updateMatrixWorld(true);
        }
      }
      if (!roll) return k;
      for (const tire of this.tires) {
        const wheel = tire.node;
        if (wheel.scale.y < 0.7) continue;
        const m = wheel.matrixWorld.elements;
        const height = m[13] - bottom(tire.faces);
        // Only fit the last part of the stroke. Never pull a stowing wheel
        // into the floor or detach an axle from the shins during a fold.
        if (Math.abs(height - m[13]) > (form === 'bike' ? 0.36 : 0.18)) continue;
        draw.save(wheel);
        inverse.copy(wheel.parent.matrixWorld).invert();
        v.set(m[12], height, m[14]).applyMatrix4(inverse);
        wheel.position.lerp(v, roll);
      }
      return roll;
    }
    // Stagger the last closing panels on the airborne forms without
    // touching their flight paths, rotor, emitters, fins or nose.
    if (clip) {
      const fold = arch(k);
      draw.save(J.bpL);
      draw.save(J.bpR);
      J.bpL.rotation.z += 0.10 * fold;
      J.bpR.rotation.z -= 0.075 * fold;
      return fold;
    }
    return 0;
  }
}
