// Refit the segmented glove in its rest frame. The open cut
// is shared by all four slots, including the reflected free glove. Index
// the 12 boundary vertices once and carry all duplicate facets together.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { put, take } from '../points.js';
import { ease } from './phrases.js';

const V = () => new Vector3();
const ring = [121, 249, 252, 255, 338, 337, 340, 1033, 1029, 353, 350, 124];
const p = V(),
  q = V(),
  d = V(),
  edge = V(),
  center = V(),
  axis = V();
const t = new Quaternion(),
  bend = new Quaternion();
const transform = new Matrix4();
const key = (a, k) => a[k] + '/' + a[k + 1] + '/' + a[k + 2];

function cut(hand, free, left) {
  const src = hand.segments[0].original;
  const rest = V(),
    raw = V(),
    dir = V(),
    trim = V();
  const inlet = new Map();
  for (const i of ring) rest.add(raw.fromArray(src, 3 * i));
  rest.divideScalar(ring.length);
  if (free) dir.set(0, 1, 0);
  else dir.copy(rest).normalize();
  for (const i of ring) {
    const radial = V()
      .fromArray(src, 3 * i)
      .sub(rest)
      .projectOnPlane(dir)
      .normalize();
    trim.add(radial);
    inlet.set(key(src, 3 * i), radial);
  }
  trim.divideScalar(ring.length);
  for (const r of inlet.values()) r.sub(trim).normalize();
  const rows = [];
  for (let k = 0; k < src.length; k += 3) {
    const rim = inlet.get(key(src, k));
    d.fromArray(src, k).sub(rest);
    const z = d.dot(dir);
    const roots = free ? 1 : ease((src[k + (left ? 0 : 1)] - 0.018) / 0.024);
    const w = rim ? 1 : roots * ease((z + 0.095) / 0.071);
    if (!w) continue;
    // Preserve the thickness of each section. Rotating around the grasp
    // with different weights on either side of the cut pinches it flat.
    const radial = rim || d.clone().projectOnPlane(dir);
    const r = radial.length();
    if (r < 1e-6) continue;
    // The source also has tiny loose faces just beyond the rim.
    // Tuck that fragment inside the continuous glove wall.
    const fragment = k >= 3 * 1022 && k < 3 * 1028;
    const radius = fragment ? 0.029 : rim ? 0.041 : r + w * (0.043 + 0.003 * ease((-z - 0.016) / 0.04) - r) * 0.76;
    radial.setLength(radius);
    // Suppress the long spike at the back of the loose cuff. The inner
    // edge of the glove ends inside the lining, not through the plate.
    const depth = fragment ? -0.014 : rim ? 0 : Math.min(-0.003, z * 0.83 - 0.003);
    rows.push({ k, w, radial, depth });
  }
  return { rest, dir, rows, points: src.slice(), normals: src.slice() };
}

export function shapeHand(hand, amount, palm, points, freeFore, source) {
  const free = !!freeFore;
  const data = (hand.section ??= cut(hand, free, palm?.left));
  const { dir, rows } = data;
  if (free) {
    // The free glove rotates about its own wrist. Carry the inlet back
    // toward that pivot as the hand bends independently of the sleeve.
    transform.copy(hand.mesh.matrixWorld).invert().multiply(freeFore.matrixWorld);
    center.set(-0.00723, -0.248, 0.006546).applyMatrix4(transform);
    axis.set(0, 1, 0).transformDirection(transform).lerp(dir, 0.56).normalize();
  } else {
    axis.copy(palm.cB).normalize();
    center.copy(palm.cB);
    if (!palm.left) center.addScaledVector(axis, 0.012);
  }
  bend.setFromUnitVectors(dir, axis);
  data.points.set(points);
  for (const { k, w, radial, depth } of rows) {
    t.identity().slerp(bend, w);
    q.copy(radial).applyQuaternion(t).add(center).addScaledVector(axis, depth);
    // (`min` is 0.034 at the most. Math.hypot makes an object at every call.)
    if (!free && q.x * q.x + q.y * q.y < 0.0012) {
      // Keep the inside crease away from the cylindrical contact surface.
      const r = Math.hypot(q.x, q.y);
      const min = 0.026 + 0.008 * ease((depth + 0.058) / 0.038);
      if (r > 0.0001 && r < min) {
        q.x *= min / r;
        q.y *= min / r;
      }
    }
    // Blend from the unbent source at the knuckles. The old deformation
    // remains the transition endpoint and never receives the fitted data.
    q.lerp(take(p, source, k), 1 - w);
    put(take(p, points, k).lerp(q, amount), data.points, k);
  }
  return data.points;
}

// Rebuild the original faceted normals after both contact and palm fitting.
// The shared rigid slots and the depth copy receive the same vertices.
export function sectionNormals(hand, points) {
  const out = hand.section.normals,
    ids = hand.mesh.geometry.index.array;
  out.fill(0);
  for (let i = 0; i < ids.length; i += 3) {
    take(p, points, 3 * ids[i]);
    take(q, points, 3 * ids[i + 1]).sub(p);
    take(edge, points, 3 * ids[i + 2]).sub(p);
    q.cross(edge);
    for (let j = i; j < i + 3; j++) {
      const k = 3 * ids[j];
      out[k] += q.x;
      out[k + 1] += q.y;
      out[k + 2] += q.z;
    }
  }
  for (let k = 0; k < out.length; k += 3) put(take(p, out, k).normalize(), out, k);
  return out;
}
