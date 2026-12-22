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
import { CARRY, CONTACT } from './strokes.js';
import { exposed, metal } from './sunstrike.js';
export { asphalt } from './sunstrike.js';

// Catch the underside of the actual advancing front. This borrows
// the renderer's radius, elevation and clock, including hit-stop. The
// alternative dome has its own .45 second sweep and a lower tangent.
function displaced(s, d, land, hue) {
  const f = d.fx?.shockFront?.(land);
  if (!f) return;
  const u = sat(f.t / f.T),
    q = 1 - u,
    R = 0.4 + (f.r - 0.4) * (1 - q * q),
    dome = f.look === 'b';
  const origin = s.pt(f.x, dome ? 0.11 : f.y, f.z);
  const h = (1 - gate(u, 0.38, 0.997)) * (dome ? 0.67 : 1);
  if (h < 0.02) return;
  const n = s.count(land ? 6 : 8, land ? 2 : 4);
  for (let i = 0; i < n && s.left; i++) {
    const side = i % 2 ? 1 : -1,
      l = i >> 1,
      a0 = land ? 0.92 : 1.34;
    const angle = atan2(s.x, s.z) + side * (a0 + l * 0.7 - 0.713) + 0.127 * rand(i + 24);
    const w = 0.47 + 0.54 * rand(i + 0.248);
    const curl = sat(R * 0.74) * w,
      span = 0.39 * side * (0.56 + 0.55 * w);
    const head = s.polar(origin, angle, R);
    const back = s.polar(origin, angle + span, R * (1 - 0.206 * curl), curl * (land ? 0.69 : 0.32));
    const root = s.polar(origin, angle + 0.37 * span, R - 0.048 * curl, curl * (land ? 0.71 : -0.29));
    const tone = land && i % 3 === 0 ? hue : i % 4 === 1 ? IVORY : STEEL;
    s.bend(
      head,
      root,
      back,
      tone,
      land ? CHIP : RUSH,
      land ? 0.253 : 0.224,
      h * (1.62 + 0.24 * w),
      s.count(3, 1),
      0.26,
      0.26,
      i
    );
    if (!s.low && s.left) {
      const floor = s.polar(origin, angle, 0.94 * R, 0.118 - origin.y);
      const shoe = s.polar(origin, angle + 0.32 * span, max(0.262, 0.94 * R - 0.37 - 0.46 * w), 0.073 - origin.y);
      s.line(floor, shoe, tone, CHIP, 0.238, h * 1.32, 0.076, h * 0.39, i + 17);
    }
  }
}
function applause(s, c, d) {
  const a = c.pose.hand,
    b = c.pose.off,
    t = c.after,
    hue = metal(d);
  if (c.form) {
    // Let the blue flash own the middle of the wind-up. The two
    // visible curls shear inward from the OUTSIDE of the forearms.
    const call = gate(c.u, 0.13, 0.308) * (1 - gate(c.u, 0.397, 0.5));
    const press = gate(c.u, 0.64, 0.886);
    const h = 0.98 * call + 1.12 * press,
      v = gate(c.u, 0.711, 0.986);
    const gap = a.distanceTo(b);
    if (h < 0.027) return;
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const p = j < 0 ? a : b;
      const outside = s.at(p, (0.51 + 0.38 * v) * j, 0.22 + 0.22 * press, -0.117);
      const behind = s.at(p, (0.295 + 0.81 * v) * j, 0.636, -1.114 + 0.34 * v);
      s.bend(p, outside, behind, STEEL, CARRY + RUSH, 0.243, 1.93 * h, s.count(4, 2), 0.238, 0.24, j);
      if (s.left) s.dot(p, hue, 0.197, 1.73 * h, CARRY + CONTACT);
      if (!s.low && s.left) {
        const breath = s.at(p, j * (0.17 + 0.21 * v), -0.35, -0.09);
        const trail = s.at(behind, j * 0.043, -0.84, -0.24);
        s.bend(p, breath, trail, hue, CARRY + THREAD, 0.158, 1.27 * h, 3, 0.25, 0.18);
      }
    }
    if (press > 0.04 && s.left) {
      follow(s, c, 'hand', hue, CARRY + RUSH, 0.23, 1.72 * press, 0.171, 0.29, s.count(6, 2));
      follow(s, c, 'off', hue, CARRY + RUSH, 0.23, 1.72 * press, 0.171, 0.29, s.count(6, 2));
    }
    if (gap < 1.39 && s.tick && s.bits) {
      const p = s.mix(a, b, 0.5);
      s.bit(p, 0.15, 1.8, 0.28, STEEL, '|', 0.174, -5);
      s.bit(p, -0.021, -1.17, 0.18, IVORY, '|', 0.152, -9);
    }
    return;
  }
  if (!c.hasPin || t > 0.617) return;
  s.face(c.yaw2);
  const p = s.mix(c.pin.hand, c.pin.off, 0.5),
    h = 1 - gate(t, 0.028, 0.166);
  if (h > 0.04) {
    if (s.left) s.dot(p, IVORY, 0.354, h * 2.21, CONTACT);
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const z = s.at(p, j * (0.63 + 0.64 * out(t / 0.113)), 0.062 * j, -0.08);
      s.line(p, z, hue, CARRY + SHINE, 0.165, h * 1.85, 0.067, h * 0.39, j);
    }
  }
  displaced(s, d, false, hue);
  // Suspended rain flicks outward, then falls straight to the road.
  for (let i = 0; i < s.count(8, 3) && s.left; i++) {
    const side = i & 1 ? -1 : 1,
      v = rand(21 + i),
      u = sat(t / (0.429 + 0.178 * v));
    const g = wave(u);
    const r = out(u) * (0.73 + v * 2.31);
    const q = s.at(p, side * r, g * (0.73 + rand(i + 2) * 0.67) - 1.97 * u * u, r * (rand(i) - 0.36));
    const tip = s.at(q, -side * (1 - u) * 0.328, 0.296 * (u - 0.29), 0.04);
    s.line(q, tip, i % 3 ? STEEL : hue, CHIP, 0.166, g * 1.43, 0.062, 0.19 * g, i);
  }
}
// Extrude two twisting slips of compressed air along the last few
// metres of the actual dive. The pressure side swaps from the soles
// to the joined hands. Preserve the red tell at the top of the arc.
function slip(s, c, down, side, tone, gain) {
  if (gain < 0.043 || !c.n || !s.left) return;
  let last = null,
    seam = null,
    dist = 0,
    h = 1.84 * gain,
    width = down ? 0.241 : 0.172;
  const part = down ? (side === 1 ? 'off' : 'hand') : side === 1 ? 'other' : 'foot';
  const reach = down ? 4.43 : 3.57;
  const yaw = c.yaw;
  let prev = null;
  for (let i = -1; i < c.n && i < 12 && s.left; i++) {
    const pose = i < 0 ? c.pose : c.past[i],
      hand = c.anchor(part, pose);
    if (prev) {
      const step = prev.distanceTo(hand);
      if (step > 2.49 || (step < 0.004 && s.now - pose.at > 0.12)) break;
      if (step < 0.026) continue;
      dist += step;
    }
    const u = dist / reach;
    if (u >= 1.38) break;
    const fade = 1 - gate(u, 0.18, 1.06),
      grow = gate(u, 0, 0.48);
    const phase = yaw + PI * 0.5 + (down ? 1 : -1) * (u * 2.96 + c.u * 2.04);
    const r = (0.094 + 0.63 * grow + 0.31 * wave(u)) * side;
    const edge = s.polar(hand, phase, r);
    const air = s.polar(hand, phase + 0.23, r * 1.37);
    if (last) {
      const hh = 1.89 * gain * fade;
      const w = (down ? 0.26 : 0.178) * (0.21 + 0.79 * fade);
      s.line(last, edge, tone, CARRY + RUSH, width, h, w, hh, i);
      if (!s.low && s.left) {
        s.line(seam, air, STEEL, CARRY + CHIP, width * 0.65, h * 0.681, w * 0.34, hh * 0.67, i);
        if (i % 2 === 0 && s.tick && s.bits && u < 0.68) {
          const dir = down ? 1 : -1;
          s.bit(air, side * 0.63, dir * (1.81 + rand(i)), 0.41, tone, '|', 0.26, -4);
        }
      }
      h = hh;
      width = w;
    }
    last = edge;
    seam = air;
    prev = hand;
    if (u > 0.98 || i >= s.count(7, 3)) break;
  }
}
function meteor(s, c, d) {
  const t = c.after,
    v = c.u,
    hue = metal(d);
  if (c.form) {
    const climb = gate(v, 0.091, 0.192) * (1 - gate(v, 0.394, 0.652));
    const fall = gate(v, 0.702, 0.827);
    const g = 0.806 * climb + 0.927 * fall;
    const a = c.pose.hand,
      b = c.pose.off;
    const p = s.mix(a, b, 0.5);
    const glint = gate(v, 0.266, 0.489) * (1 - gate(v, 0.548, 0.659)) + 0.87 * fall;
    if (s.left) s.dot(p, hue, 0.214, 1.83 * glint, CONTACT);
    for (let side = -1; side <= 1 && s.left; side += 2) slip(s, c, fall > 0.019, side, side > 0 ? STEEL : hue, g);
    if (v > 0.112 && v < 0.451) {
      // The real leap leaves a fan of water and grit on the road.
      const tick = (v - 0.12) * c.lead;
      const start = s.flat(c.enter.base);
      if (tick > 0 && s.left) spall(s, start, tick, STEEL, CHIP, s.count(11, 2), 5.17, 3.24, 2.81, 16, 0.328, 1.61, 30);
    }
    if (fall > 0.13) {
      for (let j = -1; j <= 1 && s.left; j += 2) {
        const a = s.at(p, 0.24 * j, 0.38, -0.126);
        const k = s.at(p, 0.83 * j, 0.63, -0.59);
        const end = s.at(p, j * (0.67 + 0.42 * fall), 2.21, -1.67);
        s.bend(a, k, end, j > 0 ? hue : IVORY, RUSH, 0.201, 1.42 * fall, s.count(5, 1), 0.13, 0.2, j);
      }
    }
    if (v > 0.873 && s.left) {
      const pull = gate(v, 0.873, 0.994),
        base = s.flat(p);
      for (let j = 0; j < s.count(5, 2) && s.left; j++) {
        const at = s.polar(base, spin(j), 1.31 - 0.682 * pull);
        s.line(at, s.polar(at, spin(j), 0.46, 0.117 + 0.293 * pull), STEEL, GRAIN, 0.18, 1.27 * pull);
      }
    }
    return;
  }
  if (!c.hasPin || t > 0.691) return;
  s.face(c.yaw2);
  const p = s.flat(c.pin.base),
    r = d.T.meteor?.crater ?? 2.4;
  const punch = s.mix(c.pin.hand, c.pin.off, 0.5),
    snap = 1 - gate(t, 0.039, 0.173);
  // A last fold of compressed air catches his fists as they stop.
  // Close it into the floor over the first two unfrozen frames.
  const catchUp = 1 - gate(t, 0.008, 0.096);
  if (catchUp > 0.021)
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const b = s.at(punch, 0.227 * j, 0.327, -0.17);
      const edge = s.at(punch, j * (0.451 + 0.38 * catchUp), 0.16 + 1.12 * catchUp, -0.47 * catchUp);
      const tail = s.at(punch, 0.597 * j, 0.43 + 1.63 * catchUp, -0.91 * catchUp);
      s.bend(b, edge, tail, j === 1 ? hue : STEEL, RUSH, 0.209, 1.61 * catchUp, s.count(3, 1), 0.172, 0.16);
    }
  if (s.left) s.line(punch, s.flat(punch), IVORY, CARRY + SHINE, 0.297, snap * 2.16, 0.381, snap * 1.93);
  // The compression wave is the quick part. The wet lips of the
  // smaller, persistent crater shed chunks after the wave moves on.
  displaced(s, d, true, hue);
  const u = out(t / 0.257),
    vapor = 1 - gate(t, 0.126, 0.63);
  for (let j = 0; j < s.count(7, 4) && s.left; j++) {
    const a = spin(j) + 0.41,
      val = rand(j + 42),
      n = rand(j + 0.98);
    const k = sat(t / (0.41 + 0.26 * val));
    const y = wave(k) * (0.58 + 0.86 * val);
    const z = s.polar(p, a, r * (0.73 + 0.43 * u + 0.16 * k), 0.11 + y);
    const x = s.polar(p, a + 0.21, r * (0.32 + 0.67 * u), 0.027 + y * 0.32);
    s.line(z, x, j % 3 === 0 ? hue : STEEL, CHIP, 0.27, (1 - gate(k, 0.28, 0.93)) * 1.84, 0.094, vapor * 0.78, j);
    if (t < 0.141 && s.tick) s.bit(z, 1.77 * sin(a), 2.19 + n, 1.77 * cos(a), STEEL, '/', 0.346, -17);
    if (!s.low && s.left)
      s.line(s.flat(z), x, j % 3 === 1 ? hue : IVORY, GRAIN, 0.237, 1.27 * vapor, 0.11, vapor * 0.49, j);
  }
  if (s.left) spall(s, p, t, STEEL, CHIP, s.count(9, 3), 6.78, 4.63, 3.31, 17, 0.59, 1.31, 11);
}
export const mercury = { stare: exposed, scorchedAvenue: exposed, applause, meteor };
