import { sin, cos, min, max, abs, rand, spin, out, sat, gate, wave, ok, empty } from './pen.js';
import { GOLD, JADE, IVORY, STEEL, EDGE, SHINE, THREAD, GRAIN, CONTACT } from './strokes.js';
import { catchLight, wick } from './ceremony.js';

// A curved reed split along its spine. Its torsion changes both the span
// and the width of the lit face. At grazing angles only the rib survives.
export function folio(s, p, a, roll, k, tone, h, id = 0, full = true) {
  if (!s.left || h < 0.08) return;
  const v = cos(roll),
    u = sin(roll),
    l = (0.37 + 0.14 * abs(v)) * k;
  const root = s.polar(p, a, -0.63 * l, -0.125 * u * k),
    tip = s.polar(p, a, l, 0.244 * u * k);
  const b = s.polar(p, a + 1.57, 0.253 * v * k, (0.237 * v - 0.063 * u) * k);
  s.bend(root, b, tip, tone, EDGE, (0.178 + 0.085 * abs(v)) * k, h, s.low || !full ? 1 : 2, 0.19, 0.39, id);
  if (!s.low && full && s.left && abs(v) > 0.2) {
    s.line(root, tip, tone === JADE ? IVORY : JADE, THREAD, 0.121 * k, h * 0.78, 0.046 * k, 0.31 * h, id);
  }
}

// Keep the pressure on the live air, including its speed and height. Never
// draw a line to an uncut cane, or leave a hazard behind the passing front.
function pressure(s, d, p, held) {
  for (const f of d.fan?.list ?? empty) {
    if (f.state !== 2 || f.kind !== 'ring' || f.dist > f.len || abs(f.ox - p.x) + abs(f.oz - p.z) > 0.16) continue;
    const r = f.dist,
      g = 1 - gate(r, 0.68 * f.len, f.len);
    // Reserve all seven suspended leaves and keep them visible across the stroke.
    const n = s.count(held ? 7 : 6, held ? 4 : 2);
    const b = s.pt(f.ox, f.y, f.oz);
    for (let j = 0; j < n && s.left; j++) {
      const a = spin(j) + 0.21 + f.t * 0.77 + 0.19 * rand(j + 14);
      const w = (held ? 1.46 : 1.15) * (0.84 + 0.22 * rand(j));
      const l = min(0.36, w / max(1, r));
      const x = s.polar(b, a, r),
        y = s.polar(b, a - l, r - 0.4, 0.05);
      const z = s.polar(b, a - 0.39 * l, r - 0.026, 0.17);
      s.bend(
        x,
        z,
        y,
        j % 3 ? JADE : IVORY,
        SHINE,
        held ? 0.248 : 0.21,
        (held ? 1.89 : 1.56) * g,
        s.count(2, 1),
        0.27,
        0.32,
        j
      );
    }
    break;
  }
}
function thumb(s, c, d, m, t, u) {
  const h = ok(d._hilt) ? d._hilt : c.pose.hand;
  if (t < 0) {
    const k = gate(u, 0.12, 0.39) * (1 - gate(u, 0.64, 0.811));
    if (k > 0.03) {
      const tip = c.pose.tip;
      wick(s, tip, m, (u - 0.14) / 0.41, JADE, 0.228, 1.82, 0.57);
      const q = s.mix(m, h, gate(u, 0.35, 0.71));
      if (s.left) s.dot(q, IVORY, 0.311, k * 1.99, CONTACT);
      if (s.left) s.line(q, s.at(q, 0.319 * k, 0.53 * k, 0.61 * k), IVORY, SHINE, 0.226, 2.11 * k, 0.051, 0.44 * k);
      if (s.left) s.line(m, h, STEEL, SHINE, 0.21, k * 1.57, 0.113, 0.68 * k);
      if (s.left) s.line(q, s.at(q, 0.08, 0.21, 0.43 * k), JADE, EDGE, 0.228, k * 1.52, 0.062, 0.37 * k);
    }
    return;
  }
  const p = c.pin.base;
  if (t < 0.25) {
    const k = 1 - gate(t, 0.017, 0.23);
    s.line(h, m, IVORY, SHINE, 0.307, k * 2.05, 0.218, 1.36 * k);
    if (s.left) s.dot(h, STEEL, 0.262, k * 1.64, CONTACT);
  }
  pressure(s, d, p, false);
  // The first change lifts low leaves close to him. Only the low half of
  // the scabbard lights. The sword remains sheathed for the entire beat.
  for (let i = 0; i < s.count(9, 4) && s.left; i++) {
    const a = 0.74 + spin(i),
      v = (t - 0.015 * i) / (0.66 + 0.127 * rand(i + 11));
    if (v <= 0 || v >= 1) continue;
    const shift = rand(33 + i);
    const r = 1.04 + (0.27 + 1.51 * rand(21 + i)) * out(v) + shift * 1.61 * v;
    const q = s.polar(p, a + (0.34 + 1.07 * shift) * v, r, 0.19 + (0.41 + 1.06 * rand(i + 3)) * wave(v));
    folio(
      s,
      q,
      a + 1.47 + (0.43 + 1.48 * shift) * v,
      i + v * 6,
      0.82 + 0.39 * shift,
      i % 3 ? JADE : IVORY,
      1.76 * wave(v),
      i
    );
  }
}

