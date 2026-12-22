// The hand cut has a separate thumb and four distinct finger tips below
// the main knuckles. Join duplicate facet vertices when finding those
// components, or a small opening can pull a seam apart. Done once on
// the first throw, and skipped on any other glove mesh.
import { ease } from './phrases.js';

export function tips(points, indices) {
  const count = points.length / 3;
  const roots = new Uint16Array(count),
    seen = new Map(),
    fingers = new Uint8Array(count);
  function root(i) {
    while (i !== roots[i]) i = roots[i];
    return i;
  }
  function join(i, j) {
    if (points[i * 3 + 1] < 0.02 && points[j * 3 + 1] < 0.02) roots[root(i)] = root(j);
  }
  for (let i = 0; i < count; i++) {
    roots[i] = i;
    const k = 3 * i;
    if (points[k + 1] >= 0.02) continue;
    const key = points[k] + '/' + points[k + 1] + '/' + points[k + 2];
    if (seen.has(key)) join(i, seen.get(key));
    else seen.set(key, i);
  }
  for (let k = 0; k < indices.length; k += 3) {
    const a = indices[k],
      b = indices[k + 1],
      c = indices[k + 2];
    join(a, b);
    join(b, c);
    join(c, a);
  }
  for (let i = 0; i < count; i++) {
    if (points[3 * i] < -0.018 && points[3 * i + 1] < -0.01) fingers[root(i)] = 1;
  }
  return { count, fingers, root };
}

export function openTips(points, indices) {
  const { count, fingers, root } = tips(points, indices);
  // Relax about the two bends. Preserve the thumb, heel and cuff.
  for (let i = 0; i < count; i++) {
    const k = i * 3,
      x = points[k],
      y = points[k + 1];
    if (y >= 0.049 || (!fingers[root(i)] && x >= 0)) continue;
    const w = ease((0.049 - y) / 0.058) * (y < 0.02 ? 1 : ease(-x / 0.02));
    const a = Math.atan2(-y, -x);
    const joint = -0.225 * w * ease((a - 0.12) / 1.15);
    const u = Math.cos(joint) * (x + 0.037) - Math.sin(joint) * (y + 0.022) + 0.003;
    const v = Math.sin(joint) * (x + 0.037) + Math.cos(joint) * (y + 0.022) - 0.041;
    const bend = -0.33 * w;
    points[k] = Math.cos(bend) * u - Math.sin(bend) * v - 0.04;
    points[k + 1] = Math.sin(bend) * u + Math.cos(bend) * v + 0.019;
    points[k + 2] *= 1 + 0.045 * w * ease((a + 0.4) / 1.5);
  }
}
