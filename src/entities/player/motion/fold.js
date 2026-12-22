// Carry the sleeves around the ribs with the wrists still on the same arc.
// Applied only to draw-space matrices. Leave the transported poles and
// sleeve history alone for the next step.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { ease } from './phrases.js';

const v = () => new Vector3();
const axis = v(),
  radial = v(),
  toward = v(),
  across = v(),
  end = v(),
  joint = v();
const from = v(),
  to = v(),
  spin = new Quaternion(),
  mat = new Matrix4();

function swing(frame, a, b, c, d) {
  from.subVectors(b, a).normalize();
  to.subVectors(d, c).normalize();
  mat.makeRotationFromQuaternion(spin.setFromUnitVectors(from, to));
  frame.solved.premultiply(mat).setPosition(c);
}

function steer(body, arm, x, y, z, t, extra = 0) {
  if (t <= 0 && !extra) return;
  const { start, mid, goal, upper, lower, a, b } = arm;
  mid.setFromMatrixPosition(lower.solved);
  end.copy(goal);
  // Only the free left hand needs more room on the return swing.
  if (extra) end.add(across.set(0.135, -0.012, -0.021).applyQuaternion(body.ribs).multiplyScalar(extra));
  axis.subVectors(end, start);
  const d = axis.length();
  if (d < 0.06 || d >= a + b - 0.00001) return;
  axis.divideScalar(d);
  const along = 0.5 * (d + ((a - b) * (a + b)) / d);
  radial.subVectors(mid, start);
  radial.addScaledVector(axis, -radial.dot(axis)).normalize();
  toward.set(x, y, z).applyQuaternion(body.ribs);
  toward.addScaledVector(axis, -toward.dot(axis));
  if (toward.lengthSq() < 0.0001 || radial.lengthSq() < 0.9) return;
  const angle = Math.atan2(across.crossVectors(radial, toward).dot(axis), radial.dot(toward));
  radial.applyAxisAngle(axis, t * angle);
  joint
    .copy(start)
    .addScaledVector(axis, along)
    .addScaledVector(radial, Math.sqrt(a * a - along * along));
  swing(upper, start, mid, start, joint);
  swing(lower, mid, goal, joint, end);
  const m = mat.copy(upper.solved).invert().multiply(lower.solved).elements;
  const roll = Math.atan2(-m[4], -m[6]);
  upper.solved.multiply(mat.makeRotationY(t * roll));
  upper.relative(body.chest);
  lower.relative(upper);
  mid.copy(joint);
  if (extra) goal.copy(end);
}

export function fitFold(body, p) {
  const { right, left } = body;
  if (
    p.state === 'attack' &&
    p.atk?.def.name === 'rollCut' &&
    !p.atk.rip &&
    !p.atk.exec &&
    p.anim.atkAnim?.clip === 'rollCut'
  ) {
    const t = p.atk.t;
    const draw = ease((t - 0.015) / 0.052) * ease((0.128 - t) / 0.052);
    steer(body, right, -1, -0.62, -0.06, 0.8 * draw);
    return;
  }
  const f = p.flurry;
  if (p.state !== 'flurry' || f.art !== 'heavensplit' || !f.air || p.flurryAnim.pose !== 'cut') return;
  // During a blink i already names the next cut, though the outgoing
  // pose is still being drawn.
  const i = f.i - (f.hidden ? 1 : 0),
    u = p.flurryAnim.u;
  if (i === 0 && !body.graph.off?.mesh.visible) {
    steer(body, right, -1, -0.55, 0.05, 0.84 * ease((u - 1.83) / 0.26));
  } else if (i === 1 && !body.graph.off?.mesh.visible) {
    steer(body, right, -0.26, -0.73, 1, ease((1.61 - u) / 0.46));
    // Begin opening before the fast downward pass. At the peak of the
    // arc the hand already has the lateral clearance it needs.
    const reach = ease((u - 0.33) / 1.11) * ease((2.157 - u) / 0.565);
    steer(body, left, 0.54, -1, -0.16, ease((u - 1.04) / 0.37), reach);
  } else if (i === f.cuts) {
    steer(body, right, -1, -0.32, 0.2, ease((u - 1.21) / 0.38) * ease((2.05 - u) / 0.57));
  }
}

// The loose edge of the rigid sleeve extends 64 mm past the pivot.
// Draw in only its outside fold and the proximal wrap around the joint.
// Keep the wrist plate in the regular bracer fit and keep the lining intact.
function foldWeight(p) {
  if (
    p.state === 'attack' &&
    p.atk?.def.name === 'rollCut' &&
    !p.atk.rip &&
    !p.atk.exec &&
    p.anim.atkAnim?.clip === 'rollCut'
  ) {
    return ease(p.atk.t / 0.05) * ease((0.25 - p.atk.t) / 0.1);
  }
  if (p.state !== 'flurry' || p.flurry.art !== 'heavensplit' || !p.flurry.air || p.flurryAnim.pose !== 'cut') return 0;
  const f = p.flurry,
    u = p.flurryAnim.u,
    i = f.i - (f.hidden ? 1 : 0);
  if (i === f.cuts) return ease((u - 1) / 0.4) * ease((2 - u) / 0.31);
  return i === 0 ? ease((u - 1.41) / 0.45) : i === 1 ? ease((2.2 - u) / 0.32) : 0;
}

