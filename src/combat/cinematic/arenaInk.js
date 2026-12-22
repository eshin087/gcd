import * as I from './strokes.js';
import { rand as noise, tau as turn, gate as ramp, soft as ease, wave as bell, max, min, sat } from './pen.js';
import { sn, cs, mag, pi, tempo, mark, star, shards, dust, vein, flow } from './brush.js';
import { flight } from './element.js';
import { vacant } from './dragonCast.js';
import { traceLine, funnel } from './accents.js';
import { focusKeys, paintFocus } from './finishers.js';

const signatureKeys = {
  'cinderwood-cataclysm': true,
  'veil-lastNull': true,
  'foundry-verdict': true,
  'grove-lateRain': true,
  'cinderwood-firestorm': true,
  'interchange-cannon': true,
  'veil-violetNull': true,
  'city-scorchedAvenue': true,
  'foundry-pentecost': true,
  'cinderwood-phase3': true,
  'city-phase3': true,
  'fx-ascClash': true,
  'fx-ascTide': true,
  'foundry-scourgeReel': true,
  'fx-ascTideHit': true,
  'world-median': true,
};
// Seated cut, one suspended edge, one delayed strike at a time.
// Follow the actual scheduled lanes, including any fairness delay.
function rain04(s, c, d, e, part, tab) {
  const z = d.late,
    p = c.pose;
  if (!z) return;
  if (part === tab.signatures) {
    const t = c.after,
      charge = tempo(t, -0.64, -0.1, 0.04, 0.19);
    star(s, p.tip, I.MOON, charge * 2.28, 0.168, 0.64);
    flow(s, c, 'tip', I.IVORY, 0.102, 2.16 * charge, 0.105, I.EDGE);
    return true;
  }
  if (part !== tab.flight) return;
  let l = null;
  for (const a of z.lines) if (a.live && (!l || a.at < l.at)) l = a;
  if (l) {
    const left = l.at - z.t,
      u = sat((z.t - l.t0) / 0.46),
      hot = 0.77 + 1.25 * (1 - ramp(left, 0.03, 0.52));
    const a = s.pt(l.ax, 0.32, l.az),
      b = s.pt(l.bx, 0.32, l.bz),
      m = s.mix(a, b, 0.5);
    const v = ramp(u, 0.045, 0.96);
    if (u < 0.98) {
      const h = s.mix(p.tip, m, v);
      h.y += bell(v) * 0.92;
      mark(s, h, s.mix(h, p.tip, 0.34), I.IVORY, bell(v) * 2.4, 0.149, I.RAY);
      star(s, h, I.MOON, 2.15 * bell(v), 0.152, 0.93);
    }
    const open = ramp(u, 0.24, 0.98),
      x = s.mix(m, a, open),
      y = s.mix(m, b, open);
    traceLine(s, x, y, I.MOON, 0.058, hot * 0.85, I.THREAD, 0.95, 0.92);
    for (let j = 0; j < 2 && s.left; j++) {
      const h = j ? a : b,
        pt = s.mix(m, h, open * ramp(left, 0, 0.64));
      traceLine(s, pt, s.mix(pt, h, 0.26), I.IVORY, 0.109, hot * 1.39, I.EDGE, 0.25, 0.25);
      if (!s.low) star(s, pt, I.MOON, hot, 0.112, j ? 0.78 : -0.78);
    }
  }
  for (let i = 0; i < min(3, e.shards.n) && s.left; i++) {
    const q = e.shards.latest(i);
    if (!q.live || q.tag !== 'late' || q.age > 0.485) continue;
    const a = q.p,
      b = q.to,
      t = q.age,
      m = s.mix(a, b, 0.5),
      v = ramp(t, -0.064, 0.097),
      hot = 1 - ramp(t, 0.067, 0.39);
    s.axis(b.x - a.x, b.z - a.z);
    const x = s.mix(m, a, v),
      y = s.mix(m, b, v);
    x.y += 0.73 * v;
    y.y -= 0.63 * v;
    traceLine(s, x, y, I.IVORY, 0.163, hot * 2.5, I.EDGE, 0.78, 0.97);
    traceLine(s, s.mix(m, x, 0.74), s.mix(m, y, 0.72), I.MOON, 0.229, hot * 1.72, I.RAY, 0.69, 0.93);
    star(s, m, I.IVORY, hot * 2.42, 0.21, -0.6);
    for (let j = 0; j < s.count(13, 3) && s.left; j++) {
      const f = noise(19 + j),
        age = t - 0.086 * mag(2 * f - 1);
      if (age < 0) continue;
      const pt = s.mix(a, b, f),
        u = sat(age / 0.36),
        side = (j % 2 ? 1 : -1) * u * (0.45 + noise(j + 4));
      const tip = s.at(pt, side, u * (3.63 - 3.86 * u), -0.87 * u);
      mark(s, tip, s.mix(tip, pt, 0.39), j % 3 ? I.MOON : I.IVORY, bell(u) * 2.18, 0.091, I.CHIP);
    }
  }
  return true;
}
function aperture04(s, c, d, e, k, part, tab) {
  // Keep the cast at the fingers. No projected geometry on the floor.
  if (part === tab.signatures) {
    const a = s.mix(c.pose.hand, c.pose.off, 0.5),
      t = c.after,
      h = tempo(t, -1.28, -0.22, -0.024, 0.128);
    const r = 0.085 + 0.53 * ramp(-t, 0.04, 0.91),
      big = k === 'veil-lastNull';
    star(s, a, I.PEARL, h * 2.32, 0.166, 0.61);
    for (let i = 0; i < s.count(big ? 7 : 5, 2) && s.left; i++) {
      const f = s.now * 5 + i * 2.4,
        u = (s.now * 1.46 + i * 0.37) % 1;
      const pt = s.polar(a, f, r * (1 - u) * 1.36, 0.49 * sn(f) * (1 - u));
      mark(
        s,
        pt,
        s.polar(a, f - 0.53, r * (1 - u + 0.25), 0.56 * sn(f - 0.53) * (1 - u)),
        i % 2 ? I.VOID : I.BLUE,
        h * bell(u) * 1.97,
        0.082,
        I.THREAD
      );
    }
    return true;
  }
  // The active beam and its impacts keep their own timing.
}

