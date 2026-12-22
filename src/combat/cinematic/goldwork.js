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
import { guardSuns } from './daybreak.js';
import { bevel, footfall, whisk, pressure } from './trace.js';
import { wick, catchLight, corona, flakes, heelDust } from './ceremony.js';

// Tian Lei telegraphs the sign at his fingers first. Light only breaks
// into thunder on arrival. Mirage keeps all three imitations coronal.
function sign(s, c, u) {
  const p = c.pose.hand;
  for (let j = 0; j < s.count(4, 2) && s.left; j++) {
    const a = j * PI * 0.5 + c.u * 0.68;
    const v = 0.06 + 0.52 * (1 - u);
    const start = s.at(p, cos(a) * v, sin(a) * v, -0.13);
    const v2 = v + 0.29;
    s.line(start, s.at(p, cos(a) * v2, sin(a) * v2), j % 2 ? STEEL : GOLD, SHINE, 0.141, 1.47 * u, 0.088, 0.18 * u, j);
  }
}
function sojourn(s, c, q) {
  if (!q.live || q.name !== c.name || q.age > 0.33) return;
  const t = q.age / 0.33,
    h = (1 - t) * (c.feint ? 0.65 : 1);
  const groups = s.count(c.feint ? 3 : 5, 2);
  for (let j = 0; j < groups && s.left; j++) {
    const e = j % 2,
      a = e ? q.p : q.to;
    const v = rand(j + 4),
      w = (0.44 + v * 0.36) * (e ? 1 - t : 0.56 + 0.64 * out(t));
    const r = j * 2.09 + c.i;
    const b = s.polar(a, r, w, 0.134);
    const top = s.polar(a, r + 0.36, w * 0.48, 1.41 + 0.56 * rand(7 + j));
    if (c.feint) s.line(top, b, IVORY, MIST, 0.141, h * 1.24, 0.075, 0.21 * h, j);
    else s.fork(b, top, e ? GOLD : IVORY, 0.136, h * (e ? 1.07 : 1.42), s.count(4, 1), 0.193, j + 14 * floor(9 * t));
    if (s.bits && s.tick && t < 0.7) s.bit(b, sin(r) * 1.37, 1.1 + 0.4 * v, cos(r) * 1.37, GOLD, "'", 0.206, -6);
  }
}
function hands(s, c) {
  const p = c.pose.tip;
  const both = c.part === 'palms',
    foot = /foot/.test(c.part),
    t = c.after;
  if (c.feint || t > 0.44) return;
  const v = gate(t, both ? -0.227 : -0.151, -0.014) * (1 - gate(t, 0.044, both ? 0.212 : 0.163));
  if (c.last && t < -0.05 && c.u > 0.28) {
    const u = gate(c.u, 0.32, 0.92);
    if (both) {
      for (let i = -1; i <= 1; i += 2) {
        const a = i < 0 ? c.pose.off : c.pose.hand;
        const b = s.at(a, 0.46 * i, 0.21, -0.33);
        s.fork(a, b, GOLD, 0.138, 1.43 * u, s.count(4, 2), 0.143, floor(c.u * 13) + i);
      }
    } else {
      const a = s.at(p, 0.16, 0.26, 0.1);
      s.fork(p, a, STEEL, 0.137, u * 1.36, s.count(3, 2), 0.21, floor(c.u * 9));
    }
  }
  if (foot) {
    bevel(s, c, 'tip', 'inner', IVORY, GOLD, SHINE, v * 1.76, 0.192, 0.133, 0.81);
    whisk(s, c, 'tip', GOLD, v, '*', -6);
  } else if (both) {
    follow(s, c, 'hand', GOLD, THREAD, 0.166, 1.53 * v, 0.151);
    follow(s, c, 'off', IVORY, SHINE, 0.17, 1.57 * v, 0.151);
  } else {
    pressure(s, c, 'tip', c.i % 2 ? GOLD : IVORY, SHINE, t, 0.184, 0.142, 1.22);
    if (v > 0.05) {
      const off = c.part === 'fistL' ? 'left' : 'wing';
      const b = s.mix(c.pose[off], p, 0.41);
      s.fork(p, b, GOLD, 0.124, 1.43 * v, s.count(4, 1), 0.116, c.i + floor(23 * t));
    }
  }
  if (t < 0 || !c.hasPin || !s.left) return;
  const a = c.pin.tip;
  s.face(c.yaw2);
  if (c.b.ring) {
    const base = s.flat(a);
    const n = s.count(5, 2),
      r = out(t / 0.37);
    for (let j = 0; j < n && s.left; j++) {
      const yaw = c.yaw2 + (tau * j) / n + 0.18;
      const q = s.polar(base, yaw, 0.28 + 1.81 * r, 0.072);
      s.fork(
        base,
        q,
        j % 2 ? STEEL : GOLD,
        0.169,
        1.58 * (1 - gate(t, 0.04, 0.32)),
        s.count(4, 2),
        0.18,
        j + floor(t * 18)
      );
    }
    if (s.left) spall(s, base, t, GOLD, CHIP, 6, 5, 3.3, 1.26, 16, 0.39, 1.07, c.i);
  } else if (c.last) {
    const k = 1 - gate(t, 0.049, 0.34);
    const n = s.count(5, 2);
    for (let j = 0; j < n && s.left; j++) {
      const b = s.at(a, cos(2.4 * j) * out(t / 0.28), sin(2.4 * j) * 0.81 * out(t / 0.27), 0.21 * rand(j));
      s.fork(a, b, j ? GOLD : IVORY, 0.156, k * 1.43, s.count(3, 1), 0.14, floor(19 * t) + 7 * j);
    }
  } else {
    const h = 1 - gate(t, 0.026, 0.181);
    if (h > 0.09) {
      const off = c.part === 'fistL' || c.i % 2 ? -1 : 1;
      const q = s.at(a, off * (0.15 + 0.53 * out(t / 0.18)), 0.24, -0.23);
      s.line(a, q, GOLD, EDGE, 0.152, 1.34 * h);
      if (s.bits) s.bit(q, s.z * off * 1.8, 1.41, -s.x * off * 1.8, STEEL, "'", 0.18, -9);
    }
  }
}
import { vanish, thousand } from './stepWind.js';
function holdTide(s, d, B, p, k) {
  // The lip at the blade bends farther upstream as the lock is won.
  s.axis(B.dx, B.dz);
  const t = B.clashT;
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const d = (0.8 + 0.44 * k + 0.14 * sin(t * 14 + j)) * B.w * 0.5;
    const w = s.at(p, j * d, 0.16 + 0.29 * cos(t * 14 + j), -0.56 - 0.54 * k);
    const back = s.at(p, j * (d * 0.82), 0.41, -1.71 - k * 1.68);
    const tip = s.at(p, j * d * 1.03, 0.88, -0.67);
    s.bend(p, w, back, PEARL, SHINE, 0.316, 1.92, s.count(6, 3), 0.27, 0.29, j);
    if (s.left) s.fork(w, tip, GOLD, 0.194, 1.76, s.count(4, 1), 0.47, j + floor(t * 15));
  }
  if (s.left) s.dot(p, IVORY, 0.58, 1.64, BEAD);
  if (s.left) spall(s, p, fract(t * 4) * 0.174, IVORY, SHINE, s.count(10, 3), 7.12, 4.96, 2.87, 14, 0.24, 1.42);
}

