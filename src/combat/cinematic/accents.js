import * as I from './strokes.js';
import { rand as noise, tau as turn, gate as ramp, soft as ease, wave as bell, ok, max, min, sat } from './pen.js';
import { sn, cs, pi, tempo, mark, star, shards, dust, vein, dropLeaf, flow } from './brush.js';
import { limb, arts } from './technique.js';
import { fissures, flight } from './element.js';
import { vacant } from './dragonCast.js';
import { signatureKeys, paintSignature } from './arenaInk.js';

const accents = {
  'cinderwood-cataclysm': ['cast', 'Ultimate', 'cinderwood', 'cataclysm'],
  'veil-lastNull': ['cast', 'Ultimate', 'veil', 'lastNull'],
  'grove-threeAutumns': ['cast', 'Ultimate', 'grove', 'threeAutumns'],
  'foundry-verdict': ['cast', 'Ultimate', 'foundry', 'verdict'],
  'code-unwriting': ['cast', 'Ultimate', 'code', 'unwriting'],
  'grove-lateRain': ['cast', 'Ultimate', 'grove', 'lateRain'],
  'cinderwood-firestorm': ['cast', 'Ultimate', 'cinderwood', 'firestorm'],
  'ring-thousandTide': ['cast', 'Ultimate', 'ring', 'thousandTide'],
  'interchange-cannon': ['cast', 'Signature', 'interchange', 'cannon'],
  'veil-violetNull': ['cast', 'Signature', 'veil', 'violetNull'],
  'foundry-crucible': ['cast', 'Signature', 'foundry', 'crucible'],
  'city-scorchedAvenue': ['cast', 'Spell', 'city', 'scorchedAvenue'],
  'ash-petals': ['cast', 'Spell', 'ash', 'petals'],
  'foundry-pentecost': ['cast', 'Spell', 'foundry', 'pentecost'],
  'code-leaveFloor': ['cast', 'Spell', 'code', 'leaveFloor'],
  'veil-wreckingKnot': ['cast', 'Spell', 'veil', 'wreckingKnot'],
  'cinderwood-meteorRain': ['cast', 'Spell', 'cinderwood', 'meteorRain'],
  'ash-zigzag': ['cast', 'Spell', 'ash', 'zigzag'],
  'cinderwood-flameWall': ['cast', 'Spell', 'cinderwood', 'flameWall'],
  'cinderwood-phase3': ['forms', 'Phase', 'cinderwood', 'phase3'],
  'city-phase3': ['forms', 'Phase', 'city', 'phase3'],
  finish: ['response', 'Execution', 'ash', 'finish'],
  'fx-death': ['forms', 'Defeat', 'ash', 'death'],
  'fx-lastcut': ['quick', 'Finisher', 'ash', 'lastcut'],
  'foundry-castOut': ['arts', 'Special', 'foundry', 'castOut'],
  'fx-ascClash': ['response', 'Response', 'ring', 'ascClash'],
  'fx-ascTide': ['response', 'Response', 'ring', 'ascTide'],
  'foundry-scourgeReel': ['arts', 'Conditional', 'foundry', 'scourgeReel'],
  'fx-ascTideHit': ['response', 'Response', 'ring', 'ascTideHit'],
  'fx-wokeFist': ['response', 'Response', 'code', 'wokeFist'],
  'world-median': ['response', 'Material', 'interchange', 'median'],
  'starless-glassRain': ['arts', 'Arena', 'starless', 'glassRain'],
  'fx-pd1': ['response', 'Dodge', 'ash', 'pd1'],
  'fx-pd2': ['response', 'Dodge', 'ash', 'pd2'],
  'fx-pd3': ['response', 'Dodge', 'ash', 'pd3'],
  'fx-pd5': ['response', 'Dodge', 'ash', 'pd5'],
};
function contactKey(s, k, layer) {
  const app = s.app,
    z = app.ink,
    c = app.course;
  if (!z.on) return k;
  const e = app.sig,
    life = e.life.latest(),
    hit = e.contacts.latest(),
    q = e.exit.latest();
  // Both lashes start in scourge. The reel exists only if the second throw
  // catches the player. Keep the cast visible even when both throws miss.
  if (s.id === 'foundry' && layer === app.extra.flight && z.uses('foundry-scourgeReel')) {
    const chain = e.beams.latest();
    if (c.name === 'scourge' || c.name === 'scourgeReel' || (chain.live && chain.tag === 'chain' && chain.age < 0.069))
      return 'foundry-scourgeReel';
  }
  let candidate = k;
  if (s.id === 'ash') {
    if (c.name === 'lotus') {
      if (s.p.alive === false || s.p.state === 'dead') candidate = 'fx-death';
      else if (q.live && q.name === 'ghost' && q.n < 7)
        candidate = q.n >= 5 ? 'fx-pd5' : q.n >= 3 ? 'fx-pd3' : q.n >= 2 ? 'fx-pd2' : 'fx-pd1';
    }
    if (hit.live && hit.move === 'fx-lastcut') z.cutAt = s.now;
    if (life.live && life.name === 'death' && z.cutAt !== undefined && s.now >= z.cutAt && s.now - z.cutAt < 3)
      candidate = 'fx-lastcut';
    if (hit.live && hit.move === 'execute') candidate = 'finish';
  } else if (s.id === 'ring') {
    if (c.name === 'heavenTide') candidate = 'fx-ascClash';
    if (c.name === 'risingTide') candidate = e.injury.latest().live ? 'fx-ascTideHit' : 'fx-ascTide';
  } else if (s.id === 'code' && c.name === 'leaveFloor') candidate = 'code-leaveFloor';
  else if (s.id === 'city' && c.name === 'noOneWatching') candidate = 'city-phase3';
  else if (s.id === 'cinderwood' && c.name === 'phase3') candidate = 'cinderwood-phase3';
  return accents[candidate] && z.uses(candidate) ? candidate : k;
}
function accent(s, c, d, e, k, part, tab) {
  if (s.app.ink.uses(k) && signatureKeys[k]) {
    const changed = paintSignature(s, c, d, e, k, part, tab);
    if (changed != null) return changed;
  }
  if (k === 'finish' || k === 'fx-death' || k === 'fx-lastcut' || k.startsWith('fx-pd'))
    return contactEdit(s, c, d, e, k, part, tab);
  if (k.startsWith('foundry-') || k === 'world-median' || k === 'interchange-cannon' || k === 'starless-glassRain')
    return metalEdit(s, c, d, e, k, part, tab);
  if (k.startsWith('veil-')) return nullEdit(s, c, d, e, k, part, tab);
  if (k.startsWith('grove-') || k.startsWith('ash-')) return groveEdit(s, c, d, e, k, part, tab);
  if (k.startsWith('cinderwood-')) return dragonEdit(s, c, d, e, k, part, tab);
  if (k.startsWith('code-') || k === 'fx-wokeFist') return codeEdit(s, c, d, e, k, part, tab);
  if (k.startsWith('city-')) return cityEdit(s, c, d, e, k, part, tab);
  return ringEdit(s, c, d, e, k, part, tab);
}
function traceLine(s, a, b, color, w, h, shape = I.RAY, tail = 0.77, end = 0.7) {
  if (s.left && h > 0.08 && ok(a) && ok(b)) s.line(a, b, color, shape, w, h, w * tail, h * end);
}