// Keep the target visible, then break the sight well before the slug
// leaves the forearm. The shock still follows the actual secondary hit.
function verdict04(s, c, d, e, part, tab) {
  const L = d.parts?.arsenal?.L,
    optic = e.lens.latest(),
    t = L?.on ? d.time - L.at : 0;
  if (part === tab.signatures) {
    const p = c.pose.hand,
      base = optic.live && optic.name === 'optic' ? optic.p : p;
    const charge =
      L?.phase === 'fall' ? 1 - ramp(t, -0.39, -0.248) : optic.live && optic.name === 'optic' ? sat(optic.a) : 0;
    if (charge > 0.02) {
      star(s, base, I.SAINT, charge * 2.27, 0.218, 0.4);
      for (let j = 0; j < s.count(7, 2) && s.left; j++) {
        const u = (s.now * 1.94 + j * 0.34) % 1,
          angle = j * 2.4 + u;
        const a = s.polar(base, angle, 0.95 * (1 - u), sn(j * 2.54) * (1 - u));
        mark(s, a, s.mix(a, base, 0.55), j % 3 ? I.IRON : I.IVORY, charge * bell(u) * 2, 0.088, I.EDGE);
      }
    }
    return true;
  }
  if (part !== tab.flight) return;
  if ((L?.on && L.phase === 'fall') || (optic.live && optic.name === 'optic' && L?.phase !== 'ring')) {
    const target = L?.phase === 'fall' ? s.pt(L.x, 0.16, L.z) : s.flat(optic.to, 0, 0.16);
    const r = L?.phase === 'fall' ? 0.69 + 1.01 * ramp(-t, 0.008, 0.92) : 1.74;
    for (let i = 0; i < 4 && s.left; i++) {
      const u = (i + 0.5) * pi * 0.5,
        pt = s.polar(target, u, r);
      traceLine(s, pt, s.polar(target, u - 0.21, r + 0.34), I.IRON, 0.109, 2.03, I.EDGE, 0.59, 0.65);
      if (!s.low) traceLine(s, pt, s.polar(target, u + 0.21, r + 0.34), I.SAINT, 0.102, 2.13, I.EDGE, 0.58, 0.71);
    }
  }
  if (L?.on && L.phase === 'fall' && t > -0.42) {
    const f = L.orb;
    const a = f && Number.isFinite(f.x0 + f.y0 + f.z0) ? s.pt(f.x0, f.y0, f.z0) : c.pose.hand;
    const b = s.pt(L.x, 0.34, L.z);
    s.axis(b.x - a.x, b.z - a.z);
    const u = sat(1 + t / 0.42),
      v = u * u * (1.24 - 0.24 * u),
      h = s.mix(a, b, v);
    const tail = s.mix(a, b, max(0, v - 0.25)),
      hi = sat(u * 5);
    traceLine(s, h, tail, I.IRON, 0.294, hi * 2.4, I.RUSH, 0.14, 0.12);
    star(s, h, I.IVORY, hi * 2.42, 0.277, 0.45);
    for (let j = -1; j <= 1; j += 2)
      traceLine(s, h, s.at(tail, j * 0.31, 0.08), I.GOLD, 0.112, hi * 2.29, I.EDGE, 0.23, 0.19);
  }
  if (L?.phase === 'ring' && L.on && t >= 0) {
    const b = s.pt(L.x, 0.19, L.z);
    const hot = 1 - ramp(t, 0.056, 0.43);
    star(s, b, I.IVORY, hot * 2.46, 0.366, 0.64);
    for (let j = 0; j < s.count(7, 3) && s.left; j++) {
      const ang = j * 2.4,
        r = 1.1 + noise(j + 3) * 1.4;
      const top = s.polar(b, ang, r * t * 1.8, r * 7.5 * t * (1 - 1.38 * t));
      mark(s, top, s.mix(top, b, 0.62), j % 2 ? I.GOLD : I.SAINT, hot * 2.18, 0.123, I.EDGE, 0.21);
    }
    if (!s.low) {
      vein(s, b, t, 2.4, I.IRON, 53, 0.71, 4);
      shards(s, b, t, 0.55, I.GOLD, 5, 8, 1.83, 2.7, pi);
    }
  }
  return true;
}
function chain04(s, c, d, e) {
  const q = e.beams.latest();
  if (!q.live || q.tag !== 'chain') return;
  const a = q.p,
    b = q.to,
    len = a.distanceTo(b);
  if (len < 0.06) return;
  const tug = q.name === 'scourgeReel',
    sag = min(1.1, len * (tug ? 0.056 : 0.084)),
    n = s.count(min(10, 3 + Math.floor(len * 1.37)), 3);
  s.axis(b.x - a.x, b.z - a.z);
  const bend = s.off(s.mix(a, b, 0.5), 0, -sag);
  const size = tug ? 1.29 : min(1.46, 0.66 + len * 0.26);
  const h = s.at(b, -0.48 * size, 0.15, 0.19 * size);
  const e1 = s.at(b, 0.21 * size, 0.29, 0.57 * size),
    e2 = s.at(b, 0.66 * size, 0.34, 0.21 * size);
  const tip = s.at(b, 0.56 * size, 0.39, -0.56 * size);
  // A solid crook with an open throat and a visible, inward-facing barb.
  traceLine(s, s.at(h, 0.05, 0, -0.73 * size), h, I.IRON, 0.129, 1.91, I.CARRY + I.EDGE, 0.85, 0.95);
  traceLine(s, h, e1, I.IRON, 0.155, 2.16, I.CARRY + I.EDGE, 0.92, 0.91);
  traceLine(s, e1, e2, I.GOLD, 0.142, 2.21, I.CARRY + I.SHINE, 0.89, 0.89);
  traceLine(s, e2, tip, I.IVORY, 0.157, 2.15, I.CARRY + I.EDGE, 0.45, 0.96);
  traceLine(s, tip, s.at(tip, -0.31 * size, 0, 0.318 * size), I.IRON, 0.128, 2.12, I.CARRY + I.EDGE, 0.39, 0.62);
  for (let j = 0; j < n && s.left; j++) {
    const u = j / n,
      from = s.q(a, bend, h, u),
      to = s.q(a, bend, h, u + 0.63 / n);
    traceLine(s, from, to, j % 2 ? I.IRON : I.STEEL, 0.084, j % 2 ? 1.33 : 1.16, I.EDGE, 0.84, 0.8);
  }
  if (!s.low) star(s, tip, I.GOLD, 1.84, 0.084, -0.71);
}
function saint04(s, c, d, e, k, part, tab) {
  if (k === 'foundry-verdict') return verdict04(s, c, d, e, part, tab);
  if (k === 'foundry-scourgeReel') {
    if (part === tab.flight) {
      chain04(s, c, d, e);
      return true;
    }
    return;
  }
  if (part !== tab.flight) return;
  const q = e.beams.latest();
  if (!q.live || q.tag !== 'flame') return true;
  const a = q.p,
    b = q.to,
    g = sat(q.b * 1.61),
    n = s.count(3, 2),
    dt = s.now * 2.19;
  s.axis(b.x - a.x, b.z - a.z);
  if (s.left) s.dot(a, I.IRON, 0.176, g * 2.16, I.CONTACT);
  if (a.distanceToSquared(b) < 1.4) return true;
  // Individual incandescent rounds, staggered across the actual cone. Air
  // between them remains clear, even while the emitter sweeps.
  for (let i = 0; i < n && s.left; i++) {
    const f = (dt + i / n) % 1,
      x = (i - (n - 1) * 0.5) * 0.55,
      ang = f * 6.1 + i * 2.4;
    const h = s.at(s.mix(a, b, f), x * f, 0.38 * bell(f)),
      p = s.at(h, 0, 0.016, -0.51);
    const u = g * min(1, 3 * bell(f) + 0.19);
    s.dot(h, I.IRON, 0.264, u * 2.49, I.BEAD);
    if (s.left) s.dot(s.at(h, 0, 0.016, 0.076), I.IVORY, 0.158, 2.52 * u, I.CONTACT);
    mark(s, h, p, I.SAINT, 2.21 * u, 0.182, I.RUSH, 0.28);
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const tip = s.at(h, j * 0.264 * cs(ang), j * 0.236 * sn(ang), -0.083);
      traceLine(s, tip, s.at(p, j * 0.163, 0.08), I.GOLD, 0.092, 1.97 * u, I.EDGE, 0.23, 0.1);
    }
  }
  return true;
}