function divide(s, D) {
  if (!s.app.responds('fx-ascClash')) return;
  const t = D.t,
    p = s.pt(D.x, D.y, D.z),
    v = out(t / 0.128);
  const w = 1 - gate(t, 0.075, 0.42);
  // Each branch has its own short white cut along the *outer* bank.
  // At the guard lift the two banks like water off a prow. The middle
  // goes dark with the figure, including when the parry is frozen.
  for (let i = 0; i < 2 && s.left; i++) {
    const q = s.app.split[i],
      dir = i ? -1 : 1,
      k = q.y;
    if (!k) continue;
    s.axis(q.x, q.z);
    const toe = s.at(p, 0.24 * dir, 0, 0.34);
    const lip = s.at(p, dir * (0.86 + v * 0.89), 0.16 + 0.18 * v, 1.19 + 0.79 * v);
    const end = s.at(p, 0.26 * dir, 0.17, min(D.len, 3.54 + 3.12 * v));
    const gain = max(0.67 * w, k);
    s.bend(toe, lip, end, PEARL, SHINE, 0.351, 2.12 * gain, s.count(6, 3), 0.32, 0.27, i);
    if (s.left) {
      const inner = s.at(p, dir * 0.43, 0.08, min(D.len, 1.14 + 2.18 * v));
      const tail = s.at(p, dir * 0.16, 0.03, D.len);
      s.line(inner, tail, IVORY, RUSH, 0.186, 1.831 * k, 0.143, 1.09 * k, i);
    }
    if (!s.low && s.left) {
      s.fork(p, s.at(lip, 0.44 * dir, 0.16), GOLD, 0.181, 1.67 * w, 4, 0.49, i + floor(t * 19));
      const s1 = s.at(p, dir * 0.69, 0.12, 1.28 + (D.len - 1.28) * fract(t * 1.38 + 0.13 * i));
      s.bend(
        s1,
        s.at(s1, dir * 0.86, 0.28, -1.16),
        s.at(s1, 0, 0.11, -2.24),
        PEARL,
        RAY,
        0.241,
        1.69 * k,
        4,
        0.21,
        0.23,
        i
      );
    }
  }
  if (s.left) spall(s, p, t, STEEL, CHIP, s.count(8, 2), 8.7, 4.11, 2.81, 18, 0.44, w * 1.62);
}

