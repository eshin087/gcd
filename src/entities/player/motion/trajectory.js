// Draw-only performance track. The right arm, both costume slots and
// the prop share one unprojected frame. No animation or contact clock,
// hit sample, spring, root motion or saved rig transform is advanced here.
import { Vector3, Quaternion, Matrix4 } from 'three';
import { ease } from './phrases.js';
import { TRIPO_ARM_WRIST } from '../tripoHand.js';
import { attackArc } from './arcs.js';
import { actionBeats } from './beats.js';
import { feet10 } from './stepSupport.js';
import { loadWeight } from './weight.js';
import { originalHeavy } from './originalHeavy.js';

const v = (...p) => new Vector3(...p),
  mat = () => new Matrix4(),
  q = () => new Quaternion();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pos = (m) => v().setFromMatrixPosition(m),
  rot = (m) => q().setFromRotationMatrix(m).normalize();
const cross = (a, b) => v().crossVectors(a, b);
const delta = (a, b) => v().subVectors(a, b);
const signed = (a, b, n) => Math.atan2(cross(a, b).dot(n), a.dot(b));
const ang = (a, b) => q().setFromUnitVectors(a, b);
const rightEnd = v(-0.060243, -0.215106, -0.007788),
  leftEnd = v(-0.00723, -0.259501, 0.006546);
const [wx, wy, wz, ww] = TRIPO_ARM_WRIST;
// Open meshes have their rest transform baked into the mirrored vertices.
const freeBasis = new Quaternion(-wx, wy, wz, ww).normalize();
const unit = v(1, 1, 1),
  Z = v(0, 0, 1),
  Y = v(0, 1, 0),
  X = v(1, 0, 0);