// Three leaves hang above the ink. They turn edge-on and show a gold
// reverse in the same positions as the change sweeps through the grove.
function suspended(s, anchor, t, u) {
  const rise = t < 0 ? gate(u, 0.045, 0.613) : 1;
  for (let i = 0; i < s.count(7, 3) && s.left; i++) {
    const a = 0.628 + spin(i),
      f = rand(i + 8),
      r = 1.98 + f * 1.35;
    const v = gate(t, 0.013 * i, 0.82 + 0.43 * f),
      h = wave(v);
    const y = 0.18 + (1.1 + f * 1.54) * rise * (1 - v * v) + h * (0.51 + 0.28 * f);
    const q = s.polar(anchor, a + 0.27 * (rise - 1) + v * (i % 2 ? -0.32 : 0.51), r + 0.83 * out(v) + 0.27 * h, y);
    const k = gate(rise, 0, 0.43) * (1 - gate(v, 0.63, 0.981));
    const bright =
      1.48 + 0.59 * (1 - gate(t, 0.045, 0.19)) * gate(t, -0.018, 0.027) - 0.62 * gate(u, 0.76, 0.96) * (t < 0 ? 1 : 0);
    folio(
      s,
      q,
      0.33 + i * 0.84 + v * 1.71,
      1.66 * (rise - 1) + i * 0.94 + v * 7.63,
      1.16 + 0.16 * f,
      v > 0.043 && i % 3 !== 0 ? GOLD : i === 1 || i === 4 ? IVORY : JADE,
      bright * k,
      12 + i
    );
  }
}
export function breath(s, c, d, n, u, t) {
  const m = ok(d._mouth) ? d._mouth : c.pose.hand;
  if (n === 2) {
    thumb(s, c, d, m, t, u);
    return;
  }
  const p = t < 0 ? c.pose.base : c.pin.base;
  const q = s.sig.sheath.latest();
  if (t < 0) {
    if (u < 0.61) wick(s, c.pose.off, m, gate(u, 0.11, 0.61), IVORY, 0.205, 1.57);
    if (s.left && u > 0.23 && u < 0.74) catchLight(s, m, gate(u, 0.23, 0.74), STEEL, 1.26, 1.44);
  } else if (t < 0.48) {
    pressure(s, d, p, true);
  } else if (q.live && q.name !== 'drawn' && q.age < 0.31) {
    // The return click adds a tiny light, never a second discharge.
    catchLight(s, m, q.age / 0.31, IVORY, 1.26, 1.71);
    if (s.left) s.dot(m, IVORY, 0.215, 1.77 * wave(q.age / 0.31), CONTACT);
  }
  if (s.left) suspended(s, p, t, u);
}