// Direction comes from the actual execution contact. Use gravity in world units.
// End each drop at the floor and let a close, dark stain cool there.
function incision(s, e) {
  const z = s.app.ink;
  for (let i = 0; i < e.contacts.n; i++) {
    const q = e.contacts.latest(i);
    if (!q.live || (q.name !== 'finish' && q.name !== 'hit')) continue;
    if (q.at !== z.scarAt) {
      z.scarAt = q.at;
      z.scar.copy(q.p);
      z.scar.y = max(0.64, z.scar.y);
      z.scarYaw = q.yaw;
    }
    break;
  }
  const a = z.scar,
    t = s.now - z.scarAt;
  if (t < 0 || t > 1.77) return;
  s.face(z.scarYaw);
  const wet = 1 - ramp(t, 0.44, 1.71);
  for (let i = 0; i < s.count(15, 6) && s.left; i++) {
    const r = noise(i + 81),
      v = t - r * r * 0.101;
    if (v < 0) continue;
    const up = 0.5 + 2.02 * noise(44 + i),
      cut = (up + Math.sqrt(up * up + 21 * max(0.01, a.y - 0.044))) / 10.5;
    const x = (noise(i + 53) - 0.34) * 1.94 + 0.48,
      z = 0.96 + 3.66 * r;
    const age = min(cut, v),
      l = age * (1 - 0.39 * age);
    const p = s.at(a, x * l, age * (up - 5.25 * age), z * l);
    const rad = 0.058 + 0.062 * (1 - r);
    if (v < cut) {
      const u = max(0, age - (0.035 + 0.095 * r) * (0.33 + 0.67 * (1 - age / cut))),
        m = u * (1 - 0.39 * u);
      const b = s.at(a, x * m, u * (up - 5.25 * u), z * m);
      mark(s, p, b, I.RED, 1.37 - 0.28 * age, rad, I.CHIP, 0.51, i + 1);
      if (i < 4 && s.left) s.dot(p, I.RED, rad * 1.18, 1.31, I.EDGE);
    } else {
      mark(s, p, s.at(p, x * 0.067, 0.003, z * 0.062), I.RED, wet * 0.83, rad * 1.17, I.GRAIN, 0.45, i + 9);
    }
  }
  if (t < 0.16) mark(s, a, s.at(a, 0.16, -0.11, 0.33), I.RED, 1.64 * (1 - t / 0.16), 0.134, I.EDGE);
}
function contactEdit(s, c, d, e, k, part, tab) {
  if (k === 'finish') {
    if (part === tab.hits) {
      incision(s, e);
      return true;
    }
    if (part === tab.actor || part === tab.responses) return true;
    return false;
  }
  if (k === 'fx-lastcut') {
    if (part === tab.phase) {
      const q = e.life.latest();
      if (q.live && q.name === 'death') {
        const t = q.age;
        // Leave only a failing edge at the wound, then lift spent cinders.
        for (let j = 0; j < s.count(12, 4); j++) {
          const v = (t - noise(j + 6) * 0.48) / 1.21;
          if (v < 0 || v > 1) continue;
          const a = s.off(
            q.p,
            (noise(j + 1) - 0.5) * (0.49 + 0.91 * v),
            0.36 + noise(j + 91) * 0.94 + v * (1 - 0.27 * v),
            0.26 * sn(j * 8 + v)
          );
          mark(
            s,
            a,
            s.off(a, 0.019, -0.1 * bell(v), 0),
            j % 4 ? I.IRON : I.IVORY,
            bell(v) * 1.64,
            0.063,
            I.GRAIN,
            0.31,
            j
          );
        }
      }
      return true;
    }
    return false;
  }
  // The gold wheel came from the opponent's signature layer on this counter,
  // independently of the player's streak. Keep just the live weapon edge.
  if (part === tab.signatures && c.name === 'lotus') {
    const h = tempo(c.after, -0.21, -0.045, 0.036, 0.162);
    flow(s, c, 'tip', I.IRON, 0.066, h * 1.46, 0.065, I.SHINE);
    if (h > 0.15) mark(s, c.pose.tip, s.mix(c.pose.tip, c.pose.hand, 0.37), I.GOLD, h * 1.32, 0.056, I.EDGE);
    return true;
  }
  return false;
}