// An actual knockdown kicks narrow white-hot spurs AWAY from the hit.
// Keep the dust on the tiles at the point that was struck.
function crestHit(s, q) {
  const p = q.p,
    t = q.age;
  s.face(q.yaw);
  const v = out(t / 0.137),
    h = 1 - gate(t, 0.05, 0.288);
  for (let j = 0; j < s.count(6, 3) && s.left; j++) {
    const dir = j % 2 ? 1 : -1;
    const a = (0.54 + 1.51 * rand(j + 13)) * (0.41 + 0.72 * v);
    const lift = 0.12 + v * (0.7 + rand(39 + j) * 1.04);
    const end = s.at(p, dir * a, lift, (rand(j + 4) - 0.54) * 3.39);
    const elbow = s.at(p, dir * a * 0.72, lift * 0.16, -0.38);
    const cut = gate(t, 0.047, 0.176);
    s.ribbon(
      p,
      elbow,
      end,
      0.16 + 0.84 * cut,
      1,
      j % 3 ? IVORY : IRON,
      j % 2 ? SHINE : RAY,
      0.311,
      h * 1.93,
      s.count(4, 2),
      0.29,
      j
    );
  }
  if (s.left) spall(s, s.flat(p), t, IRON, CHIP, s.count(12, 3), 7.31, 4.22, 1.67, 16, 0.34, 1.64, 5);
}