// The real line is symmetric about Lu. At its two exposed ends the seam
// forks into short overturned leaves, one side just behind the other.
export function opened(s, q) {
  const t = q.age;
  if (t > 0.69) return;
  const c = s.mix(q.p, q.to, 0.5);
  for (let i = 0; i < 2 && s.left; i++) {
    const sign = i ? -1 : 1,
      end = i ? q.p : q.to;
    const v = gate(t, 0, 0.104),
      k = 1 - gate(t, 0.043, 0.211);
    // Face of the moon on the two leading edges. The lower tip breaks
    // off first. Neither stroke extends the lane before the release.
    const u = gate(t, 0.037 + 0.038 * i, 0.434 + 0.055 * i);
    if (u > 0 && u < 1 && s.left) {
      const foot = s.at(end, sign * 0.23, 0.16, 0.61 * sign);
      const tip = s.at(end, sign * 1.78, -0.11, sign * 0.67);
      const arch = s.at(end, 0.61 * sign, i ? 1.11 : 0.58, 1.54 * sign);
      s.ribbon(
        foot,
        arch,
        tip,
        out(u),
        gate(u, 0.14, 1),
        i ? GOLD : IVORY,
        EDGE,
        0.266,
        1.87 * wave(u),
        s.count(4, 1),
        0.28,
        i
      );
    }
    if (k > 0.05) {
      const p = s.mix(c, end, 0.41 + 0.59 * v);
      s.line(p, s.mix(c, end, 0.29 * v), i ? STEEL : IVORY, SHINE, 0.248, 1.93 * k, 0.097, 0.84 * k, i);
      if (s.left && !s.low) s.line(p, s.at(p, sign * 0.41, 0.51, -sign * 0.74), JADE, GRAIN, 0.199, 1.64 * k);
    }
    for (let j = 0; j < s.count(5, 3) && s.left; j++) {
      const u = (t - 0.018 * j - 0.012 * i) / (0.376 + 0.166 * rand(i * 11 + j));
      if (u <= 0 || u >= 1) continue;
      const base = s.mix(c, end, 0.52 + 0.087 * j);
      const off = (0.264 + 0.43 * rand(j + 3)) * out(u),
        h = wave(u);
      const p = s.at(base, sign * (0.32 + 0.49 * rand(j + 12)) * h, off * h - 0.55 * u * u, sign * off);
      folio(
        s,
        p,
        0.19 + 1.26 * j + u * 4.89,
        u * 5.78 + 1.27 * j,
        0.93,
        j === 1 ? GOLD : j === 0 ? IVORY : JADE,
        h * 1.97,
        j,
        j < 2
      );
    }
  }
}

