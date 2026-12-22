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
import { footprints, cuttings } from './fallow.js';
import { grassFire, crucible } from './embers.js';
import { courtyardBreak, ashGust } from './courtyard.js';
// The same columns can stand in different worlds. Their material and
// fixture give the secondary reaction. Breaking a lamppost never paints
// the rectangle that an entire wall of glass would shed.
import { fixture } from './fixtures.js';
function address(s, q) {
  return (
    fixture[q.piece] ??
    (q.floor
      ? 'world-plates'
      : q.tag === 'wood'
        ? 'world-wood'
        : q.tag === 'glass'
          ? 'world-glass'
          : q.tag === 'metal'
            ? s.id === 'foundry'
              ? 'world-column'
              : 'world-vehicle'
            : 'world-rock')
  );
}
function impulse(s, q, p, sign = 1) {
  const o = q.source === 'player' ? s.p.position : q.source === 'world' ? null : s.d.position;
  if (q.vx * q.vx + q.vz * q.vz > 0.001) s.axis(q.vx * sign, q.vz * sign);
  else if (o) s.axis((p.x - o.x) * sign, (p.z - o.z) * sign);
  else s.face(spin(q.id));
}
function shower(s, q, budget, p, tone, face, style, h, r, hot, fast = false) {
  const n = min(s.count(fast ? 11 : 8, 3), s.left - budget);
  for (let j = 0; j < n && s.left > budget; j++) {
    const m = q.id * 21 + j,
      a = spin(j) * 0.81;
    const u = rand(m),
      side = sin(a - 2) * r * (1 + rand(m + 7)),
      reach = r * (0.24 + 1.94 * u);
    const vx = s.z * side + s.x * reach,
      vz = -s.x * side + s.z * reach;
    const up = (hot ? 2.91 : 1.88) * (0.66 + 0.88 * rand(m + 13));
    const t = q.age - 0.048 * rand(m);
    s.kick(
      p,
      vx,
      up,
      vz,
      t,
      hot ? 12.9 : 11.2,
      j % 3 ? tone : face,
      0.109 + rand(m + 17) * 0.075,
      h * (0.72 + 0.55 * u),
      fast ? 0.063 : 0.079,
      style
    );
    if (q.first && s.bits && j % 3 === 1) {
      const mark = style === DIGITS ? '1' : style === SHINE ? '/' : style === RIFT ? '*' : j % 2 ? '-' : '.';
      s.bit(p, vx, up * 0.86, vz, tone, mark, 0.31 + 0.11 * u, hot ? -13 : -9, false, true);
    }
  }
}
// Wen Yao's terrace. The wooden upright breaks at its foot, the four
// folded slips stay on the bar as it tips, then come free in the gust
// made by the landing. The world records the landing at mid-span.
function charm(s, q, b, p, h) {
  const post = s.g.world.destructibles?.list[q.id],
    ties = post?.def?.ties;
  const t = q.age,
    topple = q.name === 'topple';
  if (!ties || !post.pivot) return false;
  const crash =
    q.name === 'crash' && abs(p.x - post.x - q.vx * q.b * 0.5) < 0.015 && abs(p.z - post.z - q.vz * q.b * 0.5) < 0.015;
  if (!topple && !crash) return false;
  if (topple && post.state !== 1) return true;
  const hinge = post.pivot.quaternion,
    base = post.pivot.position;
  const x = post.x + base.x,
    y = post.y0 + base.y,
    z = post.z + base.z;
  if (topple && t < 0.352) {
    const a = s.flat(p, 0, 0.17),
      k = (1 - gate(t, 0.116, 0.352)) * h;
    const n = s.at(a, 0.047, 0.57 * out(t / 0.097), 0.093);
    s.line(a, n, IVORY, SHINE, 0.193, 1.92 * k, 0.098, 0.66 * k, 2);
  }
  // Use the two outer ends first at reduced quality. Keep the free
  // corners pale against the ochre wood. Red is a tiny seal only after
  // the genuine red falling-debris warning has been spent.
  for (let i = 0; i < s.count(4, 2) && s.left > b; i++) {
    const j = i === 1 ? 3 : i === 2 ? 1 : i === 3 ? 2 : 0,
      side = j < 2 ? -1 : 1;
    const a = s
      .pt()
      .copy(ties[j * 2])
      .applyQuaternion(hinge);
    const w = s
      .pt()
      .copy(ties[j * 2 + 1])
      .applyQuaternion(hinge);
    a.x += x;
    a.z += z;
    a.y = max(0.139, a.y + y);
    w.x += x;
    w.z += z;
    w.y = max(0.096, w.y + y);
    const r = rand(q.id * 7 + j),
      v = rand(q.id + j * 19);
    if (topple) {
      const glint = h * (0.93 + 0.49 * wave(t * 1.54)) * (i < 2 ? 1 : 0.65);
      s.line(a, w, i % 2 ? IVORY : PEARL, SHINE, 0.169, glint, 0.202, 0.91 * glint, j);
      if (i < 2 && !s.low && s.left > b)
        s.line(w, s.at(w, 0.141 * side, 0.103, -0.067), JADE, EDGE, 0.134, 1.16 * glint);
    } else {
      const u = sat((t - 0.052 * i) / (0.68 + 0.24 * r)),
        lift = out(u),
        fold = wave(u),
        yaw = 7.8 * u + 6 * r;
      const rx = side * (i < 2 ? 1.15 + 0.89 * v : 0.15 + 0.63 * v);
      const sway = 0.33 * fold * sin(yaw);
      const turn = gate(u, 0, 0.165);
      const paper = s.at(a, rx * lift + sway, (0.095 - a.y) * u + (0.87 + 0.42 * v) * fold, (0.34 + 1.69 * r) * lift);
      const sideFold = s.at(paper, 0.24 * sin(yaw), 0.28 * cos(yaw) * fold, 0.21 * cos(yaw + 0.37));
      const tip = s.at(sideFold, 0.203 * sin(yaw + 0.45), fold * 0.267 * cos(yaw + 0.46), 0.281 * cos(yaw + 0.96));
      const crease = s.mix(s.mix(a, w, 0.57), sideFold, turn),
        hem = s.mix(w, tip, turn);
      const light = h * (1 - gate(u, 0.71, 1)) * (1.51 + 0.32 * cos(yaw)) * (0.42 + 0.58 * gate(u, 0, 0.19));
      s.line(paper, crease, IVORY, SHINE, 0.187, 1.09 * light, 0.157, 0.79 * light, j);
      if (s.left > b) s.line(crease, hem, j % 2 ? JADE : PEARL, EDGE, 0.186, 1.27 * light, 0.134, 0.61 * light, j);
      if (s.left > b && i === 0 && u > 0.027)
        s.line(hem, s.at(hem, 0.15 * side, 0.04, 0.06), RUBY, SHINE, 0.137, 1.06 * light, 0.109, 0.67 * light);
    }
  }
  const root = topple ? p : s.at(p, 0, -0.121, q.b * 0.24);
  for (let j = 0; j < s.count(6, 2) && s.left > b; j++) {
    const t0 = t - 0.059 * rand(j + 8),
      f = rand(q.id + j + 6);
    const vx = (j % 2 ? -1 : 1) * (0.84 + 1.97 * f),
      vy = 1.84 + 2.15 * rand(j + 1),
      vz = (topple ? 0.52 : 1.42) + 1.25 * f;
    s.kick(
      root,
      s.z * vx + s.x * vz,
      vy,
      s.z * vz - s.x * vx,
      t0,
      16,
      j % 2 ? GOLD : IRON,
      0.174,
      1.36 * h,
      0.084,
      CHIP
    );
  }
  return true;
}
import { split } from './jointed.js';
function snap(s, q, b, p, u, h, group) {
  if (group === 'world-bamboo' && split(s, q, b, p, h)) return;
  if (group === 'world-shrine' && charm(s, q, b, p, h)) return;
  const bamboo = group === 'world-bamboo',
    post = group === 'world-shrine',
    tone = bamboo ? JADE : post ? PEARL : GOLD;
  const t = q.age;
  // A fibrous tear opens upward down the grain. Thin bamboo leaves catch
  // the air, pine bark carries through, charms drift on a separate beat.
  const base = s.flat(p, 0, 0.094);
  if (!q.floor && s.left > b && t < 0.31) {
    const length = (bamboo ? 0.52 : 0.94) * out(t / 0.31),
      k = h * (1 - t / 0.31);
    s.line(base, s.off(base, 0.057, length, 0.029), tone, CHIP, 0.168, 1.31 * k, 0.09, 0.47 * k);
  }
  const n = min(s.left - b, s.count(post ? 8 : 6, 3));
  for (let i = 0; i < n && s.left > b; i++) {
    const j = i + q.id * 17,
      f = rand(j),
      t0 = sat(t / (post ? 1 : 0.84));
    const a = (i & 1 ? -1 : 1) * (0.24 + 0.74 * rand(j + 3));
    const dist = out(t0) * (1.24 + f * 0.81);
    const y = (post ? 0.99 : bamboo ? 0.7 : 0.43) * wave(t0);
    const tip = s.at(p, dist * a + 0.16 * sin(t0 * 8 + j), y * (0.76 + f) - p.y * t0 * 0.88, dist * (0.57 + f));
    const prev = s.at(tip, 0.14 * sin(j + t0 * 9), 0.24 * cos(t0 * 11 + j), bamboo ? -0.11 : -0.28);
    const k = h * (1 - t0);
    s.line(tip, prev, i % 4 ? tone : IVORY, post ? DIGITS : bamboo ? EDGE : CHIP, 0.157, k, 0.061, 0.49 * k, j);
    if (post && i === 0 && s.left > b) s.line(prev, s.at(prev, 0.13, 0.04, -0.07), RUBY, CHIP, 0.091, k);
  }
}
// A falling pier hits over its whole length. Read the actual land()
// centre and direction. Let the fracture open along that axis while the
// pieces of stone tumble away from it, clear of the near hand and feet.
function limestone(s, q, b, p, h) {
  const t = q.age;
  if (t > 0.84) return;
  const n = s.count(5, 3),
    len = q.span / n;
  for (let j = 0; j < n && s.left > b; j++) {
    const f = (j + 0.5) / n,
      u = sat((t - f * 0.12 + 0.02) / 0.76),
      r = rand(q.id + j),
      k = rand(j + 2);
    if (u <= 0 || u >= 1) continue;
    const outwards = out(u),
      gain = h * (1 - gate(u, 0.06, 0.96));
    const x = (f - 0.5) * q.span,
      side = j % 2 ? 1 : -1;
    const a = s.at(p, 0.036, -0.13, x - len * 0.44);
    const end = s.at(p, 0.053, -0.17, x + len * 0.47);
    if (u < 0.31 && !s.low)
      s.line(
        a,
        end,
        j % 3 ? GOLD : IVORY,
        CHIP,
        0.32,
        gain * 1.21 * (1 - u / 0.31),
        0.235,
        0.72 * gain * (1 - u / 0.31),
        j
      );
    if (s.left <= b) break;
    const strike = s.at(p, (r - 0.51) * 0.91, 0, x + 0.59 * (r - 0.48) * len);
    const rise = (0.19 + 0.94 * r) * wave(u);
    const reach = side * (0.33 + (0.21 + 1.46 * k) * outwards);
    const rim = s.at(strike, reach, rise, 0.41 * len + 0.27 * r * outwards);
    const tail = s.at(strike, reach * 0.7 - 0.39 * side, rise * 0.29, -len * (0.24 + 0.32 * k));
    const size = (0.79 + 0.41 * k) * (0.8 + 0.36 * outwards),
      air = 1.28 * gain * (1.04 - 0.37 * r);
    s.line(rim, tail, j % 3 ? IVORY : STEEL, MIST, size, air, 0.81 * size, air * 0.84, j);
    if (s.low || s.left <= b) continue;
    const dust = s.at(strike, -reach * 1.16, (0.44 + k) * wave(u), -0.51);
    s.line(dust, s.mix(dust, tail, 0.47), j % 2 ? GOLD : STEEL, CHIP, 0.232, 1.42 * gain, 0.087, 0.64 * gain, j + 5);
  }
}
// A broken crossing loses the white stripes painted on it. Recover the
// direction of that run from its original centre (veiledCrossing.bands).
// Each strip bends up at a different time and delaminates along the cut.
function tornStripe(s, q, b, p, h) {
  const t = q.age;
  if (t > 0.768) return;
  const dx = abs(p.x),
    dz = abs(p.z);
  if (abs(dx - 12.6) < 0.02) s.axis(0, 1);
  else if (abs(dz - 12.6) < 0.02) s.axis(1, 0);
  else s.axis(1, p.x * p.z > 0 ? 1 : -1);
  const sign = s.z * q.vz + s.x * q.vx < 0 ? -1 : 1;
  const width = min(q.c * 0.79, 1.77);
  for (let j = 0; j < 4 && s.left > b; j++) {
    const i = j === 0 ? 1 : j === 1 ? 2 : j === 2 ? 0 : 3;
    const k = (i - 1.5) * sign,
      a = rand(q.id * 17 + i),
      v = rand(q.id + 5 * i);
    const u = sat((t + 0.032 - 0.033 * j) / (0.476 + 0.19 * v));
    if (u <= 0 || u >= 1) continue;
    const roll = out(u) * 0.39 + u * 0.61,
      f = h * (q.move ? 0.56 : 0.89) * (1 - gate(u, 0.18, 0.92)),
      rise = wave(roll);
    const drift = (0.28 + 0.42 * v) * sign * u,
      split = (i & 1 ? 1 : -1) * (0.12 + 0.27 * a);
    const m = s.flat(p, split + 0.16 * u, 0.161 + (0.44 + 0.54 * a) * rise, k * 0.94 + drift);
    const end = s.flat(p, -width, 0.134 + 0.27 * v * rise, k + 0.54 * drift);
    const far = s.flat(p, width, 0.121 + 0.21 * a * rise, k + 0.81 * drift);
    const right = i & 1,
      lift = out(u),
      reach = 1 - lift * (0.17 + 0.32 * a);
    const lip = s.at(m, (right ? -1 : 1) * 0.35 * lift, -0.11 * rise, -split * rise);
    const flake = s.at(m, (right ? 1 : -1) * 0.38 * lift, -0.19 * rise, 0.39 * sign * rise);
    s.line(lip, s.mix(lip, right ? end : far, reach), STEEL, CHIP, 0.248, 1.96 * f, 0.132, 0.71 * f, q.id + i);
    if (s.left > b)
      s.line(
        flake,
        s.mix(flake, right ? far : end, 1 - (0.09 + 0.3 * v) * lift),
        IVORY,
        GRAIN,
        0.217,
        1.43 * f,
        0.117,
        0.78 * f,
        i
      );
    if (s.left > b && !s.low) {
      const chip = s.at(m, 0.43 * split, rise * (0.21 + 0.73 * a), (0.23 + 0.62 * v) * u * sign);
      s.line(
        chip,
        s.at(chip, 0.31 - 0.58 * v, -0.14 * rise, 0.113 * sign),
        j % 2 ? IRON : STEEL,
        CHIP,
        0.222,
        1.87 * rise * f,
        0.144,
        1.21 * rise * f,
        i + 11
      );
      if (s.left > b && j < 3)
        s.line(chip, s.at(m, -0.14, -0.06, -0.26), IRON, GRAIN, 0.218, 1.51 * f, 0.091, 0.68 * f);
    }
  }
}
import { panelFall } from './silverscreen.js';
function scatter(s, q, b, p, h, group) {
  if (group === 'world-glass' && s.id === 'city' && panelFall(s, q, b, h)) return;
  if (group === 'world-road' && q.name === 'break') {
    tornStripe(s, q, b, p, h);
    return;
  }
  if (s.id === 'foundry' && group === 'world-column' && q.span > 0.1 && q.name === 'crash') return;
  const code = group === 'world-pillarCode',
    glass = group === 'world-glass',
    tile = group === 'world-tile',
    ash = group === 'world-lantern';
  const metal = group === 'world-vehicle' || group === 'world-column' || q.tag === 'metal',
    rubble = group === 'world-road' || group === 'world-median';
  const dark = s.id === 'starless',
    t = q.age,
    fast = glass || metal || ash;
  const face = glass ? BLUE : metal || ash ? FIRE : dark ? VOID : tile ? GOLD : code ? CODE : IRON;
  const tone = metal || glass ? STEEL : code ? CODE : ash ? GOLD : dark ? RUBY : tile ? GOLD : rubble ? STEEL : IVORY;
  const form = glass ? SHINE : code ? DIGITS : metal ? THREAD : ash ? FLAME : dark ? RIFT : CHIP;
  const heavy = q.name === 'crash' || q.name === 'break' || q.name === 'topple';
  const heat = (heavy ? 1 : 0.56) * h;
  if (s.id === 'ash') courtyardBreak(s, q, b, p, h);
  if (t < 0.151 && s.left > b) {
    const f = (1 - t / 0.151) * heat;
    s.dot(p, face, heavy ? 0.29 : 0.176, 1.79 * f, form, q.id);
    if (s.left > b && heavy) s.line(p, s.at(p, 0, 0.127, 0.77), tone, SHINE, 0.181, f * 1.59);
  }
  if (code) {
    const col = s.g.world?.destructibles?.list?.[q.id];
    if (!col || col.kind !== 'codePillar') return;
    if (q.name === 'topple' && col.state === 1) {
      // Print a checksum up the actual leaning shaft. Its two edges let go
      // at different times. Fall rotation and elapsed time both come from
      // the fixture, so even a stopped fall has one coherent silhouette.
      const T = max(0.18, col.T || 0.83),
        u = sat(t / T),
        side = col.r + 0.061;
      const n = s.count(8, 4),
        sweep = gate(u, 0.01, 0.64);
      for (let j = 0; j < n && s.left > b; j++) {
        const row = (j + 0.49) / n,
          d = sweep - row;
        if (d < -0.23) continue;
        const bit = j & 1 ? 1 : -1,
          tip = s.pt(0, col.h * row, 0).applyQuaternion(col.pivot.quaternion);
        tip.x += col.x + col.pivot.position.x;
        tip.z += col.z + col.pivot.position.z;
        tip.y += (col.y0 || 0) + col.pivot.position.y;
        const detach = gate(u, 0.35 + 0.27 * row, 0.975);
        const k = (1 - 0.39 * detach) * gate(d, -0.23, 0.068) * (1 - gate(u, 0.79, 1)) * heat;
        const fringe = bit * (side + detach * (0.17 + 0.63 * rand(q.id + j)));
        const a = s.at(tip, fringe, 0.14 + detach * 0.067, -detach * 0.35);
        const z = s.at(a, -0.048 * bit, -min(0.51 + detach * 0.47, max(0, a.y - 0.114)), -0.074);
        s.line(a, z, j % 3 ? CODE : JADE, DIGITS, 0.226, 2.08 * k, 0.145, 1.02 * k, j);
        if (s.left > b && !s.low && j % 3 !== 0) {
          const mark = s.at(tip, -bit * side, 0.017, -0.08);
          s.line(mark, s.at(mark, bit * 0.194, 0.052, 0.088), JADE, EDGE, 0.157, 1.77 * k, 0.133, 1.34 * k, j);
        }
      }
    } else if (q.name === 'crash') {
      // The impact event already describes the midpoint of the collapsed
      // writing. Unzip outward from the break, parallel to the fallen axis.
      const n = s.count(8, 4),
        len = col.h / n;
      for (let j = 0; j < n && s.left > b; j++) {
        const a = rand(q.id * 13 + j),
          f = (j + 0.5) / n,
          u = sat((t - f * 0.093 + 0.019) / 0.64);
        if (u <= 0 || u >= 1) continue;
        const sign = j % 2 ? 1 : -1,
          k = heat * (1 - gate(u, 0.158, 0.93));
        const end = s.flat(
          p,
          sign * (0.18 + 0.92 * out(u) * (0.52 + 0.54 * a)),
          0.21 + wave(u) * (0.64 + 0.81 * a),
          (f - 0.5) * col.h + 0.26 * u
        );
        const tail = s.at(end, -sign * 0.07, -min(end.y - 0.091, 0.42 + a * 0.36), -0.069);
        s.line(end, tail, j % 3 ? CODE : JADE, DIGITS, 0.249, 2.01 * k, 0.163, 0.99 * k, j + 21);
        if (!s.low && s.left > b && u < 0.54) {
          const seam = s.flat(p, sign * 0.17, 0.109, (f - 0.5) * col.h);
          s.line(
            seam,
            s.at(seam, -sign * 0.02, 0, len * 0.97),
            JADE,
            SHINE,
            0.168,
            1.77 * k * (1 - u / 0.54),
            0.123,
            1.07 * k * (1 - u / 0.54),
            j
          );
        }
      }
    } else if (q.name !== 'topple') {
      // No collapse. Sling a few small letters over the neck of the chip.
      const n = s.count(4, 2);
      for (let j = 0; j < n && s.left > b; j++) {
        const u = sat((t - 0.042 * j) / 0.31),
          g = heat * wave(u);
        if (u <= 0 || u >= 1) continue;
        const a = s.at(p, (j & 1 ? 1 : -1) * (0.23 + 0.43 * u), 0.09 + u * (0.58 + 0.48 * rand(j)), 0.18 + 0.39 * u);
        s.line(a, s.at(a, 0, -0.36 * u - 0.08), CODE, DIGITS, 0.184, 1.87 * g, 0.08, 0.87 * g, j);
      }
    }
  } else if (t < 0.73) {
    shower(
      s,
      q,
      b,
      p,
      tone,
      face,
      form,
      heat * (1 - gate(t, 0.038, 0.64)),
      heavy ? (fast ? 3.9 : 2.1) : 1.57,
      metal || glass,
      fast
    );
  }
  if (ash && q.name === 'break' && s.left > b) {
    const y = out(t) * 0.79,
      top = s.at(p, 0.14 * sin(7 * t), y, 0.17 * t);
    s.heat(top, 0.41 + 0.24 * t, 0.58 * h * wave(t), 'smoke');
    if (t < 0.32 && s.left > b) s.line(p, top, FIRE, FLAME, 0.19, 1.35 * h * (1 - t / 0.32));
  } else if (heavy && t < 0.86 && s.left > b && !glass && !code) {
    const f = (1 - gate(t, 0.16, 0.86)) * heat,
      r = out(t / 0.54) * min(q.c + 1, 1.47);
    for (let j = 0; j < s.count(5, 1) && s.left > b; j++) {
      const a = spin(j),
        v = 0.76 + 0.31 * rand(j + q.id);
      const end = s.flat(p, v * r * cos(a), 0.108 + (j % 3 === 1 ? 0.18 : 0) * wave(t), v * r * sin(a) + r * 0.28);
      if (!fast && j % 2) s.heat(end, 0.46 + 0.41 * t, 0.46 * f, 'smoke');
      else
        s.line(
          end,
          s.flat(p, v * r * 0.51 * cos(a), 0.082, v * r * 0.52 * sin(a)),
          j % 3 ? tone : face,
          dark ? RIFT : rubble ? GRAIN : CHIP,
          0.148,
          0.65 * f,
          0.094,
          0.33 * f,
          j
        );
    }
  }
}
function fracture(s, e) {
  if (!e.world.latest().live) return;
  const g = s.p.position,
    focus = s.g.cameraRig?.focus ?? g;
  let remaining = s.count(4, 2);
  // Read the primary events before minor chips. A truck can shatter fifty
  // things in one step. Prefer visible debris and leave warnings untouched.
  for (let pass = 0; pass < 2 && remaining && s.left; pass++) {
    for (let i = 0; i < e.world.n && remaining && s.left; i++) {
      const q = e.world.latest(i);
      if (!q.live) continue;
      const t = q.age,
        chip = q.name === 'chip' || q.name === 'wear',
        burning = q.name === 'burn' || q.name === 'burnout';
      if (chip !== (pass === 1) || t > (burning ? 1.62 : chip ? 0.38 : 1.06)) continue;
      const p = q.p,
        r = (p.x - focus.x) ** 2 + (p.z - focus.z) ** 2;
      if (r > 18 * 18) continue;
      const group = address(s, q);
      if (!s.app.responds(group)) continue;
      impulse(s, q, p);
      const b = max(0, s.left - s.count(chip ? 5 : 15, chip ? 2 : 5)),
        before = s.left;
      const strength = (0.83 + 0.24 * sat(q.a / 2)) * (s.quiet > 0 ? 0.64 : 1) * (r > 10 * 10 ? 0.69 : 1);
      const u = sat(t / (burning ? 1.62 : chip ? 0.38 : 1.06)),
        h = strength * (1 - gate(u, 0.18, 1));
      if (burning) {
        const fade = q.name === 'burnout' ? 1 - u : gate(u, 0, 0.21);
        const pt = s.at(p, sin(12 * t + q.id) * 0.14, 0.12 + 0.23 * u, 0.04);
        s.heat(pt, 0.27 + u * 0.36, 0.53 * h * fade, 'smoke');
        if (q.name === 'burn' && s.left > b) s.line(p, pt, IRON, FLAME, 0.235, h * 0.87 * fade);
      } else if (q.tag === 'wood') snap(s, q, b, p, u, h, group);
      else scatter(s, q, b, p, h, group);
      if (before !== s.left) remaining--;
      q.first = false;
    }
  }
}
function pressure(s, e) {
  const a = e.contacts.latest();
  if (a.live && (a.name === 'parry' || a.name === 'clash') && s.app.responds('world-wakeDust')) {
    const p = s.flat(a.p),
      t = a.age,
      h = (1 - gate(t, 0.07, 0.47)) * 0.93;
    const wind = s.id === 'ash' || s.id === 'ring' || s.id === 'grove';
    s.face(a.yaw);
    if (s.id === 'ash') ashGust(s, p, t);
    else
      for (let j = 0; j < s.count(9, 3) && s.left; j++) {
        const f = rand(13 + j),
          side = j % 2 ? -1 : 1,
          r = out(t / 0.51) * (1.07 + 1.22 * f);
        const head = s.flat(p, r * side, 0.132 + 0.29 * f * wave(t * 2), r * (rand(j) * 1.52 - 0.76));
        const tail = s.mix(p, head, 0.47);
        if (wind && j % 3 === 1) s.heat(head, 0.33 + 0.37 * t, h * 0.65, 'smoke');
        else
          s.line(
            head,
            tail,
            s.id === 'grove' ? JADE : s.id === 'city' ? BLUE : IVORY,
            GRAIN,
            0.143,
            1.09 * h,
            0.081,
            0.27 * h,
            j
          );
      }
  }
  const q = e.drops.latest();
  if (!q.live || q.age > 0.49 || !q.located || q.a < 0.55 || !s.left || !s.app.responds('world-rock')) return;
  if (q.name === 'step' || q.name === 'thrust' || q.name === 'cut') return;
  const t = q.age,
    u = sat(t / 0.49),
    h = (1 - u) * (0.31 + 0.22 * sat(q.a)),
    oil = q.c === true;
  impulse(s, q, q.p);
  const r = min(1.87, max(0.79, validNumber(q.b) ? q.b * 0.67 : 1.12)) * out(u);
  for (let j = 0; j < s.count(7, 2) && s.left; j++) {
    const a = spin(j),
      v = 0.62 + 0.51 * rand(j);
    const tip = s.flat(q.p, r * v * sin(a), 0.095 + wave(u) * 0.17, r * v * cos(a) + 0.46 * r);
    s.line(tip, s.mix(tip, s.flat(q.p), 0.43), oil ? IRON : STEEL, j % 2 ? CHIP : GRAIN, 0.143, h, 0.073, 0.17 * h, j);
  }
}
import { engines } from './engine.js';
export function environment(s, c, d, e) {
  if (!s.left) return;
  const hold = s.scale;
  if (s.id === 'city') engines(s, e);
  if (s.id === 'foundry') {
    // Never let a busy pool consume the whole landing. Hold a fixed slice
    // for the first visible pier, then service pools before small chips.
    const focus = s.g.cameraRig?.focus ?? s.p.position;
    if (e.world.latest().live && s.app.responds('world-column')) {
      for (let i = 0; i < e.world.n; i++) {
        const q = e.world.latest(i);
        if (q.live && q.span > 0.1 && q.age < 0.81 && (q.p.x - focus.x) ** 2 + (q.p.z - focus.z) ** 2 < 18 * 18) {
          impulse(s, q, q.p);
          limestone(s, q, max(0, s.left - s.count(15, 3)), q.p, s.quiet > 0 ? 0.69 : 1);
          break;
        }
      }
    }
    crucible(s);
  }
  fracture(s, e);
  if (s.left && s.g.world?.fire?.count) grassFire(s, e);
  if (s.left) pressure(s, e);
  if (s.left && s.g.world?.grass) cuttings(s, e);
  if (s.left) footprints(s, e);
  s.scale = hold;
}