function nearMiss(s, f, B) {
  if (!f.saved) {
    if (!B?.on || B.attack !== 'risingTide' || B.phase !== 'lit' || B.t > f.age + 0.013) return;
    const span = (f.p.x - B.ox) * B.dx + (f.p.z - B.oz) * B.dz;
    const lateral = (f.p.x - B.ox) * B.dz - (f.p.z - B.oz) * B.dx;
    const exit = (s.p.position.x - B.ox) * B.dz - (s.p.position.z - B.oz) * B.dx;
    if (span < 0 || span > B.len || abs(lateral) > B.w * 0.5 + 0.49 || abs(exit) < B.w * 0.5) return;
    f.saved = true;
    f.b = s.now;
    f.to.set(B.ox + span * B.dx, 0.121, B.oz + span * B.dz);
    f.yaw = atan2(B.dx, B.dz);
    f.c = exit > 0 ? 1 : -1;
  }
  const t = s.now - f.b;
  if (t > 0.348) return;
  s.face(f.yaw);
  const lift = out(t / 0.184),
    k = 1 - gate(t, 0.037, 0.33);
  // Two low slips of silver, on the side he escaped, then dull dust.
  // Neither sticks to him or follows the shot to the far end.
  for (let j = 0; j < 2 && s.left; j++) {
    const toe = s.at(f.to, f.c * 0.72, 0.017, j ? 0.23 : -0.16);
    const edge = s.at(f.to, f.c * (1.04 + lift * 0.82), 0.13 + (1 - j) * 0.24, 0);
    const tail = s.at(f.to, f.c * (1.46 + lift * 0.51), 0.16 + lift * 0.11, (j ? 1 : -1) * (0.43 + lift * 0.97));
    s.ribbon(
      toe,
      edge,
      tail,
      gate(t, 0.031, 0.25),
      1,
      j ? PEARL : IVORY,
      SHINE,
      0.254,
      1.68 * k,
      s.count(5, 3),
      0.23,
      j
    );
  }
  if (s.left) spall(s, s.at(f.to, f.c * 0.57), t, IVORY, GRAIN, s.count(11, 3), 5.14, 1.98, 1.59, 14, 0.33, 1.41, 6);
}