function rail(s, d, e) {
  for (const q of d.fx?.flying ?? vacant) {
    if (!q.visualMove || !s.left) continue;
    const u = sat(q.t / q.T),
      jet = min(0.29, 0.067 / q.T);
    const a = d.fx._at(q, u, s.pt(), true),
      b = d.fx._at(q, max(0, u - jet), s.pt(), true);
    s.axis(a.x - b.x, a.z - b.z);
    traceLine(s, a, b, I.IRON, 0.154, 2.43, I.RAY, 0.24, 0.48);
    const mid = s.mix(a, b, 0.38);
    traceLine(s, a, mid, I.IVORY, 0.12, 2.28, I.SHINE, 0.44, 0.76);
    if (s.left) s.dot(a, I.GOLD, 0.174, 2.36, I.CONTACT);
    if (!s.low) {
      for (let side = -1; side <= 1; side += 2) {
        const out = s.at(mid, side * 0.154, 0);
        mark(s, out, b, I.IRON, 1.41, 0.064, I.THREAD);
      }
    }
  }
  for (let i = 0; i < 3 && s.left; i++) {
    const q = e.echoSparks.latest(i);
    if (!q.live || q.age > 0.33) break;
    s.axis(q.to.x - q.p.x, q.to.z - q.p.z);
    star(s, q.p, I.IVORY, 2.49 * (1 - ramp(q.age, 0.034, 0.136)), 0.228, 0.43);
    shards(s, q.p, q.age, 0.314, I.GOLD, 4 + 17 * i, 7, 1.69, 1.78, 1.24);
  }
}
function metalEdit(s, c, d, e, k, part, tab) {
  const p = c.pose,
    t = c.after;
  if (k === 'world-median') {
    if (part !== tab.world) return false;
    for (let i = 0; i < min(3, e.world.n) && s.left; i++) {
      const q = e.world.latest(i);
      if (!q.live || !q.located || q.age > 0.77) continue;
      const a = s.off(q.p, 0, 0.37),
        f = q.age;
      s.axis(q.vx || 0, q.vz || 1);
      vein(s, q.p, f, 1.12, I.STEEL, i + 8, 0.34, 3);
      for (let j = 0; j < s.count(7, 3) && s.left; j++) {
        const v = sat(f / (0.35 + 0.21 * noise(j + 4))),
          x = noise(j + 41) - 0.5;
        const tip = s.at(a, 0.31 * x + 1.74 * x * v, v * (1.42 - v * 1.98), v * (0.37 + noise(j)));
        mark(
          s,
          tip,
          s.off(tip, 0.13 * sn(v * 8 + j), -0.144, 0.11 * cs(j)),
          I.STEEL,
          (1 - v * v) * 1.38,
          0.113,
          I.CHIP
        );
      }
      dust(s, q.p, f, 0.633, I.STEEL, 41, 1.49, 4);
    }
    return true;
  }
  if (k === 'starless-glassRain') {
    if (part === tab.flight) {
      missileStone(s, d, false);
      return true;
    }
    if (part === tab.signatures) {
      const f = tempo(t, -0.87, -0.42, 0.33, 0.91);
      for (let i = 0; i < s.count(7, 3); i++) {
        const a = s.polar(p.hand, s.now * 6 + 2.39 * i, 0.43 + 0.21 * sn(s.now * 6 + i), 0.29 * cs(i));
        mark(s, a, s.mix(a, p.hand, 0.51), i % 3 ? I.VOID : I.MOON, f * 1.8, 0.069, I.RIFT);
      }
      return true;
    }
    return false;
  }
  if (k === 'interchange-cannon') {
    if (part === tab.flight) {
      rail(s, d, e);
      return true;
    }
    if (part === tab.signatures) {
      const q = e.bolts.latest(),
        rig = d.h?.cannonVisual;
      if (q.live && q.name === 'muzzle') {
        const a = q.p,
          b = q.to,
          v = q.age,
          g = 1 - ramp(v, 0.018, 0.152);
        s.axis(b.x - a.x, b.z - a.z);
        const tip = s.mix(a, b, min(0.71, 1.49 / max(0.1, a.distanceTo(b))));
        star(s, a, I.GOLD, 2.44 * g, 0.237, -0.22);
        mark(s, a, tip, I.IVORY, 2.41 * g, 0.179, I.RAY);
        for (let i = 0; i < s.count(8, 3); i++) {
          const y = (turn * i) / 8;
          const pt = s.at(s.mix(a, tip, 0.36 + 0.49 * noise(i)), 0.49 * sn(y), 0.49 * cs(y));
          mark(s, a, pt, i % 3 ? I.IRON : I.GOLD, g * 1.81, 0.084, I.EDGE);
        }
        shards(s, a, v, 0.284, I.STEEL, 31, 5, 0.91, 1.29, 1.46);
      } else if (rig?.active && ok(rig.tip)) star(s, rig.tip, I.IRON, c.u * 1.52, 0.143, -0.3);
      return true;
    }
    return false;
  }
  if (k === 'foundry-castOut') {
    if (part === tab.signatures) {
      const a = s.mix(p.hand, p.off, 0.5),
        h = tempo(t, -0.34, -0.055, 0.036, 0.19);
      for (const hand of [p.hand, p.off]) {
        star(s, hand, I.SAINT, 1.96 * h, 0.149, 0.49);
        traceLine(s, hand, a, I.IVORY, 0.081, 1.53 * h);
      }
      if (t >= 0 && t < 0.34) {
        const u = t / 0.34;
        for (let i = 0; i < s.count(8, 3); i++) {
          const f = (i - 3.5) / 3.5,
            w = s.at(a, f * (0.21 + 0.82 * u), sn(i * 5) * 0.17, 2.31 * u);
          mark(s, w, s.at(w, -0.31 * f, 0, -0.76 * (1 - u)), i % 3 ? I.IRON : I.IVORY, 2.17 * (1 - u), 0.084, I.RUSH);
        }
        dust(s, p.base, t, 0.34, I.IRON, 18, 1.82, 5);
      }
      return true;
    }
    return false;
  }
  if (k === 'foundry-scourgeReel') {
    if (part === tab.flight) {
      const q = e.beams.latest();
      if (q.live && q.tag === 'chain') {
        const a = q.p,
          b = q.to;
        const tight = sat(q.b),
          sag = (0.06 + 0.22 * (1 - tight)) * min(6, a.distanceTo(b));
        const m = s.off(s.mix(a, b, 0.5), 0, -2 * sag, 0);
        const v = (s.now * 2.52) % 1,
          f = c.name === 'scourgeReel' ? 1 - v : v;
        star(s, b, I.SAINT, 1.98, 0.161, -0.58);
        s.ribbon(
          a,
          m,
          b,
          f,
          sat(f + (c.name === 'scourgeReel' ? 0.24 : -0.24)),
          I.IVORY,
          I.THREAD,
          0.107,
          2.09,
          4,
          0.41,
          3
        );
      }
      return true;
    }
    if (part === tab.signatures) {
      if (c.name === 'scourgeReel') {
        star(s, p.hand, I.GOLD, 1.59 * tempo(t, -0.21, -0.033, 0.03, 0.21), 0.136, 0.36);
        flow(s, c, 'hand', I.IRON, 0.183, 1.72, 0.074, I.THREAD);
        dust(s, p.base, t + 0.13, 0.44, I.STEEL, 22, 1.71, 6);
      }
      return true;
    }
    return false;
  }
  const verdict = k === 'foundry-verdict',
    flame = k === 'foundry-pentecost';
  if (part === tab.flight) {
    if (flame) {
      const q = e.beams.latest();
      if (!q.live || q.tag !== 'flame') return true;
      const a = q.p,
        b = q.to,
        g = sat(q.b * 1.74);
      s.axis(b.x - a.x, b.z - a.z);
      star(s, a, I.SAINT, g * 1.97, 0.173, 0.24);
      // Fast, discrete slugs occupy the original continuous danger zone.
      traceLine(s, a, b, I.SAINT, 0.052, g * 0.85, I.THREAD, 0.34, 0.49);
      const n = s.count(3, 2);
      for (let i = 0; i < n && s.left; i++) {
        const u = (s.now * 2.97 + i / n) % 1,
          head = s.mix(a, b, u),
          tail = s.mix(a, b, max(0, u - 0.22));
        mark(s, head, tail, I.SAINT, g * 2.35, 0.153, I.RAY, 0.41);
        if (s.left) s.dot(head, I.IVORY, 0.137, 2.31 * g, I.SHINE);
        if (!s.low)
          for (let sign = -1; sign <= 1; sign += 2)
            mark(s, head, s.at(tail, sign * 0.153, 0.019), I.IRON, 1.32 * g, 0.062, I.EDGE);
      }
      return true;
    }
    const l = e.lens.latest();
    if (l.live && l.name === 'optic') {
      const a = l.p,
        b = l.to;
      traceLine(s, a, b, verdict ? I.IRON : I.RUBY, 0.046, 1.64 * l.a, I.RAY, 0.83, 0.89);
      star(s, b, I.SAINT, l.a * 1.88, 0.127, 0.72);
      star(s, a, I.GLARE, l.a * 1.42, 0.113, 0.36);
      if (verdict) {
        const r = l.b ? 0.42 : 1.24 - 0.69 * l.a;
        for (let i = 0; i < 4 && s.left; i++) {
          const f = pi * i * 0.5 + 0.37;
          mark(s, s.polar(b, f, r, 0.12), s.polar(b, f, 1.52 * r, 0.16), I.IVORY, l.a * 1.71, 0.086, I.SHINE);
        }
      }
    }
    for (const q of d.fx?._arsenalState?.flights ?? vacant) {
      if (!q.alive || !s.left || q.attack !== (verdict ? 'verdict' : 'crucible')) continue;
      const a = s.pt(q.x, q.y, q.z);
      if (q.kind === 'shell') {
        s.dot(a, I.IRON, 0.154, 1.39, I.CHIP);
        continue;
      }
      const b = s.pt(q.x0, q.y0, q.z0),
        len = a.distanceTo(b);
      if (len > 0.023) {
        const tail = s.mix(a, b, min(1, (verdict ? 2.14 : 1.71) / len));
        traceLine(s, a, tail, I.SAINT, verdict ? 0.176 : 0.089, 2.34, I.RAY, 0.17, 0.51);
        star(s, a, I.IVORY, 2.41, verdict ? 0.245 : 0.147, 0.36);
      }
    }
    if (l.live && (l.name === 'landed' || l.name === 'sever')) {
      const f = l.age,
        a = l.p;
      star(s, a, I.IVORY, (1 - ramp(f, 0.033, 0.156)) * 2.39, verdict ? 0.338 : 0.164, 0.38);
      shards(
        s,
        a,
        f,
        verdict ? 0.598 : 0.319,
        I.IRON,
        17,
        verdict ? 11 : 5,
        verdict ? 2.53 : 0.91,
        verdict ? 3.44 : 1,
        pi
      );
      if (verdict) {
        vein(s, a, f, 2.38, I.SAINT, 9, 0.62, 4);
        dust(s, a, f, 0.78, I.STEEL, 13, 2.67, 6);
      }
    }
    return true;
  }
  if (part === tab.signatures) {
    if (flame) star(s, p.hand, I.SAINT, tempo(t, -0.31, -0.031, 0.04, 0.16) * 1.51, 0.143, 0.42);
    return true;
  }
  return false;
}

