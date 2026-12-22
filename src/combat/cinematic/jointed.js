import { sin, cos, atan2, min, max, gate, wave, sat, out, rand } from './pen.js';
import { JADE, IVORY, GOLD, DUSK, EDGE, SHINE, GRAIN, CHIP, MIST } from './strokes.js';
import { folio } from './canopy.js';

// The base stays on the ground and the cut length slips off it. Project
// both parts from the actual hinge. Using the slot's original centre for
// both leaves a flash hanging in space after a low sweeping cut.
function joint(s, b, y) {
  const m = b.pivot,
    w = m.position;
  const p = s.pt(0, y, 0).applyQuaternion(m.quaternion);
  p.x += b.x + w.x;
  p.y = max(0.081, p.y + (b.y0 || 0) + w.y);
  p.z += b.z + w.z;
  return p;
}
// A close finisher can bring the stalk and both hands into one cell.
// Keep the broken fibres, but allow the hand and gold leaves that light.
function backlight(s) {
  return s.hero.key === 'execute' ? 0.146 : 0.146 + 0.854 * gate(s.now - s.throughReeds, 1.58, 2.31);
}
export function reed(s, q, extra = false) {
  const b = q.source;
  if (b.kind !== 'bamboo' || q.state !== 1 || !b.pivot) return false;
  const u = sat(b.t / max(0.16, b.T)),
    y = b.cutY || 0,
    r = min(1.72, b.h - y);
  const a = joint(s, b, y),
    g = q.lit * (1 + 0.35 * wave(u)) * backlight(s);
  if (!extra) {
    // A narrow glint on the exposed fibres at the moving end.
    s.line(a, joint(s, b, y + r * (0.48 + 0.38 * wave(u))), IVORY, SHINE, 0.263, 2.06 * g, 0.13, 0.58 * g, q.id);
  } else {
    const f = gate(u, 0.05, 0.92),
      h = g * (0.48 + 0.52 * wave(u));
    const knot = y + (b.h - y) * (0.23 + 0.68 * f),
      p = joint(s, b, knot);
    const rim = joint(s, b, max(y, knot - 1.67));
    if (s.left) s.line(p, rim, JADE, EDGE, 0.24, 2.21 * h, 0.11, 0.52 * h, q.id);
    if (s.left && !s.low) {
      const tip = joint(s, b, b.h - 0.31);
      s.line(tip, joint(s, b, b.h - 1.04), JADE, EDGE, 0.193, 1.56 * h, 0.092, 0.58 * h);
      if (s.left && u > 0.15) {
        const roll = 3.8 * u + q.id;
        const fold = s.off(tip, 0.21 * sin(roll), 0.14 * cos(roll), 0.22 * cos(roll));
        folio(s, fold, atan2(b.dx, b.dz) + 1.3, roll, 0.83, IVORY, h * 1.54, q.id, false);
      }
    }
  }
  return true;
}
export function split(s, q, b, p, h) {
  const pole = s.g.world?.destructibles?.list?.[q.id];
  if (pole?.kind !== 'bamboo' || (q.name !== 'crash' && q.name !== 'topple')) return false;
  h *= backlight(s);
  const t = q.age,
    hit = q.name === 'crash',
    cy = pole.cutY || 0;
  const base = hit ? p : s.flat(p, 0, (pole.y0 || 0) + (cy || 0.16));
  if (!hit) {
    // A short rim on the stump, then two separate torn strips. Nothing
    // runs across the floor ahead of a moving plant.
    if (t > 0.515) return true;
    const f = h * (1 - gate(t, 0.082, 0.33)),
      r = pole.r + 0.052;
    if (s.left > b)
      s.line(s.at(base, -r, -0.041), s.at(base, r, 0.041), IVORY, SHINE, 0.229, 2.16 * f, 0.173, 1.41 * f, q.id);
    if (s.left > b)
      s.line(
        base,
        s.at(base, 0.065, -min(cy * 0.84, 0.63) * out(t / 0.173), 0),
        JADE,
        EDGE,
        0.209,
        1.74 * f,
        0.093,
        0.63 * f,
        q.id
      );
    for (let i = 0; i < s.count(5, 2) && s.left > b; i++) {
      const sign = i & 1 ? -1 : 1,
        z = rand(q.id + 7 * i),
        v = rand(q.id + 11 * i + 7);
      const u = sat((t - 0.04 * z) / (0.25 + 0.23 * v)),
        w = wave(u);
      if (u <= 0 || u >= 1) continue;
      const k = h * (1 - gate(u, 0.12, 0.96)),
        e = out(u),
        lift = (0.32 + 0.41 * z) * w;
      const tip = s.at(base, sign * (0.2 + 0.61 * v) * e, lift - (base.y - 0.092) * u * u, (0.33 + 0.82 * z) * e);
      const tail = s.at(tip, -sign * 0.11 * e, -0.35 * w, -(0.27 + 0.36 * v) * e);
      s.line(tip, tail, i === 0 ? IVORY : i === 2 ? GOLD : JADE, EDGE, 0.187, k * 1.74, 0.084, k * 0.64, i);
    }
    return true;
  }
  // The scene reports a real mid-span landing. Turn a few pale leaves
  // across the downed stem. A light cane leaves no blast or ground scar.
  const yaw = atan2(s.x, s.z);
  if (t < 0.155) {
    // Bridge the very last sliding node to the first lifted leaves.
    const fade = h * (1 - gate(t, 0.016, 0.155));
    for (let j = 0; j < 2 && s.left > b; j++) {
      const off = (j ? 0.303 : -0.106) * pole.h;
      const start = s.flat(p, j ? 0.071 : -0.048, 0.19, off);
      s.line(
        start,
        s.at(start, 0.045, 0.017, j ? -0.98 : 0.84),
        j ? JADE : IVORY,
        CHIP,
        0.226,
        1.83 * fade,
        0.108,
        0.64 * fade,
        j
      );
    }
  }
  for (let i = 0; i < s.count(6, 4) && s.left > b; i++) {
    const z = rand(q.id + i * 47),
      v = rand(q.id + 3 + i * 7),
      sign = i & 1 ? -1 : 1;
    const along =
      (i === 0 ? 0.04 : i === 1 ? 0.31 : i === 2 ? -0.18 : i === 3 ? 0.175 : i === 4 ? 0.407 : -0.067) * pole.h;
    const u = sat((t + 0.019 - 0.022 * i) / (0.57 + 0.28 * z)),
      w = wave(u);
    if (!u || u >= 1) continue;
    const f = out(u),
      turn = sin(7 * u + v * 3);
    const k = (1 - gate(u, 0.41, 0.91)) * gate(u, -0.071, 0.086) * h;
    const tip = s.flat(
      p,
      (sign * (0.34 + 0.86 * v) + 0.25 * w * turn) * f,
      0.157 + w * (0.41 + 0.89 * z),
      along + (0.42 + 0.62 * z) * f
    );
    folio(
      s,
      tip,
      yaw + sign * (0.36 + 3.02 * u) + 0.73 * v,
      6.16 * u + v * 4,
      0.96 + 0.14 * z,
      i === 0 || i === 3 ? IVORY : JADE,
      1.96 * k,
      i,
      i < 3 && s.left - b >= 3
    );
    if (!s.low && s.left > b && u < 0.36) {
      const foot = s.flat(p, 0.18 * sign, 0.129, along + 0.26 * f);
      s.line(
        foot,
        s.at(foot, -0.21 * sign, 0.094, -0.61),
        JADE,
        GRAIN,
        0.226,
        k * 1.41 * (1 - u / 0.36),
        0.1,
        0.35 * k,
        i
      );
    }
  }
  return true;
}

