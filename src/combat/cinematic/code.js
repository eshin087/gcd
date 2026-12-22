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

// The Woken One writes along a limb and erases from the bottom.
// These timers are independent of the beat's actual danger color.
export function raster(s, p, span, k, h, n, seed, rise = 0) {
  const count = min(n, s.left);
  for (let i = 0; i < count && s.left; i++) {
    const x = rand(11 * i + seed),
      q = rand(7 * i + seed);
    const slide = fract(k * (1.04 + q * 0.77) + x);
    const along = (i + 0.5) / count - 0.5;
    const y = (rise ? slide : 1 - slide) * h;
    const top = s.at(p, span * along, y, (q - 0.5) * 0.42);
    const tail = s.at(top, 0, -(0.28 + 0.72 * q) * h);
    tail.y = max(tail.y, 0.065);
    const a = (0.63 + 0.49 * q) * wave(0.06 + 0.86 * slide);
    s.line(top, tail, CODE, DIGITS, 0.128 + 0.053 * x, 1.63 * a, 0.137, a * 0.32, seed + i);
    if (!s.low && i % 3 === 0 && s.left) {
      const b = rise ? top : tail;
      s.dot(b, JADE, 0.152, 1.62 * a, BEAD);
      if (s.bits && s.tick) s.bit(b, 0, -1.46, 0, CODE, i % 2 ? '1' : '0', 0.18, -3);
    }
  }
}
export function ghost(s, c, j, offset, k, palm, flip = false) {
  if (j >= c.n || k < 0.09) return;
  const f = c.past[j];
  if (f.strike !== c.i) return;
  const end = flip ? f.off : f.tip;
  const elbow = flip ? f.left : f.wing;
  const from = s.at(elbow, offset * 0.61, 0.14, -0.12);
  const to = s.at(end, offset * 1.29, 0.37 * abs(offset), -0.07);
  const hinge = s.at(s.mix(from, to, 0.54), offset * 0.41, -0.15);
  s.bend(from, hinge, to, CODE, DIGITS, 0.185, k * 1.37, s.count(3, 1), 0.82, 0.94, j);
  if (!s.low && s.left) {
    const top = s.at(to, 0, 0.25, 0.095);
    s.line(top, s.at(to, 0, -(0.36 + 0.21 * abs(offset))), CODE, DIGITS, 0.176, k * 1.71, 0.096, k * 0.22, c.i + j);
    if (palm && s.left) s.line(to, s.at(to, offset * 0.28, 0.31, 0.16), JADE, THREAD, 0.137, k * 1.37);
  }
}
export function erase(s, c, t, volume) {
  if (!c.hasPin || t < 0 || t > 0.63) return;
  const p = c.pin.tip;
  s.face(c.yaw2);
  // Columns open sideways from the hand. Nothing travels through gcd.
  const n = s.count(volume ? 14 : 10, 4),
    u = out(t / 0.24),
    fade = 1 - gate(t, 0.12, 0.57);
  for (let i = 0; i < n && s.left; i++) {
    const j = i >> 1,
      r = rand(j + 22),
      v = (j + 0.55) / (n / 2),
      sign = i % 2 ? 1 : -1;
    const l = (0.16 + (volume ? 1.54 : 1.14) * v) * u;
    const center = s.at(
      p,
      l * sign,
      -0.07 + wave(t / 0.36) * 0.27 * r - 1.6 * t * t + (rand(i + 4) - 0.5) * 0.49,
      -0.08 - 0.51 * v * u
    );
    const h = (0.36 + 0.76 * (1 - v) + 0.3 * wave(v)) * (0.42 + u * 0.64) * (0.71 + 0.52 * rand(i + 57));
    const a = s.at(center, 0, h * (0.54 + r * 0.4));
    const b = s.at(center, 0, -h * (0.54 + 1.38 * t));
    s.line(a, b, CODE, DIGITS, 0.172, 1.62 * fade, 0.104, fade * 0.61, j);
    if (!s.low && s.left) {
      s.line(b, s.at(b, sign * 0.125, 0, -0.04), JADE, EDGE, 0.123, 1.47 * fade);
      if (!(j % 2) && t < 0.137)
        s.bit(b, sign * s.z * 0.54, -1.58, -sign * s.x * 0.54, CODE, sign > 0 ? '0' : '1', 0.21, -5);
    }
  }
}
function lesson(s, c) {
  const t = c.after,
    i = c.i,
    b = c.b;
  if (t > 0.62) return;
  if (b.beckon || c.feint) {
    const u = wave(c.u);
    s.scale = 0.91 * u;
    raster(s, s.at(c.pose.hand, 0, -0.54), 0.56, c.u, 0.85, s.count(4, 2), 4, 1);
    return;
  }
  const final = c.last,
    p = c.pose.tip,
    leg = /foot|knee/.test(b.part),
    sign = /L$/.test(b.part) ? -1 : 1;
  if (c.form) {
    const k = gate(c.u, 0.07, 0.8);
    s.scale = k;
    const start = s.at(p, sign * 0.07, -0.45, 0.01);
    raster(s, start, final ? 1.32 : 0.84, c.u, final ? 1.17 : 0.75, s.count(final ? 8 : 4, 2), i * 3);
    if (final)
      for (let j = -1; j <= 1; j += 2) {
        const a = s.at(c.pose.spine, j * 0.73, -0.07, -0.3);
        s.line(a, s.at(a, 0, -0.79), CODE, DIGITS, 0.139, k * 1.32);
      }
    if (t < -0.115) return;
  }
  if (final && t >= 0) {
    erase(s, c, t, false);
    // The edges of the vanishing columns lag a few rows, like a dropped
    // line of code. Preserve a central window for the hero and their guard.
    const fade = 1 - gate(t, 0.22, 0.596);
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const v = out((t - (j > 0 ? 0.055 : 0.019)) / 0.31);
      if (v <= 0) continue;
      const q = s.at(c.pin.tip, j * (0.35 + 1.04 * v), 1.18 - 2.05 * v * v, -0.52 * v);
      const h = 1.41 * fade * wave(0.06 + 0.62 * v);
      s.line(q, s.at(q, 0, 0.71 + 0.36 * v, 0), CODE, DIGITS, 0.189, h, 0.113, h * 0.09, i + j + 2);
      if (s.left) s.line(q, s.at(q, 0.29 * j, 0, 0.05), JADE, SHINE, 0.143, h * 1.17, 0.042, h * 0.26);
      if (!s.low && s.left) s.dot(s.at(q, -0.08 * j, 0.29, 0.04), IVORY, 0.114, 0.71 * h, BEAD);
    }
    return;
  }
  const k = gate(t, -0.115, 0) * (1 - gate(t, 0.073, 0.34));
  follow(s, c, 'tip', JADE, THREAD, 0.139, 1.55 * k, 0.129);
  if (c.n > 1) {
    const n = s.count(6, 3);
    for (let j = 0; j < min(n, c.n) && s.left; j++) {
      const f = c.past[j];
      if (f.strike !== i) break;
      const v = j / n,
        h = k * (1 - 0.73 * v);
      const a = s.at(f.tip, sign * 0.24 * v, 0.27 * h, -0.19 * v);
      const b = s.at(a, 0, -(leg ? 0.72 : 0.91) * (0.77 + 0.45 * v), 0);
      s.line(a, b, CODE, DIGITS, 0.196, h * 1.89, 0.126, h * 0.48, i + j);
      if (s.bits && !(j % 3)) s.bit(b, 0, -1, 0, CODE, j ? '1' : '0', 0.24, -5);
    }
  }
  if (!leg && t > 0.02 && !s.low) ghost(s, c, 3, 0.37 * sign, k, false);
  if (t >= -0.06 && t < 0.318 && s.left) {
    // Expose the reverse side of the fist when the two silhouettes meet.
    const x = s.at(c.hasPin ? c.pin.tip : p, sign * (0.51 + 0.52 * out(max(0, t) * 5)), 0.13, -0.16);
    s.scale = k;
    raster(s, s.at(x, 0, -0.34), leg ? 0.69 : 0.54, t * 2 + 0.21, 0.99, s.count(5, 3), i + 4);
    s.scale = 1;
  }
  if (leg && t >= 0) {
    s.face(c.yaw2);
    for (let j = 0; j < s.count(6, 2) && s.left; j++) {
      const a = s.at(c.pin.tip, sign * (0.059 * j + t * (1.3 + 0.21 * j)), 0.18 + 0.1 * sin(j), -0.15 * j);
      s.line(a, s.at(a, 0, -0.53 - 0.7 * t), CODE, DIGITS, 0.185, k * 1.58, 0.113, 0.23 * k, j);
    }
  }
}
// Echo the paired poses from the elbows outward. The offsets spread in
// a fan behind Xin Yi and fold toward the current fist, with room for
// the player and the unmodified color cue along the centre line.
function fan(s, c, t, k, release) {
  const beat = fract(4.21 * t + 0.5);
  const n = s.count(3, 1);
  for (let i = 0; i < n && s.left; i++) {
    const frame = c.past[min(c.n - 1, i * 2 + 1)];
    const f = frame?.strike === c.i ? frame : c.pose;
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const v = (i + 0.5) / n;
      const open = wave(fract(beat + 0.43 * v + (j < 0 ? 0.5 : 0)));
      const width = (0.84 + 0.71 * v) * (release ? 1 - 0.41 * open : 1);
      const z = -0.38 - 0.54 * v;
      const hand = j > 0 ? f.hand : f.off;
      const elbow = j > 0 ? f.wing : f.left;
      const from = s.at(elbow, j * 0.285, 0.13 + v * 0.119, z * 0.7);
      const hinge = s.at(elbow, j * (width + 0.31), 0.43 - v * 0.73 + open * 0.29, z);
      const target = s.at(hand, j * width, 0.27 + 0.73 * v + open * 0.36, z + (release ? 0.87 * open : 0.11));
      const value = k * (0.84 + 0.52 * open);
      s.line(hinge, target, CODE, DIGITS, 0.244, 1.41 * value, 0.152, 1.19 * value, i);
      if (s.left) s.line(hinge, from, j < 0 ? JADE : CODE, THREAD, 0.164, 1.22 * value, 0.092, 0.27 * value, i);
      if (s.left)
        s.line(
          target,
          s.at(target, 0, -0.32 - 0.49 * v, 0.02),
          CODE,
          DIGITS,
          0.184,
          1.69 * value,
          0.107,
          0.22 * value,
          i + 3
        );
      if (!s.low && s.left) {
        s.line(target, s.at(target, j * 0.106, 0.139, 0.227), JADE, SHINE, 0.178, 1.48 * value);
        if (release && i === 1 && open > 0.73 && s.bits && s.tick)
          s.bit(target, 0, -1.43, 0, CODE, j > 0 ? '1' : '0', 0.235, -7);
      }
    }
  }
}
function thousandHands(s, c) {
  const t = c.after,
    b = c.b,
    p = c.pose.tip;
  if (c.feint || t > 0.78) return;
  const hand = c.last,
    chain = !!b.burst || c.i === 1;
  if (t < 0) {
    const k = gate(c.u, 0.04, 0.81);
    s.scale = k;
    if (b.flit) {
      for (let j = -1; j <= 1; j += 2) {
        raster(s, s.at(c.pose.base, 0.57 * j, 0.31), 0.5, c.u, 1.97, s.count(5, 2), j * 3);
      }
    } else if (hand || chain) {
      // Two offset sets of shoulders appear behind him before the cascade.
      fan(s, c, c.u * 0.23, k, false);
      raster(s, s.at(c.pose.base, 0, 0.26, -0.43), 1.78, c.u, 1.67, s.count(8, 3), 5, 1);
    } else raster(s, s.at(p, 0, -0.41), 0.79, c.u, 0.96, s.count(4, 2), 3);
    if (t < -0.094) return;
  }
  if (hand && t >= 0) {
    erase(s, c, t, true);
    if (t < 0.19 && s.left) ghost(s, c, 3, -0.43, 1 - t / 0.2, true, true);
    return;
  }
  const life = chain ? 0.72 : 0.34;
  const k = gate(t, -0.09, 0) * (1 - gate(t, life * 0.38, life));
  follow(s, c, 'tip', JADE, SHINE, 0.156, k * 1.57, 0.139);
  const side = /L$/.test(c.part) ? -1 : 1;
  if (chain && t >= 0 && s.left) fan(s, c, t, k, true);
  const m = s.count(chain ? 2 : 3, chain ? 0 : 2);
  for (let j = 0; j < m; j++) {
    const v = (j + 1) / m;
    const dir = chain ? (j % 2 ? 1 : -1) : side;
    ghost(s, c, 1 + 2 * j, v * (chain ? 0.91 : 0.64) * dir, k * (1 - 0.42 * v), false, chain && dir < 0);
  }
  if (t >= 0 && s.left) {
    s.scale = k;
    const hit = s.at(c.pin.tip, 0, -t - 0.41, -0.05);
    raster(s, hit, chain ? 1.21 : 0.76, t * 2.61, 0.91, s.count(7, 3), 4);
  }
}
function unwrite(s, c) {
  const t = c.after;
  if (t > 0.53) return;
  for (let j = -1; j <= 1; j += 2) {
    const a = j === 1 ? c.pose.hand : c.pose.off;
    const k = t < 0 ? c.u : 1 - gate(t, 0.07, 0.47);
    s.scale = k;
    const p = s.at(a, j * (0.16 + 0.61 * out(max(0, t) * 3)), -0.36, 0);
    raster(s, p, 0.71, c.t, 0.89, s.count(6, 2), j, 1);
    if (t >= 0 && s.left) s.line(s.at(p, -0.27 * j, 0.69), s.at(p, 0.32 * j, 0.69), JADE, EDGE, 0.123, k * 1.67);
  }
}
// This blue counter is resolved as a close hit on the action clock.
// Hold the real flash location for the falloff, including the mirror.
// There is no independent projectile in this attack.
function pointAccent(s, c, d) {
  const mark = s.app.pointMark,
    t = s.now - mark.at;
  if (c.after < 0) {
    if (!c.act) return;
    const a = d.muzzlePoint(false, s.pt());
    if (ok(a)) {
      s.scale *= gate(c.u, 0.06, 0.57);
      raster(s, s.at(a, 0, -0.39), 0.65, c.t, 0.67, s.count(4, 2), 2, 1);
    }
    return;
  }
  if (mark.name !== c.name || t < 0 || t > 0.327) return;
  s.axis(mark.x, mark.z);
  const p = mark.p,
    k = 1 - gate(t, 0.047, 0.27),
    v = out(t / 0.183);
  // One short line of type is swept off the outside of the firing hand.
  // A single cold glint stays on the bore. The type loses its baseline
  // from the far end first, with no matching 'wing' across the torso.
  const side = mark.side;
  const n = s.count(7, 4),
    spark = 1 - gate(t, 0.019, 0.125);
  if (s.left) s.line(p, s.at(p, 0, 0.04, 0.67), IVORY, SHINE, 0.231, spark * 2.07, 0.084, spark * 1.38);
  if (s.left)
    s.line(
      p,
      s.at(p, -side * (0.24 + 0.43 * v), -0.34 * v, 0.26),
      JADE,
      EDGE,
      0.175,
      spark * 1.87,
      0.059,
      spark * 0.94
    );
  for (let j = 0; j < n && s.left; j++) {
    const r = j / (n - 1),
      seed = rand(j + 3),
      vertical = 0.12 + (0.38 + 0.64 * r) * v - 1.23 * r * v * v * v;
    const a = s.at(p, side * (0.114 + (0.14 + v * 1.39) * r), vertical, 0.09 + v * (0.41 - 0.85 * r));
    const glow = k * (0.81 + 0.26 * seed);
    const end = s.at(a, -side * (1 - r) * 0.19, -(0.19 + 0.62 * seed) * (0.4 + 0.76 * v), 0.07);
    s.line(a, end, j === 1 ? JADE : CODE, DIGITS, 0.211, 2.18 * glow, 0.124, 0.52 * glow, j + 17);
    if (s.left && (!s.low || j === 0)) {
      const b = s.at(a, -side * 0.29, 0.056, 0.03);
      s.line(a, b, j % 3 === 2 ? STEEL : JADE, EDGE, 0.153, 1.81 * glow, 0.106, 0.89 * glow, j);
    }
  }
  if (s.left && k > 0.16) spall(s, p, t, STEEL, CHIP, s.count(6, 2), 5.31, 2.66, 1.16, 17, 0.26, 1.24);
}
function iron(s, c, d) {
  if (c.b.iron === 'point') return pointAccent(s, c, d);
  if (!c.act) return;
  const f = d.iron?.rain;
  const u = c.form ? c.u : 0,
    k = c.form ? u : c.last ? 1 - gate(c.after, 0.11, 0.44) : f?.t >= 0 ? 0.78 : 0.36;
  for (let j = 0; j < 2; j++) {
    const p = j ? c.pose.off : c.pose.hand;
    const pos = d.muzzlePoint(!!j, s.pt());
    const a = ok(pos) ? pos : p;
    const sign = j ? -1 : 1;
    const top = s.at(a, sign * 0.21, 0.28),
      base = s.at(top, 0, -0.51);
    s.line(top, base, CODE, DIGITS, 0.166, k * 1.77, 0.129, k * 0.73, j);
    if (!s.low) {
      const v = s.at(c.pose.spine, sign * 0.38, 0.095);
      s.line(v, a, CODE, DIGITS, 0.18, k * 1.23, 0.114, k * 0.57, j);
    }
    const q = s.sig.bolts.latest();
    if (q.name === c.name && q.live && q.age < 0.103 && q.p.distanceToSquared(a) < 0.98 && s.left) {
      const h = 1 - q.age / 0.103;
      s.line(q.p, s.at(q.p, sign * 0.34, 0.28, -0.12), JADE, EDGE, 0.161, 1.82 * h);
      if (s.bits) s.bit(a, sign * s.z * 1.7, 1.15, -sign * s.x * 1.7, CODE, j ? '1' : '0', 0.22, -14);
    }
  }
  if (c.last && !c.form) {
    s.scale = k;
    raster(s, s.at(c.pin.tip, 0, -0.65), 1.45, c.after * 2, 1.1, s.count(6, 2), 3);
  }
}
function stone(s, q, per) {
  const p = s.pt(q.x, q.y, q.z),
    h = q.phase === 'hang';
  const u = h ? sat(q.age / max(0.02, q.delay)) : 1;
  // Three staggered frames of broken masonry unfold into falling text.
  s.axis(q.dx || 0, q.dz || 1);
  const side = h ? 0.74 : 0.53;
  const n = per >= 4 ? 2 : 1;
  for (let j = 0; j < n && s.left; j++) {
    const v = j ? 1 : -1;
    const a = s.at(p, v * side, 0.41 + 0.143 * sin(q.age * 11), 0);
    const b = s.at(a, 0, -0.861, h ? 0 : -1.07);
    s.line(a, b, CODE, DIGITS, 0.237, 1.88, 0.192, 1.17, j);
    if (per >= 4 && s.left) s.line(a, s.at(a, -0.432 * v), JADE, EDGE, 0.182, 1.64);
    // A cold corner breaks free of the emerald pillar. It travels with
    // its stone and comes apart in the opposite direction after release.
    if (per >= 8 && s.left) {
      const lip = s.at(b, -0.24 * v, 0.014, h ? 0 : -0.16);
      s.line(b, lip, STEEL, THREAD, 0.148, 1.43, 0.076, 0.47, j);
      if (per >= 12 && s.left && !h)
        s.line(lip, s.at(lip, 0, -0.285, -0.81), CODE, DIGITS, 0.192, 1.17, 0.076, 0.26, j);
    }
    if (h && per >= 6 && s.left) {
      const tail = s.at(b, 0, -(1.27 + u * 0.62));
      s.line(b, tail, CODE, DIGITS, 0.172, 1.59 * (1 - u * 0.32), 0.095, 0.36, j + 7);
      if (s.bits && q.age > 0.14) s.bit(tail, 0, -1.4, 0, CODE, j ? '1' : '0', 0.24, -4);
    }
    if (!h && per >= 6 && s.left) {
      const m = s.at(p, v * 0.58, 0.12, -0.62);
      s.bend(a, m, s.at(p, v * 0.35, -0.11, -2.12), CODE, DIGITS, 0.212, 1.53, per >= 12 ? 2 : 1);
    }
  }
}
export function written(s, c, d) {
  let n = 0;
  const pool = d.fx?.shots ?? empty;
  for (const q of pool) if (q.alive && !q.done && s.app.allows(q.attack)) n++;
  for (const q of pool) {
    if (!q.alive || q.done || !s.left || !s.app.allows(q.attack)) continue;
    const per = floor(s.left / n--);
    if (q.kind === 'stone') {
      stone(s, q, per);
      continue;
    }
    if (!q.iron) continue;
    s.axis(q.dx, q.dz);
    const a = s.pt(q.x, q.y, q.z),
      sg = q.returned ? -1 : 1;
    const side = floor(q.ox * 11) % 2 === 0 ? 1 : -1;
    const length = min(q.path ?? 1, q.heavy ? 1.7 : 1.06) * sg;
    s.line(a, s.at(a, 0, 0, -length), JADE, RAY, 0.168, q.heavy ? 1.91 : 1.52);
    if (per >= 2)
      s.line(s.at(a, side * 0.16, 0.05, -0.31), s.at(a, side * 0.19, 0.05, -length), CODE, DIGITS, 0.156, 1.41);
    if (per >= 4) {
      const b = s.at(a, -side * 0.18, 0.23, -0.6 * length);
      s.line(b, s.at(b, 0, -0.47), CODE, DIGITS, 0.128, 1.54);
      if (q.heavy || q.returned) {
        const sign = side * sg;
        const gr = s.at(a, -sign * 0.37, 0.32, -0.87);
        s.line(gr, s.at(gr, sign * 0.74), JADE, EDGE, 0.129, 1.47);
      }
    }
  }
}
export const code = { lesson, thousandHands, ironRain: iron, unwriting: unwrite };