function nullEdit(s, c, d, e, k, part, tab) {
  const z = d.parts?.spells,
    cut = z?.lit,
    big = k === 'veil-lastNull',
    knot = k === 'veil-wreckingKnot';
  if (part === tab.signatures) {
    if (knot) {
      const r = z?.rec;
      if (r?.kind === 'wreck' && r.live) {
        const p = s.pt(r.knot?.x ?? r.ax, 1.04, r.knot?.z ?? r.az);
        const g = r.knot ? 1 : ramp(c.u, 0.05, 0.87) * 0.57;
        star(s, p, I.BLUE, g * 2.24, 0.19, 0.37);
        for (let j = 0; j < s.count(7, 2); j++) {
          const t = (s.now * 1.84 + j * 0.214) % 1,
            a = j * 2.4 + t * 2.26;
          const q = s.polar(p, a, (1 - t) * 1.21, 0.65 * sn(a * 1.7) * (1 - t));
          mark(s, q, s.mix(q, p, 0.37), j % 2 ? I.JADE : I.VOID, g * 1.52 * bell(t), 0.067, I.RIFT);
        }
      }
    } else {
      const charge = tempo(c.after, -0.85, -0.22, -0.031, 0.091);
      const a = s.mix(c.pose.hand, c.pose.off, 0.5);
      if (charge > 0.07) {
        star(s, a, I.PEARL, 1.92 * charge, 0.212, 0.28);
        fissures(s, a, c.u, charge, I.VOID, big ? 1.53 : 1.03);
      }
    }
    return true;
  }
  if (part !== tab.flight) return false;
  if (knot) return true;
  if (!cut || cut.done || !Number.isFinite(cut.ang)) return true;
  const T = cut.T,
    t = cut.t,
    g = 1 - ramp(t, T.contact * 0.88, T.beam),
    a = s.pt(cut.ox, 1.14, cut.oz);
  s.face(cut.ang);
  const L = T.len,
    end = s.at(a, 0, 0, L);
  const px = s.p.position,
    range = max(0.65, min(L - 1, (px.x - a.x) * s.x + (px.z - a.z) * s.z));
  // Initial instantaneous contact is preserved. The dense head then races
  // through that channel, with the brightest fracture at the actual crossing.
  const x = min(L, range * ramp(t, -0.058, 0.047) + max(0, t - 0.047) * (big ? 39 : 55));
  const head = s.at(a, 0, 0, x),
    entry = s.at(a, 0, 0, max(0, x - (big ? 5.69 : 3.47)));
  traceLine(s, a, end, I.VOID, big ? 0.205 : 0.087, g * (big ? 2.36 : 1.31), I.RIFT, 0.88, 0.93);
  traceLine(s, head, entry, I.PEARL, big ? 0.276 : 0.219, g * 2.42, I.RAY, 0.19, 0.51);
  star(s, head, I.PEARL, g * 2.36, big ? 0.37 : 0.29, 0.37);
  const n = s.count(big ? 10 : 7, 3);
  for (let i = 0; i < n && s.left; i++) {
    const f = i / n,
      w = i % 2 ? 1 : -1,
      fi = (f + t * (big ? 1.62 : 1.96)) % 1;
    const reach = big ? min(24, range + 13) : min(11, x);
    const center = big ? fi * reach : x - fi * reach;
    const v = big ? 1 : 1 - fi,
      r = (big ? 0.56 : 0.73) * (0.59 + 0.4 * sn(i * 1.7 + t * 7)) * v;
    const p = s.at(a, w * r, 0.44 * cs(17 * fi) * v, center);
    const q = s.at(a, w * r * 0.31, -0.11 * sn(29 * fi) * v, max(0, center - 1.32));
    if (i % 2) s.fork(p, q, I.BLUE, 0.102, g * v * 2.34, s.count(3, 1), 0.24, 37 + i, I.SHINE);
    else mark(s, p, q, I.PEARL, g * v * 1.91, 0.093, I.EDGE, 0.14, i);
  }
  // Fracture spurs taper out at the true edges of the damaging strip.
  const b = s.at(a, 0, 0, range);
  for (let j = 0; j < s.count(4, 2) && s.left; j++) {
    const i = j % 2 ? 1 : -1,
      u = ramp(t, 0, 0.146),
      f = tempo(t, 0, 0.086, 0.265, T.beam);
    const x = s.at(b, T.w * 0.49 * i * u, 0.49 * sn(j * 5) * u, u * (j - 1.5) * 1.54);
    if (f > 0.05) s.fork(b, x, j % 3 ? I.VOID : I.BLUE, 0.093, 1.86 * f, 3, 0.28, 7 + j, I.RIFT);
  }
  return true;
}

