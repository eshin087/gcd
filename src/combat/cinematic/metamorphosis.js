import * as I from './strokes.js';
import { rand as noise, tau as turn, gate as ramp, soft as ease, wave as bell, ok, max, sat } from './pen.js';
import { sn, cs, tempo, cueTable, mark, star, shards, dust, dropLeaf, flow } from './brush.js';
import { accent } from './accents.js';

const formsIndex = {
  kindle: 2,
  ashWind: 3,
  phase2: 2,
  phase3: 3,
  ironSeeds: 2,
  rising: 3,
  thousandBodies: 2,
  foxMantle: 3,
  unveil: 2,
  measureless: 3,
  ascend2: 2,
  ascend3: 3,
  thumbWidth: 2,
  heldBreath: 3,
  smileDrops: 2,
  noOneWatching: 3,
  skinBreaks: 2,
  weaponsFree: 3,
  trueFrame: 4,
  ignite2: 2,
  ignite3: 3,
  ignite4: 4,
};
function lifeKey(s, c, d, e) {
  const q = e.life.latest();
  if (s.p.state === 'dead' || s.p.alive === false) return 'fx-death';
  if (q.live && q.name === 'death') return s.id + '-bossDeath';
  if (q.live && q.name === 'wake' && q.age < q.b + 0.89 && (!c.act || c.name === 'intro' || q.age < q.b))
    return s.id + '-intro';
  if (s.id === 'interchange' && q.live && q.name === 'phase' && q.age < 1.63) return s.id + '-phase' + q.a;
  if (s.id === 'code' && d._fall) return 'code-phase3';
  const n = formsIndex[c.name];
  if (n && c.exit < 0.63 && !c.aborted) return s.id + '-phase' + n + (s.id === 'ash' && n === 3 ? 'a' : '');
}
function pollen(s, base, v, k, n, scale, h, l, cold) {
  if (k < 0.035 || !ok(base)) return;
  for (let i = 0; i < s.count(n, 4) && s.left; i++) {
    const t = (v * (0.92 + noise(i + 2) * 0.76) + noise(21 + i * 4)) % 1;
    const angle = i * 2.391 + 0.34 * sn(6 * t + i),
      r = (0.33 + 0.56 * noise(i * 9 + 3)) * scale;
    const y = (cold ? 0.7 - t : t - 0.21) * scale * 0.91;
    const p = s.polar(base, angle, r * (0.92 - 0.49 * t), y);
    const b = s.off(p, sn(angle) * 0.035, (cold ? 1 : -1) * (0.034 + 0.123 * noise(i + 3)), cs(angle) * 0.035);
    mark(
      s,
      p,
      b,
      i % 5 === 1 ? l : h,
      bell(t) * k * (0.87 + 0.58 * noise(4 + i)),
      0.052 + 0.025 * noise(8 + i),
      cold ? I.GRAIN : I.FLAME,
      0.179,
      i
    );
  }
}
function bambooFall(s, p, v, k, n = 12) {
  for (let i = 0; i < s.count(n, 4) && s.left; i++) {
    const t = (v * 0.73 + i * 0.617) % 1,
      n1 = noise(i + 27);
    const q = s.at(
      p,
      (n1 - 0.5) * 3.2 + 0.39 * sn(t * 6.4 + i) + t * 0.61,
      1.02 - 1.83 * t + 0.22 * cs(i + t * 7.6),
      0.69 * sn(i * 3.7) + 0.28 * t
    );
    if (q.y > 0.05 && k > 0.11) dropLeaf(s, q, t, i, 0.084 * (0.5 + 0.64 * k), i % 4 ? I.JADE : I.MOON);
  }
}
function dissolve(s, c, d, e, key, h, l, shade, q) {
  const hero = key === 'fx-death',
    id = hero ? 'gcd' : s.id,
    a = c.pose;
  const t = hero ? s.p.stateT : d.brain?.mode === 'dying' ? d.brain.modeT : q.age;
  if (!Number.isFinite(t) || t < 0 || t > 6 || (!hero && !q.live)) return;
  const base = hero ? s.hero.now.body : a.base,
    center = hero ? s.off(base, 0, 0.69) : a.spine;
  if (!ok(center)) return;
  const start = tempo(t, 0, 0.066, 0.175, 0.48),
    glow = tempo(t, 0.094, 0.24, 0.79, 2.26);
  if (hero) {
    const tip = s.hero.now.tip;
    if (ok(tip)) mark(s, tip, s.mix(tip, s.hero.now.base, 0.38), I.JADE, start * 1.72, 0.051, I.THREAD);
    dust(s, base, t - 0.49, 0.27, I.IRON, 11, 0.58, 4);
    dust(s, base, t - 1.362, 0.43, I.STEEL, 34, 1.19, 7);
    pollen(s, center, t * 0.76, glow, 8, 0.83, I.JADE, I.PEARL, false);
    return;
  }
  s.face(q.yaw);
  const machine = id === 'interchange' || id === 'city' || id === 'foundry';
  const large = machine || id === 'cinderwood';
  const scale = large ? 1.81 : 0.87;
  const late = large ? 3.57 : 2.28;
  const end = tempo(t, 0.19, 0.38, late * 0.52, late);
  if (t > late + 0.5) return;
  if (machine) {
    // Power faults travel from the core to the equipment, then sputter out.
    for (let i = 0; i < 4 && s.left; i++) {
      const p = i === 0 ? center : i === 1 ? a.hand : i === 2 ? a.off : a.head;
      const f = t - i * (id === 'city' ? 0.23 : 0.318);
      if (!ok(p) || f < 0 || f > 0.78) continue;
      const strobe = tempo(f, 0, 0.03, 0.073, 0.26) * (0.59 + 0.41 * cs(47 * f));
      star(s, p, id === 'city' ? I.RUBY : l, strobe * 1.99, 0.163, 0.35 * i);
      if (f < 0.23 && i > 0 && p.distanceToSquared(center) < 23)
        s.fork(p, s.mix(p, center, 0.61), id === 'foundry' ? I.GOLD : I.BLUE, 0.051, strobe * 1.27, 4, 0.141, i);
      shards(s, p, f, 0.62, id === 'city' ? I.STEEL : I.IRON, 33 + i * 7, 9, 1.3, 1.49, 1.71);
    }
    dust(s, base, t - 0.87, 0.77, I.IRON, 7, 2.26, 9);
    if (id === 'foundry') pollen(s, center, t * 0.94, end, 11, 1.65, I.SAINT, I.GOLD, true);
  } else if (id === 'grove') {
    star(s, a.tip, l, start * 1.62, 0.127, -0.68);
    bambooFall(s, center, t * 0.7, end, 15);
    if (glow > 0.14) mark(s, a.hand, s.mix(a.tip, a.hand, 0.64 + (0.32 * t) / (t + 1)), I.MOON, glow, 0.045, I.EDGE);
  } else if (id === 'code') {
    // Local vertical failures slip out of lockstep with the falling chassis.
    for (let i = 0; i < s.count(13, 5); i++) {
      const f = (t - 0.059 * i) / 1.21;
      if (f <= 0 || f >= 1) continue;
      const p = s.at(
        center,
        (i % 2 ? 1 : -1) * (0.13 + i * 0.031 + f * f * 0.43),
        noise(i + 5) - 0.34 - f * f * 0.92,
        noise(i * 2) * 0.42
      );
      if (p.y < 0.09) continue;
      mark(
        s,
        p,
        s.off(p, 0, 0.062 + noise(i) * 0.235),
        i % 4 ? I.CODE : I.PEARL,
        bell(f) * (1.21 + 0.5 * sn(f * 22 + i)),
        0.067,
        I.DIGITS,
        0.28,
        8 + i
      );
    }
  } else if (id === 'cinderwood') {
    for (let side = 0; side < 2; side++) {
      const p = side ? a.left : a.wing;
      if (end > 0.06 && ok(p)) pollen(s, s.mix(p, center, 0.29), t * 0.76, end, 7, 1.76, I.IRON, I.GOLD, false);
      dust(s, side ? a.hand : a.off, t - 0.56 - 0.31 * side, 0.85, I.IRON, 3 + side, 1.83, 6);
    }
    star(s, a.tip, I.FIRE, start * 1.78, 0.167, -0.25);
    pollen(s, center, t * 0.53, end, 10, 2.16, I.FIRE, I.GOLD, false);
  } else if (id === 'starless') {
    for (let i = 0; i < s.count(12, 4); i++) {
      const u = ramp(t, 0.04 * noise(i), 1.41 + i * 0.051),
        r = 1 - u;
      const p = s.polar(center, i * 2.4, (1.38 + 0.57 * noise(i)) * r, r * (noise(i + 2) - 0.4) * 2.3);
      mark(s, p, s.mix(p, center, -0.19), i % 3 ? I.VOID : I.PEARL, bell(u) * 1.51, 0.066, I.RIFT);
    }
    star(s, center, I.PEARL, tempo(t, 1.33, 1.63, 1.71, 2.086) * 2.06, 0.176, -0.21);
  } else if (id === 'fox') {
    for (let i = 0; i < s.count(7, 3); i++) {
      const v = ramp(t, 0.08 * i, 1.6 + 0.061 * i);
      const p = s.polar(center, i * 2.4, 0.96 * v, 1.07 * v - 0.49 * v * v);
      mark(s, p, s.at(p, 0.07 * cs(i + v * 9), 0.128, 0.03), i % 2 ? I.JADE : I.PEARL, bell(v) * 1.47, 0.063, I.EDGE);
    }
  } else if (id === 'ring') {
    if (t < 0.46)
      for (let i = 0; i < 2; i++)
        s.fork(i ? a.hand : a.off, center, I.BLUE, 0.044, (1 - t / 0.46) * 1.43, 4, 0.12, 31 + i);
    pollen(s, center, t * 0.73, end, 12, 1.2, h, l, true);
  } else {
    star(s, a.tip, l, start * 1.52, 0.105, 0.25);
    pollen(s, center, t * 0.67, glow, 14, 1.37, I.IRON, I.FIRE, true);
  }
  if (!large) dust(s, base, t - 0.53, 0.41, I.IRON, 32, scale, 5);
}
function formPaint(s, c, d, e, key, h, l, shade, part, tab) {
  const z = cueTable[key],
    n = z[3],
    id = s.id,
    q = e.life.latest(),
    a = c.pose;
  const hero = key === 'fx-death',
    death = z[1] === 'Defeat',
    intro = z[1] === 'Entrance';
  if (part !== (hero ? tab.actor : tab.phase)) {
    if (part === tab.world || part === tab.responses || part === tab.hits) s.fine = true;
    if (!hero && part === tab.signatures) {
      if (n === 'drift') {
        const speed = c.n ? sat(a.base.distanceTo(c.past[0].base) * 2.4) : 0;
        for (let j = 0; j < 2; j++) {
          const at = j ? a.inner : a.second;
          if (!ok(at)) continue;
          flow(s, c, j ? 'inner' : 'second', I.STEEL, 0.128, speed * 1.47, 0.077, I.THREAD);
          const g = s.flat(at, 0, 0.078);
          if (speed > 0.17) shards(s, g, (s.now + j * 0.13) % 0.23, 0.26, I.GOLD, 23 + j, 6, 1.03, 0.55, 1.13);
        }
      }
      return c.name === 'drift' || c.name === 'secondHand' || !!formsIndex[c.name];
    }
    return false;
  }
  if (death) {
    if (hero ? s.p.state === 'dead' || !s.p.alive : q.live && q.name === 'death')
      dissolve(s, c, d, e, key, h, l, shade, q);
    return true;
  }
  const gear = id === 'interchange' && !intro;
  if (n === 'drift') return true;
  if (intro && (!q.live || q.name !== 'wake' || q.age > q.b + 0.68)) return true;
  if (gear && (!q.live || q.name !== 'phase' || q.age > 1.63)) return true;
  const fake = id === 'code' && d._fall;
  if (!intro && !gear && !fake && (!c.name || c.aborted || c.exit > 0.62)) return true;
  const t = intro ? q.age - q.b : gear ? q.age - 0.41 : fake ? d._fall.t - 0.54 : c.after;
  const u = intro ? sat(q.age / max(0.12, q.b)) : gear ? sat(q.age / 0.41) : fake ? sat(d._fall.t / 0.54) : c.u;
  const heat = (intro ? ramp(u, 0.026, 0.83) : ramp(u, 0.029, 0.74)) * (1 - ramp(t, 0.06, gear ? 1.16 : 0.61));
  const accent = tempo(t, -0.16, -0.017, 0.041, 0.173);
  const time = s.now,
    phase3 = n === 'phase3',
    p = a.spine;
  if (!ok(p) || heat < 0.04) return true;
  if (id === 'cinderwood') {
    // Stagger glowing notches along the actual wing membranes. No floor sigil.
    for (let i = 0; i < 2; i++) {
      const wing = i ? a.left : a.wing;
      if (!ok(wing)) continue;
      for (let j = 0; j < s.count(6, 2); j++) {
        const v = (0.77 * time + j * 0.381 + i * 0.53) % 1,
          f = (j + 0.62) / 6.4;
        const b = s.mix(p, wing, f),
          q = s.off(b, 0.062 * sn(7 * v + j), v * (phase3 ? 0.93 : 0.52), 0);
        mark(
          s,
          q,
          s.off(q, 0.024, -(0.12 + noise(j) * 0.17) * (1 - v) * (phase3 ? 2.69 : 1)),
          j % 3 ? h : l,
          heat * bell(v) * (phase3 ? 2.08 : 1.43),
          phase3 ? 0.113 : 0.068,
          phase3 ? I.CONTACT : I.FLAME
        );
      }
    }
    pollen(s, p, time * 0.95, heat, 11, 2.22, phase3 ? I.GOLD : I.FIRE, I.IVORY, false);
    star(s, a.tip, I.GOLD, (0.58 * heat + accent) * 1.25, 0.159, 0.18);
    if (intro) dust(s, a.hand, t + 0.11, 0.56, I.IRON, 23, 2.26, 7);
  } else if (id === 'ash') {
    const falling = n === 'phase3a';
    pollen(s, p, time * 0.68, heat, 13, 1.43, falling ? I.IRON : I.FIRE, falling ? I.IVORY : I.GOLD, falling);
    const pt = falling ? a.hand : a.tip;
    star(s, pt, l, accent * 1.96 + 0.71 * heat, 0.128, 0.63);
    if (!falling) flow(s, c, 'tip', I.FIRE, 0.088, heat * 1.59, 0.069, I.FLAME);
  } else if (id === 'grove') {
    bambooFall(s, p, time * 0.67, heat, phase3 ? 13 : 8);
    star(s, a.hand, I.IVORY, accent * 1.87 + 0.46 * heat, 0.109, 0.23);
    if (phase3) mark(s, a.hand, s.mix(a.tip, a.hand, 0.46), I.MOON, heat * 0.93, 0.051, I.SHINE);
  } else if (id === 'code') {
    for (let i = 0; i < s.count(12, 5); i++) {
      const v = (time * (0.98 + 0.43 * noise(i)) + i * 0.618) % 1;
      const b = s.at(p, (i % 2 ? 1 : -1) * (0.21 + 0.035 * i), (0.5 - v) * (phase3 ? 1.65 : 1.34), 0.17 * sn(i));
      mark(
        s,
        b,
        s.off(b, 0, 0.09 + 0.15 * noise(i + 7)),
        i % 4 ? h : l,
        bell(v) * heat * 1.36,
        0.058,
        I.DIGITS,
        0.23,
        i
      );
    }
    const who = n === 'secondHand' ? a.off : a.hand;
    star(s, who, l, accent * 1.72 + 0.62 * heat, 0.115, -0.46);
  } else if (id === 'fox' || id === 'veil') {
    const single = id === 'veil';
    for (let i = 0; i < s.count(single ? 9 : 6, 3); i++) {
      const v = (time * 0.75 + noise(i + 4)) % 1;
      const b = s.polar(p, i * 2.39 + v * 0.71, (single ? 0.44 : 0.61) + 0.18 * sn(v * 6), v * 1.56 - 0.73);
      if (single) mark(s, b, s.off(b, 0.039, 0.14, 0.02), i % 2 ? h : l, heat * bell(v) * 1.23, 0.058, I.RIFT);
      else
        mark(
          s,
          b,
          s.at(b, 0.087 * cs(i + 7 * v), 0.117 * sn(i + 7 * v), 0.091),
          i % 2 ? h : l,
          heat * bell(v) * 1.36,
          0.066,
          I.EDGE
        );
    }
    star(s, single ? a.head : a.off, l, accent * 1.6 + heat * 0.62, 0.106, -0.3);
  } else if (id === 'city') {
    // Power drains from the shoulders to the tracking optic. Hold the red eye after the shutters close.
    const pt = a.head;
    const lock = ramp(u, 0.44, 0.99);
    for (let i = 0; i < 2; i++) {
      const b = i ? a.off : a.hand;
      if (!ok(b) || b.distanceToSquared(pt) > 31) continue;
      const v = (time * 2.1 + 0.39 * i) % 1;
      const g = s.mix(b, pt, v);
      mark(s, g, s.mix(b, pt, max(0, v - 0.13)), I.STEEL, heat * bell(v) * (1 - lock) * 1.43, 0.062, I.SHINE);
    }
    star(s, pt, I.RUBY, heat * (0.75 + lock) + accent * 0.46, 0.144, 0.015);
    if (accent > 0.14) shards(s, pt, t, 0.35, I.IRON, 44, 5, 0.8, 0.97, 1.09);
  } else {
    const car = id === 'interchange',
      guns = n === 'phase4';
    for (let i = 0; i < 2; i++) {
      const b = car ? (i ? a.inner : a.second) : i ? a.hand : a.off;
      if (!ok(b)) continue;
      const link = s.mix(b, p, 0.24);
      star(s, link, guns ? I.RUBY : l, heat * (0.54 + 0.47 * sn(19 * time + i)) + accent, 0.117, i ? 0.55 : -0.55);
      const dt = t + 0.07 - 0.14 * i;
      if (dt > 0) shards(s, link, dt, 0.57, car ? I.IRON : I.GOLD, 28 + i, 8, car ? 1.45 : 0.94, 1.16, 1.6);
      if (car) dust(s, b, dt, 0.63, I.STEEL, 19 + i, 1.58, 6);
    }
    if (!car) pollen(s, p, time * 0.83, heat, 10, 1.69, guns ? I.STEEL : I.SAINT, I.GOLD, true);
  }
  return true;
}

// A finish spends its light once, at the hit. Leave room for the boss
// silhouette and for the last frames of the actor's actual recovery.

export { lifeKey, formPaint, pollen };
