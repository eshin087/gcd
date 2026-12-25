// Keep the sleeve and palm as the two real boundaries of the wrist.
// The original cubic can turn back on itself when its end points cross
// as the wrist folds. Transport the cuff's frame to the glove by the
// shortest rotation, independent of how short the visible span becomes.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { put, vertexNormals } from '../points.js';
import { ease } from './phrases.js';

const local = new Matrix4(),
  rotate = new Quaternion(),
  tilt = new Quaternion();
const start = new Vector3(),
  end = new Vector3(),
  along = new Vector3();
const center = new Vector3(),
  normal = new Vector3(),
  side = new Vector3();
const into = new Vector3(),
  a = new Vector3(),
  b = new Vector3(),
  point = new Vector3();
const TAU = 2 * Math.PI;
function at(table, radians) {
  const turns = radians / TAU;
  const u = (turns - Math.floor(turns)) * table.length,
    i = Math.floor(u);
  const x = table[i % table.length];
  return x + (table[(i + 1) % table.length] - x) * (u - i);
}

export function seatCuff(fill, weight, shift) {
  const { fore, glove, dA, cA, cB, mesh, n, s } = fill;
  const attr = mesh.geometry.attributes.position;
  if (!(weight > 0) || n < 3 || s < 6 || attr.count !== n * (s + 1)) return false;
  local.copy(fore.matrixWorld).invert().multiply(glove.matrixWorld);
  end.copy(cB).applyMatrix4(local);
  const distance = end.distanceTo(cA);
  if (!(distance > 0.002 && distance < 0.17)) return false;
  into.copy(fill.nB).negate().transformDirection(local);
  weight *= ease((distance - 0.002) / 0.012) * ease((0.17 - distance) / 0.045) * ease((1 + dA.dot(into)) / 0.48);
  if (weight < 0.0001) return false;
  // Let the distal fabric follow the palm heel. Most give is across
  // the cuff, with less compression back toward the elbow. The leading
  // edge remains behind the knuckles even on a strong lateral reach.
  along.copy(dA).add(into).normalize();
  shift.subVectors(end, cA).addScaledVector(along, -0.019);
  const axial = shift.dot(dA);
  shift.addScaledVector(dA, -axial).multiplyScalar(0.76).clampLength(0, 0.032);
  shift.addScaledVector(dA, Math.max(-0.016, Math.min(0.035, axial * 0.72)));
  // Protect the inner edge when the hand folds over its own forearm.
  const axis = a.set(0, 0, 1).transformDirection(local);
  b.setFromMatrixPosition(local).sub(cA);
  b.addScaledVector(axis, -axis.dot(b));
  const radius = b.length();
  if (radius > 0.00001) {
    b.divideScalar(radius);
    const toward = shift.dot(b);
    if (toward > 0) shift.addScaledVector(b, -Math.max(0, toward - Math.max(0, radius - 0.061)));
  }
  shift.clampLength(0, 0.041);
  // The heel alone cannot locate the middle of a flared cuff. During a
  // nearly axial pass, keep its inside edge clear as well. Use the same
  // shift for the plate and the lining so they cannot pull apart.
  if (fill.mounted && axis.y < -0.59) {
    point.set(0, 0, -0.108).applyMatrix4(fill.mounted);
    const near = ease((-axis.y - 0.59) / 0.26) * ease((-0.045 - point.y) / 0.045) * ease((point.y + 0.26) / 0.045);
    if (near > 0) {
      const reach = (-0.166 - point.y) / axis.y;
      b.set(-0.048, -0.166, -0.007).sub(point).addScaledVector(axis, -reach);
      const room = b.length();
      // Near the centreline favour the side of the actual palm heel.
      a.subVectors(end, point).addScaledVector(axis, (point.y - end.y) / axis.y);
      b.lerp(a, 0.72 * ease((0.09 - room) / 0.079));
      b.normalize();
      const pressure = Math.min(0.064, Math.max(0, 0.092 - room - shift.dot(b)));
      shift.addScaledVector(b, near * pressure).clampLength(0, 0.066);
    }
  }
  shift.multiplyScalar(weight);
  start.copy(cA).add(shift);
  // Both seams sit under the cut edges. Reserve enough cloth inside
  // each piece for the inner radius of a folded wrist. A span shorter
  // than that radius would make the lining turn through itself.
  const gap = a.subVectors(end, start).dot(along);
  const bend = Math.acos(Math.min(1, Math.max(-1, dA.dot(into))));
  const tuck = Math.max(0, Math.min(0.048, (0.022 + 0.048 * bend - gap) / Math.max(0.55, dA.dot(along))));
  start.addScaledVector(dA, -0.56 * tuck);
  end.addScaledVector(into, 0.44 * tuck);
  const travel = a.subVectors(end, start).dot(along);
  const sweep = Math.max(0, Math.min(1, travel / (0.056 * bend + 0.0001)));
  const scale = Math.cbrt(Math.abs(local.determinant()));
  rotate.setFromUnitVectors(dA, into);
  a.copy(fill.uA).applyQuaternion(rotate);
  b.crossVectors(into, a);
  point.copy(fill.uB).transformDirection(local);
  const phi = Math.atan2(point.dot(b), point.dot(a));
  const sign = point.copy(fill.vB).transformDirection(local).dot(b) < 0 ? -1 : 1;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1),
      u = ease(t);
    tilt.identity().slerp(rotate, 0.5 + (t - 0.5) * sweep);
    normal.copy(fill.uA).applyQuaternion(tilt);
    side.copy(fill.vA).applyQuaternion(tilt);
    center.lerpVectors(start, end, t);
    // A slight hollow between the sleeve flare and the palm heel.
    const taper =
      1 - 0.012 * Math.sin(Math.PI * t) - (((0.09 + 0.05 * t) * tuck) / 0.048) * (1 - Math.sin(Math.PI * t));
    for (let j = 0; j <= s; j++) {
      const theta = ((j % s) / s) * TAU;
      const r = taper * ((1 - u) * at(fill.TA, theta) + u * scale * at(fill.TB, sign * (theta - phi)));
      point
        .copy(center)
        .addScaledVector(normal, r * Math.cos(theta))
        .addScaledVector(side, r * Math.sin(theta));
      const k = i * (s + 1) + j;
      if (weight < 1) {
        // The proximal boundary follows the same displacement as the
        // actual bracer even during the first and last partial frames.
        a.fromBufferAttribute(attr, k).addScaledVector(shift, 1 - t);
        point.lerp(a, 1 - weight);
      }
      put(point, attr.array, 3 * k);
    }
  }
  attr.needsUpdate = true;
  vertexNormals(mesh.geometry);
  return true;
}