// The same folded leaves flip from the outside of the running foot.
// The underside catches a warmer, briefer light as the blade rolls.
export function litter(s, q, f, a) {
  const t = q.age,
    p = q.p,
    sign = q.a || 1,
    fast = q.tag === 'sprint',
    yaw = atan2(s.x, s.z);
  const r = fast ? 1 : 0.77;
  for (let i = 0; i < s.count(3, 2) && s.left; i++) {
    const j = f + i * 9,
      v = rand(j),
      w = rand(j + 7),
      side = i === 1 ? -sign : sign;
    const u = sat((t - 0.029 * i) / (s.low ? 0.403 : 0.51 + 0.14 * w));
    if (!u || u >= 1) continue;
    const g = wave(u),
      turn = 1.15 + 4.64 * u + 2.5 * w;
    const up = (0.45 + 0.31 * v) * g * r;
    const x = side * ((0.34 + 0.39 * w) * out(u) + 0.18 * sin(turn) * g) * r;
    const z = -0.08 - (0.37 + 0.63 * v) * out(u) * r;
    const m = s.flat(p, x, 0.122 + up, z);
    const k = a * gate(u, -0.041, 0.057) * (1 - gate(u, 0.28, 0.98));
    folio(
      s,
      m,
      yaw + side * (0.17 + 2.89 * u + v),
      turn,
      (i === 0 ? 0.87 : 0.734) * r,
      i === 1 ? IVORY : JADE,
      (i === 0 ? 1.441 : 1.225) * k,
      j,
      i === 0
    );
  }
}
export function loam(s, q, f, a) {
  const p = q.p,
    t = q.age,
    side = q.a || 1,
    u = sat(t / 0.408);
  if (u >= 1) return;
  const g = out(u),
    k = a * (1 - gate(u, 0.095, 0.96));
  const heel = s.flat(p, side * 0.084, 0.108, -0.091);
  const toe = s.at(heel, -side * 0.069, 0.014, 0.34);
  // Soft ochre with a dark pressed heel. A loose clod travels backwards
  // and settles before the next foot has left the ground.
  s.line(heel, toe, DUSK, CHIP, 0.244, 1.47 * k, 0.176, 0.92 * k, f);
  if (s.left && !s.low)
    s.line(
      heel,
      s.at(heel, side * 0.09, 0.028, -0.22 - 0.48 * g),
      IVORY,
      GRAIN,
      0.159,
      0.77 * k,
      0.068,
      0.27 * k,
      f + 2
    );
  for (let i = 0; i < s.count(4, 2) && s.left; i++) {
    const v = rand(f + 17 * i),
      w = rand(f + 3 * i + 7),
      sg = i % 2 ? -side : side;
    const rise = (0.218 + 0.243 * v) * wave(u);
    const off = sg * (0.18 + 0.32 * w) * g;
    const z = -(0.36 + 0.51 * v) * g;
    const tip = s.at(heel, off, rise, z);
    const tail = s.at(heel, 0.79 * off, 0.42 * rise, z * 0.68);
    if (i === 0 || i === 3) s.line(tip, tail, IVORY, CHIP, 0.188, 1.16 * k, 0.114, 0.53 * k, f + i);
    else s.line(tip, tail, GOLD, MIST, 0.279, 0.734 * k, 0.152, 0.37 * k, f + i);
  }
}
