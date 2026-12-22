import * as I from './strokes.js';
import { rand as noise, tau as turn, gate as ramp, soft as ease, wave as bell, max, min, sat } from './pen.js';
import { sn, cs, pi, tempo, mark, star, shards, dust, lane } from './brush.js';
import { palm } from './technique.js';
import { traceLine } from './accents.js';

const focusKeys = {
  'veil-lastNull': true,
  'veil-violetNull': true,
  'foundry-pentecost': true,
  'cinderwood-phase3': true,
  'city-phase3': true,
  'fx-ascClash': true,
  'foundry-scourgeReel': true,
};
function paintFocus(s, c, d, e, k, part, tab) {
  if (k === 'city-phase3') return screenCuts(s, c, d, e, part, tab);
  if (k === 'fx-ascClash') return reflectedBeam(s, c, d, e, part, tab);
  if (k === 'foundry-scourgeReel' && part === tab.flight) return chainCast(s, c, d, e);
  if (k === 'cinderwood-phase3') return wingFire(s, c, d, part, tab);
  if (k === 'veil-violetNull' && part === tab.flight) return nullChannel(s, d);
  if (k === 'foundry-pentecost') return foundryFlame(s, c, d, e, part, tab);
  if (k.startsWith('veil-')) return convergePalms(s, c, d, e, k, part, tab);
}
function convergePalms(s, c, d, e, k, part, tab) {
  const z = d.parts?.spells,
    L = z?.lit,
    big = k === 'veil-lastNull';
  if (part !== tab.flight && part !== tab.signatures) return;
  const l = d.handPoint('L', s.pt()),
    r = d.handPoint('R', s.pt());
  // Carry the converging light into the extended hand, with an actual
  // palm-to-palm connection on both models. No telegraph down the lane.
  const a = s.mix(l, r, 0.52 + 0.36 * ramp(c.after, -0.29, -0.071));
  if (part === tab.signatures) {
    if (L && !L.done) return true;
    const u = tempo(c.after, -(big ? 2.49 : 1.7), -0.63, -0.022, 0.05);
    if (u < 0.02) return true;
    const join = ramp(c.after, -0.69, -0.103);
    for (let j = 0; j < 2 && s.left; j++) {
      const h = j ? r : l,
        b = s.mix(h, a, join * 0.88);
      const col = j ? I.VOID : I.BLUE;
      traceLine(s, h, b, col, 0.094, 1.79 * u, I.CARRY + I.EDGE);
      if (s.left) s.dot(b, col, 0.137, u * 2.13, I.CARRY + I.CONTACT);
      if (!s.low)
        for (let i = 0; i < 3; i++) {
          const t = (s.now * 1.76 + i / 3) % 1,
            theta = j * pi + 2.09 * i + t * 3.4;
          const f = s.polar(b, theta, (1 - t) * 0.57, 0.38 * sn(theta) * (1 - t));
          mark(s, f, s.mix(f, b, 0.63), col, 1.7 * u * bell(t), 0.067, I.RIFT);
        }
    }
    star(s, a, I.PEARL, 2.14 * u * join, 0.136, 0.47);
    return true;
  }
  if (!L || L.done || !Number.isFinite(L.ang)) return true;
  const T = L.T,
    t = L.t,
    g = 1 - ramp(t, T.contact * 0.88, T.beam);
  s.face(L.ang);
  const o = s.pt(L.ox, 1.14, L.oz),
    p = s.p.position;
  const distance = max(0.8, min(T.len - 1, (p.x - o.x) * s.x + (p.z - o.z) * s.z));
  const join = min(3.32, max(1.03, distance * 0.46));
  const root = s.at(o, 0, 0, join),
    end = s.at(o, 0, 0, T.len);
  const hue = big ? I.PEARL : I.VOID;
  // The near section tracks the hand, the rest stays on its measured
  // collision ray. Use a solid core even where the two cells overlap.
  traceLine(s, a, root, I.VOID, big ? 0.163 : 0.137, 2.27 * g, I.CARRY + I.EDGE, 0.94, 0.96);
  traceLine(s, a, s.mix(a, root, 0.7), I.PEARL, 0.111, 2.34 * g, I.CARRY + I.SHINE, 0.59, 0.78);
  if (s.left) s.dot(a, I.PEARL, 0.173, g * 2.55, I.CARRY + I.CONTACT);
  traceLine(s, root, end, hue, big ? 0.179 : 0.107, g * (big ? 2.06 : 1.68), I.EDGE, 0.86, 0.93);
  const x = min(T.len, distance * ramp(t, -0.058, 0.047) + max(0, t - 0.047) * (big ? 39 : 55));
  const h = s.at(o, 0, 0, max(join, x)),
    tail = s.at(o, 0, 0, max(join, x - (big ? 5.2 : 3.64)));
  traceLine(s, h, tail, I.PEARL, 0.194, 2.43 * g, I.RAY, 0.32, 0.63);
  star(s, h, I.PEARL, 2.17 * g, big ? 0.218 : 0.176, 0.46);
  const n = s.count(big ? 9 : 6, 2);
  for (let i = 0; i < n && s.left; i++) {
    const f = (i / n + t * 1.56) % 1,
      u = f * min(big ? 20 : 13, T.len - join),
      angle = i * 2.4 + f * 15;
    const m = s.at(root, 0.36 * cs(angle) * bell(f), 0.34 * sn(angle) * bell(f), u);
    const b = s.at(root, 0.06 * cs(angle), 0.06 * sn(angle), max(0, u - 0.96));
    mark(s, m, b, i % 3 ? I.BLUE : I.VOID, g * bell(f) * 2.06, 0.083, I.EDGE);
  }
  const crossing = s.at(o, 0, 0, distance),
    hit = tempo(t, 0, 0.06, 0.23, T.beam);
  for (let j = 0; j < s.count(4, 2) && s.left; j++) {
    const b = s.at(crossing, (j % 2 ? 1 : -1) * T.w * 0.41 * ramp(t, 0, 0.143), 0.29 * sn(5 * j), (j - 1.5) * 0.96);
    if (hit > 0.05 && s.left >= 3)
      s.fork(crossing, b, j % 3 ? I.VOID : I.BLUE, 0.083, hit * 1.89, 3, 0.22, 7 + j, I.RIFT);
  }
  return true;
}
function nullChannel(s, d) {
  const L = d.parts?.spells?.lit;
  if (!L || L.done || !Number.isFinite(L.ang)) return true;
  const T = L.T,
    t = L.t,
    g = 1 - ramp(t, T.contact * 0.88, T.beam);
  if (g < 0.014) return true;
  const a = d.handPoint('R', s.pt());
  s.face(L.ang);
  const end = s.pt(L.ox + s.x * T.len, 1.27, L.oz + s.z * T.len),
    p = s.p.position;
  const span = max(0.1, a.distanceTo(end));
  s.axis(end.x - a.x, end.z - a.z);
  const distance = max(0.62, min(span, (p.x - a.x) * s.x + (p.z - a.z) * s.z));
  const edge = I.CARRY + I.EDGE;
  traceLine(s, a, end, I.VOID, 0.137, 1.96 * g, edge, 0.76, 0.84);
  traceLine(s, a, s.mix(a, end, 0.148), I.PEARL, 0.096, g * 2.17, I.CARRY + I.SHINE, 0.44, 0.71);
  if (s.left) s.dot(a, I.PEARL, 0.155, g * 2.31, I.CARRY + I.CONTACT);
  const head = min(1, (distance * ramp(t, -0.064, 0.042) + max(0, t - 0.042) * 55) / span);
  traceLine(
    s,
    s.mix(a, end, head),
    s.mix(a, end, max(0, head - 3.46 / span)),
    I.PEARL,
    0.157,
    g * 2.41,
    I.RAY,
    0.32,
    0.47
  );
  for (let j = 0; j < s.count(8, 3) && s.left; j++) {
    const u = (j * 0.391 + t * 1.53) % 1,
      v = u * min(1, 16.5 / span),
      angle = j * 2.4 + u * 12.9;
    const q = s.at(s.mix(a, end, v), 0.22 * bell(u) * cs(angle), 0.26 * sn(angle) * bell(u));
    mark(s, q, s.mix(a, end, max(0, v - 1.47 / span)), j % 3 ? I.BLUE : I.VOID, g * bell(u) * 1.79, 0.075, I.EDGE);
  }
  return true;
}
// Draw the side of the ferrule catching light as it seats in the right
// forearm. The mechanical launch socket is animated separately from the hand.
function jetPoint(s, m, u, drag, prev) {
  const b = s.mix(m.p, m.to, u);
  if (prev?.live && prev.name === 'jet06' && m.to.distanceToSquared(prev.to) < 4) {
    b.x += (prev.to.x - m.to.x) * drag * u;
    b.z += (prev.to.z - m.to.z) * drag * u;
  }
  b.y += 0.39 * bell(u);
  return b;
}
function foundryFlame(s, c, d, e, part, tab) {
  if (part !== tab.flight && part !== tab.signatures) return;
  const q = e.beams.latest(),
    m = e.lens.latest(),
    fire = m.live && m.name === 'jet06';
  const lit = q.live && q.tag === 'flame',
    open = lit && q.a > 1;
  const source = d.drawPoint('palmR', s.pt());
  if (part === tab.signatures) {
    const g = open ? sat(q.b) : lit ? 0.28 : 0;
    if (g > 0.03) {
      s.face(d.yaw);
      star(s, source, I.IRON, 1.86 * g, 0.133, -0.42);
      const w = (s.now * 6.2) % 1;
      traceLine(
        s,
        source,
        s.at(source, 0.03, 0.02, 0.29 + 0.21 * w),
        I.GOLD,
        0.116,
        1.76 * g,
        I.CARRY + I.FLAME,
        0.14,
        0.29
      );
    }
    if (!fire) return true;
    // Short tumble and afterburn on the actual end of each sweep sample.
    // Fading tongues heat the last stretch of the native scar.
    for (let j = 0; j < e.lens.n && s.left; j += s.low ? 3 : 1) {
      const a = e.lens.latest(j);
      if (!a.live || a.name !== 'jet06') break;
      const f = a.age - 0.206;
      if (f < 0) continue;
      const g = tempo(f, -0.06, 0.037, 0.19, 0.953) * (0.52 + 0.48 * a.a);
      if (g < 0.06) continue;
      s.axis(a.to.x - a.p.x, a.to.z - a.p.z);
      const seed = Math.floor(a.at * 46),
        phase = s.now * 9 + seed;
      const b = s.at(a.to, 0.27 * sn(seed), 0, a.b ? 0 : -0.08 - 0.26 * noise(seed));
      const h = g * (0.49 + 0.28 * cs(phase) + 0.19 * sn(phase * 0.72));
      const p = s.at(b, 0.12 * cs(phase), h + 0.09, 0.21 + 0.12 * cs(phase));
      traceLine(s, b, p, seed % 3 ? I.FIRE : I.IRON, 0.175, 1.87 * g, I.FLAME, 0.12, 0.26);
      if (!s.low) {
        const k = (f * 1.82 + noise(seed + 13)) % 1;
        const v = s.at(b, 0.38 * k * cs(seed), 0.07 + k * (1.05 - 0.51 * k), 0.31 * k);
        mark(s, v, s.at(v, 0.013, -0.115, -0.073), I.GOLD, g * 1.86 * bell(k), 0.089, I.CHIP);
        traceLine(s, b, s.at(b, 0.16 * cs(seed), 0.04, -0.69), I.IRON, 0.128, 1.49 * g, I.FLAME, 0.12, 0.27);
      }
    }
    return true;
  }
  if (!fire) return true;
  s.axis(m.to.x - m.p.x, m.to.z - m.p.z);
  const tail = open ? 0 : ramp(m.age, 0.064, 0.328),
    head = ramp(c.after, -0.072, 0.117);
  if (tail + 0.012 >= head) return true;
  const n = s.count(7, 4),
    old = e.lens.latest(2),
    k = open ? sat(q.b) : 0;
  let last = open ? source : jetPoint(s, m, tail, 0.67 * tail, old);
  for (let j = 1; j <= n && s.left; j++) {
    const u = tail + ((head - tail) * j) / n,
      sg = j / n;
    const p = jetPoint(s, m, u, u * 0.89, old);
    const r = 0.117 + 0.237 * u + 0.092 * sn(10 * u - s.now * 13) * u;
    const g = (1 - ramp(m.age, 0.216, 0.35)) * (0.42 + 0.58 * sat(k + u * 2.3)) * (1 - 0.19 * sg);
    traceLine(s, last, p, I.FIRE, r * 1.14, (1.56 + 0.23 * sn(14 * u - 17 * s.now)) * g, I.FLAME, 1.08, 0.76);
    if (!s.low || j < 4)
      traceLine(s, last, p, j > n * 0.31 ? I.IRON : I.GOLD, r * 0.53, (2.18 - 0.59 * u) * g, I.RUSH, 0.56, 0.75);
    if (!s.low)
      for (let i = -1; i <= 1 && s.left; i += 2) {
        const spin = 8.1 * u - 13 * s.now + i * 0.61;
        const offset = u * (0.57 + 0.34 * sn(spin)) + 0.056;
        const f = s.at(p, i * offset, u * (0.28 + 0.39 * cs(2.1 * spin + i)), 0.22 * u);
        const h = s.at(last, i * offset * 0.53, 0.1 * u * cs(spin), 0.08);
        traceLine(
          s,
          h,
          f,
          (i + j) % 3 ? I.FIRE : I.IRON,
          0.116 + 0.171 * u,
          g * (1.57 + 0.48 * sn(spin)),
          I.FLAME,
          0.16,
          0.29
        );
      }
    last = p;
  }
  if (!s.low && head > 0.4) {
    for (let i = 0; i < 8 && s.left; i++) {
      const u = (s.now * 2.66 + noise(i * 4 + 9)) % 1;
      if (u <= tail || u >= head) continue;
      const p = jetPoint(s, m, u, u * 0.89, old);
      const b = s.at(p, (noise(i + 1) - 0.5) * 1.51 * u, 0.63 * u * noise(i + 15), 0.04);
      mark(s, b, s.at(b, -0.04, -0.073, -0.22), i % 3 ? I.IRON : I.GOLD, 1.93 * bell(u), 0.071, I.CHIP);
    }
  }
  return true;
}

