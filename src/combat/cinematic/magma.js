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
import { flight, whiteHeart, jet, cataclysm } from './cinderwood.js';
import { BREAK } from '../../world/breakTuning.js';
import { BROOD } from '../../entities/dragon/tuningBrood.js';

// A source inside the lower jaw. Ember light rolls up against the muzzle,
// unlike the two long arcs that follow the shell once the jaws open.
function bellows(s, c, d, u, size) {
  whiteHeart(s, c, d, u, size);
  const p = c.pose.tip;
  for (let j = 0; j < s.count(7, 3) && s.left; j++) {
    const a = j * 2.4 + c.age * (1.5 + rand(j)),
      h = fract(j * 0.37 + u * 1.22);
    const r = (0.26 + 1.03 * h) * size;
    const b = s.at(p, cos(a) * r, sin(a) * r, 0.56 * h);
    const v = s.at(p, cos(a - 0.87) * r * 1.3, sin(a - 0.87) * r * 1.21, 0.4);
    s.bend(p, b, v, j % 3 ? FIRE : IRON, FLAME, 0.275 * size, u * size * 1.39 * wave(h), s.count(3, 1), 0.26, 0.2, j);
  }
  if (s.left) s.heat(p, 0.81 * size, 1.78 * u * size);
}
function fireball(s, c, d) {
  const a = c.act;
  if (!a) return;
  if (c.stage === 'windup') bellows(s, c, d, c.charge, 1.25);
  else if (a.recoil > 0) {
    const p = c.pose.tip;
    const k = 1 - a.recoil;
    for (let j = 0; j < s.count(9, 4); j++) {
      const a = spin(j) + 0.78 * k,
        r = 0.41 + 1.19 * out(k);
      const tip = s.at(p, r * sin(a), r * cos(a), 0.37 + 0.41 * rand(j + 13));
      s.bend(
        tip,
        s.at(p, 1.11 * sin(a + 0.37), cos(a + 0.37), 1.31),
        p,
        j % 2 ? FIRE : IRON,
        FLAME,
        0.27,
        (1 - k) * 1.43,
        s.count(3, 2),
        0.28,
        0.47,
        j
      );
      if (j % 3 === 1) shed(s, tip, GOLD, "'", 2, 2.71, a);
    }
  }
}
function shells(s, c, d, e) {
  // Shells, rotating barrages and final bursts may overlap the next move.
  for (const q of d.fx.projectiles) {
    if (!q.alive || !s.left || !s.app.allows(q.inkMove ?? 'fireball')) continue;
    const f = q.p,
      v = q.v,
      t = q.age;
    s.axis(v.x, v.z);
    const len = min(0.192, t),
      tail = s.off(f, -v.x * len, -v.y * len - 0.9 * len, -v.z * len);
    const h = 1 - gate(t / q.flight, 0.92, 1) * 0.23;
    s.line(f, tail, IRON, FLAME, 0.48, 1.69 * h, 0.263, 0.26);
    if (s.left) s.dot(f, SAINT, 0.36, 2.18 * h, SHINE);
    for (let i = 0; i < 2 && s.left; i++) {
      const n = s.count(7, 3),
        offset = t * 19 + PI * i;
      let r = f;
      for (let j = 1; j <= n && s.left; j++) {
        const u = j / n,
          a = offset - 4.14 * u,
          w = wave(u) * 0.61 + 0.18;
        const b = s.at(s.mix(f, tail, u), cos(a) * w, sin(a) * w + u * u * 0.31);
        s.line(r, b, i ? FIRE : GOLD, FLAME, 0.251 - 0.127 * u, h * (1.55 - u), 0.2, 1.31 - u, j);
        if (j === 3 && t > 0.048) s.bit(b, v.x * 0.14, 1.28 + sin(a), v.z * 0.14, IRON, "'", 0.31, -4.4);
        r = b;
      }
    }
  }
  for (const q of e.drops.list) {
    if (!q.live || q.tag !== 'dragon:explosion' || q.age > 0.73 || !s.left || !s.app.allows(q.move ?? 'fireball'))
      continue;
    const k = q.age / 0.73,
      p = q.p,
      r = max(1, q.a);
    for (let i = 0; i < s.count(6, 2) && s.left; i++) {
      const a = spin(i),
        v = out(k * 1.83),
        tip = s.polar(p, a, r * 0.91 * v, 0.19 + 0.58 * wave(k));
      const top = s.polar(p, a + 0.31, r * v * 0.64, 2.21 * wave(k * 1.2));
      const y = gate(k, 0, 0.29);
      s.bend(
        top,
        tip,
        s.polar(tip, a, -0.49),
        k > 0.47 ? DUSK : i % 3 ? FIRE : IRON,
        k > 0.47 ? MIST : FLAME,
        0.43,
        1.41 * (1 - k),
        s.count(3, 2),
        0.7,
        0.94,
        i
      );
      if (y < 1) shed(s, tip, IRON, "'", 3.5, 4, a);
    }
    spall(s, p, q.age, IVORY, CHIP, s.count(13, 4), 6.34, 5.14, 2.4, 18, 0.71, 1.13);
  }
}
function jaws(s, c, d, e) {
  if (c.name === 'furnaceMaw') {
    if (c.i === 2) {
      ironTeeth(s, c);
      return;
    }
    if (c.i === 3) {
      if (c.form) bellows(s, c, d, c.u, 1.08);
      else if (e.jets.latest().live) jet(s, c, e.jets.latest(), 0.75);
      return;
    }
    cataclysm(s, c, d, e);
    return;
  }
  ironTeeth(s, c, true);
}