function groveEdit(s, c, d, e, k, part, tab) {
  const p = c.pose,
    t = c.after;
  if (k === 'ash-petals') {
    // One moving silver edge for each of the ten cuts. Only accents shed sparks.
    if (part === tab.signatures) {
      const hot = tempo(t, -0.103, -0.027, 0.014, 0.114),
        last = c.i === 4 || c.i === 9;
      flow(s, c, 'tip', last ? I.GOLD : I.IVORY, 0.064, hot * 1.82, 0.064, I.EDGE);
      if (hot > 0.11) mark(s, p.tip, s.mix(p.tip, p.hand, 0.29), I.IRON, hot * 1.79, 0.061, I.SHINE);
      if (last && t >= 0 && c.hasPin) shards(s, c.pin.tip, t, 0.185, I.IRON, 11, 3, 0.69, 0.64, 0.87);
      return true;
    }
    if (part === tab.responses || part === tab.world || part === tab.flight) return true;
    return false;
  }
  if (k === 'ash-zigzag') {
    if (part === tab.flight) {
      // The historical burn is placed when the dash ends. Draw a responsive
      // heat trace over the distance actually covered before that event.
      const a = d.position;
      let x = s.flat(a, 0, 0.156);
      for (let i = 0; i < min(c.n, 19) && s.left; i += s.low ? 2 : 1) {
        const f = c.past[i],
          v = (s.now - f.at) / 0.48;
        if (v >= 1 || f.move !== 'zigzag' || x.distanceToSquared(f.base) > 38) break;
        const b = s.flat(f.base, 0, 0.155);
        if (b.distanceToSquared(x) > 0.0007) {
          traceLine(s, x, b, I.FIRE, 0.172, 2.25 * (1 - v * v), I.FLAME, 0.87, 0.89);
          const g = s.mix(x, b, 0.4);
          if (!s.low || i === 0)
            mark(
              s,
              g,
              s.off(g, 0.037, 0.53 * (1 - v) * (0.5 + 0.5 * noise(i + 11)), 0.054),
              I.GOLD,
              1.91 * (1 - v),
              0.124,
              I.FLAME
            );
        }
        x = b;
      }
      for (const l of d.moveFx?.lines ?? vacant) {
        if (!l.alive || l.attack !== 'zigzag' || !s.left) continue;
        const a = s.pt(l.ax, 0.138, l.az),
          b = s.pt(l.bx, 0.138, l.bz);
        traceLine(s, a, b, I.IRON, 0.071, (1 - ramp(l.age, l.life - 0.59, l.life)) * 1.36, I.THREAD);
      }
      return true;
    }
    if (part === tab.signatures) {
      const u = tempo(t, -0.22, -0.054, 0.091, 0.29);
      mark(s, s.flat(p.base, 0, 0.136), s.flat(p.base, 0, 0.395, -0.28), I.GOLD, u * 2.42, 0.152, I.FLAME);
      flow(s, c, 'tip', I.FIRE, 0.081, u * 1.45, 0.061, I.THREAD);
      return true;
    }
    return false;
  }
  const autumn = k === 'grove-threeAutumns';
  if (part === tab.flight) {
    for (let i = 0; i < min(5, e.shards.n) && s.left; i++) {
      const q = e.shards.latest(i);
      if (!q.live || q.tag !== (autumn ? 'autumn' : 'late')) continue;
      const u = q.age,
        dir = (i + c.i) % 2,
        a = dir ? q.p : q.to,
        b = dir ? q.to : q.p;
      const v = ramp(u, -0.028, autumn ? 0.102 : 0.156),
        g = 1 - ramp(u, 0.111, 0.419);
      const head = s.mix(a, b, v),
        tail = s.mix(a, b, max(0, v - 0.36));
      traceLine(s, head, tail, I.IVORY, 0.098, g * 2.27, I.RAY, 0.31, 0.12);
      star(s, head, autumn ? I.GOLD : I.MOON, 2.19 * g, 0.139, -0.4);
      if (!autumn) {
        s.axis(b.x - a.x, b.z - a.z);
        const mid = s.at(s.mix(a, b, 0.5), 0.15, 0.41 + 0.21 * sn(i * 5));
        s.ribbon(a, mid, b, v, max(0, v - 0.64), I.MOON, I.THREAD, 0.062, 1.61 * g, s.count(4, 2), 0.22);
        for (let j = 0; j < s.count(6, 2) && s.left; j++) {
          const at = (j + noise(i * 7 + j)) / 6,
            age = u - 0.14 * at;
          if (age < 0 || age > 0.53) continue;
          const p = s.at(s.mix(a, b, at), age * 0.45 * sn(j * 3), age * (0.47 + noise(j) * 1.48 - age * 4.27));
          mark(
            s,
            p,
            s.off(p, 0.025, 0.163 * (1 - age / 0.53)),
            j % 2 ? I.MOON : I.IVORY,
            (1 - age / 0.53) * 1.82,
            0.062,
            I.SHINE
          );
        }
      } else {
        for (let j = 0; j < s.count(3, 1); j++) {
          const p = s.at(s.mix(a, b, 0.24 + 0.23 * j), u * 0.23 * sn(j * 7), u * (0.61 - u * 2.51), 0);
          dropLeaf(s, p, u / 0.49, 13 + j, 0.047, j % 2 ? I.GOLD : I.JADE);
        }
      }
    }
    return true;
  }
  if (part === tab.signatures) {
    const h = tempo(t, -0.31, -0.042, 0.017, 0.136);
    star(s, p.tip, I.IVORY, 1.64 * h, 0.11, -0.24);
    flow(s, c, 'tip', I.MOON, 0.096, 1.94 * h, 0.069, I.EDGE);
    return true;
  }
  return false;
}

