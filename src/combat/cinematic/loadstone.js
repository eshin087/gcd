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

// Only the held object is connected. The tether unthreads into it
// as he cocks his head or closes the conducting hand.
function pull(s, a, q, u, rate, hot = 1) {
  const b = q.p,
    dist = a.distanceTo(b);
  if (dist < 0.6 || dist > 19 || !s.left) return;
  const v = fract(u * rate + q.id * 0.31);
  const up = s.off(s.mix(a, b, 0.57), 0, min(0.88, dist * 0.087), 0);
  const p = s.q(a, up, b, v),
    tail = s.q(a, up, b, max(0, v - 0.24));
  s.line(p, tail, BLUE, THREAD, 0.194, hot * 1.43 * wave(v), 0.09, 0.48 * hot * wave(v), q.id);
  if (!s.low && s.left) {
    const k = fract(v + 0.51),
      near = s.q(a, up, b, k);
    s.line(
      near,
      s.q(a, up, b, max(0, k - 0.083)),
      JADE,
      SHINE,
      0.167,
      1.52 * hot * wave(k),
      0.09,
      0.53 * hot * wave(k),
      2
    );
  }
}
function curbPull(s, c, d, e) {
  const p = c.pose,
    t = c.after;
  const eye = s.at(p.head, -0.088, 0.021, 0.17),
    hot = c.i ? 1.14 : 0.85;
  const k = c.i ? gate(c.u, 0, 0.98) : gate(c.u, 0, 0.21);
  let q;
  for (const v of e.cargo.list)
    if (v.live && v.move === c.name && v.state === 3) {
      q = v;
      break;
    }
  if (!q) {
    if (!c.i) catchLight(s, eye, c.u / 0.31, BLUE, 0.71);
    if (c.i && t >= 0 && t < 0.265) {
      const v = t / 0.265;
      const chin = s.at(eye, 0.066, -0.31, 0.141);
      wick(s, s.off(c.pin.head, 0, 0.128), chin, v, BLUE, 0.184, 1.59, 0.52);
    }
    return;
  }
  const face = s.off(eye, -0.144, 0, 0),
    edge = s.off(eye, 0.089, 0.032, 0);
  s.line(face, edge, BLUE, SHINE, 0.166, (1.34 + 0.46 * k) * hot, 0.112, 0.88 * hot);
  pull(s, eye, q, q.age, 1.61, 1.15);
  // A pair of braided strands wind onto the car. Their planes tilt as
  // the load rises. Pull them in tight on the nod instead of leaving an
  // unmotivated slash through the arm in his pocket.
  const r = (q.source.kind === 'car' ? 2.37 : 1.61) * (1 - 0.33 * (c.i ? k : 0));
  const n = s.count(3, 2);
  for (let j = 0; j < n && s.left; j++) {
    const a = q.age * (j === 1 ? -4.72 : 4.1) + j * 2.166,
      side = j === 1 ? -1 : 1;
    const high = side * 0.71 * sin(a),
      p = q.p;
    const first = s.polar(p, a, r, high);
    const second = s.polar(p, a - side * 1.21, r * 1.67, 0.36 - high * 0.61);
    const last = s.polar(p, a - side * 2.18, r * 0.93, -0.49 * side);
    s.bend(
      first,
      second,
      last,
      j === 1 ? JADE : BLUE,
      j === 2 ? SHINE : RIFT,
      0.242,
      hot * 1.77,
      s.count(6, 2),
      0.36,
      0.28,
      j
    );
    if (s.low || !s.left) continue;
    const v = fract(q.age * 1.83 + 0.356 * j);
    const shard = s.polar(p, a + 0.13, r + 0.41 * v, high - 0.61 * v);
    s.line(first, shard, STEEL, CHIP, 0.169, 1.59 * hot * wave(v), 0.074, 0.53 * hot * wave(v), j);
  }
}
function vertical(s, c, d, e) {
  const tower = c.name === 'bringDown',
    p = c.pose,
    T = d.parts?.terrain;
  for (const q of T?.drops ?? empty) {
    if (!q.live || q.attack !== c.name || q.quiet || !s.left) continue;
    const a = p.hand,
      tone = q.fixed ? RED : BLUE;
    if (!q.released) {
      const u = gate(q.t, 0, 0.53),
        h = (0.79 + 0.19 * cos(6.27 * q.t)) * u;
      const edge = s.at(a, -0.046, 0.39 + 0.14 * u, 0.084);
      s.line(a, edge, tone, SHINE, 0.175, 1.61 * h, 0.105, 1.24 * h);
      for (const v of e.cargo.list)
        if (v.live && v.source === q.piece && v.state === 3 && s.left) {
          if (!q.fixed) pull(s, edge, v, q.t, 1.91);
          else if (s.left) wick(s, edge, s.off(edge, 0, -0.64), fract(q.t * 2.77), RED, 0.214, 1.87, 0.41);
          // Draw thin, downward-falling chips off the rising underside.
          // While locked they hang almost motionless. Stop when the drop
          // lets go, distinct from its upward slipstream.
          const b = q.piece,
            r = tower ? 2.89 : 1.073;
          const root = s.pt(b.px, b.py + (b.y0 || 0), b.pz);
          for (let i = 0; i < s.count(tower ? 12 : 7, 3) && s.left; i++) {
            const f = fract(q.t * (tower ? 1.31 : 1.65) + i * 0.319);
            const angle = spin(i),
              j = q.fixed ? 0.35 + 0.26 * f : f;
            const tip = s.polar(root, angle, r * (0.741 + 0.31 * rand(i)), -(0.1 + j * j * (tower ? 1.83 : 1.06)));
            const top = s.off(tip, 0, 0.12 + 0.43 * j, 0);
            s.line(
              tip,
              top,
              i % 4 ? tone : STEEL,
              i % 3 ? GRAIN : CHIP,
              0.189,
              1.66 * h * wave(f),
              0.111,
              0.43 * h * wave(f),
              i
            );
          }
        }
    } else {
      const v = sat(q.piece.t / 0.34);
      wick(s, s.off(a, 0, tower ? 1.67 : 1.04), a, v, RED, 0.234, 1.83, 0.61);
      if (s.left && v < 1) s.line(a, s.at(a, 0.22, -0.42, 0.146), RUBY, RIFT, 0.238, 1.61 * wave(v));
    }
  }
}
function theOrbit(s, c, d, e) {
  const p = c.pose,
    t = c.after;
  for (const q of e.cargo.list) {
    if (!q.live || q.state !== 3 || q.move !== c.name || !s.left) continue;
    if (!c.i)
      pull(s, q.p.x * s.z - q.p.z * s.x > p.base.x * s.z - p.base.z * s.x ? p.off : p.hand, q, q.age, 1.16, 0.84);
    // Each panel sweeps out a short trailing comma in the tangent of
    // the actual orbit. Use its own wake while the pieces are converging.
    const alpha = gate(q.age, 0.15, 0.8),
      r = hypot(q.p.x - p.base.x, q.p.z - p.base.z),
      theta = atan2(q.p.x - p.base.x, q.p.z - p.base.z);
    const a = s.polar(p.base, theta - 0.19, r + 0.071, q.p.y - p.base.y - 0.041);
    const k = s.polar(p.base, theta - 0.514, r * 1.067, q.p.y - p.base.y + 0.136);
    const z = s.polar(p.base, theta - 0.88, r, q.p.y - p.base.y - 0.07);
    const near = s.mix(q.p, a, alpha),
      end = s.mix(q.old, z, alpha);
    s.bend(near, s.mix(q.tail, k, alpha), end, BLUE, EDGE, 0.269, 1.66, s.count(5, 2), 0.31, 0.19, q.id);
    if (s.left && !s.low) {
      const u = fract(q.age * 1.55 + 0.37 * q.id);
      wick(s, s.off(end, 0, -0.219), s.off(near, 0, -0.167), u, JADE, 0.178, 1.48, 0.45);
    }
  }
  if (!c.i) return;
  const tone = c.last ? RED : BLUE;
  if (c.form) wick(s, p.wing, p.hand, c.u, tone, 0.198, 1.63);
  pressure(s, c, 'hand', tone, c.last ? RIFT : RUSH, t, 0.198, 0.16, 1.14);
}
function roadItself(s, c) {
  const p = c.pose,
    t = c.after;
  if (c.form) {
    const f = gate(c.u, 0.16, 0.88);
    for (let j = 0; j < s.count(8, 3) && s.left; j++) {
      const a = s.flat(p.foot, (j % 2 ? 1 : -1) * (0.34 + 0.14 * j), 0.119, sin(j) * 0.79);
      wick(s, a, p.foot, fract(f + j * 0.16), BLUE, 0.148, 1.19, 0.47, CHIP);
    }
  }
  pressure(s, c, 'foot', RED, RIFT, t, 0.24, 0.22, 1.3);
  if (t >= 0) {
    const p = s.flat(c.pin.foot);
    splitGround(s, p, t / 0.39, 1.87, s.count(6, 2), RED, 1.51, 0.11, 0.21, RIFT, 0.62);
    spall(s, p, t, STEEL, CHIP, s.count(10, 3), 7.2, 2.8, 0.69, 13, 0.38);
  }
}
function castOff(s, c, d, e) {
  const p = c.pose,
    t = c.after;
  for (const q of e.cargo.list) {
    if (!q.live || q.state !== 3 || q.move !== c.name || !s.left) continue;
    const side = (q.p.x - p.base.x) * s.z - (q.p.z - p.base.z) * s.x > 0 ? 1 : -1;
    const hand = side > 0 ? p.off : p.hand;
    if (!c.i) pull(s, hand, q, q.age, 1.86);
    // Reflected light slides under each held slab like a displaced
    // floor plane. When it leaves, the bevel and the wake take over.
    const phase = q.age * 3.61,
      depth = 0.36 + 0.11 * sin(phase + q.id);
    const a = s.at(q.p, side * 1.29, -depth, 0.17);
    const b = s.at(q.p, side * 0.121, -0.25 - depth, 0.83);
    const z = s.at(q.p, -side * 0.836, -depth, 0.46);
    s.bend(a, b, z, BLUE, RAY, 0.253, 1.82, s.count(5, 2), 0.48, 0.69, q.id);
    const n = s.count(6, 1);
    for (let j = 0; j < n && s.left; j++) {
      const u = fract(q.age * 1.74 + j * 0.467),
        x = rand(j + q.id);
      const v = s.at(q.p, side * (1.14 - 2.06 * x), -0.24 - 0.91 * (1 - u), 0.37 + 0.45 * x);
      s.line(
        v,
        s.off(v, -0.097 * side, -0.29 - 0.24 * x),
        j % 2 ? JADE : BLUE,
        CHIP,
        0.184,
        1.61 * wave(u),
        0.067,
        0.51 * wave(u),
        j
      );
    }
  }
  if (!c.i) return;
  if (c.form) wick(s, p.wing, p.hand, c.u, BLUE, 0.212, 1.49);
  pressure(s, c, 'hand', BLUE, RAY, t, 0.195, 0.142, 1.16);
}
// The heel books a line of slab eruptions. Keep the official rail
// timing and make the inside edge split like a deck of road plates.
// Paint newest first, so the moving lip always survives on low.
function pavement(s, R) {
  if (!R.live || !s.app.allows('roadItself')) return;
  s.axis(R.dx, R.dz);
  for (let i = R.n - 1; i >= 0 && s.left; i--) {
    const t = R.t - R.at[i];
    if (t < 0 || t > 0.444) continue;
    const p = s.pt(R.x[i], 0.117, R.z[i]),
      u = t / 0.444;
    const h = 1 - gate(t, 0.125, 0.444),
      wave0 = wave(out(u) * 0.5 + u * 0.5);
    const turn = i & 1 ? 1 : -1,
      tone = R.quiet ? STEEL : RED;
    const l = s.at(p, -0.82, 0.03, 0.19 * turn),
      r = s.at(p, 0.8, 0.023, -0.19 * turn);
    const mid = s.at(p, 0.19 * turn, 0.113 + 0.59 * wave0, 0.38 * u);
    s.line(mid, l, tone, RIFT, 0.319, 2.26 * h, 0.193, 1.16 * h, i);
    if (s.left) s.line(mid, r, tone, EDGE, 0.274, 1.84 * h, 0.134, 1.48 * h, i + 1);
    if (s.left) {
      const a = s.at(mid, turn * 0.42, -0.03, 0.33);
      s.line(mid, a, STEEL, CHIP, 0.183, 1.79 * h, 0.124, 1.12 * h, i);
    }
    if (s.low) continue;
    for (let j = 0; j < 6 && s.left; j++) {
      const m = rand(19 * i + j),
        side = j & 1 ? 1 : -1;
      const a = s.at(p, side * (0.21 + 0.5 * m + 0.22 * u), 0.044 + wave0 * (0.34 + 0.49 * m), 0.73 * rand(j) - 0.37);
      const edge = s.at(a, 0.24 * side, 0.15 * wave0, (-0.31 - 0.22 * m) * turn);
      s.line(a, edge, j % 3 ? STEEL : tone, j % 2 ? CHIP : SHINE, 0.221, h * 1.57, 0.132, h * 1.12, i * 6 + j);
      if (s.left && j < 3)
        s.line(a, s.at(a, 0.11 * side, -0.24 * wave0, -0.28), IRON, EDGE, 0.164, 1.13 * h, 0.091, 0.39 * h);
    }
  }
}
export function downforce(s, c, d, e) {
  const T = d.parts?.terrain;
  if (T?.line && s.left) pavement(s, T.line);
  for (const q of T?.drops ?? empty) {
    const b = q.piece;
    if (!q.live || !b || !s.left || !s.app.allows(q.attack) || q.quiet || !q.released || b.state !== 4) continue;
    const y = b.py + (b.y0 || 0),
      tower = q.attack === 'bringDown';
    const root = s.pt(b.px, max(0.161, y), b.pz),
      h = gate(b.t, 0, 0.097);
    const n = s.count(tower ? 9 : 5, 2);
    for (let j = 0; j < n && s.left; j++) {
      const v = fract(b.t * 2.38 + j * 0.373),
        r = (tower ? 2.93 : 1.18) * (0.93 + 0.117 * cos(j * 7)),
        a = spin(j);
      const p = s.polar(root, a, r, 0.053 + v * 0.49);
      const trail = s.off(p, 0.042 * sin(j), (0.62 + 1.49 * v) * h, -0.24 - 0.51 * h);
      s.line(p, trail, j % 3 ? RED : RUBY, SHINE, 0.263, 1.84 * wave(v) * h, 0.119, 0.46 * wave(v) * h, j);
    }
  }
}
export const loadstone = { curbPull, bringDown: vertical, overhead: vertical, theOrbit, roadItself, castOff };