function sample(keys, t, k) {
  let i = 0;
  while (i + 2 < keys.length && keys[i + 1][0] < t) i++;
  const a = keys[Math.max(0, i - 1)],
    b = keys[i],
    c = keys[i + 1],
    d = keys[Math.min(i + 2, keys.length - 1)];
  const u = clamp((t - b[0]) / (c[0] - b[0]), 0, 1);
  const p = v().fromArray(b, k),
    s = v().fromArray(c, k),
    x = v().fromArray(a, k),
    z = v().fromArray(d, k);
  return p
    .clone()
    .lerp(s, ease(u))
    .addScaledVector(delta(s, x), u * (1 - u) * (1 - u) * 0.5)
    .addScaledVector(delta(z, p), -u * u * (1 - u) * 0.5);
}
function frame(f, base, target, w) {
  if (w === 1) f.solved.multiplyMatrices(base.solved, target);
  else {
    const from = mat().multiplyMatrices(mat().copy(base.solved).invert(), f.solved);
    f.solved.multiplyMatrices(
      base.solved,
      mat().compose(pos(from).lerp(pos(target), w), rot(from).slerp(rot(target), w), unit)
    );
  }
  f.relative(base);
}
function outside(aim, n, fallback) {
  const out = aim.clone().projectOnPlane(n);
  if (out.lengthSq() < 0.00001) out.copy(fallback).projectOnPlane(n);
  if (out.lengthSq() < 0.00001) out.copy(Math.abs(n.x) < 0.8 ? X : Y).projectOnPlane(n);
  return out.normalize();
}
function carry(n, prior, edge) {
  return edge.clone().applyQuaternion(ang(prior, n)).projectOnPlane(n).normalize();
}
function hinge(s, goal, guide, b, track, rate) {
  const axis = delta(goal, s),
    d = clamp(axis.length(), 0.139, 0.28 + b - 0.00025);
  if (axis.lengthSq() < 1e-10) axis.copy(track.axis ?? Z);
  axis.normalize();
  let pole = outside(guide, axis, v(0, -1, -0.1));
  if (track.axis) {
    const prev = carry(axis, track.axis, track.pole);
    const angle = signed(prev, pole, axis);
    pole = prev.applyAxisAngle(axis, clamp(angle, -rate, rate));
  }
  const t = (d * d + 0.28 * 0.28 - b * b) / (2 * d);
  const e = s
    .clone()
    .addScaledVector(axis, t)
    .addScaledVector(pole, Math.sqrt(Math.max(0, 0.28 * 0.28 - t * t)));
  return { e, axis, pole };
}
function orient(start, end, preferred, old, amount, rest) {
  const y = delta(start, end).normalize();
  const x = outside(preferred, y, Z);
  if (old.y) {
    const edge = carry(y, old.y, old.x),
      a = signed(edge, x, y);
    x.copy(edge).applyAxisAngle(y, clamp(a, -amount, amount));
  }
  old.y = y;
  old.x = x;
  const m = mat().makeBasis(x, y, cross(x, y));
  // The scanned right sleeve cut is offset from the longitudinal bone.
  // Turn the plate as a unit instead of stretching the cuff into the grip.
  if (rest) m.multiply(mat().makeRotationFromQuaternion(ang(rest.clone().normalize(), v(0, -1, 0))));
  return m.setPosition(start);
}
function fitArm(h, arm, track, start, end, solution, dt, w, free) {
  const { e, axis, pole } = solution;
  track.axis = axis;
  track.pole = pole;
  const hingeX = cross(axis, pole).normalize();
  const upper = orient(start, e, hingeX, (track.top ??= {}), dt * (track.settle ? 4.4 : 9));
  const isLeft = arm.left;
  const lower = orient(
    e,
    end,
    hingeX.applyAxisAngle(delta(e, end).normalize(), isLeft ? -0.13 : -0.33),
    (track.low ??= {}),
    dt * 12,
    free ? null : isLeft ? leftEnd : rightEnd
  );
  frame(arm.upper, h.chest, upper, w);
  frame(arm.lower, h.chest, lower, w);
  arm.lower.relative(arm.upper);
  if (w < 1) {
    // During recovery the straight-line blend of two elbow positions
    // would shorten the humerus. The blended rotation owns the hinge.
    arm.lower.local.setPosition(arm.lower.node.position);
    arm.lower.solved.multiplyMatrices(arm.upper.solved, arm.lower.local);
  }
  if (free) {
    const wr = arm.wrist;
    const desired = rot(lower);
    if (track.wrist) {
      const before = track.wrist.clone();
      // Carry the same side of the glove through the socket change.
      // Correct the transverse roll at the wrist as the elbow unfolds.
      const y = Y.clone().applyQuaternion(desired);
      const x = carry(y, Y.clone().applyQuaternion(before), X.clone().applyQuaternion(before));
      const roll = signed(X.clone().applyQuaternion(desired), x, y);
      desired.multiply(q().setFromAxisAngle(Y, Math.sign(roll) * Math.max(0, Math.abs(roll) - dt * 14)));
    }
    track.wrist = desired.clone();
    wr.local.compose(wr.node.position, rot(wr.local).slerp(rot(lower).invert().multiply(desired), w), unit);
    wr.solved.multiplyMatrices(arm.lower.solved, wr.local);
  }
}
function freeHand(h, track, wrist, dt, w) {
  const a = h.left,
    start = a.upper.node.position;
  if (track.last)
    wrist.copy(
      delta(wrist, track.last)
        .clampLength(0, dt * (track.grasp ? 9 : 6.3))
        .add(track.last)
    );
  const goal = delta(wrist, start).clampLength(0.206, 0.515).add(start);
  const solution = hinge(start, goal, v(0.52, -0.79, -0.83), 0.24, track, dt * 17);
  fitArm(h, a, track, start, goal, solution, dt, w, true);
  track.last = goal;
  track.grasp = false;
}
// A joint frame is formed from the forearm direction and the palm's
// rest inlet. Transport its transverse component across near-axial poses.
function handFrame(toArm, axis, left, track, dt, roll) {
  const aim = outside(toArm, axis, Y).applyAxisAngle(axis, (left ? -0.78 : 0.78) + roll);
  if (track.grasp) {
    const edge = carry(axis, track.z, track.back);
    const a = signed(edge, aim, axis);
    aim.copy(edge).applyAxisAngle(axis, clamp(a, -dt * 22, dt * 22));
  }
  const x = left ? aim : cross(aim, axis).normalize();
  return mat().makeBasis(x, cross(axis, x).normalize(), axis);
}
function held(h, prop, left, track, center, axis, guide, roll, dt, w) {
  const a = left ? h.left : h.right,
    palm = left ? h.grip.left : h.grip.right,
    hand = left ? h.pair.hand : a.glove;
  const start = a.upper.node.position,
    end = left ? leftEnd : rightEnd,
    b = end.length();
  const rest = v(left ? 0.087236 : 0.088047, left ? 0.088047 : 0.087236, -0.042221).normalize();
  // A mounted support slot can appear before the stock off-hand is
  // marked visible. Initialize its rest inlet before deriving pad weights.
  if (palm.rest.lengthSq() < 1e-8) palm.rest.copy(rest).multiplyScalar(left ? 0.131 : 0.104);
  let sol = hinge(start, center, guide, b + 0.116, track, dt * 18);
  let target, dir, wrist;
  // Iterate the two short links around the true visible inlet. A bent
  // wrist shortens the reach, and both palms must still share the mount.
  for (let i = 0; i < 4; i++) {
    const line = delta(sol.e, center).normalize();
    target = handFrame(line, axis, left, track, dt, roll);
    const raw = rest.clone().transformDirection(target);
    const bend = ang(raw, line);
    dir = raw.applyQuaternion(q().rotateTowards(bend, 0.56)).normalize();
    const axial = dir.dot(axis);
    const limited = clamp(axial, -0.743, 0.38);
    if (limited !== axial)
      dir
        .projectOnPlane(axis)
        .setLength(Math.sqrt(1 - limited * limited))
        .addScaledVector(axis, limited);
    wrist = center.clone().addScaledVector(dir, 0.116);
    sol = hinge(start, wrist, guide, b, track, dt * 18);
  }
  track.z = axis;
  track.back = (left ? X : Y).clone().transformDirection(target);
  track.last = wrist;
  track.grasp = true;
  if (left) track.wrist = rot(target).multiply(freeBasis);
  fitArm(h, a, track, start, wrist, sol, dt, w, false);
  // Both glove transforms are pure slot rolls, even during the blend
  // back to rest. Inverting the blended mount here applies the turn twice.
  const local = mat().copy(prop).invert().multiply(target);
  const place = pos(hand.local);
  if (left) place.lerp(v(0, 0, place.z), w);
  hand.local.compose(place, rot(hand.local).slerp(rot(local), w), unit);
  palm.active = true;
  palm.offset.multiplyScalar(1 - w);
  palm.weight = Math.max(w, palm.weight);
  const towards = dir.transformDirection(mat().copy(target).invert());
  palm.flex.slerp(ang(rest, towards), w);
  palm.shift.multiplyScalar(1 - w);
  palm.cB.lerp(towards.multiplyScalar(left ? 0.116 : 0.104), w);
  if (!left) {
    const fill = h.graph.wrist;
    if (!palm.lining)
      Object.assign(palm, { lining: Object.assign(Object.create(fill), { cB: palm.cB, nB: v(), uB: v(), vB: v() }) });
    for (const k of ['nB', 'uB', 'vB']) palm.lining[k].copy(fill[k]).applyQuaternion(palm.flex);
  }
}

