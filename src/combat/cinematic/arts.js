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
import { bevel, footfall, whisk, pressure } from './trace.js';
import { wick, catchLight, corona, flakes, heelDust } from './ceremony.js';

import { artKey } from './steel.js';
import { CONTACT } from './strokes.js';

// During a blink both actor and sword are hidden. Only a measured impact
// from an earlier pass may outlive it. Never interpolate through that gap.
function toneFor(a) {
  if (a === 'counter' || a === 'heavensplit') return IRON;
  if (a === 'riposte') return GOLD;
  if (a === 'skyfall') return FIRE;
  if (a === 'severing' || a === 'rising') return MOON;
  if (a === 'falling') return JADE;
  return CODE;
}
export function artPlayer(s, f) {
  const h = s.hero;
  if (f.hidden || !h.drawn || !s.app.allows(artKey(f))) return;
  const u = sat(f.t / f.dur),
    a = f.art,
    n = f.i,
    storm = f.n > 4 && n >= 2 && n < f.cuts - 1;
  const b = h.now,
    tip = b.tip,
    base = b.base,
    ink = storm ? GOLD : toneFor(a);
  const split = a === 'falling' || a === 'heavensplit',
    vault = a === 'rising',
    bolt = a === 'thrust';
  const long = a === 'severing' || a === 'passing',
    w = storm ? 0.79 : 1;
  s.axis(f.d.x, f.d.z);
  if (f.ph === 3) {
    // Wind the light against the direction of the last pass. Separate
    // paths for the two hands and a flare on the actual moving steel.
    const g = soft(u);
    s.line(base, tip, ink, EDGE, 0.108 + 0.066 * g, 0.59 + g, 0.156, 0.32 + 1.24 * g);
    const mid = s.mix(base, tip, bolt ? 0.93 : long ? 0.15 : 0.65);
    if (g > 0.43) s.dot(mid, IVORY, 0.12 + 0.14 * g, 2.12 * g, CONTACT);
    for (let i = 0; i < s.count(5, 2) && s.left; i++) {
      const v = fract(u + 0.2 * i),
        side = i % 2 ? 1 : -1;
      const high = split ? -0.86 : vault ? 0.56 : side * 0.37,
        l = 1 - v;
      const p = s.at(mid, l * side * (bolt ? 0.27 : 0.55), l * high, -l * (long ? 1.26 : 0.59));
      const k = s.at(p, -0.14 * l * side, 0.184 * l, 0.24 * l);
      s.line(k, p, i === 0 ? STEEL : ink, THREAD, 0.172, 0.44 + wave(v) * 0.94);
      if (!s.low && s.left) s.line(s.mix(mid, k, 0.54), k, ink, THREAD, 0.126, 0.93 * g, 0.131, 0.43);
    }
    return;
  }
  const art = f.ph >= 4,
    dash = f.ph === 1 || f.ph === 4;
  if (!art && f.ph !== 1 && f.ph !== 2) return;
  const t = dash ? 1 : 1 - gate(u, 0.08, 0.89);
  if (t < 0.04) return;
  s.line(tip, s.mix(base, tip, 0.12), STEEL, CONTACT, 0.223 * w, 1.88 * t, 0.135, 0.98 * t);
  if (s.left) s.line(s.mix(base, tip, 0.86), base, ink, EDGE, 0.256 * w, 1.57 * t, 0.122, 0.46 * t);
  if (!dash && art && long) {
    // In the held pose the scored line burns back toward the target, then
    // hangs as broken pinpoints. Delay the hit until the game awards it.
    const height = a === 'severing' ? 1.2 : 1.12;
    const r = s.off(f.B, 0, height),
      l = s.off(f.A, 0, height),
      m = s.mix(l, r, 0.49);
    if (a === 'severing') {
      // Two small cold notches travel IN during the hold. The first
      // outward light must wait for the actual delayed hit.
      const fold = gate(u, 0, 0.91),
        cool = (1 - gate(u, 0.62, 0.93)) * (0.36 + 0.64 * gate(u, 0, 0.29));
      for (let j = -1; j < 2 && s.left; j += 2) {
        const end = j < 0 ? l : r,
          arc = s.at(s.mix(m, end, 0.55), j * 0.19, 0.56 * (1 - fold));
        const a = s.q(m, arc, end, 0.92 - 0.59 * fold);
        const b = s.q(m, arc, end, 1 - 0.36 * fold);
        s.line(a, b, BLUE, EDGE, 0.263, 1.43 * cool, 0.098, 0.66 * cool);
        if (s.left && !s.low) {
          s.line(a, s.at(a, -0.38 * j, 0.61 - 0.28 * fold, -j * 0.21), STEEL, THREAD, 0.162, 1.94 * cool);
          if (s.left) s.dot(a, MOON, 0.189, 1.96 * cool, CONTACT);
        }
      }
    }
    const g = 1 - gate(u, 0.31, 0.96);
    if (s.left) s.line(s.mix(m, r, g), s.mix(m, l, g), ink, EDGE, 0.172, 1.26 * g, 0.122, 0.74 * g);
    if (!s.low && s.left) wick(s, r, m, u, IVORY, 0.153, 1.6, 0.31);
    for (let i = 0; i < s.count(6, 2) && s.left; i++) {
      const dot = s.mix(l, r, 0.14 + 0.77 * rand(i + 1));
      dot.y += 0.13 * u * sin(i * 2.01);
      s.dot(dot, ink, 0.116, (0.76 + 0.41 * sin(i + u * 9)) * t, CHIP);
    }
    return;
  }
  if (!dash) return;
  if (art && (vault || split)) {
    // Vault and split describe opposite changes of height. Avoid a fake
    // circular slash when the sword is carried rather than swung.
    turn(s, h, f, ink, split);
    if (s.left && b.body.y > 0.22) {
      const p = s.at(b.body, vault ? 0.18 : -0.19, 0.29, -0.12);
      const k = s.at(p, 0, vault ? -0.25 : 0.36, -0.25),
        z = s.at(p, 0.12, vault ? -0.54 : 0.78, -0.39);
      s.bend(p, k, z, ink, THREAD, 0.178, 1.36, s.count(4, 2));
      if (s.tick) s.bit(p, -s.x, 0.64, -s.z, ink, vault ? "'" : ',', 0.21, -6);
    }
  } else {
    const count = s.count(storm ? 2 : 4, 1),
      height = b.body.y - f.A.y;
    const d = hypot(b.body.x - f.A.x, height, b.body.z - f.A.z);
    if (d < 0.21) return;
    const r = min(1, (art ? (long ? 5.31 : 3.24) : storm ? 1.18 : 2.34) / d);
    const p = s.mix(base, tip, bolt ? 0.81 : 0.41);
    for (let i = 0; i < count && s.left; i++) {
      const j = i % 2 ? 1 : -1;
      const q = s.at(p, j * i * 0.091, i === 0 ? 0 : j * (0.106 + 0.076 * i), -0.21 * i);
      const end = s.mix(b.body, f.A, r * (1 - i * 0.14));
      const z = s.off(end, q.x - b.body.x, q.y - b.body.y + i * 0.043 * j, q.z - b.body.z);
      s.line(
        q,
        z,
        i % 3 ? STEEL : ink,
        bolt ? RUSH : THREAD,
        (i === 0 ? 0.237 : 0.134) * w,
        i === 0 ? 1.69 : 1.04,
        0.067,
        0.28,
        i
      );
    }
    if (art && bolt && s.left) {
      const k = s.at(tip, 0, 0, -0.66),
        z = s.at(tip, 0, 0, -1.22);
      s.line(tip, k, IVORY, CONTACT, 0.184, 1.99, 0.158, 0.88);
      if (s.left) s.line(k, z, CODE, RIFT, 0.167, 1.54);
    }
  }
}