// Optically thin flame shimmer. All positions are relative to the
// rendered wing fan, including its stretch limit as the wings fold in.
function wingPoint(s, w, F, i, u) {
  const b = F?.bones[i];
  if (!b) return s.mix(w.wrist, w.tips[i], u * 0.88);
  return s
    .pt(0, F.lens[i] * b.scale.y * u, 0)
    .applyQuaternion(b.quaternion)
    .add(b.position)
    .applyMatrix4(F.hand.matrixWorld);
}
function wingFire(s, c, d, part, tab) {
  if (part !== tab.phase && part !== tab.signatures) return;
  if (part !== tab.phase) return true;
  const glow = ramp(c.u, 0.06, 0.94) * (1 - ramp(c.exit, 0.008, 0.65));
  const heat = glow * (0.95 + 0.121 * cs(3.6 * c.after) + 0.123 * bell(ramp(c.after, -0.1, 0.8)));
  const gl = d.glb?.look;
  if (gl?.uSail) gl.uSail.value = heat;
  if (glow < 0.04) return true;
  // Very dim diffuse spill, tucked into the joint. Never draw separate
  // floating flames, outlines or chips above the silhouette.
  for (let j = 0; j < 2 && s.left; j++) {
    const w = d.rig.pt.wings[j],
      fan = d.glb?.heatFingers;
    const arm = fan?.[0]?.k === j ? fan[0] : fan?.[1]?.k === j ? fan[1] : null;
    const palm = wingPoint(s, w, arm, 0, 0);
    const col = I.FIRE;
    const u = gl?.uSail ? 0.17 : 0.53;
    traceLine(s, s.mix(w.elbow, palm, 0.53), palm, col, 0.59, heat * u, I.MIST, 0.93, 0.62);
    for (let i = 0; i < 3 && s.left; i++) {
      const m = wingPoint(s, w, arm, i, 0.61);
      traceLine(s, palm, m, col, 0.76, heat * u, I.MIST, 0.62, 0.31);
    }
  }
  return true;
}