const returningOpen = new Set(['flatBackhand', 'flipCut', 'straightThrustB']);
const recoverLong = new Set(['heavyThrustGrip', 'heavyCrush', ...returningOpen]);
function scene(h, p, last, dt) {
  const { state, atk: a, anim } = p,
    clip = anim.atkAnim?.clip;
  if (
    !h.right.glove ||
    anim.toss?.eff ||
    anim.fidget?.name === 'toss' ||
    (Number.isFinite(anim.revToss) && anim.revToss < 1)
  )
    return;
  if (state === 'parry' && p.parryRun >= 7) return ['deflect', p.stateT];
  if (state === 'roll') return ['roll', p.stateT];
  if (state === 'flurry' && p.flurry?.art === 'heavensplit' && p.flurry.air)
    return ['air', last?.key === 'air' ? last.time + dt : 0];
  if (state === 'plunge' && (last?.key === 'air' || last?.key === 'land')) return ['land', p.stateT];
  if ((state === 'attack' || state === 'heavy') && a) {
    // Use the same opening reach on every press, even before we know
    // whether it will charge. The provisional simulation clock slows
    // before contact. Finish seating once and wait there until the tap
    // advances or the charge pose picks up the parent chain.
    if (
      !a.rip &&
      !a.exec &&
      state === 'attack' &&
      a.def?.name === 'piercingGale' &&
      (!a.pending || p.stateT >= 0.025 || (last?.heavy && last.closed)) &&
      h.pair.hand &&
      (clip === 'heavyThrustGrip' || clip === 'heavyThrust')
    )
      return ['heavyThrustGrip', Math.max(a.t, Math.min(0.125, p.stateT))];
    if (a.rip?.db) {
      const k = state === 'heavy' ? 'finish' : clip === 'rollCut' ? 'dbRoll' : clip;
      if (actionBeats[k]) return [k, a.t];
    } else if (
      !a.rip &&
      !a.exec &&
      state === 'attack' &&
      ['drawCut', 'flatBackhand', 'flipCut', 'straightThrustB', 'heavyCrush', 'rollCut'].includes(clip)
    )
      return [clip, a.t];
  }
  // A light or rolling cut ends with the off hand at the hip. Keep that
  // follow-through across the short default combat-ready recoil, then
  // hand back as the ordinary idle lowers the arm. Any new action wins.
  const from = last?.key === 'recover' ? last.preceding : last?.key;
  if (from === 'roll' && anim.armsIn) return; // (`?cleanJoin=a`: out of a step back the arms are already on their way, way.js)
  const openTail = from === 'rollCut' || from === 'drawCut' || returningOpen.has(from);
  const settleTime = openTail ? 0.7 : recoverLong.has(from) ? 0.542 : 0.24;
  if (last && state === 'idle' && p.stateT < settleTime) {
    if (anim.fidget?.name === 'comboFlick' && last.key === 'heavyCrush') return ['heavyCrush', last.time + dt];
    return ['recover', p.stateT];
  }
}
function limit(point, center, r) {
  point.sub(center).clampLength(0, r).add(center);
}
// Sample the original path in milliseconds. Its first visible crossing
// now shares the game beat even after both arm filters. Each row is
// [contact time, phase to show, rejoin time, motor rate]. Sampling this
// curve cannot affect the attack or advance game time.
const stridePulse = {
  drawCut: [117, 166.5, 295, 1.55],
  flatBackhand: [117, 161, 288, 1.45],
  flipCut: [133, 188, 310, 1.63],
  heavyCrush: [283, 354, 615, 1.23],
  rollCut: [133, 229, 408, 1.72],
};
export class ActionPose {
  // On the way into guard the pommel turns almost half a turn while
  // the arm is still bent. Fit the glove around the visible grip using
  // the same contact solve as a cut. Keep the blade and its clock fixed.
  catchCarry(h, p, dt) {
    const guard = p.state === 'block';
    const active = guard ? h.carry.guarding : h.carry.backstep;
    const t = p.stateT;
    const w = !active ? 0 : guard
      ? ease((t + 0.01) / 0.07) * ease((0.31 - t) / 0.085)
      : ease((0.11 - t) / 0.08);
    if (!w) {
      this.catchTrack = null;
      return;
    }
    const inv = mat().copy(h.chest.solved).invert();
    const prop = mat().multiplyMatrices(inv, h.entry.mount.solved);
    const axis = Z.clone().transformDirection(prop);
    const center = pos(prop).addScaledVector(axis, h.right.glove.local.elements[14]);
    // A fixed elbow guide keeps the forearm outside the ribs on the
    // quick turn. On the backstep, preserve the existing tuck instead.
    const pole = guard
      ? v(-0.84, -1, -0.72)
      : pos(h.right.lower.solved).applyMatrix4(inv).sub(h.right.upper.node.position);
    held(h, prop, false, (this.catchTrack ??= {}), center, axis, pole, 0, guard ? dt * 1.75 : dt, w);
  }

