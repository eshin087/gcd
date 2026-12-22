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
import { darkSpark } from './veil.js';

// Bai's sign changes the motion of the *same* strands. Azure accelerates
// inward. Crimson shears out. Black holds the gaps through the blink.
// Three currents are visible from the first lift. Each current has a
// bright point running inwards with a secondary fold climbing above
// the debris. The outer dashed ground spiral stays in the game.
function arcPoint(s, p, phi, turn, width, u) {
  const r = width * (0.052 + 0.96 * u);
  const a = phi + 2.13 * u + 0.25 * sin(turn * 0.71 - u * 2.39);
  const h = width * (0.207 * sin(phi + u * 2.43) * u + 0.342 * wave(u)) - 0.41 * u;
  return s.polar(p, a, r, h);
}
function coil(s, p, k, age, width, small = false, closing = false) {
  if (k < 0.02) return;
  const rows = s.count(small ? 4 : 7, small || closing ? 2 : 3);
  const turn = small ? age * 4.2 : age * (1.28 + 0.684 * age);
  for (let i = 0; i < 3 && s.left; i++) {
    const phi = (i * tau) / 3 + turn;
    // The break follows each crest inwards. It opens progressively
    // behind the white head, without stepping from knot to knot.
    const v = 1 - fract(turn * 0.534 + i * 0.318);
    let last = p,
      force = k * 1.18;
    for (let j = 1; j <= rows && s.left; j++) {
      const u = j / rows;
      const next = arcPoint(s, p, phi, turn, width, u);
      const lift = 1 - gate(abs(v - u), 0.039, 0.39);
      const hot = k * (1.18 - 0.81 * u + 1.23 * lift);
      const lag = u - v - 0.183;
      const gap = (small ? 0.07 : s.low ? 0.194 : 0.49) * (1 - gate(abs(lag), 0.017, 0.24));
      const tip = gap > 0.005 ? s.mix(next, last, gap) : next;
      s.line(
        last,
        tip,
        i === 1 && j === 1 ? STEEL : BLUE,
        j === 1 ? SHINE : EDGE,
        small ? 0.201 : 0.247,
        force,
        (small ? 0.238 : 0.302) - u * 0.137 + 0.054 * lift,
        hot,
        i
      );
      last = next;
      force = hot;
    }
    if (s.low || !s.left) continue;
    const b = arcPoint(s, p, phi, turn, width, v);
    const back = arcPoint(s, p, phi, turn, width, v + 0.118);
    s.line(b, back, PEARL, SHINE, 0.226, 2.09 * k * wave(v), 0.07, 0.11 * k, i);
    if (s.bits && v > 0.42) s.bit(b, (p.x - b.x) * 2.4, 0.23, (p.z - b.z) * 2.4, BLUE, "'", 0.209, -0.8);
  }
  if (!s.low && s.left) s.dot(p, STEEL, 0.267, k * 1.47, BEAD);
}
// Sample the carried prop at its actual tilted roof. A short, bright
// staple on the roof leads into a curve aimed at the centre of gravity.
function held(s, p, h, k, age) {
  if (!s.left) return;
  const top = max(0.28, h.h || 0.5);
  const q = s.pt(0, top, 0);
  if (h.pivot?.quaternion) q.applyQuaternion(h.pivot.quaternion);
  q.x += h.px ?? h.x;
  q.z += h.pz ?? h.z;
  q.y += max(0, h.py ?? h._wjY ?? 0);
  const turn = atan2(p.x - q.x, p.z - q.z);
  const end = s.polar(q, turn, 0.57, -0.19),
    v = fract(age * 1.84 + h.id * 0.231);
  const arch = s.polar(q, turn + 1.19, 0.77, 1.04);
  const half = s.mix(end, p, 0.69);
  s.bend(q, arch, half, BLUE, SHINE, 0.23, 1.62 * k, s.count(3, 1), 0.53, 0.32, h.id);
  if (!s.low && s.left) {
    const tail = s.polar(q, turn - 2.43, 0.65, 0.09);
    s.line(q, tail, STEEL, EDGE, 0.199, 1.51 * k);
    if (s.left) s.ribbon(q, arch, half, v, v - 0.15, PEARL, THREAD, 0.213, 2.11 * k * wave(v), 2, 0.51);
  }
}
// Moving knot. A hard forward rim cut through by a pale curled heel
// rolls in its fixed direction. Nothing crosses the three-metre lane.
function spindle(s, c, p, r) {
  const run = hypot(p.x - r.ax, p.z - r.az),
    room = hypot(r.bx - p.x, r.bz - p.z);
  const back = min(3.07, run);
  const h = (0.58 + 0.42 * gate(run, 0, 1.61)) * (1 - 0.44 * gate(1.21 - room, 0, 1.21));
  const height = 0.86 + 0.17 * sin(c.t * 14);
  const peak = s.at(p, 0, 0.21, min(room, 0.81));
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const k = s.at(peak, j * (1.49 + 0.11 * sin(c.t * 17)), height, 0.069);
    const lip = s.at(p, j * 1.16, -0.21, -0.39 * back);
    s.bend(peak, k, lip, BLUE, EDGE, 0.376, h * 1.96, s.count(6, 2), 0.61, 0.84);
    if (s.left) {
      const tip = s.at(p, j * 0.88, 0.33 * j + 0.21, -back);
      const stitch = s.at(lip, j * 0.47, 0.73, -0.21 * back);
      s.bend(lip, stitch, tip, PEARL, SHINE, 0.243, h * 1.75, s.count(4, 1), 0.27, 0.16);
    }
    if (!s.low && s.left) {
      const foot = s.at(p, j * 0.77, -0.79, 0.09);
      s.bend(peak, s.at(foot, j * 0.53, -0.32, 0.31), foot, BLUE, RIFT, 0.247, h * 1.56, 4, 0.35, 0.25);
      if (s.left) s.line(foot, s.at(foot, j * 0.44, 0.055, -0.77 * back), STEEL, GRAIN, 0.21, h * 1.7);
      if (s.bits) shed(s, foot, STEEL, "'", 2.34, 3.67, c.t * 11 + j, -14);
    }
  }
  const phase = c.t * 9.91;
  const a = s.at(p, -1.24, 0.69 * sin(phase), -0.45 * back);
  const b = s.at(p, 1.24, -0.69 * sin(phase), -0.46 * back);
  s.bend(a, s.at(peak, 0, 0.61 * cos(phase)), b, BLUE, SHINE, 0.243, 1.57 * h, s.count(6, 2), 0.62, 0.58);
  if (s.left) s.dot(peak, STEEL, 0.279, h * 1.94, EDGE);
}
function collapse(s, c, d, e) {
  const r = d.parts.spells.rec,
    hand = d.handPoint('R', s.pt());
  const fast = c.name === 'wreckingKnot';
  if (r?.live && r?.knot?.on && (r.kind === 'knot' || r.kind === 'wreck')) {
    const p = r.knot;
    if (fast) {
      s.axis(r.px, r.pz);
      spindle(s, c, p, r);
      return;
    }
    s.axis(p.x - hand.x, p.z - hand.z);
    const k = gate(c.u, 0.091, 0.344);
    coil(s, p, k, c.t, 4.09 - 0.91 * gate(c.u, 0.61, 1));
    for (const h of r.carried) held(s, p, h, k, c.t);
    if (s.left && c.u < 0.81) {
      const m = s.at(s.mix(hand, p, 0.5), 0.57, 0.84);
      const u = fract(c.age * 1.62);
      s.ribbon(hand, m, p, u, u - 0.166, BLUE, THREAD, 0.157, k * 1.31 * wave(u), s.count(4, 1), 0.36);
    }
    return;
  }
  if (c.form) {
    drawIn(s, hand, c.u, BLUE, THREAD, 0.65, 0.82, s.count(5, 2), 0.98, c.t);
    if (r?.kind === 'wreck' && r.live) {
      const p = s.pt(r.ax, 0.41, r.az);
      s.axis(r.px, r.pz);
      const u = gate(c.t - r.tFix, 0, 0.27);
      for (let j = -1; j <= 1 && s.left; j += 2) {
        const lip = s.at(p, j * 1.18, -0.22);
        s.bend(lip, s.at(lip, -0.56 * j, 1.47 * u), p, BLUE, EDGE, 0.227, 1.61 * u, s.count(6, 2), 1.27, 1.28);
      }
    }
    return;
  }
  if (fast) {
    // Once the sweep ends the wake separates from the moving head.
    if (r?.kind === 'wreck' && r.knot && !r.live) {
      const time = d.parts.spells.T.wreck.time * 0.5,
        age = c.after - time;
      if (age < -0.012 || age > 0.414) return;
      s.axis(r.px, r.pz);
      const p = s.pt(r.bx, 0.24, r.bz);
      const v = out(age / 0.36),
        k = 1 - gate(age, 0.01, 0.39);
      for (let j = -1; j <= 1 && s.left; j += 2) {
        const tail = s.at(p, 1.09 * j, 0.44, -2.14 * (1 - v));
        const tip = s.at(p, j * (0.82 - 0.66 * v), 0.89 + v * 0.71, -0.33);
        s.bend(tip, s.at(p, j * 1.55, 0.54), tail, BLUE, THREAD, 0.232, k * 1.44, s.count(6, 2));
      }
      spall(s, p, age, STEEL, CHIP, s.count(12, 5), 2.89, 3.24, 1.68, 12, 0.38, 1.42, 6);
    }
    return;
  }
  const q = e.lens.latest();
  if (!q.live || q.name !== 'azureDraw') return;
  const t = q.age,
    p = q.p;
  if (t < 0.33) coil(s, p, 1 - gate(t, 0.061, 0.329), c.t, 3.18 * (1 - 0.91 * out(t / 0.289)), false, true);
  // Three narrow echoes go straight up as the real fragments crush in.
  const turn = out(t / 0.224),
    pale = 1 - gate(t, 0.17, 0.521);
  for (let i = 0; i < 3 && s.left; i++) {
    const a = (i * tau) / 3 + c.t * 4.3;
    const base = s.polar(p, a, 0.68 * (1 - turn), -0.71 + 0.99 * gate(t, 0.142, 0.426));
    const top = s.polar(p, a + 0.54, 0.97 * turn, turn * (i ? 1.71 + i * 0.25 : 3.34));
    s.bend(
      base,
      s.polar(p, a + 1.12, 1.52, 0.88),
      top,
      i ? BLUE : STEEL,
      SHINE,
      0.279,
      pale * 1.89,
      s.count(4, 1),
      0.46,
      0.48
    );
  }
  if (s.left) spall(s, p, t, STEEL, CHIP, s.count(8, 4), 3.51, 3.25, 3.14, 14, 0.49, 1.43, 11);
}
function yank(s, c, d) {
  const m = d.parts.spells,
    hand = d.handPoint('R', s.pt()),
    p = s.off(s.p.position, 0, 1.12);
  if (c.form && m.yank) {
    const y = m.yank,
      u = sat(y.t / y.T);
    s.axis(p.x - hand.x, p.z - hand.z);
    const h = 1 - gate(u, 0.76, 1),
      pull = u * (0.699 + 0.369 * u);
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const start = s.at(p, j * (1.22 - 0.78 * u), j * 0.23, -0.03);
      const bow = 0.31 * wave(u) * sin(u * 7.2);
      const mid = s.at(s.mix(p, hand, 0.44 + bow * 0.21), j * (1.79 - 1.52 * u) + bow, 0.98 + j * (0.67 + bow));
      const curl = s.at(p, j * 1.4, 0.91 * j, 0.62);
      s.bend(start, curl, s.at(p, j * 0.29, 0.23 * j, 0.62), BLUE, EDGE, 0.222, 1.51 * h, s.count(4, 1), 0.31, 0.31);
      if (s.left) s.bend(start, mid, hand, BLUE, EDGE, 0.209, h * 1.26, s.count(6, 2), 0.68, 0.64);
      const stop = pull + (j > 0 ? 0.047 : 0.136);
      if (s.left) s.ribbon(start, mid, hand, stop, stop - 0.353, PEARL, SHINE, 0.251, 2.23 * h, s.count(5, 2), 0.34);
      if (!s.low && s.left) {
        const hook = s.q(start, mid, hand, sat(stop));
        s.line(hook, s.at(hook, j * 0.41, 0.35, -0.61 * (1 - u)), STEEL, THREAD, 0.173, 1.71 * h * wave(stop));
      }
    }
    return;
  }
  if (c.form) {
    const k = gate(c.u, 0, 0.34);
    if (!c.beat?._wjYanked) coil(s, p, k, c.t, 1.72, true);
    if (s.left) follow(s, c, 'hand', BLUE, THREAD, 0.159, k, 0.144);
    return;
  }
  const t = c.after,
    k = 1 - gate(t, 0.071, 0.34);
  if (!k || !c.hasPin) return;
  const a = c.pin.tip;
  // A fist may freeze on the first frame of contact. Give the
  // incoming strands a visible turn at that instant, then peel them
  // back across the knuckles as simulation time resumes.
  s.face(c.yaw2);
  const v = 0.31 + 0.69 * out(t / 0.174);
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const tip = s.at(a, j * (0.64 + v * 1.097), j * (0.231 + 0.336 * v), 0.33 - v * 0.91);
    const hinge = s.at(tip, -j * 0.378, 0.46, 0.729 + 0.619 * v);
    s.bend(a, hinge, tip, BLUE, SHINE, 0.284, k * 1.92, s.count(5, 2), 0.58, 0.67);
    if (s.left) s.line(tip, s.at(tip, -0.44 * j, -0.31, -0.46), STEEL, THREAD, 0.196, k * 1.66);
    if (!s.low && s.left) {
      const vein = s.q(a, hinge, tip, 0.46);
      s.line(vein, s.at(vein, 0.27 * j, -0.419 * j, 0.436), STEEL, RIFT, 0.193, k * (2.23 - 1.49 * v));
    }
  }
  if (s.left) follow(s, c, 'tip', STEEL, EDGE, 0.19, 1.46 * k, 0.177);
  spall(s, a, t, BLUE, SHINE, s.count(9, 3), 4.31, 2.33, 1.54, 16, 0.277, 1.17, 21);
}
// The cold jade pressure envelope and warning ring are native. A
// pinpoint travels on the live arc, with just enough red inside the
// green shell to read the direction of the burst over the zebra stripes.
function point(s, c, d, e) {
  const palm = c.name === 'crimsonPalm',
    m = d.parts.spells;
  if (c.form) {
    const a = m._pt,
      r = m.rec;
    const p = ok(a) ? a : d.handPoint('R', s.pt());
    const k = gate(c.u, 0.03, 0.36);
    if (!palm && r?.kind === 'point' && r.live) {
      const h = s.pt(r.hx, r.hy, r.hz),
        j = max(0.001, c.beat.impact - r.tFix);
      const u = sat((c.t - r.tFix) / j);
      const v = max(0, u - 0.211);
      const back = s.mix(h, s.pt(r.x, 0.9, r.z), soft(v));
      back.y += sin(PI * v) * 0.8;
      s.axis(r.x - h.x, r.z - h.z);
      s.line(p, back, RED, RAY, 0.27, k * 1.82, 0.133, 0.33);
      if (!s.low)
        for (let j = -1; j <= 1 && s.left; j += 2) {
          const q = s.at(back, j * 0.53, 0.44 * j);
          s.bend(p, s.at(q, j * 0.34, 0.21), q, PEARL, THREAD, 0.177, k * 1.59, 4);
        }
    }
    // Two irregular open shells curl around the held seed. Both stay
    // visible at low detail and leave the ground warning untouched.
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const turn = c.t * 6.7 + j;
      const span = palm ? 1.18 : 1.02 - 0.28 * c.u;
      const cap = s.at(p, j * span, 0.71 * sin(turn), -0.25);
      const lip = s.at(p, j * 0.41, 0.79 * cos(turn), 0.44);
      const d = s.at(p, -j * 0.37, 0.18, 0.21);
      s.bend(p, cap, lip, palm ? RUBY : RED, EDGE, 0.264, k * 1.84, s.count(6, 2), 0.63, 0.66);
      if (s.left)
        s.bend(lip, s.at(cap, -j * 0.33, 0.48, -0.27), d, PEARL, THREAD, 0.174, k * 1.42, s.count(5, 2), 0.46, 0.27);
    }
    if (s.left) s.dot(p, RED, 0.287, 1.88 * k, BEAD);
    return;
  }
  const q = e.lens.latest();
  if (!q.live || q.name !== c.name) return;
  const t = q.age,
    k = 1 - gate(t, 0.121, palm ? 0.492 : 0.654);
  if (!k) return;
  const u = out(t / (palm ? 0.176 : 0.282)),
    p = q.p,
    n = s.count(palm ? 5 : 7, 4);
  s.face(c.yaw2);
  if (palm && t < 0.18 && s.left) s.line(c.pin.tip, p, IVORY, RUSH, 0.24, 1.57 * k);
  for (let j = 0; j < n && s.left; j++) {
    const side = j & 1 ? 1 : -1;
    const a = palm ? c.yaw2 + side * (0.84 + (0.93 * j) / n + 0.18 * rand(j + 9)) : spin(j) + 0.33;
    const r = q.a * (0.16 + 0.81 * u) * (0.88 + 0.12 * rand(j + 1));
    const edge = s.polar(p, a, r, ((palm ? 0.79 : 0.46) * sin(j * 4.1) + 0.19) * u - t * t);
    const crest = s.polar(p, a + 0.18 * side, 0.61 * r, 0.43 * u + (palm ? 0.66 : 0.25));
    const tip = s.polar(p, a + 0.57 * side, 0.91 * r, 0.34 - (0.21 * j) / n);
    const tail = s.polar(p, a - 0.24 * side, 0.28 * r, -0.26);
    s.bend(edge, crest, tail, j === 2 ? RUBY : RED, EDGE, 0.311, 1.82 * k, s.count(3, 1), 0.29, 0.36, j);
    if (s.left)
      s.bend(
        edge,
        s.polar(p, a + 0.31 * side, r, 0.67 * u),
        tip,
        palm ? RUBY : j % 2 ? PEARL : RUBY,
        SHINE,
        0.214,
        1.67 * k,
        s.count(2, 1),
        0.33,
        0.27
      );
    if (!s.low && s.left) s.line(s.flat(edge), s.flat(tail), RED, GRAIN, 0.166, 0.93 * k, 0.082, 0.19 * k, j);
    if (j % 2 === 1 && t < 0.12) s.bit(edge, sin(a) * 3.6, 0.7 + 3 * rand(j), cos(a) * 3.6, RUBY, '7', 0.39, -12);
  }
  spall(s, p, t, palm ? STEEL : DUSK, CHIP, s.count(8, 3), 5.24, 4.51, palm ? 0.97 : 3, 18, 0.61, 1.07);
}
function twice(s, c, d, e) {
  darkSpark(s, c, d, e);
  if (!c.i || !c.form || !s.left) return;
  const u = c.u;
  if (u < 0.16 || u > 0.63) return;
  const p = c.load.spine,
    t = sat((u - 0.16) / 0.47);
  if (c.pose.spine.distanceToSquared(p) < 1.8) return;
  const v = out(t);
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const x = s.at(p, 0.23 * j, 0.47);
    const y = s.at(p, -0.22 * j, -0.73 + 0.51 * v);
    s.line(x, y, j > 0 ? RED : DUSK, RIFT, 0.187, 1.06 * (1 - t), 0.083, 0.34 * (1 - t));
  }
}
export const gravity = {
  doubleSpark: twice,
  azureDraw: collapse,
  azureYank: yank,
  crimsonCast: point,
  crimsonPalm: point,
  wreckingKnot: collapse,
};