// The horn and lower jaw describe the whole path, including changes in the
// length of the hold. Keep the white cue free in the gap between them.
export function ironTeeth(s, c, charged = false) {
  const t = c.after,
    p = c.pose.tip,
    h = c.pose.head,
    scale = charged ? 1 : 0.78;
  if (t > 0.49 || (!c.act && !c.hasPin) || c.feint) return;
  const load = gate(c.u, 0.08, 0.63),
    fall = gate(t, charged ? -0.24 : -0.156, -0.028);
  const snap = gate(2.86 - p.y, 0, 1.73) * fall;
  const pull = 1 - gate(t, 0.029, 0.19),
    strength = load * (charged ? 1 : 0.88) * pull;
  if (strength > 0.036)
    for (let side = -1; side <= 1 && s.left; side += 2) {
      const r = scale * side;
      // The outer line catches late as the fang swings down. A black groove
      // splits the gold at its widest point and tapers at the cutting edge.
      const root = s.at(h, r * (1.64 - 0.41 * fall), 0.16 + load * 0.46, -0.48);
      const mid = s.at(s.mix(h, p, 0.49), r * (3.55 - 0.88 * snap), 1.05 + fall * 0.38, 1.15);
      const tooth = s.at(p, r * (0.99 - 0.41 * snap), max(0.17 - p.y, -0.32), 1.13 - 0.36 * snap);
      const k = strength * (0.43 + 0.36 * load + 0.33 * fall);
      const a = s.q(root, mid, tooth, sat(load * 1.43));
      s.bend(
        a,
        mid,
        root,
        charged ? IRON : FIRE,
        charged ? RIFT : FLAME,
        scale * (0.44 + 0.14 * fall),
        1.63 * k,
        s.count(6, 3),
        0.24,
        0.51,
        side
      );
      if (!s.low && s.left) {
        // Individual shorter, charred teeth rake in sequence at either side.
        for (let n = 1; n <= 3 && s.left; n++) {
          const f = 0.29 + n * 0.15;
          const point = s.q(root, mid, tooth, f);
          const end = s.at(point, -r * (0.21 + 0.095 * n), -(0.85 + 0.24 * sin(n * 1.9)) * load, 0.41 + 0.28 * fall);
          s.line(point, end, n === 2 ? FIRE : IRON, EDGE, 0.214 * scale, 1.62 * k, 0.067, 1.13 * k, n);
          if (fall > 0.11 && n === 2 && s.bits && s.tick) s.bit(end, r * 2.63, 2.51, -1.84, FIRE, "'", 0.31, -16);
        }
        if (s.left) s.bend(a, s.at(mid, r * 0.42, 0.28, -0.16), root, DUSK, THREAD, 0.359, 1.19 * k, 4, 0.42, 0.35);
      }
      if (s.left && fall > 0.02) {
        const past = c.past[min(c.n - 1, 4)];
        if (c.n > 2 && past.strike === c.i) {
          const lift = s.at(past.tip, r * 1.81, 0.4, -0.11);
          s.line(tooth, lift, charged ? GOLD : IRON, RUSH, 0.233, 1.59 * k * fall, 0.11, 0.17 * k);
        }
      }
    }
  if (t < 0 || !c.hasPin) return;
  s.face(c.yaw2);
  const v = out(t / 0.28),
    hot = 1 - gate(t, 0.029, 0.447),
    land = c.pin.tip;
  for (let side = -1; side <= 1 && s.left; side += 2) {
    const r = scale * side;
    const x = s.flat(land, r * 0.61, 0.16, 0.2);
    const y = s.flat(x, r * 1.41 * v, 0.21 + 0.31 * wave(t / 0.31), 1.52 * v);
    const z = s.flat(x, r * 3.94 * v, 0.174, 0.46 * v);
    s.bend(x, y, z, IRON, CHIP, 0.286, hot * 1.93, s.count(4, 1), 0.46, 0.65);
    if (s.left)
      s.line(
        z,
        s.at(z, r * (0.47 + 0.52 * v), 0.43 * wave(t / 0.36), -0.64 * v),
        FIRE,
        FLAME,
        0.32,
        hot * 1.57,
        0.057,
        0.17,
        side
      );
    if (!s.low && s.left) {
      s.face(c.yaw2 + side * 1.27);
      spall(s, x, t, side < 0 ? IRON : FIRE, CHIP, 8, 11.31, 6.23, 0.73, 27, 0.48, 1.84, side);
      s.face(c.yaw2);
    }
  }
}
// Single flight driver reads each action's own cast, pitch and landing.
const airborne = flight;
function sky(s, c, d) {
  if (!c.act) return;
  const t = c.age,
    p = c.pose.tip,
    u = c.charge;
  if (c.stage === 'windup') {
    bellows(s, c, d, u, 1.31);
    return;
  }
  if (c.stage === 'recovery') return;
  const v = 0.56 + 0.44 * cos(16.34 * t);
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const wing = j < 0 ? c.pose.wing : c.pose.left;
    const mid = s.at(wing, -1.07 * j, 1.07, -1.57);
    s.ribbon(
      p,
      mid,
      wing,
      fract(t * 1.43),
      fract(t * 1.43) - 0.34,
      IRON,
      THREAD,
      0.3,
      v * 0.89,
      s.count(6, 2),
      0.18,
      j
    );
  }
  if (c.stage === 'cast') {
    const a = c.act;
    const glow = s.at(p, 0, 1.2, 0);
    s.line(p, glow, FIRE, FLAME, 0.47, 1.24 * v, 0.23, 0.38);
    drawIn(s, p, v, IRON, FLAME, 1.51, 1.64, s.count(8, 3), 1.13, c.age);
  }
}
function cracks(s, c, d, e) {
  const a = c.act;
  if (!a) return;
  if (a.phase === 'windup') {
    for (let j = 0; j < 2; j++) {
      const p = j ? c.pose.hand : c.pose.off;
      const b = s.flat(p);
      s.line(p, b, IRON, THREAD, 0.16, a.k * 0.94);
      drawIn(s, b, a.k, GOLD, GRAIN, 0.11, 1.8, s.count(5, 2), 0.87, c.age);
    }
    return;
  }
  for (const q of e.feet.list) {
    if (!q.live || q.age > 0.45 || !s.left) continue;
    splitGround(s, q.p, q.age / 0.49, 2.33, s.count(4, 2), FIRE, 1.08, c.yaw, 0.31, GRAIN, 0.74);
    spall(s, q.p, q.age, IRON, CHIP, s.count(9, 2), 5.2, 3.5, 1.31, 20, 0.41, 0.93);
  }
}
function wall(s, c, d, e) {
  if (!c.act) return;
  if (c.stage === 'windup') whiteHeart(s, c, d, c.charge, 1.32);
  else if (c.stage !== 'recovery') {
    const j = e.jets.latest();
    if (j.live && j.age < 0.052) jet(s, c, j, 0.74);
    else follow(s, c, 'tip', IRON, FLAME, 0.48, 1.21, 0.19, 0.3);
  }
}
function nova(s, c, d, e) {
  const a = c.act;
  if (!a) return;
  const p = s.pt(a.cx, 0.18, a.cz);
  if (a.phase === 'windup') {
    // Long diagonal intake from the dim perimeter. Pull on the chest
    // instead of adding a second radius to an already large red warning.
    const n = s.count(9, 4),
      t = c.charge;
    for (let i = 0; i < n && s.left; i++) {
      const v = fract(t * (1.23 + 0.73 * t) + i * 0.29),
        dir = spin(i) + t * 0.39;
      const far = s.polar(p, dir, 8.61 + 4.51 * rand(i + 27), 0.54);
      const near = s.polar(c.pose.spine, dir - 0.94, 0.68, 0.15);
      const mid = s.polar(p, dir + 0.34, 4.81, 1.14);
      s.ribbon(
        far,
        mid,
        near,
        v,
        max(0, v - 0.085 - 0.15 * t),
        i % 3 ? FIRE : IRON,
        FLAME,
        0.18 + 0.22 * t,
        (0.73 + 0.61 * t) * wave(v),
        s.count(4, 2),
        0.22,
        i
      );
      if (v > 0.72 && v < 0.88) shed(s, near, IRON, "'", 2.54, 1.4, i);
    }
    if (s.left) s.heat(c.pose.spine, 1.24 + 1.14 * t, 1.45 * t);
    return;
  }
  const q = e.shards.latest();
  if (!q.live || q.name !== 'nova') return;
  const n = s.count(7, 5),
    t = q.age;
  // Keep the middle of the shock open. Each curling flare follows the
  // compression wave, then peels away and sheds a hot fragment.
  for (let j = 0; j < n && s.left; j++) {
    const r = rand(31 + j * 3),
      u = sat((t - 0.053 * r) / (0.69 + 0.21 * r));
    const k = (1 - gate(u, 0.26, 0.96)) * gate(t, 0.0, 0.042);
    if (k < 0.027) continue;
    const u1 = out(u * 1.57),
      u2 = out(u * 0.98);
    const a = c.yaw + (j * tau) / n + r * 0.33 - 0.92 * u2;
    const radius = q.a * (0.714 + 0.21 * r);
    const tip = s.polar(p, a, radius * u1, 0.24 + (2.37 + 4.6 * r) * wave(u));
    const bend = s.polar(p, a + 0.49, radius * u1, 0.31 + (0.61 + 2.67 * r) * wave(u));
    const root = s.polar(p, a + 0.87, radius * (0.12 + 0.52 * u2), 0.19);
    s.bend(tip, bend, root, j % 3 ? FIRE : IRON, FLAME, 0.78 + 0.33 * r, k * 1.91, s.count(3, 2), 0.46, 0.21, j);
    if (!s.low && s.left) {
      const torn = s.polar(p, a - 0.147, radius * 0.96 * u1, 0.25 + (2.42 + 5.88 * r) * wave(u));
      s.line(
        torn,
        s.mix(torn, tip, 0.75),
        u > 0.5 ? FIRE : j % 2 ? IVORY : GOLD,
        CHIP,
        0.42,
        k * 1.92,
        0.17,
        0.47 * k,
        j
      );
      const high = s.polar(p, a + 0.092, radius * 0.83 * u1, tip.y + 1.4 * wave(u));
      const tail = s.polar(p, a + 0.31, radius * 0.76 * u1, tip.y - 0.88);
      s.line(high, tail, u > 0.37 ? DUSK : FIRE, u > 0.37 ? MIST : GRAIN, 0.46, 1.39 * k, 0.17, 0.32 * k, j);
    }
    if (s.left && !s.low) {
      const low = s.polar(p, a + 0.57, radius * u1, 0.14);
      s.line(low, s.polar(low, a - 0.53, -1.71, 0.18), u > 0.46 ? DUSK : IRON, RIFT, 0.33, 1.13 * k);
    }
    if (t < 0.21 && j % 2 === 0) s.bit(tip, 4 * sin(a), 5.18 + 4 * r, 4 * cos(a), IRON, '7', 0.74, -23, true);
  }
}