  reset() {
    this.last = this.displaySlot = this.catchTrack = null;
  }
  present(h, closed) {
    const { grip, open, fingers } = h.rig.offHand;
    this.saved ??= [grip, open, fingers].filter(Boolean).map((m) => [m, m.visible]);
    grip.visible = closed;
    open.visible = !closed;
    if (fingers) fingers.visible = false;
  }
  restore() {
    if (this.saved) for (const [mesh, visible] of this.saved) mesh.visible = visible;
    this.saved = null;
  }
  repaint(h) {
    if (this.last?.heavy) this.present(h, this.last.closed);
    const slot = this.displaySlot ?? this.last?.leftSlot;
    if (slot && h.pair.hand) h.pair.hand.local.copy(slot);
  }
  apply(h, p, dt, fresh, fingers) {
    this.displaySlot = null;
    this.solve(h, p, dt, fresh, fingers);
    feet10(h, p, dt, fresh, this.last);
  }
  solve(h, p, dt, fresh, fingers) {
    h.grip.right.authored = h.grip.left.authored = 0;
    if (h.shoulderFit) h.shoulderFit.clearance = 0;
    const prev = fresh ? null : this.last;
    const cue = fingers && scene(h, p, prev, dt);
    if (!cue) {
      this.last = null;
      return;
    }
    const [key, time] = cue,
      heavy = key === 'heavyThrustGrip';
    let t = time * 1000;
    const tune = !p.atk?.rip && !p.atk?.exec && stridePulse[key];
    if (tune) {
      const [when, to, end, scale] = tune;
      const u = ease((t - when) / (end - when));
      dt *= 1 + (scale - 1) * (1 - u);
      t += (to - when) * (t >= when ? 1 - u : t / when);
    }
    const keys = actionBeats[key];
    const from = prev?.key === 'recover' ? prev.preceding : prev?.key;
    const settle = from === 'drawCut' || from === 'rollCut';
    // Keep the original reach while the base animator comes out of
    // combat-ready. A 73ms release here caught its temporary backswing.
    let w =
      key !== 'recover'
        ? 1
        : settle
          ? ease((0.69 - time) / 0.16)
          : recoverLong.has(from)
            ? ease((0.533 - time) / 0.229)
            : ease((0.232 - time) / 0.073);
    // A stationary dodge out of a running carry starts on the displayed
    // hand instead of cutting directly to the roll track's first pose.
    if (key === 'roll' && p.rollBack && h.carry?.backstep) w = ease((time + dt) / 0.125);
    // The stock combat-ready hand is still raised while the dominant arm
    // is already down. Releasing both together lifted the free elbow again
    // midway through neutral. Keep this follow-through only until the idle
    // arm has descended. Any input, new action or actual grasp takes over.
    const restOpen = key === 'recover' && returningOpen.has(from) && !h.pair.hand?.node.visible;
    const supportWeight = restOpen ? ease((0.675 - time) / 0.19) : w;
    if (!w) {
      if (supportWeight && prev?.l) {
        h.grip.left.authored = supportWeight;
        freeHand(h, prev.l, sample(keys, t, 7).multiplyScalar(0.01), dt, supportWeight);
        return;
      }
      this.last = null;
      return;
    }
    const tr = (this.last = prev || { r: {}, l: {} });
    // A rapid repeat begins while the first grip is still closed. Do
    // not open and recapture the same slot during the short retraction.
    if (heavy && tr.action !== p.atk)
      tr.repeating = !!((tr.heavy && tr.closed) || (t < 80 && h.pair.hand.node.visible && h.performance.wasHeld));
    tr.action = p.atk;
    tr.heavy = heavy;
    if (heavy) {
      tr.closed = (tr.repeating || t >= 117) && t < 640;
      this.present(h, tr.closed);
    } else tr.torso = null;
    tr.time = time;
    tr.key = key;
    h.grip.right.authored = h.grip.left.authored = w;
    const two = h.pair.hand?.node.visible;
    const r = h.right,
      l = h.left,
      s = r.upper.node.position;
    const point = heavy ? v() : sample(keys, t, 1).multiplyScalar(0.01);
    const axis = heavy ? v() : sample(keys, t, 4).normalize();
    const other = heavy ? v() : sample(keys, t, 7).multiplyScalar(0.01);
    const special = [
      'deflect',
      'fallingBackhand',
      'risingSlash',
      'dbRoll',
      'risingBackhand',
      'lowSweep',
      'whirl',
      'finish',
    ].includes(key);
    // Begin with the live pelvis and ground contacts. Keep the delayed
    // chest settle local to the actor through changes of direction.
    const chest = h.chest,
      facing = rot(chest.solved);
    loadWeight(h, key, t, facing);
    const gaze = heavy && originalHeavy(h, t, point, axis, other, facing, dt, tr);
    if (heavy && tr.repeating && t < 117) r.glove.local.elements[14] = -(h.rig.sword.userData.gripSwap?.s ?? 0.123);
    if (tr.face && key !== 'roll') {
      const lead = key === 'finish' ? ease((t - 366) / 120) * ease((730 - t) / 115) : 0;
      const speed = key === 'whirl' ? 23 : special ? 16 : 15;
      const delayed = tr.face.clone().rotateTowards(facing, dt * speed);
      if (special) delayed.slerp(tr.face, Math.exp(-dt * (lead ? 24 : 55)));
      facing.slerp(delayed, w);
      const at = pos(chest.solved);
      if (tr.at && key !== 'rollCut') {
        const desired = at.clone();
        limit(at, tr.at, dt * 4.2);
        limit(at, desired, 0.116);
      }
      chest.solved.makeRotationFromQuaternion(facing).setPosition(at);
      chest.relative(h.spine);
    }
    tr.at = pos(chest.solved);
    tr.face = facing;
    if (key !== 'recover') tr.preceding = key;
    tr.r.settle = key === 'rollCut' || key === 'roll' || (key === 'recover' && tr.preceding === 'rollCut');
    const inv = facing.clone().invert();
    if (heavy) {
      axis.applyQuaternion(inv);
      h.head.local.compose(h.head.node.position, inv.clone().multiply(gaze), h.head.node.scale);
    }
    const arc = heavy || attackArc(key, t, axis, inv);
    if (key === 'deflect' && !two) other.set(0.25, -0.04, 0.27);
    if (tr.point) {
      limit(point, tr.point, (key === 'air' ? 6.2 : 6.7) * dt);
      if (!arc && special && tr.old)
        axis.copy(tr.old.clone().applyQuaternion(q().rotateTowards(ang(tr.old, axis), dt * 21)));
    }
    // On a reversal the chest can translate and turn at the same time
    // the fist draws back. Cap the combined speed in actor coordinates,
    // then solve the arm against the delayed target, including at low Hz.
    if (tr.lastGrip && (heavy || key === 'drawCut' || key === 'flipCut')) {
      const actorPoint = point.clone().applyMatrix4(chest.solved);
      const speed = heavy ? (two ? 9.8 : 12.3) : key === 'drawCut' ? 15.2 : 15.9;
      limit(actorPoint, tr.lastGrip, dt * speed);
      point.copy(actorPoint).applyMatrix4(mat().copy(chest.solved).invert());
    }
    if (tr.lastGrip && !two && (key === 'straightThrustB' || key === 'lowSweep')) {
      const actorPoint = point.clone().applyMatrix4(chest.solved);
      if (actorPoint.distanceTo(tr.lastGrip) > dt * 13.4) {
        const follow = actorPoint.clone();
        limit(follow, tr.lastGrip, dt * 13.4);
        limit(follow, actorPoint, 0.103);
        point.copy(follow).applyMatrix4(mat().copy(chest.solved).invert());
      }
    }
    const mount = h.entry.mount,
      zR = r.glove.local.elements[14],
      zL = h.pair.hand?.local.elements[14] ?? 0;
    const spacing = two ? zL - zR : 0;
    // Provide a common reachable volume for the two arms. Start at
    // the right glove so a socket slide never drives its own forearm.
    for (let i = 0; i < 3; i++) {
      limit(point, s, 0.619);
      if (two) {
        point.addScaledVector(axis, spacing);
        limit(point, l.upper.node.position, 0.648);
        point.addScaledVector(axis, -spacing);
      }
    }
    // Limit the palm's approach to the long axis before seating the
    // sleeve. At a nearly axial reach the previous plane is better
    // conditioned than an instantaneous cross product.
    const guess = hinge(s, point, v(-0.62, -1, -0.56), rightEnd.length() + 0.116, tr.r, dt * 18);
    const armDir = delta(point, guess.e).normalize();
    const dot = armDir.dot(axis);
    const slope = arc ? dot : clamp(dot, -0.15, special ? 0.7 : 0.795);
    if (dot !== slope) {
      const plane = axis.clone().projectOnPlane(armDir);
      const hint = tr.plane ? carry(armDir, tr.armDir, tr.plane) : outside(Y, armDir, X);
      const blend = special ? ease((0.58 - plane.length()) / 0.44) : ease((0.475 - plane.length()) / 0.357);
      plane.normalize().lerp(hint, blend).normalize();
      axis
        .copy(plane)
        .setLength(Math.sqrt(1 - slope * slope))
        .addScaledVector(armDir, slope);
    }
    if (tr.old) {
      const prior = tr.old.clone();
      // Rotation limits for a sweep belong to the actor, too. Otherwise
      // a large torso turn could add to the turn of the held prop.
      if (arc && tr.priorFace) prior.applyQuaternion(tr.priorFace).applyQuaternion(inv);
      axis.copy(prior.applyQuaternion(q().rotateTowards(ang(prior, axis), dt * (arc ? 25 : 23))));
    }
    tr.priorFace = facing.clone();
    tr.plane = outside(axis, armDir, Y);
    tr.armDir = armDir;
    if (two) {
      point.addScaledVector(axis, spacing);
      limit(point, l.upper.node.position, 0.648);
      point.addScaledVector(axis, -spacing);
    }
    tr.lastGrip = point.clone().applyMatrix4(chest.solved);
    tr.point = point;
    const edge = tr.edge ? carry(axis, tr.old, tr.edge) : outside(Y, axis, X);
    if (arc) {
      // The sculpted faces point along local Y. Present a thin profile
      // through the sweep, carrying roll across a head-on silhouette.
      // Choose the nearer side of the symmetric cross-section.
      const forward = Z.clone().applyQuaternion(inv);
      const normal = cross(forward, axis);
      const steer = ease((normal.length() - 0.075) / 0.23);
      if (steer > 0) {
        normal.normalize();
        if (normal.dot(edge) < 0) normal.negate();
        const delta = signed(edge, normal, axis);
        edge.applyAxisAngle(axis, clamp(delta * steer, -dt * 14, dt * 14));
      }
    }
    if (key === 'recover') {
      const base = mat().copy(chest.solved).invert().multiply(mount.solved);
      const rest = carry(axis, Z.clone().transformDirection(base), Y.clone().transformDirection(base));
      edge.applyAxisAngle(axis, clamp(signed(edge, rest, axis), -dt * 19, dt * 19));
    }
    tr.edge = edge;
    tr.old = axis;
    const prop = mat().makeBasis(cross(edge, axis), edge, axis).setPosition(point.clone().addScaledVector(axis, -zR));
    const original = mat().copy(h.body.solved).invert().multiply(chest.solved).multiply(prop);
    const scale = v(),
      origin = v(),
      rotation = q();
    mount.local.decompose(origin, rotation, scale);
    mount.local.compose(origin.lerp(pos(original), w), rotation.slerp(rot(original), w), scale);
    mount.solved.multiplyMatrices(h.body.solved, mount.local);
    let guide = v(-0.8, -1, -0.64),
      roll = 0;
    if (key === 'flatBackhand') roll = 0.34;
    if (key === 'risingBackhand') guide.x = -1.4;
    if (key === 'flipCut') {
      guide.set(-0.42, -1, -0.28 + 0.69 * ease((t - 20) / 50) * ease((157 - t) / 52));
    }
    if (key === 'straightThrustB') guide.set(-0.48, -0.68, -1.65);
    if (key === 'flipCut' && t > 182) guide.lerp(v(-0.61, -0.78, -1.18), ease((t - 182) / 93));
    if (key === 'rollCut' || key === 'roll') guide.set(-0.61, -0.76, -1);
    const tuck = key === 'air' ? ease((t - 925) / 79) : key === 'land' ? 1 : 0;
    if (two) guide.set(-1.02, -1, -0.38);
    if (heavy) guide.set(-0.66, -0.72, -1.52);
    if (key === 'finish' && two) guide.x -= 0.6 * ease((t - 474) / 65);
    held(h, prop, false, tr.r, point, axis, guide, roll, dt, w);
    if (two)
      held(
        h,
        prop,
        true,
        tr.l,
        point.clone().addScaledVector(axis, spacing),
        axis,
        v(1.37, -1 - tuck * 0.8, -0.42 - tuck * 0.35),
        0,
        dt,
        w
      );
    else {
      // Approach the support slot from its outside edge. Keep the open
      // fingers clear while the animation selects the closed hand.
      const line = delta(other, point);
      const closest = point.clone().addScaledVector(axis, clamp(axis.dot(line), -0.2, 1.3));
      const offset = delta(other, closest);
      if (offset.length() < 0.2) {
        offset.x = Math.max(0.155, offset.x);
        other.copy(closest).add(offset.setLength(0.2));
      }
      if (heavy) {
        // At the catch, let the wrist approach the sleeve inlet instead
        // of repelling it from the grip until the visibility change.
        const handoff = t < 117 ? ease((t - 51) / 66) : ease((726 - t) / 86);
        if (handoff > 0) {
          const slot = point.clone().addScaledVector(axis, zL - zR);
          const target = hinge(
            l.upper.node.position,
            slot,
            v(1.37, -1, -0.42),
            leftEnd.length() + 0.116,
            tr.l,
            dt * 18
          );
          const inlet = slot.clone().addScaledVector(delta(target.e, slot).normalize(), 0.116);
          other.lerp(inlet, handoff);
        }
      }
      if (key === 'fallingBackhand') other.x = Math.max(other.x, 0.33 * ease((t - 42) / 28) * ease((180 - t) / 34));
      freeHand(h, tr.l, other, dt, supportWeight);
    }
    tr.leftSlot = h.pair.hand?.local.clone();
    if (h.shoulderFit) {
      h.shoulderFit.strength = w;
      h.shoulderFit.clearance = w;
    }
  }
}
