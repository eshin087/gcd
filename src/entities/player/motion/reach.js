// Draw-only elbow circles. Use the solved wrist centres, including any
// previous grip adjustment, and keep this history out of the animator.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { put, take } from '../points.js';
import { ease, cap } from './phrases.js';

const v = () => new Vector3(),
  m = () => new Matrix4();
const root = m(),
  upper = m(),
  lower = m(),
  twist = m();
const start = v(),
  elbow = v(),
  end = v(),
  axis = v(),
  radial = v(),
  guide = v();
const x = v(),
  y = v(),
  z = v(),
  from = v(),
  to = v(),
  cross = v();
const swing = new Quaternion();
const track = new WeakMap();

function angle(a, b, n) {
  return Math.atan2(cross.crossVectors(a, b).dot(n), a.dot(b));
}
function carry(oldAxis, oldDir, newAxis) {
  swing.setFromUnitVectors(oldAxis, newAxis);
  return from.copy(oldDir).applyQuaternion(swing).projectOnPlane(newAxis).normalize();
}

// In chest space the blue arm is on -X. A lowered hand draws the
// elbow back. A hand crossing the chest needs more lateral clearance.
function hinge(h, arm, dt, reset, amount, open, back, turn = 0) {
  const { a, b, left } = arm;
  let last = track.get(arm);
  if (!last) {
    last = { axis: v(), radial: v(), end: v(), elbow: v(), u: v(), ux: v(), l: v(), lx: v() };
    track.set(arm, last);
    reset = true;
  }
  upper.multiplyMatrices(root, arm.upper.solved);
  lower.multiplyMatrices(root, arm.lower.solved);
  start.setFromMatrixPosition(upper);
  elbow.setFromMatrixPosition(lower);
  end.set(0, -b, 0).applyMatrix4(lower);

  // Only the free trailing hand can change its endpoint. Carry it out
  // and back in one continuous gesture instead of folding behind the ribs.
  if (open) {
    const follow = ease((open - 1.32) / 0.93);
    end.lerp(to.set(0.557 - 0.082 * follow, 0.11 - 0.106 * follow, -0.168 - 0.066 * follow), amount);
  }
  axis.subVectors(end, start);
  const d = axis.length();
  if (d <= Math.abs(a - b) || d >= a + b) return;
  axis.divideScalar(d);
  const along = 0.5 * (d + ((a - b) * (a + b)) / d),
    radius = Math.sqrt(Math.max(0, a * a - along * along));
  radial.subVectors(elbow, start).projectOnPlane(axis).normalize();
  if (left) {
    guide.set(0.51, -0.78, -0.71);
  } else {
    const across = ease((axis.x + 0.18) / 0.79);
    guide.set(
      -0.58 - 0.49 * across,
      -Math.max(0.52, axis.z) - 0.3 * across,
      axis.y + 0.34 * Math.min(0, axis.x) - back
    );
  }
  const crossBody = !left && ease((axis.x - 0.73) / 0.17) * ease((0.52 - axis.z) / 0.37);
  if (crossBody) guide.lerp(to.set(-0.6, -0.45, 1), crossBody);
  if (turn) guide.lerp(to.set(-0.92, -0.32, -1), turn);
  guide.projectOnPlane(axis);
  if (guide.lengthSq() < 1e-5 || radial.lengthSq() < 0.5) return;
  guide.normalize();
  if (amount < 1) guide.copy(radial.applyAxisAngle(axis, amount * angle(radial, guide, axis)));
  if (!reset) {
    const previous = carry(last.axis, last.radial, axis);
    const travel = end.distanceTo(last.end);
    if (travel > 0.08 && !left) {
      const nearest = to.subVectors(last.elbow, start).projectOnPlane(axis);
      if (nearest.lengthSq() > 0.003) {
        nearest.normalize();
        const weight = 0.23 * ease((travel - 0.08) / 0.27) * ease((axis.x + 1) / 0.38);
        guide.applyAxisAngle(axis, angle(guide, nearest, axis) * weight);
        previous.applyAxisAngle(axis, angle(previous, nearest, axis) * weight);
      }
    }
    const error = angle(previous, guide, axis),
      step = cap(error, dt * 19);
    guide.copy(previous).applyAxisAngle(axis, step + Math.max(crossBody, turn) * (error - step) * 0.74);
  }
  last.end.copy(end);
  last.axis.copy(axis);
  last.radial.copy(guide);
  elbow.copy(start).addScaledVector(axis, along).addScaledVector(guide, radius);

  last.elbow.copy(elbow);
  // Both plates turn about a common hinge. Let each plate converge
  // separately so an abrupt change of reach cannot twist a sleeve.
  x.crossVectors(axis, guide).normalize();
  function segment(frame, mat, p, q, previous, edge, roll) {
    y.subVectors(p, q).normalize();
    z.crossVectors(x, y);
    to.set(1, 0, 0).transformDirection(mat).projectOnPlane(y).normalize();
    let target = roll;
    if (amount < 1) target += (1 - amount) * angle(from.copy(x).applyAxisAngle(y, roll), to, y);
    if (!reset) {
      const prior = carry(previous, edge, y);
      const delta = angle(prior, to.copy(x).applyAxisAngle(y, target), y);
      target = angle(x, prior, y) + cap(delta, dt * 12);
    }
    previous.copy(y);
    edge.copy(x).applyAxisAngle(y, target);
    mat.makeBasis(x, y, z).multiply(twist.makeRotationY(target)).setPosition(p);
    frame.solved.multiplyMatrices(h.chest.solved, mat);
  }
  segment(arm.upper, upper, start, elbow, last.u, last.ux, 0);
  segment(arm.lower, lower, elbow, end, last.l, last.lx, left ? -0.1 : -0.52);
  arm.upper.relative(h.chest);
  arm.lower.relative(arm.upper);
}