// Wyrm effects live in the flight layer, including the independent hazard
// clocks that continue after the actor has already left the move.
function funnel(s, c, v) {
  if (!v || v.mode === 'gone' || !Number.isFinite(v.x + v.z)) return;
  const a = s.pt(v.x, 0.147, v.z),
    cast = v.mode === 'wait',
    burst = v.mode === 'burst';
  const pull = sat(v.gather || 0),
    rise = cast ? 0 : sat(v.up || 0);
  const g = cast ? ramp(c.u, 0.09, 0.93) : burst ? 1 - ramp(v.t, 0.048, 0.35) : 1;
  const spin = (v.spin || 0) + s.now * (cast ? 4.43 : 1.58);
  const height = (0.25 + rise * min(8.7, v._H || 7.8)) * (1 + 0.16 * pull);
  const base = 1.26 - 0.57 * pull,
    wide = 1.71 + rise * 0.88 - pull * 0.62;
  // The foot curls inwards first. Follow its tangent up the column.
  if (burst) {
    const t = v.t;
    star(s, s.off(a, 0, 0.39), I.IVORY, 2.27 * (1 - ramp(t, 0.026, 0.15)), 0.327, 0.67);
    shards(s, a, t, 0.427, I.GOLD, 33, 8, 3.23, 3.99, pi);
    vein(s, a, t, 3.37, I.FIRE, 23, 0.36, 5);
    return;
  }
  const arms = s.count(cast ? 3 : 2, 2),
    samples = s.count(cast ? 8 : 5, cast ? 4 : 2);
  for (let j = 0; j < arms && s.left; j++) {
    let p;
    for (let i = 0; i <= samples && s.left; i++) {
      const u = i / samples,
        r = base + (1 - u) ** 1.46 * (3.31 - rise);
      const f = spin + (turn * j) / arms - (1 - u) * 2.63;
      const q = s.polar(a, f, r, 0.084 + 0.225 * u * u + rise * 0.141 * u);
      if (p) traceLine(s, q, p, j % 2 ? I.FIRE : I.IRON, 0.092 + 0.103 * u, g * (0.72 + 1.24 * u), I.FLAME, 0.71, 0.69);
      p = q;
    }
  }
  if (rise < 0.021) return;
  for (let j = 0; j < 2 && s.left; j++) {
    const n = s.count(10, 3);
    let p;
    for (let i = 0; i <= n && s.left; i++) {
      const u = i / n,
        f = spin + pi * j - u * (2.2 + rise * 6.71);
      const r = base * (1 - 0.29 * sn(u * pi)) + (wide - base) * u * u;
      const q = s.polar(a, f, r * (1 + 0.075 * sn(19 * u + s.now * 4)), 0.31 + height * u);
      q.z += (v._lean ?? -0.1) * height * u;
      const e = 1 - ramp(u, 0.61, 1.09);
      if (p)
        traceLine(
          s,
          p,
          q,
          (i + j) % 4 ? I.FIRE : I.GOLD,
          0.136 + 0.096 * e,
          g * (0.53 + 1.73 * e) * rise ** 0.41,
          I.FLAME,
          0.66,
          0.75
        );
      p = q;
    }
  }
  for (let i = 0; i < 7 && s.left; i++) {
    const u = (s.now * 0.87 + noise(i + 7)) % 1,
      f = spin + turn * noise(i + 6) - u * 6.62;
    const r = base + 0.45 + wide * u * u * 0.49;
    const q = s.polar(a, f, r, height * u);
    mark(
      s,
      q,
      s.polar(a, f - 0.28, r + 0.17, max(0, height * u - 0.46)),
      i % 3 ? I.GOLD : I.IRON,
      bell(u) * 1.96 * g,
      0.071,
      I.CHIP
    );
  }
}
function fireWall(s, p, h) {
  const t = h.t - h.impact,
    proj = min(h.dist, max(0, t) * h.speed);
  const root = s.pt(h.x + proj * h.dx, 0.178, h.z + proj * h.dz),
    half = h.len * 0.5;
  s.axis(h.dx, h.dz);
  const on = ramp(t, -0.79, -0.247),
    span = ramp(t, -0.374, 0.006);
  const fade = 1 - ramp(t, h.dist / h.speed, h.dist / h.speed + 0.35);
  if (t < 0.087) {
    const a = p.tip,
      m = s.mix(a, root, 0.53);
    m.y = max(0.245, m.y - 0.64);
    const start = ramp(t, -0.392, 0.076);
    const g = tempo(t, -0.81, -0.54, -0.16, 0.078);
    if (g > 0.02) {
      s.ribbon(a, m, root, on, start, I.FIRE, I.FLAME, 0.241, g * 2.24, s.count(6, 2), 0.41, 2);
      const f = s.q(a, m, root, on);
      star(s, f, I.GOLD, g * 2.27, 0.172, 0.42);
    }
  }
  if (span < 0.003) return;
  const j = s.count(7, 2);
  for (let side = -1; side <= 1; side += 2) {
    let prior = root;
    for (let i = 1; i <= j && s.left; i++) {
      const u = i / j,
        x = side * span * half * u;
      const a = s.at(root, x, 0.039 + 0.083 * sn(13 * u + t * 6));
      traceLine(s, prior, a, I.FIRE, 0.153, 1.66 * fade, I.FLAME, 0.74, 0.93);
      if (!s.low) {
        const tip = s.at(a, -side * 0.173, 0.43 + 0.59 * (0.5 + 0.5 * sn(i * 17 + t * 13)), -0.39);
        mark(s, a, tip, i % 3 ? I.IRON : I.GOLD, fade * 1.63, 0.122, I.FLAME, 0.13, i);
      }
      prior = a;
    }
    if (t < 0.16) star(s, prior, I.GOLD, 2.11 * (1 - ramp(t, 0.013, 0.16)), 0.17, 0.41);
  }
}
function rakeFire(s, h, p) {
  const t = h.t,
    run = t - h.impact,
    g = 1 - ramp(t, h.end - 0.39, h.end);
  s.axis(h.dx, h.dz);
  const a = s.pt(h.ax, 0.142, h.az);
  const at = min(h.len, max(0, (t + 0.029) * max(28, h.speed)));
  const b = s.at(a, 0, 0, at),
    tail = s.at(a, 0, 0, max(0, (run - h.linger) * h.speed));
  const point = p.hand.distanceToSquared(a) < p.off.distanceToSquared(a) ? p.hand : p.off;
  if (t < 0.26) {
    const source = p.tip.distanceToSquared(a) < point.distanceToSquared(a) ? p.tip : point;
    if (source.distanceToSquared(a) < 41) {
      const m = s.mix(source, a, 0.54);
      m.y += 0.29;
      s.ribbon(source, m, a, 1, ramp(t, 0.047, 0.239), I.GOLD, I.FLAME, 0.141, 1.87, s.count(4, 1), 0.38);
    }
  }
  traceLine(s, b, tail, I.FIRE, 0.15, 1.96 * g, I.EDGE, 0.71, 0.68);
  const z = 1 - ramp(t, 0.146, 0.39);
  star(s, b, I.GOLD, 2.12 * z, 0.159, -0.29);
  for (let j = 0; j < s.count(4, 1) && s.left; j++) {
    const u = (j + 0.4) * 0.24,
      q = s.mix(tail, b, u),
      v = (t * 2.1 + noise(j * 5)) % 1;
    mark(s, q, s.at(q, 0.099 * sn(v * 4 + j), 0.23 + 0.49 * v, -0.122), I.IRON, (1 - v) * g * 1.79, 0.108, I.FLAME);
  }
}
function dragonEdit(s, c, d, e, k, part, tab) {
  const p = c.pose,
    n = accents[k][3];
  if (n === 'phase3') {
    if (part === tab.signatures) return true;
    if (part !== tab.phase) return false;
    const gain = tempo(c.u, 0.028, 0.69, 1.3, 1.91) * (1 - ramp(c.after, 0.62, 2.1));
    const u = max(gain, (d.phase >= 3 ? 0.57 : 0) * (1 - ramp(c.exit, 0.064, 0.91)));
    for (let j = 0; j < 2; j++) {
      const wing = j ? p.wing : p.left;
      for (let i = 0; i < s.count(9, 3) && s.left; i++) {
        const v = (s.now * 1.16 + i * 0.341 + j * 0.5) % 1;
        const a = s.mix(p.spine, wing, 0.057 + (0.942 * (i + 0.28)) / s.count(9, 3));
        const f = s.at(a, (j ? 1 : -1) * (0.31 + 0.24 * v), 0.29 + v * 0.59, -0.218 - 0.12 * v);
        const b = s.at(f, 0.091 * sn(i + v * 3), 0.22 + 0.397 * (1 - v), -0.13);
        mark(s, f, b, i % 3 ? I.IRON : I.GOLD, u * bell(v) * 1.46, 0.079, I.EDGE, 0.14, i);
      }
      const m = s.mix(p.spine, wing, 0.5);
      m.y += 0.88;
      s.ribbon(p.spine, m, wing, 0.91, 0.09, I.IRON, I.THREAD, 0.075, u * 1.16, s.count(5, 1), 0.39);
    }
    for (let i = 0; i < 6 && s.left; i++) {
      const f = (s.now * 1.3 + i * 0.295) % 1;
      const a = s.polar(p.spine, i * 2.4 + 0.13 * f, 1.13 + 0.31 * f, 0.24 + 0.78 * f);
      mark(s, a, s.off(a, 0, 0.47 * (1 - f)), I.GOLD, u * bell(f), 0.067, I.SHINE);
    }
    return true;
  }
  if (part === tab.signatures) {
    if (n === 'firestorm') return true;
    if (n === 'cataclysm') {
      const limb = c.i === 3 ? p.wing : c.i === 4 ? p.rear : c.i === 5 ? p.tip : c.i % 2 ? p.hand : p.off;
      const v = tempo(c.after, -0.23, -0.024, 0.019, 0.195);
      star(s, limb, I.GOLD, v * 1.91, 0.174, 0.65);
      if (c.i < 5)
        flow(
          s,
          c,
          c.i === 3 ? 'wing' : c.i === 4 ? 'rear' : c.i % 2 ? 'hand' : 'off',
          I.FIRE,
          0.118,
          v * 1.84,
          0.099,
          I.FLAME
        );
    } else if (n === 'meteorRain' || n === 'flameWall') {
      const u = tempo(c.after, -0.67, -0.15, 0.071, 0.36);
      mark(s, p.tip, s.mix(p.tip, p.head, 0.56), I.FIRE, 1.72 * u, 0.146, I.FLAME);
      if (n === 'meteorRain' && c.i < 2) {
        for (let j = 0; j < s.count(6, 2); j++) {
          const v = (s.now * 1.38 + noise(7 + j)) % 1;
          const a = s.at(p.tip, (noise(j + 2) - 0.5) * v * 3.69, v * 3.67, v * 0.63);
          mark(s, a, s.off(a, 0.021, -0.36), j % 3 ? I.IRON : I.GOLD, bell(v) * 1.35, 0.069, I.CHIP);
        }
      }
    }
    return true;
  }
  if (part !== tab.flight) return false;
  if (n === 'firestorm') {
    funnel(s, c, c.act?.v);
    return true;
  }
  for (const h of d.hazards?.list ?? vacant) {
    if (!h.alive || !s.left || h.attack !== n) continue;
    if (h.kind === 'wall') {
      fireWall(s, p, h);
      continue;
    }
    if (h.kind === 'meleeFire') {
      rakeFire(s, h, p);
      continue;
    }
    if (n === 'meteorRain' && (h.kind === 'meteor' || h.kind === 'shell')) {
      const t = h.t - h.impact;
      if (t < 0) {
        const v = sat(1 + t / max(0.01, h.fall));
        if (v === 0) continue;
        const a = skyPoint(s, h, v),
          b = skyPoint(s, h, max(0, v - 0.084));
        mark(s, a, b, I.FIRE, 2.16, 0.166, I.FLAME, 0.09);
        if (s.left) s.dot(a, I.GOLD, 0.173, 2.27, I.CONTACT);
      } else if (t < 0.31) {
        const a = s.pt(h.x, 0.126, h.z);
        star(s, a, I.IVORY, 2.17 * (1 - ramp(t, 0.023, 0.103)), 0.163, 0.41);
        shards(s, a, t, 0.263, I.IRON, 7, 3, 1.3, 1.43, pi);
      }
    }
  }
  return true;
}
function skyPoint(s, q, v) {
  const f = v * (0.75 + 0.25 * v);
  return s.pt(
    q.ox + (q.x - q.ox) * f,
    q.oy * (1 - f) + (q.kind === 'meteor' ? q.lob * 4 * v * (1 - v) : 0),
    q.oz + (q.z - q.oz) * f
  );
}

