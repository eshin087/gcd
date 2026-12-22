import { sin, cos, sat, max, min, rand, wave, out, gate, spin, tau, ok, PI, hypot } from './pen.js';
import {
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
  IVORY,
  DUSK,
  STEEL,
  FIRE,
  GOLD,
} from './strokes.js';

// Timed copies of one moving attachment. A fast movement is connected, a
// pause tapers to a glint, and a blink, switch or new action ends the trace.
export function follow(s, c, part, tone, style, w, hot, life = 0.15, fin = 0.18, n = 7, side = 0, reach = 3.8) {
  let prev = c.anchor(part),
    width = w,
    h = hot;
  const cap = s.count(n, min(n, 3));
  for (let i = 0; i < c.n && i < cap && s.left; i++) {
    const sample = c.past[i],
      age = (s.now - sample.at) / life;
    if (age > 1 || sample.strike !== c.i) break;
    const anchor = c.anchor(part, sample),
      d = anchor.distanceToSquared(prev);
    if (d > reach * reach) break;
    if (d < 0.0008) continue;
    const p = side ? s.at(anchor, side * age, 0.025 * age, 0) : anchor;
    const gain = 1 - age,
      rr = w * (fin + (1 - fin) * gain),
      hh = hot * (0.08 + 0.92 * gain);
    s.line(prev, p, tone, style, width, h, rr, hh, c.i);
    width = rr;
    h = hh;
    prev = p;
  }
}
// Streamers draw inward from different distances and at different rates.
// The last enclosing gap always points forward towards the opponent.
export function drawIn(s, p, u, tone, kind, rise, span, jobs, hot, t = 0, tilt = 0) {
  if (u <= 0 || u > 1) return;
  const N = min(jobs, s.left),
    h = (0.36 + 0.64 * u) * hot;
  for (let j = 0; j < N; j++) {
    const f = (j + 0.3) / N,
      seed = rand(j + 31),
      a = 0.48 + f * 5.28 + tilt + t * 0.65;
    const v = 1 - ((u * (1.02 + 0.28 * seed) + seed * 0.66) % 1);
    const r = span * (0.08 + 0.94 * v),
      slope = rise * v * (seed - 0.35);
    const x = sin(a),
      z = cos(a),
      bend = 0.44 * v;
    const fore = s.at(p, r * x, slope, r * z);
    const end = s.at(
      p,
      (x - z * bend) * (r + 0.15 + 0.52 * v),
      slope + rise * 0.21,
      (z + x * bend) * (r + 0.15 + 0.52 * v)
    );
    const k = wave(v);
    s.line(fore, end, tone, kind, 0.105 + 0.085 * k, h * (0.22 + 0.78 * k), 0.045, 0.09, j);
  }
}
// Forward ejection: the spatter has gravity and different masses. A loose
// fleck can travel outside the printed stroke, with no danger-colour marker.
export function spall(
  s,
  p,
  age,
  tone,
  kind,
  count,
  speed,
  lift,
  spread,
  gravity = 16,
  life = 0.36,
  strong = 1,
  seed = 0
) {
  const n = min(count, s.left);
  for (let j = 0; j < n; j++) {
    const x = rand(j + 1.7 + seed),
      z = rand(j + 4.25 + seed),
      t = age - z * 0.045;
    if (t < 0 || t > life) continue;
    const yaw = (j % 2 ? 1 : -1) * (0.045 + spread * x);
    const side = sin(yaw),
      forward = cos(yaw),
      v = speed * (0.38 + 0.62 * z);
    const dx = (s.z * side + s.x * forward) * v,
      dz = (-s.x * side + s.z * forward) * v;
    const dy = lift * (0.22 + 0.78 * rand(4 + j + seed));
    const h = strong * (1 - t / life) * (0.68 + 0.63 * z);
    s.kick(p, dx, dy, dz, t, gravity, tone, 0.098 + 0.062 * x, h, 0.033 + 0.044 * x, kind);
  }
}
export function splitGround(s, p, t, r, n, tone, hot, twist = 0, kink = 0.25, style = GRAIN, aspect = 1) {
  if (t <= 0 || t >= 1) return;
  const hard = 1 - gate(t, 0.24, 1);
  for (let j = 0; j < n && s.left; j++) {
    const seed = rand(10 + j),
      a = spin(j) - 0.34 + twist;
    const u = out(t * (2.28 + seed)),
      l = r * u * (0.69 + 0.31 * seed);
    const x = sin(a),
      z = cos(a),
      k = (j & 1 ? 1 : -1) * kink;
    const p1 = s.flat(p, 0.16 * x, 0.084, 0.16 * z);
    const p2 = s.flat(p, l * (0.51 * x + z * k), 0.123, aspect * l * (z * 0.54 - x * k));
    const p3 = s.flat(p, x * l, 0.078, aspect * z * l);
    s.line(p1, p2, tone, style, 0.13, hot * 0.61 * hard, 0.17, hot * hard, j);
    if (s.left) s.line(p2, p3, tone, style, 0.14, hot * hard, 0.05, 0.24 * hard, j);
  }
}
export function rayPair(s, a, b, tone, style, w, h, offset = 0.14) {
  const d = s.mix(a, b, 0.36);
  s.line(a, b, tone, style, w, h, w * 0.62, h * 0.42);
  if (!s.low) {
    s.line(s.at(a, -offset), s.at(d, -offset * 0.42, 0.01), tone, THREAD, w * 0.51, h * 0.68);
    s.line(s.at(b, offset, 0.03), s.at(d, offset * 0.26), tone, THREAD, w * 0.38, h * 0.48);
  }
}
export function shed(s, p, tone, glyph, up, v, j, gravity = -5) {
  if (!s.bits || !s.tick) return;
  s.bit(p, sin(spin(j)) * v, up, cos(spin(j)) * v, tone, glyph, 0.22 + 0.14 * rand(j + 11), gravity);
}