export function fitReach(h, p, dt, fresh) {
  const a = p.atk,
    clip = p.anim.atkAnim?.clip;
  const f = p.flurry,
    air = p.state === 'flurry' && f?.art === 'heavensplit' && f.air;
  const roll = p.state === 'attack' && a?.def.name === 'rollCut' && !a.rip && !a.exec && clip === 'rollCut';
  const db = (p.state === 'attack' || p.state === 'heavy') && a?.rip?.db;
  const combo =
    p.state === 'attack' &&
    a &&
    !a.rip &&
    !a.exec &&
    ['drawCut', 'flatBackhand', 'flipCut', 'straightThrustB', 'heavyCrush'].includes(clip);
  const last = track.get(h.right);
  const tumble = p.state === 'roll';
  const plunge = p.state === 'plunge' && last?.air && !fresh;
  const leaving = p.state === 'idle' && last?.active && !fresh && p.stateT < 0.4 && p.anim.fidget?.name !== 'toss';
  // At the start of the finisher the pose may still be a parry. Clear
  // the costume here as well, leaving the original elbow solve intact.
  if (h.graph.coat && !h.shoulderFit) {
    h.shoulderFit = new Shoulder(h);
    h.graph.surfaces.push(h.shoulderFit);
  }
  if (h.shoulderFit)
    h.shoulderFit.strength = h.right.glove && p.state === 'parry' && p.parryRun >= 7 && !p.anim.toss?.eff ? 1 : 0;
  if (!h.right.glove || p.anim.toss?.eff || !(air || plunge || tumble || roll || db || combo || leaving)) {
    if (last) last.active = last.air = last.free = false;
    return;
  }
  root.copy(h.chest.solved).invert();
  const cut = air && p.flurryAnim.pose === 'cut' && f.i - (f.hidden ? 1 : 0) === 1;
  const reset = fresh || !last?.active;
  const amount = leaving
    ? ease((0.25 - p.stateT) / 0.21)
    : tumble
      ? ease(p.stateT / 0.23)
      : combo && clip === 'drawCut'
        ? ease(a.t / 0.051)
        : 1;
  // Open the low reversal earlier, then keep the forearm in front of
  // the costume as the two palms close on the final beat.
  let back = 0,
    turn = 0;
  if (db && clip === 'whirl') turn = ease((0.162 - a.t) / 0.061);
  if (db && p.state === 'heavy') back = -0.97 * ease((0.38 - a.t) / 0.14);
  else if (roll) back = 0.08;
  else if (clip === 'heavyCrush') back = -0.53 * ease(((a?.t ?? 1) - 0.29) / 0.125);
  hinge(h, h.right, dt, reset, amount, 0, back, turn);
  const state = track.get(h.right);
  if (h.shoulderFit) h.shoulderFit.strength = amount;
  state.active = true;
  state.air = air || plunge;
  const open = cut && !h.graph.off?.mesh.visible && ease((p.flurryAnim.u - 1.08) / 0.63);
  if (open) hinge(h, h.left, dt, reset || !state.free, open, p.flurryAnim.u, 0);
  state.free = !!open;
}