// The native stone controls impact, movement and the moment the shot can launch.
// Wind around its centre changes continuously during the staggered windup.
function missileStone(s, d, green) {
  const tone = green ? I.CODE : I.VOID;
  let j = 0;
  for (const q of d.fx?.shots ?? vacant) {
    if (!q.alive || q.kind !== 'stone' || !s.left) continue;
    const hold = q.phase === 'hang',
      seed = ++j * 41,
      spin = q.spin + 7.6 * s.now + seed;
    const drag = hold ? 0 : min(2.73, q.age * q.speed);
    const t = hold ? ramp(q.age, 0, q.delay) : 1;
    const a = s.pt(q.x, q.y, q.z);
    const r = (green ? 0.361 : 0.321) * (0.66 + 0.34 * t);
    s.axis(q.dx, q.dz);
    if (hold) {
      // Spinning facets peel out of the pillar while later missiles queue.
      a.y += 0.138 * sn(spin) * t * (1 - ramp(t, 0.81, 1));
    }
    if (drag > 0.06) {
      const b = s.at(a, 0, (3 - q.y) * min(0.32, drag * 0.097), -drag);
      traceLine(s, a, b, tone, 0.163, 2.19, I.RUSH, 0.115, 0.18);
      mark(s, s.at(a, 0, 0.085, 0.22), s.mix(a, b, 0.46), I.PEARL, 2.13, 0.129, I.SHINE);
    }
    if (s.left) s.dot(a, I.STEEL, r * 0.89, 1.63, I.CHIP, seed);
    const n = s.count(5, 2);
    for (let i = 0; i < n && s.left; i++) {
      const u = spin + (i * turn) / n;
      const p = s.at(a, sn(u) * r, cs(u) * r, 0.136 * sn(i * 3 + u));
      const b = s.at(a, sn(u + 1.47) * r * 0.7, cs(u + 1.47) * r, 0.03);
      traceLine(s, p, b, i % 2 ? I.MOON : tone, 0.109, 1.76, I.EDGE, 0.69, 0.62);
      if (i < 3 && !s.low) {
        const wake = hold ? 0.23 : drag * (0.41 + 0.18 * i);
        const end = s.at(a, sn(u + 0.92) * r * 1.53, cs(u + 0.92) * r * 1.53, -wake);
        s.bend(
          p,
          s.at(a, sn(u + 0.36) * r * 2, cs(u + 0.36) * r * 2, -wake * 0.35),
          end,
          tone,
          green ? I.DIGITS : I.RIFT,
          0.104,
          (hold ? 0.89 : 1.73) * (0.36 + 0.64 * t),
          2,
          0.31,
          0.1,
          seed + i
        );
      }
    }
  }
}
function codeEdit(s, c, d, e, k, part, tab) {
  if (k === 'code-unwriting') {
    if (part === tab.flight) {
      missileStone(s, d, true);
      return true;
    }
    if (part === tab.signatures) {
      const h = tempo(c.after, -0.57, -0.24, 0.5, 1.64);
      star(s, c.pose.hand, I.JADE, h * 1.79, 0.123, 0.34);
      return true;
    }
    return false;
  }
  if (part === tab.flight) {
    const q = e.lens.latest();
    if (q.live && (q.name === 'pressure' || q.name === 'updraft')) {
      const up = q.name === 'updraft',
        t = q.age;
      const extent = up ? q.a * (1 - (1 - sat(t / 0.55)) ** 3) : q.a + min(0.63, t * 2.54);
      const decay = up ? 1 - ramp(t, 0.225, 0.94) : 1 - ramp(t, 0.028, 0.56);
      const n = s.count(29, 9);
      for (let j = 0; j < n && s.left; j++) {
        const f = (turn * j) / n,
          fade = decay * (up ? 1 - ramp(t, 0.33 + noise(j) * 0.31, 0.94) : 1 - ramp(t, 0.07 + 0.21 * noise(j), 0.54));
        if (fade < 0.037) continue;
        const y = up ? 0.09 + 0.81 * t * noise(j + 7) : 0.121 + 0.25 * t;
        const a = s.polar(q.p, f, extent, y);
        const b = s.polar(q.p, f + (turn / n) * (0.93 - t * 0.63), extent - 0.03, y + 0.03);
        traceLine(
          s,
          a,
          b,
          j % 4 ? I.CODE : I.JADE,
          up ? 0.119 : 0.152,
          fade * (up ? 1.53 : 1.87),
          I.DIGITS,
          0.55,
          0.58
        );
        if (j % 5 === 0 && !s.low)
          mark(s, a, s.off(a, 0, t * (0.41 + noise(j + 9))), I.PEARL, 1.43 * fade, 0.077, I.DIGITS);
      }
    }
    return true;
  }
  if (part === tab.signatures) {
    const t = c.after;
    if (c.i === 0 && t < 0.4) {
      for (let i = 0; i < s.count(10, 3); i++) {
        const v = (s.now * 1.54 + i * 0.33) % 1;
        const a = s.polar(c.pose.base, (turn * i) / 10, 0.53 * (1 - v), 0.13 + v * 1.34);
        mark(
          s,
          a,
          s.off(a, 0, -0.219),
          i % 3 ? I.CODE : I.JADE,
          bell(v) * tempo(t, -0.45, -0.1, 0.073, 0.38) * 1.64,
          0.061,
          I.DIGITS,
          0.35,
          i
        );
      }
    } else if (c.i === 2 && k === 'fx-wokeFist') {
      flow(s, c, 'hand', I.JADE, 0.093, tempo(t, -0.4, -0.15, 0.07, 0.26) * 1.56, 0.09, I.DIGITS);
    }
    return true;
  }
  return false;
}

