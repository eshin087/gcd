// The neon face is on the front of a carved slab. Use the panel's own
// coordinates throughout the fall, including a sideways or oblique fall.
// Keep this separate from the beam cut and its two avalanches on phase 3.
import { min, max, cos, sin, sat, gate, rand, wave, out, abs } from './pen.js';
import { PEARL, IVORY, BLUE, STEEL, SHINE, CHIP, THREAD, EDGE, CARRY } from './strokes.js';

function corner(s, b, face, u, v) {
  const x = face.x - b.x + face.w * u * face.ux,
    z = face.z - b.z + face.w * u * face.uz;
  const q = s.pt(x, face.y0 + v * face.h, z).applyQuaternion(b.pivot.quaternion);
  const r = b.pivot.position;
  q.x += r.x + b.x;
  q.y += r.y + b.y0;
  q.z += r.z + b.z;
  return q;
}
function letGo(s, b, face, q, base, h) {
  if (b.state !== 1) return;
  const t = q.age,
    u = sat(b.t / max(0.1, b.T));
  const fill = h * gate(t, -0.06, 0.071);
  const attack = gate(t, -0.038, 0.279),
    outward = gate(t, 0.121, 0.576);
  // Start at the hit near the base. The path climbs faster on the
  // loaded side. Split the crack just before it reaches the opposite
  // border, then let one part of the still-lit pixels slide away.
  const pick = b.id & 1 ? -1 : 1;
  if (t < 0.579 && s.left > base) {
    let last = corner(s, b, face, 0.173 * pick, 0);
    const n = s.low ? 3 : 5;
    for (let j = 0; j < n && s.left > base; j++) {
      const height = (j + 1) / n,
        wavefront = attack * n - j;
      if (wavefront <= 0) break;
      const edge = j === n - 1 ? 0.312 : j % 2 ? 0.059 : -0.213;
      const x = pick * (edge - 0.117 + rand(41 * b.id + j) * 0.206);
      const e = corner(s, b, face, x, height);
      const fade = gate(outward, 0.43 * (j / n), 0.81 + 0.19 * height);
      const p = s.mix(last, e, sat(wavefront));
      const f = fill * (1 - fade);
      s.line(
        p,
        s.mix(last, e, 0.91 * fade),
        j % 2 ? PEARL : STEEL,
        CARRY + SHINE,
        j % 2 ? 0.157 : 0.189,
        2.116 * f,
        0.111,
        1.383 * f,
        b.id
      );
      if (!s.low && s.left > base && (j === 1 || j === 2) && wavefront > 0.86) {
        const tip = corner(s, b, face, (j % 2 ? 0.5 : -0.505) * pick, height + (j % 2 ? -0.151 : 0.227));
        const v = gate(wavefront, 0.69, 1.71);
        s.line(e, s.mix(e, tip, v), STEEL, THREAD, 0.139, 1.84 * f, 0.076, 0.473 * f, b.id + j);
      }
      last = e;
    }
  }
  for (let j = 0; j < 2 && s.left > base; j++) {
    const side = j ? -pick : pick;
    const sweep = gate(t, 0.139 + 0.134 * j, 0.391 + 0.193 * j);
    const burn = gate(t, 0.24 + 0.09 * j, 0.614 + 0.241 * j);
    const start = corner(s, b, face, 0.523 * side, 0.073 + 0.913 * sweep);
    const end = corner(s, b, face, 0.523 * side, 0.047 + 0.931 * burn);
    const front = fill * (1 - gate(t, 0.393 + 0.083 * j, 0.689 + 0.18 * j));
    if (front > 0.04 && sweep > burn)
      s.line(start, end, j ? PEARL : BLUE, CARRY + EDGE, 0.194, 1.86 * front, 0.112, 0.845 * front, j);
    if (!s.low && s.left > base && front > 0.086 && sweep > 0) {
      const broad = corner(s, b, face, side * (0.31 + 0.113 * cos(t * 20)), 0.116 + 0.878 * sweep);
      s.line(start, broad, STEEL, THREAD, 0.141, 1.55 * front, 0.071, 0.36 * front, j);
    }
    const tip = gate(u, 0.43 - 0.069 * j, 0.723 + 0.12 * j),
      shine = wave(tip) * h;
    if (shine > 0.069 && s.left > base) {
      const e = corner(s, b, face, side * 0.51, 1.01);
      const k = corner(s, b, face, side * (0.51 - 0.364 * tip), 1.01);
      s.line(e, k, PEARL, CARRY + SHINE, 0.208, 2.08 * shine, 0.094, 0.613 * shine, j);
    }
  }
  for (let i = 0; i < s.count(6, 2) && s.left > base; i++) {
    const n = b.id + 73 * i,
      r = rand(n),
      p = rand(n + 4);
    const sign = (i & 1 ? 1 : -1) * pick;
    // A few chips shed early while the panel is still upright. Travel
    // from the measured edge towards the pavement, not off the beam.
    const v = sat((t - 0.047 * i) / (0.39 + 0.29 * r));
    if (!v || v >= 1) continue;
    const start = corner(s, b, face, 0.502 * sign, 0.26 + 0.124 * i);
    const width = (0.452 + 0.59 * p) * sign * v;
    const drop = (start.y - 0.1) * v * v;
    const front = s.off(
      start,
      width * face.ux - face.uz * 0.71 * v,
      0.181 * wave(v) - drop,
      width * face.uz + face.ux * 0.71 * v
    );
    const tail = s.mix(front, start, min(0.43, 0.131 / max(0.05, v)));
    const z = h * gate(v, 0, 0.21) * (1 - gate(v, 0.67, 0.975));
    s.line(front, tail, i % 2 ? PEARL : STEEL, CHIP, 0.181, z * (1.53 + 0.473 * r), 0.081, 0.533 * z, n);
  }
}
function landing(s, b, face, q, base, h) {
  const t = q.age;
  if (t > 0.851) return;
  // This contact is reported at mid-span, not at the old footing. Tear
  // the glass out from that contact, along and across the fallen slab.
  const p = q.p,
    width = face.w * 0.5;
  const heat = 1 - gate(t, 0.016, 0.146),
    v = out(t / 0.174);
  if (heat > 0.04) {
    const k = heat * h;
    const x = s.at(p, 0.093, 0.116, -0.627);
    const top = s.at(p, width * (0.561 + v), 0.282, 0.758);
    const left = s.at(p, -width * (0.603 + v), 0.116, -0.169);
    s.line(x, left, STEEL, CARRY + SHINE, 0.227, 2.225 * k, 0.127, 1.173 * k, b.id);
    if (s.left > base && !s.low) s.line(x, top, PEARL, CARRY + EDGE, 0.236, 2.072 * k, 0.114, 0.984 * k, b.id);
    if (s.left > base && !s.low)
      s.line(x, s.at(p, -0.354, 0.192, -1.68 - 1.18 * v), STEEL, THREAD, 0.206, 1.851 * k, 0.117, 0.936 * k);
  }
  for (let i = 0; i < s.count(9, 4) && s.left > base; i++) {
    const m = i + 11 * b.id,
      r = rand(m),
      a = rand(m + 21);
    const sign = i & 1 ? 1 : -1;
    const age = t - (0.068 * r - 0.016);
    if (age < 0) continue;
    const T = 0.383 + 0.227 * a;
    const x = age / T,
      fade = (1 - gate(x, 0.941, 1.39)) * h;
    if (fade < 0.025) continue;
    const bounce = max(0, x - 1),
      kick = min(x, 1);
    const rise = kick * (1 - kick) * T * T * 9.86 + (bounce < 0.36 ? bounce * (0.36 - bounce) * 3.374 : 0);
    const fling = sat(0.718 * x),
      range = (1.23 + 2.48 * r) * (fling + 0.62 * fling * (1 - fling));
    const bias = (a - 0.45) * 1.171 * fling;
    const along = (i < 4 ? -0.452 + 0.097 * i : ((i * 5) % 9) / 9 - 0.29) * face.h * 0.87;
    const from = s.flat(p, sign * (0.497 * width + range), 0.179 + rise + 0.286 * (1 - gate(x, 0.48, 1)), along + bias);
    const spin = 8.48 * age + 3.85 * r;
    const point = s.at(
      from,
      sign * (0.275 + 0.319 * r) * cos(spin),
      (0.177 + 0.268 * a) * sin(spin) * wave(kick),
      (0.162 + 0.492 * a) * sin(spin)
    );
    const glint = 0.574 + 0.426 * abs(sin(spin * 1.52));
    const color = i % 3 === 0 ? PEARL : i % 3 === 1 ? STEEL : IVORY;
    s.line(point, from, color, i % 2 ? CARRY + EDGE : SHINE, 0.238, 2.34 * fade * glint, 0.151, 1.284 * fade, m);
    if (!s.low && s.left > base && i % 2 === 0) {
      const plane = s.at(from, -sign * 0.176, 0.133 * wave(kick), -0.226);
      s.line(from, plane, BLUE, CHIP, 0.158, 1.79 * fade, 0.088, 0.42 * fade, m + 1);
    }
    if (t < 0.034 && q.first && i < 3 && s.bits)
      s.bit(from, sign * 2.16 * s.z, 2.48, -sign * 2.16 * s.x, PEARL, i === 2 ? '*' : '/', 0.417, -12);
  }
}
export function panelFall(s, q, base, h) {
  const list = s.g.world.forest?.screens,
    b = s.g.world.destructibles?.list[q.id];
  if (!b?.pivot || !list?.length || b.kind !== 'screen' || q.move === 'noOneWatching') return false;
  if (q.name !== 'topple' && q.name !== 'crash') return false;
  for (let j = 0; j < list.length; j++)
    if (list[j].def === b.def) {
      if (q.name === 'topple') letGo(s, b, list[j], q, base, h);
      else landing(s, b, list[j], q, base, h);
      return true;
    }
  return false;
}
