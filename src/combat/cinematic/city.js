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

import { CONTACT, CARRY } from './strokes.js';
import { exposed, filings, metal } from './sunstrike.js';

function joint(s, p, x, y, z) {
  if ((p.kind === 'towerTop' || p.kind === 'statueArm' || p.kind === 'lamp') && p.body?.matrixWorld)
    return s.pt(x, y, z).applyMatrix4(p.body.matrixWorld);
  const offset = p.pivot?.position,
    q = p.pivot?.quaternion;
  const a = s.pt(x, y, z);
  if (q) a.applyQuaternion(q);
  a.x += p.x + (offset?.x ?? 0);
  a.y += (p.y0 ?? 0) + (offset?.y ?? 0);
  a.z += p.z + (offset?.z ?? 0);
  return a;
}
// The tower's four real edges, followed from the sheared floor to
// the projecting cornice. Window light rises on the lift, travels
// down in a darkening wave under the lock and strips off on descent.
function parapet(s, c, d, b, hue) {
  const tear = c.i === 0,
    free = b.state === 4;
  const side = abs(b.x) > 18,
    rx = side ? 3.76 : 4.23,
    rz = side ? 4.23 : 3.76;
  const snap = tear ? gate(c.u, 0.384, 0.615) : 1;
  if (snap < 0.01) return;
  const v = tear ? 0 : sat(c.u),
    fall = free ? sat(b.t / max(0.1, b.T)) : 0;
  const travel = gate(v, 0.087, 0.49),
    lock = gate(v, 0.56, 0.756);
  const load = tear ? 1 - gate(c.u, 0.72, 1) : 0;
  const cut = snap * (0.66 + 0.4 * load + 0.26 * lock + 0.29 * fall);
  // The wet ground catches the exterior of the actual warning.
  // Phase the reflection around its edge without drawing another ring.
  if (!tear && validNumber(c.beat?._tx + c.beat?._tz)) {
    const origin = s.pt(c.beat._tx, 0.113, c.beat._tz);
    const R = d.T?.sky?.r ?? 5.5;
    const n = s.count(8, 4),
      lift = gate(v, 0.26, 0.57),
      h = (0.79 + 0.27 * lock) * lift;
    for (let i = 0; i < n && s.left && h > 0.046; i++) {
      const a = (i % 2) * PI + (i >> 1) * 1.239 + 0.761 - 0.52 * travel;
      const p = s.polar(origin, a, R);
      const w = 0.5 + 0.5 * rand(i + 9);
      const first = s.polar(origin, a - 0.08 - 0.07 * w, R);
      s.line(
        p,
        first,
        i % 4 === 3 ? hue : STEEL,
        i < 4 ? EDGE : CHIP,
        0.182 + 0.051 * w,
        h * (1.23 + 0.48 * w),
        0.071,
        0.33 * h,
        i
      );
      if (!s.low && s.left && i < 2) {
        const trail = s.polar(origin, a + 0.022, R - 0.34 - 0.83 * fall);
        const top = s.off(trail, 0.06, (0.27 + 0.99 * lock) * w * (1 - fall), 0.046);
        s.line(trail, top, IVORY, GRAIN, 0.144, 1.23 * h, 0.051, 0.381 * h, i);
      }
    }
  }
  const height = gate(c.u, 0.409, 0.824);
  const strip = tear ? 0.027 + 0.348 * height : 0.368 + 0.46 * travel - 0.696 * lock;
  const bloom = free ? 0.42 + 0.73 * fall : 0;
  for (let i = 0; i < 4 && s.left; i++) {
    const x = i === 0 || i === 3 ? -1 : 1,
      z = i < 2 ? 1 : -1;
    const ex = rx * x,
      ez = rz * z;
    const root = joint(s, b, ex + 0.078 * x, 0.058, ez + 0.078 * z);
    const jointY = 0.38 + 5.82 * strip;
    const mid = joint(s, b, ex + 0.08 * x, jointY, ez + 0.08 * z);
    const roof = joint(s, b, ex + 0.22 * x, 7.24, ez + 0.22 * z);
    if (free) {
      const tail = s.off(roof, 0.171 * x, bloom * (1.04 + 2.17 * rand(i)), 0.171 * z);
      s.line(root, tail, STEEL, CARRY + RUSH, 0.348, 2.14 * cut, 0.091, 0.228 * cut, i);
    } else {
      const end = joint(s, b, ex + 0.08 * x, 1.26 + 3.21 * (load + lock) + 2.16 * travel, ez + 0.08 * z);
      s.line(root, end, IVORY, CARRY + CONTACT, 0.314, 2.13 * cut, 0.123, 0.458 * cut, i);
    }
    if (!s.low && s.left) {
      const peak = s.off(mid, 0, 1.4 + 0.73 * rand(i + 6), 0);
      s.line(mid, peak, STEEL, CARRY + CONTACT, 0.207, 1.57 * cut, 0.089, 0.12 * cut, i);
      if (s.left)
        s.line(
          roof,
          s.off(roof, i % 2 ? 0 : -x * rx * 0.831, 0, i % 2 ? -z * rz * 0.831 : 0),
          STEEL,
          CARRY + CONTACT,
          0.181,
          1.68 * cut,
          0.057,
          0.124 * cut,
          i
        );
    }
  }
  // Rip a light seam along each face. Short panes snap out of the
  // same seam and become shutter streaks when the weight releases.
  for (let j = 0; j < s.count(16, tear ? 4 : 2) && s.left; j++) {
    const i = s.low && !tear ? j * 2 : j % 4,
      f = j >> 2;
    const x = i === 0 || i === 3 ? -1 : 1,
      z = i < 2 ? 1 : -1;
    const dx = i % 2 ? 0 : -x * rx,
      dz = i % 2 ? -z * rz : 0;
    const l = f === 0 ? 0.013 : f === 1 ? 0.113 : f === 2 ? 1.38 - 0.54 * strip : 0.53;
    const w = f === 0 ? 1.52 : f === 1 ? 0.85 : 0.31 + 0.37 * rand(j + 14);
    const y = f === 0 ? 0.029 : f === 3 ? 1.21 : floor(0.51 + strip * 4) * 1.34 + 0.339;
    const edge = joint(s, b, x * (rx + 0.117) + l * dx, y, z * (rz + 0.117) + l * dz);
    const back = joint(s, b, x * (rx + 0.117) + (l + w) * dx, y, z * (rz + 0.117) + (l + w) * dz);
    if (f === 3) {
      back.x = edge.x + dx * 0.017;
      back.z = edge.z + dz * 0.017;
      back.y += 1.17 + 2.39 * bloom;
    }
    const glow = (f === 0 ? 1.97 : 1.51) * cut;
    s.line(
      edge,
      back,
      f === 0 || f === 2 ? hue : STEEL,
      CARRY + (f === 0 ? CONTACT : CHIP),
      f === 0 ? 0.246 : 0.188,
      glow,
      0.089,
      glow * (f === 0 ? 0.37 : 0.23),
      j
    );
    if (s.tick && j < 3) {
      const jitter = floor(8.4 * s.now) + i * 7;
      const tip = s.mix(edge, back, rand(jitter));
      s.bit(
        tip,
        x * (0.55 + rand(jitter + 7)),
        free ? 2.47 : -2.21,
        z * 0.84,
        j % 2 ? IVORY : STEEL,
        j % 2 ? '|' : '/',
        0.519,
        -19
      );
    }
  }
  if (s.left && b.state === 3) {
    const p = s.mix(c.pose.hand, c.pose.off, 0.5);
    const contact = s.off(p, 0, 0.042, 0);
    s.dot(contact, hue, 0.29, 1.57 * cut, CARRY + CONTACT);
    for (let i = 0; i < s.count(2, 1) && s.left; i++) {
      const e = joint(s, b, (i % 2 ? rx : -rx) * 0.914, -0.093, (i < 2 ? rz : -rz) * 0.931);
      const k = s.mix(contact, e, 0.54);
      k.y -= 0.176;
      s.bend(contact, k, e, IVORY, SHINE, 0.153, 1.41 * cut, 1, 0.37, 0.68, i);
    }
  }
}
function fallingSky(s, c, d) {
  const b = c.act?._hal?.piece,
    hue = metal(d);
  if (c.form || c.i === 0) {
    if (!b || b.state === 5) return;
    parapet(s, c, d, b, hue);
    return;
  }
  const t = c.after;
  if (!c.hasPin || t < 0 || t > 0.782) return;
  const p = s.flat(c.pin.base),
    width = d.T?.sky?.crater ?? 3.2;
  const spray = 1 - gate(t, 0.121, 0.579),
    crush = 1 - gate(t, 0.041, 0.28);
  const shove = out(t / 0.391);
  // Pancake, then peel. Two great folds shed window fragments across
  // the road. The falling dust goes out while the glass rolls over it.
  // The height comes from the real descent and the burst stays low.
  s.face(c.yaw2);
  for (let i = 0; i < s.count(6, 2) && s.left; i++) {
    const k = i >> 1,
      side = i % 2 ? -1 : 1;
    const group = k === 1 ? 0.694 : k === 2 ? 2.05 : 1.316;
    const yaw = c.yaw2 + side * (group + 0.19 * rand(i + 17));
    const u = gate(t, 0.021 * k, 0.438 + 0.073 * k + 0.039 * rand(3 + i)),
      rise = wave(u);
    const r = width * (0.68 + (0.804 + 0.24 * rand(i + 16)) * shove);
    const h = (1 - gate(t, 0.086 + 0.043 * k, 0.459 + 0.092 * k)) * (k === 0 ? 1 : 0.83);
    const head = s.polar(
      p,
      yaw + 0.17 * side,
      r + 0.278 + 0.317 * u,
      0.138 + 0.23 * crush + rise * (k === 0 ? 1.11 : 0.316)
    );
    const roll = s.polar(p, yaw, r - 0.43 + 0.26 * rise, 0.27 + (k === 0 ? 2.43 : 1.516) * rise + 0.54 * crush);
    const tip = s.polar(p, yaw + 0.118 * side, r - 1.18 - 0.223 * rise, 0.097 + 0.27 * rise);
    s.bend(
      head,
      roll,
      tip,
      k === 1 ? hue : STEEL,
      k === 0 ? RUSH : CHIP,
      0.388,
      (1.86 + 0.17 * crush) * h,
      s.count(k === 0 ? 4 : 3, 2),
      0.31,
      0.28,
      i
    );
    if (s.left) {
      const base = s.flat(head),
        heel = s.polar(p, yaw - 0.061 * side, width * (0.54 + 0.59 * shove));
      s.line(base, heel, k === 0 ? hue : IVORY, CHIP, 0.321, 1.77 * h, 0.127, 0.49 * h, i);
    }
    if (s.left && !s.low) {
      const kn = s.mix(roll, tip, 0.58);
      const wind = s.polar(
        kn,
        yaw + (rand(i + 41) - 0.5) * 1.39,
        0.31 + 0.78 * shove,
        0.25 + (0.22 + rand(i) * 0.392) * rise
      );
      s.line(kn, wind, IVORY, CHIP, 0.208, 1.53 * h, 0.112, 0.327 * h, i);
    }
  }
  for (let i = 0; i < s.count(10, 4) && s.left; i++) {
    const v = rand(i + 19),
      yaw = spin(i) + 0.379;
    const u = sat(t / (0.47 + 0.22 * v)),
      r = (0.54 + (0.662 + 0.317 * rand(i + 3)) * shove + 0.17 * u) * width;
    const e = s.polar(p, yaw, r, 0.154 + wave(u) * (0.56 + v * 1.37));
    const a = s.polar(p, yaw - 0.12, r - 0.18 - 0.44 * v, 0.21 + wave(u) * (0.84 + 1.29 * v));
    s.line(e, a, i % 3 ? STEEL : hue, CHIP, 0.23, 1.64 * (1 - gate(u, 0.17, 0.89)), 0.08, 0.26 * spray, i);
    if (t < 0.131) s.bit(a, 2.62 * sin(yaw), 2.41 + v, 2.62 * cos(yaw), STEEL, '/', 0.389, -16);
  }
}
function fragment(s, a, b, pc, pulse, hot, hue) {
  const top = pc.kind === 'lamp' ? hue : STEEL;
  if (s.left) s.line(b, a, top, CARRY + CONTACT, 0.2, 1.42 * pulse, 0.122, 0.64 * pulse);
  if (s.left) s.dot(b, IVORY, 0.217, 1.82 * pulse, CARRY + CONTACT);
  if (s.left && !s.low) {
    const glint = s.mix(a, b, 0.76);
    s.line(b, s.at(glint, 0.118, 0.027, 0.021), hue, CARRY + SHINE, 0.167, 1.53 * pulse, 0.103, 0.97 * pulse, 22);
  }
  if (hot > 0.17 && s.left) {
    const echo = s.flat(b);
    s.line(echo, s.at(echo, 0.121, 0, 0.61 + 0.58 * hot), hue, THREAD, 0.245, hot * 1.54, 0.084, 0.39 * hot);
  }
}

