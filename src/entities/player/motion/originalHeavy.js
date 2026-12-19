import { Euler, Quaternion } from 'three';
import { heavyDrive } from './drive.js';

// Original Piercing Gale. Each action gets its own strike clock.
// No press counter or future intent participates in the sample.
const D = Math.PI / 180;
function sample(keys, t) {
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1][0] < t) i++;
  const a = keys[Math.max(0, i - 1)],
    b = keys[i],
    c = keys[i + 1],
    d = keys[Math.min(keys.length - 1, i + 2)];
  const span = c[0] - b[0],
    u = Math.max(0, Math.min(1, (t - b[0]) / span));
  const tangent = (p, q, r, k) => {
    const l = (q[k] - p[k]) / (q[0] - p[0]),
      m = (r[k] - q[k]) / (r[0] - q[0]);
    return l * m > 0 ? (2 * l * m) / (l + m) : 0;
  };
  return b.map(
    (x, k) =>
      x +
      (c[k] - x) * u * u * (3 - 2 * u) +
      span * u * (1 - u) * ((1 - u) * tangent(a, b, c, k) - u * tangent(b, c, d, k))
  );
}
const rot = (x, y, z) => new Quaternion().setFromEuler(new Euler(x * D, y * D, z * D, 'YXZ'));
export function originalHeavy(h, t, point, axis, other, facing, dt, track) {
  const a = sample(heavyDrive, t);
  const target = rot(a[7], a[6], a[8]);
  track.torso ??= facing.clone();
  track.torso.rotateTowards(target, dt * 10);
  facing.copy(track.torso);
  const origin = h.chest.position.clone().setFromMatrixPosition(h.chest.solved);
  h.chest.solved.makeRotationFromQuaternion(facing).setPosition(origin);
  h.chest.relative(h.spine);
  point.set(a[1], a[2], a[3]).multiplyScalar(0.01);
  other.set(a[9], a[10], a[11]).multiplyScalar(0.01);
  const yaw = a[4] * D,
    el = a[5] * D;
  axis.set(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el));
  const slide = Math.max(0, Math.min(1, t / 117, 1 - (t - 640) / 127));
  h.right.glove.local.elements[14] = -slide * (h.rig.sword.userData.gripSwap?.s ?? 0.123);
  h.pair.hand.local.elements[14] = 0;
  return rot(a[7] * 0.3, a[6] * 0.24, a[8] * 0.3);
}