function road04(s, c, d, e, k, part, tab) {
  if (k === 'interchange-cannon' && part === tab.flight) {
    for (const q of d.fx?.flying ?? vacant) {
      if (q.visualMove !== 'cannon' || !s.left || q.T <= 0) continue;
      // Keep shot release, cover sweep, simulation travel and contact intact.
      // Compress the drawn tracer into its last 3-4 frames.
      const flight = min(q.T, 0.109),
        v = sat(1 - (q.T - q.t) / flight),
        u = v * (0.58 + 0.42 * v);
      const a = d.fx._at(q, 0, s.pt(), true),
        b = d.fx._at(q, 1, s.pt(), true);
      s.axis(b.x - a.x, b.z - a.z);
      if (v < 0.31) {
        const g = (1 - v * 3.17) * (0.55 + 0.45 * sat(q.t * 23));
        if (s.left) s.dot(a, I.IRON, 0.29, g * 2.34, I.BEAD);
        mark(s, a, s.mix(a, b, 0.1), I.IVORY, 2.22 * g, 0.105, I.SHINE);
      }
      if (v < 0.002) continue;
      const head = s.mix(a, b, u),
        tail = s.mix(a, b, max(0, u - 0.57)),
        hot = s.mix(a, b, max(0, u - 0.233));
      traceLine(s, head, tail, I.IRON, 0.179, 2.56, I.RAY, 0.11, 0.26);
      traceLine(s, head, hot, I.IVORY, 0.135, 2.53, I.CARRY + I.SHINE, 0.39, 0.68);
      if (s.left) s.dot(head, I.GOLD, 0.159, 2.57, I.CONTACT);
      for (let j = -1; j <= 1 && s.left; j += 2) {
        const f = s.at(hot, j * 0.162, 0);
        mark(s, head, f, I.IRON, 1.96, 0.094, I.EDGE);
        if (!s.low) mark(s, f, s.mix(tail, hot, 0.33), I.GOLD, 1.19, 0.055, I.THREAD);
      }
    }
    for (let i = 0; i < 2 && s.left; i++) {
      const q = e.echoSparks.latest(i);
      if (!q.live || q.age > 0.28) break;
      s.axis(q.to.x - q.p.x, q.to.z - q.p.z);
      star(s, q.p, I.IVORY, 2.59 * (1 - ramp(q.age, 0.034, 0.119)), 0.281, -0.39);
      shards(s, q.p, q.age, 0.278, I.IRON, 6 + 17 * i, 9, 2.02, 1.62, 1.43);
    }
    return true;
  }
  if (k !== 'world-median' || part !== tab.world) return;
  for (let i = 0; i < min(3, e.world.n) && s.left; i++) {
    const q = e.world.latest(i);
    if (!q.live || !q.located || q.age > 0.69) continue;
    const a = q.p,
      t = q.age;
    s.axis(q.vx || 0, q.vz || 1);
    for (let j = 0; j < s.count(9, 3) && s.left; j++) {
      const seed = j + 27 * i,
        n = noise(seed + 5),
        m = noise(seed + 37) - 0.5;
      const u = sat(t / (0.38 + 0.24 * n)),
        slide = 1 - (1 - u) ** 2,
        roll = u < 0.59 ? u / 0.59 : (u - 0.59) / 0.41;
      const h = (0.21 + 0.64 * n) * (u < 0.59 ? 1 : 0.23) * 4 * roll * (1 - roll);
      const p = s.at(
        a,
        m * (0.63 + 3.82 * slide),
        0.105 + h + 0.46 * (1 - u) ** 3,
        slide * (0.44 + 1.65 * noise(seed + 58))
      );
      const b = s.at(p, -0.11 * cs(j + 8 * u), 0.096 * sn(j + 8 * u), -0.055);
      mark(s, p, b, j % 4 ? I.STEEL : I.IRON, (j % 4 ? 1.33 : 2.37) * (1 - u * u), j % 4 ? 0.119 : 0.061, I.CHIP);
    }
    dust(s, a, t, 0.513, I.STEEL, 11 + 17 * i, 1.22, 3);
  }
  return true;
}

