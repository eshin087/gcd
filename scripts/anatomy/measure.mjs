// Measurements for the move recorder. Always read solved geometry. Exclude the
// camera lean and the display scale, and undo chest and pelvis motion before
// comparing elbows or knees. Coordinates in metres. Angles in degrees.
import { surfaceReader } from './surface.mjs';
const RAD = 180 / Math.PI;
const angle = (a, b) => a.angleTo(b) * RAD;
const sides = ['R', 'L'];

export function makeReader({ Matrix4, Quaternion, Vector3 }, dim) {
  const V = (x, y, z) => new Vector3(x, y, z);
  const inverse = o => new Matrix4().copy(o.matrixWorld).invert();
  const rotation = o => {
    if (o.matrixAutoUpdate) return o.quaternion.clone();
    const q = new Quaternion();
    o.matrix.decompose(V(), q, V());
    return q.normalize();
  };
  const at = (o, frame, down = 0) => {
    const v = V(0, -down, 0).applyMatrix4(o.matrixWorld);
    return frame ? v.applyMatrix4(frame) : v;
  };

  // A limb's pole is the shortest vector from its shoulder-to-wrist line
  // to the elbow. Its length measures how much a flip can actually move.
  function limb(base, mid, end) {
    const first = mid.clone().sub(base), second = end.clone().sub(mid);
    const axis = end.clone().sub(base);
    const reach = axis.length();
    axis.normalize();
    const pole = first.clone().addScaledVector(axis, -axis.dot(first));
    return { mid, end, reach, pole, axis, bend: angle(first, second) };
  }

  // Hidden geometry, including the spare hand on the grip, is not a contact.
  function visible(o) {
    if (!o) return false;
    for (let p = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  }

  // The dynamic wrist skin holds the two actual cuff rims and axes in their
  // respective local frames. Use directions, not a quaternion derived from a
  // scaled or mirrored object matrix. The skin deliberately bridges a gap.
  function cuff(rig) {
    const skin = rig.skins.find(s => s.mesh?.userData.wristFill);
    if (!skin || !visible(skin.glove)) return null;
    const local = inverse(skin.fore).multiply(skin.glove.matrixWorld);
    const inlet = skin.nB.clone().negate().transformDirection(local);
    const across = skin.uB.clone().transformDirection(local).projectOnPlane(inlet).normalize();
    const gap = skin.cB.clone().applyMatrix4(local).distanceTo(skin.cA);
    const toward = skin.cB.clone().applyMatrix4(local).sub(skin.cA);
    return { inlet, across, gap, angle: angle(skin.dA, inlet),
      back: toward.dot(skin.dA), filled: visible(skin.mesh), det: local.determinant() };
  }

  const sole = surfaceReader({ Vector3 });
  function read(a, previous = null) {
    const r = a.rig, lean = a.lean?.on;
    if (lean) a.lean.on = false;
    try {
      r.root.updateMatrixWorld(true);
      const chest = inverse(r.chest), pelvis = inverse(r.pelvis), root = inverse(r.root);
      const ln = r.skins.find(s => s.mesh && s.mesh === r.offHand?.grip && s.end);
      const leftMiss = ln && visible(ln.mesh)
        ? ln.end.clone().applyMatrix4(ln.mesh.matrixWorld).distanceTo(at(ln.fore, null, dim.foreArm)) : null;
      const q = {};
      for (const joint of ['body', 'spine', 'chest', 'head']) q[joint] = rotation(r[joint]);
      q.headWorld = r.head.getWorldQuaternion(new Quaternion()).normalize();
      q.headRoot = r.root.getWorldQuaternion(new Quaternion()).normalize().invert().multiply(q.headWorld);
      q.chestWorld = r.chest.getWorldQuaternion(new Quaternion()).normalize();
      const pose = { q, fidget: a.anim.fidget?.w > .001 ? a.anim.fidget.name : undefined, key: a.anim.key, state: a.state, clip: a.atk ? (a.anim.atkAnim?.clip ?? a.atk.def?.anim?.clip) : a.brain?.act?.name,
        phase: a.phase, t: a.atk?.t ?? a.brain?.act?.t ?? a.stateT, yaw: a.yaw,
        root: at(r.root), hips: at(r.pelvis), cuff: cuff(r), visible: visible(r.root),
        leftMiss, toss: !!(a.anim.toss?.eff > .001 || (Number.isFinite(a.anim.revToss) && a.anim.revToss < 1)), grip: a.anim.gripSwapK,
        open: visible(r.offHand?.open), closed: visible(r.offHand?.grip),
        gap: visible(r.offHand?.grip) ? r.offHand.gripMiss?.length() : null };
      for (const s of sides) {
        const arm = r.arms[s], leg = r.legs[s];
        const elbow = limb(at(arm.upper, chest), at(arm.fore, chest), at(arm.fore, chest, dim.foreArm));
        const knee = limb(at(leg.thigh, pelvis), at(leg.shin, pelvis), at(leg.foot, pelvis));
        const foot = at(leg.foot), surface = sole(leg.foot, r.root, previous?.[s].surface);
        const low = surface?.point;
        const e = at(arm.fore, root), h = at(arm.fore, root, dim.foreArm);
        const elWorld = at(arm.fore), handWorld = at(arm.fore, null, dim.foreArm);
        const lock = a.anim.feet?.[s === 'R' ? 0 : 1]?.lock;
        pose[s] = { lock, kneeWorld: at(leg.shin), elbow, knee, foot, low, surface, e, h, elWorld, handWorld };
        for (const k of ['upper', 'fore', 'wrist']) if (arm[k]) q[k + s] = rotation(arm[k]);
        for (const k of ['thigh', 'shin', 'foot']) q[k + s] = rotation(leg[k]);
      }
      return pose;
    } finally {
      if (lean) { a.lean.on = lean; r.root.updateMatrixWorld(true); }
    }
  }

  // Parallel transport removes the swing of the limb axis. Reject ill-defined
  // pole angles near extension, collapsed limbs and >60° turns of the axis.
  function turn(prev, next) {
    if (Math.min(prev.reach, next.reach) < .05 ||
        Math.min(prev.pole.length(), next.pole.length()) < .04 ||
        prev.axis.dot(next.axis) < .5) return null;
    const carry = new Quaternion().setFromUnitVectors(prev.axis, next.axis);
    return angle(prev.pole.clone().applyQuaternion(carry), next.pole);
  }

  function metrics(prev, next) {
    const m = {};
    for (const joint in next.q) if (prev.q[joint]) m[joint] = angle(prev.q[joint], next.q[joint]);
    for (const s of sides) {
      const a = prev[s], b = next[s];
      for (const k of ['elbow', 'knee']) {
        m[k + 'Turn' + s] = turn(a[k], b[k]);
        m[k + 'Axis' + s] = angle(a[k].axis, b[k].axis);
        m[k + 'Radius' + s] = 100 * b[k].pole.length();
        m[k + 'Step' + s] = 100 * a[k].mid.distanceTo(b[k].mid);
        m[k + 'Bend' + s] = b[k].bend;
      }
      m['handStep' + s] = 100 * a.elbow.end.distanceTo(b.elbow.end);
      m['elbowRoot' + s] = 100 * a.e.distanceTo(b.e);
      m['handRoot' + s] = 100 * a.h.distanceTo(b.h);
      m['kneeWorld' + s] = 100 * a.kneeWorld.distanceTo(b.kneeWorld);
      m['ankleWorld' + s] = 100 * a.foot.distanceTo(b.foot);
      m['elbowWorld' + s] = 100 * a.elWorld.distanceTo(b.elWorld);
      m['handWorld' + s] = 100 * a.handWorld.distanceTo(b.handWorld);
      if (b.low) m['floor' + s] = 100 * b.low.y;
      if (a.low && b.low && Math.max(a.low.y, b.low.y) <= .02 &&
          Math.min(a.low.y, b.low.y) >= -.04) {
        // Follow the SAME material point. A switch from heel to toe alone is
        // not a slide. Ground proximity alone is not evidence of a plant.
        const now = b.surface?.now;
        if (!now) continue;
        if (now.y <= .025) {
          const travel = 100 * Math.hypot(now.x - a.low.x, now.z - a.low.z);
          m['shoeTravel' + s] = travel;
          if (a.lock && b.lock) m['lockedTravel' + s] = travel;
        }
      }
    }
    // Distance of the pelvis projection from the line between the two
    // low points. This is neither a centre of mass nor a balance test.
    const low = sides.map(s => next[s].low).filter(p => p && p.y >= -.04 && p.y <= .02);
    if (low.length) {
      const hip = next.hips.clone().setY(0), a = low[0].clone().setY(0);
      const span = low.at(-1).clone().setY(0).sub(a);
      const t = span.lengthSq() ? hip.clone().sub(a).dot(span) / span.lengthSq() : 0;
      m.hipOffset = 100 * hip.distanceTo(a.addScaledVector(span, Math.min(1, Math.max(0, t))));
      m.lowFeet = low.length;
    }
    m.hipHeight = 100 * next.hips.y;
    m.hipStep = 100 * prev.hips.distanceTo(next.hips);
    if (next.cuff && !next.toss) {
      const n = next.cuff, p = prev.cuff;
      m.cuffGap = 100 * n.gap;
      m.cuffBend = n.angle;
      m.cuffBack = -100 * n.back;
      if (p && !prev.toss) {
        m.cuffTurn = angle(p.inlet, n.inlet);
        if (p.inlet.dot(n.inlet) > -.9999) {
          const carry = new Quaternion().setFromUnitVectors(p.inlet, n.inlet);
          m.cuffRoll = angle(p.across.clone().applyQuaternion(carry), n.across);
        }
      }
    }
    if (next.leftMiss != null) m.offWrist = next.leftMiss * 100;
    if (next.gap != null) m.offReach = next.gap * 100;
    return m;
  }
  return { read, turn, metrics };
}