// Keep debris physically at the screen that was struck. Flares have no
// position anywhere along the ray except the emitter and the impact.
function screenCuts(s, c, d, e, part, tab) {
  if (part !== tab.flight && part !== tab.phase) return;
  const h = d.rig.head,
    M = h.matrixWorld,
    E = h.userData.halEye ?? [0, 0.128, 0.095];
  const a = s.pt(0, E[1], E[2] + 0.004).applyMatrix4(M);
  const look = s.pt(0, 0, 1).transformDirection(M);
  const q = e.lens.latest(),
    fire = q.live && q.name === 'burn05',
    u = fire ? q.age : 10;
  const catchLight = 1 - ramp(u, 0.012, 0.093),
    fade = 1 - ramp(u, 0.061, 0.115);
  const p = s.off(s.p.position, 0, 1.24),
    t = c.after;
  const shine = I.CARRY + I.SHINE,
    close = I.CARRY + I.CONTACT;
  const ray = (end, light) => {
    const join = s.mix(a, end, min(0.52, 0.54 / max(0.02, a.distanceTo(end))));
    for (let i = -1; i <= 1 && s.left; i += 2) {
      const origin = s.pt(i * 0.0261, E[1], E[2] + 0.004).applyMatrix4(M);
      traceLine(s, origin, join, I.IVORY, 0.066, light * 2.25, close, 0.94, 0.88);
    }
    traceLine(s, a, end, I.RUBY, 0.111, 1.54 * light, shine, 0.91, 0.87);
    traceLine(s, a, s.mix(a, end, 0.292), I.RED, 0.078, light * 1.91, close, 0.93, 0.47);
  };
  if (part === tab.phase) {
    const charge = tempo(t, 0.473, 0.821, 0.896, 1.028);
    const power = tempo(c.u, 0.06, 0.23, 2, 3) * (1 - ramp(t, 1.04, 1.31));
    if (power > 0.01) {
      s.dot(a, I.RUBY, 0.117 + 0.035 * charge, power * (1.34 + charge + catchLight), close);
      if (charge > 0.06) {
        const w = 0.075 + 0.435 * charge;
        traceLine(
          s,
          s.off(a, -w * s.viewX, 0, -w * s.viewZ),
          s.off(a, w * s.viewX, 0, w * s.viewZ),
          I.RUBY,
          0.077,
          2.04 * charge,
          shine,
          0.08,
          0.08
        );
      }
    }
    // Cinders skim in from the street, then the pressure releases from that
    // same center. No opaque floor circle or aiming lines.
    const cinch = ramp(t, -1.13, -0.025),
      warn = tempo(t, -1.14, -0.526, 0.014, 0.111);
    if (warn > 0.005) {
      const center = s.pt(d.position.x, 0.078, d.position.z);
      const n = s.count(20, 8);
      s.dot(center, I.RUBY, 0.36 + 0.42 * cinch, warn * (0.79 + cinch), I.MIST);
      for (let j = 0; j < n && s.left; j++) {
        const angle = j * 2.39996 + 0.11 * cinch;
        const r = cs(angle),
          z = sn(angle),
          v = (cinch * 1.34 + noise(j + 100)) % 1;
        const dist = (1.26 + noise(11 + j) * 2.78) * (1 - 0.43 * cinch) * (0.7 + 0.36 * (1 - v));
        const x = s.off(center, r * dist, 0.018 + v * v * (0.15 + 0.43 * cinch), z * dist);
        const y = s.off(x, r * (0.084 + v * 0.32), -0.092 * v, z * (0.084 + v * 0.32));
        mark(s, y, x, j % 6 ? I.RUBY : I.IVORY, warn * bell(v) * (1.36 + 0.92 * cinch), 0.099, I.EDGE, 0.08);
      }
      // Hairline heat seams close toward the source before the dust lifts.
      const tension = warn * ramp(t, -0.67, -0.094);
      if (tension > 0.04)
        for (let i = 0; i < s.count(9, 4) && s.left; i++) {
          const theta = i * 2.4 + 0.53,
            x = cs(theta),
            z = sn(theta);
          const r = (1.36 + noise(i + 97) * 1.54) * (1 - 0.46 * ramp(t, -0.218, 0.02));
          const k = s.off(center, r * x, 0.03, r * z);
          const elbow = s.off(center, 0.69 * r * x + 0.16 * z, 0.04, 0.69 * r * z - 0.16 * x);
          const hot = s.off(center, 0.34 * r * x, 0.05, 0.34 * r * z);
          traceLine(s, k, elbow, I.RUBY, 0.078, tension * 1.53, shine, 0.085, 0.91);
          traceLine(s, elbow, hot, i % 4 ? I.RED : I.IVORY, 0.095, tension * 2.23, shine, 0.77, 0.38);
        }
    }
    if (t > -0.022 && t < 0.28) {
      const v = ramp(t, -0.021, 0.279);
      const o = s.pt(d.position.x, 0.119, d.position.z);
      for (let i = 0; i < s.count(16, 6) && s.left; i++) {
        const a = i * 2.4,
          r = (0.64 + v * 3.42) * (0.79 + 0.47 * noise(137 + i)),
          h = 0.34 + noise(i + 2);
        const x = s.off(o, r * cs(a), bell(v) * h * 0.54, r * sn(a));
        mark(s, s.mix(o, x, 0.49 + 0.48 * v), x, i % 3 ? I.RUBY : I.IVORY, 2.18 * (1 - v), 0.091, I.RAY, 0.12);
      }
    }
    // Flash directly across the complete sightline. A partial beam extending
    // into empty air before GCD used to look like a stray projectile.
    const lock = tempo(t, 0.83, 0.869, 0.981, 1.086);
    if (lock > 0.02 && look.dot(s.pt().subVectors(p, a).normalize()) > 0.965) {
      ray(p, lock);
      star(s, p, I.RUBY, lock * 1.74, 0.126, 0.85);
    }
    return true;
  }
  if (!fire) return true;
  const b = q.p;
  s.axis(b.x - a.x, b.z - a.z);
  if (fade > 0.01 && look.dot(s.pt().subVectors(b, a).normalize()) > 0.954) {
    ray(b, fade);

    traceLine(s, b, s.mix(b, a, 0.924), I.RUBY, 0.092, 1.64 * catchLight, shine, 0.3, 0.37);
    star(s, b, I.IVORY, 2.41 * catchLight, 0.237, 0.36);
  }
  for (let i = 0; i < s.count(14, 4) && s.left; i++) {
    const seed = i * 11 + Math.floor(q.at * 7),
      t = (u - noise(seed) * 0.033) / (0.46 + noise(seed + 3) * 0.293);
    if (t < 0 || t >= 1) continue;
    const side = (noise(seed + 8) - 0.5) * 4.7,
      rise = noise(seed + 18) * 2.3,
      r = seed + 11 * t;
    const m = s.at(b, side * t, t * (rise - 4.64 * t), -t * (0.46 + 1.24 * noise(seed + 1)));
    if (m.y < 0.069) continue;
    const n = s.at(m, 0.235 * cs(r), 0.23 * sn(r), 0.062);
    const hot = 1 - t * t;
    mark(s, m, n, i % 3 ? I.BLUE : I.IVORY, 2.1 * hot, 0.112, I.CHIP, 0.49, seed);
    if (!s.low) mark(s, n, s.off(m, 0, 0.074), I.RUBY, 1.57 * hot, 0.068, I.EDGE, 0.39);
  }
  return true;
}