function cyclone04(s, c, v) {
  if (!v || v.mode === 'gone' || !Number.isFinite(v.x + v.z)) return;
  const a = s.pt(v.x, 0.12, v.z),
    rise = sat(v.up || 0),
    spin = v.spin || 0,
    wind = sat(v.gather || 0);
  if (v.mode === 'burst') {
    const t = v.t;
    star(s, s.off(a, 0, 0.39), I.IVORY, 2.27 * (1 - ramp(t, 0.026, 0.15)), 0.327, 0.67);
    shards(s, a, t, 0.427, I.GOLD, 33, 8, 3.23, 3.99, pi);
    vein(s, a, t, 3.37, I.FIRE, 23, 0.36, 5);
    return;
  }
  if (v.mode === 'wait' || rise < 0.08) {
    for (let j = 0; j < 2; j++) {
      const u = (s.now * 1.41 + 0.5 * j) % 1,
        r = 1.67 * (1 - u) + 0.24,
        f = 4 * u + j * pi;
      mark(s, s.polar(a, f, r, 0.14), s.polar(a, f - 0.5, r + 0.16, 0.27), I.IRON, bell(u) * 1.47, 0.116, I.FLAME);
    }
    return;
  }
  // Draw the entire funnel in both budgets, then fill the broken ridges
  // from the lip downward with whatever cells remain in the full pass.
  const H = 0.34 + 6.66 * rise * (1 + wind * 0.14),
    wide = (0.36 + 2.32 * rise) * (1 - wind * 0.31);
  const lean = -0.39 + 0.066 * sn(2 * s.now),
    fade = sat(0.29 + rise);
  const n = s.count(9, 5);
  for (let j = 0; j < 2; j++) {
    let last;
    for (let i = 0; i <= n && s.left; i++) {
      const u = i / n,
        m = spin + j * pi - u * (s.low ? 6.18 : 9.11);
      const r = (0.27 + wide * u * u) * (1 + 0.093 * sn(11 * u + s.now * 4.1 + j));
      const p = s.polar(a, m, r, H * u);
      p.z += lean * u * H;
      p.x += 0.54 * u * u * sn(s.now * 3.3) + 0.24 * u;
      if (last)
        traceLine(
          s,
          last,
          p,
          (i + j) % 5 ? (j ? I.FIRE : I.IRON) : I.GOLD,
          0.175 + 0.07 * u,
          fade * (2.19 - 0.52 * u),
          I.FLAME,
          0.74,
          0.79
        );
      last = p;
    }
  }
  for (let j = 0; j < 3 && s.left; j++) {
    const v = 1 - j * 0.269;
    let last;
    for (let i = 0; i <= 5 && s.left; i++) {
      const u = v - (0.112 * i) / 5,
        r = 0.39 + wide * u * u,
        ang = spin * 1.19 + 2.5 * j + i * 0.73;
      const b = s.polar(a, ang, r, u * H);
      b.z += lean * u * H;
      b.x += 0.54 * u * u * sn(s.now * 3.3) + 0.24 * u;
      if (last)
        traceLine(
          s,
          last,
          b,
          j === 1 ? I.FIRE : i === 4 ? I.GOLD : I.IRON,
          0.152,
          fade * (1.98 - 0.09 * i),
          I.FLAME,
          0.66,
          0.63
        );
      last = b;
    }
  }
  for (let i = 0; i < 5 && s.left; i++) {
    const u = (s.now * 0.8 + noise(i + 14)) % 1,
      f = spin + i * 2.4 - u * 7.5;
    const p = s.polar(a, f, 0.57 + wide * u * u, H * u);
    p.z += H * u * lean;
    mark(s, p, s.off(p, 0.21 * sn(f), -0.38, 0.12), I.GOLD, bell(u) * 1.94, 0.09, I.CHIP);
  }
}
function heat04(s, c, d) {
  const p = c.pose,
    boost = tempo(c.u, 0.022, 0.62, 1.36, 2.13) * (1 - ramp(c.after, 0.67, 2.11));
  const g = max(boost, (d.phase >= 3 ? 0.84 : 0) * (1 - ramp(c.exit, 0.21, 1.15)));
  const n = s.count(13, 4),
    pt = d.rig.pt;
  for (let j = 0; j < n && s.left; j++) {
    const sign = j % 2 ? 1 : -1,
      u = (s.now * (1.12 + 0.56 * noise(j + 33)) + noise(j + 3)) % 1;
    const f = (j + noise(j + 14) * 0.84) / n;
    const wing = pt.wings[j % 2];
    const a = f > 0.39 ? s.mix(wing.root, wing.elbow, (f - 0.39) * 1.54) : s.mix(pt.chestC, pt.hips, f * 2.37);
    const b = s.off(a, sign * (0.19 + 0.48 * u), 0.43 + u * 0.26, 0.16 * sn(j * 1.94));
    const h = (1.91 + 1.53 * noise(j + 13)) * (1.58 - 0.48 * f) * (0.53 + 0.68 * bell(u)) * g;
    const m = s.off(b, sign * (0.86 + 0.37 * sn(s.now * 6 + j)), h * 0.45, -0.36 * h);
    const tip = s.off(b, sign * (0.65 + 1.19 * f) * u, h, -h * 0.79);
    const l = g * (0.37 + 1.65 * bell(u));
    traceLine(s, b, m, j % 3 ? I.FIRE : I.IRON, 0.263, l, I.CARRY + I.FLAME, 0.83, 0.93);
    traceLine(s, m, tip, j % 3 ? I.IRON : I.GOLD, 0.199, l, I.CARRY + I.FLAME, 0.08, 0.27);
  }
  for (let j = 0; j < 9 && s.left; j++) {
    const t = (s.now * 1.34 + j * 0.349) % 1;
    const f = s.mix(p.spine, p.head, noise(j * 4 + 2)),
      a = s.polar(f, 0.48 * t + 2.4 * j, 1.03 + 0.72 * t, 1.26 + t * 1.23);
    mark(
      s,
      a,
      s.off(a, 0.28 * cs(j), 1.93 * g * bell(t), -1.52 * g * bell(t)),
      j % 2 ? I.IRON : I.GOLD,
      g * bell(t) * 2.12,
      0.145,
      I.FLAME
    );
  }
}
function wyrm04(s, c, d, e, k, part, tab) {
  if (k === 'cinderwood-phase3') {
    if (part === tab.phase) {
      heat04(s, c, d);
      return true;
    }
    if (part === tab.signatures) return true;
    return;
  }
  if (k === 'cinderwood-firestorm') {
    if (part === tab.flight) {
      cyclone04(s, c, c.act?.v);
      return true;
    }
    if (part === tab.signatures) return true;
    return;
  }
  if (part === tab.signatures) {
    // Sample the toe while each rake is active. Ground heat follows exactly
    // the same samples and survives the handoff to the simulation strips.
    let newer;
    for (let j = 0; j < min(e.lens.n, 18) && s.left; j += s.low ? 3 : 1) {
      const q = e.lens.latest(j);
      if (!q.live || q.name !== 'rake04' || q.age > 0.502) break;
      const m = q.p,
        b = s.pt(m.x, 0.146, m.z),
        v = 1 - ramp(q.age, 0.103, 0.496);
      if (!newer) {
        traceLine(s, m, b, I.IRON, 0.177, 2.22 * v, I.FLAME, 0.63, 0.44);
        star(s, m, I.GOLD, v * 2.1, 0.16, 0.31);
      } else if (newer.a === q.a && newer.p.distanceToSquared(m) < 11) {
        const from = s.pt(newer.p.x, 0.147, newer.p.z);
        traceLine(s, from, b, I.FIRE, 0.185, v * 2.02, I.FLAME, 0.78, 0.87);
        traceLine(s, newer.p, m, I.GOLD, 0.112, 2.22 * (1 - ramp(q.age, 0.034, 0.24)), I.EDGE, 0.41, 0.69);
      }
      newer = q;
    }
    return newer ? true : undefined;
  }
  if (part !== tab.flight) return;
  for (const h of d.hazards?.list ?? vacant) {
    if (!h.alive || h.attack !== 'cataclysm' || h.kind !== 'meleeFire' || !s.left) continue;
    const t = h.t - h.impact,
      g = 1 - ramp(h.t, h.end - 0.34, h.end);
    const tip = min(h.len, max(0, t + 0.031) * h.speed),
      tail = min(h.len, max(0, t - h.linger) * h.speed);
    if (tip - tail < 0.032) continue;
    s.axis(h.dx, h.dz);
    const a = s.pt(h.ax, 0.151, h.az),
      b = s.at(a, 0, 0, tip);
    traceLine(s, b, s.at(a, 0, 0, tail), I.FIRE, 0.179, g * 1.93, I.FLAME, 0.76, 0.63);
    const n = s.count(5, 2);
    for (let j = 0; j < n && s.left; j++) {
      const f = (j + 0.37) / n,
        v = (s.now * 2.73 + noise(j + 21)) % 1;
      const p = s.at(a, (noise(j + 32) - 0.5) * 0.43, 0, tail + f * (tip - tail));
      const u = g * bell(v);
      mark(
        s,
        p,
        s.at(p, 0.24 * sn(9 * f + v), 0.44 + 0.93 * v, -0.135),
        j % 2 ? I.IRON : I.GOLD,
        2.02 * u,
        0.158,
        I.FLAME,
        0.07,
        j
      );
    }
  }
  return true;
}

