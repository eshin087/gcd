import * as I from './strokes.js';
import { rand as noise, tau as turn, gate as ramp, soft as ease, wave as bell, ok, max, min, sat } from './pen.js';
import { cleanDraw } from './measured.js';
import { sn, cs, mag, tempo, cueTable, mark, star, shards, dust, vein, dropLeaf, flow } from './brush.js';
import { debrisFlight, arts } from './technique.js';
import { pollen } from './metamorphosis.js';
import { vacant, dragonCast, dragonFlight } from './dragonCast.js';

function beamInk(s, c, d, e, id, n) {
  const industrial = id === 'foundry',
    red = id === 'city',
    gold = id === 'ring';
  let last = -1;
  for (let i = 0; i < e.beams.n && s.left; i++) {
    const q = e.beams.latest(i);
    if (!q.live || q.age > 0.047) break;
    if ((q.name !== 'beam' && !industrial) || (industrial && q.tag === 'chain')) continue;
    if (industrial && q.name !== n) continue;
    if (last >= 0 && q.at < last - 0.005) break;
    last = q.at;
    const a = q.p,
      b = q.to,
      L = a.distanceTo(b);
    if (L < 0.11) continue;
    const light = red ? I.GLARE : industrial ? I.IVORY : I.GOLD,
      tone = red ? I.RUBY : industrial ? I.SAINT : I.BLUE;
    const locked = n === 'stare',
      twin = n === 'crossedGlare',
      gun = n === 'crucible' || n === 'prostration',
      fire = q.tag === 'flame';
    const power = sat(q.b ?? 1),
      gain = power * (red && q.c === 'fade' ? 0.69 : 1);
    if (gain < 0.05) continue;
    s.axis(b.x - a.x, b.z - a.z);
    const bore = gold ? 0.092 : fire ? 0.105 : 0.057;
    if (fire) {
      // A single exhaust directly along the burning jet.
      const f = (s.now * 5.42) % 1;
      mark(s, s.mix(a, b, f), s.mix(a, b, max(0, f - 0.19)), I.FIRE, gain * 1.91, 0.108, I.FLAME, 0.14);
    } else {
      mark(s, a, b, gun ? I.RUBY : light, gain * (gun ? 1.67 : 1.27), bore, I.RAY, 0.84);
    }
    star(s, a, light, 1.59 * gain, red ? 0.114 : 0.133, 0.17);
    const pulses = locked ? 3 : gold ? 4 : gun ? 1 : 2;
    for (let j = 0; j < s.count(pulses, 1) && s.left; j++) {
      const f = (s.now * (locked ? 2.87 : 1.92) + j / pulses) % 1;
      const p = s.mix(a, b, f),
        k = gain * bell(f);
      if (locked) {
        // A live lock has a narrow skittering return within the beam, never a second hit.
        const flip = sn(11 * f + s.now * 9.4),
          near = s.off(p, 0.011, 0.098 * flip, 0);
        mark(s, near, s.mix(a, b, max(0, f - 0.054)), I.RUBY, 1.79 * k, 0.061, I.SHINE);
        if (k > 0.28) s.dot(near, I.GLARE, 0.089, k * 1.31, I.BEAD);
      } else if (twin) {
        for (let side = -1; side <= 1; side += 2) {
          const y = 0.065 * side;
          mark(s, s.off(p, 0, y), s.off(s.mix(a, b, max(0, f - 0.072)), 0, y * 0.86), tone, k * 1.41, 0.036, I.THREAD);
        }
      } else if (gold) {
        const w = s.at(p, (j % 2 ? 1 : -1) * 0.098, 0.076 * cs(f * 9 + j));
        const v = s.mix(a, b, max(0, f - min(0.12, 1.09 / L)));
        s.fork(w, v, j % 2 ? I.BLUE : I.IVORY, 0.047, k * 1.47, s.count(3, 1), 0.072, 3 + j);
      } else mark(s, p, s.mix(a, b, max(0, f - min(0.105, 1.38 / L))), light, k * 1.69, 0.042, I.SHINE);
    }
    if (locked || gold || fire || q.source) star(s, b, light, gain * 1.72, 0.126, -0.38);
  }
  if (red)
    for (let i = 0; i < min(4, e.echoSparks.n) && s.left; i++) {
      const q = e.echoSparks.latest(i);
      if (!q.live || q.age > 0.28) break;
      s.axis(q.to.x - q.p.x, q.to.z - q.p.z);
      if (q.age < 0.07) star(s, q.p, I.GLARE, (1 - q.age / 0.074) * 1.91, 0.145, -0.41);
      shards(s, q.p, q.age, 0.264, I.IRON, i * 21 + 3, q.a ? 7 : 3, 1.22, 1.41, 1.33);
    }
}
function roadInk(s, c, d, e, n) {
  for (const q of d.fx?.flying ?? vacant) {
    if (!q.visualMove || !s.left) continue;
    const t = sat(q.t / max(0.0001, q.T)),
      big = q.kind === 'shell',
      hot = q.kind === 'bullet';
    const a = d.fx._at(q, t, s.pt(), true);
    const span = min(hot ? 0.156 : 0.179, (hot ? 0.031 : 0.054) / q.T);
    const b = d.fx._at(q, max(0, t - span), s.pt(), true);
    // Short high-contrast tracer. A cannon never aims the shot back at the sword.
    mark(s, a, b, hot ? I.GOLD : I.IRON, 2.13, big ? 0.119 : 0.083, I.RAY, 0.31);
    if (s.left) s.dot(a, I.IVORY, hot ? 0.113 : 0.157, 2.24, I.SHINE);
    if (!s.low) {
      const c = d.fx._at(q, max(0, t - span * 2.32), s.pt(), true);
      mark(s, b, c, hot ? I.STEEL : I.FIRE, 1.09, hot ? 0.048 : 0.071, I.THREAD);
    }
  }
  for (let i = 0; i < 4 && s.left; i++) {
    const q = e.echoSparks.latest(i);
    if (!q.live) break;
    s.axis(q.to.x - q.p.x, q.to.z - q.p.z);
    star(s, q.p, I.GOLD, (1 - ramp(q.age, 0.017, 0.096)) * 2.15, 0.17, 0.36);
    shards(s, q.p, q.age, 0.39, I.IRON, 42 + i, 8, 1.25, 1.36, 1.55);
    if (q.tag !== 'bullet') dust(s, q.p, q.age, 0.54, I.STEEL, 8 + i, 1.8, 6);
  }
}
function fissures(s, a, t, k, l, scale = 1) {
  if (!ok(a) || k < 0.05) return;
  const beat = Math.floor(t * 14);
  for (let i = 0; i < s.count(6, 2) && s.left; i++) {
    const y = noise(i + 32) * 2 - 1,
      p = i % 2 ? 1 : -1,
      b = s.at(a, p * (0.17 + 0.43 * noise(i + 4)) * scale, y * scale * 0.67, 0.18 * sn(i * 4.1));
    const m = s.mix(b, a, 0.46);
    m.y += 0.14 * (noise(beat + i) - 0.52);
    mark(s, a, m, i % 2 ? I.VOID : l, k * 1.74, 0.055, I.RIFT, 0.49, i);
    mark(s, m, b, I.BLUE, k * 1.39, 0.047, I.SHINE);
    if (!s.low && i % 2 === 0) {
      const end = s.at(m, -p * 0.078, 0.24 * scale, 0.21);
      mark(s, m, end, I.MOON, k * 0.94, 0.036, I.THREAD);
    }
  }
}
function voidFlight(s, c, d, e, n) {
  const cut = d.parts?.spells?.lit;
  if (cut && !cut.done && Number.isFinite(cut.ang)) {
    const T = cut.T,
      t = cut.t,
      k = ramp(t, 0, 0.038) * (1 - ramp(t, T.contact, T.beam));
    s.face(cut.ang);
    const o = s.pt(cut.ox, 1.084, cut.oz),
      len = min(24, T.len);
    // Step fractures across the negative space between the two real hit edges.
    const count = s.count(7, 3);
    for (let j = 0; j < count && s.left; j++) {
      const f = (j + 0.28) / count,
        a = f * len;
      const dir = j % 2 ? 1 : -1,
        r = T.w * 0.43;
      const at = s.at(o, -dir * r * 0.47, 0.19 * sn(j * 3 + t * 4), a);
      const crack = s.at(at, dir * r * (1.04 + 0.27 * noise(j + 2)), 0.74 * cs(j * 7.1), 0.87 + 0.86 * noise(j));
      const flicker = k * (0.57 + 0.43 * cs(j * 3.21 - t * 16)) * ramp(t - f * 0.077, -0.02, 0.05);
      if (flicker < 0.04) continue;
      const center = s.mix(at, crack, 0.48);
      const spur = s.at(center, -dir * 0.34, 0.31 + 0.32 * noise(j + 3), 0.58);
      s.fork(at, crack, j % 3 ? I.VOID : I.BLUE, 0.108, 2.14 * flicker, s.count(3, 2), 0.28, 14 + j, I.SHINE);
      mark(s, center, spur, I.PEARL, 1.93 * flicker, 0.079, I.CONTACT, 0.14);
      if (j % 2 && s.left) mark(s, spur, s.at(spur, -dir * 0.38, 0.14, 0.22), I.VOID, flicker * 1.56, 0.065, I.RIFT);
    }
  }
  for (const q of e.lens.list) {
    if (!q.live || q.name !== 'spark' || !s.left) continue;
    const k = 1 - ramp(q.age, 0.058, 0.43);
    fissures(s, q.p, q.age, k, I.PEARL, 0.39 + 1.11 * ramp(q.age, 0, 0.178));
    star(s, q.p, I.PEARL, k * 1.9, 0.123, 0.49);
  }
}
function ashFlight(s, c, d, e, n) {
  for (const q of d.fx?.crescents ?? vacant) {
    if (!q.alive || q.done || !s.left) continue;
    const main = n === 'ashCrescent',
      fire = n === 'emberFan',
      span = q.half ?? 1;
    const p = s.pt(q.x, 0.66, q.z);
    s.axis(q.dx, q.dz);
    const f = ramp(q.age, -0.024, 0.054);
    const front = s.at(p, 0, 0.037, main ? 0.24 : 0.14);
    if (s.left) s.dot(front, fire ? I.GOLD : I.IVORY, 0.102, f * 1.87, I.SHINE);
    for (let side = -1; side <= 1; side += 2) {
      // Preserve the true width of the wave with two thin, bevelled and broken tips.
      const b = s.at(p, side * span * 0.57, 0.107 * side, 0.076),
        a = s.at(p, side * span * 0.964, 0.244 * side, -0.234);
      mark(s, front, b, fire ? I.GOLD : I.IVORY, f * 1.88, 0.071, I.EDGE, 0.79);
      mark(s, b, a, fire ? I.FIRE : I.MOON, f * 1.69, 0.061, I.SHINE);
      if (!s.low) {
        const v = (q.age * 6.71 + side * 0.341 + 1) % 1,
          k = s.at(p, side * span * (0.21 + 0.56 * v), 0.081 * side, -0.104 - 0.29 * v);
        mark(s, k, s.at(k, side * 0.043, 0.021, -0.47), fire ? I.FIRE : I.IRON, bell(v) * 1.57, 0.056, I.CHIP);
      }
    }
  }
  if (/zigzag|burningCross|flitLotus|heavenFall/.test(n)) {
    const p = c.pose;
    for (let i = 0; i < min(14, c.n) && s.left; i += s.low ? 2 : 1) {
      const q = c.past[i],
        a = i ? c.past[i - 1].base : p.base,
        t = s.now - q.at;
      if (q.move !== n || t > 0.38 || q.base.distanceToSquared(a) > 4.9) break;
      if (q.base.distanceToSquared(a) < 0.002) continue;
      const u = 1 - t / 0.381;
      // The wick is on the floor beneath the moving heel on the same tick.
      const g = s.flat(a, 0, 0.069);
      mark(s, g, s.flat(q.base, 0, 0.057), I.FIRE, u * 1.68, 0.083, I.FLAME, 0.51);
      if (i % 2 === 0) mark(s, g, s.off(g, 0.034, 0.068 + 0.19 * u * noise(i), 0.044), I.GOLD, u * 1.27, 0.05, I.CHIP);
    }
  }
}
function celestial(s, c, d, e, n, ring) {
  if (ring) beamInk(s, c, d, e, 'ring', n);
  for (const q of d.fx?.shots ?? vacant) {
    if (!q.alive || (q.done && !q.returned) || !s.left || !ok(q)) continue;
    const stone = q.kind === 'stone',
      hanging = q.phase === 'hang',
      color = q.returned ? I.STEEL : ring ? I.GOLD : I.VOID;
    const k = hanging ? 0.67 : 1.73;
    s.dot(q, color, stone ? 0.131 : 0.102, k, I.BEAD);
    // (q.held: it lies on the hero's sword and flies nowhere, combat/shotcut)
    if (!hanging && !q.held && Number.isFinite(q.dx + q.dz)) {
      s.axis(q.dx, q.dz);
      const rise = Number.isFinite(q.yTo + q.y0) ? (q.yTo - q.y0) / max(0.5, q.yLen ?? 1) : 0;
      const L = min(q.path ?? 0.76, stone ? 0.65 : 0.96);
      mark(s, q, s.at(q, 0, -rise * L, -L), q.returned ? I.IVORY : ring ? I.BLUE : I.MOON, 1.64, 0.067, I.SHINE, 0.14);
    }
  }
  for (const q of d.fx?.strikes ?? vacant) {
    if (!q.alive || !s.left) continue;
    const k = ramp(q.t / max(0.02, q.at), 0.12, 1);
    if (k < 0.1) continue;
    const a = s.pt(q.x, 0.123, q.z);
    mark(s, a, s.off(a, 0.039, 0.43 * k), ring ? I.GOLD : I.VOID, k * 1.41, 0.068, I.SHINE);
  }
  for (const x of e.shards.list) {
    if (!x.live || !s.left || x.age > 0.58 || x.tag === 'ink') continue;
    const k = 1 - ramp(x.age, 0.037, 0.19);
    if (k > 0.12) {
      const g = s.off(x.p, 0.109, 1.97 * k + 0.54);
      s.fork(g, x.p, ring ? I.GOLD : I.PEARL, 0.058, 1.96 * k, s.count(5, 2), 0.146, x.id || 23);
    }
    shards(s, x.p, x.age, 0.36, ring ? I.GOLD : I.BLUE, x.id || 37, 5, 1.07, 1.86, 2.6);
  }
  if (ring) {
    for (const x of e.lightning.list)
      if (x.live && x.age < 0.18 && s.left)
        s.fork(x.p, x.to, I.BLUE, 0.048, 1.62 * (1 - x.age / 0.18), s.count(5, 2), 0.134, 19);
    const q = e.lens.latest();
    if (q.live && q.name === 'orb' && s.left) star(s, q.p, I.GOLD, 1.67, 0.147, 0.46);
  } else {
    for (const q of d.fx?.crescents ?? vacant) {
      if (!q.alive || q.done || !s.left) continue;
      s.axis(q.dx, q.dz);
      const a = s.pt(q.x, 0.37, q.z);
      for (let i = -1; i <= 1; i++) {
        const p = s.at(a, i * 0.44, 0.063 * cs(i), -0.172 * mag(i));
        mark(s, p, s.at(p, 0.035, 0.073, -0.58), i ? I.BLUE : I.PEARL, 1.46, 0.064, I.RIFT);
      }
    }
    const bolt = e.bolts.latest();
    if (bolt.live && bolt.name === 'crownFall') {
      const f = 1 - ramp(bolt.age, 0.031, 0.32);
      if (f > 0.05) s.fork(bolt.p, bolt.to, I.MOON, 0.064, f * 1.83, s.count(6, 3), 0.241, 16);
      shards(s, bolt.to, bolt.age, 0.394, I.VOID, 13, 6, 1.48, 1.1, 1.37);
    }
  }
}
function flight(s, c, d, e, key, h, l, shade) {
  const kind = cueTable[key][0],
    n = cueTable[key][3];
  if (s.id === 'fox' && (/^paper/.test(n) || /^(twinFall|allAtOnce|kiteString|foxRing|twinPearl)$/.test(n))) {
    for (const copy of d.clones?.list ?? vacant) {
      const group = d.clones;
      if (!copy.alive || !s.left) continue;
      const twin = copy.state === 'twin' && n === 'twinPearl';
      if (!twin && (copy.state !== 'pack' || copy.pack?.attack !== n)) continue;
      const t = group.clock - copy.impact,
        u = sat(1 + t / max(0.05, copy.W));
      const slam = n === 'paperSlam',
        cross = n === 'paperCross' || copy.blow === 'cross';
      s.face(copy.yaw);
      const p = twin
        ? group.cinematicPearl(copy, s.pt())
        : s.pt().copy(slam ? group._palmOf(copy) : group._tipOf(copy));
      const gain = ramp(u, 0.18, 0.83) * (1 - ramp(t, 0.036, 0.19));
      star(s, p, I.PEARL, gain * 1.91, 0.108, cross ? 0.21 : -0.81);
      if (t > -0.16 && t < 0.16) {
        const b = s.at(p, cross ? -0.34 : 0.094, slam ? 0.29 : cross ? 0.04 : 0.19, -0.38);
        mark(s, p, b, I.JADE, gain * 1.52, 0.071, I.EDGE);
      }
      if (t >= 0 && t < 0.36) {
        if (slam) vein(s, p, t, 1.18, I.MOON, 22, 0.31, 3);
        shards(s, p, t, 0.32, I.PEARL, 11, 5, 0.78, 0.86, 1.51, 0, I.EDGE);
      }
    }
    if (kind === 'arts') return true;
  }
  if (kind === 'arts') {
    if (
      key === 'starless-glassRain' ||
      key === 'cinderwood-tailBat' ||
      key === 'ring-tileKick' ||
      key === 'ring-ringBreaker'
    ) {
      debrisFlight(s, e, key, h, l);
      return true;
    }
    if (key === 'foundry-vespers') return true;
    s.fine = true;
  }
  if (kind !== 'cast') return false;
  const id = s.id;
  if (id === 'cinderwood') return dragonFlight(s, c, d, e, n);
  if (id === 'interchange') {
    roadInk(s, c, d, e, n);
    return true;
  }
  if (id === 'ash') {
    ashFlight(s, c, d, e, n);
    if (/ashCrescent|emberFan|qiStorm|burningCross|zigzag|flitLotus/.test(n)) return true;
  } else if (id === 'ring' || id === 'starless') {
    celestial(s, c, d, e, n, id === 'ring');
    if (n === 'starlessNight') {
      s.fine = true;
      return false;
    }
    return true;
  } else if (id === 'city') {
    if (/Glare|stare|Avenue/.test(n)) {
      beamInk(s, c, d, e, id, n);
      return true;
    }
  } else if (id === 'foundry') {
    beamInk(s, c, d, e, id, n);
    for (const q of d.fx?._arsenalState?.flights ?? vacant) {
      if (!q.alive || (q.kind === 'missile' && !q.launched) || !s.left) continue;
      const v = Math.hypot(q.vx, q.vy, q.vz),
        t = min(q.t, 1.12 / max(0.1, v));
      const a = s.pt(q.x, q.y, q.z),
        b = s.off(a, -t * q.vx, -t * q.vy, -t * q.vz);
      mark(s, a, b, q.kind === 'shell' ? I.IRON : I.SAINT, 1.98, 0.082, I.SHINE, 0.14);
      s.dot(a, I.GLARE, 0.109, 1.87, I.BEAD);
    }
    for (const q of e.shards.list) if (q.live && s.left) shards(s, q.p, q.age, 0.34, I.IRON, 9, 5, 0.97, 0.94, 1.6);
    return true;
  } else if (id === 'veil') {
    voidFlight(s, c, d, e, n);
    if (/Null|Spark/.test(n)) return true;
  } else if (id === 'fox') {
    const pearl = d.pearl;
    if (pearl?.flying && !pearl.quiet) {
      for (let i = 0; i < pearl.n && s.left; i++) {
        const q = pearl.shots[i];
        if (!q.live) continue;
        star(s, q, I.PEARL, 1.51, 0.114, s.now * 0.64);
        const dx = q.tx - q.x0,
          dz = q.tz - q.z0;
        if (Number.isFinite(dx + dz)) {
          s.axis(dx, dz);
          const v = sat(q.t / q.T);
          mark(s, q, s.at(q, 0, 0.24 * (v - 0.5), -0.5), I.JADE, 1.47, 0.064, I.THREAD);
        }
      }
    }
    for (const q of e.shards.list) if (q.live && s.left) shards(s, q.p, q.age, 0.32, I.PEARL, 39, 5, 0.84, 1.43, 1.78);
    return true;
  } else if (id === 'grove' && n !== 'lightless') {
    for (const q of e.shards.list) {
      if (!q.live || !s.left || q.tag === 'ink') continue;
      const f = q.age;
      if (q.p.distanceToSquared(q.to) > 0.12 && f < 0.24) {
        const v = ramp(f, 0, 0.124);
        const b = s.mix(q.p, q.to, v);
        mark(s, b, s.mix(q.p, q.to, max(0, v - 0.51)), I.IVORY, 1.83 * (1 - ramp(f, 0.092, 0.24)), 0.055, I.SHINE);
        if (f < 0.115) star(s, b, I.JADE, 1.4, 0.099, 0.23);
      }
    }
  }
  s.fine = n !== 'lightless';
  return false;
}