// The defender catches the cast, drives a white front up the original axis,
// then snaps the tail into Tian Lei's sternum. The flash stays on the hit.
function reflectedBeam(s, c, d, e, part, tab) {
  const q = e.lens.latest();
  if (!q.live || q.name !== 'break05') return;
  if (part !== tab.flight && part !== tab.signatures) return;
  const t = q.age;
  if (t > 0.446) return true;
  const a = q.p,
    b = s.pt().setFromMatrixPosition(d.rig.chest.matrixWorld);
  b.y += 0.164;
  s.axis(b.x - a.x, b.z - a.z);
  const front = ramp(t, 0.011, 0.048),
    tail = ramp(t, 0.034, 0.092),
    hit = t - 0.048;
  const beam = I.CARRY + I.SHINE,
    hard = I.CARRY + I.CONTACT;
  if (part === tab.flight) {
    const flash = 1 - ramp(t, 0.01, 0.048);
    if (flash > 0.03) {
      star(s, a, I.IVORY, flash * 2.52, 0.25, -0.89);
      const r = 0.41 + 0.65 * (1 - flash);
      for (let side = -1; side <= 1; side += 2) {
        const f = r * side;
        traceLine(s, a, s.off(a, f * s.viewX, 0.92 * f, f * s.viewZ), I.IVORY, 0.103, flash * 2.42, hard, 0.27, 0.45);
      }
    }
    if (t < 0.092) {
      const start = s.mix(a, b, tail),
        lead = s.mix(a, b, front);
      if (front < 0.99) traceLine(s, lead, b, I.GOLD, 0.116, 1.33 * (1 - front), beam, 0.84, 0.85);
      if (front > 0.001) {
        traceLine(s, start, lead, I.GOLD, 0.212, 1.93, beam, 0.77, 0.92);
        traceLine(s, start, lead, I.IVORY, 0.144, 2.54, hard, 0.94, 0.99);
        star(s, lead, I.IVORY, 2.43, 0.16, -0.21);
        for (let j = -1; j <= 1; j += 2) {
          const p = s.at(start, j * 0.144, -j * 0.074);
          traceLine(s, p, lead, I.IVORY, 0.073, 1.67, beam, 0.12, 0.82);
        }
      }
    }
    if (hit < -0.008 || hit > 0.216) return true;
    const z = tempo(hit, -0.008, 0.006, 0.031, 0.134);
    if (z > 0.02) {
      star(s, b, I.IVORY, 2.53 * z, 0.316, 0.36);
      s.dot(b, I.GOLD, 0.264, 2.03 * z, hard);
    }
    // A short asymmetric corona opens across the body and then breaks up.
    for (let i = 0; i < s.count(11, 5) && s.left; i++) {
      const u = ramp(hit, -0.005, 0.102 + noise(7 + i) * 0.085);
      if (u >= 1) continue;
      const an = i * 2.399 + 0.21,
        dist = (0.53 + noise(i + 5) * 0.94) * (0.25 + 0.75 * u);
      const side = cs(an) * dist;
      const edge = s.off(b, side * s.viewX, dist * sn(an), side * s.viewZ);
      traceLine(
        s,
        s.mix(b, edge, u * u),
        edge,
        i % 3 ? I.GOLD : I.IVORY,
        0.086 + (1 - u) * 0.039,
        (1 - u * u) * 2.46,
        beam,
        0.83,
        0.12
      );
    }
    return true;
  }
  if (hit < 0) return true;
  shards(s, b, hit, 0.31, I.GOLD, 24, 8, 2.54, 2.88, 1.98);
  shards(s, b, hit, 0.189, I.IVORY, 14, 4, 1.73, 2.01, 1.24);
  if (hit > 0.054) dust(s, b, hit - 0.054, 0.315, I.IRON, 52, 1.39, 4);
  return true;
}

