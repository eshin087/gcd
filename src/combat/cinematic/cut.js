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

import { CONTACT } from './strokes.js';
import { comboMode } from './form.js';
const GEM = [0.228, 3.8, 0.228];

// Keep the bevel and its broken reflection on the same measured blade.
// Interpolate only between successive samples of the same cut. Reject a
// teleport, a reversal across the grip, and the portion behind a front cut.
// A fast whirl goes around the actor in only a handful of samples at
// 30 Hz. Hermite interpolation uses the throw of the hilt as well as the
// turning of the sword. Keep the endpoints, clamp tangents on reversals and
// never interpolate through a different swing.
function arcPoint(s, a, b, previous, next, v, prop, limit) {
  const u = 1 - v,
    t = s.mix(a[prop], b[prop], v * v * (3 - 2 * v));
  const d = max(0.001, a.at - b.at),
    t0 = s.pt(),
    t1 = s.pt();
  t0.subVectors(b[prop], (previous ?? a)[prop]).multiplyScalar(d / max(0.001, (previous ?? a).at - b.at));
  t1.subVectors((next ?? b)[prop], a[prop]).multiplyScalar(d / max(0.001, a.at - (next ?? b).at));
  return t.addScaledVector(t0.clampLength(0, limit), v * u * u).addScaledVector(t1.clampLength(0, limit), -v * v * u);
}
function ribbon(s, h, kind, width, power, life, inner, front, draw, crush, whirl) {
  let head = h.now,
    axis = s.pt().subVectors(head.tip, head.base),
    total = 0;
  const root = head.body,
    fx = sin(s.p.yaw),
    fz = cos(s.p.yaw),
    low = s.low;
  const n = min(h.n, s.count(13, 7)),
    portion = crush ? 0.728 : draw ? 0.69 : 0.77;
  for (let j = 0; j < n && s.left; j++) {
    const tail = h.past[j],
      age = s.now - tail.at;
    if (tail.stroke !== h.stroke || age < 0 || age > life + 0.022) break;
    const l = head.tip.distanceToSquared(tail.tip);
    if (l > 13.1 || tail.body.distanceToSquared(head.body) > 5.9) break;
    const step = s.pt().subVectors(tail.tip, tail.base);
    if (l < 0.00052) {
      head = tail;
      axis = step;
      continue;
    }
    const r = axis.length(),
      angular = step.dot(axis) / max(0.01, r * r);
    if (angular < -0.935) break;
    // Reconstruct the arc between fast samples by interpolating orientation
    // about the moving hilt, keeping the drawn length. A straight chord
    // across the two endpoints can pass through the forearm at 30 fps.
    const prev = j > 0 ? (j === 1 ? h.now : h.past[j - 2]) : null;
    const after = j + 1 < h.n ? h.past[j + 1] : null;
    const other = after && after.stroke === h.stroke && tail.tip.distanceToSquared(after.tip) < 10 ? after : null;
    const bend = whirl && l > 0.048 && (prev || other);
    const steps = bend
      ? l > 1.07
        ? s.count(5, 3)
        : s.count(3, 2)
      : angular < 0.34 || l > 2.15
        ? s.count(5, 3)
        : angular < 0.79 || l > 0.61
          ? s.count(3, 2)
          : 1;
    const start = sat(1 - (s.now - head.at) / life),
      end = sat(1 - age / life);
    const k = power * (0.68 + 0.32 * sat(l * 14)) * (front ? 1.37 : 1.17);
    let a = head.tip,
      u = 0,
      base = head.base;
    for (let i = 1; i <= steps && s.left; i++) {
      const v = i / steps,
        curved = bend && i !== steps;
      const root2 = curved ? arcPoint(s, head, tail, prev, other, v, 'base', 0.96) : s.mix(head.base, tail.base, v);
      const dir = curved
        ? arcPoint(s, head, tail, prev, other, v, 'tip', 1.4 * sqrt(l)).sub(root2)
        : s.mix(axis, step, v);
      const b = i === steps ? tail.tip : dir.normalize().multiplyScalar(r).add(root2);
      let m = a,
        p = b;
      if (front) {
        const ah = (a.x - root.x) * fx + (a.z - root.z) * fz - 0.77;
        const bh = (b.x - root.x) * fx + (b.z - root.z) * fz - 0.77;
        if (ah < 0 && bh < 0) {
          a = b;
          u = v;
          base = root2;
          continue;
        }
        if (ah < 0) m = s.mix(a, b, ah / (ah - bh));
        if (bh < 0) p = s.mix(a, b, ah / (ah - bh));
      }
      const h0 = lerp(start, end, u),
        h1 = lerp(start, end, v);
      const w0 = width * (0.6 + 0.4 * h0),
        w1 = width * (0.6 + 0.4 * h1);
      if (front || draw) {
        s.line(m, p, CODE, kind, w0 * 1.25, k * h0, w1 * 1.18, k * h1, j);
        if (s.left && (!low || i === 1))
          s.line(m, p, STEEL, CONTACT, w0 * 0.63, k * h0 * 1.12, w1 * 0.57, k * h1 * 1.12, j);
      } else s.line(a, b, STEEL, kind === SHINE ? CONTACT : kind, w0, k * h0, w1, k * h1, j);
      if (!front && (!low || (i === 1 && j < 2)) && s.left && l > 0.003 && inner != null) {
        const x = s.mix(base, a, portion),
          y = s.mix(root2, b, portion);
        s.line(x, y, inner, crush ? FLAME : THREAD, w0 * 1.09, k * h0 * 0.89, w1 * 0.76, k * h1 * 0.75, j + 4);
        if (s.left && j < 3 && !low && l > 0.078 && i % 2 === 1) {
          s.line(
            s.mix(x, y, 0.55),
            s.mix(a, b, 0.42),
            inner,
            CHIP,
            w0 * 0.86,
            k * h0 * 0.54,
            w1 * 0.28,
            k * h1 * 0.29,
            j + 5
          );
        }
      }
      if (i === 1 && j < 2 && l > 0.054 && s.bits && s.tick) {
        const f = s.mix(m, p, 0.31),
          z = s.pt().subVectors(m, p).normalize().multiplyScalar(1.17);
        s.bit(
          f,
          z.x,
          z.y + 0.57,
          z.z,
          crush ? IRON : inner === CODE ? GEM : (inner ?? STEEL),
          j ? '.' : '/',
          0.145 + age,
          -4
        );
      }
      a = b;
      u = v;
      base = root2;
    }
    axis = step;
    head = tail;
    total += l;
    if (total > 14.1) break;
  }
}
function lance(s, h, k, big) {
  const p = h.now,
    w = s.mix(p.base, p.tip, 0.42),
    a = s.pt().subVectors(p.tip, p.base).normalize();
  const v = s.pt().set(a.z, 0, -a.x).normalize(),
    n = s.pt().crossVectors(v, a);
  const time = sat((h.at + 0.046) / max(0.128, h.span + 0.087));
  const reach = big ? 0.23 : 0.138;
  s.line(p.tip, w, STEEL, SHINE, big ? 0.231 : 0.189, k * 1.75, 0.072, k * 0.56);
  // In the straight fourth cut the point can project exactly through
  // the sword arm. Two broken edges of displaced air turn back along the
  // blade. Stay behind its tip, taper before the hands and clear on return.
  if (!big && h.kind === 'light' && s.left) {
    const open = gate(time, 0.13, 0.59),
      gain = k * (1 - gate(time, 0.49, 0.93));
    const offset = 0.176 + open * 0.409;
    for (let j = -1; j < 2 && s.left && gain > 0.101; j += 2) {
      const root = s.mix(p.base, p.tip, 0.97 - 0.21 * open).addScaledVector(v, j * 0.051);
      const lip = s
        .mix(p.base, p.tip, 0.88 - 0.28 * open)
        .addScaledVector(v, j * offset * 0.81)
        .addScaledVector(n, j * 0.057);
      const end = s
        .mix(p.base, p.tip, 0.68 - 0.45 * open)
        .addScaledVector(v, j * offset)
        .addScaledVector(n, j * 0.191);
      s.line(lip, root, j === 1 ? GOLD : IVORY, CONTACT, 0.165, 1.38 * gain, 0.079, 0.35 * gain);
      if (s.left) s.line(lip, end, j === 1 ? GOLD : CODE, SHINE, 0.148, 1.39 * gain, 0.043, 0.24 * gain);
    }
  }
  for (let i = -1; i < 2 && s.left; i += 2) {
    const angle = 4.34 * time + i * 1.42,
      wing = reach * (0.38 + 0.69 * wave(time));
    const dst = s
      .mix(p.base, p.tip, 0.64)
      .addScaledVector(v, wing * sin(angle))
      .addScaledVector(n, wing * cos(angle));
    s.bend(
      p.tip,
      dst,
      s.mix(p.base, p.tip, 0.47),
      i === 1 ? CODE : IVORY,
      THREAD,
      big ? 0.171 : 0.133,
      k * (big ? 1.51 : 1.22),
      s.count(4, 2),
      0.32,
      0.18
    );
  }
  if (s.left) h.trail(s, STEEL, RUSH, 0.16, k, 0.088, s.count(5, 2), 1);
  if (big && s.left) {
    const v = s.mix(p.base, p.tip, 0.85);
    s.line(s.mix(p.base, p.tip, 0.57), v, CODE, CHIP, 0.214, k * 0.81);
    if (s.tick) s.bit(v, -a.x, 0.61 - a.y, -a.z, GEM, ':', 0.128, -3);
  }
}
function cut(s, h) {
  const p = s.p,
    a = p.atk,
    d = a?.def,
    f = h.now,
    m = h.cut;
  if (!d || a.pending || !h.drawn || !s.app.allows(m)) return;
  const t = h.at,
    wide = d.name === 'horizonCleave',
    big = !!d.heavy,
    clip = h.clip;
  const push = d.name === 'cleave',
    draw = d.name === 'oneBreath',
    cat = d.combo;
  const pierce = d.name === 'piercingGale',
    thrust =
      pierce || clip === 'lunge' || clip === 'risingThrust' || (d.name === 'stab' && cat === 4 && clip !== 'lowSweep');
  const down = d.name === 'earthbreaker' || d.name === 'mountainSplitter';
  const spinCut = clip === 'whirl' || clip === 'risingWhirl',
    low = clip === 'lowSweep' || clip === 'rollCut';
  const high = clip === 'heavyRise' || clip === 'risingSlash' || clip === 'risingWhirl';
  const load = push ? sat(a.charge ?? 0) : 1;
  const classic = d.name === 'slam' && d.kind === 'slam',
    fiery = down || (big && clip === 'heavyCrush');
  const point = comboMode() === 'a' && cat === 4 && d.kind === 'light';
  const set = big ? 0.151 : 0.072,
    stop = h.span + (wide ? 0.075 : big ? 0.148 : 0.091);
  if (t < -set || t > stop) return;
  const raised = gate(t, -set, -0.007),
    k = raised * (1 - gate(t, h.span * (wide ? 0.51 : 0.77), stop));
  const outer = comboMode() === 'b' ? JADE : comboMode() === 'c' ? IVORY : comboMode() === 'd' ? MOON : CODE;
  if (t < 0.015 && s.left && (!wide || t < -0.04)) {
    const phase = gate(t, -set, 0.012);
    wick(
      s,
      f.base,
      f.tip,
      phase,
      fiery || classic ? IRON : big ? CODE : STEEL,
      big ? 0.18 : 0.135,
      big ? 1.27 : 1.06,
      0.55,
      SHINE
    );
    if ((draw || clip === 'drawCut') && s.left) s.dot(f.base, GOLD, 0.138, 0.89 * wave(phase), CONTACT);
  }
  if (k < 0.048 || !s.left) return;
  if (thrust || point) return lance(s, h, k, pierce);
  const life = wide
    ? 0.138
    : spinCut
      ? 0.145
      : low
        ? 0.113
        : draw
          ? 0.094
          : push
            ? 0.098 + 0.048 * load
            : down
              ? 0.165
              : big
                ? 0.139
                : 0.108;
  const width = wide
    ? 0.298
    : down
      ? 0.296
      : push
        ? 0.201 + 0.096 * load
        : big
          ? 0.257
          : spinCut
            ? 0.229
            : low
              ? 0.191
              : 0.208;
  const power = k * (big ? 1.35 + 0.22 * load : 1.33);
  const style = wide || draw ? EDGE : low ? RUSH : spinCut ? EDGE : SHINE;
  if (!wide && s.left) s.line(f.tip, s.mix(f.base, f.tip, 0.29), STEEL, EDGE, width * 0.93, 1.23 * k, 0.076, 0.41 * k);
  const turn =
    spinCut ||
    (clip === 'drawCut' && cat === 1) ||
    m === 'gcd-b1' ||
    m === 'gcd-b3' ||
    m === 'gcd-c1' ||
    m === 'gcd-c2' ||
    m === 'gcd-d2' ||
    m === 'gcd-d5';
  ribbon(
    s,
    h,
    style,
    width,
    power,
    life,
    fiery ? IRON : classic ? IVORY : big || high || draw ? CODE : outer,
    wide,
    draw || push,
    fiery,
    turn
  );
  if (s.left && power > 0.5 && high && s.tick) {
    const p = s.mix(f.base, f.tip, 0.9);
    s.bit(p, 0.17, 1.24, -0.073, GEM, ':', 0.177, -6);
  }
  if (s.left && low && f.tip.y < 0.54 && t < 0.091) {
    const p = s.flat(f.tip, 0, 0.069);
    s.line(p, s.mix(p, f.tip, 0.38), JADE, GRAIN, 0.142, k * 0.52);
  }
  if (s.left && d.name === 'sprintSlash') {
    const p0 = s.at(f.body, -0.24, 0.153, -0.135);
    s.line(p0, s.at(p0, -0.11, -0.047, -0.76), STEEL, THREAD, 0.136, k * 0.74);
    if (s.tick) s.bit(p0, -s.x, 0.7, -s.z, GOLD, '.', 0.143, -9);
  }
}
function breathing(s, h) {
  const p = s.p,
    f = h.now,
    k = p.state === 'iai' ? 0 : sat(p.chargeK || 0),
    t = p.stateT;
  if (!h.drawn) return;
  if (p.state === 'iai') {
    // The flash comes from the grip during the draw. No cut until release.
    wick(s, f.tip, f.base, gate(t, 0, 0.31), STEEL, 0.123, 1.13, 0.35, SHINE);
    if (t > 0.29 && s.left) s.dot(f.base, CODE, 0.178, 1.14 + 0.16 * sin(s.now * 7), CONTACT);
    return;
  }
  const z = p.chargeFull ? 1 : k;
  s.line(f.base, f.tip, CODE, EDGE, 0.122 + 0.083 * z, 0.76 + z * 0.78, 0.104, 0.26 + 0.61 * z);
  const a = fract(s.now * 1.84),
    v = p.chargeFull ? fract(s.now * 0.93) : a;
  for (let i = 0; i < s.count(4, 2) && s.left; i++) {
    const u = fract(v + 0.25 * i),
      theta = spin(i) + s.now * 0.92;
    const n = s.mix(f.base, f.tip, 0.32 + 0.63 * (1 - u));
    const far = s.polar(n, theta, (0.194 + 0.423 * z) * (1 - u), (0.31 + 0.137 * z) * (1 - u));
    const near = s.mix(far, n, 0.61);
    s.line(near, far, i % 3 ? CODE : STEEL, THREAD, 0.158, wave(u) * (0.92 + 0.67 * z));
    if (!s.low && s.left && z > 0.41) {
      const b = s.at(near, 0.148 * cos(theta), 0.137 * sin(theta), 0.108 * cos(theta));
      s.line(near, b, i % 2 ? STEEL : JADE, CHIP, 0.132, wave(u) * (0.64 + 0.66 * z));
    }
  }
  if (p.chargeFull && s.left) {
    s.dot(f.tip, STEEL, 0.198, 1.42 + 0.27 * sin(6.1 * s.now), CONTACT);
    const axis = s.pt().subVectors(f.tip, f.base).normalize();
    const side = s.pt(axis.z, 0.049, -axis.x).normalize();
    for (let j = -1; j < 2 && s.left; j += 2) {
      const a = s.mix(f.base, f.tip, 0.69).addScaledVector(side, 0.18 * j);
      const b = s.mix(f.base, f.tip, 0.34).addScaledVector(side, 0.33 * j);
      s.line(a, b, CODE, CONTACT, 0.136, 0.92 + 0.18 * sin(t * 6), 0.087, 0.51);
      if (!s.low && s.left) s.line(a, f.tip, CODE, THREAD, 0.107, 1.03);
    }
    wick(s, f.base, f.tip, v, GOLD, 0.143, 1.71, 0.47, SHINE);
    if (v < 0.26) s.dot(s.at(f.tip, 0.02, v * 0.72, 0.04), STEEL, 0.108, 1.08 * (1 - v / 0.26), CONTACT);
  }
}
export function sword(s) {
  const h = s.hero;
  s.face(s.p.yaw);
  if (h.action === 'charge' || h.action === 'iai') {
    if (s.app.allows(h.action === 'iai' ? 'gcd-draw' : 'fx-fullCharge')) breathing(s, h);
  } else if (
    (h.action === 'attack' || h.action === 'heavy') &&
    (s.p.atk?.rip || s.p.atk?.exec || s.p.atk?.def?.name === 'oneBreath')
  )
    cut(s, h);
}
