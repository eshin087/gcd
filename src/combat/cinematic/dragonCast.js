import * as I from './strokes.js';
import { rand as noise, tau as turn, gate as ramp, soft as ease, wave as bell, ok, max, min, sat } from './pen.js';
import { sn, cs, mag, pi, tempo, mark, star, shards, dust, vein, flow } from './brush.js';
import { dragonRush } from './technique.js';
import { pollen } from './metamorphosis.js';

const vacant = [];
function kindleAt(s, a, u, sz, seed) {
  if (u < 0.033 || !ok(a)) return;
  for (let i = 0; i < s.count(4, 2) && s.left; i++) {
    const v = (s.now * 2.13 + noise(i + seed)) % 1;
    const side = (i % 2 ? 1 : -1) * (0.035 + 0.071 * i) * sz;
    const p = s.at(a, side, 0.051 * sz, 0);
    const tip = s.at(p, 0.083 * sn(v * 5 + i) * sz, (0.17 + 0.47 * v) * sz, -0.049 * v);
    mark(
      s,
      p,
      tip,
      i % 2 ? I.FIRE : I.GOLD,
      u * bell(v) * 1.81,
      (0.081 + 0.035 * (1 - v)) * min(sz, 1.48),
      I.FLAME,
      0.12,
      i
    );
  }
}
function typhoon(s, c, d, p, u) {
  const v = c.act?.v;
  if (!v || v.mode === 'gone') return;
  const root = s.pt(v.x, 0.098, v.z),
    spin = v.spin || 0;
  const pull = sat(v.gather || 0),
    rising = v.mode === 'wait' ? 0 : sat(v.up ?? 1);
  if (v.mode === 'burst') {
    const a = v.t;
    star(s, s.off(root, 0, 0.42), I.IVORY, 2.41 * (1 - ramp(a, 0.016, 0.16)), 0.274, 0.51);
    vein(s, root, a, 3.8, I.FIRE, 39, 0.55, 6);
    shards(s, root, a, 0.69, I.GOLD, 16, 11, 3.69, 3.75, pi);
    dust(s, root, a, 0.62, I.IRON, 14, 3.2, 9);
    return;
  }
  const gain = max(u * 0.7, rising * 0.9);
  for (let j = 0; j < s.count(6, 2); j++) {
    const f = (s.now * 1.47 + j * 0.381) % 1,
      dir = spin * 0.63 + j * 2.39 + f * 1.5;
    const r = 0.27 + (1 - f) * (1.7 + 0.85 * noise(j));
    const a = s.polar(root, dir, r, 0.08 + 0.19 * f),
      b = s.polar(root, dir - 0.24, r + 0.33);
    mark(s, a, b, j % 3 ? I.IRON : I.FIRE, bell(f) * gain * 1.59, 0.078, I.GRAIN, 0.25);
  }
  if (rising < 0.03) return;
  const height = rising * (5.32 + pull * 0.84 + 0.27 * cs(spin)),
    count = s.count(12, 6);
  for (let j = 0; j < s.count(2, 1); j++) {
    let from = root;
    for (let i = 0; i <= count && s.left; i++) {
      const f = i / count,
        dir = spin + j * pi - 7.26 * f;
      const radius = (0.24 + 0.54 * sn(pi * f) + 1.69 * f * f) * (0.92 - 0.52 * pull) * rising;
      const b = s.polar(root, dir, radius, height * f);
      const k = (0.45 + 0.55 * sn(pi * f)) * (0.89 + 0.26 * cs(spin + f * 12 + j * 4));
      if (i > 0)
        mark(
          s,
          b,
          from,
          j ? I.FIRE : i % 4 ? I.GOLD : I.IVORY,
          k * rising * 2.21,
          0.109 + 0.025 * sn(f * 11 + j),
          j ? I.FLAME : I.SHINE,
          0.62,
          i
        );
      from = b;
    }
  }
  if (s.left) star(s, s.off(root, 0, 0.37), I.GOLD, rising + pull, 0.147, 0.3);
}
function dragonCast(s, c, d, e, n, p, t, u) {
  const hot = max(u, tempo(t, -0.57, -0.073, 0.042, 0.197)),
    j = c.i * 29 + 17;
  if (n === 'stomp' || n === 'skyHunt') {
    dragonRush(s, c, d, e, n === 'stomp' ? 'leap' : 'diveBomb', p, t);
    if (n === 'stomp' && c.hasPin && t >= 0)
      for (let i = 0; i < 2; i++) dust(s, i ? c.pin.second : c.pin.inner, t - 0.072, 0.39, I.STEEL, 21 + i, 1.37, 6);
    return;
  }
  if (n === 'firestorm') {
    typhoon(s, c, d, p, hot);
    return;
  }
  const nova = n === 'nova',
    big = n === 'cataclysm' || n === 'skyCataclysm';
  if (nova || big) {
    const q = e.shards.latest(),
      strike = e.notes.latest();
    const b =
      q.live && q.name === 'nova' ? q : strike.live && strike.move === n && strike.name === 'wingSlam' ? strike : null;
    const radius = nova ? 2.53 : 1.88;
    const focus = nova ? s.mix(p.spine, p.tip, 0.21) : p.spine;
    const build = c.form ? ramp(c.u, 0.07, 0.92) : 0;
    if (build > 0.03) {
      for (let i = 0; i < s.count(nova ? 13 : 8, 4); i++) {
        const v = (s.now * (0.66 + build * 0.72) + noise(11 + i * 3)) % 1;
        const a = i * 2.39 + v * 0.58,
          r = radius * (1 - v) ** 1.65;
        const pc = s.polar(focus, a, r, (noise(i + 18) - 0.38) * r * 1.56);
        const base = s.polar(focus, a - 0.039, r + 0.14, (noise(i + 18) - 0.38) * (r + 0.14) * 1.56);
        mark(s, pc, base, i % 3 ? I.FIRE : I.GOLD, bell(v) * build * 1.93, 0.073, I.FLAME);
      }
      star(s, focus, I.IVORY, build * (1.34 + 0.39 * sn(s.now * 16)), 0.123 + build * 0.132, 0.24);
      if (nova) kindleAt(s, focus, build, 1.8, 34);
    }
    const a = b?.age ?? t;
    if (a >= 0 && a < 0.83 && (b || c.hasPin)) {
      const g = b?.p ?? c.pin.base;
      star(s, s.off(g, 0, 0.29), I.GOLD, 2.34 * (1 - ramp(a, 0.026, 0.176)), 0.237, 0.29);
      vein(s, g, a, nova ? 4.62 : 2.43, I.FIRE, 22, 0.68, 5);
      shards(s, g, a, 0.676, I.GOLD, j, 11, radius * 1.7, 3.5, pi, 0.09);
      dust(s, g, a, 0.78, I.IRON, 7, radius * 1.29, 9);
    }
    return;
  }
  if (n === 'meteorRain') {
    // A shifting layer of ash above the horns. Each hot stone uses the hazard's own trajectory.
    for (let i = 0; i < s.count(11, 4); i++) {
      const a = s.at(
        p.head,
        (i - 5) * 0.57 + 0.29 * sn(s.now + i),
        0.94 + 0.59 * noise(i),
        -0.92 + 0.84 * noise(i + 9)
      );
      mark(
        s,
        a,
        s.at(a, 0.69, 0.07 * cs(i), 0.17),
        i % 4 === 1 ? I.FIRE : I.IRON,
        (0.63 + 0.36 * sn(i + s.now * 3)) * max(0.41, hot),
        0.173,
        I.MIST,
        0.43,
        i
      );
    }
    star(s, p.head, I.FIRE, u * 1.48, 0.178, 0.09);
    return;
  }
  if (n === 'eruptions' || n === 'flameWall') {
    const both = n === 'flameWall';
    for (let i = 0; i < (both ? 2 : 1); i++) {
      const part = both ? (i ? 'hand' : 'off') : p.hand.y <= p.off.y ? 'hand' : 'off';
      const hand = p[part];
      flow(s, c, part, I.FIRE, 0.14, hot * 1.43, 0.079, I.FLAME);
      kindleAt(s, hand, hot, 1.14, j + i);
      if (c.hasPin && t >= 0) {
        const start = s.flat(c.pin[part], 0, 0.074);
        star(s, start, I.GOLD, 2.07 * (1 - ramp(t, 0.028, 0.146)), 0.147, 0.47);
        shards(s, start, t, 0.412, I.FIRE, 17 + i, 7, 1.38, 1.62, 1.72);
        vein(s, start, t, 1.78, I.IRON, 21 + i, 0.48, 3);
      }
    }
    return;
  }
  const axis = d.rig?.pt?.headFwd,
    tip = p.tip;
  if (!ok(tip)) return;
  if (ok(axis)) s.axis(axis.x, axis.z);
  const throat = s.mix(p.head, tip, 0.54);
  if (n === 'drakelings') {
    pollen(s, throat, s.now * 0.77, hot, 9, 1.62, I.FIRE, I.GOLD, false);
    star(s, tip, I.GOLD, hot * 1.49, 0.16, 0.64);
    return;
  }
  const v = c.act?.kick ?? 0,
    k = max(hot * 0.71, v);
  mark(s, tip, throat, I.FIRE, 1.11 * k, 0.099, I.FLAME, 0.26, j);
  star(s, tip, I.GOLD, k * 1.83, 0.148, 0.28);
  if (n === 'fireLanes' || n === 'fireWheel') {
    // One continuous pour follows the closest active ground front. Never connect the jaws to every spoke.
    let lead = null,
      score = -2;
    for (const g of d.bullets?.tongues ?? vacant) {
      if (!g.on || g.attack !== n || g.t > 0.25) continue;
      const facing = g.sx * s.x + g.sz * s.z;
      if (facing > score) {
        score = facing;
        lead = g;
      }
    }
    if (lead && score > 0.09) {
      const q = lead,
        v = 1 - ramp(q.t, 0.064, 0.25),
        from = ok(axis) ? s.off(tip, 0.45 * axis.x, 0.45 * axis.y, 0.45 * axis.z) : s.at(tip, 0, -0.12, 0.39);
      const to = s.pt(q.x + q.sx * q.r0, 0.145, q.z + q.sz * q.r0);
      const control = s.mix(from, to, 0.38);
      control.y = from.y - 0.12;
      mark(s, tip, from, I.GOLD, 1.76 * v, 0.109, I.SHINE, 0.67);
      s.bend(from, control, to, I.FIRE, I.FLAME, 0.119, 1.87 * v, s.count(5, 2), 0.48, 0.49);
      kindleAt(s, to, v, 1.07, 4);
    }
  } else {
    const rise = n === 'emberRain';
    for (const b of d.bullets?.pool ?? vacant) {
      if (!b.alive || !b.launched || b.attack !== n || b.dud || b.deflected || b.t > 0.105 || !s.left) continue;
      const at = s.pt(b.x, b.y, b.z);
      if (tip.distanceToSquared(at) > 7.6) continue;
      const energy = 1 - ramp(b.t, 0.029, 0.104);
      mark(s, tip, at, I.FIRE, energy * 1.67, rise ? 0.09 : 0.065, I.FLAME, 0.49);
      if (rise) mark(s, s.mix(tip, at, 0.28), at, I.GOLD, energy * 1.55, 0.053, I.SHINE);
    }
  }
}
function dragonFlight(s, c, d, e, n) {
  const floor = e.feet.latest();
  if (n === 'drakelings') {
    for (const h of d.brood?.drakes ?? vacant) {
      if (!h.alive || !s.left) continue;
      const p = s.pt(h.x, h.y, h.z),
        flap = sn(s.now * 13 + h.x * 0.47),
        dive = /strike|dive|lunge/.test(h.state);
      s.axis(h.fx, h.fz);
      star(s, s.at(p, 0, 0.081, 0.172), I.GOLD, dive ? 1.87 : 1.33, 0.109, 0.21);
      for (let i = 0; i < 2; i++) {
        const edges = h.edges,
          side = i ? 1 : -1,
          k = i * 9;
        const real = h.phx && h.unfolded && edges;
        const a = real ? s.pt(edges[k], edges[k + 1], edges[k + 2]) : p;
        const b = real
          ? s.pt(edges[k + 3], edges[k + 4], edges[k + 5])
          : s.at(p, side * 0.46, 0.21 + 0.17 * flap, -0.079);
        const tip = real
          ? s.pt(edges[k + 6], edges[k + 7], edges[k + 8])
          : s.at(p, side * 0.87, 0.13 + 0.33 * flap, -0.34);
        mark(s, a, b, I.GOLD, 1.82, 0.09, I.SHINE, 0.76);
        mark(s, b, tip, I.FIRE, 1.8, 0.087, I.EDGE, 0.56);
        if (!s.low)
          for (let j = 0; j < 3 && s.left; j++) {
            const f = s.mix(b, tip, 0.33 * j);
            mark(s, f, s.at(f, 0.104 * side, -0.16, -0.22 - 0.11 * j), j === 1 ? I.GOLD : I.FIRE, 1.35, 0.065, I.FLAME);
          }
      }
      if (!s.low)
        for (let i = -1; i <= 1; i++)
          mark(
            s,
            p,
            s.at(p, 0.14 * i, 0.13 * flap, -(dive ? 1.07 : 0.67) + 0.15 * mag(i)),
            i ? I.FIRE : I.GOLD,
            1.58,
            0.064,
            I.FLAME
          );
    }
    return true;
  }
  if (/^(fireLanes|fireWheel|emberStorm|emberRain|fanVolley|cinderSpit)$/.test(n)) {
    const m = d.bullets;
    for (const b of m?.pool ?? vacant) {
      if (!b.alive || !b.launched || b.dud || !s.left || b.attack !== n) continue;
      const at = s.pt(b.x, b.y, b.z),
        dt = min(0.074, max(0, b.deflected ? b.defT : b.wait > 0 ? b.t - b.born : b.t));
      const from = s.off(at, -dt * b.vx, -dt * b.vy - 0.5 * (b.g || 0) * dt * dt, -dt * b.vz);
      if (n !== 'emberRain' && !b.deflected && b.drop > 0 && Number.isFinite(b.y0 + b.yH + b.yT))
        from.y = b.y0 + (b.yH - b.y0) * ease((b.t - b.yT - dt) / b.drop);
      if (b.deflected) {
        const h = d.rig.pt.head,
          dist = max(0.01, at.distanceTo(h));
        from.y = at.y - ((h.y - at.y) * dt * (b.returned ? m.K.returnSpeed : m.K.ricochet)) / dist;
      }
      s.dot(at, b.deflected ? I.IVORY : I.GOLD, 0.124, 1.88, I.BEAD);
      mark(s, at, from, b.deflected ? I.STEEL : I.FIRE, 1.91, 0.089, I.FLAME, 0.129);
      if (!s.low) mark(s, at, s.mix(at, from, 0.52), I.IVORY, 1.07, 0.046, I.SHINE);
    }
    for (const g of m?.tongues ?? vacant) {
      if (!g.on || g.attack !== n || !s.left || g.front - g.tail < 0.04) continue;
      const p = s.pt(g.x + g.sx * g.front, 0.117, g.z + g.sz * g.front);
      s.axis(g.sx, g.sz);
      const heat = ramp(g.r1 - g.front, 0, 1.28);
      mark(s, p, s.at(p, 0, 0.23, -min(1.12, g.front - g.tail)), I.FIRE, heat * 1.75, 0.091, I.FLAME);
      if (s.left)
        mark(s, p, s.at(p, 0.086, 0.42 + 0.139 * sn(g.t * 13 + g.seed), -0.23), I.GOLD, heat * 1.39, 0.064, I.FLAME);
    }
    return true;
  }
  if (n === 'meteorRain' || n === 'eruptions' || n === 'flameWall') {
    for (const q of d.hazards?.list ?? vacant) {
      if (!q.alive || q.attack !== n || !s.left) continue;
      const t = q.t - q.impact;
      if (q.kind === 'meteor' || q.kind === 'shell') {
        if (t < 0) {
          const u = sat(1 + t / max(0.01, q.fall));
          if (u <= 0) continue;
          const calc = v => {
            const f = v * (0.75 + 0.25 * v);
            return s.pt(
              q.ox + (q.x - q.ox) * f,
              q.oy * (1 - f) + (q.kind === 'meteor' ? q.lob * 4 * v * (1 - v) : 0),
              q.oz + (q.z - q.oz) * f
            );
          };
          const p = calc(u),
            b = calc(max(0, u - 0.102));
          mark(s, p, b, I.FIRE, 1.98, 0.128, I.FLAME, 0.17);
          star(s, p, I.GOLD, 1.52, 0.139, 0.69);
          if (!s.low) mark(s, s.off(p, 0.084, 0.15), s.off(b, 0.159, 0.2), I.IRON, 1.05, 0.053, I.CHIP);
        } else if (t < 0.64) {
          const a = s.pt(q.x, 0.092, q.z);
          star(s, a, I.GOLD, 2.05 * (1 - ramp(t, 0.044, 0.161)), 0.204, 0.46);
          vein(s, a, t, min(2.17, q.r), I.FIRE, 25, 0.56, 3);
          shards(s, a, t, 0.51, I.IRON, 12, 6, 1.43, 1.67, pi);
          dust(s, a, t, 0.63, I.STEEL, 11, 1.68, 5);
        }
      } else if (q.kind === 'line' || q.kind === 'pillar') {
        const line = q.kind === 'line',
          active = line ? q.n : 1;
        for (let j = active - 1; j >= 0 && s.left; j--) {
          const age = t - (line ? j * q.delay : 0);
          if (age < -0.124 || age > 0.55) continue;
          const p = line ? s.pt(q.ax + j * q.step * q.dx, 0.075, q.az + j * q.step * q.dz) : s.pt(q.x, 0.075, q.z);
          const front =
            line && j
              ? s.pt(q.ax + (j - 1) * q.step * q.dx, 0.065, q.az + (j - 1) * q.step * q.dz)
              : s.flat(c.hasPin ? c.pin.hand : c.pose.hand, 0, 0.066);
          if (age < 0.09 && front.distanceToSquared(p) < 29)
            mark(s, front, s.mix(front, p, ramp(age, -0.124, 0)), I.IRON, 1.23, 0.062, I.GRAIN, 0.37);
          if (age < 0) continue;
          const k = tempo(age, 0, 0.056, 0.12, 0.55);
          mark(s, p, s.off(p, 0.097, 1.64 * k, 0), I.FIRE, k * 1.81, 0.123, I.FLAME);
          kindleAt(s, p, k, 1.38, j);
          shards(s, p, age, 0.32, I.GOLD, j, 3, 0.62, 1.64, pi);
        }
      } else if (q.kind === 'wall' && q.f < q.dist && t > -0.32) {
        s.axis(q.dx, q.dz);
        const a = s.pt(q.x + q.dx * max(0, q.f), 0.081, q.z + q.dz * max(0, q.f));
        const end = min(q.len * 0.5, 8),
          growth = ramp(t, -0.32, 0.12),
          heat = growth * ramp(q.dist - q.f, 0, 1.17);
        for (let j = -4; j <= 4 && s.left; j++) {
          const b = s.at(a, j * end * 0.25 * growth);
          mark(
            s,
            b,
            s.at(b, 0.048, 0.048 + growth * (0.35 + 0.32 * sn(11 * t + j * 3)), -0.23),
            j % 2 ? I.GOLD : I.FIRE,
            1.57 * heat,
            0.085,
            I.FLAME,
            0.11
          );
        }
      }
    }
    return true;
  }
  s.fine = true;
  return false;
}

export { vacant, kindleAt, dragonCast, dragonFlight };