// Smooth the discontinuity between the raised pose and the descent. The
// outer end is the last measured point in this swing, never a blink sample.
function turn(s, h, f, ink, down) {
  if (!h.n) return;
  const b = h.now;
  let z = b.tip,
    k = b.tip;
  const life = down ? 0.083 : 0.118;
  let dist = 0;
  for (let i = 0; i < min(h.n, 11); i++) {
    const old = h.past[i],
      dt = s.now - old.at;
    if (dt > life || dt > f.t + 0.012 || old.step !== b.step) break;
    const ds = z.distanceTo(old.tip);
    if (ds < 0.027) continue;
    if (dist > 0 && down && old.tip.y + 0.13 < z.y) break;
    if (dist > 0 && (dist + ds > 3.72 || old.tip.distanceToSquared(b.tip) < z.distanceToSquared(b.tip))) break;
    k = z;
    z = old.tip;
    dist += ds;
  }
  if (dist < 0.046) return;
  const n = s.count(6, 3);
  const m = s.mix(b.tip, z, 0.48);
  if (k !== b.tip) m.lerp(k, 0.69);
  else m.lerp(s.mix(b.base, b.tip, 0.38), -0.13);
  const t = sat(dist / 1.6);
  s.bend(b.tip, m, z, ink, EDGE, 0.209 + 0.049 * t, 1.23 + 0.22 * t, n, 0.18, 0.17);
  if (!s.low && dist > 0.5 && s.left) {
    const end = s.q(b.tip, m, z, 0.81);
    const base = s.mix(b.tip, b.base, 0.2);
    const h0 = s.mix(m, base, 0.21);
    s.bend(base, h0, end, down ? IVORY : STEEL, THREAD, 0.126, 1.21, 4, 0.21, 0.29);
  }
}