// Mirror the actual snap in the jaw. The outer curls lose heat towards
// the cheek, away from the projectile and its separate white timing glint.
function snap(s, c, d, a, quick, rain) {
  const p = c.pose.tip,
    n = d.rig.pt.headFwd;
  s.axis(n.x, n.z);
  const v = 1 - a.kick,
    k = 1 - gate(v, 0.21, 1);
  const speed = out(0.26 + 0.79 * v),
    r = quick ? 1.54 : rain ? 1.21 : 1.83;
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const bias = quick ? (j === 1 ? 0.69 : 1.12) : 1;
    const base = s.at(p, j * 0.19, 0.02, 0.07);
    const far = s.at(
      p,
      j * speed * r * bias,
      quick ? 0.08 + v * (j === 1 ? 0.58 : 1.27) : 0.14 + v * 0.74,
      (quick ? 0.26 : 0) - 0.62 * v
    );
    const crest = s.at(p, j * speed * r * 0.82 * bias, 0.46 + 0.81 * v, 0.72 - 0.74 * v);
    s.bend(
      base,
      crest,
      far,
      quick ? FIRE : IRON,
      FLAME,
      quick ? 0.46 : 0.55,
      k * (quick ? 1.68 : 2.01),
      s.count(4, 2),
      0.44,
      0.62,
      j
    );
    if (s.left) s.line(far, s.at(far, j * 0.39, 0.53, -0.42), GOLD, CHIP, 0.31, 1.76 * k, 0.172, 0.65 * k, j);
    if (s.left && !s.low) {
      const lash = s.at(p, j * r * (0.36 + 0.84 * speed) * bias, -0.22 + 0.77 * v, rain ? -0.07 : quick ? 0.69 : 0.39);
      s.bend(lash, s.at(base, j * r * 0.5, -0.41, 0.43), base, FIRE, FLAME, 0.38, k * 1.93, 3, 0.82, 0.71, j);
      s.line(lash, s.at(lash, j * 0.66, 0.13, -0.74), IRON, GRAIN, 0.28, 1.48 * k, 0.13, 0.64 * k, j);
      if (quick && v < 0.55) s.bit(far, 5.4 * j * s.z, 3.26, -5.4 * j * s.x, GOLD, "'", 0.26, -13);
      if (quick && s.left) {
        const amber = s.at(p, j * r * speed * 1.17, 0.14 + 0.43 * j * v, 0.68 + 0.32 * v);
        s.line(base, amber, FIRE, GRAIN, 0.38, 1.91 * k, 0.21, 0.63 * k);
      }
    }
    if (s.left && quick) s.heat(s.at(p, j * 0.41, 0.11, 0.11), 1.05 + 0.31 * speed, 0.81 * k);
  }
}
function cough(s, c, d) {
  const a = c.act;
  if (!a) return;
  const quick = c.name === 'cinderSpit',
    rain = c.name === 'emberRain',
    torrent = c.name === 'emberStorm',
    lanes = c.name === 'fireLanes',
    wheel = c.name === 'fireWheel';
  if (a.phase === 'windup') {
    const side = torrent ? 0.31 : lanes ? 0.61 : rain ? 0.78 : 0.37;
    if (quick) whiteHeart(s, c, d, a.k, 0.72);
    else bellows(s, c, d, a.k, 0.68 + 0.46 * side);
    return;
  }
  if (a.phase === 'recovery') return;
  const P = c.pose.tip;
  if (wheel || lanes) {
    const k = lanes ? a.kick : 1;
    if (k < 0.08) return;
    let n = 0;
    const r = s.count(lanes ? 4 : 2, 2);
    for (const t of d.bullets.tongues) {
      if (!t.on || t.attack !== c.name || t.t > 0.21) continue;
      const v = s.pt(t.x + t.sx * t.r0, 0.47, t.z + t.sz * t.r0);
      const center = s.mix(P, v, 0.55);
      const h = (1 - gate(t.t, 0.07, 0.21)) * k;
      s.bend(P, s.at(center, 0, -0.15), v, IRON, FLAME, 0.39, 1.34 * h, s.count(4, 2), 0.61, 0.68, n);
      if (s.left) s.heat(v, 0.79, 1.35 * h);
      if (++n === r) break;
    }
    if (s.left && n) follow(s, c, 'tip', GOLD, EDGE, 0.23, 0.9 * k, 0.11);
    return;
  }
  if (a.kick > 0.03 && (!torrent || a.cough <= 0)) snap(s, c, d, a, quick, rain);
  if (!s.left) return;
  s.axis(d.rig.pt.headFwd.x, d.rig.pt.headFwd.z);
  // Pin short fingers of the cough to the youngest live pieces.
  // Do not connect a dead ember to the next burst.
  let n = 0;
  for (const b of d.bullets.pool) {
    if (
      !b.alive ||
      b.attack !== c.name ||
      !b.launched ||
      b.deflected ||
      b.dud ||
      b.kind === 2 ||
      b.t > (quick ? 0.085 : 0.159)
    )
      continue;
    const u = b.t / (quick ? 0.085 : 0.16);
    const k = (1 - u) * (torrent ? 1.84 : rain ? 0.94 : 1.28);
    const p = s.pt(b.x, b.y, b.z),
      side = (b.seed - 3) * 0.19;
    const m = s.at(s.mix(P, p, 0.46), side, rain ? 0.36 : torrent ? -0.24 : 0.14);
    s.bend(P, m, p, n % 3 ? FIRE : IRON, FLAME, torrent ? 0.49 : 0.24, k, s.count(3, 2), 0.28, 0.3, b.slot);
    if (s.left && !s.low) s.line(P, m, GOLD, EDGE, 0.145, k);
    if (++n === s.count(7, 3) || !s.left) break;
  }
  if (n && s.left) {
    const f = rain ? 1.37 : quick ? 0.73 : 1;
    s.heat(P, f * 0.66, 1.67 * f);
    if (s.left && rain) s.line(P, s.at(P, 0, 0.84, 0.13), GOLD, FLAME, 0.24, 1.45);
    if (s.left && torrent) {
      follow(s, c, 'tip', IRON, EDGE, 0.36, 1.43, 0.18);
      // A fine arc of lit spray under the jet, breaking every time
      // the gust is interrupted. Ends at the mouth rather than the floor.
      const a = sin(s.now * 19);
      for (let j = -1; j <= 1 && s.left; j += 2) {
        const plume = s.at(P, j * (0.73 + 0.21 * a), 0.13 + 0.24 * a, -0.47);
        const tail = s.at(P, j * 0.35, -0.54, 0.71);
        s.bend(tail, s.at(P, j * 0.81, 0.29, 0.21), plume, FIRE, FLAME, 0.49, 1.67, s.count(4, 1), 0.16, 0.31, j);
      }
    }
  }
}
function torch(s, c, d) {
  const h = d.terrain.hold;
  if (!h.piece) {
    if (c.stage === 'windup' && c.act) whiteHeart(s, c, d, c.charge, 0.75);
    return;
  }
  const p = s.pt(h.bx, h.by, h.bz),
    height = h.piece.h;
  const grip = s.off(p, h.ax * h.grip, h.ay * h.grip, h.az * h.grip);
  if (h.rooted) {
    const k = h.strain?.strain ?? 0;
    if (k > 0.1) spall(s, p, fract(c.t * 2.2) * 0.29, IVORY, GRAIN, s.count(6, 2), 2.4, 1.84, 2.6, 17, 0.32, k);
  }
  const f = h.fire;
  if (f < 0.03) return;
  const up = s.off(p, h.ax * height * f, h.ay * height * f, h.az * height * f);
  s.line(c.pose.tip, grip, GOLD, FLAME, 0.28, f * 1.21);
  if (s.left) s.line(p, up, IRON, EDGE, 0.31, 1.52, 0.23, 1.31);
  if (s.left && f < 0.92) s.dot(up, GOLD, 0.4, 1.58, CHIP, 8);
  // Two glints narrow around the bite. A darker section of trunk
  // separates these from the light running up the splintered end.
  const pressure = gate(f, 0.18, 0.86);
  for (let sign = -1; sign <= 1 && s.left; sign += 2) {
    const edge = s.at(grip, 0.47 * sign, 0.03, 0.18);
    s.line(
      edge,
      s.off(edge, sign * h.ax * 0.75, sign * h.ay * 0.75, sign * h.az * 0.75),
      GOLD,
      EDGE,
      0.28,
      2.12 * pressure,
      0.13,
      0.43 * pressure,
      sign
    );
  }
  const n = s.count(8, 3);
  for (let j = 0; j < n && s.left; j++) {
    const k = ((j + 0.29) * height * f) / n;
    const pt = s.off(p, h.ax * k, h.ay * k, h.az * k);
    const v = fract(s.now * 1.53 + rand(j) * 2.4);
    const q = s.at(pt, 0.36 * sin(7 * v + j), 0.25 + 1.71 * wave(v), -0.35);
    s.bend(
      pt,
      s.at(pt, 0.18, 0.47, 0.18),
      q,
      j % 3 ? FIRE : IRON,
      FLAME,
      0.32,
      f * (0.84 + 0.48 * wave(v)),
      s.count(3, 2),
      0.16,
      0.17,
      j
    );
    if (v < 0.17) shed(s, q, GOLD, "'", 1.82, 1.11, j);
  }
}
function calling(s, c, d) {
  const a = c.act;
  if (!a || a.phase === 'recovery') return;
  const charge = a.phase === 'windup' ? a.k : 1;
  if (c.name === 'wisps') {
    // A wisp peels off one actual spine or wing node at a time. While
    // it grows, lift two fine threads towards that node from nearby
    // scales. No decoy knots in the dark gap to the hero.
    for (const h of d.brood.wisps) {
      if (!h.alive || h.state !== 'gather' || !s.left) continue;
      const t = sat(h.st / BROOD.wisp.gather),
        q = s.pt(h.x, h.y, h.z);
      const r = 0.72 + 0.47 * (1 - t);
      for (let j = -1; j <= 1 && s.left; j += 2) {
        const b = h.seed + j * PI * 0.5 + 1.5 * t;
        const f = s.polar(q, b, r, -0.85);
        const bend = s.polar(q, b + 1.2, r, 0.14);
        const k = wave(t) * 1.76;
        s.ribbon(f, bend, q, t, t - 0.51, j === 1 ? GOLD : IRON, THREAD, 0.24, k, s.count(5, 2), 0.143, h.id + j);
      }
    }
    return;
  }
  // The center of the serpent is out in front of the Wyrm while the
  // flock leaves the ground under the beast. Follow the actual circle.
  const coil = c.name === 'fireSerpent',
    seal = d.incantation?._get(coil ? a.circle : a.cid);
  if (!seal?.alive || seal.spitLeft > 0 || seal.ending) return;
  const lift = gate(charge, 0.11, 0.82);
  const n = coil ? 1 : BROOD.incant.sigils;
  if (coil) {
    const p = s.pt(seal.x, 0.13, seal.z);
    const u = seal.rot1 + seal.t * BROOD.incant.spin[1] + 8.45;
    let b;
    for (let j = 0; j < 12 && s.left; j++) {
      const z = j / 11,
        angle = u + z * 0.81 * PI;
      const r = seal.r * (0.73 - z * 0.49);
      const q = s.pt(p.x + cos(angle) * r, p.y + lift * (1.18 * z + 0.08), p.z + sin(angle) * r);
      if (b) s.line(b, q, j < 7 ? FIRE : IRON, FLAME, 0.22 + 0.08 * z, lift * (0.51 + z), 0.21, 0.79 * lift, j);
      b = q;
    }
    return;
  }
  const tail = gate(a.k, 0, 0.58),
    casting = a.phase === 'cast';
  const hot = lift * (casting ? 1 - tail : 1);
  for (let i = 0; i < n && s.left; i++) {
    const p = s.pt();
    if (!d.incantation.point(a.cid, i, n, p)) break;
    const v = fract(seal.t * 1.74 + i * 0.37);
    const f = s.mix(p, c.pose.spine, 0.116);
    const rise = s.off(f, 0, 0.23 + lift * wave(v) * 0.83, 0);
    s.bend(
      p,
      s.off(p, 0.16 * cos(v * 6 + i), 0.65, 0),
      rise,
      i % 2 ? FIRE : GOLD,
      FLAME,
      0.34,
      hot * (1 + 0.55 * wave(v)),
      s.count(3, 1),
      0.19,
      0.42,
      i
    );
  }
}
function crestPoint(s, p, a, side, along, high) {
  // Same orthogonal basis as the head drawn in spellsFx.serpentHead,
  // including the pitch while rearing and the downward lunge.
  return s.at(p, side, along * a.fy + high * (a.fx * a.fx + a.fz * a.fz), (along - high * a.fy) * hypot(a.fx, a.fz));
}
function serpent(s, c, d) {
  const a = c.act?.s;
  if (!a || a.mode === 'gone') return;
  if (a.mode === 'wait') return calling(s, c, d);
  if (!a.n) return;
  const gain = a.glow * (1 - a.sinkK);
  if (s.app.clearHero) s.app.clearHero.value = max(s.app.clearHero.value, 2.36);
  const head = s.pt(a.hx, a.hy, a.hz);
  s.axis(a.fx, a.fz);
  const W = a.hl?.w ?? 1,
    L = a.hl?.len ?? 2.3,
    jaw = a.jaw;
  // Two eye ridges make an open chevron. The hollow between them
  // stays dark, then closes as the jaw lifts into the strike.
  const nose = crestPoint(s, head, a, 0, L * 0.726, 0.93 * jaw + 0.112);
  const jawPoint = crestPoint(s, head, a, 0, L * 0.65, -0.89 * jaw - 0.106);
  const hot = gain * (1.42 + 0.37 * a.heat);
  const crest = crestPoint(s, head, a, 0, -0.36, 0.93 * W);
  for (let j = -1; j <= 1 && s.left; j += 2) {
    const q = crestPoint(s, head, a, j * 0.66 * W, 0.045 * L, 0.43 * W);
    const hook = crestPoint(s, head, a, j * 1.48 * W, -0.44, 0.72 * W + 0.26 * a.heat);
    const horn = crestPoint(s, head, a, j * 1.32 * W, -1.92, 1.08 * W + 0.39 * a.heat);
    const fang = crestPoint(s, head, a, j * 0.218 * W, L * 0.6, -0.28 * jaw);
    s.line(q, nose, IRON, EDGE, 0.348, 1.2 * hot, 0.163, 0.735 * hot, j);
    if (s.left) s.bend(q, hook, horn, GOLD, EDGE, 0.32, 1.07 * hot, s.count(3, 1), 0.424, 0.268, j);
    if (s.left) s.dot(q, IVORY, 0.312, hot * 1.61, SHINE, j);
    if (!s.low) {
      // The antler sprouts and two sweeping whiskers are driven by
      // this serpent's speed and turning pitch, never by the camera.
      const fork = crestPoint(s, head, a, j * 1.77 * W, -1.27, 0.89 * W + 0.33 * a.heat);
      const wave = sin(s.now * 7.7 + j * 0.81);
      const beard = crestPoint(s, head, a, j * 1.84 * W, -0.89 + 0.25 * wave, 0.24 * wave - 0.34 * jaw);
      const bristle = crestPoint(s, head, a, j * 1.73 * W, 0.65, -0.13 * W);
      if (s.left) s.line(s.q(q, hook, horn, 1 / 3), fork, GOLD, CHIP, 0.21, hot, 0.091, 0.42 * hot, j);
      if (s.left) s.bend(s.mix(nose, q, 0.31), bristle, beard, FIRE, FLAME, 0.218, hot * 0.86, 3, 0.31, 0.32, j);
      if (s.left) s.line(q, crest, FIRE, DIGITS, 0.266, 1.25 * hot, 0.13, 0.6 * hot, j);
      if (s.left && jaw > 0.27) s.line(s.mix(nose, q, 0.27), fang, IVORY, EDGE, 0.213, hot, 0.118, hot * 0.72, j);
    }
    if (s.left && (!s.low || jaw > 0.41)) {
      const lip = crestPoint(s, head, a, j * W * 0.71, -0.19, -0.27 * W);
      s.line(lip, jawPoint, FIRE, EDGE, 0.309, 1.07 * hot, 0.215, 0.86 * hot, j);
    }
  }
  if (!s.low && s.left && jaw > 0.27)
    s.line(
      jawPoint,
      crestPoint(s, head, a, 0, 0.73 * L, -jaw * 0.17),
      GOLD,
      CHIP,
      0.245,
      1.87 * gain,
      0.13,
      0.62 * gain
    );
  // Alternate scales follow a travelling ridge. Even on reduced detail
  // sample the entire live body rather than only the first few links.
  const gap = max(2, Math.ceil((a.n - 2) / max(s.left / (s.low ? 1 : 1.36), 1)));
  let j = 0;
  for (let i = 1; i < a.n - 1 && s.left; i += gap, j++) {
    const e = a.fade[i] * gain;
    if (e < 0.08) continue;
    const wave0 = sin(i * 0.56 - s.now * 6.1);
    const r = a.w[i] * (0.87 + 0.18 * wave0);
    const p = s.pt(a.px[i], a.py[i], a.pz[i]);
    const b = s.off(p, 0, r * 0.92, 0);
    s.axis(a.dx[i], a.dz[i]);
    const dir = j % 2 ? -1 : 1;
    const end = s.at(p, dir * r, r * 0.35, -0.71);
    s.line(b, end, wave0 > 0.17 ? IRON : FIRE, EDGE, 0.25 + 0.18 * r, e * (1.72 + 0.54 * wave0), 0.119, 0.58 * e, i);
    if (wave0 > 0.63 && s.left && !s.low) {
      s.line(b, s.at(b, 0, r * 0.82, -0.72), GOLD, FLAME, 0.24, 1.83 * e, 0.13, 0.41 * e);
      shed(s, end, IRON, "'", 1.56, 0.79, i);
    }
  }
}
export const magma = {
  fireball,
  blackMaw: jaws,
  furnaceMaw: jaws,
  skyStrafe: airborne,
  hoverBarrage: airborne,
  skyHunt: airborne,
  skyFurnace: airborne,
  meteorRain: sky,
  eruptions: cracks,
  flameWall: wall,
  nova,
  emberStorm: cough,
  fanVolley: cough,
  cinderSpit: cough,
  emberRain: cough,
  fireWheel: cough,
  fireLanes: cough,
  fireBrand: torch,
  drakelings: calling,
  wisps: calling,
  fireSerpent: serpent,
};

