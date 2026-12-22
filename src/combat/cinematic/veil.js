import {
  sin,
  cos,
  min,
  max,
  hypot,
  abs,
  floor,
  sqrt,
  PI,
  tau,
  atan2,
  rand,
  out,
  gate,
  soft,
  sat,
  wave,
  spin,
  fract,
  empty,
  ok,
  tent,
  lerp,
  v3,
  validNumber,
} from './pen.js';
import {
  FIRE,
  VOID,
  GOLD,
  JADE,
  MOON,
  CODE,
  PEARL,
  IVORY,
  GLARE,
  RUBY,
  BLUE,
  RED,
  SAINT,
  IRON,
  STEEL,
  DUSK,
  EDGE,
  FLAME,
  DIGITS,
  CHIP,
  MIST,
  BEAD,
  RAY,
  RIFT,
  THREAD,
  SHINE,
  GRAIN,
  RUSH,
} from './strokes.js';
import { drawIn, spall, follow, shed, rayPair, splitGround } from './motion.js';

// The Untouched. Shapes that cannot quite meet. Red pressure grows outward,
// blue pressure draws inward. Their join is violet with a seam of dark road.
// Bai breaks the air across the direction of impact. The two longest
// fractures point forwards. The smaller ones stand away from the road
// and leave their centre open for the recoiling character.
function fissure(s, q) {
  const age = q.age;
  if (!s.left || age > 0.49) return;
  const a = q.p;
  s.axis(q.vx, q.vz);
  if (q.a) {
    const k = 1 - gate(age, 0.081, 0.448);
    const u = 0.3 + 0.7 * out(age / 0.151),
      peel = out(age / 0.391);
    const n = s.count(5, 3);
    for (let i = 0; i < n && s.left; i++) {
      const j = i & 1 ? -1 : 1;
      const x = i < 2 ? j : i === 2 ? -0.62 : i === 3 ? 0.51 : 0.21;
      const y = i < 2 ? j * 0.55 : i === 2 ? 1.21 : i === 3 ? -1.12 : 1.17;
      const r = (i < 2 ? 2.56 : i === 2 ? 1.91 : 1.44) * u;
      const z = i < 2 ? 1.39 : i === 2 ? -0.47 : 0.43;
      const p = s.at(a, x * (0.11 + peel * 0.51), y * peel * 0.41, 0.23 * peel);
      const b = s.at(a, x * r * 0.49, y * r * 0.42 + 0.16 * j, z * (j > 0 ? 0.39 : 0.12) * u);
      const d = s.at(a, x * r * 0.63, y * r * 0.35 - 0.184 * j, z * (j > 0 ? 0.54 : 0.69) * u);
      const e = s.at(a, x * r, y * r * 0.57 - 0.17 * peel, z * u);
      // A sharp reverse in each vein keeps joints recognisable at low detail.
      s.line(p, b, RED, RIFT, 0.329, 1.64 * k, 0.254, 1.87 * k, i);
      if (s.left) s.line(b, d, i < 2 ? RUBY : RED, SHINE, 0.243, 1.79 * k, 0.19, 1.5 * k, i);
      if (s.left) s.line(d, e, RED, RAY, 0.244, k * 1.98, 0.104, 0.66 * k, i);
      if (!s.low && s.left) {
        const branch = s.at(b, x * 0.71 * u, y * 0.49 * u, 0.78 * u);
        s.fork(b, branch, RUBY, 0.187, 1.53 * k, 2, 0.17, i * 4 + 3, SHINE);
        if (s.left) s.line(e, s.at(e, -0.29 * j, 0.19 * j, -0.38), i === 2 ? STEEL : DUSK, CHIP, 0.214, 1.27 * k);
        if (i < 2 && s.left) s.line(b, s.at(b, -x * 0.47, -y * 0.63), STEEL, EDGE, 0.129, 1.38 * k);
      }
      if (age < 0.112 && s.bits)
        s.bit(e, x * s.z * 2.4 + s.x * 2, 1.2 + y * 2.7, -x * s.x * 2.4 + s.z * 2, RED, "'", 0.214, -7);
    }
    if (s.left && age < 0.1) s.line(s.at(a, 0.26, 0.16), s.at(a, -0.29, -0.24), IVORY, SHINE, 0.191, k * 1.88);
  } else {
    // A missed fist can still break scenery. Its short, hollow wake
    // goes down the line of that sweep, with no hit flare on the body.
    const u = 0.21 + 0.79 * out(age / 0.184),
      k = 1 - gate(age, 0.046, 0.354);
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const knot = s.at(
        a,
        j * (0.19 + (j > 0 ? 0.59 : 0.37) * u),
        (j > 0 ? 0.71 : -0.29) * u,
        u * (j > 0 ? 0.98 : 0.67)
      );
      const lip = s.at(a, j * (j > 0 ? 0.39 : 0.29), j * (j > 0 ? 0.49 : 0.24), u * (j > 0 ? 1.39 : 1.26));
      const b = s.at(a, j * (0.21 + 0.77 * u), (j > 0 ? 0.13 : -0.61) * u, u * (j > 0 ? 2.76 : 3.57));
      s.line(a, knot, RUBY, RIFT, 0.307, k * 1.85, 0.234, 1.56 * k);
      if (s.left) s.line(knot, lip, RED, SHINE, 0.234, k * 1.73, 0.167, 1.86 * k);
      if (s.left) s.fork(lip, b, RED, 0.207, k * 1.54, s.count(4, 1), 0.23, 11 + j, RAY);
      if (!s.low && s.left) {
        const c = s.at(knot, (j > 0 ? 0.83 : 1.36) * j * u, (j > 0 ? 0.33 : -0.67) * u, (j > 0 ? 0.21 : 0.82) * u);
        s.fork(knot, c, RUBY, 0.198, k * 1.6, 3, 0.22, j, RAY);
        spall(s, c, age, RED, CHIP, 4, 4, 1.42, 0.86, 12, 0.31, 1.11, j);
      }
    }
  }
}
export function darkSpark(s, c, d, e) {
  const t = c.after;
  const spark = e.lens.latest();
  if (c.form) {
    const u = c.u;
    const a = d.handPoint?.('R', s.pt()) ?? c.pose.tip;
    for (let i = 0; i < s.count(5, 3) && s.left; i++) {
      const j = rand(i + 11),
        angle = spin(i) + u * 0.71;
      const k = fract(u * (1.42 + 0.31 * j) + rand(i + 5));
      const y = sin(angle),
        x = cos(angle);
      const r = (1.48 + 0.58 * j) * (1 - k) + 0.12;
      const outer = s.at(a, x * r, y * r * 0.67, -r * 0.31);
      const near = s.at(a, x * r * 0.54, y * r * 0.39, -r * 0.08);
      s.fork(near, outer, i % 3 ? RED : RUBY, 0.191, 1.69 * wave(k) * u, s.count(3, 1), 0.14, i);
    }
    if (u > 0.76 && s.left) s.line(a, s.at(a, -0.32, 0.42, -0.1), RED, RIFT, 0.34, 1.57 * u);
    // _bury resolves after the active window closes. In the double
    // that is already the second load, sometimes even after a blink.
    if (c.i === 1 && s.left && spark.live && spark.name === 'spark' && !spark.a) {
      fissure(s, spark);
      s.face(d.yaw);
    }
    return;
  }
  if (spark.live && spark.name === 'spark' && spark.age < 0.5) fissure(s, spark);
  if (t < 0.145 && s.left) {
    const flash = 1 - gate(t, 0, 0.144);
    follow(s, c, 'tip', RED, EDGE, 0.214, 1.63 * flash, 0.157, 0.12, 4);
    const q = e.bolts.latest();
    const a = q.live && q.name === c.name ? q.p : c.pin.tip;
    if (s.left) s.line(s.at(a, -0.37, 0.18), s.at(a, 0.34, -0.14), IVORY, SHINE, 0.121, 1.93 * flash);
  }
}
function loadNull(s, c, d, q, last) {
  if (!q.live || q.name !== 'charge') return;
  const u = q.a,
    p = s.mix(q.p, q.to, 0.5),
    k = 0.47 + 0.69 * u;
  if (u < 0.97) {
    for (let i = 0; i < 2; i++) {
      const a = i ? q.to : q.p,
        hue = i ? RED : BLUE,
        sign = i ? 1 : -1;
      const span = (0.73 + 0.44 * (1 - u)) * (last ? 1.22 : 1);
      for (let j = 0; j < s.count(last ? 4 : 3, 2); j++) {
        const theta = j * 1.67 + c.t * (i ? 1.8 : 2.3),
          r = rand(j + 1);
        const b = s.polar(a, theta, span * (0.84 + 0.28 * r), 0.9 * sin(theta));
        const m = s.polar(a, theta + 0.87, 0.86 * span, -0.29);
        const v = fract(c.t * 0.87 + 0.26 * j);
        if (i) s.ribbon(a, m, b, v, v - 0.54, hue, THREAD, 0.176, k * 1.52 * wave(v), s.count(4, 2), 0.21, j);
        else s.ribbon(b, m, a, v, v - 0.54, hue, RIFT, 0.214, k * 1.57 * wave(v), s.count(4, 2), 0.21, j);
      }
      if (s.left) s.heat(a, 0.36, 0.89, i ? 'fire' : 'void');
      if (u > 0.56 && s.bits) s.bit(a, (p.x - a.x) * 3, 0.54, (p.z - a.z) * 3, hue, "'", 0.21, -3);
    }
    return;
  }
  // Locked. The two colors disappear into the same aperture and its rim folds down.
  const pull = gate(c.u, last ? 0.8 : 0.82, 1);
  const n = s.count(last ? 8 : 6, 3);
  for (let i = 0; i < n; i++) {
    const a = (i * tau) / n + c.t * 0.68,
      r = (0.61 + 0.66 * (1 - pull)) * (last ? 1.46 : 1);
    const edge = s.polar(p, a, r, 0.45 * cos(2 * a));
    const inner = s.polar(p, a + 0.97, r * 0.66, -0.77 * pull);
    const tail = s.polar(p, a + 1.65, r * 0.43, -1.35 * pull);
    s.bend(edge, inner, tail, i % 2 ? VOID : MOON, RIFT, 0.224, 1.47, s.count(4, 2), 0.31, 0.14, i);
    if (i % 2 === 0 && s.left)
      s.line(edge, s.polar(edge, a, 0.48, -0.26), i % 4 === 0 ? BLUE : RED, THREAD, 0.167, 1.24);
  }
}
function nullWake(s, c, d, e) {
  const last = c.name === 'lastNull',
    state = d.parts?.spells;
  if (!state) return;
  if (c.form) {
    loadNull(s, c, d, e.lens.latest(), last);
    return;
  }
  const L = state.lit;
  if (L && !L.done) {
    s.face(L.ang);
    const T = L.T,
      w = T.w * 0.5,
      live = gate(L.t, 0, 0.047) * (1 - gate(L.t, T.contact, T.beam));
    const p = s.pt(L.ox, 0.13, L.oz);
    const peak = min(24, T.len);
    // Two different skins: a compressed concave fold along the receding
    // side, a row of shallow splinters thrown off the fast advancing side.
    const weight = last ? 0.39 : 0.28;
    for (let j = -1; j <= 1; j += 2) {
      const edge = last && L.turn * j > 0,
        n = s.count(2, 1);
      // Negative space through the beam. Each flank folds inward like a
      // torn sheet and snaps back to position, without crossing the boundary.
      const knots = s.count(10, 3);
      const sign = j > 0 ? RED : BLUE;
      const freq = last ? 20 : 16,
        phase = L.t * freq + j * 2.2;
      // Folds get further apart downrange. Taper through small breaks in
      // the torn edge instead of closing the two lips into a polygon.
      let from = s.at(p, j * 0.29, 1.28, 0.81),
        r = 0.12,
        b = 0.74 * live;
      for (let i = 1; i <= knots && s.left; i++) {
        const v = i / knots,
          u = v * (0.59 + 0.41 * v),
          z = 0.8 + u * (peak - 0.8);
        const a = phase - u * (j > 0 ? 19.6 : 16.1),
          flap = sin(a) + 0.47 * sin(a * 0.56 - j + u * 17);
        const h = 0.48 + 0.21 * flap + 0.087 * cos(u * 34 - 1.62 * phase);
        const point = s.at(p, j * w * h, 0.93 + 0.39 * cos(a) + 0.14 * sin(a * 1.7), z);
        const energy = 0.5 + 0.5 * cos(a * 0.61 - 0.89 * j + u * 16.7);
        const rr = (last ? 0.43 : 0.31) * (0.36 + 0.86 * energy);
        const bright = live * (0.57 + 1.15 * energy);
        s.line(from, point, VOID, i % 3 === 0 ? THREAD : RIFT, r, b, rr, bright, i);
        from = point;
        r = rr;
        b = bright;
      }
      if (s.left)
        s.line(
          s.at(p, j * 0.49, 1.12, 0.87),
          s.at(p, w * 0.14 * j, 0.94, peak),
          sign,
          RAY,
          0.246,
          live * 1.39,
          0.123,
          0.86 * live
        );
      for (let i = 0; i < n && s.left; i++) {
        const v = fract(L.t * (last ? 1.34 : 1.54) + i / n);
        const rise = 0.36 + 0.48 * sin(i * 3.9 + L.t * 9);
        const reach = 1.09 + (peak - 1.09) * v;
        const z = s.at(p, j * w * 0.97, 0.34 + rise * 0.7, reach);
        const mid = s.at(z, j * (edge ? 0.58 : 0.33), edge ? 0.79 : 0.28, -0.7);
        const tail = s.at(z, -0.27 * j, 0.07, -min(reach - 0.8, edge ? 1.56 : 2.14));
        const k = live * (0.81 + 0.72 * wave(v));
        s.bend(
          z,
          mid,
          tail,
          edge ? VOID : j < 0 ? BLUE : RED,
          edge ? CHIP : THREAD,
          weight,
          k,
          s.count(3, 1),
          0.23,
          0.29,
          i
        );
        if (!s.low && edge && s.left && i % 2 === 0 && s.left > 2)
          s.line(mid, s.at(mid, 0, 0.73, -0.56), IVORY, THREAD, 0.12, k);
        if (i < 2 && s.bits && live > 0.72)
          s.bit(z, s.z * j * 1.3 + s.x * 2.37, 1.93, -s.x * j * 1.3 + s.z * 2.37, VOID, '7', 0.24, -7);
      }
      if (!s.low && s.left) {
        const start = s.at(p, j * 0.58, 1.03, 0.79);
        const end = s.at(p, j * w, 0.22, 2.33);
        s.bend(start, s.at(p, j * (w - 0.2), 1.64, 1.35), end, VOID, EDGE, 0.26, 1.38 * live, s.count(3, 1));
      }
    }
  } else {
    const r = state.after;
    if (!r || r.t > 0.614) return;
    s.face(r.a1);
    const base = s.pt(r.ox, 0.072, r.oz);
    const n = s.count(last ? 14 : 9, 5);
    for (let i = 0; i < n; i++) {
      const j = i % 2 ? 1 : -1,
        z = 1.2 + rand(i + 2) * 15;
      const a = s.at(base, j * (0.38 + 0.14 * rand(i + 14)) * r.T.w, 0.05, z);
      const t = sat((r.t - 0.12 * rand(i)) / 0.47);
      s.line(s.at(a, -j * t, 0.84 * t + 0.07), a, VOID, CHIP, 0.152, 1.13 * wave(t), 0.05, 0.09, i);
    }
  }
}
export const veil = { lastNull: nullWake, violetNull: nullWake, darkSpark };
