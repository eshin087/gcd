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
import { stations, hold } from './trench.js';

import { carLift } from './fender.js';
import { metal } from './sunstrike.js';
import { CARRY, CONTACT } from './strokes.js';
function curbside(s, c, d, e) {
  const b = c.act?._hal?.piece ?? d.terrain?.held;
  if (b?.kind === 'car' && b.def?.carSide) return carLift(s, c, d, b);
  const p = c.pose,
    t = c.after;
  if (c.i === 0) {
    // A buried corner rips free before the lifted chassis swings up.
    hold(s, c, e, STEEL, SHINE, p.hand, 0.17, 1.22);
    for (const q of e.cargo.list) {
      if (!q.live || q.move !== c.name || q.state !== 3 || !s.left) continue;
      const b = q.source,
        base = s.pt(b.x, 0.139, b.z);
      if (q.age < 0.4) {
        s.axis(q.p.x - b.x, q.p.z - b.z);
        spall(s, base, q.age, IRON, CHIP, s.count(13, 4), 6.19, 3.12, 1.52, 14, 0.414, 1.46);
      }
    }
    return;
  }
  if (c.form) {
    wick(s, p.wing, p.hand, gate(c.u, 0.18, 0.96), GLARE, 0.187, 1.19);
    const q = e.cargo.latest();
    if (q.live && q.state === 3 && q.move === c.name) {
      const head = s.at(q.p, 0.71, 0.29, 0.16),
        end = s.at(q.p, -0.82, 0.24, 0.16);
      wick(s, end, head, c.u, STEEL, 0.193, 1.38, 0.31);
    }
  }
  pressure(s, c, 'hand', STEEL, RUSH, t, 0.223, 0.21, 1.29);
  if (t >= 0) {
    const at = s.flat(c.pin.foot);
    footfall(s, at, t, BLUE, 1.33, -1, 0.87, SHINE);
    if (s.left) spall(s, c.pin.hand, t, STEEL, THREAD, s.count(9, 3), 11.6, 1.02, 0.47, 11, 0.218, 1.28);
  }
}
// Use the lit tower's geometry and the same window pitch as facadeCol.
// The entry face is chosen from the locked return line. A second row of
// panes catches the reflection around the corner on diagonal flights.
function pane(s, b, xFace, w, h, depth) {
  const p = xFace ? s.pt(depth, h, w) : s.pt(w, h, depth);
  return p.applyMatrix4(b.body.matrixWorld);
}

function facade(s, c, b, hue, dx, dz) {
  const t = c.after,
    side = abs(b.x) > 18;
  const rx = side ? 3.76 : 4.23,
    rz = side ? 4.23 : 3.76;
  const ignite = gate(t, -1.213, -0.67),
    snap = gate(t, -0.612, -0.342);
  const charge = ignite * (1 - gate(t, -0.262, -0.16));
  if (charge < 0.03) return;
  const xFace = abs(dx) * rz >= abs(dz) * rx;
  for (let j = 0; j < 2 && s.left; j++) {
    const X = j ? !xFace : xFace;
    const d = X ? dx : dz,
      u = X ? dz : dx;
    const rxz = X ? rx : rz,
      maxW = X ? rz : rx,
      offset = X ? b.z : b.x;
    const dir = d > 0 ? 1 : -1,
      depth = (rxz + 0.152) * dir;
    const start = floor((offset - maxW + 0.613) / 1.8);
    const hit = j ? (u > 0 ? 1 : -1) * (maxW - 1) : max(-maxW + 0.8, min(maxW - 0.8, (u * rxz) / max(0.1, abs(d))));
    const h = charge * (1 + 0.54 * snap) * (j ? 0.692 : 1);
    if (!s.low || !j) {
      // Pull a line of gold around the roof toward the pane that gives.
      for (let k = -1; k <= 1 && s.left; k += 2) {
        const edge = pane(s, b, X, (maxW + 0.118) * k, 7.473, depth);
        const pin = pane(s, b, X, hit, 7.473, depth);
        const p = s.mix(edge, pin, 0.071 + 0.93 * ignite);
        const start = s.mix(edge, pin, 0.811 * snap);
        s.line(p, start, hue, CARRY + EDGE, 0.257, h * 2.116, 0.094, 0.36 * h, k);
      }
    }
    const n = s.low ? (j ? 2 : 6) : j ? 7 : 12;
    for (let i = 0; i < n && s.left; i++) {
      const col = i % 4,
        row = i >> 2;
      const m = (start + col) * 1.8 + 0.9 - offset;
      if (abs(m) > maxW + 0.22) continue;
      const l = max(-maxW + 0.062, m - 0.64),
        r = min(maxW - 0.062, m + 0.64);
      const level = s.low && i > 3 ? i - 4 : row === 0 ? 1 : row === 1 ? 0 : 2;
      const wave = gate(t, -1.21 + 0.113 * level + 0.048 * col, -0.857 + 0.144 * level + 0.031 * col);
      if (wave < 0.023) continue;
      const entry = level === 1 && abs(hit - m) < 1.38;
      const y = 1.34 + 2.2 * level;
      const a = pane(s, b, X, m < hit ? l : r, y, depth),
        end = pane(s, b, X, m < hit ? r : l, y, depth);
      const origin = s.mix(a, end, 0.781 * snap * (entry ? 0.32 : 1));
      const p = s.mix(a, end, wave);
      const power = h * wave * (entry ? 1.347 : 0.798) * (1 - 0.34 * snap * !entry);
      const tone = t > -0.36 && entry && !j ? RED : entry || level === 0 ? hue : STEEL;
      s.line(p, origin, tone, CARRY + CONTACT, entry ? 0.37 : 0.265, 1.74 * power, 0.154, 0.91 * power, i);
      if (s.left && !s.low && (entry || i % 4 === 0)) {
        const tip = pane(s, b, X, m < hit ? l : r, y + 0.472 * wave, depth);
        s.line(a, tip, STEEL, CARRY + SHINE, 0.184, power * 1.31, 0.049, power * 0.18, i);
      }
    }
  }
}

