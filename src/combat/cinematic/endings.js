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
import { wick, catchLight, corona, flakes, heelDust } from './ceremony.js';
import { still } from './canopy.js';
import { weld, sideOf } from './intake.js';

// Death work is attached to the victim's pose and dissolution clock. Small
// details stay spatially stable as the remaining letters leave the mesh.
function vigil(s, p, u, tone, kind, reach, height, n, heat, seed = 0) {
  if (u <= 0 || u >= 1 || !s.left) return;
  for (let i = 0; i < n && s.left; i++) {
    const j = i + seed,
      k = rand(j + 17),
      v = (u - 0.27 * k) / (0.61 + 0.12 * rand(j));
    if (v <= 0 || v >= 1) continue;
    const spread = reach * (0.31 + k * 0.69),
      a = spin(j) + 0.48 * v;
    const base = s.polar(p, a, spread * (0.31 + 0.69 * out(v)), height * v * (0.6 + 0.43 * rand(j + 4)));
    const end = s.off(base, -0.16 * sin(a), -(0.08 + 0.47 * k) * (0.36 + 0.64 * wave(v)), -0.11 * cos(a));
    s.line(base, end, tone, kind, 0.137 + 0.129 * k, heat * wave(v), 0.107, 0.27 * wave(v), i);
  }
}

