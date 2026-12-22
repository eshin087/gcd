import { sin, cos, max, min, rand, gate, out, spin, fract, tent, wave } from './pen.js';
import {
  FIRE,
  IRON,
  IVORY,
  STEEL,
  SAINT,
  DUSK,
  EDGE,
  CHIP,
  GRAIN,
  RUSH,
  FLAME,
  SHINE,
  MIST,
  CONTACT,
} from './strokes.js';
import { shed } from './motion.js';

// Local reflections on the live textured hide. Reuse the two articulated
// lights from the reveal. No spot remains on the skin when the blow stops.
// The physical trail, ground strike and tell also stand alone on the
// procedural Wyrm, where there is no such material.
export function catchHide(d, a, b, k, heat, r = 2.1, other = k * 0.51, span = r) {
  const gl = d.glb?.look;
  if (!gl || k < 0.023 || gl.uCinderFold.value.w > 0) return;
  gl.uCinderChest.value.set(a.x, a.y, a.z, k);
  gl.uCinderSnout.value.set(b.x, b.y, b.z, other);
  gl.uCinderFold.value.set(1 / (r * r), 1 / (span * span), heat, 3);
}

// A short flame or glint on the exposed side of a real joint. Only a
// contact stroke can touch the surface, and depth still wins behind it.
export function glint(s, p, side, up, ahead, tone, k) {
  if (k < 0.06 || !s.left) return;
  const a = s.at(p, side * 0.59, up * 0.83, ahead * 0.68),
    b = s.at(p, side, up, ahead);
  s.line(a, b, tone, CONTACT, 0.328, k * 2.26, 0.174, k * 0.74);
  if (!s.low && s.left) s.line(a, s.at(b, 0.28 * side, 0.31, 0.12), IRON, SHINE, 0.14, k * 1.71);
}
// The moving toe leaves parallel, tapering marks. An arc follows the
// measured path instead of rotating an assumed sweep about the shoulder.
export function comb(s, c, key, k, hot, weight) {
  const p = c.pose[key],
    side = key === 'hand' ? -1 : 1;
  if (!s.left || k < 0.05) return;
  const t = c.after,
    f = gate(t, -0.191, -0.02) * (1 - gate(t, 0.02, 0.17));
  const tip = hot ? IRON : IVORY;
  glint(s, p, 0.47 * side, 0.62, 0.76, tip, k);
  if (!c.n || f < 0.06) return;
  const n = min(c.n, s.low ? 5 : 9);
  let last = -1;
  for (let z = 0; z < n; z++) {
    const q = c.past[z];
    if (q.strike !== c.i || s.now - q.at > 0.194 || q[key].distanceToSquared(p) > 77) break;
    last = z;
  }
  if (last < 0) return;
  const mid = c.past[last >> 1][key],
    end = c.past[last][key];
  if (end.distanceToSquared(p) < 0.16) return;
  const strand = s.low ? 1 : 2;
  for (let j = -strand; j <= strand && s.left; j++) {
    const w = j / (s.low ? 1 : 2),
      h = weight * (1.05 - 0.41 * Math.abs(w));
    const mark = s.at(p, side * 0.225 + 0.19 * w, 0.58 + w * 0.53, 0.49 + 0.16 * w);
    const edge = s.at(end, 0.52 * side + 0.36 * w, 0.72 + w * 0.96, -0.52 - 0.34 * w);
    const bow = s.at(mid, 0.49 * side + 0.39 * w, 0.85 + 0.71 * w, 0.28 + 0.38 * w);
    // Translate a sampled midpoint into a Bezier control. Preserve
    // the real turn even when it crosses the centreline of the body.
    bow.multiplyScalar(2).addScaledVector(mark, -0.5).addScaledVector(edge, -0.5);
    const ink = j === 0 ? tip : hot ? FIRE : STEEL;
    s.bend(
      mark,
      bow,
      edge,
      ink,
      j === 0 ? EDGE : hot ? FLAME : RUSH,
      0.37 * h,
      k * f * (2.31 - 0.53 * Math.abs(w)),
      s.count(4, 1),
      0.16,
      0.12,
      j
    );
    if (!s.low && s.bits && j !== 0 && f > 0.47) shed(s, mark, ink, "'", 1.9, 1.28, spin(j) + 0.56 * t, -9);
  }
}

// Two half-crowns leave a clear break in front of the landing. Each
// shard travels under gravity. The brightest teeth fade as they touch
// dirt, leaving a short fan of grit and two shallow, wavering cuts.
export function quarry(s, p, t, yaw, r, hot = 0, loft = 1, seed = 0) {
  if (t < 0 || t > 0.84 || !s.left) return;
  const steps = s.count(6, 3),
    bright = hot ? IRON : IVORY;
  const core = hot === 2 ? FIRE : hot === 1 ? IRON : STEEL;
  for (let i = 0; i < steps && s.left; i++) {
    for (let side = -1; side <= 1 && s.left; side += 2) {
      const id = i * 2 + side + seed + 3 * i;
      const u = (t + 0.028 - 0.041 * rand(id)) / (0.41 + 0.203 * rand(id + 6));
      if (u <= 0 || u >= 1) continue;
      const angle = yaw + side * (0.35 + (2.52 * (i + 0.36 * rand(33 + id))) / steps);
      const travel = r * (0.793 + 0.21 * rand(id + 21)),
        power = tent(u, 0.216);
      const height = loft * (0.77 + 1.73 * rand(14 + id));
      const lift = height * 4 * u * (1 - u);
      const v = max(0.002, u - 0.213);
      const a = s.polar(p, angle, travel * (0.25 + 0.75 * out(u)), lift);
      const trail = s.polar(p, angle - 0.18 * side, travel * (0.218 + 0.74 * out(v)), height * 4 * v * (1 - v) * 0.73);
      s.line(
        a,
        trail,
        i % 3 ? core : bright,
        i % 3 ? CHIP : EDGE,
        0.33 + 0.11 * loft,
        2.34 * power,
        0.136,
        0.57 * power,
        id
      );
      if (!s.low && s.left) {
        const root = s.polar(p, angle, travel * (0.35 + 0.59 * out(u)), 0.059);
        const skid = s.polar(p, angle + 0.17 * side, travel * (0.13 + 0.56 * out(u)), 0.044);
        s.line(root, skid, hot === 2 ? FIRE : DUSK, hot ? FLAME : MIST, 0.52, 1.89 * power, 0.32, 0.49 * power, id);
      }
      if (s.bits && u > 0.11 && u < 0.24) shed(s, a, bright, i % 2 ? '.' : "'", 1.18, 1.4, angle, -9);
    }
  }
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const u = gate(t, 0.011, 0.59),
      k = 1 - gate(t, 0.17, 0.82);
    if (u <= 0 || k <= 0) continue;
    const a = s.polar(p, yaw + j * 1.27, r * (0.34 + 0.56 * u), 0.09);
    const v = s.polar(p, yaw + j * 1.58, r * 0.67 * u, 0.14);
    s.bend(a, v, p, core, hot ? FLAME : GRAIN, 0.387, k * 1.65, s.count(4, 1), 0.18, 0.11, seed);
  }
}