// At the instant of escape, glass splits around the moving fist.
// Use the actual intersection of his return vector and the shell.
// The leading flakes travel with him for a moment, then decelerate.
function breach(s, c, b, dx, dz, hue) {
  const t = c.after,
    side = abs(b.x) > 18;
  const rx = side ? 3.76 : 4.23,
    rz = side ? 4.23 : 3.76;
  const dist = min(rx / max(0.001, abs(dx)), rz / max(0.001, abs(dz)));
  const origin = c.beat?._from;
  if (!origin) return;
  const span = hypot(origin.x - c.beat._tx, origin.z - c.beat._tz);
  if (!(span > 0.9)) return;
  const u = sat((hypot(origin.x - b.x, origin.z - b.z) + dist) / span);
  const y = origin.y + (0.6 - origin.y) * u * u + 0.78;
  const dt = t + 0.36 * (1 - u);
  if (dt < -0.032 || dt > 0.472) return;
  const p = s.pt(b.x + dx * (dist + 0.32), y, b.z + dz * (dist + 0.32));
  const rise = gate(dt, -0.037, 0.016),
    h = rise * (1 - gate(dt, 0.066, 0.45));
  if (h < 0.04) return;
  const n = s.count(13, 3);
  for (let i = 0; i < n && s.left; i++) {
    const a = spin(i) + 0.379,
      vel = rand(i + 13),
      f = sat(dt / (0.361 + 0.11 * vel));
    const width = 0.671 + 2.32 * out(f);
    const x = cos(a) * width,
      z = sin(a) * width;
    const travel = 0.156 + out(f) * (2.016 + 4.29 * vel);
    const head = s.at(p, x, z - 2.03 * f * f, travel);
    const tail = s.at(head, -x * 0.214, -z * 0.29 + 0.882 * f, -0.551 - 0.521 * vel);
    const glint = h * (1.612 + 0.696 * vel);
    s.line(head, tail, i % 4 ? STEEL : hue, CHIP, 0.242, glint, 0.087, 0.341 * h, i);
    if (!s.low && s.left && i % 2 === 0) {
      const tip = s.at(tail, 0.216 * z, 0.237 * x, -0.182);
      s.line(head, tip, IVORY, THREAD, 0.145, glint * 0.72, 0.041, 0.192 * h, i);
    }
    if (i < 3 && s.tick && dt < 0.102)
      s.bit(head, dx * 3.4 + x, 2.7 + z, dz * 3.4 - x, STEEL, i ? '/' : '+', 0.48, -19);
  }
}
function throughTower(s, c, d) {
  const p = c.pose,
    b = c.act?._hal?.piece,
    t = c.after,
    hue = metal(d);
  if (c.i === 0) {
    const v = wave(c.u);
    follow(s, c, 'hand', hue, SHINE, 0.264, 2.03 * v, 0.129, 0.22, 9, 0, 10);
    follow(s, c, 'off', STEEL, RUSH, 0.196, 1.64 * v, 0.116, 0.18, 8, 0, 10);
    return;
  }
  if (b?.body?.matrixWorld && t < 0.262) {
    const aim = c.beat;
    const dx = aim?._dx ?? (aim?._tx ?? s.p.position.x) - b.x,
      dz = aim?._dz ?? (aim?._tz ?? s.p.position.z) - b.z;
    const length = hypot(dx, dz) || 1;
    if (t < -0.16) facade(s, c, b, hue, dx / length, dz / length);
    s.axis(dx, dz);
    if (aim?._burst) breach(s, c, b, dx / length, dz / length, hue);
  }
  const heat = gate(t, -0.335, -0.201) * (1 - gate(t, 0.023, 0.261));
  if (heat > 0.019 && s.left) {
    const fist = c.anchor('fistR');
    s.line(fist, p.wing, hue, EDGE, 0.34, 2.31 * heat, 0.128, 0.58 * heat);
    if (s.left) s.dot(fist, IVORY, 0.337, 2.04 * heat, CONTACT);
    follow(s, c, 'hand', hue, EDGE, 0.288, 1.917 * heat, 0.174, 0.18, 7, 0, 10);
    follow(s, c, 'off', STEEL, SHINE, 0.176, 1.39 * heat, 0.137, 0.143, 6, 0, 10);
    if (!s.low && s.left) {
      for (let i = 0; i < 4 && s.left; i++) {
        const j = i & 1 ? -1 : 1,
          a = i < 2 ? 0.74 : 1.074;
        const root = s.at(p.spine, j * 0.49, 0.08, 0.312);
        const mid = s.at(root, a * j, 0.47, -1.45);
        const end = s.at(root, a * 1.04 * j, 0.56 - (min(t, 0) + 0.232) * -4.3, -2.78);
        s.bend(root, mid, end, i < 2 ? STEEL : hue, CHIP, 0.178, 1.52 * heat, 2, 0.38, 0.219, i);
      }
    }
  }
  if (t >= 0 && t < 0.516 && s.left) {
    const at = s.flat(c.pin.base),
      v = out(t / 0.374),
      h = 1 - gate(t, 0.074, 0.473);
    for (let i = 0; i < 2 && s.left; i++) {
      const j = i ? -1 : 1;
      const rim = s.at(at, j * (0.69 + 1.67 * v), 0.069, 0.58 + 0.39 * v);
      const bend = s.at(at, 0.912 * j, 0.391, -0.539 - 1.361 * v);
      const end = s.at(at, 1.81 * j, 0.073, -2.877 * v - 0.52);
      s.ribbon(
        at,
        bend,
        end,
        0.382 + 0.618 * v,
        gate(t, 0.042, 0.416),
        hue,
        SHINE,
        0.286,
        2.07 * h,
        s.count(4, 2),
        0.19,
        j
      );
      if (!s.low && s.left)
        s.bend(at, s.at(at, 0.698 * j, 0.132, 0.791), rim, STEEL, CHIP, 0.22, 1.64 * h, 2, 0.261, 0.188, i);
    }
    if (s.left) spall(s, at, t, IRON, CHIP, s.count(11, 3), 6.15, 2.23, 1.13, 14, 0.42, 1.27);
  }
}
// The hand closes on empty air if gcd escapes. On a catch the next
// movement belongs to the carry controller, including its actual pause.
function seeTheWorld(s, c, d) {
  const p = c.pose,
    t = c.after,
    hue = metal(d);
  if (d.flight?.carry?.on) return;
  if (t < -0.003) {
    const reach = gate(c.u, 0.15, 0.85),
      heat = reach * (1 - 0.42 * gate(c.u, 0.56, 0.67));
    const palm = p.off;
    wick(s, p.left, palm, reach, hue, 0.191, 1.83, 0.44);
    for (let i = 0; i < 3 && s.left; i++) {
      const u = gate(c.u, 0.193 + i * 0.086, 0.876 + i * 0.061);
      if (!u) continue;
      const h = heat * (1 - 0.31 * u),
        swing = (1 - u) * 0.948 + 0.22;
      const lip = s.at(palm, 0.17 + i * 0.082, (1 - i) * 0.097);
      const end = s.at(lip, 0.42 * swing, 0.57 * (i - 1) * swing, 0.97 * swing);
      const via = s.at(lip, 0.95 * swing, 0.29 * (i - 1) * swing, 0.239);
      s.ribbon(
        lip,
        via,
        end,
        0,
        0.39 + 0.61 * reach,
        i === 1 ? hue : STEEL,
        SHINE,
        0.202,
        2.15 * h,
        s.count(5, 2),
        0.237,
        i
      );
    }
    if (s.left && heat > 0.2) s.dot(palm, hue, 0.244, 1.94 * heat, CONTACT);
  }
  if (t < -0.197 || t > 0.181) return;
  pressure(s, c, 'off', hue, SHINE, t, 0.241, 0.171, 1.73);
}