// The remaining heat slides down the edge toward Shen Hui's hand.
// Incense ash takes the old blade's place when he bows.
function bow(s, a, d, q, t, f) {
  const h = ok(d._hilt) ? d._hilt : a.hand,
    tip = a.tip;
  if (t < 1.24) {
    const k = gate(t, 0.08, 1.17),
      v = s.mix(tip, h, k);
    s.line(h, v, IRON, EDGE, 0.21, 1.16 * (1 - k), 0.131, 1.34 * (1 - k));
    if (s.left) catchLight(s, v, (t - 0.02) / 0.58, IVORY, 1.36);
    for (let i = 0; i < s.count(8, 2) && s.left; i++) {
      const x = rand(1 + i),
        time = t - 0.52 * x,
        side = i % 2 ? 1 : -1;
      if (time > 0 && time < 0.72)
        s.kick(
          s.mix(tip, h, x),
          side * (0.61 + x),
          1.07 + 0.72 * x,
          x - 0.5,
          time,
          5,
          IRON,
          0.217,
          (1 - time / 0.72) * 1.36,
          0.087,
          CHIP
        );
    }
  }
  // On the last bow, turn the double sweep of Lotus into an open bloom.
  // The five lines crease in pairs behind him. The last amber folds
  // lift as white ash when the real dissolution starts.
  if (t > 0.13 && f < 0.76) {
    const root = s.flat(q.p, 0, 0.132, -0.18);
    for (let i = 0; i < 5 && s.left; i++) {
      const j = (i + 1) >> 1,
        side = i & 1 ? 1 : -1,
        x = side * j;
      const pulse = gate(t, 0.13 + 0.083 * j, 1.14 + 0.17 * j);
      const fire = (1 - gate(f, 0.02, 0.73)) * gate(t, 0.13, 0.49);
      const dir = x * 0.819,
        tip = s.at(root, sin(dir) * (2.64 + 0.38 * j), 0.41 + f * (2.4 - 0.39 * j), -cos(dir) * (3.14 + 0.31 * j));
      const inner = s.at(root, 0.81 * sin(dir), 0.12, -0.72 * cos(dir));
      const wing = 0.96 + 0.32 * pulse;
      const left = s.at(root, 1.61 * sin(dir) + wing * cos(dir), 0.39 + 0.27 * f, -1.61 * cos(dir) + wing * sin(dir));
      const right = s.at(root, 1.61 * sin(dir) - wing * cos(dir), 0.53 + 0.63 * f, -1.61 * cos(dir) - wing * sin(dir));
      if (s.low) {
        const t = s.mix(inner, tip, 0.85 * pulse);
        const stem = s.mix(inner, tip, 0.22 + 0.52 * f);
        // One hollow heat stroke per leaf, with the same root and point
        // as the six narrow lines in the high-detail version.
        if (pulse > 0.22 && s.left)
          s.line(t, stem, j === 2 ? IRON : GOLD, BEAD, 0.692, 1.72 * fire, 0.489, 0.87 * fire, j);
      } else {
        s.ribbon(
          inner,
          left,
          tip,
          pulse,
          max(0, f - 0.14),
          j === 2 ? IRON : GOLD,
          EDGE,
          0.249,
          (1.83 - 0.13 * j) * fire,
          3,
          0.33,
          j
        );
        if (s.left)
          s.ribbon(inner, right, tip, pulse, max(0, f), IRON, FLAME, 0.306, fire * (1.68 - 0.13 * j), 3, 0.12, j + 7);
      }
    }
  }
  if (f > 0) vigil(s, s.flat(q.p), f, IVORY, CHIP, 2.69, 4.38, s.count(29, 7), 1.61, 13);
  else if (t > 0.48) vigil(s, h, (t - 0.48) / 1.36, IRON, GRAIN, 1.32, 1.93, s.count(13, 4), 1.56);
}
import { cinders } from './scalefire.js';
function wreck(s, a, d, q, t) {
  const h = d.h.P;
  if (d.h.mode !== 'robot') {
    if (t < 2.6)
      for (let j = 0; j < 2 && s.left; j++) wick(s, h.burner[j], h.chest, t / 2.6, IRON, 0.33, 1.04, 0.43, CHIP);
    return;
  }
  const v = d._deathT ?? 0;
  if (v <= 0 || v > 3.14) return;
  if (v < 0.72)
    for (let i = 0; i < 2 && s.left; i++) {
      const p = h.fist[i],
        sign = i ? 1 : -1;
      wick(s, h.pod[i], p, v / 0.67, STEEL, 0.27, 1.45);
      const landing = s.flat(p);
      if (s.left && p.y < 1.1) s.line(p, s.off(landing, sign * 0.44), IRON, RUSH, 0.23, 1.04);
    }
  const hit = v - 0.55;
  if (hit < 0) return;
  // Each missed ignition pulls the lights down one bus. The first
  // pressure front fans away from the feet at the real collapse event.
  s.face(d.h.yaw);
  if (hit < 0.49) {
    const k = wave(hit / 0.49),
      sweep = out(hit / 0.49);
    for (let j = 0; j < 2 && s.left; j++) {
      const p = s.flat(h.fist[j]),
        sg = sideOf(s, h.chest, p, j ? 1 : -1);
      const end = s.at(p, sg * 2.87 * sweep, 0.136, -1.09 * sweep);
      s.line(p, end, STEEL, GRAIN, 0.48, k * 1.91, 0.241, 0.69 * k);
      if (!s.low && s.left)
        s.line(p, s.at(end, 0.18 * sg, 0.39, -0.74), IVORY, MIST, 0.68, 1.17 * k, 0.89, 0.25 * k, j);
    }
  }
  for (let j = 0; j < 2 && s.left; j++) {
    const at = h.pod[j],
      sign = sideOf(s, h.chest, at, j ? 1 : -1),
      v = hit - j * 0.52;
    if (v <= 0 || v >= 2.41) continue;
    const fault = 1 - gate(v, 0.07, 0.62),
      time = v / 0.85;
    if (fault > 0.045) {
      const hole = s.at(at, 0.62 * sign, 0.61, -0.13);
      s.line(at, hole, IRON, FLAME, 0.57, 2.19 * fault, 0.28, 1.39 * fault, j);
      const sink = s.flat(h.fist[j], sign * 0.49, 0.087, 0.13);
      if (s.left) s.fork(hole, sink, STEEL, 0.241, 1.72 * fault, s.count(5, 1), 0.41, j);
      if (s.left && v < 0.41) {
        const spark = s.at(sink, sign * (0.36 + 2.19 * out(v / 0.45)), 0.44 * wave(v / 0.42), -0.31);
        s.line(sink, spark, FIRE, CHIP, 0.319, 1.76 * fault, 0.084, 0.62 * fault, j);
      }
    }
    if (v > 0.19 && s.left) {
      const dark = wave((v - 0.19) / 2.21);
      const end = s.at(at, sign * (0.91 + 0.57 * sin(v * 5)), 1.4 + 1.54 * v, -1.16 * v);
      const throat = s.mix(at, end, 0.32);
      s.line(throat, end, STEEL, MIST, 0.43, 0.57 * dark, 1.08, 0.094 * dark, j);
      if (s.left) s.line(at, throat, IRON, CHIP, 0.395, 1.54 * dark, 0.19, 0.45 * dark, j);
      if (!s.low && s.left) {
        const pitch = fract(1.17 * v);
        const soot = s.at(s.mix(throat, end, pitch), sign * 0.36 * sin(6.2 * pitch), 0.17, 0.19);
        s.line(
          soot,
          s.at(soot, -0.61 * sign, -0.51),
          STEEL,
          MIST,
          0.54,
          0.63 * dark * wave(pitch),
          0.71,
          0.21 * dark,
          j + 2
        );
      }
    }
    weld(s, at, sign, time, 4.76, 1.34, 8 + j, s.count(11, 2));
  }
  if (hit > 1 && s.left) {
    const k = gate(hit, 1.03, 2.31),
      haze = 1 - k;
    const p = s.at(a.head, 0, 0.15, 0.29);
    s.line(
      s.at(p, -0.58 * haze),
      s.at(p, 0.58 * haze),
      GLARE,
      SHINE,
      0.215,
      haze * (1.47 + 0.54 * cos(k * 15)),
      0.17,
      0.82 * haze
    );
    if (s.left && !s.low) vigil(s, a.spine, k, IRON, GRAIN, 1.55, 1.63, 9, 1.33);
  }
}
function lastPage(s, a, d, q, t, f) {
  const key = s.at(q.p, 0.16, 0.16, 0.41);
  if (t < 1.96) {
    // Letters drop from the arms at slightly different heights. Leave
    // a concave opening at the chest and gather them under his feet.
    for (let j = 0; j < s.count(12, 4) && s.left; j++) {
      const side = j % 2 ? 1 : -1,
        b = rand(j + 4),
        i = j >> 1;
      const v = gate(t, 0.04 + b * 0.36, 1.07 + b * 0.76),
        k = gate(t, 0.013, 0.159 + 0.083 * i) * (1 - gate(v, 0.57, 1));
      const p = s.at(q.p, side * (0.89 + 0.48 * i), 0.142, 0.92 * sin(j * 3.73) + 0.16 * i);
      const h = 0.49 + 1.83 * b,
        high = s.at(p, -side * 0.29, h * (1 - v), -0.16);
      const low = s.at(p, 0, h * max(0, 0.67 - v * 1.42));
      s.line(high, low, CODE, DIGITS, 0.211, k * 1.79, 0.145, k * 0.91, j);
      if (s.left) s.line(low, s.at(low, side * 0.197), JADE, EDGE, 0.159, 1.77 * k, 0.109, 0.89 * k);
      if (!s.low && s.left && v > 0.18) wick(s, low, key, (v - 0.18) / 0.82, CODE, 0.194, 1.46, 0.47, DIGITS);
    }
  }
  if (f > 0.007) {
    // Run the broken lettering backward. Converge on one underlined
    // glyph in the middle of otherwise unlit ground, then extinguish it.
    const h = gate(f, 0.01, 0.83);
    const pulse = 1 - 0.97 * wave(gate(f, 0.52, 0.71));
    const clip = gate(f, 0.014, 0.14) * (1 - gate(f, 0.82, 0.96)) * pulse;
    if (s.left) s.dot(key, JADE, 0.296, 2.32 * clip, DIGITS, 12);
    if (s.left)
      s.line(s.at(key, -0.29, -0.12), s.at(key, 0.29, -0.12), STEEL, EDGE, 0.122, 1.64 * clip, 0.113, 1.64 * clip);
    for (let j = 0; j < s.count(12, 5) && s.left; j++) {
      const w = gate(h, 0.39 * rand(j), 0.61 + 0.37 * rand(j + 5)),
        v = wave(w);
      const p = s.polar(key, spin(j) + w * 0.42, 0.57 + w * (0.96 + 1.01 * rand(3 * j)), w * (2.31 + 2.47 * rand(j)));
      s.line(p, s.off(p, 0, -0.77 - 0.96 * w), CODE, DIGITS, 0.217, 1.82 * v, 0.153, 0.53 * v, j);
      if (!s.low && s.left) s.line(p, s.at(p, j % 2 ? -0.213 : 0.213), JADE, SHINE, 0.154, 1.72 * v);
    }
  }
}
// Both pearls turn behind the body in a helix. Their tips keep
// rising even as the hands sink. At the apex the two strips come
// apart seam first, leaving the motes of the dissolving body alone.
function winding(s, a, p, side, w) {
  const source = side === 1 ? a.hand : a.off;
  const yaw = side * 1.49 + 4.87 * w - 0.75;
  const r = 0.28 + 2.36 * wave(0.86 * w + 0.038);
  const knot = s.at(p, r * sin(yaw), 0.77 + 2.28 * w + 0.93 * w * w, r * cos(yaw));
  return s.mix(source, knot, gate(w, 0, 0.19));
}
function drift(s, a, d, q, t, f) {
  if (t < 1.75) {
    for (let i = 0; i < 2 && s.left; i++) {
      const v = sat((t - 0.061 - i * 0.14) / 1.53),
        side = i ? 1 : -1;
      const h = gate(v, 0.007, 0.18) * (1 - gate(v, 0.69, 0.997));
      if (h < 0.02) continue;
      const tip = winding(s, a, q.p, side, v),
        n = s.count(8, 4);
      if (!s.low && s.left) s.dot(tip, PEARL, 0.314, h * 1.96, BEAD);
      let from = tip,
        hot = (s.low ? 2.17 : 1.34) * h,
        r = s.low ? 0.29 : 0.173,
        edge = tip;
      for (let j = 1; j <= n && s.left; j++) {
        const w = j / n,
          k = v - min(v, 0.51) * w * (1 - gate(v, 0.66, 1));
        const to = winding(s, a, q.p, side, k),
          b = h * (1.41 - 1.25 * w + 0.27 * wave(2 * w)),
          rr = 0.19 - 0.15 * w + 0.192 * wave(1.39 * w);
        s.line(from, to, i ? JADE : MOON, FLAME, r, hot, rr, b, j);
        if (!s.low && s.left) {
          const hem = s.at(to, -side * 0.57 * wave(w), 0.61 * wave(w), -0.38 * sin(k * 8) * wave(w));
          s.line(edge, hem, i ? MOON : JADE, THREAD, 0.153, h * (1.43 - 0.91 * w));
          edge = hem;
        }
        hot = b;
        r = rr;
        from = to;
      }
      if (s.bits && v > 0.19 && v < 0.86) shed(s, tip, PEARL, '.', 1.23, 1.46, i + v * 13, -3);
    }
  }
  if (f > 0) {
    vigil(s, s.flat(a.spine), f, JADE, FLAME, 1.73, 2.89, s.count(14, 4), 1.24, 5);
    flakes(s, s.flat(a.hand), f, PEARL, BEAD, s.count(13, 3), 2.84, 0.73, 0.71, 1.17);
  }
}

