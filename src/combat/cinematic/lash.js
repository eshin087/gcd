import { min, max, abs, hypot, rand, gate, wave, tent, spin } from './pen.js';
import { FIRE, IRON, GOLD, IVORY, STEEL, DUSK, EDGE, RUSH, THREAD, FLAME, CHIP, GRAIN } from './strokes.js';
import { wick } from './ceremony.js';
import { spall, shed } from './motion.js';
import { catchHide, quarry } from './scute.js';

// A tail travels several metres between two camera frames. Sample at the
// simulation rate. Choose the last uninterrupted bend with the same sign,
// with a bounded length, then fit through its real arc-length midpoint.
// Never draw the perpendicular join between the spine and an old sample.
function draft(s, c, k, tone, jab, slam) {
  const p = c.pose.rear;
  const range = slam ? 5.7 : jab ? 7.73 : 10.43;
  let last = p,
    dx = 0,
    dy = 0,
    dz = 0,
    len = 0,
    n = 0,
    sign = 0;
  for (let i = 0; i < min(c.n, 14); i++) {
    const q = c.past[i];
    if (q.strike !== c.i || s.now - q.at > (slam ? 0.135 : jab ? 0.128 : 0.196)) break;
    const v = q.rear,
      x = v.x - last.x,
      y = v.y - last.y,
      z = v.z - last.z,
      l = hypot(x, y, z);
    if (l < 0.026) continue;
    if (len + l > range || l > 5.51 || x * dx + y * dy + z * dz < -0.04) break;
    const spin = dx * z - dz * x;
    if (spin * sign < -0.053) break;
    if (abs(spin) > 0.053) sign = spin;
    len += l;
    n = i + 1;
    dx = x;
    dy = y;
    dz = z;
    last = v;
  }
  if (len < 0.42 || n === 0) return;
  let half = len * 0.5,
    from = p,
    mid = p;
  for (let i = 0; i < n; i++) {
    const q = c.past[i].rear,
      l = q.distanceTo(from);
    if (l > 0.001 && half <= l) {
      mid = s.mix(from, q, half / l);
      break;
    }
    half -= l;
    from = q;
  }
  const edge = s.off(p, 0, 0.44);
  const head = c.pose.inner;
  const warm = tone !== IVORY;
  // Drift out from the turning body only after the barbs pass. The two
  // comb teeth share the same travel but catch light at different times.
  const z = p.z - head.z,
    x = p.x - head.x,
    m = 1 / max(0.61, hypot(x, z));
  const h = k * gate(len, 0.37, 2.61);
  for (let j = 0; j < s.count(jab ? 2 : 3, 2) && s.left; j++) {
    const w = j === 0 ? 0 : j === 1 ? 1 : -1;
    const r = slam ? 0.41 * w : 0.47 * w;
    const a = s.off(edge, x * m * r, 0.27 * w, z * m * r);
    const b = s.off(
      last,
      (last.x - c.past[n - 1].inner.x) * r * m,
      0.44 + 0.38 * w,
      (last.z - c.past[n - 1].inner.z) * r * m
    );
    const v = s.off(mid, x * m * r, 0.32 + 0.34 * w, z * m * r);
    v.multiplyScalar(2).addScaledVector(a, -0.5).addScaledVector(b, -0.5);
    if (j === 0) {
      // Start just behind the tip so the separation reads as an air
      // trail when the arc intersects the end of the taper edge-on.
      s.ribbon(a, v, b, 0.074, 0.99, tone, EDGE, jab ? 0.417 : 0.474, h * 2.24, s.count(7, 3), 0.142, 7);
    } else
      s.ribbon(
        a,
        v,
        b,
        j === 1 ? 0.093 : 0.26,
        j === 1 ? 0.79 : 0.96,
        warm ? (j === 1 ? FIRE : IRON) : STEEL,
        j === 1 ? RUSH : THREAD,
        0.242,
        h * 1.82,
        s.count(5, 2),
        0.21,
        4 + j
      );
    if (!s.low && s.left && j > 0 && h > 0.41) {
      const peak = s.q(a, v, b, 0.47 + 0.17 * j);
      const q = s.off(peak, x * m * 0.51, 0.41, z * m * 0.51);
      s.line(peak, q, warm ? IRON : IVORY, CHIP, 0.212, h * 1.97, 0.074, h * 0.37, j);
      if (s.bits) shed(s, peak, tone, "'", 1.74, 2.07, spin(j), -13);
    }
  }
}
// The moving crescent is tied to the ninth link, further inside
// than the extreme whip. Preserve an actual middle sample as well as
// the far end during the fast turn across a stationary opponent.
function scythe(s, c, k, tone, jab) {
  if (c.n < 2 || k < 0.12 || !s.left) return;
  const tip = c.pose.second,
    root = c.pose.base;
  let a = tip,
    j = 0,
    n = 0;
  for (; j < c.n && j < 12; j++) {
    const q = c.past[j];
    if (q.strike !== c.i || s.now - q.at > 0.191) break;
    const p = q.second,
      l = p.distanceTo(a);
    if (l > 6.08 || l + n > 10.22) break;
    n += l;
    a = p;
  }
  if (j < 1 || n < 0.47) return;
  const past = c.past[j - 1],
    middle = c.past[(j - 1) >> 1];
  const L = gate(n, 0.31, 3.22),
    hot = tone !== IVORY;
  const weight = k * (0.43 + 0.57 * L);
  const center = s.off(tip, 0, 0.76);
  const end = s.off(a, 0, 0.89);
  const m = s.off(middle.second, 0, 1.23);
  // Parameterize by actual time between snapshots. Clamp the bend if
  // hit stop holds several samples at the same spot.
  const w = min(0.68, max(0.32, (s.now - middle.at) / max(0.01, s.now - past.at))),
    r = 1 - w;
  m.addScaledVector(center, -r * r)
    .addScaledVector(end, -w * w)
    .multiplyScalar(0.5 / (r * w));
  const half = s.mix(center, end, 0.5);
  m.sub(half)
    .clampLength(0, 0.46 * n)
    .add(half);
  const v = hot ? IRON : IVORY;
  // The outer scales shed a curved wave, rising a fraction over the
  // measured sweep then splitting into two barbs close to the dirt.
  m.addScaledVector(middle.second, 0.058 * L).addScaledVector(middle.base, -0.058 * L);
  s.ribbon(center, m, end, 0.045, 0.98, v, EDGE, jab ? 0.393 : 0.429, 2.13 * weight, s.count(5, 3), 0.12, 29);
  if (s.left && L > 0.21) {
    const a = s.mix(center, root, 0.125),
      q = s.mix(end, past.base, 0.074);
    const split = s.mix(m, middle.base, 0.27);
    s.ribbon(a, split, q, 0.19, 0.78, hot ? FIRE : STEEL, CHIP, 0.252, 1.81 * weight, s.count(4, 1), 0.18, 27);
  }
  if (!s.low && s.left) {
    const outer = s.mix(root, center, 1.092);
    const q = s.mix(past.base, end, 1.176);
    const knot = s.mix(middle.base, m, 1.149);
    s.ribbon(outer, knot, q, 0.18, 0.84, hot ? FIRE : STEEL, RUSH, 0.258, 1.92 * weight, 4, 0.14, 23);
    for (let i = 0; i < 3 && s.left; i++) {
      const u = 0.43 + 0.17 * i,
        h = s.q(outer, knot, q, u);
      const side = s.mix(root, h, 1 + 0.036 * (i + 1));
      side.y += 0.22 + 0.47 * rand(i + 9);
      s.line(h, side, hot ? IRON : IVORY, CHIP, 0.212, 1.79 * weight, 0.079, 0.21 * weight, 27 + i);
    }
  }
}
export function barb(s, c, d, k, tone, jab = false, slam = false) {
  if (k < 0.045 || !s.left) return;
  const p = c.pose.rear,
    b = c.pose.inner,
    warm = tone !== IVORY;
  const m = d.rig.tail.p,
    n = d.rig.tail.n;
  catchHide(d, p, slam ? b : c.pose.second, k * 1.97, warm ? 0.85 : 0.22, 2.15, 1.72 * k, 2.37);
  if (!slam) scythe(s, c, k, tone, jab);
  if (s.left) draft(s, c, k, tone, jab, slam);
  if (!s.left) return;
  const x = p.x - b.x,
    z = p.z - b.z,
    l = 1 / max(0.31, hypot(x, z));
  const tip = s.off(p, 0.54 * l * x, 0.33, 0.54 * l * z);
  const second = m[max(0, n - 5)];
  // The very end is a fork of short scales. It does not point out into
  // empty space like an extra length of tail.
  for (let i = 1; i >= -1 && s.left; i -= 2) {
    const a = s.off(p, i * 0.38 * z * l, 0.42, -i * 0.38 * x * l);
    const r = s.off(b, i * 0.77 * z * l, 0.53, -i * 0.77 * x * l);
    const end = s.off(second, i * 0.38 * z * l, 0.37, -i * 0.38 * x * l);
    s.bend(
      a,
      r,
      end,
      i > 0 ? tone : warm ? FIRE : STEEL,
      jab ? EDGE : THREAD,
      i > 0 ? 0.336 : 0.241,
      k * 1.82,
      s.count(4, 1),
      0.29,
      0.15,
      i
    );
    if (s.left) s.line(tip, a, warm ? IRON : IVORY, EDGE, 0.212, k * 2.08, 0.33, k * 1.17, i);
    if (!s.low && s.left && k > 0.45) {
      const pin = s.off(a, 0.37 * x * l, 0.13, 0.37 * z * l);
      const spark = s.off(a, i * 0.49 * z * l, 0.72 * k, -i * 0.49 * x * l);
      s.line(spark, pin, IVORY, CHIP, 0.186, k * 2.01, 0.083, k * 0.48, 63 + i);
    }
  }
  for (let i = n - 1; i > max(1, n - 9) && s.left; i -= 2) {
    const a = m[i],
      h = 0.39 + 0.29 * rand(i);
    s.line(
      s.off(a, 0, 0.21),
      s.off(a, z * l * 0.29, h, -x * l * 0.29),
      warm ? IRON : IVORY,
      CHIP,
      0.216,
      k * 1.46,
      0.127,
      k * 0.41,
      i
    );
  }
}
export function whip(s, c, d, kind, tone) {
  const tail = d.rig.tail,
    m = tail.p,
    n = tail.n,
    t = c.after,
    u = c.u;
  const jab = kind === 'tailJab',
    slam = kind === 'tailSlam',
    hot = tone !== IVORY;
  if (t > 0.46) return;
  const k = gate(t, slam ? -0.39 : -0.282, -0.033) * (1 - gate(t, 0.041, slam ? 0.22 : 0.265));
  if (k < 0.41 && t < 0 && u > 0.22) {
    const climb = gate(u, 0.22, 0.892),
      last = min(n, 10);
    for (let i = 1; i <= last && s.left; i++) {
      const z = last - i;
      const v = (climb * last - i + 4) * 0.25;
      if (v > 0 && v < 1) {
        const a = s.off(m[n - z - 1], 0, 0.43);
        const end = s.off(m[n - z], 0, 0.43);
        wick(s, a, end, v, hot ? IRON : IVORY, 0.344, 1.64, 0.74, hot ? FLAME : EDGE);
      }
    }
  }
  barb(s, c, d, k, tone, jab, slam);
  if (slam || !c.hasPin || !s.left || t >= 0.44) return;
  const p = c.pin.rear;
  if (p.y > 1.63) return;
  const b = c.pin.inner;
  s.axis(p.x - b.x, p.z - b.z);
  const w = tent(t / 0.413, 0.22);
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const a = s.flat(p, 0.12 * j, 0.081);
    const q = s.at(a, j * (0.41 + 4.54 * t), 0.29 * wave(t / 0.45), 1.31);
    s.bend(a, q, s.flat(a, j * 6.3 * t, 0.088, 1.76), hot ? IRON : DUSK, GRAIN, 0.329, w * 1.4, s.count(4, 1));
  }
  if (s.left) spall(s, p, t, tone, CHIP, s.count(8, 2), jab ? 7.3 : 9.1, 2.35, 0.67, 17, 0.36, 1.17, 23);
}
export function furrow(s, c, d, e) {
  // The slam finishes on the same step as the start of the next swing.
  // Hold the actual contact in the event pool before the chain moves on.
  let q = e.notes.latest();
  if (q.name !== 'tailSlam') q = e.notes.latest(1);
  if (!q.live || q.move !== 'rearGuard' || q.name !== 'tailSlam' || !q.located || q.age > 0.68) return;
  const t = q.age;
  if (!q.saved) {
    q.to.copy(d.rig.tail.p[4]);
    q.saved = true;
  }
  const end = s.flat(q.p),
    start = s.flat(q.to);
  s.axis(end.x - start.x, end.z - start.z);
  for (let i = 0; i < s.count(7, 2) && s.left; i++) {
    const pos = (i + 0.57) / s.count(7, 2),
      p = s.mix(start, end, pos);
    const v = (t - 0.032 * pos) / (0.43 + 0.13 * rand(i));
    if (v < 0 || v > 1) continue;
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const lift = 0.61 + 1.05 * rand(i * 17 + j),
        width = 1.46 + rand(4 * i + j);
      const a = s.at(p, j * width * v, wave(v) * lift, -v);
      const b = s.at(p, j * width * max(0, v - 0.22), wave(v - 0.24) * lift * 0.59, -0.58 * v);
      s.line(a, b, i % 2 ? IVORY : IRON, CHIP, 0.383, tent(v, 0.27) * 2.27, 0.147, tent(v, 0.27) * 0.82, i);
    }
  }
  if (s.left) quarry(s, end, t, q.yaw, 3.79, d.phase >= 2 ? 2 : 1, 1.07, 69);
  s.face(d.yaw);
}
