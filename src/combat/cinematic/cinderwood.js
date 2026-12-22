import { PI, tau, cos, sin, min, max, sat, soft, gate, out, wave, fract, rand, spin, ok, empty, hypot } from './pen.js';
import {
  FIRE,
  IRON,
  GOLD,
  IVORY,
  SAINT,
  DUSK,
  STEEL,
  EDGE,
  FLAME,
  CHIP,
  MIST,
  GRAIN,
  SHINE,
  THREAD,
  RUSH,
  RIFT,
} from './strokes.js';
import { follow, drawIn, splitGround, spall, shed } from './motion.js';

// White Heart. Pulse along the curved neck, a pinch at the windpipe,
// combustion at the jaws. Keep the dual glints of the action unobstructed.
function whiteHeart(s, c, d, u, power = 1) {
  const m = c.pose.tip,
    n = d.rig.pt.neckBase ?? c.pose.spine;
  const h = c.pose.head;
  const k = gate(u, 0, 0.37) * power;
  if (k < 0.03) return;
  for (let j = -1; j <= 1; j += 2) {
    const chest = s.at(n, 0.52 * j, -0.28, 0);
    const jaw = s.at(h, 0.56 * j, -0.22, 0.31);
    const tip = s.at(m, 0.28 * j, 0.11, 0.2);
    const w = 0.3 + 0.26 * u;
    s.ribbon(
      chest,
      s.at(s.mix(n, h, 0.45), j * 0.72, 0.2),
      jaw,
      sat(u * 1.95),
      sat(u * 1.9 - 0.85),
      FIRE,
      FLAME,
      w,
      k * 1.42,
      s.count(4, 2),
      0.39,
      j
    );
    if (u > 0.35)
      s.bend(
        tip,
        s.at(jaw, j * 0.28, 0.25),
        jaw,
        u > 0.83 ? SAINT : IRON,
        FLAME,
        w * 0.87,
        k * (0.54 + u),
        s.count(3, 1),
        0.27,
        0.37,
        j
      );
    if (u > 0.5 && s.tick) {
      const a = s.at(tip, j * (0.8 + rand(j + c.i)), 0.6 * sin(13 * s.now), 1.5);
      s.bit(a, (tip.x - a.x) * 4, (tip.y - a.y) * 4, (tip.z - a.z) * 4, GOLD, "'", 0.24, -1);
    }
  }
}
// Wake only in the volume reached by a measured mouth sample. Width grows
// down the cone, then the trailing banks bend up with different buoyancy.
function jet(s, c, j, weight = 1) {
  if (!j.live || j.name !== 'breath' || j.age > 0.06) return;
  s.face(j.yaw);
  const p = j.p,
    k = min(1, j.c) * weight,
    reach = j.a,
    fall = sin(j.angle),
    spread = sin(j.b);
  const n = s.count(5, 2);
  for (let i = 0; i < n && s.left; i++) {
    const sign = i % 2 ? -1 : 1;
    const tau0 = fract(s.now * (1.94 + rand(11 + i) * 0.37) + i * 0.381966);
    const v = 0.06 + 0.94 * out(tau0 * 0.81);
    const len = reach * v;
    const l = max(0.32, len * spread) * (0.77 + 0.39 * rand(i + 3));
    const x = l * sign,
      y = max(0.23, p.y - fall * len) + 0.19 * l;
    const head = s.at(p, x, 0, len);
    head.y = y;
    const tail = s.at(p, x * 0.47, 0.18, len * 0.44);
    tail.y = max(0.29, p.y - fall * len * 0.44) + 0.1 * l;
    const mid = s.at(s.mix(head, tail, 0.42), x * 0.2, 0.25 * sin(i + 11 * s.now));
    const h = (0.27 + 0.73 * wave(tau0)) * k;
    const w = 0.32 + 0.39 * v;
    s.bend(head, mid, tail, i < 2 ? IRON : FIRE, FLAME, w, h * 1.56, s.count(3, 2), 0.56, 0.48, i);
    if (!s.left) break;
    // Each gas pocket tears at its top and rolls back into black soot.
    const up = 0.45 + v * (1.54 + 1.16 * rand(i));
    const roll = s.at(head, sign * 0.29, up, -0.6);
    const crown = s.at(head, sign * 0.47, up * 0.83, 0.68);
    s.bend(head, crown, roll, FIRE, FLAME, w * 1.23, h * 1.25, s.count(3, 2), 0.53, 0.29, i);
    if (s.low && s.left && i === 0) s.heat(crown, 1.21, 1.42 * h);
    if (!s.low && s.left) {
      if (i < 4 && s.left > 1) s.heat(crown, 1 + v * 0.51, 1.92 * h);
      s.line(roll, s.at(roll, sign * 0.49, 0.82, -0.69), DUSK, MIST, w, h * 0.85);
      if (i < 3) s.bit(head, s.x * 2.3 + sign * s.z, 3.5, -sign * s.x + s.z * 2.3, IRON, "'", 0.31, -3.7);
    }
  }
  if (s.left) {
    s.line(p, s.at(p, 0, -fall * reach * 0.32, reach * 0.32), SAINT, RUSH, 0.36, k * 1.93, 0.72, k * 0.47);
    if (s.left && !s.low) s.heat(p, 0.65, k * 0.95);
  }
}
function breath(s, c, d, e) {
  const j = e.jets.latest(),
    t = j.age;
  if (c.stage === 'windup') whiteHeart(s, c, d, c.charge);
  else if (t < 0.06 && j.live) jet(s, c, j);
  else if (t < 0.76 || (c.stage === 'recovery' && c.charge < 0.64)) {
    // Feed has stopped. Peel the last two lobes away from the mouth.
    const u = sat(t / 0.76),
      k = 1 - soft(u);
    if (k <= 0) return;
    s.face(j.yaw);
    for (let i = 0; i < s.count(10, 4); i++) {
      const v = (i + 0.4) / 10,
        side = i % 2 ? 1 : -1,
        r = (0.28 + 0.65 * v) * j.a;
      const p = s.at(j.p, side * sin(j.b) * r * 0.57, 0, r);
      p.y = max(0.35, j.p.y - r * sin(j.angle)) + u * (0.5 + rand(i) * 2);
      s.line(
        p,
        s.at(p, 0.4 * side, 0.33 + 0.82 * u, -u),
        u + rand(i) * 0.3 > 0.62 ? DUSK : FIRE,
        FLAME,
        0.67,
        k * 1.2,
        0.23,
        k * 0.21,
        i
      );
    }
  }
}
function stomp(s, c, d, e) {
  const t = c.after;
  if (t < 0) {
    // Weight transfers to the rear toes. A small outward slip of dirt
    // exposes that bend, without touching that established leg solution.
    for (let i = 0; i < 2; i++) {
      const p = i ? c.pose.foot : c.pose.other;
      const u = c.u,
        k = wave(u);
      const x = i ? 1 : -1;
      const q = s.flat(p, x * (0.12 + 0.36 * u), 0.08, -0.32 * u);
      s.line(q, s.at(q, x * 0.38, 0.09, -0.64), IVORY, GRAIN, 0.339, k * 0.87, 0.106, 0.09, i);
      if (k > 0.2 && s.left) s.line(p, s.at(q, x * 0.29, 0.17, -0.42), IRON, CHIP, 0.191, k * 1.08, 0.063, 0.19, i);
      if (k > 0.71) s.bit(q, x * s.z * 1.3 - s.x, 0.57, -x * s.x * 1.3 - s.z, DUSK, '7', 0.18, -6, true);
      const a = i ? c.pose.hand : c.pose.off;
      if (c.stage === 'active') s.line(a, s.at(a, 0, 1.26, -0.24), GOLD, THREAD, 0.18, 0.91);
    }
    return;
  }
  if (t > 0.75) return;
  const u = t / 0.75;
  for (let i = 0; i < 2; i++) {
    const q = i ? e.feet.latest(0) : e.feet.latest(1);
    const a = q.live && q.age < t + 0.09 && q.a ? q.p : i ? c.pin.hand : c.pin.off;
    const p = s.flat(a, 0, 0.09);
    const side = i ? 1 : -1,
      scale = 1 - gate(u, 0.26, 1);
    s.face(c.yaw2 + side * 0.66);
    // Heat in the crushed earth first. A short copper strike opens
    // away from each claw, skimming below the old ring of loose earth.
    const open = out(t / 0.38),
      alive = 1 - gate(t, 0.112, 0.433);
    if (alive > 0.03 && s.left) {
      const root = s.at(p, side * 0.35, 0.036, 0.16);
      const a = s.at(root, side * (-0.34 - 0.2 * open), 0.058, 0.57 + 2.22 * open);
      const b = s.at(root, side * (0.42 + 1.64 * open), 0.26 + 0.38 * open, 0.64 + 1.76 * open);
      const c = s.at(root, side * (1.23 + 1.75 * open), 0.09, 0.31 + 1.43 * open);
      s.bend(a, b, c, IRON, RUSH, 0.52 * alive + 0.14, 1.89 * alive, s.count(4, 2), 0.26, 0.28);
      if (s.left) s.line(a, p, FIRE, CHIP, 0.443, 1.63 * alive, 0.21, 0.5 * alive, i);
    }
    const n = s.count(3, 1);
    for (let j = 0; j < n && s.left; j++) {
      const r = rand(j + 7 * i),
        v = out(u * 2.26),
        k = 0.47 * r + 0.66;
      const x = side * (j * 0.42 - 0.51) * v,
        z = 4.07 * k * v;
      const lip = s.at(p, x, 0.06 + 0.22 * k * wave(u), z);
      s.bend(
        lip,
        s.at(p, x * 0.6, 0.095, z * 0.54),
        p,
        j % 2 ? DUSK : IVORY,
        GRAIN,
        0.36 + 0.15 * r,
        scale * 1.32,
        s.count(2, 1),
        0.27,
        0.28,
        j
      );
      if (!s.low && u < 0.63 && s.left)
        s.line(lip, s.at(lip, side * 0.46, 0.31 + r * 0.6, -0.55), DUSK, MIST, 0.55, scale * 1.17);
    }
    spall(s, p, t, IVORY, CHIP, s.count(7, 1), 7.45, 4.38, 1.27, 19, 0.57, 1.32, i);
    if (t < 0.15) s.bit(p, side * 4, 3, side * 1.6, IVORY, '7', 0.29, -23, true);
  }
}
function flameRing(s, c, d, e) {
  const p = c.pose.spine;
  if (c.stage === 'windup') {
    const u = c.charge;
    for (let i = 0; i < s.count(7, 3); i++) {
      const yaw = spin(i) + u * 1.04,
        sign = i % 2 ? 1 : -1;
      const a = s.polar(c.pose.base, yaw, 3.2 - u, 0.11),
        b = s.polar(p, yaw + 0.87, 1.21, 0.14);
      s.ribbon(
        a,
        s.polar(a, yaw + 1.27, 2.25, 0.8),
        b,
        u,
        min(1, max(0, u - 0.57)),
        FIRE,
        FLAME,
        0.41,
        u * 1.1,
        s.count(3, 2),
        0.28,
        i
      );
    }
    return;
  }
  let count = 0;
  for (const h of d.hazards.list) if (h.alive && h.attack === 'flameRing' && h.t >= h.impact && h.f < h.r1) count++;
  for (const h of d.hazards.list) {
    if (!h.alive || h.attack !== 'flameRing' || h.t < h.impact || h.f >= h.r1) continue;
    const n = max(1, Math.floor(s.count(12, 4) / max(1, count)));
    const age = h.t - h.impact;
    const u = sat(age * 0.8),
      scale = gate(age, 0, 0.13) * (1 - gate(h.f / h.r1, 0.76, 1));
    for (let i = 0; i < n && s.left; i++) {
      const a = (tau * (i + 0.118 * sin(i * 31.2))) / n + age * 0.17;
      const r = max(0, h.f - h.w * 0.34);
      const p = s.pt(h.x + sin(a) * r, 0.16, h.z + cos(a) * r);
      const b = 0.38 + 0.72 * rand(i + 103);
      const l = (1.07 + 0.91 * b + 0.37 * sin(17 * age + 4.11 * i)) * (1 - 0.28 * u);
      const k = s.polar(p, a + 0.52, -0.26, l * 0.79);
      const v = s.polar(p, a + 0.91, -0.5 - b * 0.41, l);
      s.bend(p, k, v, i % 3 ? FIRE : IRON, FLAME, 0.46, 1.34 * scale, 2, 0.36, 0.25, i);
      if (!s.low && s.left) s.line(v, s.polar(v, a - 0.64, -0.55, 0.31), DUSK, MIST, 0.37, 0.94 * scale);
      if (i % 3 === 0 && scale > 0.32) s.bit(v, sin(a) * 0.74, 2.75, cos(a) * 0.74, GOLD, "'", 0.38, -6);
    }
  }
}
function vortex(s, c, d) {
  const v = c.act?.v;
  if (!v) return;
  const p = s.pt(v.x, 0.15, v.z);
  if (v.mode === 'gone') return;
  if (v.mode === 'wait') {
    drawIn(s, p, c.charge, FIRE, GRAIN, 0.36, 2.4, s.count(12, 5), 0.94, v.spin);
    return;
  }
  if (v.mode === 'burst') {
    const n = s.count(12, 5),
      t = v.t;
    for (let i = 0; i < n; i++) {
      const a = spin(i) + v.spin,
        r = rand(i + 11);
      const rise = 1.3 + 1.76 * r;
      const top = s.polar(p, a, 1.54 + 2.48 * out(t * 3), rise * (1 - gate(t, 0.12, 0.57)));
      s.bend(
        top,
        s.polar(p, a + 0.62, 2.17, rise * 0.86),
        p,
        i % 2 ? IRON : FIRE,
        FLAME,
        0.51,
        1.27 * (1 - gate(t, 0.08, 0.52)),
        s.count(3, 2),
        0.38,
        0.24,
        i
      );
      if (i % 4 === 1 && t < 0.14) shed(s, top, FIRE, "'", 2.7, 3.5, i);
    }
    return;
  }
  const n = s.count(3, 2),
    m = s.count(10, 4);
  const open = 1 - 0.49 * v.gather;
  // Pull one copper filament along the windward edge. A broad gold
  // stroke used to erase the hero at the waist on each damage tick.
  const mix = wave(v.gather);
  const near = (1 - gate(hypot(s.p.position.x - v.x, s.p.position.z - v.z), 1.56, 3.7)) * (1 - v.gather);
  const height = v.up * (5.29 + 0.69 * sin(v.spin * 0.87) + 0.9 * v.gather);
  for (let i = 0; i < n; i++) {
    let prev;
    for (let j = 0; j <= m; j++) {
      const u = j / m,
        a = v.spin + (tau * i) / n - 4.45 * u;
      const r = open * (2.23 - 1.35 * wave(u) + 0.91 * u * u);
      const q = s.polar(p, a, r, u * height);
      q.x -= sin(v.yaw) * u * u * 0.97;
      q.z -= cos(v.yaw) * u * u * 0.97;
      if (prev && s.left) {
        const dip = near * (1 - gate(u, 0.49, 0.91));
        const trail = 0.89 + 0.11 * sin(j * 1.27 + v.spin * 2.2 + i);
        const h = (0.35 + 0.86 * wave(0.83 * u + 0.16)) * v.up * (1 - 0.28 * dip) * trail;
        const w = (0.25 + 0.32 * u) * (1 - 0.39 * dip);
        s.line(
          q,
          prev,
          i === 2 ? DUSK : i ? (u > 0.73 ? GOLD : IRON) : FIRE,
          i === 2 ? MIST : FLAME,
          w,
          1.31 * h,
          0.81 * w,
          1.48 * h,
          j + 31 * i
        );
        if (i < 2 && s.left && !s.low && j % 3 === 1) {
          const edge = s.polar(p, a - 0.26, r + 0.32, u * height + 0.29 + mix * 0.22);
          edge.x -= sin(v.yaw) * u * u * 0.97;
          edge.z -= cos(v.yaw) * u * u * 0.97;
          s.line(q, edge, i ? GOLD : IRON, THREAD, 0.21, 1.68 * h, 0.066, 0.47 * h, j + i);
        }
      }
      prev = q;
    }
  }
  // Carried wood keeps its own world orientation. Grit peels off the
  // tangent of the actual obstruction, with the flame below its center.
  for (const h of v.held)
    if (h.b && s.left) {
      const a = h.ang,
        piece = s.pt(v.x + cos(a) * h.r, h.y, v.z + sin(a) * h.r);
      s.line(piece, s.off(piece, 0.67 * sin(a), -0.3, -0.67 * cos(a)), IRON, THREAD, 0.23, v.up * 0.83);
      s.bit(piece, -sin(a) * 2, 0.88, cos(a) * 2, IVORY, '7', 0.24, -16, true);
    }
  if (v.up > 0.3 && prevPoint(v))
    s.bit(s.polar(p, v.spin, open, height * 0.78), 2 * sin(v.spin), 2.1, 2 * cos(v.spin), GOLD, "'", 0.36, -3.8);
}
const prevPoint = v => v.k > 0.12;
// A wing's wake leaves the leading finger where it actually was. The
// vortex widens behind the tip, then lifts. The two banks roll in opposite
// directions. Use time in the pose history rather than render-frame age.
function slipstream(s, c, d, k, dive) {
  if (k < 0.04 || !c.n) return;
  const key = c.name,
    hot = key === 'skyCataclysm',
    coal = key === 'skyFurnace',
    hunt = key === 'skyHunt';
  const tone = hot ? IRON : coal ? FIRE : hunt ? STEEL : IVORY;
  const life = dive ? 0.11 : hot ? 0.153 : 0.119;
  const n = s.count(dive ? 6 : 5, 2);
  for (let j = 0; j < 2 && s.left; j++) {
    const part = j ? 'second' : 'inner',
      side = j ? 1 : -1;
    const start = c.pose[part];
    const w = d.rig.pt.wings[j];
    const h = (hot ? 1.61 : 1.31) * k;
    const r = dive ? 0.362 : hot ? 0.29 : 0.237;
    // Stay outside the moving sail. An unbroken edge from shoulder to
    // wake drew a rigid V when the hand changed direction.
    const bend = s.at(s.mix(start, w.knuckles[0], 0.22), 0.18 * side, 0.34, -0.27);
    const seam = s.mix(start, w.knuckles[0], 0.284);
    if (s.left) s.bend(start, bend, seam, hot ? GOLD : tone, THREAD, r * 0.76, h * 0.77, s.count(3, 1), 0.19, 0.09, j);
    // A single secondary filament circles the main trail. No horizontal
    // rings over the target and no invented points ahead of the wing.
    let p = start,
      second = start,
      x = 0,
      last = 0,
      prior = 1;
    for (let i = 1; i <= n && s.left; i++) {
      const u = i / n,
        age = u * life;
      while (x + 1 < c.n && s.now - c.past[x].at < age) x++;
      const older = c.past[x],
        young = x ? c.past[x - 1] : null;
      if (older.move !== key) break;
      const t0 = young ? s.now - young.at : 0;
      const q = s.mix(young ? young[part] : start, older[part], sat((age - t0) / max(0.0001, s.now - older.at - t0)));
      if (p.distanceToSquared(q) > 34 || start.distanceToSquared(q) > 45) break;
      const roll = 5.41 * u + j * 0.34;
      const b = s.at(
        q,
        side * (0.2 + cos(roll) * 0.71) * u,
        u * (0.72 + 0.74 * sin(roll) + (dive ? 1.26 : 0)),
        -u * (dive ? 1.23 : 2.23)
      );
      const v = 1 - u * 0.95;
      const fade = 1 - gate(start.distanceToSquared(b), 4, 42) * 0.95;
      s.line(
        p,
        b,
        tone,
        hot || coal ? FLAME : RUSH,
        r * (1 - 0.78 * last),
        prior * h * (1 - 0.87 * last),
        r * (1 - 0.78 * u),
        h * (1 - 0.87 * u) * fade,
        j + i
      );
      if (!s.low && s.left) {
        const m = s.at(b, side * 0.85 * sin(roll) * u, 0.74 * (cos(roll) - 0.15) * u, -u * 0.43);
        s.line(
          second,
          m,
          hot || coal ? GOLD : IVORY,
          THREAD,
          0.16 + 0.051 * v,
          prior * h * (0.62 - 0.49 * last),
          0.108,
          h * v * 0.66 * fade,
          i
        );
        second = m;
        if (i === 3 && hot) s.bit(b, -s.x * 3, 2.41, -s.z * 3, IRON, "'", 0.28, -8);
      }
      p = b;
      last = u;
      prior = fade;
      if (s.now - older.at < age) break;
    }
  }
}
// Use the live origin and pitch of the narrow falling stream. This is a
// slant length, not the horizontal reach of a ground cone. The vapour
// touches down at the very point that the strip is burning this tick.
function fallingFire(s, c, j, hot, coal) {
  if (!j.live || j.age > 0.057 || !s.left) return;
  const k = 1 - gate(j.age, 0.025, 0.057);
  s.face(j.yaw);
  const p = j.p,
    reach = j.a * cos(j.angle),
    fall = j.a * sin(j.angle);
  const end = s.at(p, 0, -fall, reach);
  const flare = hot ? 0.61 : coal ? 0.53 : 0.44;
  const n = s.count(4, 2);
  for (let i = 0; i < n && s.left; i++) {
    const side = i % 2 ? 1 : -1;
    const a = fract(s.now * 2.9 + 0.25 * i + 0.19 * i * i);
    const t = 0.39 + 0.61 * a,
      drift = side * (0.31 + 1.02 * t);
    const b = s.at(s.mix(p, end, t), drift * (0.74 + 0.28 * sin(11 * a)), 0.095, 0);
    const mid = s.at(s.mix(p, b, 0.53), drift * -0.18, 0.18 + side * 0.47 * wave(a), 0.63);
    const from = s.mix(p, b, max(0, t - 0.79));
    const light = (0.77 + 0.64 * wave(a)) * k;
    s.bend(
      from,
      mid,
      b,
      i > 1 ? FIRE : i ? IRON : GOLD,
      i === 0 ? RUSH : FLAME,
      flare * 0.64,
      light,
      s.count(3, 1),
      1.31,
      0.67,
      i
    );
    if (i < 2 && s.left) {
      const foot = s.at(end, side * 0.61, 0.21);
      const curl = s.at(end, side * (1.38 + 0.41 * wave(a)), 0.78 + 0.89 * a, -0.57);
      s.bend(
        foot,
        s.at(foot, side * 1.13, 1.53, 0.39),
        curl,
        hot ? IRON : FIRE,
        FLAME,
        flare * 1.1,
        1.31 * k,
        s.count(3, 1),
        0.57,
        0.35,
        i
      );
    }
  }
}
// The chin contracts on the actual next warning, the flare opens on
// the real spit. The shell path itself is drawn from the flight pool.
function bellowsInFlight(s, c, d, hot, coal) {
  const a = c.act,
    stage = a.seg ?? a,
    shot = stage.shot;
  const mark = stage.aimed > shot ? d.hazards.get(stage.rings[shot]) : null;
  const charge = mark ? sat(mark.t / max(0.001, mark.impact - 0.75)) : 0;
  const k = a.recoil,
    open = out(1 - k);
  if (!mark && k <= 0) return;
  const root = c.pose.tip;
  const base = d.rig.pt.neckBase ?? c.pose.spine;
  const u = gate(charge, 0, 0.82),
    h = max(u, k);
  if (h < 0.03) return;
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const fang = s.at(root, j * 0.39, 0.23, 0.15);
    if (mark && s.left) {
      const shoulder = s.at(base, j * (coal || hot ? 2.11 : 1.47), 0.23, -0.23);
      const mid = s.at(c.pose.head, j * 1.34, 0.39, 0.26);
      s.ribbon(
        shoulder,
        mid,
        fang,
        out(charge),
        sat(charge * 1.43 - 0.53),
        coal ? FIRE : IRON,
        FLAME,
        0.48,
        h * 1.79,
        s.count(5, 2),
        0.28,
        j
      );
      if (s.left && !s.low)
        s.bend(fang, s.at(mid, 0.42 * j, 0.4, 0.03), shoulder, GOLD, THREAD, 0.135, h * 1.37, 3, 0.41, 0.31, j);
    }
    if (k > 0 && s.left) {
      const r = 0.39 + (hot ? 2.94 : coal ? 2.47 : 2.14) * open;
      const b = s.at(root, j * r, 0.41 + 0.78 * open, 1.31 - 0.93 * open);
      const mid = s.at(root, j * r * 0.62, -0.64, 1.59 * open + 0.52);
      s.bend(fang, mid, b, hot ? GOLD : IRON, FLAME, 0.61, k * 1.96, s.count(5, 2), 0.37, 0.38, j);
      if (!s.low && s.left) {
        s.line(b, s.at(b, 0.46 * j, 0.18, -0.81), FIRE, THREAD, 0.231, k * 1.41, 0.086, 0.27 * k, j);
        s.bit(b, j * 3, 0.97, -2, IRON, "'", 0.26, -5);
      }
    }
  }
  if (s.left) s.dot(root, SAINT, 0.38 + 0.31 * h, h * 2.04, SHINE);
  if (s.left) s.heat(root, 0.93, 1.54 * h);
}
function airfall(s, c, e, hot, coal) {
  const q = e.leaps.latest();
  if (!q.live || !q.located || q.move !== c.name || q.age > 0.71) return;
  const t = q.age,
    weight = 1 - gate(t, 0.092, 0.684);
  if (weight < 0.03) return;
  const p = s.flat(q.p),
    range = 7.5;
  s.face(q.yaw);
  // The bent wing comes down across the centre of the crash. Shape the
  // visible crest at the edge of the real 7.5 m disc, beneath the wing,
  // then let the pressure lose height. No second damage ring.
  if (!coal && !hot) {
    // Hunting flight. A sharp current runs out in two spreading fans.
    const n = s.count(4, 2);
    for (let j = 0; j < n && s.left; j++)
      for (let side = -1; side <= 1 && s.left; side += 2) {
        const u = out((t + 0.027 - 0.027 * j) / 0.213),
          f = wave(sat((t + 0.013 - 0.019 * j) / 0.475));
        const w = 1 - gate(t, 0.083, 0.43 + 0.038 * j);
        const angle = q.yaw + side * (0.63 + (s.low ? 1.49 : 0.53) * j);
        const start = s.polar(p, angle - 0.18 * side, 2.1 * u + 0.5, 0.11);
        const root = s.polar(p, angle - 0.33 * side, range * u * 0.91, 0.31 + 0.41 * f);
        const lip = s.polar(p, angle, range * u, 0.53 + f * (4.17 - 0.43 * j));
        const bent = s.polar(root, angle + 0.18 * side, 0.53, 0.96 * f);
        s.bend(
          lip,
          bent,
          start,
          j % 2 ? IVORY : STEEL,
          EDGE,
          0.54,
          (1.83 - 0.12 * j) * w * u,
          s.count(3, 2),
          0.34,
          0.43,
          j
        );
        if (!s.low && s.left)
          s.line(
            lip,
            s.polar(lip, angle + 0.54 * side, 0.71 * f, 1.11 * f),
            IVORY,
            RUSH,
            0.24,
            w * 1.78,
            0.04,
            0.21 * w,
            j
          );
        if (f > 0.47 && t < 0.24) s.bit(lip, 2 * sin(angle), 3.24, 2 * cos(angle), STEEL, "'", 0.19, -17);
      }
    if (s.left) spall(s, p, t, IVORY, CHIP, s.count(9, 2), 13.24, 9.1, 2.4, 22, 0.49, 1.34);
    return;
  }
  // Furnace. Stagger the spalling material, send it up from the lip
  // where the paws met the earth. The core stays below the strike.
  if (coal) {
    const n = s.count(8, 4);
    for (let j = 0; j < n && s.left; j++) {
      const a = q.yaw + (tau * (j + 0.53 + 0.17 * rand(j + 4))) / n;
      const f = rand(j + 23),
        v = sat((t + 0.014 - 0.082 * f) / (0.421 + 0.24 * f));
      const u = out(v * 1.47),
        h = 4 * v * (1 - v),
        fade = (1 - gate(v, 0.53, 1)) * gate(v, 0, 0.19);
      if (fade < 0.04) continue;
      const reach = range * (0.81 + 0.185 * f) * u;
      const foot = s.polar(p, a, reach * 0.74, 0.23);
      const mid = s.polar(p, a - 0.24, reach, 0.53 + 1.32 * h);
      const lava = s.polar(p, a, reach, 0.24 + h * (3.24 + 2.12 * f));
      const top = s.polar(lava, a + 0.23, 0.37, 0.84 * h);
      s.bend(lava, mid, foot, FIRE, FLAME, 0.73, 1.77 * fade, s.count(3, 1), 0.6, 0.56, j);
      if (s.left) s.line(top, lava, j % 3 ? IRON : GOLD, CHIP, 0.431, 1.69 * fade, 0.55, 1.88 * fade, j);
      if (!s.low && s.left)
        s.line(top, s.polar(top, a - 0.71, 0.83, 0.48 * h), IRON, THREAD, 0.211, 1.67 * fade, 0.05, 0.2 * fade, j);
      if (h > 0.62) s.bit(top, sin(a) * 2, 3.51, cos(a) * 2, IRON, "'", 0.31, -22);
    }
    return;
  }
  // Cataclysm. One shearing wall of molten stone. Its tongues lift
  // around the direction of travel as they rise, exposing black breaks.
  const n = s.count(10, 5);
  for (let j = 0; j < n && s.left; j++) {
    const f = rand(j + 4),
      a = q.yaw + (tau * (j + 0.39 + 0.13 * f)) / n;
    const k = out((t + 0.035 - 0.047 * f) / 0.265);
    if (k < 0.023) continue;
    const h = wave(sat((t + 0.023 - 0.039 * f) / (0.566 + 0.16 * f)));
    const r = range * (0.841 + 0.154 * f) * k;
    const base = s.polar(p, a - 0.17, r * (0.62 + 0.24 * k), 0.17);
    const wind = s.polar(p, a - 0.39, r * (1.08 + 0.1 * f), 1.46 * h + 0.68);
    const lip = s.polar(p, a + 0.21 * (h - 0.19), r, (4.16 + 3.11 * f) * h + 0.78);
    const fire = h * 1.56 + 0.43 * weight;
    s.bend(lip, wind, base, j % 3 ? FIRE : IRON, FLAME, 0.701, fire, s.count(2, 1), 1.21, 0.74, j);
    if (s.left) {
      const crest = s.polar(lip, a + 0.93, 0.48 + 1.06 * h, 0.86 * h);
      s.line(crest, lip, j % 2 ? SAINT : GOLD, RUSH, 0.21, fire * 0.79, 0.526, fire, j);
    }
    if (!s.low && s.left) {
      const b = s.q(lip, wind, base, 0.53);
      s.line(b, s.polar(lip, a - 0.96, 1.16, h * (0.66 + f)), IRON, FLAME, 0.49, h * 1.78, 0.138, h * 0.62, j);
    }
    if (t < 0.41 && h > 0.38) s.bit(lip, 3 * sin(a), 3.66 + f * 3, 3 * cos(a), GOLD, "'", 0.41, -22);
  }
}
function flight(s, c, d, e) {
  const a = c.act;
  if (!a) return;
  const stage = a.phase,
    p = c.pose,
    key = c.name,
    u = a.k;
  const hot = key === 'skyCataclysm',
    coal = key === 'skyFurnace',
    hunt = key === 'skyHunt';
  if (stage === 'windup') {
    whiteHeart(s, c, d, u, hot ? 1.2 : 1);
    return;
  }
  if (stage === 'recovery') {
    if (hot || coal || hunt) airfall(s, c, e, hot, coal);
    else {
      const q = e.leaps.latest();
      if (q.live && q.move === key && q.age < 0.52) {
        const k = q.age / 0.52,
          fade = 1 - gate(k, 0.28, 1);
        for (let i = -1; i <= 1 && s.left; i += 2) {
          const m = s.flat(q.p, 0.78 * i, 0.14);
          const v = s.at(m, i * 4.74 * out(k), 0.21 + 0.69 * wave(k), -1.15);
          s.bend(
            m,
            s.at(m, i * 3, 0.74 * wave(k), 0.79),
            v,
            IVORY,
            GRAIN,
            0.41,
            1.26 * fade,
            s.count(5, 2),
            0.64,
            0.24,
            i
          );
          if (s.left) s.line(v, s.at(v, 0.46 * i, 0.53, -1.31), DUSK, MIST, 0.56, 0.84 * fade);
        }
      } else if (!a.landed) slipstream(s, c, d, 1 - gate(u, 0, 0.73), false);
    }
    return;
  }
  if (stage === 'barrage') {
    bellowsInFlight(s, c, d, hot, coal);
    return;
  }
  if (stage === 'hover') {
    const k = gate(u, 0.04, 0.79);
    for (let j = 0; j < 2 && s.left; j++) {
      const b = j ? p.wing : p.left,
        v = j ? 1 : -1;
      const arm = j ? p.hand : p.off;
      const k0 = s.at(s.mix(b, arm, 0.5), v * 1.14, -0.85, 0.84);
      s.ribbon(
        b,
        k0,
        arm,
        out(u),
        sat(u - 0.31),
        hunt ? IVORY : hot ? IRON : FIRE,
        hunt ? THREAD : FLAME,
        0.37,
        k * 1.62,
        s.count(5, 2),
        0.36,
        j
      );
      if (s.left)
        s.line(arm, s.at(arm, 0.32 * v, 0.42, -1.3 * k), hot ? GOLD : IVORY, RUSH, 0.34, k * 1.79, 0.05, 0.12, j);
    }
    return;
  }
  const dive = stage === 'dive',
    pass = stage === 'pass',
    turn = stage === 'wheel' || stage === 'swoop';
  const lift = stage === 'takeoff' || stage === 'rise';
  const k = dive
    ? 0.59 + 0.68 * gate(u, 0, 0.65)
    : pass
      ? 1
      : turn
        ? 0.87 + 0.19 * wave(u)
        : lift
          ? gate(u, 0.03, 0.57)
          : 0;
  slipstream(s, c, d, k, dive);
  if (pass) fallingFire(s, c, e.jets.latest(), hot, coal);
  if (dive || turn || lift) {
    const gain = dive ? k : k * (turn ? 0.54 + 0.46 * wave(u) : wave(u));
    for (let j = 0; j < 2 && s.left; j++) {
      const p0 = dive ? (j ? p.hand : p.off) : j ? p.wing : p.left;
      const m = j ? 1 : -1;
      const mid = s.at(p0, m * 0.63, dive ? 1.42 : 1.09, -1.57);
      const far = s.at(p0, m * (dive ? 1.27 : 1.14), dive ? 4.18 : 1.11, -(dive ? 3.06 : 2.74) * k);
      const color = hunt ? IVORY : hot ? GOLD : coal ? IRON : STEEL;
      s.bend(
        p0,
        mid,
        far,
        color,
        hot || coal ? FLAME : RUSH,
        dive ? 0.487 : 0.29,
        gain * 1.54,
        s.count(4, 1),
        0.21,
        0.13,
        j
      );
      if (dive && s.left) {
        s.line(p0, s.at(mid, m * 0.33, 0.12, 0.37), IVORY, RUSH, 0.217, gain * 1.61);
        if (hot && !s.low && s.left)
          s.bend(
            p0,
            s.at(far, -m * 0.29, 1.13, -0.61),
            s.at(far, m * 0.59, -0.63, -1.45),
            FIRE,
            FLAME,
            0.45,
            gain * 1.48,
            3,
            0.21,
            0.34,
            j
          );
      }
    }
  }
}
function cataclysm(s, c, d, e) {
  const t = c.after,
    i = c.i,
    b = c.beat;
  if (!b || t > 0.63) return;
  const kind = c.act?.hits?.[b.hit]?.spec?.kind;
  const wi = c.act?.hits?.[b.hit]?.wi ?? b.wi;
  const arm = wi ? 'hand' : 'off';
  const end = kind === 'wingSlam' || c.last;
  if (!c.act && !c.hasPin) return;
  if (kind === 'bite' || kind === 'fireSnap') {
    if (c.form) whiteHeart(s, c, d, c.u, kind === 'bite' ? 0.79 : 1.12);
    else if (kind === 'bite') {
      const p = c.pin.tip;
      spall(s, p, t, SAINT, CHIP, s.count(13, 5), 6.2, 2.8, 1.6, 19, 0.29, 1.3);
      follow(s, c, 'tip', IRON, RUSH, 0.47, 1.38 * (1 - gate(t, 0.05, 0.17)), 0.14);
    } else jet(s, c, e.jets.latest());
    return;
  }
  if (kind === 'tailWhip') {
    const tail = d.rig.tail,
      m = tail.p;
    for (let j = 0; j < s.count(7, 4); j++) {
      const z = tail.n - j;
      if (z < 1) break;
      const k = 1 - j * 0.085;
      s.line(
        m[z],
        m[z - 1],
        j < 2 ? SAINT : FIRE,
        FLAME,
        0.26 + 0.32 * k,
        k * (0.49 + wave(c.u)) * (1 - gate(t, 0.045, 0.36)),
        0.25,
        0.2,
        j
      );
      if (t > -0.18 && t < 0.095) shed(s, m[z], IRON, "'", 2.24, 2.7, j);
    }
    return;
  }
  if (end) {
    wingfall(s, c, d, e);
    return;
  }
  const wing = kind === 'wingSweep';
  const point = wing ? (wi ? 'wing' : 'left') : arm;
  const p = c.pose[point],
    gain = gate(t, -0.28, -0.035) * (1 - gate(t, 0.08, 0.36));
  if (t < -0.16) {
    // A row of coals along the working wrist, travelling out toward its toes.
    const tip = s.at(p, 0, 0.07, 0.47);
    s.line(p, tip, IRON, FLAME, 0.47, c.u * 1.22, 0.23, 0.21);
    return;
  }
  follow(s, c, point, IRON, FLAME, wing ? 0.54 : 0.35, 1.44 * gain, 0.2, 0.24, 7, 0, 6.2);
  if (!s.low) {
    follow(s, c, point, SAINT, THREAD, 0.18, gain, 0.21, 0.18, 7, 0.4, 6.2);
    follow(s, c, point, FIRE, FLAME, 0.36, gain * 0.84, 0.24, 0.3, 6, -0.47, 6.2);
  }
  if (t >= 0) {
    s.face(c.yaw2 + (wi ? -0.8 : 0.8));
    spall(s, c.pin[point], t, IRON, CHIP, s.count(13, 5), wing ? 9 : 6.12, 4.15, 1.01, 18, 0.37, 1.24, i);
    if (t < 0.14) shed(s, p, FIRE, "'", 2.74, 4.2, i + t);
  }
}
// A wing strike lands *between* the sails at the point locked by the
// attack. Follow the shoulder and wrist up to the downbeat, then split
// the pressure along that floor. A parried hit never creates a new point.
export function wingfall(s, c, d, e) {
  const evt = e.notes.latest(),
    entry = c.act?.hits?.[c.beat?.hit];
  const hammer = c.name === 'skyHammer',
    shale = c.name === 'cataclysm',
    tone = hammer ? IVORY : shale ? IRON : FIRE;
  const strike =
    evt.live && evt.located && evt.name === 'wingSlam' && evt.move === c.name && evt.age < 0.65 && evt.age <= c.age;
  if (!strike) {
    if (!entry || entry.done || c.feint) return;
    const u = gate(c.u, 0.19, 0.93),
      v = gate(c.after, -0.41, -0.025);
    const k = (0.16 + 0.88 * u) * (0.68 + 0.51 * v);
    const w = d.rig.pt.wings;
    for (let i = 0; i < 2 && s.left; i++) {
      const j = i ? -1 : 1,
        p = w[i],
        source = p.wrist;
      const q = s.at(s.mix(c.pose.spine, source, 0.54), j * 1.89, 0.68 - 0.26 * v, 1.67);
      const tip = p.knuckles[1];
      const x = s.mix(c.pose.spine, source, 0.35 + 0.65 * u);
      s.bend(x, q, c.pose.spine, tone, THREAD, 0.27, k, s.count(4, 1), 0.21, 0.26, i);
      // Two seams in the windward edge. Never cut across the face.
      const n = s.count(3, 1);
      for (let z = 0; z < n && s.left; z++) {
        const m = s.low ? 1 : z,
          pt = p.tips[m],
          inside = p.knuckles[m];
        const root = s.mix(source, inside, 0.31 + 0.58 * u);
        const tail = s.mix(inside, pt, 0.38 + 0.61 * gate(c.u, 0.54, 0.92));
        const span = s.at(p.mids[m], j * 0.17, 0.53, -1.1 * v);
        s.bend(
          root,
          span,
          tail,
          m === 1 ? IRON : tone,
          hammer ? THREAD : FLAME,
          0.327 + m * 0.045,
          k * (1.49 - m * 0.09),
          s.count(4, 2),
          0.18,
          0.68,
          z
        );
      }
      if (v > 0.17 && s.left) {
        const back = s.at(tip, 0.33 * j, 0.61, -2.16 * v);
        s.line(tip, back, shale ? IVORY : tone, RUSH, 0.362, 1.43 * v, 0.17, 0.21);
      }
    }
    return;
  }
  const t = evt.age,
    point = evt.p,
    yaw = evt.yaw;
  const k = 1 - gate(t, 0.071, hammer ? 0.44 : 0.59),
    impact = out((t + 0.017) / 0.289);
  const r = min(6.7, entry?.spec?.radius ?? 5.48);
  if (k < 0.035) return;
  // Use the same locked point for both halves. A gust rolls *outward*,
  // leaving a gap over the fallen hero and the original fired embers.
  s.face(yaw);
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const rail = s.flat(point, 0.34 * j, 0.143, -0.22);
    if (hammer) {
      // A loaded hammer drives a thin sheet of air along the ground. Start
      // the second sheet half a step late. Let the curled ends lift dirt.
      const n = s.count(2, 1);
      for (let i = 0; i < n && s.left; i++) {
        const u = out((t + 0.024 - 0.059 * i) / 0.26);
        if (!u) break;
        const reach = r * u * (1 - 0.21 * i),
          lift = wave(u * 0.72);
        const mid = s.flat(point, j * reach * 0.64, 0.18 + lift * (0.69 + 0.48 * i), reach * 0.51);
        const tip = s.flat(point, j * reach, 0.22 + lift * (2.33 - i), -reach * 0.29);
        s.bend(
          rail,
          mid,
          tip,
          i ? IRON : IVORY,
          i ? THREAD : EDGE,
          0.53 - i * 0.17,
          k * (1.83 - 0.41 * i),
          s.count(i ? 4 : 6, 3),
          0.27,
          0.47,
          j + i
        );
        if (!i && s.left) {
          const b = s.q(rail, mid, tip, 0.58);
          s.line(b, s.at(tip, 0.75 * j, 0.59, -0.4), STEEL, RUSH, 0.221, k * 1.31, 0.047, 0.17);
        }
      }
    } else if (shale) {
      // Cataclysm. Lift a crest of incandescent shale with the leading
      // edge. Individual flakes break away with different masses.
      const n = s.count(6, 4);
      const bed = out((t + 0.018) / 0.346);
      const edge = s.flat(point, j * 0.43 * r * bed, 0.11, 0.46 * r * bed);
      const back = s.flat(point, j * r * bed, 0.13, -0.98 * r * bed);
      s.line(edge, back, FIRE, GRAIN, 0.492, 1.29 * k, 0.347, 0.87 * k, j);
      for (let i = 0; i < n && s.left; i++) {
        const index = s.low ? (i === 0 ? 0 : i === 3 ? 5 : i * 3 - 2) : i;
        const v = index / 5,
          l = rand(index + 14 * j),
          a = t - 0.037 * v;
        if (a < 0) break;
        // Different angles and launch weights. The outermost ember goes
        // flat along the ground and falls back before the upright ones.
        const u = out((a + 0.021) / 0.346),
          x = (0.43 + 0.57 * v) * r * j,
          z = (0.46 - 1.44 * v) * r;
        const land = s.flat(point, x * (0.24 + 0.76 * u), 0.16, z * u);
        const speed = index === 1 ? 18.14 : index === 4 ? 14.2 : 9.1 + 6.4 * l;
        const rise = max(0, speed * a - 26.72 * a * a);
        const tip = s.at(land, j * (0.43 + v) * rise, rise, (0.51 - v * 1.51) * rise);
        const h = k * (1.84 + 0.41 * l),
          w = 0.58 + l * 0.276;
        const join = s.mix(land, tip, 0.67);
        if (s.low) {
          s.line(land, tip, index % 2 ? IRON : FIRE, RIFT, w, h, 0.18, h * 0.48, index);
          continue;
        }
        s.line(land, join, index % 2 ? IRON : FIRE, RIFT, w, h, 0.49 * w, h * 0.79, index);
        if (s.left) s.line(join, tip, l > 0.54 ? GOLD : IRON, CHIP, 0.441, h * 0.88, 0.137, h * 0.43, index);
        if (s.left) {
          const burst = s.at(tip, j * 0.43, 0.64 * l, -0.57 * rise);
          s.line(tip, burst, IRON, CHIP, 0.194, h * 0.74, 0.052, 0.18 * k, i);
        }
      }
    } else {
      // Furnace Maw. The breath already owns the middle lane. Roll the
      // last two banks of it back toward the points of the burning wings.
      const coil = gate(t, 0.022, 0.372),
        h = wave(0.92 * gate(t, -0.029, 0.43));
      const mid = s.flat(point, r * 0.58 * impact * j, 0.23 + h * 0.71, r * 0.65 * impact);
      const ridge = s.flat(point, r * impact * j, 0.22 + 2.11 * h, -0.12 * r * impact);
      const crest = s.at(ridge, j * (0.84 - 1.92 * coil), 1.92 * h, -0.57 - 1.32 * coil);
      s.bend(rail, mid, ridge, IRON, FLAME, 0.64, k * 2.09, s.count(6, 2), 0.82, 0.88);
      if (s.left)
        s.bend(
          ridge,
          s.at(ridge, 1.41 * j, 1.17 * h, -0.41),
          crest,
          FIRE,
          FLAME,
          0.71,
          k * 1.84,
          s.count(5, 2),
          0.15,
          0.26
        );
      if (!s.low && s.left)
        s.bend(
          s.q(rail, mid, ridge, 0.65),
          s.at(ridge, 0.63 * j, 0.47, -0.33),
          crest,
          GOLD,
          THREAD,
          0.244,
          1.46 * k,
          4,
          0.32,
          0.57
        );
    }
  }
  if (s.left)
    spall(
      s,
      point,
      t,
      hammer ? IRON : shale ? GOLD : FIRE,
      CHIP,
      s.count(shale ? 2 : 14, 2),
      shale ? 13.26 : 10.58,
      hammer ? 5.47 : 7.17,
      2.01,
      23,
      0.49,
      1.79
    );
}
export { flight, whiteHeart, jet, cataclysm };
export const cinderwood = { cataclysm, skyCataclysm: flight, firestorm: vortex, stomp, flameRing, breath };
