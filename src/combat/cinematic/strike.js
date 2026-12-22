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

import { artHit } from './arts.js';
import { CONTACT } from './strokes.js';
const GEM = [0.228, 3.8, 0.228];

// Two asymmetric banks travel away from a measured ground hit. A low slam
// scrapes. Earthbreaker's molten edges crumble and cool from the tips in.
function land(s, q) {
  const t = q.age,
    hot = q.key === 'gcd-heavy4',
    small = q.small;
  const u = sat(t / q.life),
    p = q.p,
    reach = out(t / (hot ? 0.326 : 0.174)) * (hot ? 2.41 : small ? 1.22 : 1.68);
  const k = 1 - gate(u, 0.152, 1);
  if (k < 0.04) return;
  s.face(q.yaw);
  const fresh = 1 - gate(t, 0.03, 0.194);
  if (fresh > 0.05) {
    s.line(q.to, p, hot ? IRON : STEEL, CONTACT, hot ? 0.252 : 0.193, 1.94 * fresh, 0.13, 1.21 * fresh);
    if (s.left) s.heat(q.to, hot ? 0.46 : 0.295, fresh * (hot ? 1.41 : 0.83), hot ? 'fire' : 'steel');
  }
  if (s.left)
    s.dot(p, hot ? IRON : IVORY, (hot ? 0.285 : 0.216) + 0.156 * (1 - u), k * (hot ? 1.87 : 1.43), hot ? FLAME : CHIP);
  const n = s.count(6, 2);
  for (let j = -1; j < 2 && s.left; j += 2) {
    let a = p;
    for (let i = 1; i <= n && s.left; i++) {
      const f = i / n,
        z = j * (0.42 + 0.28 * f + 0.139 * sin(f * 13.21 + j)) * f;
      const b = hot
        ? s.flat(p, z * reach, 0.068, reach * f * (j === 1 ? 0.68 : 0.42))
        : small
          ? s.flat(p, z * reach * (j === -1 ? 0.65 : 1.21), 0.103, reach * f * (j === 1 ? 0.245 : 0.114))
          : s.flat(p, z * reach * 1.19, 0.112, reach * f * (j === 1 ? 0.579 : 0.375));
      const x = 1 - gate(u, 0.046 + 0.21 * (1 - f), 1 - 0.32 * f);
      s.line(
        a,
        b,
        hot ? IRON : STEEL,
        hot ? EDGE : small ? SHINE : EDGE,
        hot ? 0.214 : small ? 0.143 : 0.192,
        x * (hot ? 1.62 : small ? 1.39 : 1.54),
        hot ? 0.162 : 0.117,
        x * (hot ? 1.07 : 0.86),
        i
      );
      if (!hot && i === n && s.left && t < 0.297) {
        const age = sat(t / 0.3),
          fade = 1 - gate(age, 0.216, 1);
        const light = s.at(b, j * 0.17, 0.043, -0.051);
        s.line(
          light,
          s.at(light, j * (small ? 0.184 : 0.319), 0.041 - 0.016 * age, 0.098 * j),
          small ? JADE : IVORY,
          CHIP,
          0.193,
          1.59 * fade,
          0.065,
          0.47 * fade,
          i + 4
        );
        if (s.tick && t > 0.045 && t < 0.13) s.bit(b, 1.31 * j * s.z, 0.63, -1.31 * j * s.x, STEEL, "'", 0.123, -11);
      }
      if (hot && !s.low && s.left && i % 2 === 1) {
        const r = s.at(b, 0.084 * j + 0.073 * sin(t * 7.41 + i), 0.081 + 0.28 * x * rand(i + 13), -0.042);
        s.line(b, r, FIRE, FLAME, 0.24, x * 1.44, 0.083, x * 0.36, i + 21);
        if (t < 0.39 && s.tick) s.bit(b, j * 0.61, 0.81 + 0.97 * rand(i + 23), 0.26, IRON, "'", 0.26, -5);
      }
      a = b;
    }
  }
  for (let i = 0; i < s.count(hot ? 11 : 7, 3) && s.left; i++) {
    const a = q.yaw + spin(i + 3),
      v = (hot ? 5.1 : small ? 2.78 : 3.89) * (0.61 + 0.36 * rand(i));
    s.kick(
      p,
      sin(a) * v,
      (hot ? 2.27 : small ? 0.85 : 1.63) * (0.54 + 0.46 * rand(i + 11)),
      cos(a) * v,
      t - 0.012 * (i % 4),
      14,
      hot ? IRON : i % 3 ? IVORY : STEEL,
      0.153,
      k * 1.17,
      0.071,
      CHIP
    );
  }
  if (t > 0.14 && s.left) {
    const j = sin(5 * t);
    s.line(p, s.at(p, 0.11 * j, 0.114 + 0.26 * u, 0.184), hot ? IRON : STEEL, MIST, 0.32 + 0.2 * u, 0.47 * wave(u));
  }
}
// The blade deposits a narrow bank of embers on its own path. Different
// lifting speeds release them in order, with the lower lip cooling last.
function forge(s, q) {
  const t = q.age,
    u = sat(t / q.life),
    high = q.cut === 'mountainSplitter';
  const v = s.pt(q.vx, q.vy, q.vz),
    n = s.count(11, 5);
  const a = s.pt().copy(q.to).addScaledVector(v, 0.24);
  const b = s.pt().copy(q.to).add(v);
  if (!q.saved && t > 0.053 && s.hero.name === q.cut && s.hero.now.tip.y < 0.59) {
    q.saved = true;
    q.trough.copy(s.hero.now.tip);
    q.trough.y = 0.102;
  }
  const k = 1 - gate(t, 0.019, 0.153);
  if (k > 0.01) s.line(b, a, STEEL, CONTACT, 0.236, 1.68 * k, 0.107, 0.76 * k);
  for (let j = 0; j < n && s.left; j++) {
    const f = fract(j * 0.618 + 0.058),
      h = gate(t, 0, 0.071) * (1 - gate(u, 0.12 + 0.081 * f, 0.62 + f * 0.38));
    if (h < 0.047) continue;
    const root = s.mix(a, b, f);
    // The portion on the far side of the steel tears off first. The
    // inner edge follows the descent into a second, much lower flame.
    const descent = gate(t, 0.115, 0.37) * (0.28 + 0.47 * f);
    if (q.saved) root.lerp(q.trough, descent);
    const w = rand(j + 43),
      offset = 0.169 + 0.207 * w;
    const jx = sin(t * 10 + spin(j)),
      jz = cos(t * 9.4 + spin(j));
    const p = s.off(root, jx * (0.082 + u * 0.27), 0.06 * u + u * u * (0.38 + 0.42 * w), jz * (0.087 + u * 0.31));
    const top = s.off(p, offset * jx, (high ? 0.41 : 0.26) * (0.42 + 0.55 * w) * h + 0.163, jz * 0.125 - 0.032);
    s.line(
      p,
      top,
      j % 3 ? FIRE : IRON,
      FLAME,
      0.222 + 0.094 * h,
      h * (1.21 + f * 0.38),
      0.084 + 0.032 * h,
      0.32 * h,
      j
    );
    if (!s.low && s.left && j % 3 === 1) {
      s.line(top, s.off(top, 0.18 * jx, 0.096 + 0.214 * u, 0.08 * jz), FIRE, MIST, 0.236, h * 0.63);
      if (s.tick && t < 0.49) s.bit(top, jx * 0.62, 0.97 + 0.73 * w, jz * 0.53, j % 2 ? IRON : FIRE, "'", 0.39, -4);
    }
  }
  if (high && q.saved && t > 0.087 && s.left) {
    const heat = gate(t, 0.087, 0.24) * (1 - gate(u, 0.34, 1)),
      p = q.saved ? q.trough : s.flat(q.p, 0, 0.088);
    const dir = s.pt(q.dx, 0, q.dz);
    if (dir.lengthSq() < 0.04) dir.set(sin(q.yaw), 0, cos(q.yaw));
    dir.normalize();
    s.line(
      p,
      s
        .pt()
        .copy(p)
        .addScaledVector(dir, 0.32 + 0.96 * out(u)),
      IRON,
      FLAME,
      0.237,
      1.38 * heat,
      0.091,
      0.46 * heat
    );
    if (!s.low && s.left) s.line(p, s.off(p, 0.061, 0.21 + 0.29 * u, 0.097), FIRE, MIST, 0.43, 0.62 * heat);
  }
}
function wound(s, q) {
  const t = q.age,
    p = q.p,
    crit = q.crit,
    finish = q.name === 'finish',
    big = q.heavy;
  const cut = q.cut,
    fire = cut === 'mountainSplitter' || cut === 'earthbreaker',
    wide = cut === 'horizonCleave';
  const thrust = q.weight === 'point' || cut === 'piercingGale' || q.clip === 'lunge' || q.clip === 'risingThrust';
  const draw = cut === 'oneBreath',
    charge = cut === 'cleave',
    rise = cut === 'risingCrescent';
  const gale = cut === 'piercingGale';
  const clean = !big && !crit,
    span = wide ? 0.125 : gale ? 0.245 : thrust ? 0.169 : draw ? 0.143 : finish ? 0.279 : clean ? 0.157 : 0.201;
  const u = sat(t / span),
    blade = 1 - gate(u, 0.094, 1);
  const v = s.pt(q.dx, q.dy, q.dz);
  const ink = fire ? IRON : crit ? GOLD : clean ? JADE : CODE,
    edge = crit ? IVORY : STEEL;
  const size = finish ? 1.28 : charge ? 0.91 + 0.33 * q.charge : clean ? 0.91 : 1.07;
  if (blade > 0.03 && s.left) {
    const core = 1 - gate(t, 0.01, 0.085);
    s.dot(p, edge, (0.172 + 0.104 * core) * size, blade * 2.01 + 0.32 * core, CONTACT);
    if (thrust) {
      // Air folds back along either side of the point. Give a head-on
      // thrust a visible shoulder without a sideways sword sweep.
      const dir = s.pt(q.vx, q.vy, q.vz);
      if (dir.lengthSq() < 0.02) dir.set(sin(q.yaw), 0, cos(q.yaw));
      dir.normalize();
      const left = s.pt(dir.z, 0.028, -dir.x).normalize();
      const dist = (gale ? 1.265 : big ? 1.14 : 0.79) * (0.67 + 0.33 * out(u));
      for (let j = -1; j < 2 && s.left; j += 2) {
        const outer = s
          .pt()
          .copy(p)
          .addScaledVector(left, j * dist)
          .addScaledVector(dir, -0.274);
        outer.y += j * 0.209 - 0.114;
        const hook = s
          .pt()
          .copy(outer)
          .addScaledVector(dir, -0.76 * dist);
        hook.y += 0.137;
        const a = s.mix(p, outer, 0.256),
          b = s.mix(outer, p, 0.12);
        s.line(
          a,
          b,
          big ? CODE : STEEL,
          CONTACT,
          gale ? 0.22 : big ? 0.185 : 0.147,
          (gale ? 1.88 : 1.61) * blade,
          gale ? 0.13 : 0.089,
          (gale ? 0.98 : 0.61) * blade
        );
        if (gale && s.left) {
          const spur = s
            .pt()
            .copy(hook)
            .addScaledVector(left, -j * (0.35 + 0.18 * u));
          spur.y += 0.1 * j;
          s.bend(b, hook, spur, JADE, SHINE, 0.192, 1.68 * blade, s.count(4, 2), 0.31, 0.23);
          if (s.left) s.dot(b, IVORY, 0.166, 1.34 * blade, CONTACT);
        }
        if (s.left && !s.low)
          s.bend(a, outer, hook, big ? IVORY : JADE, THREAD, big ? 0.166 : 0.146, 1.57 * blade, 4, 0.27, 0.28);
        if (s.tick && u < 0.36)
          s.bit(a, j * 3.43 * left.x, 0.68 + j * 0.93, j * 3.43 * left.z, big ? GEM : GOLD, "'", 0.166, -11);
      }
      const a = s
        .pt()
        .copy(p)
        .addScaledVector(v, 0.17 + 0.41 * out(u));
      if (s.left) s.line(p, a, ink, CONTACT, 0.156, blade * 1.44);
      if (s.left) s.line(p, s.mix(a, p, 1.93), edge, SHINE, 0.115, 1.36 * blade);
    } else if (!wide && !fire) {
      const d = (0.58 + out(u) * (draw ? 0.91 : rise ? 0.74 : finish ? 0.66 : 0.49)) * size;
      for (let j = -1; j < 2 && s.left; j += 2) {
        const a = s
          .pt()
          .copy(p)
          .addScaledVector(v, j * d * (j < 0 ? 0.67 : 1));
        s.line(p, a, edge, CONTACT, 0.167 * size, blade * 1.93, 0.068, 0.58 * blade);
        if (!s.low && s.left) {
          const b = s.mix(a, p, 0.26);
          b.y += 0.104 * j;
          s.line(s.mix(a, p, 0.65), b, ink, THREAD, 0.157 * size, 1.68 * blade, 0.061, blade * 0.42);
        }
      }
    }
    if (s.left && rise) {
      const b = s.pt().copy(p).addScaledVector(v, 0.47);
      s.line(b, s.off(b, 0.12, 0.19 + 0.4 * u, 0.09), CODE, THREAD, 0.16, blade * 1.41);
    }
  }
  if (fire && s.left) forge(s, q);
  if (wide || t > (finish ? 0.403 : 0.32)) return;
  const n = s.count(finish ? 10 : big ? 8 : 4, 3);
  for (let i = 0; i < n && s.left; i++) {
    const angle = spin(i + 1) + q.yaw,
      v0 = 0.93 + rand(i + 18) * (big ? 2.53 : 1.63),
      r = (finish ? 3.12 : 1.94) * rand(i + 7);
    const vx = sin(angle) * v0 + q.dx * r,
      vy = (rise ? 2.35 : 0.28) + 1.66 * rand(i) + q.dy * r,
      vz = cos(angle) * v0 + q.dz * r;
    const w = 1 - gate(t, 0.034, (0.21 + 0.11 * rand(i + 31)) * (finish ? 1.18 : 1));
    const k = i % 3 ? ink : edge;
    s.kick(p, vx, vy, vz, t - 0.011 * i, 13.71, k, 0.125 * size, 1.19 * w, 0.052, finish ? CHIP : THREAD);
    if (t < 0.046 && i < 3 && s.tick) s.bit(p, vx, vy, vz, k === CODE ? GEM : k, '.', 0.163, -12);
  }
}
function check(s, q, trade = false) {
  const t = q.age,
    z = sat(t / 0.249),
    k = 1 - gate(z, 0.07, 1),
    p = q.p,
    hard = q.wall || trade;
  if (k < 0.08) return;
  const m = trade ? IRON : STEEL;
  s.dot(p, m, 0.213, 1.91 * k, CONTACT);
  s.face(q.yaw);
  for (let j = -1; j < 2 && s.left; j += 2) {
    const b = s.at(p, j * (0.067 + 0.4 * out(z)), j * 0.241, trade ? j * 0.096 : -0.4 * out(z));
    s.line(p, b, m, CONTACT, 0.142, 1.45 * k, 0.062, 0.61 * k);
    if (!s.low && s.left && hard) {
      const a = s.at(p, j * 0.14, -j * 0.08, -0.114);
      s.line(a, s.at(a, j * 0.216, -j * 0.214, -0.13), trade ? IVORY : MOON, CHIP, 0.131, k * 1.24);
    }
    for (let i = 0; i < s.count(hard ? 5 : 3, 2) && s.left; i++) {
      const h = hard ? 2.93 : 1.88,
        x = j * (1.05 + 1.76 * rand(i + 34)),
        f = h * (trade ? j : -1);
      s.kick(
        p,
        x * s.z + f * s.x,
        0.26 + rand(i + 1) * 2.74,
        f * s.z - x * s.x,
        t - 0.013 * i,
        18.13,
        i % 3 ? m : IVORY,
        0.133,
        1.31 * k,
        0.063,
        CHIP
      );
    }
  }
}
export function strikes(s, c, d, e) {
  for (let i = 0; i < e.contacts.n && s.left; i++) {
    const q = e.contacts.latest(i);
    if (!q.live || q.move || q.n || q.bare) continue;
    if (q.name === 'hit' || q.name === 'finish') {
      if (s.app.allows(q.key)) {
        if (q.art) artHit(s, q, i);
        else wound(s, q);
      }
    } else if (q.name === 'landing') {
      if (s.app.allows(q.key)) land(s, q);
    } else if (q.name === 'bounce') {
      if (s.app.allows(q.wall ? 'fx-bounce' : 'fx-guarded')) check(s, q);
    } else if (q.name === 'clash') {
      if (s.app.allows('gcd-trade')) check(s, q, true);
    } else if (q.name === 'miss' && !s.g.heroMotion?.meta?.applied && q.age < 0.137 && s.app.allows('gcd-miss')) {
      // The collision segment extends beyond the steel. Use the last actual
      // tip movement and no impact core, ground pulse or outward spokes.
      if (q.first) {
        q.first = false;
        const f = s.hero;
        q.p.copy(f.now.tip);
        q.to.copy(f.n ? f.past[0].tip : f.now.base);
        if (q.to.distanceToSquared(q.p) > 1.83) q.to.lerp(q.p, 0.66);
      }
      const u = q.age / 0.137;
      s.line(q.p, s.mix(q.to, q.p, u), JADE, THREAD, 0.117, 0.76 * (1 - u));
    }
  }
}