function paintSignature(s, c, d, e, k, part, tab) {
  if (focusKeys[k] && s.app.ink.uses(k)) {
    const drawn = paintFocus(s, c, d, e, k, part, tab);
    if (drawn != null) return drawn;
  }
  if (k.startsWith('fx-asc')) return beam04(s, c, d, e, k, part, tab);
  if (k.startsWith('city-')) return eyes04(s, c, d, e, k, part, tab);
  if (k.startsWith('cinderwood-')) return wyrm04(s, c, d, e, k, part, tab);
  if (k.startsWith('foundry-')) return saint04(s, c, d, e, k, part, tab);
  if (k === 'grove-lateRain') return rain04(s, c, d, e, part, tab);
  if (k.startsWith('veil-')) return aperture04(s, c, d, e, k, part, tab);
  return road04(s, c, d, e, k, part, tab);
}
// Sample the final rendered pose. A bright short core spans the first few
// character cells even if the tip of a long streak projects inside one cell.
function stem04(s, a, b, hue, g, r) {
  const len = a.distanceTo(b);
  if (len < 0.04 || g < 0.03) return;
  const b1 = s.mix(a, b, min(1, 1.46 / len)),
    b2 = s.mix(a, b, min(1, 3.24 / len));
  traceLine(s, a, b, hue, r, g * 2.31, I.CARRY + I.EDGE, 0.81, 0.87);
  traceLine(s, a, b2, hue, r * 1.16, g * 2.34, I.CARRY + I.CONTACT, 0.79, 0.93);
  traceLine(s, a, b1, I.IVORY, r * 0.82, g * 2.52, I.CARRY + I.SHINE, 0.72, 0.92);
  if (s.left) s.dot(a, hue, r * 1.38, g * 2.42, I.CARRY + I.CONTACT);
  if (s.left) s.dot(s.mix(a, b1, 0.31), I.IVORY, r * 0.92, g * 2.27, I.CARRY + I.BEAD);
}
function beam04(s, c, d, e, k, part, tab) {
  const B = d.ki?.beams?.B,
    clash = k === 'fx-ascClash',
    q = e.beams.latest();
  const both = clash || B?.cup || B?.side === 'both',
    side = both ? 'palms' : B?.side === 'L' ? 'fistL' : 'fistR';
  if (part === tab.signatures) {
    if (!B?.on) return null;
    if (!q.live || q.name !== 'beam') return true;
    const a = d.tellPoint(side, s.pt()),
      v = sat(q.b * 1.9);
    star(s, a, I.GOLD, v * 2.39, 0.25, 0.68);
    if (both) {
      for (const hand of ['fistL', 'fistR']) {
        const h = d.tellPoint(hand, s.pt());
        traceLine(s, h, a, I.IVORY, 0.122, 1.82 * v, I.SHINE);
      }
    }
    return true;
  }
  if (part !== tab.flight) return;
  if (!q.live || q.name !== 'beam' || q.age > 0.067) return true;
  const a = d.tellPoint(side, s.pt()),
    b = q.to,
    L = a.distanceTo(b),
    g = sat(q.b * 1.63) * (1 - ramp(q.age, 0.021, 0.068));
  if (L < 0.07) return true;
  s.axis(b.x - a.x, b.z - a.z);
  stem04(s, a, b, I.GOLD, g, clash ? 0.179 : 0.136);
  const n = s.count(clash ? 6 : 5, 2);
  for (let j = 0; j < n && s.left; j++) {
    const f = (s.now * (clash ? 2.08 : 2.94) + j * 0.347) % 1,
      u = max(0, f - min(0.24, 1.85 / L));
    const def = (j % 2 ? -1 : 1) * (clash ? 0.22 : 0.17) * bell(f);
    const h = s.at(s.mix(a, b, f), def * cs(f * 8 + j), def * sn(f * 8 + j));
    const tail = s.at(s.mix(a, b, u), def * cs(u * 8 + j), def * sn(u * 8 + j));
    if (j % 3 === 0 && !s.low) s.fork(h, tail, I.BLUE, 0.065, 1.75 * g * bell(f), 3, 0.075, 17 + j, I.RIFT);
    else mark(s, h, tail, I.IVORY, g * 2.31 * bell(f), 0.104, I.RAY, 0.54);
  }
  if (clash) {
    star(s, b, I.IVORY, 2.35 * g, 0.218, -0.7);
    shards(s, b, (s.now * 0.87) % 0.184, 0.19, I.GOLD, 9, 6, 0.91, 1.18, 1.66);
  } else if (e.injury.latest().age < 0.192) {
    const x = s.p.position;
    const v = sat(((x.x - a.x) * s.x + (x.z - a.z) * s.z) / L);
    star(s, s.mix(a, b, v), I.IVORY, 2.26 * g, 0.22, -0.33);
  }
  return true;
}
function eyes04(s, c, d, e, k, part, tab) {
  const end = k === 'city-phase3',
    q = e.beams.latest();
  if (part === tab.phase && end) {
    // The four screen burns stay intact. The pupils converge on the hero
    // after the last screen burns out. No additional hit.
    const t = c.after - 0.79,
      u = tempo(t, -0.38, -0.2, 0.075, 0.334);
    if (u > 0.012) {
      const a = d.glare.eyePoint(s.pt()),
        p = s.off(s.p.position, 0, 1.09),
        r = 0.19 + 0.72 * (1 - ramp(t, -0.46, -0.045));
      s.axis(p.x - a.x, p.z - a.z);
      star(s, a, I.RUBY, 2.48 * u, 0.204, 0.38);
      traceLine(s, a, p, I.GLARE, 0.089, 1.61 * u, I.CARRY + I.EDGE, 0.71, 0.7);
      for (let h = -1; h <= 1; h += 2) {
        const b = s.at(p, h * r, 0.035),
          f = s.at(p, h * (r + 0.34), 0.46);
        traceLine(s, b, f, I.RUBY, 0.133, 2.38 * u, I.CARRY + I.EDGE, 0.51, 0.37);
        traceLine(s, b, s.at(p, h * (r + 0.34), -0.39), I.GLARE, 0.132, 2.25 * u, I.CARRY + I.EDGE, 0.51, 0.37);
      }
      const v = ramp(t, -0.31, -0.022);
      mark(s, s.mix(a, p, v), s.mix(a, p, max(0, v - 0.18)), I.IVORY, 2.14 * u, 0.114, I.RAY);
    }
    return true;
  }
  if (part !== tab.flight) return;
  if (!q.live || q.name !== 'beam' || q.age > 0.068) return true;
  const a = d.glare.eyePoint(s.pt()),
    b = q.to,
    g = (1 - ramp(q.age, 0.019, 0.068)) * max(0.47, sat(q.b * 1.33));
  if (a.distanceToSquared(b) < 0.002 || q.age > 0.042) return true;
  s.axis(b.x - a.x, b.z - a.z);
  stem04(s, a, b, end ? I.RUBY : I.GLARE, g, end ? 0.126 : 0.145);
  const v = (s.now * 4.63) % 1;
  mark(s, s.mix(a, b, v), s.mix(a, b, max(0, v - 0.152)), I.IVORY, 2.1 * bell(v) * g, 0.084, I.SHINE);
  star(s, b, end ? I.BLUE : I.GLARE, g * 2.17, end ? 0.224 : 0.188, 0.69);
  for (let i = 0; i < s.count(10, 2) && s.left; i++) {
    const t = (s.now * 4.48 + noise(i + 1)) % 1,
      side = (noise(i + 21) - 0.5) * (end ? 2.9 : 1.8);
    const f = s.at(b, side * t, (end ? -0.45 : 0.45) * t + t * (1 - t) * 1.52, -t * (0.38 + noise(i + 4)));
    mark(
      s,
      f,
      s.mix(f, b, 0.24),
      end && i % 2 ? I.BLUE : i % 3 ? I.IRON : I.IVORY,
      (1 - t * t) * 2.21 * g,
      0.077,
      I.CHIP
    );
  }
  return true;
}

export { signatureKeys, paintSignature };