function climb(s, a, p, G, hue) {
  const t = a.t,
    f = sat(t / G.up),
    st = G.up + G.hold;
  const coast = gate(t, G.up * 0.734, G.up + 0.113);
  const catchUp = gate(t, st - 0.16, st + 0.024),
    fall = sat((t - st) / G.down);
  const lift = gate(t, 0, G.up * 0.393);
  const ink = (0.57 + 0.43 * lift) * (1 - 0.38 * coast + 0.48 * catchUp);
  // Pull rain off the street. The foot of each sheet lingers before
  // flying free, twining up on the brakes, then falling behind the dive.
  const up = lift * (1 - gate(t, G.up * 0.61, G.up + 0.041));
  const rising = 1 - gate(t, G.up - 0.128, G.up + 0.088);
  const down = gate(t, st - 0.033, st + 0.078);
  if (rising > 0.02 || down > 0.02) {
    const dx = (a.tx ?? a.x) - a.x,
      dz = (a.tz ?? a.z) - a.z;
    if (down && abs(dx) + abs(dz) > 0.07) s.axis(dx, dz);
    const scale = ink * (rising + down);
    for (let i = 0; i < 2 && s.left; i++) {
      const j = i ? -1 : 1,
        reach = i ? 0.69 : 1;
      const h = (0.169 + 0.048 * wave(f) + 0.089 * fall) * reach;
      const head = s.at(p, j * (0.826 + 0.18 * i), 0.29 + 0.31 * j * up + 0.16 * fall, j * 0.627 - 0.18 * down);
      const cast = s.at(
        p,
        j * (1.71 + 0.13 * i + 0.38 * lift),
        max(-p.y + 0.071, -2.28 * up + 0.07 + 2.46 * fall),
        0.53 * j - 1.71 * down
      );
      const end = s.at(
        p,
        j * (1.33 - 0.36 * up),
        max(-p.y + 0.032, 0.27 - 6.41 * up * reach + 5.11 * fall),
        1.037 * j - 4.02 * down
      );
      s.bend(head, cast, end, i ? hue : STEEL, SHINE, h, scale * 1.71, s.count(5, 2), 0.26, 0.159, i);
      if (s.left && !s.low && scale > 0.146) {
        const lead = fract(t * 2.265 + 0.11 + 0.27 * i);
        const k = s.at(cast, -0.612 * j, 0.172, 0.38);
        const tip = s.q(head, k, end, lead);
        s.ribbon(head, k, end, lead, lead - 0.393, STEEL, THREAD, 0.133, 1.21 * scale * wave(lead), 3, 0.193, i);
        if (up > 0.12) s.bit(tip, j * 0.33, -1.18, -0.34, STEEL, '|', 0.33, -18);
      }
    }
  }
  if (t < 0.459) {
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const v = out(t / 0.458),
        u = gate(t, 0.024, 0.452);
      const center = s.pt(a.x, 0.12, a.z);
      const start = s.at(center, 0.29 * j);
      const crest = s.at(center, 1.42 * j, 0.48, 0.24);
      const low = s.at(center, 2.36 * j, 0.067, -0.781);
      s.ribbon(start, crest, low, 0.32 + 0.68 * v, u, STEEL, SHINE, 0.232, 1.86 * (1 - u), s.count(4, 2), 0.19, j);
    }
  }
  if (coast > 0.018) {
    // The rising water hangs briefly on both sides. A single direction
    // of acceleration at the crown, no repeated oscillation or ring.
    const n = s.count(18, 8);
    for (let i = 0; i < n && s.left; i++) {
      const j = i & 1 ? -1 : 1,
        l = rand(i + 65),
        v = rand(i + 13);
      const h = t - G.up - 0.18 * v;
      const x = j * (0.79 + 2.33 * v + 0.61 * h);
      const low = h * (5.36 - 10.39 * h);
      const start = s.at(
        p,
        x * (1 - 0.21 * fall),
        0.139 + (l - 0.53) * 4.58 + low + 4.1 * fall,
        (rand(i + 24) - 0.5) * 4.76 - 2.14 * fall
      );
      const tip = s.at(start, -0.015 * j, -0.84 + 2.99 * h - 2.461 * fall, -0.37 * fall);
      const w = coast * (1 - gate(fall, 0.19 + 0.386 * v, 0.99)) * (0.78 + 0.24 * l);
      s.line(start, tip, i % 4 ? STEEL : hue, CHIP, 0.156, 1.64 * w, 0.064, 0.12 * w, i);
      if (!s.low && i % 3 && !down && s.left) {
        const lead = s.off(start, 0.027, -0.073, 0.032);
        s.dot(lead, STEEL, 0.095, w * (1.47 + 0.29 * v), GRAIN);
      }
    }
  }
}
function collapse(s, q, hue) {
  const t = q.age;
  if (!(t < 0.639)) return;
  if (abs(q.vx) + abs(q.vz) > 0.05) s.axis(q.vx, q.vz);
  else s.face(q.yaw);
  const p = q.p,
    h = 1 - gate(t, 0.163, 0.631),
    snap = 1 - gate(t, 0.02, 0.199);
  // Inward fold of glass, then its far edges kick up in two sheets.
  // Do not brighten the incoming carBomb warning.
  for (let j = -1; j < 2 && s.left; j += 2) {
    const shift = out(t / 0.31);
    const low = s.at(p, j * 0.55, 0.12, 0.137);
    const lip = s.at(p, j * (1.07 + 1.68 * shift), 0.133, 0.98 + 1.51 * shift);
    const arc = s.at(p, j * (1.26 + 1.12 * shift), 0.23 + 0.56 * snap, 0.24);
    const end = s.at(p, j * (0.79 + 0.43 * shift), 0.183, -(0.83 + 0.69 * shift));
    s.ribbon(
      end,
      arc,
      lip,
      0.53 + 0.47 * shift,
      gate(t, 0.047, 0.52),
      hue,
      EDGE,
      0.305,
      2.08 * h,
      s.count(5, 2),
      0.25,
      j
    );
    const curl = s.at(p, j * (1.146 + 2.1 * shift), 0.77 + 1.33 * shift, 1.35);
    const tip = s.at(p, j * (1.14 + 2.38 * shift), 0.31 + 1.05 * shift, 1.432 + 1.43 * shift);
    if (s.left)
      s.ribbon(
        low,
        curl,
        tip,
        0.43 + 0.57 * shift,
        gate(t, 0.02, 0.39),
        STEEL,
        RUSH,
        0.262,
        1.82 * h,
        s.count(4, 2),
        0.18,
        j
      );
    if (s.left && snap > 0.024 && !s.low)
      s.line(low, s.at(low, -0.062 * j, 0.79 + snap * 1.1, -0.1), IVORY, SHINE, 0.276, snap * 2.35, 0.134, 0.079, j);
  }
  for (let i = 0; i < s.count(16, 2) && s.left; i++) {
    const j = i & 1 ? -1 : 1,
      v = rand(31 + i),
      w = rand(70 + i),
      u = sat((t - 0.027 * v) / (0.253 + 0.36 * w));
    if (u <= 0 || u >= 1) continue;
    const m = s.at(
      p,
      j * (0.767 + u * (1.06 + 0.92 * v)),
      0.23 + wave(u) * (0.58 + 2.05 * v) - 0.24 * u,
      0.23 + u * (3.26 * w - 0.789)
    );
    const scale = wave(u) * h;
    s.line(
      m,
      s.at(m, 0.236 * j * cos(w * 18 + u * 9), -0.46 * cos(u * 3.14159), 0.11),
      i % 3 ? STEEL : hue,
      CARRY + CHIP,
      0.244,
      scale * 2.24,
      0.076,
      0.16 * scale,
      i
    );
  }
}

export function skyline(s, c, d, e) {
  const a = d.flight?.carry;
  if (!a || !s.app.allows('seeTheWorld')) return;
  if (a.on) climb(s, a, s.p.position, d.flight.T.grab, metal(d));
  for (const q of e.hits.list) {
    if (q.live && q.move === 'seeTheWorld' && q.b === 'crush' && s.left) collapse(s, q, metal(d));
  }
}
export const panes = { curbside, throughTower, seeTheWorld };
