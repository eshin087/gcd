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
  CONTACT,
} from './strokes.js';
import { drawIn, spall, follow, shed, rayPair, splitGround } from './motion.js';

// Anselm — an incandescent core, strips of pale brass, unlit iron and oil.
// A held aim never masquerades as the bolt. The latter follows the flight
// record across the hall until impact, before any work on the floor.
export function wind(s, p, k, scale, kind = SAINT) {
  if (!ok(p) || k <= 0) return;
  const h = gate(k, 0.18, 0.82),
    j = 1 - gate(k, 0.89, 1);
  if (s.left) s.dot(p, kind, scale * (0.13 + 0.15 * h), h * 1.27, BEAD);
  for (let i = 0; i < s.count(4, 2) && s.left; i++) {
    const side = i % 2 ? -1 : 1,
      dx = side * (0.54 - 0.39 * k + 0.021 * i),
      y = (i < 2 ? 1 : -1) * 0.19;
    const q = s.at(p, dx * scale, y * scale, -0.18 * scale);
    const length = scale * (0.28 + 0.73 * k);
    s.line(
      q,
      s.at(q, side * 0.08, y * 0.21, -length),
      i === 0 ? IVORY : kind,
      RUSH,
      0.148,
      h * j * 1.09,
      0.053,
      0.17 * h,
      i
    );
  }
}
function blessing(s, c, d) {
  const final = c.last,
    t = c.after;
  if (c.feint) return;
  const hand = d.tellPoint(c.part, s.pt());
  if (!ok(hand)) return;
  if (c.form && t < -0.07) {
    const u = gate(c.open, 0.32, 0.95);
    wind(s, hand, u, final ? 1.32 : 0.82, final ? SAINT : IRON);
    if (final) drawIn(s, hand, u, IVORY, GRAIN, 1.55, 1.31, s.count(7, 2), 0.86, c.t);
  }
  const punch = gate(t, -0.174, -0.035) * (1 - gate(t, 0.023, final ? 0.29 : 0.161));
  if (punch <= 0) return;
  if (s.left)
    s.line(
      hand,
      ok(d._hilt) ? d._hilt : c.pose.spine,
      SAINT,
      RUSH,
      final ? 0.35 : 0.254,
      1.71 * punch,
      0.086,
      0.32 * punch
    );
  if (s.left) follow(s, c, 'tip', final ? IVORY : IRON, EDGE, final ? 0.29 : 0.218, 1.64 * punch, 0.15, 0.25, 6);
  if (t < 0 || !c.hasPin) return;
  const p = c.pin.tip;
  // The pivot vents hot brass radially, drawing the eye down to the skid.
  // Leave the centre open around the recipient, even with both curls active.
  if (final) {
    const u = out(t / 0.24),
      a = 0.37 + u * 1.48;
    const h = 1 - gate(t, 0.047, 0.268);
    for (let dir = -1; dir <= 1 && s.left; dir += 2) {
      const origin = s.at(p, dir * 0.076, 0.05, 0.09);
      const base = s.at(p, dir * a, -min(p.y - 0.154, 0.25 + u * 0.81), u * 0.26);
      const hinge = s.at(p, dir * (0.22 + u * 0.86), 0.22 + 0.27 * u, 0.23 + 0.72 * u);
      s.bend(origin, hinge, base, SAINT, EDGE, 0.315, 1.95 * h, s.count(5, 2), 0.39, 0.54, dir + 2);
      if (!s.low && s.left) {
        const knuckle = s.at(hinge, dir * 0.27, -0.46, 0.16);
        s.bend(
          s.at(origin, dir * 0.11, -0.08),
          knuckle,
          s.at(base, dir * 0.34, 0.148, -0.17),
          IRON,
          THREAD,
          0.205,
          1.63 * h,
          3,
          0.29,
          0.19
        );
        if (s.left)
          s.line(base, s.at(base, dir * 0.38, 0.23, -0.22), GOLD, CHIP, 0.14, h * 1.58, 0.08, h * 0.33, dir + 4);
      }
    }
  }
  if (s.left) s.heat(p, 0.49 + (final ? 0.16 : 0), punch * 1.79, 'void');
  const n = s.count(final ? 8 : 4, 2);
  for (let i = 0; i < n && s.left; i++) {
    const a = spin(i + 4),
      k = rand(i + 3);
    const height = final ? 0.89 : 0.58,
      r = (0.35 + 0.4 * k) * out(t / 0.19);
    const x = r * cos(a),
      y = r * sin(a);
    const pt = s.at(p, x, y, height * out(t / 0.26));
    s.line(
      pt,
      s.at(p, x * 0.43, y * 0.43, -0.18),
      i % 3 ? IRON : IVORY,
      THREAD,
      0.194,
      punch * 1.43,
      0.059,
      punch * 0.21,
      i
    );
  }
  if (final && s.left) {
    spall(s, p, t, SAINT, SHINE, s.count(8, 2), 6, 2.1, 1.46, 17, 0.383, 1.12);
    if (s.left) splitGround(s, s.flat(p), t / 0.48, 2.24, 3, IRON, 0.84, 0.44, 0.067, CHIP);
  }
}
function verdict(s, c, d) {
  const A = d.parts?.arsenal,
    L = A?.L;
  if (!L?.on) return;
  const p = d.tellPoint('fistR', s.pt());
  if (L.phase === 'track') {
    const u = c.open,
      k = gate(u, 0.12, 0.73);
    wind(s, p, u, 1.56);
    // Paired brass rails draw up the arm, loading the white slug.
    for (let j = 0; j < s.count(3, 2) && s.left; j++) {
      const v = fract(u * 1.82 + j * 0.34);
      const x = j % 2 ? -1 : 1,
        h = wave(v) * k;
      const edge = s.at(p, x * (0.19 + 0.29 * v), 0.18 * sin(tau * v), -0.16 - v);
      s.bend(
        p,
        edge,
        s.at(p, x * 0.42, j * 0.21 - 0.19, -0.74 - 1.55 * v),
        j === 0 ? IVORY : SAINT,
        SHINE,
        0.187,
        1.34 * h,
        s.count(4, 2),
        0.13,
        0.14,
        j
      );
    }
    if (!s.low) drawIn(s, p, k, IRON, GRAIN, 2.13, 1.56, 11, 0.8, c.t);
  } else if (L.phase === 'fall') {
    const t = c.after;
    if (t >= 0 && t < 0.39) {
      const p0 = c.pin.tip,
        aim = s.pt(L.x, 0.3, L.z);
      s.axis(p0.x - aim.x, p0.z - aim.z);
      s.line(p0, s.at(p0, 0, 0.04, 0.94), SAINT, RUSH, 0.36, 1.52 * (1 - t / 0.39));
      spall(s, p0, t, SAINT, THREAD, s.count(12, 4), 4.23, 2.81, 1.25, 14, 0.42, 1.13);
    }
  }
}
function altar(s, d) {
  const A = d.parts?.arsenal,
    L = A?.L;
  if (!L?.on || L.phase !== 'ring' || !s.app.allows('verdict')) return;
  const p = s.pt(L.x, 0.074, L.z),
    VD = A.T.verdict;
  const age = d.time - L.at,
    t = d.time - L.rt0,
    heat = 1 - gate(age, 0.11, 0.61);
  if (age >= 0 && heat > 0.05) {
    // The palm shot strikes the brass grate. Four fluted ribs peel
    // outwards from its lip, then sink below the coming shock front.
    // Split the halo even at full pressure so the target shows through.
    const v = out(age * 4.63),
      h = wave((age + 0.027) / 0.47),
      lift = 0.16 + 2.63 * h;
    const angle = atan2(L.x - d.position.x, L.z - d.position.z) + 0.59;
    for (let j = 0; j < 4 && s.left; j++) {
      const a = angle + j * PI * 0.5,
        r = VD.r * (0.46 + 0.65 * v),
        k = j % 2 ? 1 : 0.81;
      const origin = s.polar(p, a, 0.37 + 0.48 * v, 0.1);
      const hinge = s.polar(p, a + 0.39, r * (1.29 + 0.24 * v), 0.06 + lift * 0.48 * k);
      const tip = s.polar(p, a + 0.18, h * 0.74 + r * 0.7, lift * k);
      s.bend(origin, hinge, tip, j % 2 ? SAINT : IRON, EDGE, 0.316, 1.85 * heat, s.count(4, 2), 0.36, 0.38, j);
      if (!s.low && s.left && h > 0.05) {
        s.line(tip, s.polar(p, a + 0.21, r * 1.25, 0.54 * lift * k), IVORY, SHINE, 0.187, h * 1.68, 0.061, h * 0.33, j);
        if (s.left) s.line(origin, s.polar(p, a - 0.28, r, 0.127), SAINT, RIFT, 0.2, heat * 1.4, 0.054, heat * 0.61, j);
      }
    }
    if (s.left) splitGround(s, p, age / 0.62, VD.worldR, s.count(4, 1), IRON, 1.25, 0.54, 0.185, RIFT);
    if (s.left) spall(s, p, age, SAINT, CHIP, s.count(6, 2), 7.74, 4.3, PI, 17, 0.6, 1.24);
  }
  if (t < 0 || !L.ringOn || !s.left) return;
  const R = VD.ring,
    T = 0.32 + 0.045 * R.r,
    r0 = min(0.9, R.r * 0.18),
    k = 1 - gate(t, 0.72 * T, T);
  const f = r0 + (R.r - r0) * sat((1 - Math.exp((-2.4 * t) / T)) / (1 - Math.exp(-2.4)));
  if (k <= 0) return;
  // Paired impressions on the *inner* face of the live ring. The
  // outer edge always belongs to frontAt, including during a parry.
  const n = s.count(16, 8);
  for (let j = 0; j < n && s.left; j++) {
    const y = (tau * (j + 0.32)) / n,
      r = max(0.06, f - 0.145);
    const a = s.polar(p, y, r, 0.157),
      b = s.polar(p, y + 0.09, max(0.025, f - 0.64 - 0.27 * rand(j)), 0.06);
    s.line(a, b, j % 2 ? SAINT : IRON, RUSH, 0.231, k * 1.44, 0.069, 0.31 * k, j);
    if (!s.low && s.left) {
      s.line(a, s.polar(p, y + 0.12, r - 0.03, 0.118), j % 2 ? IVORY : IRON, EDGE, 0.139, k * 1.08, 0.082, k * 0.29, j);
      if (s.left && j % 4 === 1) s.line(b, s.off(b, 0, 0.51 * k), IRON, CHIP, 0.148, k * 0.79);
    }
  }
}
function pressure(s, d) {
  const F = d.parts?.terrain?.front;
  if (!F?.live || !s.app.allows('diesIrae')) return;
  const p = s.pt(F.x, 0.125, F.z),
    age = F.t;
  if (age < 0.77) {
    const v = 1 - gate(age, 0.14, 0.77);
    s.axis(-p.x, -p.z);
    for (let j = 0; j < s.count(7, 3) && s.left; j++) {
      const x = (j % 2 ? 1 : -1) * (0.04 + floor((j + 1) * 0.5) * 0.53);
      const u = sat((age - 0.022 * j) * 3.85);
      const a = s.at(p, x, 1.32, 1.48),
        b = s.at(a, 0, 1.12 + out(u) * (5.43 - abs(x) * 1.64));
      s.line(a, b, j % 2 ? SAINT : IVORY, RUSH, 0.216, wave(u * 0.75) * 1.16 * v, 0.114, 0.27 * v, j);
    }
    if (s.left) spall(s, p, age, SAINT, SHINE, s.count(7, 2), 9.3, 6.2, 1.61, 17, 0.74, 1.12);
  }
  if (F.wait > 0 || F.quiet || F.R <= 0 || !s.left) return;
  const player = s.p.position,
    K = d.parts.terrain.T.diesIrae;
  const angle = atan2(player.x - F.x, player.z - F.z),
    r = F.R;
  const n = s.count(10, 5),
    swing = min(1.063, 10 / r),
    h = 1 - gate(r, K.r1 - 0.93, K.r1);
  for (let j = 0; j < n && s.left; j++) {
    const a = angle + swing * (((j + 0.37) / n) * 2 - 1),
      u = rand(j + 4);
    const head = s.polar(p, a, r - 0.16, 0.09 + 0.19 * u);
    const bank = s.polar(p, a - 0.04 / r, max(0.1, r - (0.81 + 0.75 * u)), 0.08);
    s.line(head, bank, j % 3 ? IRON : SAINT, CHIP, 0.262, h * 1.27, 0.128, h * 0.37, j);
    if (!s.low && s.left) {
      const peak = s.off(bank, 0, 0.27 + 0.65 * u);
      s.line(bank, peak, IRON, GRAIN, 0.141, h * 0.92, 0.041, 0.09, j);
    }
  }
}
function mechanisms(s, c, d, e) {
  const P = c.act?._fsTr,
    t = c.after;
  const ladle = c.name === 'crucible',
    column = c.name === 'prostration';
  if (c.form) {
    const u = c.open;
    if (column) {
      if (!P?.col) return;
      const phase = gate(u, 0.78, 1),
        eye = d.eyePoint(s.pt()),
        col = P.col,
        p = s.pt(col.x, d.parts.terrain.T.prostration.footY, col.z);
      if (u > 0.22) s.dot(eye, SAINT, 0.211, u, SHINE);
      if (phase > 0) {
        s.line(eye, p, SAINT, RAY, 0.124, phase * 1.24, 0.115, phase * 1.27);
        s.axis(eye.x - p.x, eye.z - p.z);
        for (let j = 0; j < s.count(5, 2) && s.left; j++) {
          const x = rand(j + 14),
            k = fract(0.34 * j + 2.14 * phase);
          const end = s.at(p, (j % 2 ? 1 : -1) * (0.36 + 0.42 * k), x * k, 0.73 * k);
          s.line(p, end, j % 3 ? IRON : IVORY, SHINE, 0.16, wave(k) * 1.21);
        }
      }
    } else {
      const p = d.partPoint?.('gunR', s.pt()) ?? c.pose.tip;
      wind(s, p, u, ladle ? 0.97 : 1.24);
      if (u > 0.65 && s.left) s.line(p, c.pose.spine, IRON, THREAD, 0.126, 0.68 * u);
    }
    return;
  }
  if (!c.hasPin || !P) return;
  if (column && P.col && P.cut) {
    const col = P.col,
      r = col.r ?? 0.56,
      origin = s.pt(col.x, 0.52, col.z);
    const angle = col.pivot?.quaternion,
      t0 = sat(t / 0.37),
      gain = 1 - gate(t, 0.15, 0.59);
    if (gain > 0) {
      const n = s.count(7, 3);
      for (let j = 0; j < n && s.left; j++) {
        const side = spin(j),
          p = s.polar(origin, side, r * 0.81, 0.09 * sin(2 * side));
        s.line(
          p,
          s.polar(p, side, 0.28 + t0 * 0.66, 0.46 * rand(j) * t0),
          j % 2 ? IRON : SAINT,
          SHINE,
          0.182,
          gain * 1.23,
          0.054,
          0.22,
          j
        );
      }
      if (s.left) spall(s, origin, t, SAINT, CHIP, s.count(10, 3), 3.14, 1.78, 2.56, 11, 0.47, gain);
    }
    if (angle && t > 0.05 && t < finFall(col) && s.left) {
      // Drift grit off the actual tilting shaft. Keep the landing strip open.
      for (let j = 0; j < s.count(7, 3) && s.left; j++) {
        const v = fract(rand(j + 22) + t * 1.57),
          h = col.h * (0.21 + 0.69 * rand(j + 49));
        const p = s.pt(r * cos(spin(j)), h, r * sin(spin(j))).applyQuaternion(angle);
        p.x += col.x;
        p.z += col.z;
        if (p.y < 0.3) continue;
        s.line(p, s.off(p, 0.16 * sin(j), -0.94 * v), j % 3 ? IRON : IVORY, GRAIN, 0.141, wave(v) * 0.94);
      }
    }
  } else if (ladle && P.L) {
    const L = P.L,
      signal = e.bolts.latest();
    if (!L.full && (!signal.live || signal.name !== 'spill') && t < 0.62) {
      e.bolts.add(s.now, 'spill', L.x, L.h + 1.5, L.z, 0.86);
    }
    if (signal.live && signal.name === 'spill' && signal.age < 0.63) {
      const age = signal.age;
      spall(s, signal.p, age, SAINT, SHINE, s.count(14, 4), 4.62, 2.25, 2.94, 17, 0.63, 1.46);
      const n = s.count(5, 2);
      for (let j = 0; j < n && s.left; j++) {
        const a = s.polar(signal.p, spin(j), 0.15 + 0.53 * rand(j + 7), -1.5);
        const step = age - 0.023 * j;
        if (step <= 0) continue;
        const end = s.polar(a, spin(j), step * 1.28, -14.4 * step * step);
        s.line(end, s.mix(end, a, 0.32), j % 2 ? FIRE : IRON, FLAME, 0.214, 1.31 * (1 - step / 0.69), 0.079, 0.16, j);
      }
    }
  }
}
function finFall(col) {
  return validNumber(col.T) ? col.T : 1.35;
}
function cast(s, q, cost) {
  const p = s.pt(q.x, q.y, q.z),
    verdict = q.attack === 'verdict',
    oil = q.attack === 'crucible' && q.kind === 'shell';
  const v = hypot(q.vx, q.vy, q.vz),
    tail = min(q.t, (verdict ? 2.35 : oil ? 1.08 : 1.47) / max(0.1, v));
  if (tail <= 0 || !s.left) return;
  const b = s.off(p, -q.vx * tail, -q.vy * tail, -q.vz * tail);
  const volley = q.kind === 'missile',
    bolt = q.kind === 'bolt' && !verdict,
    hot = q.attack === 'kyrie';
  const round = q.attack === 'aspergill';
  const radius = verdict ? 0.315 : oil ? 0.32 : volley ? 0.192 : hot ? 0.237 : round ? 0.257 : 0.206;
  s.line(
    p,
    b,
    oil ? FIRE : bolt && q.back ? STEEL : volley ? IRON : SAINT,
    oil || volley ? FLAME : bolt ? RAY : RUSH,
    radius,
    1.59,
    0.079,
    0.168
  );
  s.axis(q.vx, q.vz);
  if (round && s.left > cost) {
    // A rotating brass rim glances off the top of the arc. Always keep
    // the first stamp at the head, independent of the exhaust's length.
    const r = 0.39,
      turn = q.t * 11.58;
    const rim = s.at(p, r * cos(turn), r * sin(turn));
    s.line(rim, s.at(s.mix(p, b, 0.53), -0.26 * sin(turn), 0.26 * cos(turn)), IRON, SHINE, 0.185, 1.33, 0.082, 0.37);
  }
  for (let j = 0; j < (verdict ? 5 : oil ? 4 : 2) && s.left > cost; j++) {
    if (bolt) {
      const x = j ? 0.138 : -0.138;
      s.line(s.at(p, x), s.at(b, x * 0.64), q.back ? STEEL : j ? SAINT : IVORY, EDGE, 0.137, 1.1, 0.074, 0.13);
      continue;
    }
    const a = j * 2.4 + q.t * (oil ? 6.5 : volley ? 4.1 : 8.3);
    const w = sin(a) * radius,
      h = cos(a) * radius;
    const from = s.at(p, 0.31 * w, h * 0.31),
      k = s.at(s.mix(p, b, 0.48), w * 2.17, h * 2.17);
    s.bend(
      from,
      k,
      s.at(b, w, h),
      oil ? IRON : j % 2 ? IVORY : SAINT,
      oil ? FLAME : EDGE,
      0.148,
      1.11,
      min(s.left - cost, s.count(4, 1)),
      0.126,
      0.1,
      j
    );
  }
  if (s.left > cost && verdict) {
    const n = min(s.left - cost, s.count(8, 3));
    for (let j = 0; j < n; j++) {
      const k = fract(j * 0.21 + q.t * 1.87),
        a = s.mix(p, b, k),
        x = 2 * radius * rand(j + 14);
      s.line(s.at(a, j % 2 ? x : -x), s.at(a, j % 2 ? x : -x, 0.118, -0.42), IRON, CHIP, 0.139, wave(k));
    }
  }
}
function oilBed(s, d) {
  const pools = s.g.world?.forest?.foundry?.molten?.pools ?? empty;
  for (const p of pools) {
    if (!p.alive || p.t > 2.21 || !s.left) continue;
    const name = p.why === 'verdict' ? 'verdict' : s.move;
    if (!s.app.allows(name)) continue;
    const age = p.t,
      grow = out(age / 0.68),
      r = p.r * grow,
      h = 1 - gate(age, 0.82, 2.21);
    if (r < 0.03) continue;
    if (p.why === 'verdict') {
      // The shock has run its course. Steel first shows through the
      // grate in uneven seams. Spit tiny beads back onto the
      // slag as it cools, always inside the live pool.
      const core = s.pt(p.x, 0.24, p.z);
      const f = sat(age / 0.45),
        radius = p.r * (0.35 + 0.65 * f);
      const n = s.count(6, 3),
        e = 1 - gate(age, 0.44, 1.73);
      for (let j = 0; j < n && s.left; j++) {
        const a = p.id + spin(j),
          seed = rand(j + 21 + p.id),
          u = sat((age - j * 0.023) / (0.6 + 0.47 * seed));
        if (u <= 0) continue;
        const open = out(u * 2.51),
          rise = wave(u),
          w = 0.2 + rise * (0.53 + 0.97 * seed);
        const lip = radius * (0.22 + 0.58 * open);
        const start = s.polar(core, a - 0.34, lip * 0.42, 0.032);
        const high = s.polar(core, a, lip, w);
        const heel = s.polar(core, a + 0.07, lip * 0.78, 0.02);
        s.line(heel, high, j % 3 ? IRON : SAINT, EDGE, 0.32, h * 1.87, 0.15, 1.32 * e, j);
        if (s.left) s.line(heel, start, j % 2 ? GOLD : IRON, FLAME, 0.284, h * 1.45, 0.11, h * 0.56, j);
        if (!s.low && s.left && e > 0.04) {
          const v = sat((u - 0.1) * 1.16),
            r = s.polar(core, a + 0.27 * v, lip * (0.72 + 0.47 * v), 0.09 + (1.61 + seed * 1.21) * wave(v));
          const l = 1.91 * wave(v) * e;
          s.line(
            r,
            s.at(r, 0.076, 0.62 * (2 * v - 1), 0.046),
            j % 3 ? GOLD : IVORY,
            CHIP,
            0.201,
            l,
            0.068,
            l * 0.36,
            j
          );
        }
      }
      continue;
    }
    const n = s.count(7, 3);
    for (let j = 0; j < n && s.left; j++) {
      const a = spin(j) + p.id,
        seed = rand(j + 4 + p.id),
        v = fract(0.617 * j + age * (0.76 + seed * 0.38));
      const root = s.pt(p.x, 0.123, p.z);
      const from = s.polar(root, a, r * (0.18 + 0.44 * seed), 0.096 * wave(v));
      const tip = s.polar(root, a + 0.29 * wave(v), r * (0.48 + 0.43 * seed), 0.096 + 0.153 * wave(v));
      s.line(from, tip, j % 3 ? FIRE : IRON, FLAME, 0.178, h * (0.74 + 0.45 * wave(v)), 0.079, 0.13, j);
      if (!s.low && v > 0.6 && s.left && age < 1.41) {
        s.line(tip, s.off(tip, 0.17 * sin(a), 0.15 + 0.45 * wave(v), 0.17 * cos(a)), IRON, FLAME, 0.174, h * 0.87);
      }
    }
  }
}
export function forge(s, c, d, e) {
  const list = d.fx?._arsenalState?.flights ?? empty;
  let alive = 0;
  for (const q of list) {
    if (!q.alive || (q.kind === 'missile' && !q.launched) || !s.app.allows(q.attack)) continue;
    if (s.left) {
      if (q.attack === 'aspergill') s.dot(q, SAINT, 0.354, 2.18, CONTACT);
      else if (q.attack === 'choir') s.dot(q, IVORY, 0.287, 1.93, RAY);
      else s.dot(q, q.kind === 'shell' ? IRON : SAINT, q.attack === 'verdict' ? 0.42 : 0.24, 1.47, BEAD);
    }
    alive++;
  }
  for (const q of list) {
    if (!q.alive || (q.kind === 'missile' && !q.launched) || !s.app.allows(q.attack) || !s.left) continue;
    cast(s, q, s.left - Math.ceil(s.left / alive--));
  }
  if (s.left) altar(s, d);
  if (s.left) pressure(s, d);
  if (s.left) oilBed(s, d);
}
export const foundry = {
  verdict,
  diesIrae: mechanisms,
  benediction: blessing,
  crucible: mechanisms,
  prostration: mechanisms,
};