function lock(s, d, B, L, p) {
  const beam = B?.on && B.phase === 'clash',
    orb = L?.on && L.phase === 'push';
  if (!beam && !orb) return;
  if (!s.app.responds(beam ? 'fx-ascClash' : 'fx-ascLantern')) return;
  const k = sat(p.bladeLock.meter);
  const pos = beam ? s.pt(B.cx, B.cy, B.cz) : L.s;
  if (!ok(pos)) return;
  if (beam) return holdTide(s, d, B, pos, k);
  s.face(d.yaw);
  // Stay on the animated, gameplay-resolved meeting point. No fixed point
  // between actors can describe changing distance during the push.
  const n = s.count(4, 2);
  for (let j = 0; j < n && s.left; j++) {
    const yaw = (tau * j) / n + s.now * 4.3,
      h = sin(yaw),
      x = cos(yaw);
    const r = 1.43;
    const a = s.at(pos, r * x, r * h, 0);
    const m = 0.11 + 0.47 * rand(j + 3) + k * 0.52;
    const b = s.at(pos, (r + m) * x, (r + m) * h, -(0.24 + k * 0.56));
    s.fork(a, b, j % 2 ? GOLD : IVORY, 0.148, 1.04 + 0.67 * k, s.count(3, 1), 0.153, floor(s.now * 18) + j);
    if (s.bits && s.tick) s.bit(a, s.z * x * 3 - s.x * k, 3 * h + 1.67, -s.x * x * 3 - s.z * k, GOLD, '*', 0.195, -10);
  }
}
export function groundWire(s, c, d, e) {
  const p = s.p;
  if (d.fx?._split?.alive) divide(s, d.fx._split);
  if (p.state === 'lock' && p.bladeLock && s.left) lock(s, d, d.ki?.beams?.B, d.ki?.shots?.lantern, p);
  const f = e.defense.latest();
  if (f.live && f.tag === 'mikiri' && f.name === 'piercingPalm' && s.app.responds('fx-mikiriAsc')) {
    s.face(f.yaw);
    // The roll's cold wake turns sharply into the ground at the boot.
    // Two stubs of current stay on the trapped side of the arm.
    const t = f.age,
      u = out(t / 0.166),
      k = 1 - gate(t, 0.071, 0.38);
    const p = s.flat(f.p, 0, 0.12);
    if (t < 0.113 && s.left) s.line(s.at(p, 0, 0.61 - 0.32 * u), p, IVORY, SHINE, 0.22, k * 1.66, 0.39, k * 2.13);
    for (let j = 0; j < 4 && k > 0.04 && s.left; j++) {
      const x = j % 2 ? -1 : 1;
      const r = j === 3 ? 1.06 : j === 1 ? 1.73 : j === 2 ? 0.81 : 2.13;
      const toe = s.at(p, x * 0.14, 0, 0.04);
      const bend = s.at(p, x * r * 0.52 * u, 0.031, (j < 2 ? (j === 0 ? 0.54 : 0.33) : -0.56) * u);
      const end = s.at(p, x * r * u, 0.07, (j < 2 ? (j === 1 ? 1.28 : 0.16) : j === 2 ? -0.97 : -0.43) * u);
      const tone = j < 2 ? GOLD : PEARL;
      const hit = s.mix(toe, bend, gate(t, 0.076, 0.31));
      const apex = bend;
      s.line(hit, apex, j < 2 ? IVORY : PEARL, SHINE, 0.239, 1.91 * k, 0.221, 1.87 * k, j);
      if (s.left)
        s.fork(s.mix(apex, end, 0.46 * gate(t, 0.096, 0.368)), end, tone, 0.176, k * 1.72, s.count(4, 1), 0.43, j + 58);
      if (s.left && !s.low) {
        const nick = s.at(apex, 0.21 * x, 0.31 * (1 - u), j < 2 ? -0.47 : 0.36);
        s.line(apex, nick, STEEL, CHIP, 0.138, 1.34 * k);
      }
    }
    if (s.left && k > 0.05) spall(s, p, t, GOLD, CHIP, s.count(9, 1), 5.74, 3.1, 1.41, 15, 0.37, 1.55, 56);
  }
  const q = e.hits.latest();
  if (q.live && q.age < 0.32 && s.left) {
    const t = q.age,
      k = 1 - gate(t, 0.045, 0.28);
    if (q.tag === 'player:parry' && q.name === 'signStep' && s.app.responds('fx-ascSign')) {
      s.face(q.yaw);
      for (let j = -1; j <= 1; j += 2) {
        const a = s.at(q.p, 0.28 * j, 0.19, 0.04);
        const b = s.at(q.p, (0.53 + 0.51 * out(t / 0.26)) * j, 0.51, -0.47);
        s.fork(a, b, j > 0 ? STEEL : GOLD, 0.141, k * 1.37, s.count(4, 2), 0.158, j + floor(t * 25));
      }
    } else if (
      q.tag === 'player:hurt' &&
      (q.move === 'risingTide' || q.name === 'risingTide') &&
      s.app.responds('fx-ascTideHit')
    ) {
      if (q.located && q.b === 'beam') crestHit(s, q);
    } else if (q.tag === 'player:block' && q.move === 'rainingSuns' && s.app.responds('fx-ascSuns')) {
      guardSuns(s, q, e);
    }
  }
  if (f.live && f.tag === 'roll' && f.name === 'risingTide' && s.app.responds('fx-ascTide') && s.left) {
    nearMiss(s, f, d.ki?.beams?.B);
  }
  if (c.name === 'stillWater') {
    if (c.i > 0 && s.app.responds('fx-ascCatch') && c.i === 1 && c.u < 0.71) {
      const k = wave(c.u / 0.71);
      s.fork(c.pose.hand, c.pose.off, IVORY, 0.123, k * 1.29, s.count(6, 2), 0.19, floor(c.u * 9));
    } else if (c.i === 0 && c.exit > 0 && c.exit < 0.42 && s.app.responds('fx-ascCatchWait')) {
      const t = c.exit;
      s.face(c.yaw);
      footfall(s, c.pose.base, t, GOLD, 0.72, 1, 0.91, SHINE);
    }
  }
}
export const goldwork = {
  vanishStep: vanish,
  stormWaltz: vanish,
  thousand,
  mirage: vanish,
  signStep: vanish,
  threeSigns: vanish,
};

export { sign, sojourn, hands };
