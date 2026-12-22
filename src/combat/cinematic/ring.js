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
import { quill, punctuate } from './zenith.js';

// Tian Lei stores heat against a limb. A blue-white filament conducts the
// discharge and the heavier aureate skin catches up a moment later.
function heel(s, c, d, e) {
  const tall = c.name === 'heavenfall',
    u = c.u,
    t = c.after;
  const ankle = c.pose.foot;
  if (c.form) {
    const up = gate(u, 0.12, 0.48),
      drill = gate(u, 0.54, 0.95),
      gain = 0.3 + 0.6 * up + 0.45 * drill;
    s.dot(ankle, GOLD, 0.29 + 0.16 * up, gain * 1.22, BEAD);
    if (up > 0 && drill > 0.04) {
      s.heat(ankle, 0.36 + 0.27 * drill, 1.72 * drill, 'void');
      if (!s.low) s.heat(s.at(ankle, 0.06, 0.42 * drill, -0.18), 0.41, 1.29 * drill, 'void');
    }
    follow(s, c, 'foot', GOLD, RUSH, 0.23 + 0.12 * drill, gain * 1.38, 0.18, 0.14, 7);
    if (up <= 0) return;
    const n = s.count(tall ? 5 : 3, 2);
    for (let j = 0; j < n && s.left; j++) {
      const side = j % 2 ? -1 : 1,
        x = side * (0.17 + 0.26 * j),
        rear = 0.41 + 0.34 * j;
      // A sheet of plasma drags on ascent, then whips over the heel.
      const a = s.at(ankle, x * 0.28, 0.08, -0.04);
      const b = s.at(ankle, x * 0.47, drill * (tall ? 3.7 : 1.65) - 0.74 * (1 - drill), -rear * up);
      const k = s.at(ankle, x * 1.6, drill * 1.5 - 0.48 * (1 - drill), -0.36 * rear);
      s.bend(
        a,
        k,
        b,
        j === 0 && tall ? STEEL : j & 1 ? GOLD : IRON,
        j === 0 ? SHINE : RUSH,
        0.19 + j * 0.013,
        gain * (1 - 0.085 * j),
        s.count(4, 2),
        0.09,
        0.11,
        j
      );
    }
    if (tall && u > 0.36 && s.left) {
      const cut = s.flat(c.pose.base, 0, 0.09);
      for (let i = 0; i < s.count(5, 1) && s.left; i++) {
        const a = spin(i) + 0.34 * u;
        const p = s.polar(cut, a, 1.4 + 1.49 * rand(i + 9));
        const v = fract((u - 0.36) * 2.4 + i * 0.39);
        s.line(s.off(p, 0, v * 1.15), s.off(p, 0, v * 0.33), GOLD, GRAIN, 0.123, wave(v) * 0.72);
      }
    }
    if (s.bits && s.tick) shed(s, ankle, GOLD, '/', 1.36, 1.03, floor(50 * s.now), -3);
    return;
  }
  if (!c.hasPin || t > 0.78) return;
  const land = e.leaps.latest();
  const p = s.flat(land.tag === 'dragon:land' && land.live && land.age <= t + 0.15 ? land.p : c.pin.base);
  const flash = 1 - gate(t, 0.035, 0.32),
    ember = 1 - gate(t, 0.1, 0.78);
  if (flash > 0.07) {
    s.line(p, s.at(p, 0, tall ? 4.38 : 2.1, -0.32), GOLD, RUSH, 0.65, 2.02 * flash, 0.21, 0.21 * flash);
    for (let j = 0; j < s.count(tall ? 7 : 5, 2) && s.left; j++) {
      const u = (j + 1) / (tall ? 7 : 5),
        a = spin(j);
      const v = s.polar(p, a, (0.46 + 0.96 * u) * (0.71 + out(t * 5)), 0.47 + 0.56 * wave(u) * flash);
      s.heat(v, 0.43 + flash * 0.24, flash * (1.25 + 0.38 * u), 'void');
    }
    if (!tall && s.left) {
      // Compressed gold skids out from the axis of the descending heel.
      // Steeper and shorter than the diverging fan of Heavenfall.
      s.face(c.yaw2);
      for (let j = 0; j < s.count(4, 2) && s.left; j++) {
        const side = j % 2 ? -1 : 1,
          u = out((t - 0.012 * j) / 0.21),
          k = (j < 2 ? 1 : 0.7) * flash;
        const a = s.at(p, 0.16 * side, 0.17, -0.16);
        const b = s.at(
          p,
          side * (0.46 + 0.44 * u + j * 0.15),
          0.18 + 0.32 * wave(u),
          -0.38 - u * (j < 2 ? 1.43 : 0.56)
        );
        const notch = s.at(p, side * 0.74 * u, 0.044, -0.76 * u);
        s.bend(b, notch, a, j < 2 ? GOLD : IRON, EDGE, 0.162, k * 1.43, s.count(3, 2), 0.36, 0.28, j);
      }
    }
    if (tall && s.left) {
      s.fork(p, s.at(p, 0.26, 4.62, -0.45), STEEL, 0.166, 1.54 * flash, s.count(6, 2), 0.34, 2);
      if (!s.low) {
        for (let j = 0; j < 4; j++) {
          const x = (j % 2 ? -1 : 1) * (0.42 + 0.39 * j),
            h = 1.1 + 0.87 * rand(j + 2);
          s.bend(
            s.at(p, x * 0.31),
            s.at(p, x * 0.92, h * 0.08),
            s.at(p, x, h + 0.53 * t),
            j & 1 ? GOLD : IRON,
            FLAME,
            0.22,
            1.1 * flash,
            3
          );
        }
      }
    }
  }
  // A single steep fault opens behind the heel. Later fractures are
  // subordinate and travel along the floor, never another warning circle.
  const width = tall ? 3.76 : 2.33,
    progress = out(t * 4.83);
  splitGround(
    s,
    p,
    t / 0.73,
    width,
    s.count(tall ? 6 : 4, 2),
    tall ? GOLD : IRON,
    ember * (tall ? 1.51 : 1.07),
    tall ? 0.33 : -0.1,
    0.164,
    tall ? EDGE : GRAIN,
    tall ? 1 : 0.95
  );
  if (s.left && progress > 0)
    spall(
      s,
      p,
      t,
      tall ? GOLD : IRON,
      CHIP,
      s.count(14, 3),
      tall ? 7.4 : 6,
      tall ? 5 : 2.7,
      tall ? 2.76 : 1.39,
      16,
      0.51,
      1.23
    );
  if (t < 0.19)
    for (let j = 0; j < 3 && s.bits; j++)
      shed(s, s.polar(p, spin(j + s.now * 21), width * progress * 0.51), GOLD, '+', 1.9, 1.7, j + s.now * 5);
}
function fissile(s, d) {
  for (const q of d.terrain?.quakes ?? empty) {
    if (!q.live || q.wait > 0 || q.quiet || q.r <= q.from || !s.app.allows(q.attack)) continue;
    const p = s.pt(q.x, 0.069, q.z),
      v = sat((q.r - q.from) / (q.to - q.from));
    const helix = q.attack === 'heavenfall';
    const n = s.count(13, 4),
      h = (1 - gate(v, 0.76, 1)) * (helix ? 1.11 : 0.85);
    // End the seam behind the measured wavefront. An intact strip of floor
    // between it and the warning edge makes the moving radius easier to read.
    for (let j = 0; j < n && s.left; j++) {
      const a = spin(j + 4),
        k = rand(13 + j),
        l = 0.36 + 1.22 * k;
      const head = s.polar(p, a, q.r - 0.18, 0.09 * k),
        back = s.polar(p, a - 0.05, q.r - l);
      s.line(
        head,
        back,
        j % 3 ? GOLD : STEEL,
        helix && j % 3 ? EDGE : GRAIN,
        helix ? 0.202 : 0.174,
        h * (0.9 + k * 0.6),
        0.078,
        0.08,
        j
      );
      if (helix && j % 3 === 1 && s.left) {
        const ember = s.polar(back, a + 0.47, 0.21, 0.069);
        s.line(ember, s.polar(back, a + 0.72, 0.41, 0.17 + 0.61 * k), IRON, CHIP, 0.162, h * 1.14, 0.059, 0.16, j);
      }
      if (!s.low && j % 2 === 0 && s.left) {
        s.line(back, s.polar(back, a - 0.66, 0.35, 0.14 + 0.67 * k), IRON, CHIP, 0.16, h, 0.055, 0.07, j);
      }
    }
  }
}
export function palm(s, c) {
  return c.part === 'palms' ? s.mix(c.pose.hand, c.pose.off, 0.5) : c.anchor(c.part);
}
export function build(s, c, p, strong, burst = false) {
  const u = c.open,
    side = c.part === 'fistL' ? -1 : 1,
    scale = strong ? 1.42 : 1;
  if (u <= 0.03) return;
  const gain = gate(u, 0.08, 0.73),
    h = 0.36 + gain * 0.93;
  s.dot(p, GOLD, scale * (0.17 + 0.21 * gain), h * 1.17, BEAD);
  const n = s.count(strong ? 4 : 3, 2);
  for (let j = 0; j < n && s.left; j++) {
    const a = (tau * j) / n + 0.32 + u * 1.81 * side,
      w = scale * (0.72 - 0.42 * u + 0.23 * rand(j));
    const y = sin(a),
      x = cos(a);
    const k = s.at(p, x * w - y * w * 0.93, y * w + x * w * 0.93, -0.45 * w);
    const a1 = s.at(p, x * w * 1.55, y * w * 1.55, burst ? -0.33 : -0.8);
    s.bend(
      p,
      k,
      a1,
      j === 0 && strong ? STEEL : j % 2 ? GOLD : IRON,
      j === 0 ? SHINE : THREAD,
      0.16,
      h,
      s.count(4, 2),
      0.18,
      0.11,
      j
    );
  }
  if (strong && u > 0.15 && s.left) drawIn(s, p, u, GOLD, BEAD, 1.6, 2.4, s.count(9, 2), 0.86, c.t);
}
export function shot(s, c, d, e) {
  const rain = c.name === 'rainingSuns',
    fan = c.name === 'scatter',
    big = rain && c.last;
  const p = palm(s, c);
  if (c.form) {
    if (fan) {
      const k = gate(c.open, 0.12, 0.86);
      for (let i = -1; i <= 1; i++) {
        const x = i * 0.48 * (1.26 - 0.56 * k),
          node = s.at(p, x, 0.16 * (1 - abs(i)), 0.1);
        s.dot(node, GOLD, 0.18 + 0.094 * k, 0.32 + 0.78 * k, BEAD);
        s.bend(
          node,
          s.at(p, x * 1.83, 0.26 + 0.26 * abs(i), -0.13),
          s.at(p, 1.46 * x, 0.59, -0.46),
          i ? IRON : IVORY,
          THREAD,
          0.15,
          k,
          s.count(4, 2)
        );
      }
    } else {
      build(s, c, p, big || !rain, rain);
      if (rain && !big && s.left) {
        const far = c.part === 'fistL' ? 'off' : 'hand';
        follow(s, c, far, GOLD, FLAME, 0.195, 0.92, 0.121, 0.21, 5);
      }
    }
  }
  const q = e.bolts.latest();
  if (q.live && q.name === c.name && q.tag === 'release' && s.left) {
    const f = 1 - gate(q.age, 0.03, 0.22);
    const h = 0.25 + (big ? 0.28 : 0.09);
    s.line(q.p, s.at(q.p, 0, h * 0.61, -0.63), GOLD, RUSH, h, f * 1.42);
    if (!s.low && q.age < 0.2) {
      s.axis(-s.x, -s.z);
      spall(s, q.p, q.age, IRON, THREAD, 7, 4.4, 2.6, 1.38, 10, 0.22, 1.23);
    }
  }
}
function lit(q) {
  return q.alive && (!q.done || q.returned) && !q.lantern && q.kind === 'blast';
}
function meteor(s, q, left) {
  if (q.attack === 'goldenRain' || q.attack === 'stormCage') return quill(s, q, left);
  const rain = q.attack === 'rainingSuns',
    fan = q.attack === 'scatter',
    ret = q.returned;
  const large = q.size > 1.23;
  const color = ret ? STEEL : GOLD;
  const p = s.pt(q.x, q.y, q.z);
  const slope = !ret && validNumber(q.yTo) ? (q.yTo - q.y0) / max(0.5, q.yLen) : 0;
  const w = q.size * 0.288,
    travel = q.phase === 'hang' ? 0 : min(q.path ?? 0, rain ? 1.76 : fan ? 1.39 : 2.41);
  s.axis(q.dx, q.dz);
  const b = s.at(p, 0, -travel * slope, -travel);
  if (travel < 0.045) return;
  if (q.attack === 'blastDance') {
    // The short release cuts a low amber notch. The hip shot draws a
    // twisting tail with a pale belly. Neither travels ahead of the body.
    const hot = gate(travel, 0.01, 0.55),
      len = large ? travel : travel * 0.61;
    const end = s.at(p, 0, 0, -len);
    const alpha = out(min(1, len / 0.85));
    const phase = q.age * 9.67;
    const y = large ? 0.48 * sin(phase) : 0.084;
    const x = large ? 0.61 : 0.37;
    s.line(p, end, ret ? STEEL : large ? IVORY : IRON, RUSH, large ? 0.38 : 0.251, hot * 1.72, 0.071, 0.19);
    for (let i = -1; i <= 1 && s.left > left; i += 2) {
      const tip = s.at(p, x * 0.61 * i * alpha, y * i, -0.081 * len);
      const hinge = s.at(p, x * 1.73 * i * alpha, y * i - 0.06, -len * 0.49);
      const last = s.at(end, -0.18 * x * i, -0.87 * y * i);
      const tone = ret ? STEEL : i === 1 ? GOLD : large ? IVORY : IRON;
      s.bend(
        tip,
        hinge,
        last,
        tone,
        large ? EDGE : SHINE,
        large ? 0.267 : 0.191,
        hot * 1.63,
        min(s.left - left, s.count(5, 2)),
        0.11,
        0.09,
        i + 1
      );
    }
    if (large && !s.low && s.left > left) {
      const fin = s.at(end, 0.32 * sin(phase), -0.64 * y, 0);
      s.fork(p, fin, ret ? IVORY : IRON, 0.132, hot * 1.26, min(s.left - left, 5), 0.47, 4);
    }
    return;
  }
  if (fan) {
    // Two shallow solar horns trail each head along the actual tangent.
    // Use a dimmer outer seam, never merge neighboring hit lanes.
    const u = gate(travel, 0, 0.55),
      turn = q.seed + q.age * 5.6;
    const middle = s.at(p, 0, 0, 0.028),
      tilt = 0.24 * sin(turn);
    const tip = s.at(p, 0, 0.04, -0.43 * travel);
    s.line(middle, tip, ret ? STEEL : IVORY, SHINE, 0.241, 1.74, 0.129, 0.84);
    for (let sign = -1; sign < 2 && s.left > left; sign += 2) {
      const side = sign * (0.314 + 0.12 * u),
        j = s.at(p, side, sign * tilt, -0.84 * travel);
      const knee = s.at(p, side * 1.12, 0.12 + sign * tilt, 0.025 * travel);
      s.bend(
        middle,
        knee,
        j,
        ret ? STEEL : sign < 0 ? GOLD : IRON,
        EDGE,
        0.206,
        1.74 * u,
        min(s.count(3, 1), s.left - left),
        0.32,
        0.52,
        sign + 1
      );
    }
    if (s.left > left) s.line(tip, b, color, RAY, 0.207, 1.58, 0.084, 0.38);
    if (s.left > left && !s.low) {
      const a = s.at(p, 0.23 * cos(turn), 0.39 * sin(turn), -0.48 * travel);
      s.bend(
        tip,
        a,
        s.at(b, 0, 0.31 * sin(turn), -0.11),
        ret ? GOLD : IVORY,
        THREAD,
        0.146,
        0.94 * u,
        min(s.left - left, 2),
        0.31,
        0.18
      );
    }
    if (s.left > left && !s.low && p.y > 0.5 && p.y < 2.55)
      s.line(s.flat(p), s.flat(b), ret ? STEEL : IRON, MIST, 0.35, 0.64);
    return;
  }
  s.line(p, b, color, rain ? RUSH : SHINE, w * 0.95, large ? 1.52 : 1.36, 0.065, 0.13);
  if (s.left <= left) return;
  const turn = q.seed + q.age * (rain ? 9 : 16);
  const n = rain && !large ? 1 : fan ? 2 : 3;
  for (let i = 0; i < n && s.left > left; i++) {
    const a = turn + (i * tau) / n,
      k = i === 0 ? 1.14 : 0.94;
    const x = cos(a) * w * k,
      y = sin(a) * w * k;
    const z = s.at(p, x * 0.55, y * 0.55, 0),
      end = s.at(b, y * 1.37, -x * 1.37);
    s.bend(
      z,
      s.at(s.mix(p, b, 0.48), x * 2.29, y * 2.29),
      end,
      i === 0 && !ret ? IRON : ret ? GOLD : IVORY,
      fan ? EDGE : THREAD,
      0.136,
      1.08,
      min(s.left - left, s.count(rain ? 3 : 4, 1)),
      0.21,
      0.12,
      i
    );
  }
  if (s.left > left && large && !s.low)
    s.fork(p, b, STEEL, 0.109, 0.94, min(4, s.left - left), 0.33, floor(q.age * 17));
  if (s.left > left && !s.low && p.y > 0.5 && p.y < 2.55)
    s.line(s.flat(p), s.flat(b), ret ? STEEL : IRON, MIST, 0.26, 0.4);
}
export function solar(s, c, d, e) {
  const list = d.fx?.shots ?? empty;
  let alive = 0;
  for (const q of list) {
    if (!lit(q) || !s.app.allows(q.attack)) continue;
    // The native emitter already paints all 24 flight bodies. Reserve
    // accents for as many different live heads as possible before trails.
    if (s.left) {
      if (q.attack === 'goldenRain' || q.attack === 'stormCage') punctuate(s, q);
      else s.dot(q, q.returned ? STEEL : GOLD, 0.33 * q.size, 1.57, BEAD);
    }
    alive++;
  }
  for (const q of list) {
    if (!lit(q) || !s.app.allows(q.attack)) continue;
    if (!s.left) break;
    meteor(s, q, s.left - Math.ceil(s.left / alive--));
  }
  if (s.left) fissile(s, d);
}
export function lance(s, c, d, e) {
  const p = palm(s, c);
  if (c.form) {
    const v = c.open;
    const shoulder = c.part === 'fistL' ? c.pose.left : c.pose.wing;
    s.dot(p, GOLD, 0.28, 0.28 + 1.13 * v, SHINE);
    s.fork(shoulder, p, GOLD, 0.134, v * 1.32, s.count(5, 2), 0.16, floor(18 * c.t));
    if (!s.low) {
      for (let i = 0; i < 3; i++) {
        const a = (tau * i) / 3 + 2.61 * v;
        const tip = s.at(p, cos(a) * (0.8 - 0.4 * v), sin(a) * (0.8 - 0.4 * v), -0.8);
        s.fork(tip, p, i ? GOLD : STEEL, 0.11, v * 0.94, 3, 0.21, 32 * i + floor(15 * c.t));
      }
    }
  }
  const bolt = e.lightning.latest();
  if (bolt.name !== c.name || !bolt.live) return;
  const a = bolt.p,
    b = bolt.to,
    t = bolt.age,
    h = 1 - gate(t, 0.03, 0.227),
    k = 1 - gate(t, 0.08, 0.3);
  if (h > 0.08 && s.left) {
    s.axis(b.x - a.x, b.z - a.z);
    s.line(a, b, GOLD, RAY, 0.195, h * 1.5, 0.09, h * 0.91);
    s.fork(a, b, STEEL, 0.146, h * 1.65, s.count(9, 3), 0.34, 23 + c.i + floor(t * 18));
    if (!s.low) {
      for (let j = 1; j <= 3 && s.left; j++) {
        const start = s.mix(a, b, 0.245 * j);
        s.fork(
          start,
          s.at(start, (j === 2 ? -1 : 1) * (0.23 + 0.38 * h), 0.36 * sin(j * 7), 0.81),
          GOLD,
          0.137,
          h * 0.86,
          4,
          0.2,
          c.i * 3 + j
        );
      }
    }
  }
  if (s.left) s.dot(b, IVORY, 0.27, k * 1.74, SHINE);
  if (s.left) spall(s, b, t, GOLD, SHINE, s.count(10, 2), 5.2, 3.3, 2.37, 17, 0.33, 1.17, c.i);
}
function tide(s, c, d, e) {
  const q = e.beams.latest(),
    p = palm(s, c);
  if (c.form) {
    if (c.open < 0.35) {
      const k = wave(c.open / 0.35);
      for (let i = 0; i < s.count(6, 3); i++) {
        const u = fract(i * 0.57 + c.open * 3),
          pt = s.at(c.pose.spine, (i % 2 ? 1 : -1) * (0.34 + 0.09 * i), u - 0.5, -u * 0.28);
        s.line(pt, s.off(pt, 0, 0.29 + 0.64 * u), i === 1 ? STEEL : GOLD, RUSH, 0.13, k * 0.95);
      }
    } else {
      build(s, c, p, true);
      const f = gate(c.open, 0.36, 0.88);
      for (let j = 0; j < s.count(3, 1) && s.left; j++) {
        const side = j & 1 ? -1 : 1,
          r = 0.66 + j * 0.25;
        s.bend(
          p,
          s.at(p, side * 1.28 * r, 0.42, -0.71),
          s.flat(c.pose.base, side * 1.44 * r, 0.09, -1.1 - j * 0.63),
          j === 1 ? STEEL : GOLD,
          SHINE,
          0.169,
          1.11 * f,
          s.count(5, 3),
          0.19,
          0.08,
          j
        );
      }
    }
    return;
  }
  if (q.name !== 'beam' || s.now - q.at > 0.38 || q.at < s.now - c.age - 0.05) return;
  const a = q.p,
    b = q.to,
    t = s.now - q.at,
    r = q.a * 0.46,
    gain = q.live ? q.b : max(0.12, q.b) * (1 - gate(t, 0.08, 0.35));
  s.axis(b.x - a.x, b.z - a.z);
  if (q.live) {
    s.line(a, b, GOLD, RAY, 0.26, 1.78 * gain, 0.141, 1.3 * gain);
    s.fork(a, b, STEEL, 0.131, 1.24 * gain, s.count(8, 3), r * 0.42, floor(s.now * 16));
    for (let j = 0; j < s.count(5, 2) && s.left; j++) {
      const side = j % 2 ? 1 : -1,
        spin = side * c.after * 8 + j * 2.46;
      const u = fract(j * 0.38 + c.after * 3.04);
      const first = s.at(s.mix(a, b, max(0, u - 0.33)), r * cos(spin), r * sin(spin));
      const last = s.at(s.mix(a, b, u), r * 0.4 * cos(spin + 1), r * 0.4 * sin(spin + 1));
      const center = s.at(s.mix(first, last, 0.5), r * 0.38 * cos(spin), r * 0.32 * sin(spin));
      s.bend(last, center, first, j & 1 ? GOLD : IRON, RUSH, 0.222, gain * 1.08, s.count(4, 2), 0.19, 0.1, j);
    }
  }
  if (s.left) spall(s, b, sat(c.after) * 0.73, GOLD, SHINE, s.count(9, 2), 6, 4.43, 1.9, 15, 0.49, gain);
  if (!q.live || c.after > 0.23) {
    for (let j = 0; j < s.count(11, 4) && s.left; j++) {
      const v = rand(j + 13),
        k = 1 - gate(t, 0.045, 0.38);
      s.kick(
        s.mix(a, b, v),
        0.75 * sin(j * 7),
        0.88 + rand(j),
        0.65 * cos(j),
        t + 0.063,
        11,
        GOLD,
        0.122,
        k * 0.66,
        0.069,
        GRAIN
      );
    }
  }
}
export const ring = {
  heavenfall: heel,
  cometHeel: heel,
  rainingSuns: shot,
  scatter: shot,
  spiritShot: shot,
  lance,
  thousandTide: tide,
};