// The statue's broken wrist takes the light along its actual turn. Record
// both ends so a prolonged hit stop leaves no detached frozen half circle.
function wake(s, pc, ring, b, a, pulse, hue, i, axis) {
  const row = ring.add(s.now, 'monument', b.x, b.y, b.z, 0.206);
  row.to.copy(a);
  row.id = pc.id;
  row.a = i;
  if (pulse < 0.043) return;
  // A ridge of compressed air reaches slightly beyond the real end.
  // Extrude each sample along its own radius to keep the outer sweep
  // joined through a change of direction in only two gameplay frames.
  const lamp = pc.kind === 'lamp',
    reach = lamp ? 1.094 : 1.37;
  const ridge = s.mix(a, b, reach);
  if (s.left) s.line(b, ridge, hue, CARRY + RUSH, 0.246, 1.49 * pulse, 0.129, 0.71 * pulse);
  let q = row;
  for (let j = 1; j < ring.n && s.left; j++) {
    const before = ring.latest(j);
    if (!before.live || before.name !== row.name || before.id !== pc.id || before.a !== i) break;
    const span = q.p.distanceToSquared(before.p);
    if (span > (lamp ? 54 : 12.41)) break;
    if (span > 0.002) {
      const h = pulse * (1 - gate(before.age, 0.029, 0.204));
      const p = s.mix(q.p, q.to, 0.33),
        z = s.mix(before.p, before.to, 0.33);
      const outer = s.mix(q.to, q.p, reach),
        last = s.mix(before.to, before.p, reach);
      const midpoint = s.mix(outer, last, 0.5);
      const lateral = midpoint.x - axis.x,
        depth = midpoint.z - axis.z;
      const distance = max(0.31, hypot(lateral, depth));
      const arc =
        min(lamp ? 2.48 : 1.11, max(0, outer.distanceTo(axis) + last.distanceTo(axis) - 2 * distance)) / distance;
      const mid = s.off(midpoint, arc * lateral, 0.038 * arc, arc * depth);
      const count = span > 1.07 ? s.count(4, 3) : 1;
      s.bend(outer, mid, last, hue, CARRY + RUSH, 0.287, 1.93 * h, count, 0.73, 0.75, j);
      if (s.left && (!s.low || j < 2)) {
        const core = s.off(s.mix(q.p, before.p, 0.5), 0.69 * arc * lateral, 0.031 * arc, 0.69 * arc * depth);
        s.bend(q.p, core, before.p, IVORY, CARRY + RUSH, 0.239, 1.77 * h, count, 0.69, 0.65, j);
      }
      if (s.left && !s.low) s.line(p, z, hue, EDGE, 0.21, 1.66 * h, 0.134, 1.19 * h, j);
      if (!s.low && s.left && j < 7) {
        const along = 0.26 + 0.66 * rand(5 + j);
        const k = s.mix(q.p, before.p, along);
        const last = s.mix(k, q.p, -min(0.87 / sqrt(span), 1.31 * rand(24 + j)));
        const flank = s.at(last, (i === 1 ? -1 : 1) * 0.22, 0.13 + 0.44 * rand(j + 12), -0.253);
        s.line(k, flank, j % 2 ? STEEL : hue, CHIP, 0.187, h * 1.41, 0.041, 0.26 * h, j);
      }
    }
    q = before;
  }
}
function monument(s, c, d) {
  const pc = d.terrain?.held;
  const hue = metal(d);
  if (c.i === 0) {
    const piece = c.act?._hal?.piece;
    if (piece && c.u > 0.21) {
      const root = s.pt(piece.x, piece.y0 + 0.131, piece.z);
      const lift = gate(c.u, 0.23, 0.58),
        split = gate(c.u, 0.54, 0.98);
      const peel = lift * (1 - split);
      for (let i = 0; i < s.count(7, 2) && s.left; i++) {
        const theta = spin(i),
          r = 0.28 + 0.13 * rand(2 + i);
        const p = s.polar(root, theta, r + 0.75 * split, 0.218 + wave(split) * 0.22);
        const b = s.polar(root, theta + 0.19, r + 0.47 * split, 1.41 * lift * (0.39 + 0.47 * rand(i)));
        s.line(p, b, i % 3 === 2 ? hue : IVORY, CHIP, 0.179, peel * 1.63, 0.116, 0.58 * peel, i);
      }
      if (c.u >= 0.54 && s.left)
        spall(s, root, (c.u - 0.54) * 0.611, hue, CHIP, s.count(12, 2), 5.15, 3.7, 2.86, 15, 0.44, 1.36);
    }
  }
  if (!pc || d.terrain.heldKind !== 'arm' || !s.left) return;
  const length = pc.kind === 'lamp' ? pc.h - 0.16 : pc.h - 0.056;
  const a = joint(s, pc, 0, 0.041, 0),
    b = joint(s, pc, 0, length, 0);
  const swing = c.b.halArm === 'swing',
    wind = c.b.halArm === 'throw';
  const v = swing ? gate(c.after, -0.18, -0.027) * (1 - gate(c.after, 0.046, 0.281)) : 0;
  const crossed = s.p.atk && c.pose.base.distanceToSquared(s.p.position) < 7.62;
  const h = v * (s.quiet > 0 ? 0.57 : crossed ? 0.69 : 1);
  const pulse = wind ? 0.38 + 0.68 * gate(c.u, 0.19, 0.91) : swing ? 0.45 + 0.68 * h : 0.66;
  fragment(s, a, b, pc, pulse, h, hue);
  if (swing) {
    wake(s, pc, s.sig.lens, b, a, h, hue, c.i, c.pose.spine);
    if (h > 0.13 && s.left) {
      const delta = s.sig.lens.latest(1);
      if (delta.id === pc.id && delta.live && delta.a === c.i && delta.name === 'monument') {
        // Project a strip of wake along the actual tangential velocity.
        const step = b.distanceTo(delta.p);
        if (step > 0.021) {
          const k = min(0.87 / step, 0.036 / max(0.009, s.dt));
          const p = s.mix(b, delta.p, -k);
          s.line(b, p, hue, THREAD, 0.207, h * 1.52, 0.085, h * 0.46);
          if (s.left) s.line(s.flat(b), s.flat(p), STEEL, CHIP, 0.259, h * 1.19, 0.125, 0.34 * h);
        }
      }
    }
  }
  if (wind && s.left) {
    const press = gate(c.u, 0.29, 0.93);
    s.line(b, s.at(b, 0, 0.19, -1.56 * press), IVORY, RUSH, 0.21, 1.67 * press, 0.08, 0.39 * press);
    if (s.left) follow(s, c, 'hand', STEEL, EDGE, 0.171, 1.26 * press, 0.132, 0.24, 5);
  }
  if (pulse > 0.653 && s.tick) shed(s, b, hue, '/', 0.91, 1.73, c.t * 23, -6);
  if (swing && c.hasPin && c.after < 0.348) {
    const p = s.flat(c.pin.base);
    const n = s.count(9, 3),
      u = out(c.after / 0.348),
      side = c.i === 1 ? 1 : -1;
    for (let i = 0; i < n && s.left; i++) {
      const a = c.yaw2 + side * (i / n - 0.63) * 2.88;
      const point = s.polar(p, a, 1.01 + u * (1.37 + rand(i)), 0.076);
      s.kick(
        point,
        3.12 * cos(a) * side,
        0.92 + rand(i),
        -3.12 * sin(a) * side,
        c.after,
        13,
        i % 2 ? hue : STEEL,
        0.193,
        1.46 * (1 - u * 0.81),
        0.103,
        CHIP
      );
    }
  }
}

