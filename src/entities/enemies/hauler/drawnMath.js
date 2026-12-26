import * as THREE from 'three';

// The small sums of the Hauler's drawn body (drawnRobot.js, drawnFeet.js, drawnFold.js). No allocation.

export const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
export const RAD = Math.PI / 180;
export const v3 = () => new THREE.Vector3(), q4 = () => new THREE.Quaternion();
/** A vector out of a plain list (never `fromArray`: ARCHITECTURE "Conventions"). */
export const vec = (a) => new THREE.Vector3(a[0], a[1], a[2]);
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, k) => a + (b - a) * k;
export const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
export const smooth = (u) => {
  const x = u < 0 ? 0 : u > 1 ? 1 : u;
  return x * x * (3 - 2 * x);
};
/** 0 outside [a, b], 1 at m, smooth between. */
export const bump = (x, a, m, b) => (x <= a || x >= b ? 0 : x < m ? smooth((x - a) / (m - a)) : smooth((b - x) / (b - m)));

/** A turn as its axis times its angle, and back (`k` of it). */
export function logQ(q, out) {
  const l = Math.hypot(q.x, q.y, q.z);
  if (l < 1e-9) return out.set(0, 0, 0);
  const a = (2 * Math.atan2(l, Math.abs(q.w)) * (q.w < 0 ? -1 : 1)) / l;
  return out.set(q.x * a, q.y * a, q.z * a);
}
export function expQ(v, out, k = 1) {
  const l = v.length(), a = l * k;
  if (l < 1e-9) return out.set(0, 0, 0, 1);
  const s = Math.sin(a / 2) / l;
  return out.set(v.x * s, v.y * s, v.z * s, Math.cos(a / 2));
}

/** `k` of a turn added to a sum of turns (`near` one of them, for the sign); the sum is normalized when it is whole. */
export function addQ(out, q, near, k) {
  if (q.dot(near) < 0) k = -k;
  out.set(out.x + q.x * k, out.y + q.y * k, out.z + q.z * k, out.w + q.w * k);
}

/** A value on a critically damped spring, stepped exactly (any dt): { x, v } eases to `to` at `w` (1/s). */
export const spring = () => ({ x: 0, v: 0 });
export function toward(o, to, w, dt) {
  const e = Math.exp(-w * dt), x = o.x - to, j = o.v + w * x;
  o.x = to + (x + j * dt) * e;
  o.v = (o.v - w * j * dt) * e;
  return o.x;
}
/** The same for a vector and its speed, to zero. */
export function easeV(x, v, w, dt) {
  const e = Math.exp(-w * dt);
  let j = v.x + w * x.x;
  x.x = (x.x + j * dt) * e;
  v.x = (v.x - w * j * dt) * e;
  j = v.y + w * x.y;
  x.y = (x.y + j * dt) * e;
  v.y = (v.y - w * j * dt) * e;
  j = v.z + w * x.z;
  x.z = (x.z + j * dt) * e;
  v.z = (v.z - w * j * dt) * e;
}