// The shoulder sheet is skinned by Graph after all joints have been
// fitted. Deflect its nearby folds around the sleeve, keeping
// the collar attached. Work in the same actor frame as the coat skin.
// Graph's coat Surface already saves and restores the affected buffers.
class Shoulder {
  constructor(body) {
    this.body = body;
    this.strength = 0;
  }
  restore() {}
  show() {
    if (!this.strength) return;
    this.fit(this.body.right);
    this.fit(this.body.left);
  }
  fit(arm) {
    const h = this.body;
    const attrs = h.graph.coat.geo.attributes;
    const positions = attrs.position.array,
      normals = attrs.normal.array;
    start.setFromMatrixPosition(arm.upper.solved);
    axis.set(0, -1, 0).transformDirection(arm.upper.solved);
    // Near the hanging arm, push the cape to the back of the sleeve.
    // Pure radial projection puts a fold on the front of the arm when
    // a triangle straddles the sleeve axis.
    x.set(arm.left ? -1 : 1, 0, -0.68)
      .transformDirection(h.chest.solved)
      .projectOnPlane(axis)
      .normalize();
    y.set(0, -1, 0).transformDirection(h.chest.solved);
    const underarm = this.clearance && !arm.left ? this.clearance * ease((axis.dot(y) - 0.44) / 0.34) : 0;
    for (let i = 0; i < positions.length; i += 3) {
      take(radial, positions, i).sub(start);
      const t = radial.dot(axis);
      if (t <= 0.023 || t >= 0.338) continue;
      radial.addScaledVector(axis, -t);
      if (radial.lengthSq() >= 0.0196) continue;
      // Radial expansion falls to zero with zero slope at the edge.
      // Soften the very centre so a fold cannot flip or split there.
      const r = radial.length(),
        w = 1 - r / 0.14,
        div = Math.sqrt(0.000196 + r * r);
      const s = Math.min(1, (t - 0.023) / 0.078, (0.338 - t) / 0.06);
      const strength = this.strength;
      const k = (strength * 0.064 * w * Math.sqrt(w)) / div,
        scale = k * ease(s);
      take(to, positions, i).addScaledVector(radial, scale);
      // Only on the shared pose pass, move folds still inside the
      // padded sleeve out of its core. Vanish at the sleeve boundary.
      if (this.clearance && r > 1e-6) {
        const gap = 0.06 - r * (1 + scale);
        if (gap > 0) to.addScaledVector(radial, (this.clearance * ease(s) * gap) / r);
      }
      if (underarm) {
        const fold = ease((0.14 - r) / 0.058) * ease((t - 0.023) / 0.058) * ease((0.29 - t) / 0.1);
        const behind = to.sub(start).dot(x);
        to.add(start).addScaledVector(x, underarm * fold * Math.max(0, 0.06 - behind));
      }
      put(to, positions, i);
      const dr = -scale * (1.5 / (0.14 - r) + r / (div * div));
      const dt = k * 6 * s * (1 - s) * (t < 0.101 ? 1 / 0.078 : -1 / 0.06);
      guide
        .copy(radial)
        .multiplyScalar(dr / Math.max(0.000001, r))
        .addScaledVector(axis, dt);
      take(from, normals, i);
      const q = from.dot(radial) / (1 + scale + dr * r);
      from
        .addScaledVector(guide, -q)
        .addScaledVector(axis, scale * from.dot(axis))
        .normalize();
      put(from, normals, i);
    }
  }
}