// Derive the same eased arc as the falling hazard. The source and target
// are independent of a second cast and of the direction of the camera.
function ball(s, q, u) {
  const f = u * (0.75 + 0.25 * u);
  return s.pt(
    lerp(q.ox, q.x, f),
    q.oy * (1 - f) + (q.kind === 'meteor' ? q.lob * 4 * u * (1 - u) : 0),
    lerp(q.oz, q.z, f)
  );
}
function shower(s, q, t, n) {
  const stone = q.kind === 'meteor',
    scale = stone ? min(2.1, q.size) : 0.82;
  if (t < 0) {
    if (!(q.fall > 0 && -t < q.fall && (stone || q.shell))) return;
    const u = sat(1 + t / q.fall);
    const p = ball(s, q, u),
      trail = ball(s, q, max(0, u - 0.141));
    // A breaking slag mantle. The brighter channels lag behind the
    // measured rock, leaving its leading edge and the white cue intact.
    if (stone && q.great) {
      const arms = s.count(7, 4),
        g = gate(u, 0, 0.13);
      const v = ball(s, q, max(0, u - 0.263));
      for (let i = 0; i < arms && s.left; i++) {
        const a = q.seed + (i * tau) / arms + u * 3.77,
          r = 1.16 + 0.54 * rand(i + 53);
        const b = s.polar(p, a, r * g, 0.21);
        const mid = s.polar(trail, a - 0.82, 3.1 * g, 0);
        const top = s.polar(v, a - 1.63, (2.54 + 1.23 * rand(i)) * g, 0.18);
        s.bend(b, mid, top, i % 3 ? IRON : FIRE, FLAME, 0.61, 1.78 * g, s.count(3, 1), 0.48, 0.27, i);
        if (s.left && !s.low)
          s.line(mid, s.polar(mid, a - 1.72, 0.76, 1.41), IVORY, CHIP, 0.213, g * 1.61, 0.08, 0.46 * g, i);
      }
    }
    if (s.left) s.line(p, trail, stone ? FIRE : IRON, FLAME, 0.44 * scale, 1.62, 0.15 * scale, 0.24, q.id);
    if (n > 1 && s.left) s.dot(p, SAINT, 0.32 * scale, 1.81, SHINE);
    if (n > 2 && s.left) {
      const m = s.mix(p, trail, 0.54);
      for (let i = 0; i < min(3, n - 2) && s.left; i++) {
        const a = spin(i) + u * 7,
          w = scale * (0.43 + 0.24 * i);
        const tail = s.off(trail, sin(a) * w, 0, cos(a) * w);
        s.line(
          s.off(m, sin(a - 0.46) * w, 0.16, cos(a - 0.46) * w),
          tail,
          i ? IRON : DUSK,
          i ? GRAIN : MIST,
          0.27 * scale,
          1.17,
          0.18,
          0.18,
          q.id
        );
      }
    }
    return;
  }
  if (t > 0.78) return;
  const p = s.pt(q.x, 0.16, q.z),
    v = out(t / 0.319),
    k = 1 - gate(t, 0.13, 0.78);
  if (stone && q.great) {
    // The rim catches even during the held contact. Subsequent pieces
    // fold back towards it as they fall, like the stiff skin of lava.
    const count = s.count(9, 4);
    const flash = 1 - gate(t, 0.036, 0.24);
    if (flash > 0.05) {
      const spokes = s.count(9, 4);
      for (let i = 0; i < spokes && s.left; i++) {
        const a = q.seed + (tau * i) / spokes,
          v = rand(i + 1);
        const b = s.polar(p, a, q.r * (0.535 + v * 0.19 + 0.22 * out(t / 0.17)), 0.38 + 0.82 * v);
        const end = s.polar(p, a - 0.29, q.r * (0.24 + 0.44 * out(t / 0.139)), 0.11);
        s.line(
          b,
          end,
          i % 3 ? FIRE : IRON,
          i % 2 ? FLAME : CHIP,
          0.81,
          flash * (1.72 + 0.53 * v),
          0.47,
          0.85 * flash,
          i
        );
      }
    }
    for (let j = 0; j < count && s.left; j++) {
      const r = rand(j + 3),
        a = (tau * (j + r * 0.34)) / count + q.seed;
      const u = sat((t - 0.064 * r) / (0.49 + 0.3 * rand(1 + j)));
      const heat = 4 * u * (1 - u);
      if (heat < 0.028) continue;
      const roll = j % 3 === 1 ? -1 : 1,
        rad = q.r * (0.53 + 0.39 * r) * out(u * 2.1);
      const lift = heat * (2.73 + 4.37 * r);
      const toe = s.polar(p, a - 0.26 * roll, rad * 0.79, 0.19 + 0.57 * u);
      const hinge = s.polar(p, a - 0.094 * roll, rad * 1.23, 0.24 + lift * 1.09);
      const head = s.polar(p, a + (0.14 + 0.51 * u) * roll, rad * (1.12 - 0.26 * u), 0.21 + 0.91 * lift);
      s.bend(
        head,
        hinge,
        toe,
        j % 3 ? IRON : FIRE,
        FLAME,
        0.72 + 0.29 * r,
        2.13 * heat,
        s.count(3, flash > 0.05 ? 1 : 2),
        0.57,
        0.23,
        j
      );
      if (s.left && j % 2 === 0) {
        const rock = s.polar(head, a + 1.79 * roll, heat * (1 + 1.7 * r), heat * (1.2 - 2 * u));
        s.line(rock, s.mix(head, rock, 0.34), j % 3 ? GOLD : IVORY, CHIP, 0.44, 1.58 * heat, 0.22, 0.54 * heat, j);
      }
      if (u < 0.45 && s.tick) s.bit(head, 2.1 * sin(a), 5 + 4 * r, 2.1 * cos(a), IRON, '7', 0.59, -21, true);
    }
    return;
  }
  for (let j = 0; j < min(n, 13) && s.left; j++) {
    const seed = j + q.id * 11,
      a = spin(seed),
      r = rand(seed);
    const b = s.polar(p, a, q.r * v * (0.56 + 0.4 * r), 0.12 + wave(t / 0.78) * (0.56 + 1.7 * r) * scale);
    const root = s.polar(p, a + 0.15, q.r * 0.53 * v, 0.01);
    s.line(
      b,
      root,
      t > 0.39 && j % 2 ? DUSK : j % 3 ? IRON : SAINT,
      j % 3 ? GRAIN : FLAME,
      0.17 + 0.21 * scale,
      1.43 * k,
      0.19,
      k * 0.41,
      seed
    );
    if (!j && t < 0.21) s.bit(b, 4.1 * sin(a), 4.84, 4.1 * cos(a), IVORY, '7', 0.39, -16, true);
  }
}
// Each vent opens at the exact damage pulse. The first pair of strokes
// survives at low detail. The top cools and drifts before the foot goes dark.
// Never spend more than the former 8 / 2 strokes on one vent.
function chimney(s, p, t, r, index) {
  if (t < 0 || t >= 0.57 || !s.left) return;
  const u = out((t + 0.025) * 6.76),
    jet = 1 - gate(t, 0.135, 0.375);
  const v = rand(index + 31),
    a = spin(index + 4),
    b = a + 1.62;
  const arc = (3.96 + 1.82 * v) * u;
  const root = s.polar(p, b, 0.12 * r);
  const curl = s.polar(root, a, 0.38 * u, 0.53 * arc);
  const top = s.polar(root, b, (0.34 + 0.89 * t) * u, arc);
  const head = s.polar(top, a, (0.43 + 0.83 * t) * u, 0.53 * u - 1.44 * t);
  const hue = t > 0.307 ? IRON : GOLD;
  const lift = 1 - gate(t, 0.23, 0.5);
  if (jet > 0.075) {
    s.line(root, s.low ? top : curl, IRON, RUSH, 0.61, 2.45 * jet, 0.347, 2.16 * jet, index);
    if (!s.low && s.left) s.line(curl, top, hue, FLAME, 0.437, 2.35 * jet, 0.32, 1.74 * jet, index);
  }
  if (s.left) s.line(top, head, hue, CHIP, 0.46, 2.13 * lift, 0.169, 0.76 * lift, index);
  if (!s.low)
    for (let j = -1; j <= 1 && s.left; j += 2) {
      const n = b + j * 1.43,
        dx = rand(index + 8 * j),
        q = s.polar(p, n, (0.32 + 0.31 * dx) * r, 0.12);
      const lip = s.polar(q, n, 0.55 * u, (2.31 + 2.04 * dx) * u);
      const crown = s.polar(lip, n, 1.39 * t, 0.42 + 5 * t - 14 * t * t);
      s.line(q, lip, j < 0 ? FIRE : IRON, FLAME, 0.41, 1.81 * lift, 0.24, 0.67 * lift, j + index);
      if (s.left)
        s.line(
          lip,
          crown,
          t > 0.32 ? DUSK : GOLD,
          t > 0.32 ? MIST : CHIP,
          0.299,
          1.99 * (1 - gate(t, 0.12, 0.54)),
          0.14,
          0.39 * lift,
          j
        );
    }
  if (s.left && !s.low && t > 0.187) {
    s.line(
      head,
      s.polar(head, b, 0.42, 0.17 + t * 1.77),
      DUSK,
      MIST,
      0.47,
      1.08 * (1 - gate(t, 0.23, 0.57)),
      0.28,
      0.16,
      index
    );
  }
  if (t < 0.139) shed(s, root, IRON, '7', 5, 2.8, a, -13);
}
function strike(s, p, t, r, index) {
  if (t < 0 || t > 0.57) return;
  const k = 1 - gate(t, 0.08, 0.57),
    u = out(t * 6);
  for (let i = 0; i < s.count(4, 2) && s.left; i++) {
    const a = spin(i) + index,
      v = rand(i + index),
      w = r * (0.34 + 0.48 * v);
    const root = s.polar(p, a, w * u),
      top = s.polar(root, a, 0.63 * u, (1.61 + 2.7 * v) * u);
    const drain = s.polar(top, a, -0.12, -0.44);
    if (t > 0.131) {
      root.y += (t - 0.131) * 1.89;
      top.y += (t - 0.131) * 1.31;
    }
    s.line(
      top,
      root,
      t > 0.29 ? DUSK : i ? FIRE : SAINT,
      t > 0.29 ? MIST : FLAME,
      0.28 + 0.12 * v,
      1.31 * k,
      0.34,
      0.92 * k,
      index + i
    );
    if (!s.low && s.left) s.line(drain, top, IRON, CHIP, 0.19, k);
    if (i < 2 && t < 0.13) shed(s, root, IRON, '7', 5, 2.8, a, -13);
  }
}
function fireFront(s, h, t, walls) {
  if (t < 0 || h.f >= h.dist) return;
  s.axis(h.dx, h.dz);
  const p = s.pt(h.x + h.dx * h.f, 0.117, h.z + h.dz * h.f);
  // A hot, ragged curl folds behind the front. Burn from the line being
  // tested, so rolling through one wall never suggests a third hit.
  const limit = floor(s.left / max(walls, 1)),
    keep = s.left - limit;
  const n = max(1, min(s.count(9, 5), floor(limit / (s.low ? 2 : 4))));
  const span = min(h.len * 0.5, s.low ? 11 : 15.1);
  const focus = (s.p.position.x - p.x) * h.dz - (s.p.position.z - p.z) * h.dx;
  const mid = max(-h.len * 0.5 + span, min(h.len * 0.5 - span, focus));
  const w = (span * 2) / n,
    g = 0.78 + 0.22 * gate(t, 0, 0.076);
  for (let j = 0; j < n && s.left > keep; j++) {
    const u = rand(j + 9.4),
      x = mid + (((j + 0.31 + 0.38 * u) / n) * 2 - 1) * span;
    const curl = sin(6.87 * t + 0.43 * x + u),
      hot = 0.55 + 0.45 * sin(x * 0.83 - 0.42 + t * 8.73);
    const k = 1.12 + 1.13 * hot + 0.45 * u;
    const base = s.at(p, x, 0.27, 0.23 * h.w);
    const root = s.at(base, -w * (0.84 + 0.08 * u), 0.13 * u, -0.24 - 0.19 * u);
    s.line(base, root, j % 4 === 2 ? IRON : FIRE, FLAME, 0.47, (1.08 + 0.41 * hot) * g, 0.33, 1.04 * g, j);
    if (s.left <= keep) break;
    const top = s.at(base, curl - 1.07, 1.29 + (u + 0.36) * k, -1.23);
    const m = s.at(base, 0.55 + 0.84 * hot, 1.39 + u, 0.03);
    s.bend(
      s.at(base, -0.51 + 0.46 * curl, 0.19, -0.27),
      m,
      top,
      j % 3 ? FIRE : IRON,
      FLAME,
      0.63 + 0.23 * hot,
      k * g,
      min(s.left - keep, s.count(2, 1)),
      0.37,
      0.41,
      j
    );
    if (s.left > keep && !s.low) {
      const lift = s.at(top, 0.53 * curl, 0.87 + hot, -0.27);
      s.line(
        top,
        lift,
        j & 1 ? IRON : DUSK,
        j & 1 ? CHIP : MIST,
        0.32 + 0.23 * hot,
        (1.12 + 0.77 * hot) * g,
        0.14,
        0.26 * g,
        j
      );
      if (s.tick && u < 0.4 && hot > 0.86) s.bit(lift, h.dx * 3, 2.08, h.dz * 3, IRON, "'", 0.37, -12, true);
    }
  }
}
function char(s, h, t) {
  if (t < 0) return;
  const back = max(0, (t - h.linger) * h.speed),
    front = min(h.len, t * h.speed);
  const n = s.count(7, 3);
  s.axis(h.dx, h.dz);
  for (let i = 0; i < n && s.left; i++) {
    const u = fract(t * 1.93 + rand(i + 7)),
      r = lerp(front, back, (i + 0.23) / n);
    const side = i % 2 ? -1 : 1;
    const edge = s.pt(h.ax + h.dx * r + h.dz * side * 0.32 * h.w, 0.14, h.az + h.dz * r - h.dx * side * 0.32 * h.w);
    const x = s.at(edge, side * 0.17, 0.47 + 1.11 * wave(u), -0.34);
    const k = sat(1 - (t - r / h.speed) / max(0.01, h.linger));
    s.line(edge, x, i ? FIRE : IRON, FLAME, 0.39, k * 1.17, 0.21, k * 0.58, i);
    if (!s.low && s.left) s.line(x, s.at(x, side * 0.44, 0.71, -0.38), DUSK, MIST, 0.29, k * 0.84);
  }
}
function field(s, c, d) {
  let n = 0,
    walls = 0;
  // The last meteor falls long after the cast ends. Track each field,
  // not the actor's current motion, and keep the halo around a hero
  // crossing a pulse even when the previous cast has already recovered.
  for (const q of d.hazards.list) {
    if (!q.alive || !s.app.allows(q.attack)) continue;
    const t = q.t - q.impact;
    if ((q.kind === 'meteor' || q.kind === 'shell') && t > -q.fall && t < 0.78) n++;
    if (q.kind === 'wall' && t >= 0 && q.f < q.dist) walls++;
    if (q.attack === 'meteorRain' || q.attack === 'eruptions' || q.attack === 'flameWall') {
      const strong = q.great || (q.kind === 'meteor' && t > -0.44 && t < 0.68);
      const u = strong ? 3 : q.attack === 'flameWall' ? 2.16 : 2.63;
      s.app.clearHero.value = max(s.app.clearHero.value, u);
    }
  }
  if (n)
    for (const q of d.hazards.list) {
      if (!s.left) break;
      if (
        !q.alive ||
        !s.app.allows(q.attack) ||
        (q.kind !== 'meteor' && q.kind !== 'shell') ||
        q.t <= q.impact - q.fall ||
        q.t >= q.impact + 0.78
      )
        continue;
      shower(s, q, q.t - q.impact, max(1, floor(s.left / n--)));
    }
  for (const q of d.hazards.list) {
    if (!s.left) break;
    if (!q.alive || !s.app.allows(q.attack)) continue;
    const t = q.t - q.impact;
    if (q.kind === 'line' && q.attack === 'eruptions') {
      for (let j = q.n - 1; j >= 0 && s.left; j--) {
        const age = t - j * q.delay;
        if (age >= 0 && age < 0.57)
          chimney(s, s.pt(q.ax + j * q.step * q.dx, 0.09, q.az + j * q.step * q.dz), age, q.r, j);
      }
    } else if (q.kind === 'pillar') {
      const vent = q.attack === 'eruptions' ? chimney : strike;
      vent(s, s.pt(q.x, 0.09, q.z), t, q.r, q.id);
    } else if (q.kind === 'wall' && t >= 0 && q.f < q.dist) fireFront(s, q, t, walls--);
    else if (q.kind === 'strip' || q.kind === 'meleeFire') char(s, q, t);
  }
}
function rake(s, d) {
  const many = d.bullets;
  // Hanging embers can cross a hot strip just as a previous move
  // recovers. Keep letters on the player and a small gutter of dark
  // floor between the moving core and the stationary fire.
  if (many.live && s.app.clearHero) {
    for (const q of many.pool) {
      if (!q.alive || !q.wait || q.dud || !s.app.allows(q.attack)) continue;
      const hot = q.attack !== 'cinderFlurry' && q.attack !== 'skyHammer';
      const level = hot ? 2.48 : 2.17;
      s.app.clearHero.value = max(s.app.clearHero.value, level);
      break;
    }
  }
  if (many.tonguesLive) {
    // bulletFx now draws every lit interval on both budgets. Only curl
    // its live leading edge. Keep the spaces between lanes truly dark.
    const hero = s.p.position,
      face = s.app.clearHero;
    if (face)
      for (const q of many.tongues) {
        if (q.on && q.front > q.tail && s.app.allows(q.attack)) {
          face.value = max(face.value, 2.11);
          break;
        }
      }
    for (let pass = 0; pass < 2 && s.left; pass++)
      for (const q of many.tongues) {
        if (!q.on || !s.app.allows(q.attack) || !s.left) continue;
        const wheel = q.attack === 'fireWheel',
          m = q.front - q.tail;
        if (m <= 0.02) continue;
        const p = s.pt(q.x + q.sx * q.front, 0.21, q.z + q.sz * q.front);
        const near = (p.x - hero.x) ** 2 + (p.z - hero.z) ** 2 < 49;
        if (near !== !pass) continue;
        s.axis(q.sx, q.sz);
        const fold = gate(q.r1 - q.front, 0, 1.3),
          speed = gate(m, 0, 1.65);
        const j = q.seed * 3.35,
          wobble = sin(12 * q.t + j);
        const side = (wheel ? 0.42 : 0.21) * (wheel ? sin(j + 1) : wobble) * speed;
        const lift = (wheel ? 1.16 : 0.91) * (0.96 + 0.27 * wobble) * speed * fold;
        const bend = s.at(p, side, 0.84 * lift, -min(m * 0.21, 0.48));
        const end = s.at(p, side * 0.8, lift, -min(m, (wheel ? 1.96 : 1.21) + 0.35 * wobble));
        s.bend(
          p,
          bend,
          end,
          wheel ? FIRE : IRON,
          FLAME,
          wheel ? 0.54 : 0.4,
          (1.23 + 0.62 * fold) * speed,
          s.count(3, 1),
          0.23,
          0.3,
          j
        );
      }
    // Backdrafts rise out of the hottest moving portion. Wind them
    // along the rake, and keep the alternating bands shorter.
    for (const q of many.tongues) {
      if (!q.on || !s.app.allows(q.attack) || !s.left) continue;
      const m = q.front - q.tail;
      if (m < 1.2) continue;
      const wheel = q.attack === 'fireWheel',
        n = wheel ? 3 : 1;
      s.axis(q.sx, q.sz);
      for (let i = 0; i < n && s.left; i++) {
        const bank = fract(q.t * 1.36 + i / n + q.seed);
        const r = q.front - bank * 0.78 * m;
        const p = s.pt(q.x + q.sx * r, 0.25, q.z + q.sz * r);
        const e = wave(bank) * gate(m, 0.88, 3.2);
        const v = sin(q.t * 12 + q.seed * 4 + i);
        s.line(
          p,
          s.at(p, v * q.width * 0.26, 0.41 + e * (wheel ? 0.93 : 0.65), -min(1.29, 0.18 * m)),
          i === 1 ? IRON : FIRE,
          RUSH,
          0.41,
          1.51 * e,
          0.13,
          0.46 * e,
          q.seed + i
        );
      }
    }
  }
  if (!many.live) return;
  // Every real projectile keeps its own bright seed in bulletFx. Spend
  // remaining fine strokes nearest gcd first, then along the far wakes.
  const pos = s.p.position;
  for (let i = 0; i < 2 && s.left; i++)
    for (const b of many.pool) {
      if (!s.left) break;
      if (!b.alive || !b.launched || b.dud || !s.app.allows(b.attack)) continue;
      const near = (b.x - pos.x) ** 2 + (b.z - pos.z) ** 2 < 6.8 ** 2;
      if (near !== !i) continue;
      const p = s.pt(b.x, b.y, b.z),
        rain = b.attack === 'emberRain',
        dart = b.attack === 'cinderSpit';
      const fan = b.attack === 'fanVolley',
        sweep = b.attack === 'emberStorm';
      const burst = b.wait > 0,
        volley = fan || rain || sweep || dart || burst;
      const cinder = volley && !b.deflected;
      const alarm = cinder && b.kind === 2;
      const age = volley && b.deflected ? b.defT : burst ? b.t - b.born : b.t;
      const dt = min(dart ? 0.129 : rain ? 0.16 : fan ? 0.114 : sweep ? 0.091 : burst ? 0.147 : 0.059, age);
      if (dt <= 0) continue;
      const tail = s.off(p, -dt * b.vx, -b.vy * dt - 0.5 * b.g * dt * dt, -dt * b.vz);
      // A flat shot lowers from muzzle to chest along the game's cubic
      // path. A lob instead reverses under gravity. Both point exactly
      // back along the track, including a beaten-down point-blank spit.
      if (cinder && !rain) {
        tail.y = lerp(b.y0, b.yH, soft((b.t - b.yT - dt) / b.drop));
      } else if (volley && b.deflected) {
        // The return homes in three dimensions but only writes vx/vz.
        // Do not keep drawing the downward lob after it turns uphill.
        const h = d.rig.pt.head,
          speed = b.returned ? many.K.returnSpeed : many.K.ricochet;
        const distance = Math.hypot(h.x - b.x, h.y - b.y, h.z - b.z) || 1;
        tail.y = b.y - (dt * speed * (h.y - b.y)) / distance;
      }
      const tone = b.deflected ? IVORY : b.kind === 2 ? RED : rain ? GOLD : IRON;
      if (alarm) {
        // Hot red split nib straddles its own track. The held core in
        // bulletFx is independent of the detail budget, even under load.
        s.axis(b.vx, b.vz);
        const w = 0.36 + 0.065 * sin(18 * b.t);
        s.line(p, s.at(tail, w, 0.11), RED, RIFT, 0.396, 1.71, 0.15, 0.58, b.seed);
        if (s.left) s.line(p, s.at(tail, -w, 0.11), RED, RIFT, 0.396, 1.71, 0.15, 0.58, b.seed + 1);
        continue;
      }
      if (cinder && burst) {
        // The glowing coal becomes a short, pointed tongue that splits at
        // the back. Reconstruct only the track actually flown since launch.
        const swerve = 0.24 * sin((b.wait + b.t) * 11);
        const ridge = s.mix(p, tail, 0.51);
        s.axis(b.vx, b.vz);
        s.line(p, tail, GOLD, EDGE, 0.345, 2.26, 0.116, 0.51, b.seed);
        if (s.left) {
          const width = gate(age, 0.019, 0.16);
          s.line(ridge, s.at(tail, swerve, 0.48 * width), FIRE, FLAME, 0.283, 1.77, 0.121, 0.39, b.slot);
          if (s.left && !s.low)
            s.line(ridge, s.at(tail, -swerve, -0.24 * width), IRON, THREAD, 0.212, 1.46, 0.083, 0.24, b.slot + 2);
        }
        continue;
      }
      const thickness = cinder ? (dart ? 0.361 : fan ? 0.287 : sweep ? 0.319 : 0.267) : 0.211;
      s.line(
        p,
        tail,
        tone,
        dart || fan ? EDGE : FLAME,
        thickness,
        cinder ? 2.21 : 1.67,
        cinder ? 0.092 : 0.082,
        cinder ? 0.41 : 0.33,
        b.seed
      );
      if (cinder && rain && b.vy < 0 && s.left) {
        const bank = s.mix(tail, p, 0.37);
        s.line(bank, p, FIRE, CHIP, 0.24, 1.59, 0.081, 0.35, b.slot);
      }
      if (s.left && !s.low && (dart || rain || b.deflected)) {
        const m = s.mix(p, tail, 0.53);
        s.axis(b.vx, b.vz);
        const d0 = sin(b.seed + b.t * 13);
        s.bend(
          p,
          s.at(m, 0.37 * d0, 0.24),
          s.at(tail, -0.37 * d0, 0.13),
          dart ? GOLD : FIRE,
          RUSH,
          0.208,
          1.47,
          2,
          0.15,
          0.28,
          b.seed
        );
      }
    }
}
function living(s, c, d) {
  if (s.app.allows('fireBrand')) {
    const face = s.app.clearHero;
    for (const h of d.terrain.shots)
      if (h.on && h.burning && h.attack === 'fireBrand') {
        const p = s.pt(h.cx, h.cy, h.cz);
        s.axis(h.dx, h.dz);
        const move = min(h.t, h.T),
          angle = h.ang + h.w * move;
        const z = sin(angle),
          y = cos(angle);
        const len = h.piece?.h ?? h.hc * 2;
        const foot = s.at(p, 0, -y * h.hc, -z * h.hc),
          top = s.at(foot, 0, y * len, z * len);
        if (face) face.value = max(face.value, 2.35);
        if (!s.left) continue;
        // Fixed glowing seams turn through exactly the same arc as the
        // carried piece. The trailing chips come off the faster end.
        const pull = gate(h.t, 0, 0.08);
        s.line(foot, top, IRON, FLAME, 0.36, 1.94, 0.32, 1.69);
        if (s.left) s.line(s.at(top, 0.16, 0.11), s.mix(top, foot, 0.28), GOLD, EDGE, 0.36, 2.35, 0.21, 0.88);
        if (s.left) s.line(s.at(foot, -0.16, 0.09), s.mix(foot, top, 0.18), IVORY, CHIP, 0.27, 1.78, 0.17, 0.83);
        const w = s.count(6, 3);
        for (let j = 0; j < w && s.left; j++) {
          const t = (j + 0.3) / w,
            m = s.mix(foot, top, t);
          const swing = t * len - h.hc;
          const x = (0.013 + 0.013 * t) * pull;
          const r = 0.25 * sin(h.t * 21 + j);
          // A short tangent to the moving point, with a backward curl as
          // the outer end tumbles past the root.
          const dy = (h.vy - BREAK.thrown.gravity * move - z * h.w * swing) * x;
          const dz = (y * h.w * swing + hypot(h.vx, h.vz)) * x;
          const draft = s.at(m, r, 0.38 - dy, -dz);
          const tip = s.at(m, -r, 0.72 - 1.41 * dy, -1.71 * dz);
          s.bend(m, draft, tip, j % 3 ? FIRE : GOLD, FLAME, 0.31, 1.6, s.count(3, 2), 0.29, 0.34, j);
          if (j === w - 1) shed(s, tip, GOLD, "'", 1.65, 1.45, j);
        }
      }
    for (const h of d.terrain.pyres)
      if (h.on && h.attack === 'fireBrand') {
        // Ease the opening through the impact and back into the burn.
        // This follows the active pyre even when the next attack begins.
        if (face) face.value = max(face.value, 2.42 + 0.58 * (1 - gate(h.t, 0.14, 0.7)));
        if (!s.left) continue;
        const p = s.pt(h.x, 0.12, h.z),
          k = 1 - gate(h.t / h.T, 0.59, 1);
        s.axis(h.dx, h.dz);
        if (h.t < 0.63) {
          // First the two ends come apart, then a comb of wood slivers
          // continues in the direction of throw. Fall back under gravity.
          const flash = 1 - gate(h.t, 0.018, 0.185);
          if (flash > 0) {
            const crack = s.at(p, 0, 0.24, 0.04);
            s.line(crack, s.at(p, 0, 1.46, 0.73), IVORY, SHINE, 0.69, 2.21 * flash, 0.26, 0.75 * flash);
            if (s.left) s.line(crack, s.at(p, 0, 0.19, -1.37), GOLD, RIFT, 0.52, 2.31 * flash, 0.13, 0.61 * flash);
          }
          for (let j = 0; j < s.count(7, 4) && s.left; j++) {
            const u = h.t - rand(j + 21) * 0.038;
            if (u <= 0 || u > 0.53) continue;
            const sign = j % 2 ? 1 : -1;
            const v = 0.91 + rand(j + 12),
              x = sign * (0.67 + 2.25 * rand(j + 11)),
              z = j === 0 ? -3.24 : 3.86 * v;
            const lift = 2.9 + rand(2.3 * j) * 3.3;
            const y = lift * u - 10.6 * u * u;
            if (y < -0.04) continue;
            const tip = s.at(p, x * u, y + 0.22, z * u);
            const base = s.at(tip, -x * 0.08, -0.074 * (lift - 21.2 * u), -z * 0.113);
            const fade = 1 - gate(u, 0.09, 0.52);
            s.line(tip, base, j % 3 ? GOLD : IRON, CHIP, 0.26, 2.37 * fade, 0.15, 0.93 * fade, j);
          }
          spall(s, p, h.t, IVORY, CHIP, s.count(6, 2), 9.6, 5.51, 0.93, 21, 0.58, 1.56);
        }
        // Two split lengths of hot wood with an off-centre break. Their
        // sparks fly down the skid then fall back into the existing fire.
        for (let i = -1; i <= 1 && s.left; i += 2) {
          const pull = out(sat(h.t / 0.29));
          const f = s.at(p, i * 0.13, 0.05, i * 0.17);
          const end = s.at(f, i * 0.41 * pull, 0.12, h.r * i * (i < 0 ? 0.63 : 0.77) * pull);
          s.line(f, end, IRON, GRAIN, 0.46, 1.91 * k, 0.31, 1.33 * k, i);
          if (s.left)
            s.line(s.at(f, i * 0.21, 0.44), s.at(end, -i * 0.16, 0.26), GOLD, EDGE, 0.28, 1.76 * k, 0.13, 0.74 * k, i);
          const n = s.count(4, 2);
          for (let j = 0; j < n && s.left; j++) {
            const b = s.mix(f, end, (j + 0.49) / n);
            const u = fract(h.t * 1.38 + j * 0.41 + 0.23 * i),
              bend = sin(7 * u + j);
            const tip = s.at(b, bend * 0.25, 0.37 + u * (1.27 + rand(j + i)), 0.78 * u);
            s.bend(
              b,
              s.at(b, 0.19 * bend, 0.67, -0.24),
              tip,
              j % 2 ? IRON : FIRE,
              FLAME,
              0.38,
              1.68 * k * wave(u),
              s.count(3, 1),
              0.22,
              0.25,
              j
            );
          }
        }
      }
  }
  const mask = s.app.clearHero,
    brood = d.brood;
  if (!brood.live) return;
  if (s.app.allows('drakelings')) {
    if (mask)
      for (const h of brood.drakes)
        if (h.alive) {
          mask.value = max(mask.value, 2.29);
          break;
        }
    // Always draw a pair of shoulders before spending any remaining
    // touches on tail barbs. Use the live pitch and roll of both wings.
    for (let pass = 0; pass < 2 && s.left; pass++)
      for (const h of brood.drakes) {
        if (!h.alive || !s.left) continue;
        const p = s.pt(h.x, h.y, h.z),
          zoom = h.state === 'strike' || h.state === 'dive' || h.state === 'lunge';
        s.axis(h.fx, h.fz);
        const e = h.edges;
        if (pass === 0) {
          if (h.phx && h.unfolded) {
            const charging = h.state === 'pwind',
              k = charging ? 0.57 : zoom ? 0.27 : 0.79;
            for (let j = 0; j <= 9 && s.left; j += 9) {
              const a = s.pt(e[j], e[j + 1], e[j + 2]),
                b = s.pt(e[j + 3], e[j + 4], e[j + 5]),
                tip = s.pt(e[j + 6], e[j + 7], e[j + 8]);
              if (!s.low) s.line(a, b, IRON, EDGE, 0.263, 1.21 * k, 0.27, 1.74 * k);
              if (s.left) s.line(s.low ? a : b, tip, GOLD, EDGE, 0.27, 2.11 * k, 0.16, 1.37 * k);
            }
          } else if (!h.phx) {
            // The optional little dragons have neither feathers nor a bill.
            // Keep the eyes between the two horns as they come out of a bank.
            for (let j = -1; j <= 1 && s.left; j += 2) {
              s.line(
                s.at(p, j * 0.14, 0.07, 0.09),
                s.at(p, j * 0.35, 0.18, -0.37),
                GOLD,
                CHIP,
                0.219,
                1.96,
                0.097,
                0.61,
                j
              );
            }
          }
          continue;
        }
        const links = h.chain,
          hot = h.phx ? (zoom ? 2.06 : 1.51) : 1.19;
        // A pair of long, broken quills sweeps behind the outer tail links.
        // For the scaled variant only, pick out the spine and spade.
        if (h.phx) {
          const v = s.pt(links[9], links[10], links[11]),
            q = s.pt(links[21], links[22], links[23]);
          const tilt = 0.53 + 0.27 * sin(5 * h.t + h.seed);
          for (let i = -1; i <= 1 && s.left; i += 2) {
            s.bend(
              v,
              s.at(s.mix(v, q, 0.51), i * 0.43, 0.15 + 0.23 * i),
              s.at(q, i * tilt, 0.16 * i),
              i < 0 ? IRON : FIRE,
              FLAME,
              0.245,
              hot,
              s.count(2, 1),
              0.21,
              0.27,
              h.id + i
            );
          }
        } else
          for (let j = 0; j < 3 && s.left; j++) {
            const i = j * 9;
            const m = s.pt(links[i], links[i + 1], links[i + 2]);
            s.line(
              m,
              s.at(m, j === 1 ? -0.21 : 0.24, 0.24 + sin(h.t * 12 + j) * 0.15, -0.53),
              j === 0 ? IRON : FIRE,
              FLAME,
              0.21,
              hot,
              0.089,
              0.21,
              j
            );
          }
      }
  }
  if (s.app.allows('wisps'))
    for (const h of brood.wisps) {
      if (!h.alive || h.state === 'wait') continue;
      if (mask) mask.value = max(mask.value, 1.82);
      if (!s.left) continue;
      const p = s.pt(h.x, h.y, h.z),
        f = h.state === 'commit',
        gather = h.state === 'gather';
      const k = f ? 0.77 : gather ? gate(h.st, 0, 0.29) : 1;
      const drift = gather ? 0 : 0.049;
      s.axis(h.vx, h.vz);
      const a = h.t * 7.5 + h.seed,
        tilt = 0.31 * cos(a);
      const top = s.off(p, -h.vx * drift, f ? 0.49 : 1.17 + 0.22 * sin(a), -h.vz * drift);
      // Paired hooked filaments flare out beside a narrow upright heart.
      // As a wisp commits, the hooks close back into the dive.
      for (let side = -1; side <= 1 && s.left; side += 2) {
        const base = s.at(p, 0.13 * side, -0.17);
        const tip = s.at(top, tilt * 0.69, 0.1 * side, -0.21);
        const elbow = s.at(s.mix(p, tip, 0.5), side * (f ? 0.33 : 0.78), 0.12, -0.18);
        s.bend(base, elbow, tip, side > 0 ? GOLD : IRON, RUSH, 0.277, 1.91 * k, s.count(3, 1), 0.13, 0.46, h.id + side);
      }
      if (!gather && !s.low && s.left)
        s.line(p, s.at(p, 0.17 * sin(a), 0.26, f ? -1.23 : -0.46), FIRE, FLAME, 0.26, k * 1.62, 0.094, 0.12, h.id);
    }
}
export function lava(s, c, d, e) {
  shells(s, c, d, e);
  if (d.bullets.live || d.bullets.tonguesLive) rake(s, d);
  if (c.name === 'emberRain' && c.act && s.app.allows(c.name)) {
    s.app.clearHero.value = max(2.24, s.app.clearHero.value);
  }
  field(s, c, d);
  living(s, c, d);
  // A wisp warns on the exact target, often on top of the hero. Keep
  // the red blaze legible through the full warning before tightening
  // the clearance again at impact.
  if (d.brood.live && s.app.clearHero && s.app.allows('wisps')) {
    for (const q of e.points.list) {
      if (q.live && q.name === 'wisps' && q.age < 0.34 && q.c === 'red') {
        s.app.clearHero.value = min(s.app.clearHero.value, 1.28);
        break;
      }
    }
  }
}