// Opening and closing halves of the duel. A single ivory leaf brushes
// the guard on the way in and drops from it as the metal goes dark.
function firstLeaf(s, p, a, f, h) {
  // Hairline edge turning under an ivory spine. Both edges converge
  // before the colour rolls across, including the two-stroke low view.
  if (h < 0.07 || !s.left) return;
  const k = cos(f),
    v = sin(f),
    w = 0.13 + 0.043 * abs(k);
  const b = s.polar(p, a, -0.51, -0.21 * v),
    end = s.polar(p, a, 0.56, 0.16 * v);
  const r = s.polar(p, a + 1.57, k * 0.342, 0.041 + 0.13 * k);
  const e = s.polar(p, a - 1.57, k * 0.17, -0.072);
  const tip = s.mix(b, end, 0.48);
  const mid = s.mix(b, r, 0.58);
  s.bend(b, r, end, k < 0 ? JADE : IVORY, EDGE, w, h, s.count(3, 1), 0.24, 0.41, 2);
  if (s.left) s.bend(b, e, end, k < 0 ? IVORY : JADE, SHINE, 0.146, h * 0.96, s.count(2, 1), 0.24, 0.51, 3);
  if (!s.low && s.left) s.line(mid, tip, STEEL, THREAD, 0.079, 1.03 * h, 0.048, h * 0.38);
}
export function dew(s, d, a, q) {
  const m = ok(d._mouth) ? d._mouth : a.off;
  const h = ok(d._hilt) ? d._hilt : a.hand;
  const x = q.age / max(0.1, q.b);
  const v = gate(x, 0.06, 0.7),
    k = 1 - gate(x, 0.68, 0.81);
  if (v > 0 && k > 0.02) {
    const p0 = s.at(q.p, -0.23, 3.52, -1.92);
    const p1 = s.at(q.p, -2.68, 2.11, 1.97);
    const p = s.q(p0, p1, m, v);
    p.x += 0.43 * sin(10 * v) * wave(v);
    p.z += 0.23 * cos(10 * v) * wave(v);
    const w = gate(x, 0.057, 0.23) * k;
    firstLeaf(s, p, 0.41 - 2.15 * v, v * 7.85, 1.85 * w);
    if (!s.low && s.left && v > 0.03) {
      const z = s.off(p, -0.19, 0.029, 0.059);
      s.line(z, s.at(z, -0.074, 0.34, -0.18), GOLD, THREAD, 0.133, w * 0.98, 0.061, 0.31 * w);
    }
  }
  const g = gate(x, 0.52, 0.738) * (1 - gate(x, 0.74, 0.986));
  if (g > 0.024 && s.left) {
    s.line(m, h, IVORY, SHINE, 0.24, g * 2.01, 0.142, g);
    if (s.left) s.dot(h, IVORY, 0.294, 1.91 * g, CONTACT);
    if (s.left) wick(s, m, a.tip, gate(x, 0.699, 0.951), JADE, 0.232, 1.82, 0.48, EDGE);
    if (s.left && !s.low) catchLight(s, h, gate(x, 0.63, 0.944), STEEL, 1.29, 1.67);
  }
  // q.age is allowed to run after the stand. A clamped intro ratio
  // formerly froze the last slips for almost a second.
  for (let j = 0; j < s.count(7, 3) && s.left; j++) {
    const f = (x - 0.126 - 0.087 * j) / (0.47 + 0.144 * rand(j + 8));
    if (f <= 0 || f >= 1) continue;
    const r = 1.33 + 1.39 * rand(j + 14);
    const y = 0.097 + (1 - f) * (2.82 + 0.72 * rand(j));
    const b = s.polar(q.p, spin(j) + 0.71 + 0.19 * sin(8 * f + j), r, y);
    folio(s, b, spin(j) + 1.74 * f, j * 0.7 + 6.12 * f, 1.03, j === 1 ? STEEL : JADE, wave(f) * 1.19, j);
  }
}
export function still(s, a, d, q, t, f) {
  const m = ok(d._mouth) ? d._mouth : a.off;
  if (t < 0.78) {
    wick(s, a.hand, m, t / 0.703, STEEL, 0.236, 1.77, 0.54);
    if (s.left) catchLight(s, m, gate(t, 0.23, 0.744), IVORY, 1.38, 1.43);
  }
  const u = gate(t, 0.53, 2.947);
  if (u > 0 && u < 1 && s.left) {
    const side = 0.13 + 0.33 * cos(u * 7),
      turn = sin(u * 8);
    const r = s.at(m, side, u * 0.18 + 0.14, -0.13);
    const p = s.at(q.p, -0.42 + 1.54 * turn, 1.26 + 2.58 * wave(u), 1.29 + 0.31 * turn);
    const z = s.at(q.p, -1.47, 0.079, 0.71);
    const leaf = s.q(r, p, z, u);
    const h = (1 - gate(f, 0.76, 0.952)) * gate(t, 0.49, 0.97);
    firstLeaf(s, leaf, 0.47 + 3.78 * u, 0.27 + u * 6.34, 1.94 * h);
    if (s.left) s.dot(leaf, GOLD, 0.112, h * 1.21, SHINE);
    if (s.left && !s.low)
      s.line(leaf, s.at(leaf, 0.52 * cos(7 * u), 0.17 * turn, 0.07), STEEL, THREAD, 0.115, h * 1.29);
  }
  if (t < 0.38 || t > 2.52) return;
  for (let j = 0; j < s.count(8, 4) && s.left; j++) {
    const k = rand(31 + j),
      v = gate(t, 0.46 + 0.41 * k, 1.78 + 0.7 * rand(j));
    if (v <= 0 || v >= 1) continue;
    const r = (0.93 + k * 1.83) * out(v);
    const x = s.polar(m, spin(j) + 0.82 * v, r, (0.57 + k * 1.67) * wave(v) - 0.14 * v);
    folio(s, x, spin(j) + 1.38 * v, 0.68 * j + 6.77 * v, 0.92 + 0.27 * k, j === 3 ? STEEL : JADE, 1.43 * wave(v), j);
  }
}
// On a nonlethal stab the contact drives two cane fibres apart. The split
// opens away from the bodies, and has spent its energy by the follow-up.
export function splinter(s, q) {
  const t = q.age,
    p = q.p;
  if (t < 0.016 || t > 0.71 || !s.left) return;
  const h = gate(t, 0.018, 0.077) * (1 - gate(t, 0.197, 0.382));
  const u = out((t - 0.018) / 0.298);
  const root = s.at(p, 0, 0.09, 0.39);
  for (let i = 0; i < 2 && s.left; i++) {
    const dir = i ? -1 : 1;
    const side = (i ? 1.47 : 2.27) * dir;
    const waist = s.at(root, dir * 0.21, i ? 1.02 : 0.04, 1.61);
    const tip = s.at(root, side, i ? 1.31 : 0.91, i ? 2.51 : 1.78);
    const node = s.q(root, waist, tip, u);
    if (h > 0.01) {
      const tail = gate(t, 0.11, 0.332);
      s.ribbon(root, waist, tip, u, tail, i ? IVORY : JADE, EDGE, 0.317, 1.97 * h, s.count(4, 1), 0.23, i);
      if (!s.low && s.left)
        s.ribbon(
          root,
          s.at(waist, dir * 0.34, -0.14, 0.14),
          tip,
          u,
          tail,
          i ? GOLD : STEEL,
          THREAD,
          0.179,
          1.61 * h,
          3,
          0.26,
          i
        );
      if (s.left) s.dot(node, STEEL, 0.237, 2.04 * h, SHINE, i);
    }
    if (s.left && t > 0.054) {
      const v = gate(t, 0.059, 0.58);
      const m = s.at(node, dir * v * 0.38, v * (0.74 - v * 1.57), -0.68 * v);
      folio(s, m, 1.15 * dir + 3.77 * v, v * 5.89 + i, 1.36, i ? GOLD : JADE, 1.94 * wave(v), i);
    }
  }
  for (let i = 0; i < s.count(9, 3) && s.left; i++) {
    const f = rand(i + 5),
      v = gate(t, 0.03 + 0.06 * f, 0.37 + 0.25 * rand(i + 8)),
      dir = i % 2 ? -1 : 1;
    if (v <= 0 || v >= 1) continue;
    const k = out(v),
      b = s.at(
        root,
        dir * (0.31 + 1.96 * f) * k,
        (0.74 + 1.28 * rand(i + 2)) * wave(v) - v * v,
        (0.52 + 2.17 * rand(i + 11)) * k
      );
    s.line(
      b,
      s.at(b, -dir * 0.12, 0.22 * cos(v * 5), -0.34),
      i % 3 ? JADE : GOLD,
      GRAIN,
      0.212,
      1.53 * wave(v),
      0.071,
      0.51 * wave(v),
      i
    );
  }
}