function ringEdit(s, c, d, e, k, part, tab) {
  const z = s.app.ink,
    blast = k === 'fx-ascClash',
    p = c.pose;
  if (part === tab.signatures) {
    const shift = s.now - z.hopAt;
    if (blast && shift >= 0 && shift < 0.38) {
      const a = z.hopFrom,
        b = z.hopTo,
        m = s.mix(a, b, 0.45);
      m.y += 1.17;
      const u = ramp(shift, 0, 0.21),
        v = ramp(shift, 0.086, 0.38);
      s.ribbon(a, m, b, u, v, I.GOLD, I.THREAD, 0.132, 2.17 * (1 - v * v), s.count(9, 3), 0.18, 4);
      for (let j = 1; j <= s.count(3, 1); j++) {
        const f = u - (u - v) * 0.213 * j;
        if (f < 0.01) continue;
        const pt = s.q(a, m, b, f);
        mark(s, pt, s.off(pt, 0.04, -0.54 + 0.067 * j), I.BLUE, (1 - v) * 1.62, 0.082, I.SHINE);
      }
      star(s, a, I.GOLD, (1 - u) * 1.8, 0.166, 0.4);
      star(s, b, I.IVORY, tempo(shift, 0.112, 0.192, 0.216, 0.36) * 2.36, 0.235, 0.7);
    }
    const charge = tempo(c.after, -0.8, -0.14, -0.009, 0.083);
    if (charge > 0.03) {
      const a = s.mix(p.hand, p.off, 0.46);
      star(s, a, I.GOLD, charge * 2.27, 0.168, 0.4);
      for (let j = 0; j < s.count(6, 2) && s.left; j++) {
        const t = (s.now * 2.29 + j * 0.357) % 1,
          f = 1 - t;
        const b = s.polar(a, 2.4 * j + f * 0.59, f * 0.94, f * 0.53 * sn(j * 1.74));
        mark(s, b, s.mix(b, a, 0.58), j % 2 ? I.IVORY : I.GOLD, charge * bell(t) * 1.81, 0.082, I.SHINE);
      }
    }
    return true;
  }
  if (part === tab.flight) {
    const q = e.beams.latest();
    if (!q.live || q.name !== 'beam' || q.age > 0.068) return true;
    const a = q.p,
      b = q.to,
      L = a.distanceTo(b);
    if (L < 0.15) return true;
    const u = 1 - ramp(q.age, 0.021, 0.067),
      g = u * sat(q.b * 1.45);
    s.axis(b.x - a.x, b.z - a.z);
    const root = s.mix(p.hand, p.off, 0.5);
    if (root.distanceToSquared(a) < 3.7) traceLine(s, root, a, I.GOLD, 0.123, 1.88 * g);
    traceLine(s, a, b, I.GOLD, blast ? 0.214 : 0.134, g * 2.14, I.RAY, 0.59, 0.84);
    star(s, a, I.IVORY, 2.35 * g, blast ? 0.272 : 0.215, 0.39);
    for (let j = 0; j < s.count(blast ? 7 : 5, 2) && s.left; j++) {
      const f = (s.now * (blast ? 1.87 : 2.79) + j * 0.363) % 1;
      const v = max(0, f - min(0.156, 1.76 / L)),
        hot = bell(f) * g;
      const y = (j % 2 ? 1 : -1) * (blast ? 0.32 : 0.19);
      const a1 = s.at(s.mix(a, b, f), y * sn(f * 9 + j), y * cs(f * 9 + j));
      const a2 = s.at(s.mix(a, b, v), y * sn(v * 9 + j), y * cs(v * 9 + j));
      if (j % 2 === 0) s.fork(a1, a2, I.BLUE, 0.072, hot * 1.97, s.count(4, 1), 0.122, 17 + j, I.RIFT);
      else mark(s, a1, a2, I.IVORY, hot * 2.34, 0.099, I.RAY, 0.53);
    }
    if (blast || k === 'fx-ascTideHit') {
      const end = blast ? b : s.mix(a, b, sat(((s.p.position.x - a.x) * s.x + (s.p.position.z - a.z) * s.z) / L));
      if (blast || e.injury.latest().age < 0.17) {
        star(s, end, I.IVORY, 1.93 * g, 0.168, -0.43);
        shards(s, end, (s.now * 0.87) % 0.193, 0.22, I.GOLD, 3, 7, 1.24, 1.47, 1.53);
      }
    }
    return true;
  }
  return false;
}

function cityEdit(s, c, d, e, k, part, tab) {
  const burn = k === 'city-phase3',
    p = c.pose;
  if (part === tab.flight) {
    const q = e.beams.latest();
    if (q.name !== 'beam' || q.age > 0.079 || !q.live) return true;
    const a = q.p,
      b = q.to,
      t = s.now;
    // Only a live eye sample may feed a ray. A disconnected sample fades at
    // the far contact, never stretched back across the actor during recovery.
    if (a.distanceToSquared(p.base) > 140) return true;
    const fade = 1 - ramp(q.age, 0.021, 0.077),
      g = fade * max(0.46, q.b);
    s.axis(b.x - a.x, b.z - a.z);
    const u = (t * 5.1) % 1;
    if (q.age < 0.038) {
      star(s, a, I.GLARE, g * 2.28, 0.17, 0.26);
      traceLine(s, a, b, burn ? I.RUBY : I.GLARE, burn ? 0.108 : 0.123, 2.13 * g, I.RAY, 0.65, 0.81);
      const head = s.mix(a, b, u);
      mark(s, head, s.mix(a, b, max(0, u - 0.15)), I.IVORY, 2.29 * g * bell(u), 0.091, I.SHINE);
    }
    star(s, b, burn ? I.BLUE : I.GLARE, 2.24 * g, burn ? 0.29 : 0.21, 0.68);
    for (let i = 0; i < s.count(9, 3) && s.left; i++) {
      const v = (t * 3.77 + noise(i)) % 1;
      const drift = (noise(i + 21) - 0.5) * (burn ? 2.67 : 1.61);
      const f = s.at(b, drift * v, (burn ? -0.49 : 0.45) * v + v * (1 - v) * 1.62, -v * (0.32 + noise(i + 5) * 1.21));
      mark(
        s,
        f,
        s.mix(f, b, 0.31),
        burn ? (i % 2 ? I.STEEL : I.BLUE) : i % 3 ? I.IRON : I.IVORY,
        (1 - v * v) * 2.21 * g,
        0.069,
        I.CHIP
      );
    }
    return true;
  }
  if (part === tab.signatures || part === tab.phase) {
    if (part === tab.signatures) return true;
    if (!burn) {
      const q = e.lens.latest();
      if (q.live && q.name === 'scorchedAvenue') {
        const t = q.age;
        shards(s, q.p, t, 0.28, I.IRON, 27, 6, 1.58, 1.93, 2.6);
        vein(s, q.p, t, 1.04, I.RUBY, 18, 0.51, 3);
      }
    } else {
      const u = tempo(c.u, 0, 0.19, 0.85, 1.16) * (1 - ramp(c.after, 0.11, 0.45));
      const q = e.beams.latest(),
        a = q.age < 0.12 ? q.p : p.head;
      star(s, a, I.RUBY, u * 2.3, 0.163, 0.072);
      // Each short circuit sends a second, colder current into his shoulders.
      for (let i = 0; i < s.count(6, 2) && s.left; i++) {
        const v = (s.now * 2.3 + i * 0.337) % 1,
          sign = i % 2 ? 1 : -1;
        const f = s.at(p.spine, sign * (0.22 + 0.67 * v), 0.31 - v * 0.61, 0.11 * sn(8 * v));
        s.fork(f, s.mix(f, a, 0.45), i % 3 ? I.RUBY : I.BLUE, 0.064, u * bell(v) * 1.84, 3, 0.14, 5 + i);
      }
      if (c.after >= 0) shards(s, p.base, c.after, 0.418, I.STEEL, 13, 7, 2.56, 1.09, pi);
    }
    return true;
  }
  return false;
}

export { accents, contactKey, accent, traceLine, funnel };