// A cast, return and taut hold share one straight line from the live palm.
function chainCast(s, c, d, e) {
  const q = e.beams.latest(),
    live = q.live && q.tag === 'chain' && q.age < 0.069;
  const dress = d.rig?.root?.userData?.fsDress?.forms?.by?.chain;
  if (!live && (c.name !== 'scourge' || !(dress?.p > 0.51))) return true;
  const hand = d.handPoint('R', s.pt()),
    elbow = s.pt().setFromMatrixPosition(d.rig.arms.R.fore.matrixWorld);

  const half = hand;
  const contact = 32 + I.CONTACT,
    metal = 32 + I.EDGE;
  // Prime on the knuckles only. Nothing fires from a freestanding socket.
  const grip = live ? 1 : ramp(dress.p, 0.51, 0.94);
  if (!live) traceLine(s, s.mix(elbow, hand, 0.67), half, I.STEEL, 0.059, 1.34 * grip, contact, 0.74, 0.91);
  if (s.left && grip > 0.16) s.dot(half, I.IRON, 0.087, 1.72 * grip, contact);
  if (!live) return true;
  const held = q.name === 'scourgeReel',
    u = held ? 1 : sat(q.a);
  const intensity = 1 - ramp(q.age, 0.031, 0.068),
    cast = q.b > 0.5;
  const to = held
    ? q.to
    : s.pt(q.to.x + (1 - u) * (hand.x - q.p.x), hand.y + (q.to.y - hand.y) * u, q.to.z + (1 - u) * (hand.z - q.p.z));
  const length = hand.distanceTo(to);
  if (length < 0.08) return true;
  const tip = to,
    l = length;
  const back = min(0.42, 0.39 / l),
    neck = s.mix(tip, half, back);
  const n = s.count(10, 4);
  let prev = half;
  for (let i = 1; i <= n && s.left; i++) {
    const p = s.mix(half, neck, i / n);
    const c = i % 2 === 0 ? I.STEEL : I.IRON;
    traceLine(
      s,
      prev,
      p,
      c,
      i < 3 ? 0.072 : 0.058,
      (i % 2 ? 1.21 : 1.69) * intensity,
      i < 3 ? contact : metal,
      0.74,
      0.88
    );
    if (!s.low && i % 2 === 0 && s.left)
      mark(s, p, s.mix(p, prev, 0.275), I.STEEL, 1.63 * intensity, 0.068, contact, 0.4);
    prev = p;
  }
  if (!s.left) return true;
  s.axis(tip.x - neck.x, tip.z - neck.z);
  const h = sat(l / 0.68);
  traceLine(s, neck, tip, I.STEEL, 0.101, 2.07 * intensity, contact, 0.37, 0.94);
  for (let i = -1; i <= 1 && s.left; i += 2) {
    const claw = s.at(s.mix(neck, tip, 0.24), i * 0.129 * h, 0.055 * i * h);
    traceLine(s, claw, tip, i > 0 ? I.IVORY : I.STEEL, 0.076, 1.96 * intensity, contact, 0.27, 0.83);
    if (!s.low) traceLine(s, claw, neck, I.STEEL, 0.057, 1.28 * intensity, metal);
  }
  if (!s.low && cast && u < 0.63) {
    const light = 1 - ramp(u, 0.06, 0.61);
    traceLine(s, half, s.mix(half, neck, 0.37), I.IRON, 0.093, light * 1.92, contact, 0.23, 0.19);
  } else if (held && s.left) {
    const f = (s.now * 3.4) % 1;
    traceLine(
      s,
      s.mix(neck, half, f),
      s.mix(neck, half, max(0, f - 0.071)),
      I.IVORY,
      0.061,
      1.55 * bell(f) * intensity,
      metal
    );
  }
  return true;
}

export { focusKeys, paintFocus };