// Charge, release, then residual heat. The carrier can outlive the caster's pose.
function spell(s, c, d, e, key, h, l, shade) {
  const n = cueTable[key][3],
    id = s.id,
    p = c.pose,
    t = c.after,
    j = c.i * 37 + n.length * 11;
  if (!ok(p.base) || !Number.isFinite(t) || c.aborted) return;
  const load = c.form ? ramp(c.u, 0.043, 0.88) : 0,
    fire = tempo(t, -0.19, -0.026, 0.032, 0.163);
  const u = max(load * 0.87, fire),
    hand = c.i % 2 ? 'off' : 'hand',
    a = p[hand];
  const landed = c.hasPin && t >= 0;
  if (id === 'cinderwood') {
    dragonCast(s, c, d, e, n, p, t, u);
    return;
  }
  if (id === 'interchange') {
    const rig = d.h?.cannonVisual,
      hit = e.bolts.latest();
    if (n === 'cannon' && rig?.active && ok(rig.tip) && ok(rig.axis)) {
      const tip = rig.tip,
        ax = rig.axis,
        prime = d.move?.stage === 'raise' ? sat(d.move.st / max(0.02, d.move.def.raise)) : u;
      const b = s.off(tip, -ax.x * 0.28, -ax.y * 0.28, -ax.z * 0.28);
      mark(s, b, tip, I.IRON, prime * 1.8, 0.063, I.THREAD, 0.53);
      star(s, tip, I.GOLD, prime * 1.77, 0.137, 0.27);
    } else {
      const tip = ok(p.tip) ? p.tip : p.hand;
      star(s, tip, I.GOLD, u * 1.53, 0.108, -0.17);
      if (n === 'convoy') for (let i = 0; i < 2; i++) dust(s, i ? p.inner : p.second, t, 0.47, I.IRON, j + i, 1.4, 5);
    }
    if (hit.live && hit.name === 'muzzle') {
      const a = hit.p,
        b = hit.to,
        r = hit.age,
        flame = 1 - ramp(r, 0.017, 0.114);
      s.axis(b.x - a.x, b.z - a.z);
      const axis = s.mix(a, b, min(1, 0.89 / max(0.01, b.distanceTo(a))));
      star(s, a, I.GLARE, 2.5 * flame, 0.203, 0.43);
      mark(s, a, axis, I.GOLD, 2.38 * flame, 0.116, I.SHINE, 0.071);
      shards(s, a, r, 0.31, I.IRON, 35, 8, 1.03, 0.93, 0.66);
    }
  } else if (id === 'ash') {
    const storm = /qiStorm|emberFan|ashCrescent/.test(n),
      petal = /lotus|petals|flitLotus/.test(n);
    const heel = n === 'heavenFall',
      part = heel ? 'foot' : 'tip',
      pt = p[part];
    if (!pt) return;
    flow(s, c, part, storm ? I.IVORY : h, 0.122, fire * 1.97, 0.065, storm ? I.EDGE : I.FLAME);
    star(s, pt, n === 'qiStorm' ? I.MOON : I.GOLD, u * 1.73, 0.106, heel ? -0.91 : 0.32);
    if (storm || n === 'needles') {
      if (u > 0.04)
        for (let i = 0; i < s.count(4, 1); i++) {
          const v = (s.now * 1.92 + 0.417 * i) % 1;
          const point = s.polar(pt, i * 2.41, 0.39 * (1 - v), 0.37 * (1 - v) * sn(i * 7 + v));
          mark(s, point, s.mix(point, pt, 0.39), h, u * bell(v) * 1.59, 0.053, I.FLAME);
        }
    } else if (petal) {
      if (landed && t < 0.46) {
        const pin = c.pin.tip;
        for (let i = 0; i < s.count(5, 2); i++) {
          const v = ramp(t, 0.013 * i, 0.46),
            b = s.polar(pin, i * 2.4 + v * 0.27, 0.63 * v, v * (0.39 - 0.64 * v));
          mark(s, b, s.at(b, 0.07, 0.075 * cs(i + v * 8), 0.092), i % 2 ? h : I.IVORY, bell(v) * 1.43, 0.059, I.CHIP);
        }
      }
    } else if (landed) {
      if (heel) vein(s, c.pin.foot, t, 1.87, h, j, 0.44, 4);
      shards(s, c.pin[part], t, 0.31, h, j, 6, 0.94, 0.85, 1.26, 0, I.FLAME);
    }
  } else if (id === 'city') {
    const hit = n === 'meteor' || n === 'monument';
    const optic = hit ? p.hand : p.head;
    if (hit) {
      flow(s, c, 'hand', I.STEEL, 0.109, fire * 1.86, 0.086, I.CHIP);
      if (landed) {
        const b = c.pin.hand;
        shards(s, b, t, 0.51, I.IRON, 26, 7, 1.68, 1.28, 1.76);
        dust(s, b, t, 0.67, I.STEEL, 16, 1.83, 6);
      }
    }
    star(s, optic, hit ? l : h, u * 1.76, hit ? 0.154 : 0.113, 0.084);
    // No additive side rails on Scorched Avenue.
    if (!hit && load > 0.1 && n !== 'scorchedAvenue') {
      const v = 1 - load;
      for (let i = -1; i <= 1; i += 2) {
        const b = s.at(optic, i * (0.089 + 0.22 * v), 0.019);
        mark(s, b, s.at(b, 0.128 * i, 0.016), l, load * 1.34, 0.038, I.SHINE);
      }
    }
  } else if (id === 'foundry') {
    const gun = /kyrie|prostration|crucible|aspergill|requiem/.test(n);
    const tip = gun ? (d.partPoint?.(c.i % 2 ? 'gunL' : 'gunR', s.pt()) ?? p.tip) : n === 'diesIrae' ? p.spine : a;
    star(s, tip, gun ? I.GLARE : I.GOLD, u * 1.8, gun ? 0.117 : 0.152, gun ? 0.033 : 0.49);
    if (gun) {
      // Use nozzle events, never draw a second guessed aiming beam.
      for (const f of e.nozzles.list) {
        if (!f.live || !s.left || f.name !== n) continue;
        const end = s.off(f.p, 0.29 * f.vx, 0.29 * f.vy, 0.29 * f.vz);
        mark(s, f.p, end, I.GLARE, 1.63 * f.a, 0.066, I.RAY, 0.12);
      }
      if (landed) shards(s, c.i % 2 ? c.pin.off : c.pin.hand, t, 0.27, I.IRON, j, 6, 0.67, 0.58, 1.06);
    } else if (n === 'anathema' || n === 'thurible' || n === 'passingBell') {
      flow(s, c, 'tip', I.SAINT, 0.121, fire * 1.86, 0.079, I.CHIP);
      if (landed) shards(s, c.pin.tip, t, 0.41, h, j, 9, 1.47, 1.23, 2.03);
    } else {
      const v = n === 'verdict' ? 0.64 : 1;
      pollen(s, tip, s.now * 0.96, u * v, 8, 1.14, I.SAINT, I.GLARE, n === 'diesIrae');
      if (landed && n !== 'verdict') dust(s, c.pin.base, t, 0.47, I.STEEL, j, 1.86, 6);
    }
  } else if (id === 'ring') {
    const heel = /Heel|skyHammer|heavenfall/.test(n),
      ray = /Tide|tideSweep/.test(n);
    const joint = heel ? 'foot' : n === 'skyLantern' ? 'spine' : hand;
    const tip = ray ? s.mix(p.hand, p.off, 0.43) : p[joint];
    star(s, tip, I.IVORY, 1.86 * u, ray ? 0.124 : 0.113, 0.34);
    if (!ray) flow(s, c, joint, h, 0.117, fire * 1.74, 0.069, I.SHINE);
    if (load > 0.1 && n !== 'heavenfall')
      for (let i = 0; i < s.count(ray ? 5 : 3, 1); i++) {
        const v = (s.now * 1.57 + noise(i + 17)) % 1;
        const b = s.polar(tip, 2.41 * i, 0.48 * (1 - v), 0.36 * (1 - v) * sn(i * 7.1));
        mark(s, b, s.mix(b, tip, 0.49), i % 2 ? h : I.BLUE, load * bell(v) * 1.37, 0.045, I.SHINE);
      }
    if (landed && heel) {
      const b = c.pin.foot;
      vein(s, b, t, 1.62, I.GOLD, j, 0.43, 4);
      shards(s, b, t, 0.38, I.BLUE, j, 6, 1.19, 1.28, 1.97);
    }
  } else if (id === 'veil') {
    const nullBeam = /Null/.test(n),
      spark = /Spark/.test(n);
    const b = nullBeam ? s.mix(p.hand, p.off, 0.5) : a;
    const f = max(load * 0.77, fire);
    if (f > 0.05) fissures(s, b, s.now, f, I.PEARL, nullBeam ? 0.85 : 0.54);
    star(s, b, I.MOON, u * 1.94, 0.126, 0.68);
    if (!nullBeam && !spark) {
      flow(s, c, hand, n === 'azureYank' ? I.BLUE : I.VOID, 0.134, fire * 1.59, 0.068, I.THREAD);
      if (landed) shards(s, c.pin[hand], t, 0.316, h, j, 5, 0.87, 0.83, 1.47, 0, I.RIFT);
    }
  } else if (id === 'fox') {
    const fall = /twinFall|allAtOnce|burningBrush/.test(n),
      twin = n === 'twinPearl';
    if (fall) {
      flow(s, c, hand, h, 0.118, fire * 1.82, 0.061, I.THREAD);
      if (n === 'twinFall') flow(s, c, 'foot', l, 0.102, fire * 1.44, 0.05, I.SHINE);
    }
    for (let i = 0; i < (twin ? 2 : 1); i++) {
      const pc = i ? p.off : twin ? p.hand : fall ? a : (d.palmPoint?.(s.pt()) ?? a);
      star(s, pc, I.PEARL, 1.78 * u, n === 'greatPearl' ? 0.158 : 0.102, 0.64);
      if (!fall && load > 0.06)
        for (let j = 0; j < s.count(n === 'foxRing' ? 3 : 5, 1); j++) {
          const v = (s.now * 1.43 + 0.384 * j) % 1;
          const b = s.polar(pc, j * 2.4 + v * 0.84, (1 - v) * 0.53, (0.45 - v) * 0.41);
          mark(s, b, s.at(b, 0.061, 0.046, 0.087), j % 2 ? I.JADE : I.PEARL, bell(v) * load * 1.47, 0.047, I.EDGE);
        }
    }
    if (landed && fall) shards(s, c.pin[hand], t, 0.296, I.PEARL, j, 4, 0.71, 0.68, 1.07);
  } else if (id === 'code') {
    const low = n === 'diveWithin' || n === 'leaveFloor';
    const src = low ? p.foot : a;
    const qty = n === 'unwriting' ? 11 : n === 'thousandHands' ? 7 : 4;
    flow(s, c, low ? 'foot' : hand, h, 0.094, fire * 1.61, 0.064, I.DIGITS, 0.18);
    star(s, src, I.PEARL, 1.76 * u, 0.096, -0.39);
    if (u > 0.01)
      for (let i = 0; i < s.count(qty, 3); i++) {
        const v = (s.now * 2.18 + noise(i + 9)) % 1;
        const b = s.at(src, (i % 2 ? 1 : -1) * (0.058 + 0.051 * i), 0.37 - 0.69 * v, -0.17 * v);
        mark(
          s,
          b,
          s.off(b, 0, 0.076 + 0.135 * noise(j + i)),
          i % 4 ? I.CODE : I.JADE,
          bell(v) * 1.56 * u,
          0.054,
          I.DIGITS,
          0.138,
          i
        );
      }
    if (landed) shards(s, c.pin[low ? 'foot' : hand], t, 0.28, h, j, 6, 0.93, 0.87, 1.21, 0, I.DIGITS);
  } else if (id === 'grove') {
    if (n === 'lightless') {
      cleanDraw(s, c, d);
      return;
    }
    const late = n === 'lateRain',
      fast = n === 'oneBreath';
    const b = p.tip;
    star(s, b, I.IVORY, u * 1.72, 0.11, -0.24);
    flow(s, c, 'tip', h, fast ? 0.079 : 0.112, fire * 1.91, 0.061, I.SHINE);
    if (late && u > 0.06) {
      for (let i = 0; i < s.count(9, 3); i++) {
        const v = (s.now * 1.9 + noise(i + 11)) % 1;
        const a = s.at(p.spine, (noise(i + 5) - 0.5) * 2.52, 1.39 - v * 2.26, noise(i * 3) - 0.51);
        mark(
          s,
          a,
          s.at(a, 0.042, 0.24 + 0.23 * noise(i)),
          i % 3 ? I.MOON : I.JADE,
          u * bell(v) * 1.26,
          0.049,
          I.THREAD,
          0.063,
          i
        );
      }
    }
    if (landed && t < 0.46)
      for (let i = 0; i < s.count(fast ? 2 : 4, 2); i++)
        dropLeaf(s, s.at(c.pin.tip, (i - 1.33) * t, t * (0.43 - 1.37 * t), 0.34 * t), t / 0.46, i + j, 0.083);
  } else if (id === 'starless') {
    const b = n === 'chain' ? p.off : n === 'crownFall' ? p.tip : a;
    const collapse = n === 'voidPush' || n === 'pushOpening';
    star(s, b, I.PEARL, 1.67 * u, 0.114, 0.89);
    if (load > 0.05) {
      for (let i = 0; i < s.count(n === 'starlessNight' ? 10 : 5, 2); i++) {
        const v = (s.now * 1.43 + 0.297 * i) % 1;
        const point = s.polar(b, i * 2.4 + v * 0.46, (1 - v) * (collapse ? 0.81 : 0.55), (0.5 - v) * 0.93);
        mark(s, point, s.mix(point, b, 0.42), i % 2 ? I.BLUE : I.VOID, load * bell(v) * 1.66, 0.064, I.RIFT);
      }
    }
    if (collapse && landed) {
      shards(s, c.pin.hand, t, 0.31, I.BLUE, j, 9, 1.46, 0.68, 1.25, 0, I.RIFT);
      if (t < 0.31) dust(s, c.pin.hand, t, 0.31, I.STEEL, 37, 1.29, 5);
    }
  }
}

// Cinder Wyrm. Warmth moves through the anatomy to the real emission point.
// A mouth, a windward claw and a vent use three different trajectories.

export { flight, spell, beamInk, celestial, fissures };