// Bai Wuji's visible barrier is measured at the death event. Use the same
// two shell radii and projected centre for the rim. Broken strips fall as
// world-space glass so the side views retain a curved shape as it sheds.
function thaw(s, a, d, q, t, f) {
  if (t < 1.88) {
    const ax = d.fx._axes(),
      rx = max(0.77, q.b),
      ry = max(0.99, q.c);
    const n = s.count(21, 8),
      span = tau / n;
    for (let i = 0; i < n && s.left; i++) {
      const angle = i * span,
        cc = cos(angle),
        sn = sin(angle);
      const loss = 0.15 + 0.46 * (0.5 + 0.5 * sn) + 0.31 * rand(i);
      const u = gate(t, loss, loss + 0.88),
        drop = u * u * (1.56 + sn);
      const spread = rx * (1 + 0.62 * u),
        spinOff = (i % 2 ? 1 : -1) * u * 0.46;
      const x0 = cc * spread,
        y0 = sn * ry;
      const p = s.off(q.to, x0 * ax.rx + y0 * ax.ux, ax.uy * y0 - drop, ax.rz * x0 + ax.uz * y0 + u * 0.37 * cos(i));
      const angle2 = angle + span * (1.04 - 0.56 * u) + spinOff * 0.42;
      const x1 = cos(angle2) * spread,
        y1 = sin(angle2) * ry;
      const b = s.off(q.to, x1 * ax.rx + y1 * ax.ux, ax.uy * y1 - drop, ax.rz * x1 + ax.uz * y1 + u * 0.37 * cos(i));
      if (max(p.y, b.y) < 0.05) continue;
      const h = (1 - u) * (0.84 + 0.29 * rand(3 + i) + 0.54 * wave(2 * u));
      s.line(p, b, i % 4 ? BLUE : PEARL, EDGE, 0.169, h, 0.139, h * (1 - u), i);
      if (!s.low && i % 2 === 1 && s.left) {
        const behind = s.polar(a.spine, angle, rx, ry * sn);
        wick(s, p, behind, gate(t, loss - 0.19, loss + 0.29), IVORY, 0.134, 1.12, 0.62, SHINE);
      }
      if (s.bits && u > 0.29 && u < 0.52) shed(s, p, BLUE, '|', 0.47, 1.18, i, -8);
    }
  }
  if (t > 0.47 && s.left) {
    flakes(s, s.flat(q.p), (t - 0.47) / 1.33, MOON, CHIP, s.count(12, 4), 2.4, 0.69, 0.38, 1.11);
    if (f > 0.02) vigil(s, s.flat(q.p), f, PEARL, GRAIN, 1.23, 2.28, s.count(12, 5), 1.14);
  }
}
import { sunset } from './daybreak.js';
function hush(s, a, d, q, t, f) {
  still(s, a, d, q, t, f);
}
import { blackout } from './marquee.js';
function requiem(s, a, d, q, t, f) {
  const core = d.partPoint('core', s.pt());
  // Match each extinguishing sensor. Energy shorts to the floor, with
  // a colder and shorter fall each time. The last vent drains straight
  // down the spine. Stillness is part of the ending.
  for (let j = 0; j < 3; j++) {
    const v = t - 1 - 0.65 * j;
    if (v < -0.15 || v > 0.73) continue;
    const p = d.fx?._sensorPt?.(j, s.pt()) ?? a.head;
    const k = gate(v, -0.15, -0.013) * (1 - gate(v, 0.009, 0.226));
    if (k > 0.06 && s.left) {
      const start = s.off(p, -s.viewX * k * 1.32, 0, -s.viewZ * k * 1.32);
      const end = s.off(p, s.viewX * k * 1.32, 0, s.viewZ * k * 1.32);
      s.line(start, p, MOON, RAY, 0.119, k * 0.43, 0.28, 1.96 * k);
      if (s.left) s.line(p, end, IVORY, RAY, 0.29, 1.91 * k, 0.105, 0.37 * k);
    }
    if (v < 0 || !s.left) continue;
    const u = sat(v / 0.53),
      hot = (1 - gate(v, 0.187, 0.53)) * 1.65,
      side = j === 1 ? -1 : 1;
    for (let i = 0; i < s.count(3, 1) && s.left; i++) {
      const x = (i === 1 ? -1 : 1) * side,
        r = 2.62 - j * 0.39 - i * 0.33;
      const b = s.flat(p, x * r, 0.127, 0.49 + i * 0.63);
      const g = s.at(p, x * (r * 0.72), 0.96 - 0.27 * i, 0.77 * i);
      s.ribbon(
        p,
        g,
        b,
        u,
        max(0, u - 0.48),
        i === 2 ? SAINT : MOON,
        i ? CHIP : SHINE,
        0.245,
        hot,
        s.count(4, 2),
        0.34,
        j + i
      );
      if (v > 0.422 && s.left) heelDust(s, b, v - 0.422, i ? IRON : STEEL, 0.58, 0.94);
    }
    if (j === 2 && s.left) {
      const u = gate(v, 0.02, 0.69),
        floorPt = s.flat(core);
      s.bend(
        s.mix(core, floorPt, u),
        s.at(core, 0.04, -0.46, 0.22),
        core,
        IRON,
        FLAME,
        0.323,
        wave(u) * 1.54,
        s.count(4, 1)
      );
    }
  }
  if (t < 1.47) {
    const h = gate(t, 0.02, 1.39);
    for (let i = 0; i < s.count(9, 4) && s.left; i++) {
      const yaw = ((i + 0.5) * tau) / s.count(9, 4),
        r = 2.19 - 1.23 * h;
      const b = s.polar(a.spine, yaw, r, 1.18 - 1.43 * h);
      const last = s.polar(a.spine, yaw + 0.37, r, 1.18 - 1.43 * h);
      s.line(b, last, SAINT, EDGE, 0.238, (1 - h) * 1.28, 0.172, (1 - h) * 0.91);
      if (s.left && h > 0.08) wick(s, b, core, h, GOLD, 0.147, 1.24, 0.33);
    }
  }
  for (let j = 0; j < 3 && s.left; j++) {
    const v = t - 1 - 0.65 * j;
    if (v < -0.18 || v > 0.57) continue;
    const p = d.fx?._sensorPt?.(j, s.pt()) ?? a.head;
    const k = (v + 0.18) / 0.39;
    catchLight(s, p, k, MOON, 1.37);
    if (v > 0) {
      spall(s, p, v, MOON, CHIP, s.count(9, 3), 3.94, 2.13, 2.8, 11, 0.51, 1.29, j * 7);
      if (s.left) wick(s, p, s.flat(p), v / 0.53, STEEL, 0.222, 1.24, 0.58, SHINE);
      for (let i = 0; i < 2 && s.left; i++) {
        const m = s.at(p, (i ? 1 : -1) * (1.41 + 0.29 * j), 0.11, -0.09);
        wick(s, p, m, v / 0.47, MOON, 0.202, 1.31, 0.43, SHINE);
      }
    }
  }
  if (s.left && t > 0.31 && t < 2.43) {
    const k = 1 - gate(t, 0.34, 2.43);
    s.dot(core, IRON, 0.36, 1.31 * k, FLAME);
    if (s.left) vigil(s, core, 1 - k, IRON, GRAIN, 1.09, 1.48, s.count(7, 2), 1.17);
  }
  if (f > 0 && s.left) flakes(s, q.p, f, STEEL, CHIP, s.count(12, 4), 2.48, 1.11, 1.37, 0.93, true);
}
function nadir(s, a, d, q, t, f) {
  const heart = s.at(q.p, 0, 1.96, -0.31);
  if (t < 1.41) {
    const h = gate(t, 0.08, 1.35);
    for (let j = 0; j < s.count(11, 3) && s.left; j++) {
      const yaw = spin(j),
        alpha = 0.78 + 0.41 * rand(j);
      const p = s.polar(heart, yaw, alpha * 4.87, 2.16 * cos(yaw + 0.24));
      const k = s.polar(heart, yaw + 0.85, alpha * 4.28, 2.12 * cos(yaw));
      const v = gate(h, 0.13 * rand(j + 1), 0.72 + 0.28 * rand(j + 5));
      s.ribbon(
        p,
        k,
        heart,
        v,
        max(0, v - 0.41),
        j % 3 ? VOID : RED,
        j % 4 ? RIFT : SHINE,
        0.326,
        1.61 * wave(v),
        s.count(3, 2)
      );
    }
    if (s.left && h > 0.16) s.dot(heart, VOID, 0.81 * (1 - h) + 0.29, wave(h) * 1.49, BEAD);
  }
  if (t > 0.89) {
    const u = t - 0.89,
      h = gate(u, 0, 1.24);
    if (u < 0.61 && s.left) catchLight(s, heart, u / 0.61, IVORY, 2.47, 1.31);
    for (let i = 0; i < 2 && s.left && h < 1; i++) {
      const j = i ? 1 : -1;
      const a = s.at(heart, j * 0.27),
        b = s.at(heart, j * 5.38, -0.76, -0.47);
      s.ribbon(
        a,
        s.at(heart, j * 3.71, 0.41, 0.59),
        b,
        out(h),
        h,
        i ? RED : VOID,
        SHINE,
        0.317,
        1.51 * wave(h),
        s.count(6, 2)
      );
    }
    if (s.left && h > 0.21) {
      const high = s.off(heart, 0, 5.31 * h),
        low = s.flat(heart);
      s.line(low, high, VOID, RIFT, 0.33 * (1 - h) + 0.12, 1.41 * wave(h), 0.14, 0.49 * wave(h));
      if (s.left && !s.low) s.fork(heart, high, IVORY, 0.148, wave(h), 4, 0.21, 17);
    }
    if (s.left) flakes(s, q.p, h, VOID, SHINE, s.count(14, 4), 4.49, 1.03, 1.91, 1.27, true);
  }
  if (f > 0 && s.left) {
    const k = gate(f, 0.09, 0.89);
    if (s.left) vigil(s, q.p, k, VOID, SHINE, 2.57, 1.91, s.count(15, 4), 0.94, 7);
    if (s.left) catchLight(s, heart, gate(f, 0.46, 0.91), RED, 0.81, 0.77);
  }
}

const endings = {
  ash: bow,
  cinderwood: cinders,
  interchange: wreck,
  code: lastPage,
  fox: drift,
  veil: thaw,
  ring: sunset,
  grove: hush,
  city: blackout,
  foundry: requiem,
  starless: nadir,
};
export function ending(s, c, d, q) {
  if (d.state === 'dead' || q.age > 8) return;
  const f = sat(d.dissolve || 0);
  if (f > 0.98) return;
  s.face(q.yaw);
  endings[s.id]?.(s, c.pose, d, q, d.brain?.mode === 'dying' ? d.brain.modeT : q.age, f);
}
