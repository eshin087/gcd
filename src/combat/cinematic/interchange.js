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

// Pit Viper. Cold machined steel, heated brass, and dark stripes of road grit.
// Keep the timed flashes and each moving object on the original path. Use
// the barrel pose captured on this discharge even when the next aim changes.
function tracer(s, d, q, per) {
  const u = sat(q.t / max(0.0001, q.T));
  const h = q.kind === 'bullet',
    big = q.kind === 'shell';
  const at = d.fx._at(q, u, s.pt(), true);
  const tail = d.fx._at(q, max(0, u - min(big ? 0.36 : 0.28, (h ? 0.041 : 0.112) / q.T)), s.pt(), true);
  s.axis(at.x - tail.x, at.z - tail.z);
  if (q.visualMove === 'convoy') {
    // The ricocheting lower line and the falling volley share a clock.
    // Let their spectral edges diverge against the gray traffic.
    if (per > 0)
      s.line(
        at,
        tail,
        h ? BLUE : IRON,
        h ? RAY : FLAME,
        h ? 0.247 : 0.351,
        h ? 2.24 : 2.16,
        h ? 0.141 : 0.193,
        h ? 0.93 : 0.74
      );
    if (per >= 2) {
      const hot = s.mix(at, tail, h ? 0.32 : 0.21);
      s.line(at, hot, h ? IVORY : GOLD, SHINE, h ? 0.219 : 0.293, 2.04, 0.109, 0.84);
    }
    if (per >= 3) {
      const b = d.fx._at(q, max(0, u - min(0.46, (h ? 0.078 : 0.22) / q.T)), s.pt(), true);
      s.line(tail, b, h ? STEEL : FIRE, h ? THREAD : RUSH, h ? 0.121 : 0.257, 1.48, 0.063, 0.42);
    }
    if (per >= 4 && !h) {
      const m = s.mix(at, tail, 0.76);
      s.line(m, s.at(tail, 0.239, 0.12, -0.21), GOLD, CHIP, 0.177, 1.62, 0.084, 0.36);
    }
    return;
  }
  const w = big ? 0.43 : h ? 0.175 : 0.256;
  if (per >= 1)
    s.line(at, tail, h ? STEEL : big ? SAINT : IRON, h ? RAY : RUSH, w, h ? 2.08 : 1.87, w * 0.44, h ? 0.92 : 0.41);
  if (per < 2) return;
  const m = s.mix(at, tail, 0.43);
  s.line(at, m, GOLD, SHINE, w * 1.33, 1.42, 0.1, 0.13);
  if (per >= 3) {
    const b = d.fx._at(q, max(0, u - min(0.46, (h ? 0.055 : 0.14) / q.T)), s.pt(), true);
    s.line(m, b, h ? IRON : big ? FIRE : DUSK, h ? THREAD : FLAME, w * 0.91, h ? 1.64 : 1.12, w * 0.42, 0.28);
    if (!h && per >= 5) {
      // Clocks on the two faces of a falling round are offset slightly.
      const a = s.mix(m, tail, 0.92);
      for (let j = -1; j < 2; j += 2) {
        const k = s.at(a, j * (big ? 0.36 : 0.236), 0.06, 0);
        s.line(k, s.at(tail, j * 0.14, j * 0.16, -0.12), j === 1 ? IVORY : IRON, CHIP, 0.142, 1.12);
      }
    }
  }
}
function scuff(s, q, n) {
  const a = q.p,
    t = q.age,
    b = q.to;
  s.axis(a.x - b.x, a.z - b.z);
  if (q.tag === 'bullet') {
    if (t > 0.264) return;
    const rise = 1 - gate(t, 0.034, 0.233);
    // A short, hard patter. Never bridge two consecutive hits.
    if (t < 0.08 && s.left) s.line(s.at(a, 0.37, 0.21), s.at(a, -0.29, -0.16), STEEL, SHINE, 0.112, 1.93 * rise);
    spall(s, a, t, IRON, CHIP, min(n, 6), 7, 2.65, 1.64, 16, 0.269, 1.44, q.at);
  } else {
    const big = q.tag === 'shell',
      r = big ? 3.21 : 1.71;
    const h = 1 - gate(t, 0.11, 0.62);
    if (t > 0.58 || n < 1) return;
    // A dirt skirt arrives behind the first bright metal. The lobes are
    // directional at a wall and flatten on the asphalt.
    const count = min(6, floor(n / 2));
    for (let j = 0; j < count && s.left; j++) {
      const theta = spin(j) + q.at * 3;
      const u = out(t * 4.17),
        b = rand(j + 2.43);
      const reach = u * r * (0.75 + 0.41 * b),
        rise = 0.22 + wave(t * 1.7) * b * 0.82;
      const tip = s.polar(a, theta, reach, rise);
      const k = s.polar(a, theta + 0.29, reach * 0.72, 0.05);
      s.line(tip, k, j % 2 ? STEEL : DUSK, j % 2 ? CHIP : MIST, j % 2 ? 0.24 : 0.49, h * 0.93);
    }
    spall(s, a, t, IRON, THREAD, n - count, big ? 12.5 : 7.8, 4.9, q.a ? 2 : PI, 22, 0.53, 1.46, q.at);
    if (t < 0.12 && s.bits) shed(s, a, GOLD, "'", 4.6, 4, q.at * 4, -17);
  }
}
export function road(s, c, d, e) {
  const shots = d.fx?.flying ?? empty;
  for (let i = 0; i < shots.length && s.left; i++) {
    const q = shots[i];
    if (!q.visualMove || !s.app.allows(q.visualMove)) continue;
    tracer(s, d, q, floor(s.left / (shots.length - i)));
  }
  const spots = e.echoSparks;
  for (let i = 0; i < spots.n && s.left; i++) {
    const q = spots.latest(i);
    if (!q.live || !s.app.allows(q.name)) continue;
    scuff(s, q, min(s.left, s.count(q.tag === 'shell' ? 24 : 12, q.tag === 'shell' ? 7 : 3)));
  }
}
// Two expansion fronts start at the sleeve. Each has a narrow pressure
// notch, two short lateral ears, then a cooling seam on the lip.
function cannon(s, c, d) {
  const rig = d.h.cannonVisual,
    m = d.move;
  if (!rig?.active || !m) return;
  const a = rig.tip,
    n = rig.axis,
    t = rig.elapsed;
  s.axis(n.x, n.z);
  if (m.stage === 'raise') {
    const k = sat(m.st / m.def.raise);
    for (let j = -1; j <= 1; j += 2) {
      const h = s.at(rig.joint, j * 0.12, 0.18),
        b = s.at(a, j * 0.145, 0.024);
      s.line(s.mix(h, b, k), h, IRON, THREAD, 0.118, k * 1.42);
      if (k > 0.53) s.line(b, s.at(b, j * 0.28, -0.11, -0.33), STEEL, SHINE, 0.14, k * 1.29);
    }
    return;
  }
  if (!(t < 0.37)) return;
  const k = 1 - gate(t, 0.012, 0.128),
    u = out(t / 0.093);
  const front = s.off(a, n.x * (0.48 + 0.52 * k), n.y * (0.48 + 0.52 * k), n.z * (0.48 + 0.52 * k));
  if (k > 0.07) {
    s.line(a, front, SAINT, RUSH, 0.34, 1.98 * k, 0.138, 0.36 * k);
    const teeth = s.count(6, 2);
    for (let i = 0; i < teeth; i++) {
      const theta = (i * tau) / teeth + 0.19 + (m.shot % 2) * 0.43;
      const side = cos(theta),
        y = sin(theta);
      const p = s.at(a, side * 0.14, y * 0.14);
      const l = (0.48 + 0.3 * u) * (i % 2 ? 0.84 : 1.22);
      const v = s.at(p, l * side, l * y, 0.08 - 0.15 * u);
      const knee = s.at(p, side * l * 0.53, y * l * 0.53, 0.36);
      s.bend(p, knee, v, i % 2 ? IRON : STEEL, EDGE, 0.22, k * 1.67, s.count(3, 2), 0.28, 0.16, i);
      if (i % 2 === 0 && t < 0.056)
        s.bit(v, s.z * side * 3 - s.x * 0.86, 3 * y, -s.x * side * 3 - s.z * 0.86, IRON, "'", 0.158, -7);
    }
  }
  const vent = 1 - gate(t, 0.09, 0.35);
  for (let j = -1; j <= 1; j += 2) {
    const lip = s.at(a, j * 0.18, 0.05, -0.07);
    const run = s.at(a, j * (0.51 + 1.56 * t), 0.12 + 1.4 * t, -0.53 - 0.78 * u);
    s.bend(lip, s.at(lip, j * 0.41, 0.12, -0.06), run, IRON, FLAME, 0.175, 0.96 * vent, s.count(3, 1));
    if (!s.low) s.line(s.at(a, j * 0.29, 0.07, -0.29), s.at(run, j * 0.32, 0.32, 0.18), DUSK, MIST, 0.42, 0.89 * vent);
  }
  if (!s.low && m.shot > 0 && t < 0.117) {
    // Single ejected sliver with a tumbling edge, on the outside only.
    const x = s.at(rig.joint, -0.29, 0.07, 0.37);
    s.kick(x, -s.z * 5.2 - s.x * 1.74, 2.15, s.x * 5.2 - s.z * 1.74, t, 19, IVORY, 0.142, 0.96, 0.036, CHIP);
    if (t < 0.03) s.bit(x, -s.z * 5.2, 2.2, s.x * 5.2, IRON, '7', 0.43, -14, true);
  }
}
export function tracks(s, c, d, grip, hue = IRON) {
  const h = d.h,
    wh = h.P.wheel;
  if (!wh?.length || grip < 0.04) return;
  s.face(h.yaw);
  // Outermost ground points of the actual wheels. Black paired tread
  // with a powder ridge rolling off the side that bears the weight.
  for (let z = 0; z < 2; z++) {
    const side = z ? 1 : -1;
    let p = null,
      back = Infinity;
    for (const w of wh) {
      const x = w.x - h.x,
        dz = w.z - h.z,
        ahead = s.x * x + s.z * dz;
      if ((s.z * x - s.x * dz) * side > 0.12 && w.y < 1.44 && ahead < back) {
        back = ahead;
        p = w;
      }
    }
    if (!p) continue;
    const tread = s.flat(p, 0, 0.069),
      r = 0.57 + 2.36 * grip;
    const end = s.at(tread, 0.16 * side, 0.01, -r);
    if (!s.left) break;
    s.line(tread, end, DUSK, GRAIN, 0.33, 1.42 * grip, 0.24, 0.11);
    const m = s.at(tread, side * 0.24, 0.16, -0.55);
    s.bend(tread, m, s.at(end, side * 0.23, 0.43), hue, CHIP, 0.227, 1.17 * grip, s.count(3, 1));
    if (!s.low) {
      for (let j = 0; j < 5 && s.left; j++) {
        const t = fract(s.now * 2.37 + j * 0.2),
          a = s.mix(tread, end, t);
        s.line(a, s.at(a, 0.23 * side, 0.04, -0.08), STEEL, GRAIN, 0.126, grip * (1 - t));
      }
      if (grip > 0.52) s.bit(m, side * s.z * 2 - s.x * 4, 1.57, -side * s.x * 2 - s.z * 4, IRON, "'", 0.283, -12);
    }
  }
}
export function fold(s, c, d, tone = STEEL) {
  const h = d.h,
    b = d.move;
  if (!b || (b.stage !== 'fold' && b.stage !== 'out')) return false;
  const u = sat(b.st / max(0.01, b.stage === 'out' ? b.def.foldOut : b.def.foldIn));
  const k = wave(u);
  for (let j = 0; j < 2; j++) {
    const sign = j ? 1 : -1;
    const p = h.P.burner[j],
      v = h.P.fist[j];
    const a = s.at(p, sign * 0.13, 0),
      r = s.at(v, sign * 0.09, 0.26);
    const m = s.at(s.mix(a, r, 0.49), sign * 0.22, 0.42);
    s.ribbon(a, m, r, sat(u * 1.36), sat(u * 1.36 - 0.46), tone, THREAD, 0.195, 1.63 * k, s.count(4, 2), 0.063, j);
    const b = s.mix(a, r, u);
    if (!s.low) s.line(b, s.at(b, sign * 0.47, 0.14, -0.31), IRON, SHINE, 0.145, 1.73 * k);
    if (u > 0.4 && u < 0.67) shed(s, b, tone, "'", 1.6, 1.7, j, -14);
  }
  return true;
}
function convoy(s, c, d) {
  if (fold(s, c, d) || !d.move) return;
  const h = d.h,
    m = d.move;
  if (m.stage !== 'drive') return;
  tracks(s, c, d, sat(abs(h.speed) / 16));
  for (let i = 0; i < 2; i++) {
    const a = h.P.gun[i],
      n = h.P.gunAim[i],
      b = h.P.cell[(m.out * 5) % 8];
    const v = 0.21 + 0.91 * wave(fract(m.st / m.def.gap + i * 0.5));
    if (m.shot < m.def.rounds && s.left) {
      s.line(a, s.off(a, n.x * 0.83, n.y * 0.83, n.z * 0.83), BLUE, RUSH, 0.216, 1.82 * v);
      if (s.left && !s.low) s.line(a, s.at(a, (i ? 1 : -1) * 0.33, 0.13, -0.265), IVORY, CHIP, 0.163, 1.41 * v);
    }
    if (m.out < m.def.count && b && i === 0) s.line(b, s.at(b, 0, 0.91, -0.17), IRON, FLAME, 0.32, 1.34 * v);
    if (!s.low) {
      const w = s.at(h.P.stack[i], 0, 0.66, -0.68);
      s.bend(h.P.stack[i], w, s.at(w, (i ? 1 : -1) * 0.36, 0.29, -1.76), DUSK, MIST, 0.58, 1.03, 4);
    }
  }
}
function afterburn(s, p, n, strength, a) {
  const row = s.at(p, 0, 0.036, -a * 0.48);
  s.line(p, s.at(p, 0, 0.05, -a), STEEL, RUSH, 0.33, 1.91 * strength, 0.102, 0.14);
  s.line(p, row, IRON, FLAME, 0.44, 1.12 * strength, 0.19, 0.32);
  if (!s.low) {
    for (let k = 0; k < 4; k++) {
      const u = fract(s.now * 3.3 + k * 0.25);
      const q = s.at(p, n * 0.17 * u, 0.06 + 0.28 * u, -a * u);
      s.line(
        q,
        s.at(q, n * 0.18, 0.09, -0.67),
        k % 2 ? GOLD : DUSK,
        k % 2 ? CHIP : MIST,
        0.27,
        strength * wave(u) * 1.13
      );
    }
  }
}
function dive(s, c, d) {
  const h = d.h,
    m = d.move;
  if (fold(s, c, d) || !m) return;
  s.face(h.yaw);
  const k = gate(m.st, 0, 0.09);
  for (let i = 0; i < 2; i++) {
    const a = h.P.burner[i],
      side = i ? 1 : -1;
    afterburn(s, a, side, k, 3.26 + sin(35 * m.st) * 0.42);
    const v = h.P.pod[i];
    s.bend(
      v,
      s.at(v, side * 0.21, -0.26, -2.3),
      s.at(v, side * 0.84, -0.31, -4.1),
      STEEL,
      THREAD,
      0.129,
      0.99 * k,
      s.count(6, 2)
    );
  }
  const t = fract(m.st / (m.def.every || 1));
  if (m.shot < m.def.bombs) s.line(h.P.chest, s.at(h.P.chest, 0, -0.77, -t * 0.3), IRON, FLAME, 0.36, 1.13 * wave(t));
}
function barrage(s, c, d) {
  const m = d.move,
    h = d.h;
  if (!m) return;
  fold(s, c, d, IRON);
  if (m.stage === 'fold') return;
  const last = m.shot > 0,
    elapsed = m.stage === 'out' ? m.st + 0.08 : m.stage === 'kick' ? m.st : m.aimT - (m.def.aim - m.def.gap);
  if (last && elapsed < 0.37) {
    const p = h.P.stack[(m.shot - 1) % 2],
      n = h.P.aim[(m.shot - 1) % 2];
    s.axis(n.x, n.z);
    const k = 1 - gate(elapsed, 0.036, 0.35),
      u = out(elapsed * 7.4);
    for (let j = -1; j <= 1; j += 2) {
      const col = s.at(p, j * (0.13 + 1.3 * u), 0.23 * u, 0.2);
      const back = s.at(col, j * 0.41, 0.28, -1.05);
      s.bend(col, s.at(p, j, 0.36, 0.77), p, STEEL, EDGE, 0.23, 1.3 * k, s.count(4, 1));
      if (!s.low) s.bend(col, back, s.at(back, j * 0.12, 0.82, -0.7), DUSK, MIST, 0.52, k, 4);
      if (elapsed < 0.09) shed(s, col, IRON, "'", 2.4, 3, j, -17);
    }
    spall(s, p, elapsed, GOLD, CHIP, s.count(9, 3), 8, 3, 1.39, 17, 0.35, 1.21);
  }
  if (m.stage === 'aim') {
    const u = sat(m.aimT / m.def.aim),
      p = h.P.stack[m.shot % 2];
    for (let j = -1; j <= 1; j += 2) {
      const a = s.at(p, j * 0.16);
      s.line(a, s.at(a, 0, -0.086, -0.79 * u), IRON, THREAD, 0.187, u * 1.23);
    }
  } else if (m.stage === 'kick' && !s.low && s.left > 9) tracks(s, c, d, 0.72);
}
function cruise(s, c, d) {
  const m = d.move,
    h = d.h;
  if (!m) return;
  if (m.stage === 'fold') {
    fold(s, c, d, IRON);
    return;
  }
  if (m.stage === 'hang') return;
  if (m.stage === 'out' && m.spot) {
    const p = s.pt(m.spot.x, 0.098, m.spot.z),
      u = sat(m.st / 0.5),
      dome = wave(u);
    const n = s.count(9, 3);
    for (let j = 0; j < n; j++) {
      const a = spin(j) - 0.16,
        r = rand(j + 12),
        l = out(u * 1.9) * (1.74 + 2.33 * r);
      const lip = s.polar(p, a, l, 0.21 + 0.43 * dome);
      const mid = s.polar(p, a + 0.2, l * 0.81, 1.06 * dome);
      s.bend(
        lip,
        mid,
        p,
        j % 3 ? IRON : STEEL,
        GRAIN,
        0.32,
        1.42 * (1 - gate(u, 0.27, 1)),
        s.count(2, 1),
        0.4,
        0.22,
        j
      );
      const gas = s.polar(lip, a - 0.31, 0.47 * u, dome * (0.73 + 1.77 * r));
      s.line(lip, gas, DUSK, MIST, 0.74, 0.94 * dome, 0.63, 0.25 * dome, j);
    }
    spall(s, p, m.st, IVORY, THREAD, s.count(14, 4), 12, 6.07, PI, 21, 0.67, 1.22, 23);
    return;
  }
  const down = m.stage === 'down',
    k = down ? 1 : 1 - gate(m.st, 0.16, 0.435),
    lift = down ? 1 : -1;
  const p = s.pt(h.x, h.alt + 0.08, h.z);
  // Cooling column separates into a volley of tilted smoke curls.
  for (let i = 0; i < s.count(6, 2); i++) {
    const a = spin(i) + m.st * 1.49;
    const r = 0.45 + 0.3 * rand(i),
      start = s.polar(p, a, r, 0);
    const mid = s.polar(p, a + 0.042, r + 0.12, lift * 1.47);
    const end = s.polar(p, a + 0.52, r + 0.56, lift * (2.7 + rand(7 + i) * 2.4));
    s.bend(start, mid, end, i % 2 ? IRON : STEEL, RUSH, 0.275, k * 1.73, s.count(3, 2));
    if (!s.low)
      s.bend(end, s.polar(end, a, 0.5, lift), s.polar(end, a - 0.42, 0.76, lift * 2.7), DUSK, MIST, 0.67, k * 0.96, 2);
  }
  if (!down && m.st < 0.35) {
    const a = s.flat(p, 0, 0.09);
    splitGround(s, a, m.st / 0.35, 2.86, s.count(5, 2), IVORY, 0.91, 1.7, 0.32, GRAIN, 0.84);
  }
}
export const interchange = { cannon, convoy, dive, barrage, cruise };