function elbowPanel(mesh, rig, bind, upper, first, count, local) {
  const points = new Float32Array(3 * count),
    normals = points.slice();
  const panel = bind(mesh, rig.root, points, normals, first);
  const base = panel.segments[0].original.slice(),
    normal = panel.segments[1].original.slice();
  // The segmented scan includes two narrow corners of the old mantle in
  // the upper sleeve. The outermost one is 164 mm from the bone and
  // crosses the sleeve every time the arm turns. Bring just the outer
  // cloth back to the radial profile of the continuous part of the scan.
  // Do this once in joint space, before the existing elbow fold. Do not
  // include the separate joint lining at the end of a joined buffer.
  if (upper && count >= 684) {
    const check = from.fromArray(base, 579 * 3).applyMatrix4(local);
    if (check.distanceTo(new Vector3(0.159, -0.141, 0.042)) < 0.0015) {
      const inv = local.clone().invert();
      for (let k = 0; k < 684 * 3; k += 3) {
        from.fromArray(base, k).applyMatrix4(local);
        const r = Math.hypot(from.x, from.z);
        const cap = 0.069 + 0.005 * ease((-0.165 - from.y) / 0.072);
        if (r <= cap) continue;
        const width = 0.019,
          t = (r - cap) / width;
        const radius = cap + width * (1 - Math.exp(-t));
        const ratio = radius / r;
        toward.set(from.x / r, 0, from.z / r);
        from.x *= ratio;
        from.z *= ratio;
        from.applyMatrix4(inv).toArray(base, k);
        across.fromArray(normal, k).transformDirection(local);
        const w = across.dot(toward);
        if (w > 0) across.lerp(toward, 0.64 * ease((r - cap) / 0.058)).normalize();
        across.transformDirection(inv).toArray(normal, k);
      }
    }
  }

  const shift = new Float32Array(3 * count),
    turn = shift.slice();
  const pivot = upper ? rig.arms.R.fore.position : new Vector3();
  const origin = pivot.clone().applyMatrix4(mat.copy(local).invert());
  const dir = new Vector3(0, upper ? 1 : -1, 0).transformDirection(mat);
  // Precompute a radial taper in bind space. The surface normal follows
  // the inverse transpose of the radial scale and its axial falloff.
  for (let k = 0; k < points.length; k += 3) {
    from.fromArray(base, k).sub(origin);
    const y = from.dot(dir),
      d = from.length(),
      t = (0.1 - y) / 0.095;
    const h = ease(t),
      r = 0.056 + 0.12 * (d - 0.056) + 0.42 * Math.max(0, y);
    if (d <= r || h <= 0) continue;
    const scale = h * (r / d - 1);
    to.copy(from).multiplyScalar(scale).toArray(shift, k);
    const dr = (h * (0.12 - r / d)) / (d * d);
    const dy = (y > 0 ? (0.42 * h) / d : 0) - (t < 1 ? (6 * t * (1 - t) * (r / d - 1)) / 0.095 : 0);
    toward.copy(from).multiplyScalar(dr).addScaledVector(dir, dy);
    across.fromArray(normal, k);
    const den = 1 + scale + from.dot(toward);
    if (den > 0.01)
      to.copy(across)
        .addScaledVector(toward, -from.dot(across) / den)
        .normalize()
        .sub(across)
        .toArray(turn, k);
  }
  panel.fit = (p, weight, pose) => {
    const w = foldWeight(p);
    if (!w && !(upper && pose)) return false;
    for (let k = 0; k < points.length; k++) {
      points[k] = base[k] + w * shift[k];
      normals[k] = normal[k] + w * turn[k];
    }
    return true;
  };
  return panel;
}

export function elbowPanels(rig, bind) {
  const panels = [],
    arm = rig.arms.R;
  const mesh = rig.root.children.find((n) => n.userData.bodySkin);
  const skin = mesh?.userData.bodySkin;
  for (const upper of [true, false]) {
    const node = upper ? arm.upper : arm.fore;
    const count = upper ? 684 : 541;
    if (skin) {
      // The same segmented sleeve precedes the plate and joint lining.
      // Bind only this range in the shared rest buffer.
      const joint = skin.nodes.indexOf(node);
      if (joint < 0) continue;
      const first = skin.own.indexOf(joint);
      if (first < 0 || skin.own[first + count - 1] !== joint) continue;
      panels.push(elbowPanel(mesh, rig, bind, upper, first, count, skin.binv[joint]));
    } else {
      for (const m of node.children) {
        if (!m.isMesh || m.userData.slot !== 'arms') continue;
        const n = m.geometry.attributes.position.count;
        if (n === count || n === count + 504) panels.push(elbowPanel(m, rig, bind, upper, 0, n, new Matrix4()));
      }
    }
  }
  return panels;
}
