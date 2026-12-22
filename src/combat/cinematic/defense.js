import * as I from './strokes.js';
import { rand as noise, tau as turn, gate as ramp, soft as ease, wave as bell, ok, max, min } from './pen.js';
import { locate as lockContact } from './responses.js';
import { tempo, cueTable, namedCue, mark, star, shards, dust, vein, dropLeaf, flow } from './brush.js';
import { melee } from './technique.js';
import { pollen } from './metamorphosis.js';
import { beamInk, celestial, flight, spell } from './element.js';
import { kindleAt } from './dragonCast.js';

function impactBeat(s, e, key, h, l) {
  for (let i = 0; i < e.contacts.n && s.left; i++) {
    const q = e.contacts.latest(i);
    if (!q.live || q.age > 0.63) continue;
    const a = q.p,
      t = q.age,
      press = q.name === 'break',
      plunge = /plunge|execute/.test(key);
    s.face(q.yaw);
    if (press) {
      const fade = 1 - ramp(t, 0.027, 0.17);
      star(s, a, I.GOLD, fade * 1.91, 0.142, 0.75);
      shards(s, a, t, 0.34, I.IRON, 33, 5, 0.51, 0.78, 2.2);
      continue;
    }
    if (q.name !== 'finish' && q.name !== 'hit' && q.name !== 'landing') continue;
    const b = s.hero.now;
    let tip = b.tip;
    if (q.first) {
      if (ok(b.tip) && ok(b.base) && b.tip.distanceToSquared(b.base) > 0.002)
        q.to.copy(b.tip).sub(b.base).normalize().multiplyScalar(0.68).add(a);
      else q.to.copy(s.at(a, 0, 0.09, 0.56));
      q.first = false;
    }
    const last = q.name === 'finish' || q.last || plunge;
    const high = 1 - ramp(t, 0.022, last ? 0.157 : 0.105);
    if (t < 0.16) {
      mark(s, a, s.mix(a, q.to, 0.34 + 0.53 * ramp(t, 0, 0.113)), l, high * 2.31, 0.068, I.SHINE);
      star(s, a, I.IVORY, high * (last ? 2.14 : 1.82), last ? 0.177 : 0.118, plunge ? 1.2 : -0.48);
    }
    if (s.id === 'code') {
      for (let j = 0; j < s.count(5, 2); j++) {
        const v = ramp(t, 0, 0.49);
        const pc = s.at(a, (j - 2) * (0.053 + v * 0.15), v * (noise(j) - 0.28 - v), v * 0.31);
        mark(s, pc, s.off(pc, 0, 0.118), j === 2 ? l : h, (1 - v) * 1.73, 0.059, I.DIGITS, 0.21, j);
      }
    } else if (s.id === 'starless') {
      for (let j = 0; j < s.count(5, 2); j++) {
        const v = ramp(t, 0, 0.37);
        const pc = s.polar(a, j * 2.4, (1 - v) * 0.52, (0.5 - noise(j)) * (1 - v));
        mark(s, pc, s.mix(pc, a, 0.39), j === 2 ? l : h, (1 - v) * 1.49, 0.061, I.RIFT);
      }
    } else if (s.id === 'fox') {
      for (let j = 0; j < s.count(4, 2); j++)
        dropLeaf(s, s.at(a, (j - 1.5) * t, t * (0.67 - t), 0.23 * t), t / 0.46, j, 0.078, I.PEARL);
    } else {
      shards(s, a, t, 0.37, h, 26, s.id === 'city' ? 7 : 5, 0.89, 0.91, 0.97, 0, s.id === 'ring' ? I.SHINE : I.CHIP);
    }
    if (last && t < 0.46) dust(s, a, t, 0.457, I.IRON, 18, plunge ? 1.63 : 1.14, 5);
  }
}
function defend(s, c, e, key) {
  const counter = key === 'fx-parry';
  for (let i = 0; i < e.contacts.n && s.left; i++) {
    const q = e.contacts.latest(i);
    if (!q.live || q.age > 0.34) continue;
    if (q.name === 'parry' || q.name === 'guard') lockContact(s, q, q.name);
    const t = q.age,
      f = 1 - ramp(t, 0.019, 0.112);
    const p = q.p;
    s.face(q.yaw);
    if (q.name === 'parry') {
      // Warm copper at the exact crossing. Short asymmetric filings die before the riposte.
      star(s, p, I.GOLD, 2.36 * f, 0.16, 0.27);
      if (t < 0.081) s.dot(p, I.IVORY, 0.112, 1.87 * f, I.SHINE);
      for (let j = -1; j <= 1; j += 2) {
        s.face(q.yaw + j * 1.42);
        shards(s, p, t, 0.234, I.IRON, 21 + j * 7, 5, 0.78, 0.83, 0.59);
      }
    } else if (q.name === 'guard' || q.name === 'bounce' || q.name === 'clash') {
      star(s, p, I.IVORY, 1.86 * f, 0.122, -0.66);
      s.face(q.yaw + (q.name === 'bounce' ? 2.18 : 0.89));
      shards(s, p, t, 0.287, I.STEEL, 27, 7, 0.89, 0.62, 1.28);
    } else if (counter && (q.name === 'hit' || q.name === 'finish')) {
      star(s, p, I.GOLD, 1.84 * f, 0.129, 0.52);
      shards(s, p, t, 0.243, I.IRON, 39, 4, 0.72, 0.57, 1.21);
    }
  }
}
function footWater(s, e, key) {
  for (let i = 0; i < e.steps.n && s.left; i++) {
    const q = e.steps.latest(i);
    if (!q.live || q.age > 0.472) continue;
    const p = q.p,
      t = q.age,
      j = i * 13 + 12;
    if (!ok(p)) continue;
    s.axis(-q.vx, -q.vz);
    if (key === 'surface-wet') {
      for (let b = 0; b < s.count(7, 3) && s.left; b++) {
        const life = 0.154 + 0.256 * noise(b + 3),
          v = t / life;
        if (v > 1) continue;
        const high = 0.064 + 0.163 * noise(b + 1),
          side = (b % 2 ? 1 : -1) * (0.091 + 0.264 * noise(b + 9)),
          run = 0.083 + 0.331 * noise(b + 5);
        const point = s.flat(p, side * v, 0.039 + 4 * high * v * (1 - v), run * v),
          w = max(0, v - 0.094);
        const tail = s.flat(p, side * w, 0.039 + 4 * high * w * (1 - w), run * w);
        mark(s, point, tail, b % 3 ? I.STEEL : I.MOON, 1.49 * bell(v), 0.043, I.BEAD, 0.211, b);
        if (v > 0.76)
          mark(
            s,
            s.flat(p, side, 0.034, run),
            s.flat(p, side + 0.071, 0.036, run - 0.037),
            I.MOON,
            0.79 * bell(v),
            0.031,
            I.THREAD
          );
      }
    } else if (key === 'surface-earth') {
      dust(s, p, t, 0.369, I.IRON, 37, 0.58, 6);
      shards(s, p, t, 0.216, I.STEEL, 17, 3, 0.41, 0.52, 1.37);
    } else {
      const v = t / 0.472;
      for (let j = 0; j < s.count(5, 2); j++) {
        const a = s.flat(p, (j - 2) * 0.083, 0.04 + v * v * 0.14, 0.037 + v * 0.26);
        mark(
          s,
          a,
          s.off(a, 0.038, 0.029 + j * 0.008, 0.028),
          j % 3 ? I.CODE : I.JADE,
          bell(v) * 1.29,
          0.043,
          I.DIGITS,
          0.16,
          j
        );
      }
    }
  }
}
function scatterMatter(s, c, e, key) {
  const van = key === 'world-vehicle',
    road = key === 'world-median',
    wood = key === 'world-wood';
  if (van && e.vehicles)
    for (const q of e.vehicles.list) {
      if (!q.live || !s.left) continue;
      const t = q.age,
        a = q.p;
      if (q.name === 'fuse') {
        if (t < 1.34) kindleAt(s, s.off(a, 0, 0.23), tempo(t, 0, 0.2, 0.61, 1.33) * 0.59, 0.71, 7);
      } else {
        const f = tempo(t, 0, 0.036, 0.065, 0.34);
        star(s, s.off(a, 0, 0.37), I.IRON, 1.57 * f, 0.143, 0.33);
        shards(s, a, t, 0.62, I.IRON, 34, 8, 1.78, 2.43, 2.71);
        pollen(s, s.off(a, 0, 0.49), t * 0.76, tempo(t, 0.09, 0.24, 0.42, 0.88), 9, 1.63, I.IRON, I.FIRE, false);
        dust(s, a, t, 0.848, I.STEEL, 17, 2.34, 6);
      }
    }
  for (let j = 0; j < min(e.world.n, 5) && s.left; j++) {
    const q = e.world.latest(j);
    if (!q.live || q.age > 0.82 || !q.located) continue;
    const t = q.age,
      a = q.p,
      b = q.id ?? 13;
    if (Number.isFinite(q.vx + q.vz) && (q.vx || q.vz)) s.axis(q.vx, q.vz);
    if (road) {
      // Fracture the concrete at the disruption point, then shed low, falling chips from it.
      vein(s, a, t, 0.79, I.STEEL, b, 0.316, 2);
      shards(s, a, t - 0.047, 0.52, I.STEEL, b, 7, 1.13, 1.38, 1.71);
      dust(s, a, t - 0.043, 0.62, I.IRON, b, 1.27, 5);
    } else if (wood) {
      const g = q.tag === 'wood' ? I.GOLD : I.IRON;
      if (t < 0.18) mark(s, a, s.off(a, 0.043, 0.29, 0), g, (1 - t / 0.18) * 1.27, 0.048, I.EDGE);
      shards(s, a, t, 0.53, g, b, 7, 0.94, 1.18, 1.72, 0, I.CHIP);
      dust(s, a, t - 0.064, 0.61, I.IRON, b, 1.21, 6);
    } else {
      shards(s, a, t, 0.411, I.IRON, b, 5, 0.91, 0.77, 1.32);
      dust(s, a, t, 0.569, I.STEEL, b, 0.81, 4);
    }
  }
}
function evade(s, e, key) {
  const q = e.defense.latest(),
    b = e.exit.latest(),
    p = s.p.position;
  if (q.live && q.tag === 'roll') {
    const t = q.age;
    s.axis(-q.vx, -q.vz);
    dust(s, q.p, t, 0.36, I.STEEL, 43, 0.73, 5);
    if (t < 0.27 && s.hero.n > 1) {
      const v = tempo(t, 0, 0.048, 0.106, 0.27);
      const a = s.off(p, 0, 0.38),
        f = s.off(s.hero.past[1].body, 0, 0.34);
      if (a.distanceToSquared(f) < 1.94) mark(s, a, f, I.MOON, 0.89 * v, 0.057, I.MIST);
    }
  }
  if (!b.live || b.age > 0.34) return;
  const t = b.age,
    n = min(7, max(1, b.n)),
    u = t / 0.34;
  const a = s.off(p, 0, 0.69);
  // Count lives on the shoulder rather than drawing a circle under the player.
  const color = n > 4 ? I.GOLD : I.JADE;
  star(s, s.at(a, 0.113, 0.17, -0.073), color, (1 - ramp(t, 0.012, 0.128)) * 1.84, 0.102, 0.68);
  for (let i = 0; i < min(n, s.count(5, 2)); i++) {
    const point = s.at(a, (i % 2 ? 1 : -1) * (0.15 + 0.061 * i), 0.16 + 0.22 * u - 0.083 * i, -0.08 - 0.33 * u);
    mark(s, point, s.at(point, 0.019, -0.061, -0.083), i === 0 ? I.IVORY : color, (1 - u) * 1.52, 0.045, I.SHINE);
  }
}
function combatReply(s, c, d, e, key, h, l) {
  const f = e.counters.latest(),
    m = e.defense.latest(),
    hit = e.contacts.latest(),
    hurt = e.injury.latest();
  const split = key === 'fx-drawGuard' ? e.hits.latest() : null;
  const q =
    split?.live && split.tag === 'player:guardOpen' && split.name === 'oneBreath'
      ? split
      : hit.live
        ? hit
        : hurt.live
          ? hurt
          : f.live
            ? f
            : m;
  const blade = s.hero.now;
  if (key === 'fx-mikiriAsc' && m.live && m.tag === 'mikiri') {
    star(s, m.p, I.GOLD, 1.99 * (1 - ramp(m.age, 0.026, 0.131)), 0.133, 0.36);
    vein(s, m.p, m.age, 0.86, I.IRON, 15, 0.31, 3);
    return;
  }
  if (!q.live || q.age > 0.56) return;
  if (q === split && !q.saved) {
    q.to.copy(s.mix(blade.base, blade.tip, 0.42));
    q.saved = true;
  }
  const pt =
    q === split
      ? q.to
      : q.located && ok(q.p) && q.p.distanceToSquared(blade.body) < 18
        ? q.p
        : s.mix(blade.base, blade.tip, 0.28);
  const t = q.age,
    k = 1 - ramp(t, 0.024, 0.148);
  if (key.startsWith('fx-draw')) {
    star(s, pt, key === 'fx-drawParry' ? I.GOLD : I.MOON, k * 1.76, 0.113, 0.4);
    for (let i = 0; i < s.count(4, 2); i++)
      dropLeaf(s, s.at(pt, (i - 1.5) * 0.93 * t, t * (0.84 - t * 1.69), 0.39 * t), t / 0.52, 14 + i, 0.071);
  } else if (key.startsWith('fx-woke')) {
    star(s, pt, l, k * 1.68, 0.122, -0.35);
    for (let i = 0; i < s.count(6, 2); i++) {
      const a = s.at(pt, (i - 2.5) * (0.048 + t * 0.12), t * (noise(i) - t * 1.42), 0.27 * t);
      mark(s, a, s.off(a, 0, 0.136 * noise(i + 27), 0), h, (1 - t / 0.56) * 1.64, 0.053, I.DIGITS, 0.14, i);
    }
  } else if (key.startsWith('fx-fox')) {
    star(s, pt, I.PEARL, k * 1.76, 0.12, 0.61);
    shards(s, pt, t, 0.287, I.JADE, 21, 6, 0.89, 0.71, 1.87, 0, I.EDGE);
  } else {
    star(s, pt, I.IVORY, 1.86 * k, key === 'fx-ascSuns' ? 0.105 : 0.126, 0.48);
    shards(s, pt, t, 0.224, I.GOLD, 18, 5, 0.76, 0.68, 1.37);
  }
}
function respond(s, c, d, e, key, h, l, shade, part, tab) {
  const kind = cueTable[key][1];
  s.fine = true;
  if (kind === 'Footfall' || kind === 'Material') {
    if (part !== tab.world) return false;
    s.fine = false;
    if (kind === 'Footfall') footWater(s, e, key);
    else scatterMatter(s, c, e, key);
    return true;
  }
  if (kind === 'Dodge') {
    if (part !== tab.responses) return false;
    s.fine = false;
    evade(s, e, key);
    return true;
  }
  if (kind === 'Execution' || kind === 'Finisher') {
    if (part === tab.hits) {
      s.fine = false;
      impactBeat(s, e, key, h, l);
      return true;
    }
    if (part === tab.actor && s.hero.key) {
      const q = s.hero.now,
        t = s.hero.age;
      if (s.hero.drawn && t > 0.01 && t < 0.49)
        star(s, q.tip, l, tempo(t, 0.01, 0.091, 0.22, 0.46) * 1.36, 0.108, 0.26);
      return true;
    }
    return false;
  }
  if (kind === 'Defense') {
    if (part === tab.actor && key === 'fx-parry' && s.p.flurry?.on) return true;
    if (part === tab.hits) {
      s.fine = false;
      defend(s, c, e, key);
      return true;
    }
    return false;
  }
  if (kind === 'Response') {
    if (part === tab.hits) {
      s.fine = false;
      combatReply(s, c, d, e, key, h, l);
      return true;
    }
    if (part === tab.signatures) {
      if (key === 'fx-wokeStill' && c.name === 'stillHand') {
        // The idle response is a successful wait. No invented hit or parry.
        const t = c.after,
          p = c.pose.hand;
        if (!ok(p) || c.i !== 0 || t < -0.42 || t > 0.56) return true;
        const light = tempo(t, -0.42, -0.177, 0.008, 0.254);
        const settle = ramp(t, 0.024, 0.53);
        star(s, p, I.JADE, 1.47 * light, 0.107, 0.32);
        for (let i = 0; i < s.count(4, 2) && s.left; i++) {
          const j = i % 2 === 0 ? -1 : 1,
            drift = 0.087 + i * 0.028;
          const a = s.at(p, j * (drift + settle * 0.119), 0.21 - 0.087 * i - 0.46 * settle * settle, 0.07);
          const b = s.off(a, 0, -0.021 - 0.099 * (0.43 * light + settle));
          mark(
            s,
            a,
            b,
            i === 1 ? I.PEARL : I.CODE,
            tempo(t, -0.385 + i * 0.041, -0.08, 0.085 + i * 0.028, 0.438 + i * 0.03) * 1.54,
            0.055,
            I.DIGITS,
            0.173,
            14 + i
          );
        }
        return true;
      }
      if (s.id === 'ring' && /Clash|Tide/.test(key)) {
        beamInk(s, c, d, e, 'ring', 'risingTide');
        if (c.form) star(s, c.pose.hand, I.GOLD, c.u * 1.4, 0.119, 0.27);
        return true;
      }
      if (s.id === 'grove' && c.name === 'oneBreath') {
        flow(s, c, 'tip', I.IVORY, 0.079, tempo(c.after, -0.107, -0.034, 0.027, 0.081) * 1.73, 0.054, I.SHINE);
        return true;
      }
      const k = namedCue[s.id + '/' + c.name];
      if (k && cueTable[k][0] === 'body') {
        melee(s, c, d, e, k, h, l, shade);
        return true;
      }
      if (k && cueTable[k][0] === 'cast') {
        spell(s, c, d, e, k, h, l, shade);
        return true;
      }
    }
    if (part === tab.flight) {
      if (s.id === 'ring') {
        celestial(s, c, d, e, c.name, true);
        return true;
      }
      if (s.id === 'fox')
        return flight(
          s,
          c,
          d,
          e,
          key === 'fx-foxAll' ? 'fox-allAtOnce' : key === 'fx-foxRound' ? 'fox-foxRing' : 'fox-greatPearl',
          h,
          l,
          shade
        );
    }
  }
  return false;
}

// Each beam is sampled at its actual start and clipped end. Only short
// travelling highlights cross the lit segment. Nothing predicts the sweep.

export { respond };
