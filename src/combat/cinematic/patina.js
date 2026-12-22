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
import { wind } from './foundry.js';
import { CONTACT } from './strokes.js';

// Cathedral foundry. Warm white glass heats first at the joint or the real
// outlet. Cooling cuts to orange, then black chips against the floor.
function port(s, d, part) {
  return d.tellPoint(part, s.pt());
}
function heatStroke(s, c, d, e) {
  const name = c.name,
    t = c.after;
  const jet = name === 'thurible',
    blade = name === 'sanctus',
    bell = name === 'requiem',
    push = name === 'anathema' && c.last;
  const p = blade ? c.pose.tip : port(s, d, c.part),
    x = c.pose.spine,
    boot = c.part === 'footR';
  const burn = gate(t, -0.22, -0.03) * (1 - gate(t, 0.018, c.last ? 0.23 : 0.14));
  if (jet && c.b.fsJet) {
    // Read the true vent position and vector after the booster animation,
    // including a vertical kick. Keep this separate from the hand path.
    const label = c.b.fsJet.part;
    for (let i = 0; i < 10; i++) {
      const q = e.nozzles.latest(i);
      if (!q.live || q.age > 0.047) break;
      if (q.name !== name || q.tag !== label) continue;
      const a = q.p,
        k = q.a,
        l = (c.last ? 2.36 : boot ? 1.64 : 1.24) * (0.23 + 0.77 * k);
      const x = l * q.vx,
        y = l * q.vy,
        z = l * q.vz;
      s.line(a, s.off(a, x, y, z), IVORY, FLAME, 0.297, 1.85 * k, 0.098, 0.59 * k);
      const core = s.off(a, x * 0.39, y * 0.39, z * 0.39);
      for (let j = 0; j < s.count(5, 2) && s.left; j++) {
        const side = j & 1 ? 1 : -1,
          u = 0.92 + 0.27 * sin(31 * s.now + 5.46 * j);
        const at = s.at(
          s.off(a, x * u, y * u, z * u),
          side * (0.17 + 0.24 * rand(j)),
          0.35 * sin(j + 13 * s.now),
          -0.09
        );
        const knot = s.at(core, side * (0.16 + 0.051 * j), 0.085 * cos(s.now * 12 + j), 0.087);
        s.bend(core, knot, at, j % 2 ? IRON : SAINT, FLAME, 0.228, 1.39 * k, s.count(3, 1), 0.17, 0.19, j);
        if (!s.low && s.left) s.line(at, s.off(at, x * 0.14, y * 0.14, z * 0.14), IRON, CHIP, 0.124, 1.14 * k);
      }
      if (s.bits) shed(s, core, IRON, '/', 1.92, 1.76, s.now * 7);
      break;
    }
  }
  if (blade && burn > 0.05) {
    const root = d.handPoint('R', s.pt());
    // The backhand cools. The thrust is narrow, with two lines of air
    // broken sideways off the point. Leave the actual blue tell alone.
    const tint = c.i === 1 ? STEEL : SAINT;
    s.line(p, root, IVORY, CONTACT, 0.235, 1.94 * burn, 0.13, 0.65 * burn);
    if (s.left) follow(s, c, 'tip', tint, EDGE, c.last ? 0.238 : 0.318, burn * 1.87, 0.186, 0.22, 10);
    if (c.last && c.hasPin && s.left) {
      const tip = c.pin.tip,
        u = out(t / 0.192);
      for (let side = -1; side <= 1 && s.left; side += 2) {
        const a = s.at(tip, side * (0.09 + 0.26 * u), 0.068 * side, -0.12);
        const b = s.at(a, side * (0.15 + 0.89 * u), 0.21 * side, -0.82 * u);
        s.bend(
          a,
          s.at(a, side * 0.54, 0.085, -0.16),
          b,
          side < 0 ? IRON : IVORY,
          EDGE,
          0.238,
          1.78 * burn,
          s.count(4, 1),
          0.19,
          0.36
        );
      }
    } else if (!c.last && c.n > 1 && s.left) {
      const side = c.i === 0 ? 1 : -1;
      const a = c.pose.tip,
        b = c.past[0].tip;
      const old = c.past[min(c.n - 1, s.count(5, 3))];
      const l = old.tip,
        travel = a.distanceTo(l);
      if (old.strike === c.i && travel < 5.5 && travel > 0.19) {
        const v = burn * gate(travel, 0.15, 1.17);
        const z = s.mix(l, root, 0.26),
          edge = s.mix(a, root, 0.24);
        const k = s.at(s.mix(b, root, 0.17), side * 0.056, 0.152 * side, -0.131);
        s.bend(edge, k, z, IRON, THREAD, 0.227, 1.46 * v, s.count(6, 2), 0.16, 0.21);
        if (!s.low && s.left) {
          const lead = s.mix(a, b, 0.31);
          s.line(a, lead, GOLD, SHINE, 0.163, v * 1.94, 0.062, v * 0.83);
          if (s.left) s.line(s.at(lead, 0, 0.14), s.at(z, 0, 0.19), tint, CHIP, 0.163, v * 1.22, 0.046, 0.51 * v);
        }
      }
    }
  } else if (!blade) {
    if (push || (bell && c.last)) wind(s, p, c.open, 1.03);
    if (burn > 0.05 && s.left) {
      const part = boot ? 'foot' : 'tip';
      follow(s, c, part, jet ? IRON : SAINT, RUSH, 0.221, burn * 1.21, 0.13, 0.16, 6);
      if (s.left) s.line(p, s.mix(p, x, 0.64), SAINT, EDGE, 0.177, burn * 1.12, 0.071, 0.26 * burn);
    }
  }
  if (!c.hasPin || t < 0 || t > 0.63 || !s.left) return;
  const q = c.pin.tip;
  if (bell && c.last) {
    const a = e.world.latest();
    const root = a.live && a.age <= t + 0.064 && a.located ? a.p : s.flat(c.pin.base, 0, 0.089, c.b.zone?.fwd ?? 0.9);
    splitGround(s, root, t / 0.609, 2.34, s.count(5, 2), IRON, 1.18, 0.44, 0.28, CHIP, 0.91);
    if (s.left) spall(s, root, t, SAINT, CHIP, s.count(13, 4), 5.16, 4.9, 2.73, 19, 0.537, 1.31);
    return;
  }
  if (push) {
    // Two open palms. A short telescoping cuff of compressed air
    // brackets the actual shove, shedding splinters off its sides.
    const origin = q;
    const v = 1 - gate(t, 0.054, 0.282),
      u = out(t / 0.208);
    for (let side = -1; side <= 1 && s.left; side += 2) {
      const start = s.at(origin, side * 0.24, -0.13, -0.053);
      const lead = s.at(origin, side * (0.3 + u * 0.91), 0.29 + side * 0.09, u * 1.73);
      const bend = s.at(origin, side * (0.63 + 0.56 * u), -0.22, u * 0.63);
      s.bend(lead, bend, start, side === -1 ? IVORY : SAINT, RUSH, 0.325, 1.89 * v, s.count(4, 2), 0.56, 0.59);
      if (!s.low && s.left) {
        s.bend(
          s.at(lead, 0, 0.22),
          s.at(bend, side * 0.13, 0.36, 0.23),
          s.at(start, 0, 0.16),
          STEEL,
          THREAD,
          0.213,
          1.44 * v,
          3,
          0.28,
          0.23
        );
        if (s.left)
          s.bend(
            lead,
            s.at(lead, side * 0.12, -0.67, -0.08),
            s.at(lead, -side * 0.51, -0.89, -0.09),
            IRON,
            CHIP,
            0.207,
            1.53 * v,
            3,
            0.15,
            0.28
          );
      }
    }
  }
  if (s.left)
    spall(
      s,
      q,
      t,
      jet ? IRON : SAINT,
      blade ? EDGE : CHIP,
      s.count(c.last ? 12 : 6, 3),
      c.last ? 6.18 : 4.72,
      2.91,
      blade ? 1.21 : 2.06,
      17,
      c.last ? 0.4 : 0.26,
      1.11,
      c.i + 5
    );
}
function furnace(s, q) {
  const a = q.p,
    b = q.to,
    k = q.b,
    r = q.a * 0.5;
  s.axis(b.x - a.x, b.z - a.z);
  // Three reads from the real nozzle. The white pilot, two rolling
  // sheets of flame and torn tips that die at the leading limit.
  s.line(a, s.mix(a, b, 0.38), SAINT, FLAME, 0.287, k * 1.74, 0.318, 0.71 * k);
  if (k <= 0.17) return;
  for (let dir = -1; dir <= 1 && s.left; dir += 2) {
    const u = s.now * 15.43 + dir * 1.69;
    const end = 0.786 + 0.11 * sin(u * 1.51) + 0.086 * cos(u);
    const rim = s.at(s.mix(a, b, end), dir * r * (0.47 + 0.33 * sin(u)), 0.31 + 0.47 * cos(u));
    const lip = s.at(s.mix(a, b, 0.51), dir * r * (0.37 + 0.52 * cos(u * 0.81)), 0.24 + 0.72 * sin(u));
    s.bend(s.mix(a, b, 0.17), lip, rim, dir < 0 ? IRON : FIRE, FLAME, 0.494, 1.26 * k, s.count(3, 1), 0.81, 0.63);
    if (s.left)
      s.bend(
        rim,
        s.at(rim, -dir * 0.26, 0.46, 0.38),
        s.at(b, dir * 0.53 + 0.24 * sin(u), 0.64 + 0.61 * cos(u)),
        IRON,
        FLAME,
        0.379,
        1.17 * k,
        s.count(2, 1),
        0.28,
        0.16
      );
  }
  if (s.left) {
    const f = s.now * 23.63;
    s.bend(
      s.at(b, 0.17 * sin(f), 0.29),
      s.at(s.mix(a, b, 0.691), 0.42 * cos(f), 0.25 + 0.44 * sin(f)),
      s.mix(a, b, 0.332),
      FIRE,
      FLAME,
      0.592,
      1.33 * k,
      s.count(3, 1),
      0.92,
      0.73
    );
  }
  const n = s.count(8, 4);
  for (let j = 0; j < n && s.left; j++) {
    const u = fract(s.now * (1.69 + 0.53 * rand(7 + j)) + j * 0.618),
      side = j & 1 ? 1 : -1;
    const dx = side * (0.37 + 0.56 * rand(j)) * r * u,
      dy = 0.54 * sin(u * 7.24 + j * 0.68) * u;
    const x = s.at(s.mix(a, b, u), dx, dy + 0.37 * u);
    const v = s.at(s.mix(a, b, max(0, u - 0.34)), dx * 0.43, -0.21 * dy);
    const heat = k * (0.62 + 0.84 * wave(u));
    s.bend(
      x,
      s.at(s.mix(v, x, 0.54), dx * 0.67, 0.45 * u),
      v,
      j % 3 ? FIRE : IRON,
      FLAME,
      0.249 + 0.437 * u,
      heat,
      s.count(2, 1),
      0.47,
      0.26,
      j
    );
    if (s.left && !s.low && j % 2 === 0) {
      s.line(s.flat(x), s.flat(v), IRON, GRAIN, 0.283, heat * 0.61);
      if (s.bits) shed(s, x, IRON, '+', 2.74, 1.35, s.now * 13 + j, 1);
    }
    if (!s.low && s.left && u > 0.36) {
      const tongue = s.at(x, side * 0.123, 0.32 + 0.48 * u, -0.17);
      s.line(x, tongue, IRON, FLAME, 0.183 + 0.116 * u, k * 1.37, 0.059, k * 0.46, j);
    }
  }
}
function bellBeam(s, q, c) {
  const a = q.p,
    b = q.to,
    k = q.b,
    thin = q.tag === 'laser',
    chest = q.c === 'core',
    pair = q.c === 'twin';
  const r = thin ? 0.086 : q.a * (chest ? 0.29 : 0.36);
  const sides = pair ? s.count(3, 1) : s.count(7, 2);
  s.axis(b.x - a.x, b.z - a.z);
  s.line(
    a,
    b,
    thin ? GLARE : SAINT,
    RAY,
    thin ? 0.157 : chest ? 0.32 : 0.193,
    1.54 * k,
    thin ? 0.125 : 0.144,
    1.25 * k
  );
  if (s.left) s.dot(a, IVORY, chest ? 0.46 : 0.26, k * 1.38, SHINE);
  if (thin && s.left) {
    s.dot(b, SAINT, 0.296, 1.37 * k, BEAD);
    if (!s.low) s.line(s.at(a, 0.089), s.at(b, 0.092), IRON, THREAD, 0.108, 0.88 * k, 0.085, 0.79 * k);
  } else {
    for (let i = -1; i <= 1 && s.left; i += 2) {
      const shift = i * r * 0.78;
      s.line(s.at(a, shift * 0.34), s.at(b, shift), i > 0 ? IRON : IVORY, EDGE, 0.149, 1.21 * k, 0.153, k * 0.76);
    }
  }
  if (!s.low && chest) s.fork(a, b, STEEL, 0.132, k, 9, 0.461, floor(18 * s.now));
  for (let i = 0; i < sides && s.left; i++) {
    const t = fract(s.now * (chest ? 1.7 : 2.46) + i * 0.586),
      x = (i % 2 ? -1 : 1) * r * (0.63 + 0.34 * wave(t));
    const head = s.at(s.mix(a, b, t), x, r * 0.53 * sin(s.now * 16 + i * 4));
    const back = s.at(s.mix(a, b, max(0, t - 0.13)), x * 0.83, 0.055);
    s.line(head, back, i % 2 ? IVORY : thin ? GLARE : IRON, SHINE, thin ? 0.122 : 0.172, k * (0.83 + 0.22 * wave(t)));
  }
  if (!s.left) return;
  // Contact stays at the endpoint even as a piece of cover gives way.
  if (thin || q.source || b.y < 0.59) {
    for (let j = 0; j < s.count(8, 3) && s.left; j++) {
      const v = fract(s.now * 4.7 + j * 0.371),
        u = wave(v),
        x = (j % 2 ? 1 : -1) * (0.46 + 0.82 * rand(j));
      const head = s.at(b, x * v, u * (0.64 + rand(j)), -v * (0.44 + 0.76 * rand(5 + j)));
      s.line(head, s.mix(head, b, 0.34), j % 3 ? IRON : IVORY, THREAD, 0.133, k * 1.19 * (1 - v));
    }
    if (s.bits) shed(s, b, SAINT, '+', 3.1, 1.79, s.now * 14, -13.2);
  }
}
function beams(s, c, d, e) {
  const q = e.beams.latest(),
    active = q.name === c.name && q.age < 0.059 && q.live;
  if (!active) {
    if (c.form) {
      const core = c.part === 'core',
        twin = c.part === 'palms';
      const p = port(s, d, c.part);
      if (twin) {
        wind(s, d.drawPoint('palmL', s.pt()), c.open, 0.92, IVORY);
        wind(s, d.drawPoint('palmR', s.pt()), c.open, 0.92, SAINT);
      } else wind(s, p, c.open, core ? 1.84 : c.part === 'eyes' ? 0.74 : 1.24, c.part === 'eyes' ? GLARE : SAINT);
      if (s.left && core) {
        drawIn(s, p, c.open, SAINT, SHINE, 1.57, 2.9, s.count(9, 2), 0.94, c.t);
        const k = gate(c.open, 0.27, 0.96);
        for (let j = 0; j < 4 && s.left; j++) {
          const a = c.t * 3.16 + j * 1.57,
            r = 0.31 + 0.69 * (1 - k);
          s.bend(
            p,
            s.at(p, r * cos(a), r * sin(a), 0.15),
            s.at(p, r * 1.63 * cos(a + 0.9), 1.66 * r * sin(a + 0.9), -0.35),
            j % 2 ? SAINT : IVORY,
            EDGE,
            0.17,
            0.93 * k,
            4
          );
        }
      } else if (!s.low && s.left && c.part === 'eyes') {
        const k = gate(c.open, 0.21, 0.82);
        for (let i = -1; i <= 1; i += 2) s.line(p, s.at(p, i * 0.55 * k, 0.02, -0.16), GLARE, EDGE, 0.128, k * 0.92);
      }
    }
    if (!c.form && q.name === c.name && s.now - q.at < 0.53 && !s.low) {
      const t = s.now - q.at;
      for (let j = 0; j < 9 && s.left; j++) {
        const f = rand(j),
          p = s.flat(s.mix(q.p, q.to, f));
        const h = 1 - gate(t, 0.04, 0.497);
        s.kick(p, 0.75 * sin(j), 1.96 + rand(j), 0.27 * cos(j), t, 13, IRON, 0.132, h * 0.82, 0.064, CHIP);
      }
    }
    return;
  }
  if (q.tag === 'flame') return furnace(s, q);
  const second = e.beams.latest(1);
  if (q.c === 'twin' && second.c === 'twin' && second.at === q.at && second.live) {
    const saved = floor(s.left * 0.5);
    s.left -= saved;
    bellBeam(s, q, c);
    s.left += saved;
    if (s.left) bellBeam(s, second, c);
  } else bellBeam(s, q, c);
}
function choir(s, c, d, e) {
  const chant = c.name === 'choir',
    tubes = c.name === 'kyrie',
    rifle = c.name === 'triptych';
  if (!c.form || c.feint) return;
  const v = c.open,
    k = gate(v, 0.24, 0.8);
  const part = port(s, d, c.part);
  if (rifle || c.name === 'aspergill') {
    const bolt = e.bolts.latest();
    if (bolt.live && bolt.name === c.name && c.t - bolt.age > c.beat.start) return;
    wind(s, part, k, rifle ? 0.89 : 1.19, rifle ? STEEL : IRON);
    if (!s.low && s.left && k > 0.34) {
      const root = c.pose.wing;
      for (let j = 0; j < 3 && s.left; j++) {
        const v = fract(0.31 * j + c.t * 2.54),
          a = s.mix(root, part, v);
        s.line(a, s.mix(root, part, max(0, v - 0.25)), j === c.i ? IVORY : IRON, EDGE, 0.136, wave(v) * 0.71);
      }
    }
  } else {
    for (let j = 0; j < 2 && s.left; j++) {
      const p = chant ? d.partPoint(j ? 'shoulderL' : 'shoulderR', s.pt()) : s.at(part, j ? 0.238 : -0.238);
      wind(s, p, v, chant ? 0.77 : tubes && c.last ? 1.45 : 1, IRON);
    }
    if (!s.low && tubes && c.last && s.left) {
      const h = gate(v, 0.71, 0.97);
      for (let j = 0; j < 5 && s.left; j++) {
        const t = fract(j * 0.37 + c.t * 1.91);
        s.line(
          s.polar(part, spin(j), 0.42, t * 1.3),
          s.polar(part, spin(j), 0.37, t * 0.78),
          SAINT,
          FLAME,
          0.136,
          h * wave(t)
        );
      }
    }
  }
}
export function volley(s, c, d, e) {
  // Shots may stay alive across several attacks. A waiting rocket has no
  // flame. The jet starts at launch and a shot cut out of the air never
  // leaves a false explosion on the floor.
  for (let i = 0; i < e.bolts.n && s.left; i++) {
    const q = e.bolts.latest(i),
      t = q.age,
      p = q.p;
    if (!q.live || t > 0.236 || !s.app.allows(q.name) || q.name === 'verdict') continue;
    const up = q.tag !== 'bolt',
      high = q.tag === 'missile';
    if (i > 0 && !high) continue;
    const h = 1 - gate(t, 0.035, 0.21);
    if (!up) s.axis(q.vx, q.vz);
    s.line(p, s.at(p, 0, up ? 0.68 : 0.067, up ? 0.17 : 0.54), IVORY, RUSH, 0.243, 1.28 * h);
    if (s.left && s.bits && t < 0.09) shed(s, p, IRON, '+', high ? -1.46 : 1.97, 2.16, t * 127, -9);
    if (!high && s.left) {
      for (let j = 0; j < s.count(5, 2) && s.left; j++) {
        const a = (j * tau) / 5,
          x = 0.54 * cos(a),
          y = 0.48 * sin(a);
        s.line(p, s.at(p, x, up ? 0.53 : y, up ? y : -0.28), j & 1 ? SAINT : IRON, SHINE, 0.137, 0.96 * h);
      }
    }
  }
  for (let i = 0; i < e.shards.n && s.left; i++) {
    const q = e.shards.latest(i),
      t = q.age,
      p = q.p;
    if (!q.live || !s.app.allows(q.name) || (q.name === 'crucible' && q.tag !== 'shell')) continue;
    if (q.tag === 'bolt') {
      spall(s, p, t, q.c ? STEEL : SAINT, SHINE, s.count(10, 3), 5.84, 2.56, 2.42, 16, 0.35, 1.24, q.at);
      continue;
    }
    if (q.tag !== 'shell' && q.tag !== 'missile') continue;
    const size = q.a,
      k = 1 - gate(t, 0.045, 0.37),
      great = size > 2.25,
      cost = s.left - s.count(great ? 22 : 11, great ? 6 : 4);
    const seed = q.at * 7;
    if (k > 0.08) {
      s.line(p, s.off(p, 0, size * (0.68 + 0.45 * k)), SAINT, FLAME, great ? 0.41 : 0.24, k * 1.23);
      for (let j = 0; j < (great ? 6 : 3) && s.left > max(cost, 0); j++) {
        const a = spin(j) + seed,
          u = rand(j + 7);
        const outer = s.polar(p, a, size * (0.32 + 0.57 * u) * out(t * 5.67), (0.21 + 0.36 * k) * size);
        s.line(outer, s.mix(p, outer, 0.29), j % 2 ? IRON : SAINT, RUSH, 0.17, k * 1.14);
      }
    }
    if (great && s.left > cost && !s.low) splitGround(s, p, t / 0.65, size, 3, IRON, 1, 0.12, 0.32, CHIP);
    if (s.left > cost) spall(s, p, t, IRON, CHIP, s.count(7, 2), 5.32, 3.47, 2.96, 16, 0.46, 0.97, seed);
  }
}
export const patina = {
  anathema: heatStroke,
  sanctus: heatStroke,
  requiem: heatStroke,
  thurible: heatStroke,
  pentecost: beams,
  absolution: beams,
  revelation: beams,
  passingBell: beams,
  triptych: choir,
  choir,
  kyrie: choir,
  aspergill: choir,
};