function thrownArm(s, r, d) {
  const pc = r.piece,
    t = r.t,
    hue = metal(d);
  const head = joint(s, pc, 0, pc.h * 0.94, 0),
    back = joint(s, pc, 0, 0.051, 0);
  s.axis(r.dx, r.dz);
  // The blue parry tell owns the high point. Keep the knuckle and its
  // reflection moving the whole way, including the last turn on the road.
  const k = s.quiet > 0 ? 0.54 : 1;
  fragment(s, back, head, pc, 0.94, k, hue);
  const air = gate(t, 0.004, 0.103);
  for (let i = 0; i < 2 && s.left; i++) {
    const p = i ? back : head,
      a = i ? -1 : 1;
    const q = s.at(p, 0.31 * a, 0.11 + 0.36 * a, -0.71 * air);
    const b = s.at(p, 0.51 * a, 0.27 - pc.vy * 0.084, -1.81 * air);
    s.bend(p, q, b, i ? hue : IVORY, i ? THREAD : RUSH, 0.231, k * 1.54 * air, s.count(4, 2), 0.213, 0.09, i);
    if (s.tick) shed(s, p, STEEL, '+', 0.38, 1.41, i + t * 22, -9.1);
  }
  if (!s.low && s.left && head.y < 0.37) {
    const slide = s.flat(head);
    spall(s, slide, 0.045 + (1 - head.y / 0.37) * 0.081, hue, CHIP, 7, 5.74, 2.72, 1.69, 17, 0.29, 1.66);
  }
}
import { carFlight, splitCar, wreck } from './fender.js';
export function plaza(s, c, d, e) {
  filings(s, d, e);
  for (const r of d.terrain?.fly ?? empty) {
    if (!r.live || !r.piece || !s.app.allows(r.attack) || !s.left) continue;
    const pc = r.piece,
      t = r.t;
    if (r.car && r.attack === 'curbside' && pc.def?.carSide) {
      carFlight(s, r, d);
      continue;
    }
    const p = joint(s, pc, 0, pc.h * 0.43, 0);
    const width = r.car ? 0.72 : 0.29;
    if (r.attack === 'monument') {
      thrownArm(s, r, d);
      continue;
    }
    const long = min(2.15, hypot(pc.vx, pc.vz) * 0.115) * gate(t, 0, 0.09);
    s.axis(r.dx, r.dz);
    const base = s.at(p, 0, -0.074 * pc.vy, -long);
    for (let j = 0; j < s.count(6, 2) && s.left; j++) {
      const a = spin(j) + t * 9;
      const v = width * cos(a),
        w = width * sin(a);
      const start = s.at(p, v, w);
      const end = s.at(base, v * 1.73, w * 1.3);
      s.bend(
        start,
        s.at(s.mix(start, end, 0.55), -w * 0.77, v * 0.84),
        end,
        r.car ? GLARE : j % 2 ? GOLD : IVORY,
        j % 2 ? RUSH : CHIP,
        0.159,
        1.14,
        s.count(4, 2),
        0.27,
        0.066,
        j
      );
    }
    if (s.bits && s.tick) shed(s, p, IRON, '/', 1.23, 2.14, t * 10, -6.34);
  }
  const q = e.bolts.latest();
  if (q.live && q.tag === 'cityDrop' && s.app.allows(q.name) && s.left) {
    s.axis(q.vx, q.vz);
    if (q.first) {
      q.first = false;
      // The block and the landing share a simulation tick. By now the
      // combat renderer has resolved the guard against the blade itself.
      for (let i = 0; i < e.contacts.n; i++) {
        const hit = e.contacts.latest(i);
        if (!hit.live || hit.at !== q.at || (hit.name !== 'guard' && hit.name !== 'parry')) continue;
        if (q.p.distanceToSquared(hit.p) > 18.1) continue;
        q.to.copy(hit.p);
        q.b = hit.name === 'parry' ? 2 : 1;
        break;
      }
    }
    if (q.name === 'curbside' && q.c) {
      if (q.b === 2) return splitCar(s, q, d);
      if (!q.b) return wreck(s, q);
    }
    if (q.b) {
      // Two halves turn past the contact high up, with only the last
      // chips touching tarmac. Keep the orange star alone at the bind.
      const t = q.age,
        twice = q.b === 2;
      if (t < 0.417) {
        const u = gate(t, 0.045, 0.384),
          lift = wave(u),
          w = gate(t, 0.033, 0.118) * (1 - gate(t, 0.126, 0.417));
        for (let j = -1; j < 2 && s.left; j += 2) {
          const end = s.flat(q.p, j * (twice ? 1.64 : 0.69), 0.105, twice ? 1.07 : -0.482);
          const mid = s.at(q.to, 1.27 * j, 0.39, 0.23);
          const p = s.q(q.to, mid, end, u);
          s.ribbon(q.to, mid, end, u, max(0, u - 0.197), STEEL, CHIP, 0.151, 0.94 * w, s.count(3, 1), 0.24);
          if (s.left && !s.low)
            s.line(p, s.at(p, j * 0.27, 0.14 * lift, 0.11), IVORY, THREAD, 0.136, w, 0.077, 0.32 * w);
        }
      }
      return;
    }
    if (q.name === 'monument') {
      const t = q.age,
        u = out(t / 0.31),
        h = 1 - gate(t, 0.074, 0.382);
      // Stone skips, strikes the curb and sheds its gilt finish in the
      // direction of travel. Keep a clear gap round a successful guard.
      const hue = metal(d);
      for (let i = 0; i < s.count(7, 3) && s.left; i++) {
        const side = i & 1 ? 1 : -1,
          k = rand(i + 8),
          v = gate(t, 0.04 * i, 0.317 + 0.043 * i);
        const head = s.at(
          q.p,
          side * (0.23 + (1.21 * k + 0.24) * u),
          0.062 + wave(v) * (0.13 + 0.65 * k),
          0.16 + u * (0.58 + 0.92 * rand(i + 36))
        );
        const tail = s.at(head, -0.26 * side, 0.14 * wave(v), -0.51);
        s.line(head, tail, i & 1 ? hue : IVORY, CHIP, 0.243, h * 1.69, 0.086, h * 0.68, i);
        if (!s.low && s.left) s.line(s.flat(head), s.flat(tail), hue, GRAIN, 0.17, h, 0.097, 0.22 * h, i);
      }
    }
    if (s.left) spall(s, q.p, q.age, q.c ? GOLD : STEEL, CHIP, s.count(12, 5), 7.41, 4.1, 1.82, 14, 0.55, 1.35);
    splitGround(s, q.p, q.age / 0.57, 2.27, s.count(4, 2), q.c ? IRON : STEEL, 1.12, 0.64, 0.16);
  }
}
export const city = { fallingSky, monument, redGlare: exposed, crossedGlare: exposed };
