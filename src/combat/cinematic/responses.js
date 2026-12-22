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

import { artPlayer } from './arts.js';
import { sword } from './cut.js';
import { strikes } from './strike.js';
import { CONTACT } from './strokes.js';
import { execution, finisher } from './execution.js';

// Resolve on the actual contact during the bind. Once the blades separate,
// leave the spent filings there rather than dragging them along either actor.
export function locate(s, q, kind) {
  const duel = s.g.duelContact,
    p = q.p,
    f = s.hero.now;
  if (q.age < 0.081 && duel?.active && duel.kind === kind && duel.release < 0 && duel.pose?.hero) {
    const a = duel.pose.point ?? duel.pose.hero.point;
    if (ok(a)) {
      p.copy(a);
      q.first = false;
      return;
    }
  }
  if (q.first && s.hero.drawn) {
    const axis = s.pt().subVectors(f.tip, f.base);
    const u = s.pt().subVectors(p, f.base).dot(axis) / max(0.001, axis.lengthSq());
    const foot = s.mix(f.base, f.tip, min(0.94, max(0.28, u)));
    if (kind === 'parry' || foot.distanceToSquared(p) < 0.62) p.copy(foot);
  }
  q.first = false;
}
function copper(s, q) {
  locate(s, q, 'parry');
  const t = q.age,
    p = q.p,
    w = 1 - gate(t, 0.021, 0.158),
    hot = 1 - gate(t, 0, 0.075),
    sharp = q.perfect;
  const twist = 0.37 + q.yaw + 0.64 * ((q.chain - 1) % 3);
  if (w > 0.02) {
    s.dot(p, IRON, 0.232 + 0.15 * hot, 2.14 * w + 0.65 * hot, CONTACT);
    const a = s.polar(p, twist, 0.225 + 0.276 * hot, 0.126 * hot);
    const b = s.mix(p, a, -1);
    for (let j = 0; j < 2 && s.left; j++) s.line(p, j ? a : b, IRON, CONTACT, 0.157, w * 1.65, 0.07, 0.68 * hot);
    if (!s.low) {
      const b = s.polar(p, twist + 1.05, 0.13 + 0.058 * hot, -0.295);
      s.line(p, b, FIRE, CONTACT, 0.153, 0.99 * w, 0.036, 0.43 * hot);
      s.line(p, s.mix(p, b, -0.93), IRON, CONTACT, 0.14, 1.42 * w, 0.065, 0.47 * hot);
    }
  }
  // Two overlapping shears of copper. The first few paired jets ensure
  // readable lateral motion even when a view looks right down one shear.
  for (let i = 0; i < s.count(9, 4) && s.left >= 2; i++) {
    const age = t - 0.012 * i,
      u = age / (0.119 + 0.112 * rand(i + 38));
    if (age < 0) break;
    if (u >= 1) continue;
    const yaw = twist + (i % 2 ? 1.51 : 0) + 0.74 * (rand(i + 63) - 0.45);
    const d = (0.69 + 0.53 * rand(i + 18)) * out(u),
      len = min(d, 0.096 + 0.325 * (1 - u));
    const pitch = (i % 3 === 1 ? -0.32 : 0.28) + 0.51 * rand(i + 24);
    const lift = age * (0.63 - 8.92 * age),
      a = d * pitch + lift;
    for (let j = -1; j < 2; j += 2) {
      const start = s.polar(p, yaw, d * j, a + j * 0.15 * d);
      const end = s.polar(p, yaw, (d - len) * j, (d - len) * (pitch + 0.15 * j) + lift);
      s.line(
        start,
        end,
        i % 3 === 1 ? FIRE : IRON,
        CONTACT,
        0.119 + 0.044 * (1 - u),
        1.85 * (1 - u) ** 0.71,
        0.075,
        0.86 * (1 - u),
        i
      );
      if (i < 5 && u < 0.31)
        s.bit(
          p,
          j * 5.18 * sin(yaw),
          1.21 + 4 * pitch,
          j * 5.18 * cos(yaw),
          IRON,
          j === 1 ? '`' : "'",
          0.194 + i * 0.019,
          -18
        );
    }
  }
  // A perfect guard uses the identical orange strike. Its answering light
  // sets off back along the actual steel after the crossing has opened.
  if (sharp && t > 0.092 && t < 0.274 && s.left && s.hero.drawn && s.p.state !== 'flurry') {
    const f = s.hero.now,
      u = gate(t, 0.092, 0.274),
      a = s.mix(f.base, f.tip, 0.72 - 0.58 * u);
    s.line(a, s.mix(f.base, f.tip, 0.81 - 0.38 * u), GOLD, CONTACT, 0.143, 1.61 * wave(u));
  }
}
function held(s, q) {
  locate(s, q, 'guard');
  const t = q.age,
    p = q.p,
    k = 1 - gate(t, 0, 0.155);
  s.face(q.yaw);
  if (k > 0.05) {
    s.dot(p, STEEL, 0.26, k * 1.76, CONTACT);
    for (let i = -1; i < 2 && s.left; i += 2)
      s.line(p, s.at(p, (0.18 + 0.158 * (1 - k)) * i, 0.207 * i, -0.097), MOON, CONTACT, 0.13, k * 1.19);
  }
  for (let i = 0; i < s.count(5, 3) && s.left; i++) {
    s.kick(
      p,
      (3.2 * rand(i) - 1.73) * s.z - 1.14 * s.x,
      0.73 - 1.23 * rand(i + 43),
      -(3.2 * rand(i) - 1.73) * s.x - 1.14 * s.z,
      t - i * 0.013,
      13,
      i < 2 ? STEEL : MOON,
      0.146,
      1.06 * (1 - gate(t, 0.02, 0.305)),
      0.069,
      CHIP
    );
  }
}
function pin(s, q) {
  const u = q.age / 0.49,
    k = 1 - gate(u, 0.08, 1),
    p = s.flat(q.p, 0, 0.074);
  if (!s.left || u >= 1) return;
  s.face(q.yaw);
  const r = 0.14 + out(u) * 0.73;
  s.line(p, s.at(p, 0, 0.07, r + 0.25), IRON, CONTACT, 0.224, 1.67 * k, 0.091, 0.57 * k);
  if (s.left) s.dot(p, GOLD, 0.32, 1.91 * (1 - gate(u, 0, 0.36)), CONTACT);
  for (let j = -1; j < 2 && s.left; j += 2) {
    s.line(s.at(p, 0.07 * j), s.at(p, j * r * 0.92, 0.031, -r * 0.66), GOLD, CHIP, 0.183, 1.22 * k);
    for (let i = 0; i < s.count(4, 1) && s.left; i++) {
      const a = q.yaw + j * (1.33 + rand(i + 15)),
        v = 1.24 + 2.52 * rand(i + 61);
      s.kick(
        p,
        sin(a) * v,
        1 + 1.6 * rand(i + 6),
        cos(a) * v,
        q.age - i * 0.018,
        16,
        IRON,
        0.162,
        1.38 * k,
        0.079,
        CHIP
      );
    }
  }
}
function lock(s) {
  const l = s.p.bladeLock,
    p = l?.cross;
  if (!ok(p) || !s.left) return;
  const m = sat(l.meter),
    k = 0.61 + 0.19 * sin(23 * s.now),
    b = s.hero.now;
  s.dot(p, IRON, 0.17, k + 0.24, CONTACT);
  if (s.hero.drawn && s.left) {
    s.line(p, s.mix(p, b.base, 0.39 * (1 - m)), IRON, CONTACT, 0.127, k, 0.06, 0.12);
    if (s.left) s.line(p, s.mix(p, b.tip, 0.73 * m), GOLD, CONTACT, 0.127, k + 0.23 * m, 0.08, 0.19);
  }
  // Keep the first catch clear. During a sustained bind, pressure
  // slides down one edge and a short rake of filings falls to that side.
  const pushing = m > 0.5;
  if (s.left && s.p.stateT > 0.22 && s.app.allows(pushing ? 'gcd-lock' : 'fx-lockLost')) {
    const u = fract(s.now * 3.64),
      t = tent(u, 0.26),
      r = pushing ? 1 : -1;
    const end = s.mix(p, pushing ? b.tip : b.base, 0.34 + 0.41 * t);
    s.line(p, end, pushing ? GOLD : IRON, CONTACT, 0.203, 1.16 + 0.38 * t, 0.112, 0.49 + 0.54 * t);
    for (let i = 0; i < s.count(4, 2) && s.left; i++) {
      const j = i % 2 ? 1 : -1,
        h = fract(u + i * 0.31),
        age = h * 0.277;
      const side = j * (2.04 + 0.46 * t + 0.39 * i),
        speed = r * (0.82 + 0.34 * i);
      s.kick(
        p,
        s.z * side + s.x * speed,
        0.51 + 0.84 * sin(i * 3.17),
        -s.x * side + s.z * speed,
        age,
        12.41,
        i % 2 ? GOLD : IRON,
        0.154,
        1.32 * (1 - h * h),
        0.056,
        CHIP
      );
    }
  }
  const t = fract(s.now * 4.7),
    a = s.p.yaw + spin(floor(s.now * 4.7));
  if (t < 0.19) s.bit(p, sin(a), 0.56, cos(a), IRON, ':', 0.267, -8.21);
  if (s.left)
    s.kick(
      p,
      sin(a) * 1.55,
      0.45,
      cos(a) * 1.55,
      t * 0.211,
      18,
      m > 0.5 ? GOLD : IRON,
      0.115,
      0.73 * (1 - t),
      0.064,
      CONTACT
    );
}
export function contact(s, c, d, e) {
  finisher(s, c, d, e);
  for (let i = 0; i < e.contacts.n && s.left; i++) {
    const q = e.contacts.latest(i);
    if (!q.live || q.age > 0.334) continue;
    if (q.name === 'parry' && s.app.allows(q.perfect ? 'gcd-perfectParry' : 'parry')) copper(s, q);
    if (q.name === 'guard' && s.app.allows('fx-guard')) held(s, q);
  }
  if (s.left && s.p.state === 'lock' && s.app.allows('gcd-lock')) lock(s);
  const q = e.defense.latest();
  if (q.live && q.tag === 'mikiri' && s.app.allows('gcd-mikiri')) pin(s, q);
  if (s.left) strikes(s, c, d, e);
}
export function player(s, c, d, e) {
  if (s.hero.key) return execution(s, c, d, e);
  if (s.p.flurry?.on) return artPlayer(s, s.p.flurry);
  sword(s);
}