// A flash cut's position is the closest point of the actual route to the
// opponent. The final stroke uses the combat event's own target instead.
export function artHit(s, q, index) {
  const a = q.art,
    t = q.age,
    p = q.p,
    final = q.peak,
    rapid = q.rapid;
  if (
    (index > 0 && t > (rapid ? 0.066 : final ? 0.29 : 0.143)) ||
    index > 1 ||
    t > (final ? 0.6 : rapid ? 0.136 : 0.286)
  )
    return;
  const long = a === 'severing' || a === 'passing',
    down = a === 'heavensplit' || a === 'falling';
  const air = a === 'heavensplit' || a === 'severing' || a === 'skyfall';
  const bolt = a === 'thrust',
    vault = a === 'rising',
    answer = a === 'counter' || a === 'riposte';
  const ink = rapid ? GOLD : toneFor(a),
    edge = answer ? IVORY : STEEL;
  const u = sat(t / (final ? 0.216 : rapid ? 0.091 : 0.144)),
    heat = 1 - gate(u, 0.07, 1);
  const size = final ? (air ? 1.42 : 1.16) : rapid ? 0.71 : 0.92;
  const j = q.index % 2 ? 1 : -1,
    reach = size * (0.33 + 0.87 * out(u));
  s.face(q.yaw);
  if (heat > 0.02) {
    s.dot(p, edge, 0.282 * size, 2.37 * heat, CONTACT);
    if (final && down && !air && s.left && q.trough.y > p.y + 0.23 && q.trough.distanceToSquared(p) < 25) {
      // The last measured fragment of a downward path lasts through the
      // opening of the hit stop. Let it retract into the contact.
      const a = s.mix(q.trough, p, gate(t, 0, 0.116)),
        m = s.at(s.mix(a, p, 0.57), -0.194, 0.061, -0.157);
      const g = 1 - gate(t, 0.017, 0.107);
      s.bend(p, m, a, ink, EDGE, 0.245 * size, 1.68 * g, s.count(5, 2), 0.35, 0.38);
      if (s.left && !s.low) s.line(s.mix(a, m, 0.65), a, IVORY, THREAD, 0.133, 1.19 * g);
    }
    if (final && s.left) s.heat(p, 0.51 * size, 1.09 * heat, ink === IRON ? 'fire' : 'steel');
    for (let side = -1; side < 2 && s.left; side += 2) {
      const k = reach * side;
      const rise = !final ? 0.41 * j : down ? -1.08 : vault ? 0.87 : bolt ? 0.085 : answer ? 0.54 * j : 0.082;
      const sideK = !final ? 0.71 : bolt ? 0.096 : answer ? 0.87 : vault ? 0.39 : down ? 0.126 : 0.213;
      const z = s.at(p, sideK * k, rise * k, k * (final ? (long ? 1.96 : bolt ? 1.41 : down ? 0.214 : 0.53) : 0.49));
      if (final && down && side > 0) z.y = max(0.112, z.y);
      s.line(p, z, edge, CONTACT, (final ? 0.252 : 0.179) * size, 2.04 * heat, 0.093, 0.43 * heat);
      if (s.left && (!s.low || final)) {
        const b = s.at(z, side * 0.17 * size, 0.128 * j, -0.41 * size);
        s.line(s.mix(p, z, 0.21), b, ink, bolt ? RIFT : EDGE, 0.213 * size, 1.76 * heat, 0.058, heat * 0.55);
      }
      if (final && !s.low && s.left && (bolt || vault || answer)) {
        const target = s.at(
          p,
          side * (bolt ? 0.87 : 1.07) * reach,
          (vault ? 0.61 : answer ? -0.22 : -0.141) * reach,
          -0.54 * reach
        );
        const bend = s.at(z, side * reach * 0.47, 0.24 * reach, bolt ? -0.31 : 0);
        s.bend(s.mix(p, z, 0.42), bend, target, ink, bolt ? RIFT : THREAD, 0.166, 1.47 * heat, 4);
      }
    }
  }
  const v = sat(t / (final ? 0.53 : rapid ? 0.117 : 0.263)),
    last = 1 - gate(v, 0.147, 0.983);
  if (final && a === 'severing' && s.left && t < 0.53) {
    // Cut back out along the flight path on both sides of the head.
    // The entry and exit have different lengths. Keep the far tip short
    // of the held pose. Draw the pressure crest ahead of the loose ice.
    const x = p.x - q.trough.x,
      z = p.z - q.trough.z;
    const run = hypot(x, z),
      slope = max(-0.44, min(0.44, (p.y - q.trough.y - 1.2) / max(0.31, run)));
    const g = (0.32 + 0.68 * gate(t, 0, 0.107)) * (1 - gate(t, 0.178, 0.414));
    const release = out(t / 0.28),
      clear = gate(t, 0.069, 0.413);
    for (let j = -1; j < 2 && s.left; j += 2) {
      const d = j * (j < 0 ? max(2.38, min(5.4, run + 0.59)) : 4.62);
      const rise = j < 0 ? 0.68 : -0.37;
      const base = s.at(p, 0, 0.122, 0);
      const k = s.at(p, -0.17 * j, 0.23 + 0.5 * slope * d + 0.56 * rise * release, 0.5 * d);
      const end = s.at(p, j * 0.121, slope * d + rise * release, d);
      const head = 0.38 + 0.62 * release;
      const front = s.q(base, k, end, head);
      const body = s.q(base, k, end, clear * 0.99);
      // Keep the tip needle-thin. Several little teeth rapidly lose
      // alignment as the middle opens and the weight falls out of it.
      const heel = s.mix(front, body, 0.31);
      const point = s.at(front, 0.12 * j, 0.16 * rise, 0.68 * j * (1 - clear));
      s.line(body, front, BLUE, EDGE, 0.141, g, 0.242, 1.67 * g);
      if (s.left) s.line(heel, point, STEEL, CONTACT, 0.227, 2.15 * g, 0.046, 1.32 * g);
      if (s.left)
        s.line(
          heel,
          s.at(heel, 0.72 * j, rise * 0.66 - 0.06, -j * (0.46 + 0.82 * release)),
          MOON,
          THREAD,
          0.225,
          g * 1.91,
          0.055,
          0.65 * g
        );
      if (!s.low && s.left) {
        const chip = s.mix(heel, body, 0.43);
        s.line(chip, s.at(chip, 0.49 * j, 0.57 * rise, -0.77 * j), BLUE, RIFT, 0.213, 1.57 * g, 0.06, 0.43 * g);
        if (s.left) s.line(heel, s.at(heel, -j * 0.43, -1.31 * rise, -0.82 * j), STEEL, THREAD, 0.164, 1.74 * g);
        if (s.left) s.line(front, s.at(heel, -j * 0.23, 0.27 * rise, -0.23 * j), IVORY, THREAD, 0.135, 1.84 * g);
      }
    }
    for (let i = 0; i < s.count(12, 4) && s.left; i++) {
      const j = i % 2 ? 1 : -1,
        f = rand(i + 73),
        u = sat((t - 0.024 - 0.071 * f) / (0.29 + 0.135 * rand(i + 104)));
      if (u <= 0 || u >= 1) continue;
      const a = out(u),
        d = j * (1.77 + 2.42 * f) * (0.49 + 0.76 * a);
      const point = s.at(
        p,
        (rand(i + 31) - 0.5) * 3.34 * a,
        0.24 + d * slope + (0.54 + rand(i + 163) * 2.78) * a - 4.15 * u * u,
        d
      );
      const tip = s.at(point, j * 0.12, 0.26 * u - 0.21 * j, -j * (0.19 + 0.76 * f) * (1 - 0.79 * u));
      const h = (1 - gate(u, 0.37, 1)) * gate(u, 0, 0.31);
      s.line(point, tip, i % 3 ? MOON : BLUE, i % 4 ? CHIP : EDGE, 0.133 + 0.101 * f, 1.79 * h, 0.053, 0.45 * h);
    }
  }
  if (final && air && down && t < 0.49 && s.left) {
    // The first fragment follows the raised blade, all the way back to
    // the launch point when the fast sweep spans several metres per frame.
    // As pressure reaches the cheek it parts like two curls of hot metal.
    const h = 1 - gate(t, 0.113, 0.454),
      k = out(t / 0.451);
    const high = ok(q.trough) && q.trough.y > p.y + 0.84 && q.trough.distanceToSquared(p) < 120 ? q.trough : q.to;
    const top = s.mix(high, p, gate(t, 0.043, 0.401));
    const m = s.at(s.mix(top, p, 0.39), 0.236, 0.36, -0.47);
    if (top.y > p.y + 0.21) {
      s.bend(p, m, top, FIRE, FLAME, 0.594, 1.97 * h, s.count(5, 2), 0.52, 0.77);
      if (!s.low && s.left) s.line(s.mix(p, top, 0.26), top, IVORY, SHINE, 0.28, 1.83 * h, 0.081, 0.86 * h);
      if (!s.low && s.left) {
        const tear = s.mix(top, p, 0.23 + 0.53 * k);
        s.line(
          s.at(tear, -0.19, 0.05, 0.15),
          s.at(top, -0.29 - 0.16 * k, 0.088, 0.16),
          RED,
          THREAD,
          0.274,
          1.84 * h,
          0.09,
          0.66 * h
        );
      }
    }
    for (let side = -1; side <= 1 && s.left; side += 2) {
      // Shards must be able to leave a broad animal's silhouette. Drive
      // them up and back along the incident vector, then curl down in air.
      const start = s.mix(p, top, 0.12);
      const a = s.at(start, 0.128 * side, 0.38, -0.094);
      const mid = s.at(p, 1.81 * side, side > 0 ? 3.18 : 2.09, -0.21 - side * 0.72);
      const z = s.at(p, side * (side > 0 ? 3.22 : 3.48), 0.51 - 1.04 * k, -1.21 + side * 0.89);
      s.ribbon(
        a,
        mid,
        z,
        0.28 + 0.72 * k,
        0.025 + gate(t, 0.083, 0.467) * 0.96,
        side < 0 ? IRON : FIRE,
        EDGE,
        0.336,
        1.89 * h,
        s.count(6, 2),
        0.41
      );
      if (!s.low && s.left) {
        const root = s.q(a, mid, z, 0.18 + 0.77 * k);
        s.line(root, s.at(root, 0.47 * side, -0.61 * k, -0.42), GOLD, CHIP, 0.26, 1.64 * h);
        if (s.left) {
          const low = s.q(a, mid, z, 0.44 + 0.32 * k);
          s.line(
            low,
            s.at(low, side * (0.76 + 0.43 * k), 0.91 - 0.21 * k, -0.63),
            FIRE,
            THREAD,
            0.28,
            h * 1.74,
            0.076,
            h * 0.46
          );
        }
      }
    }
  }
  if (final && s.left && down && t > 0.026) {
    // Falling Leaf splits into little turned edges. Heaven Splitter
    // leaves a hotter falling seam at the height of the target.
    const lift = s.at(p, 0.09, 0.54 * size, -0.24);
    const end = s.at(p, 0.14, -0.87 * size, 0.41);
    s.line(s.mix(lift, end, v), end, ink, air ? FLAME : EDGE, 0.263 * size, 1.67 * last, 0.126, 0.43 * last);
    if (s.left && !s.low && air) s.line(s.mix(lift, p, v), s.at(p, -0.27, -0.74, 0.42), FIRE, MIST, 0.456, last * 0.87);
  }
  if (final && answer && q.count > 1 && s.left && t < 0.412) {
    // Trace the last pass out of the contact. Cooler torn foil lags
    // behind the leading edge and falls away from the actors.
    const c = a === 'counter',
      rise = gate(t, 0, 0.066),
      h = (1 - gate(t, 0.064, 0.402)) * (0.34 + 0.66 * rise);
    const length = (c ? 3.08 : q.count > 4 ? 3.64 : 2.84) * (0.41 + 0.59 * out(t / 0.29));
    const gap = gate(t, 0.079, 0.352),
      tilt = c ? 0.69 : -0.34;
    const root = s.at(p, 0, 0, 0.09 * length),
      k = s.at(p, c ? 0.28 : -0.19, tilt * 0.44, 0.53 * length);
    const head = s.at(p, c ? -0.16 : 0.27, tilt + 0.081 * rise, length);
    s.ribbon(root, k, head, gap, 1, ink, THREAD, 0.178, 1.51 * h, s.count(4, 2), 0.35);
    if (s.left) s.line(s.q(root, k, head, 0.78 + 0.21 * gap), head, IVORY, EDGE, 0.114, h, 0.056, h * 1.44);
    const n = s.count(q.count > 4 ? 9 : 6, 3);
    for (let i = 0; i < n && s.left; i++) {
      const d = rand(i + 19),
        v = out(t / (0.26 + 0.12 * d)),
        flip = i % 2 ? 1 : -1;
      const distance = i % 3 === 1 ? -1.78 - 0.69 * d : length * (0.41 + 0.44 * d);
      const r = s.at(
        p,
        flip * v * (0.24 + 0.43 * rand(i)),
        tilt * distance * 0.31 + v * (1.47 * d - 0.42) - 3.9 * t * t,
        distance * (0.45 + 0.59 * v)
      );
      const z = s.at(r, 0.097 * flip, 0.06 * flip, -distance * (i % 3 === 1 ? 0.31 : 0.188) * (1 - 0.85 * gap));
      const a = h * (1.35 - 0.43 * d);
      s.line(r, z, i % 5 ? ink : IVORY, i % 3 ? CHIP : THREAD, 0.145, a, 0.048, a * 0.34);
    }
  }
  if (final && answer && a === 'counter' && s.left && u > 0.22) {
    const a = s.at(p, 0.125, -0.089, -0.86),
      z = s.at(p, -0.23, 0.31, 1.57);
    wick(s, a, z, v, IRON, 0.224, 1.88, 0.46, SHINE);
  }
  for (let i = 0; i < s.count(final ? 13 : rapid ? 3 : 5, final ? 4 : 2) && s.left; i++) {
    const b = spin(i + q.index) + q.yaw,
      speed = (1.43 + 2.94 * rand(i + 1)) * size;
    const h = final ? (vault ? 2.76 : down ? -0.9 : long ? 0.36 : 1.21) : 0.32;
    const f = final && (bolt || long) ? 2.42 * rand(i) : 0;
    const x = sin(b) * speed + s.x * f,
      z = cos(b) * speed + s.z * f,
      y = h + 1.54 * sin(i * 1.74);
    const hot = i % 3 ? ink : edge,
      g = last * (0.73 + 0.52 * rand(i + 7));
    const age = t - 0.011 * (i % 6);
    if (final && a === 'falling' && age > 0 && i % 2 === 0) {
      const at = s.off(p, x * age, y * age - 1.13 * age * age, z * age);
      const side = i + age * 13.41;
      s.line(
        at,
        s.off(at, 0.181 * cos(side), 0.183 * sin(side), 0.12 * sin(side)),
        i % 4 ? IVORY : JADE,
        CHIP,
        0.152,
        1.42 * g
      );
    } else s.kick(p, x, y, z, age, vault ? 10 : 13.7, hot, 0.132 * size, g * 1.27, 0.052, bolt ? RIFT : THREAD);
    if (i < (final ? 5 : 2) && t < 0.04 && s.tick)
      s.bit(p, x * 0.71, y, z * 0.71, ink, i % 2 ? '.' : "'", 0.14 + 0.064 * size, -10);
  }
}
