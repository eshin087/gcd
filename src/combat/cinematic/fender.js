import { sin, cos, abs, gate, sat, wave, rand, out, min, max } from './pen.js';
import { IVORY, STEEL, GOLD, IRON, SHINE, CHIP, EDGE, GRAIN, RUSH, CARRY, CONTACT, THREAD } from './strokes.js';
import { spall, follow, shed } from './motion.js';
import { metal } from './sunstrike.js';
import { clearance } from './lift.js';

// The shell was built in the parking space's own heading. Keep this
// basis through the tumbling turn, including on the upside-down car.
function panel(s, b, x, y, z) {
  const h = b.def.carRy,
    c = cos(h),
    r = sin(h);
  return s.pt(x * c + z * r, y, z * c - x * r).applyMatrix4(b.body.matrixWorld);
}
function rims(s, b, hue, u, lit, thrown) {
  const w = b.def.carSide,
    L = b.def.carHalf;
  // Two actual light bars. The reflection on one travels the
  // opposite way to the other as the hand rolls underneath.
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const front = j > 0,
      z = L * j,
      y = front ? 0.67 : 0.83;
    const l = panel(s, b, j * 0.811 * w, y, z + j * 0.057),
      r = panel(s, b, -j * 0.811 * w, y, z + j * 0.057);
    const tone = front ? STEEL : hue;
    const x = sat(front ? u * 1.31 : u * 1.43 - 0.36);
    const glint = thrown ? 0.58 + 0.39 * wave(x) : wave(x);
    s.line(l, r, tone, CARRY + SHINE, 0.186, (1.27 + 0.32 * glint) * lit, 0.132, 1.02 * lit, j);
    if (s.left) s.dot(s.mix(l, r, x), tone, 0.171, (1.21 + 1.36 * glint) * lit, CONTACT, j);
  }
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const a = panel(s, b, w * j * 1.064, 0.355, -L * 0.976),
      n = panel(s, b, w * j * 1.04, 0.311, L * 0.983);
    const v = j < 0 ? 0.19 + u * 0.81 : u;
    const from = j < 0 ? n : a,
      to = j < 0 ? a : n;
    const p = s.mix(from, to, v);
    s.line(
      p,
      s.mix(from, to, max(0, v - 0.622)),
      j < 0 ? hue : IVORY,
      CARRY + EDGE,
      0.188,
      1.76 * lit,
      0.048,
      0.22 * lit,
      j
    );
    if (!s.low && s.left) {
      const lip = panel(s, b, w * j * 0.866, 1.384, -L * 0.447);
      const sky = panel(s, b, w * j * 0.866, 1.384, L * 0.244);
      s.line(
        s.mix(lip, sky, 1 - v),
        s.mix(lip, sky, min(1, 1 - v + 0.44)),
        STEEL,
        THREAD,
        0.118,
        1.29 * lit,
        0.06,
        0.19 * lit,
        j
      );
    }
  }
}
export function carLift(s, c, d, b) {
  const arm = c.pose.hand,
    heel = s.pt(b.x, 0.136, b.z),
    hue = metal(d);
  const moving = c.i === 0,
    charge = moving ? 0 : gate(c.u, 0.08, 0.89);
  if (moving && b.state === 0) {
    const v = gate(c.u, 0.09, 0.402);
    if (v > 0.031) {
      follow(s, c, 'hand', hue, CARRY + RUSH, 0.176, v * 1.49, 0.162, 0.261, 6, 0, 2.3);
      follow(s, c, 'foot', STEEL, THREAD, 0.129, v * 1.21, 0.13, 0.119, 5, 0, 2.3);
    }
    return;
  }
  if (b.state === 3) {
    const load = moving ? gate(c.u, 0.44, 0.671) : 1;
    const lift = moving ? load * 0.464 : 0.464 + 0.536 * charge;
    const lamp = panel(s, b, 0, 0.28, 0),
      glide = 0.731 + 0.428 * charge - 0.191 * gate(c.u, 0.78, 0.98);
    rims(s, b, hue, lift, glide, false);
    if (s.left) {
      const contact = s.at(lamp, 0.055, 0.018, 0.04);
      if (lamp.distanceToSquared(arm) < 0.292)
        s.line(arm, contact, hue, CARRY + CONTACT, 0.189, 1.77 * glide, 0.238, glide * 0.76);
      if (s.left) follow(s, c, 'hand', IVORY, RUSH, 0.186, 1.315 * glide, 0.162, 0.27, 6, 0, 1.42);
      if (s.left && charge > 0.1) follow(s, c, 'inner', hue, EDGE, 0.21, 1.34 * charge, 0.139, 0.19, 6);
    }
    if (moving) {
      const age = c.u - 0.45;
      s.axis(lamp.x - heel.x, lamp.z - heel.z);
      if (age > 0 && s.left) spall(s, heel, age, IRON, CHIP, s.count(12, 3), 5.12, 3.24, 1.78, 16, 0.403, 1.74);
      for (let i = 0; i < 4 && s.left; i++) {
        // Drops fall from each wheel while the tire lifts above water.
        const side = i < 2 ? -1 : 1,
          tyre = panel(s, b, side * (b.def.carSide - 0.08), 0.061, (i % 2 ? -1 : 1) * (b.def.carHalf - 0.62));
        const v = wave(sat((age - 0.039 * i) / 0.362));
        const bead = s.off(tyre, side * 0.107, -min(tyre.y - 0.061, 1.226 * v), -0.074);
        s.line(tyre, bead, STEEL, CHIP, 0.154, 1.48 * v, 0.064, 0.273 * v, i);
        if (v > 0.38 && s.tick && s.bits) shed(s, tyre, IVORY, '/', 0.72, 0.41, i + age * 31, -14);
      }
    }
    return;
  }
  if (c.hasPin && c.after >= 0 && c.after < 0.259) {
    const t = c.after;
    follow(s, c, 'hand', hue, CARRY + EDGE, 0.216, 1.63 * (1 - gate(t, 0.038, 0.248)), 0.147);
    if (s.left) spall(s, c.pin.hand, t, STEEL, CHIP, s.count(8, 2), 7.21, 1.76, 0.41, 11, 0.223, 1.61);
  }
}
export function carFlight(s, r, d) {
  const b = r.piece,
    t = r.t,
    u = sat(b.t / b.T),
    hue = metal(d);
  s.axis(r.dx, r.dz);
  const hush = r.quiet ? 0.52 : s.quiet > 0.001 ? 0.69 : 1;
  const h = (0.89 + 0.153 * gate(u, 0.27, 0.6)) * hush;
  rims(s, b, hue, u, h, true);
  const stride = min(3.55, Math.hypot(b.vx, b.vz) * 0.159) * gate(t, 0.006, 0.135);
  if (stride > 0.02) {
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const tail = panel(s, b, j * b.def.carSide, 0.51, j * b.def.carHalf);
      const bank = 0.227 + 0.59 * sin(b.ang);
      const knot = s.at(tail, j * bank, 0.31 - b.vy * 0.064, -0.41 * stride);
      const end = s.at(tail, j * (bank + 0.638), 0.563 - b.vy * 0.139, -stride);
      s.bend(tail, knot, end, j < 0 ? STEEL : hue, CARRY + RUSH, 0.24, h * 1.85, s.count(5, 2), 0.15, 0.134, j);
      if (!s.low && s.left) {
        const root = panel(s, b, j * b.def.carSide, 0.36, -j * b.def.carHalf);
        const other = s.at(root, j * 0.36, 0.181 - b.vy * 0.079, -0.64 * stride);
        s.line(root, other, IVORY, CHIP, 0.156, 1.43 * h, 0.072, 0.171 * h, j);
        if (s.bits && s.tick) shed(s, root, STEEL, '+', 1.43, 1.41, j + t * 19, -9);
      }
    }
  }
  if (!s.low && s.left) {
    // A fast reflection, only under the actual low sweep.
    const gap = b.body.matrixWorld.elements[13] - clearance(b);
    const near = 1 - gate(gap, 0.13, 1.39);
    if (near > 0.06)
      for (let j = -1; j <= 1 && s.left; j += 2) {
        const start = s.flat(s.pt(b.px, 0, b.pz), j * (0.37 + 0.63 * near), 0.109, -0.123);
        const mid = s.at(start, 0.457 * j, 0.03, -0.52 * stride);
        const end = s.at(start, 1.17 * j, 0.033, -0.963 * stride);
        s.bend(start, mid, end, j < 0 ? STEEL : hue, THREAD, 0.212, h * near * 1.39, 4, 0.13, 0.19, j);
      }
  }
}
// Both halves already burst behind the player on the exact parry tick.
// A flash along each exit closes the gap to the real twin blast sites.
// The return edges get shorter as the halves run out of energy.
export function splitCar(s, q, d) {
  const t = q.age,
    v = gate(t, 0.021, 0.243),
    f = 1 - gate(t, 0.075, 0.368);
  const reach = d.terrain.T.curb.halves,
    u = out(t / 0.369);
  const first = s.mix(q.to, q.p, 0.16);
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const dest = s.flat(q.p, j * 2.2, 0.25, reach);
    const tangent = s.at(first, j * 2.46, 0.516, reach * 0.311);
    const stop = s.q(first, tangent, dest, 0.211 + 0.602 * u);
    const rail = s.at(stop, -0.312 * j, 0.19, -0.706);
    s.ribbon(
      first,
      tangent,
      dest,
      1,
      0.161 + 0.835 * v,
      j < 0 ? STEEL : GOLD,
      EDGE,
      0.22,
      1.741 * f,
      s.count(5, 2),
      0.28,
      j
    );
    if (s.left) s.line(stop, rail, IVORY, CARRY + CHIP, 0.291, 1.72 * f, 0.084, 0.41 * f, j);
    if (s.left)
      s.line(
        stop,
        s.at(rail, j * 0.457, 0.083, 0.149),
        j < 0 ? STEEL : GOLD,
        CHIP,
        0.197,
        1.56 * f,
        0.091,
        0.437 * f,
        j
      );
    if (!s.low && s.left) spall(s, dest, t, IRON, CHIP, 5, 7.66, 2.83, 1.93, 16, 0.428, 1.562, j);
  }
}
export function wreck(s, q) {
  const t = q.age,
    u = out(t / 0.391),
    f = 1 - gate(t, 0.068, 0.513);
  if (f < 0.036) return;
  // Separate two leading corners and scattered fragments of glass.
  // They carry forward in the throw direction, low over the asphalt.
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const start = s.at(q.p, 0.471 * j, 0.124, 0.067);
    const knot = s.at(q.p, (1.85 + 0.37 * u) * j, 0.224, 0.384 * u);
    const end = s.at(q.p, (0.77 + 1.01 * u) * j, 0.133, 1.37 + 1.33 * u);
    s.ribbon(
      start,
      knot,
      end,
      0.32 + 0.68 * u,
      max(0, u - 0.471),
      j === 1 ? GOLD : IVORY,
      CARRY + EDGE,
      0.297,
      f * 1.95,
      s.count(5, 2),
      0.26,
      j
    );
  }
  if (s.left) spall(s, q.p, t, STEEL, CHIP, s.count(12, 4), 10.94, 3.55, 1.348, 18, 0.529, 1.944, 7);
  for (let i = 0; i < 9 && s.left; i++) {
    const a = (i % 2 ? 1 : -1) * (0.42 + rand(i + 9) * 1.64);
    const r = 0.62 + u * (0.88 + 1.487 * rand(i + 43));
    const p = s.at(q.p, r * sin(a), 0.066 + wave(sat(t / 0.388)) * (0.22 + 0.85 * rand(i + 71)), r * cos(a));
    s.line(
      p,
      s.at(p, -0.34 * sin(a), 0.186, -0.47 * cos(a)),
      i % 2 ? IVORY : IRON,
      CHIP,
      0.219,
      1.681 * f,
      0.073,
      0.28 * f,
      i
    );
  }
}
