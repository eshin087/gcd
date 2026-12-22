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

// Foot traffic. Follow the step signal (including which foot and velocity).
// Two weights: the outer side of the boot ejects a few grains immediately,
// while the former footprint only slowly loses its edge. No mark is permanent.
const paper = [0.72, 0.92, 0.38],
  straw = [0.82, 0.68, 0.36],
  soot = [0.56, 0.48, 0.44],
  stone = [0.56, 0.67, 0.71];
// The reflected face splits at the planted boot, the brighter outside
// edge rises and its beads fall back into the same sheet of water. Keep
// the two pressures asymmetric. Even on low there is an anchored wake
// and a landing. Never cast an expanding full circle under a duellist.
function wake(s, q, f, a) {
  const p = q.p,
    t = q.age,
    side = q.a < 0 ? -1 : 1,
    pace = q.tag === 'sprint' ? 1 : q.tag === 'heavy' ? 1.13 : 0.734;
  if (t > 0.65) return;
  const opt = s.g.world.forest?.option;
  if (opt === 'b') {
    // The golden hour look has neither rain nor a slick on the road.
    // A little dry grit drags off the heel.
    const d = sat(t / 0.294),
      m = s.flat(p, side * 0.074, 0.132, 0.077);
    if (d >= 1) return;
    s.line(
      m,
      s.at(m, side * 0.141, 0.054, -0.26 - 0.48 * out(d)),
      IVORY,
      GRAIN,
      0.19,
      1.1 * (1 - d) * a,
      0.09,
      0.4 * (1 - d) * a,
      f
    );
    if (s.left)
      s.kick(
        m,
        s.z * 0.69 * side - s.x * 1.47,
        1.081,
        -s.x * 0.69 * side - s.z * 1.47,
        t,
        9.81,
        STEEL,
        0.123,
        a * (1 - d),
        0.072,
        CHIP
      );
    return;
  }
  const v = opt === 'c' ? 0.72 : 1,
    weight = a * v;
  const r = (0.164 + 0.553 * pace * out(t / 0.526)) * v;
  const h = (1 - gate(t, 0.037, 0.49)) * weight;
  const pale = opt === 'c' ? IVORY : PEARL;
  if (h > 0.038) {
    for (let j = 0; j < 2 && s.left; j++) {
      const sign = j ? -side : side,
        width = j ? 0.728 : 1,
        k = h * (j ? 1.37 : 1.91);
      const crest = s.flat(p, sign * r * width, 0.143, -0.29 * r);
      const shoulder = s.flat(p, sign * r * width * 1.13, 0.148, 0.761 * r);
      const toe = s.flat(p, sign * 0.028, 0.147, 0.732 * r);
      if (s.low) s.line(crest, toe, j ? BLUE : pale, EDGE, 0.181, k, 0.11, 0.49 * k, f);
      else {
        s.bend(crest, shoulder, toe, j ? BLUE : pale, SHINE, 0.16, k * 0.87, 3, 0.58, 0.42, f + j);
        if (s.left)
          s.line(
            crest,
            s.flat(p, sign * 0.687 * r, 0.116, -r * (j ? 0.72 : 1.06)),
            BLUE,
            THREAD,
            0.137,
            k * 0.91,
            0.074,
            k * 0.14,
            f
          );
      }
    }
  }
  // Analytic time of flight. The little white tip lands first and the
  // longer dark reflection of each bead follows its own fall.
  for (let j = 0; j < s.count(5, 2) && s.left; j++) {
    const salt = f + j * 14,
      k = rand(salt),
      u = t - 0.018 * j;
    if (u < 0) continue;
    const sign = (j % 2 ? -1 : 1) * side;
    const g = 12.8,
      up = (1.59 + 1.02 * k) * pace,
      T = (2 * up) / g;
    const drift = sign * (1.31 + 1.21 * rand(salt + 4)) * v,
      back = -(0.9 + 1.62 * k) * pace;
    const dt = min(T, u),
      z = back * dt,
      x = drift * dt + sign * 0.114;
    const tip = s.flat(p, x, 0.14 + 0.5 * g * dt * (T - dt), z);
    if (u < T) {
      const tail = max(0, dt - 0.079),
        y = tail * (T - tail) * g * 0.5;
      s.line(
        tip,
        s.flat(p, drift * tail + sign * 0.114, 0.137 + y, back * tail),
        j % 3 ? pale : STEEL,
        THREAD,
        0.138,
        weight * (1.23 + 0.39 * k),
        0.061,
        0.36 * weight,
        salt
      );
      if (!s.low && j < 2 && s.left) {
        const ref = s.flat(p, x, 0.114, z);
        s.line(ref, s.at(ref, -sign * 0.096, 0, 0.238), BLUE, EDGE, 0.122, 0.91 * weight, 0.083, 0.18 * weight, salt);
      }
    } else if (j < 3 && u < T + 0.186) {
      const l = sat((u - T) / 0.186),
        w = 0.12 + 0.181 * out(l);
      s.line(
        s.at(tip, sign * w, 0.006, -0.094),
        s.at(tip, -sign * w, 0.007, 0.084),
        pale,
        BEAD,
        0.163,
        1.198 * weight * (1 - l),
        0.116,
        0.69 * weight * (1 - l),
        salt
      );
    }
  }
}

// Resolve the same air as the world's step once per print. Keep a
// burst or lull from re-steering a grain after it has left the foot.
const flow = { x: 0, z: 0, k: 0, alarm: 0 };
function drift(s, q, f, a) {
  const p = q.p,
    t = q.age,
    side = q.a < 0 ? -1 : 1;
  if (t > 0.797) return;
  if (!q.saved) {
    const w = s.g.world.life?.wind?.at(p.x, p.z, flow);
    const k = w ? min(1, 5.51 / max(0.01, hypot(w.x, w.z))) : 0;
    q.b = w ? w.x * k : 0;
    q.c = w ? w.z * k : 0;
    q.saved = true;
  }
  const v = q.tag === 'sprint' ? 1 : q.tag === 'heavy' ? 1.126 : 0.754;
  const stamp = a * (1 - gate(t, 0.037, 0.56)),
    raise = out(t / 0.297);
  const k = s.flat(p, 0.081 * side, 0.132, 0.124);
  if (stamp > 0.036) {
    const heel = s.flat(p, -0.033 * side, 0.13, -0.232 - 0.294 * raise);
    s.line(k, heel, IVORY, GRAIN, 0.193, 1.09 * stamp, 0.142, 0.671 * stamp, f);
    if (!s.low && s.left) {
      const scuff = s.at(heel, 0.31 * side * raise, 0.101 * wave(t / 0.411), -0.166 * raise);
      s.line(scuff, s.at(k, 0.147 * side), GOLD, THREAD, 0.132, 0.823 * stamp, 0.066, 0.171 * stamp, f);
    }
  }
  // Coarse grains follow a short parabola in the direction of the step.
  // The powder decelerates and turns into the wind, in world space.
  const life = a * (1 - gate(t, 0.062, 0.374));
  for (let i = 0; i < s.count(4, 1) && life > 0.08 && s.left; i++) {
    const n = f + 17 * i,
      sign = (i & 1 ? -1 : 1) * side;
    const x = sign * (0.77 + 1.35 * rand(n)),
      z = -(1.27 + 2.44 * rand(n + 6)) * v;
    const vx = s.x * z + s.z * x,
      vz = s.z * z - s.x * x;
    s.kick(p, vx, 1.13 + 0.87 * rand(n + 14), vz, t, 10.9, i === 1 ? GOLD : IVORY, 0.141, 1.148 * life, 0.069, CHIP);
    if (i < 2 && q.first && s.bits) s.bit(p, vx * 0.8, 1.27, vz * 0.78, straw, i ? '.' : "'", 0.273, -8, true, true);
  }
  for (let j = 0; j < s.count(5, 2) && s.left; j++) {
    const n = f + j * 29,
      seed = rand(n),
      age = t - 0.035 * j;
    if (age < 0) continue;
    const u = sat(age / (0.497 + 0.158 * seed)),
      up = wave(u);
    if (u >= 1) continue;
    const cross = (j % 2 ? -side : side) * (0.32 + 0.643 * rand(n + 3));
    const d = out(u * 1.321),
      dr = -v * (0.78 + 0.703 * seed);
    const mark = s.flat(p, cross * d, 0.183 + up * (0.25 + 0.299 * seed), dr * d);
    const w = (0.71 + 0.488 * seed) * age * gate(u, -0.16, 0.79);
    const tip = s.off(mark, q.b * w, 0, q.c * w);
    const end = s.off(
      s.flat(p, cross * d * 0.671, 0.121 + up * (0.076 + 0.154 * seed), dr * d * 0.674),
      q.b * w * 0.704,
      0,
      q.c * w * 0.704
    );
    const h = a * (1 - gate(u, 0.18, 0.946)) * gate(age, -0.031, 0.093);
    s.line(tip, end, j === 3 ? GOLD : IVORY, j % 2 ? MIST : GRAIN, 0.206 + 0.053 * seed, 1.23 * h, 0.137, 0.573 * h, n);
    if (j < 2 && !s.low && s.left) {
      const crest = s.off(tip, q.b * 0.063 * up, 0.128 * up, q.c * 0.063 * up);
      s.line(crest, s.mix(tip, end, 0.67), IVORY, THREAD, 0.124, 0.862 * h, 0.052, 0.23 * h, n);
    }
  }
}
function memory(s, q, f, a) {
  const p = q.p,
    t = q.age,
    code = q.name === 'script',
    rim = code ? CODE : VOID;
  const u = sat(t / 0.75),
    h = (1 - u) * a;
  if (!s.left) return;
  if (code) {
    // A boot unseats a short section of the floor's alphabet. Break the
    // outside edge first. Leave a thin displaced baseline and two single
    // file streams rising clear of the tread, even on the darkest tiles.
    const side = q.a < 0 ? -1 : 1,
      fast = q.tag === 'sprint',
      n = s.count(fast ? 4 : 3, 2);
    const stride = fast ? 0.59 : 0.43,
      life = gate(t, -0.045, 0.029) * (1 - gate(t, 0.074, 0.41)) * a;
    const b = s.flat(p, 0.084 * side, 0.111, 0.136);
    s.line(b, s.flat(b, side * 0.039, 0.116, -stride), JADE, EDGE, 0.168, 1.51 * life, 0.129, 0.97 * life, f);
    for (let j = 0; j < n && s.left; j++) {
      const phase = sat((t - 0.041 * j) / (fast ? 0.485 : 0.38));
      if (phase >= 1 || !phase) continue;
      const z = 0.078 - (stride * (j + 0.24)) / n - 0.149 * phase;
      const lift = (0.45 + 0.35 * rand(j + f)) * (fast ? 1.28 : 1.01) * out(phase);
      const v = (j & 1 ? -1 : 1) * side * (0.175 + 0.19 * out(phase) + rand(f + j) * 0.064);
      const k = (1 - gate(phase, 0.14, 0.94)) * gate(phase, -0.058, 0.084) * a;
      const at = s.flat(p, v, lift + 0.14, z),
        end = s.flat(p, v, 0.106 + lift * 0.29, z - 0.031);
      s.line(at, end, j === 1 ? JADE : CODE, DIGITS, fast ? 0.204 : 0.175, 1.99 * k, 0.137, 0.76 * k, f + j);
    }
  } else {
    // Stone darkens from the edges. A sliver of the red underglow travels
    // away from the heel, where it was pressed into the volcanic surface.
    const pt = s.flat(p, 0.064, 0.124, -0.093);
    s.line(pt, s.flat(p, -0.084, 0.12, 0.24), RUBY, RIFT, 0.135, h * 1.06);
    if (s.left) s.line(pt, s.flat(p, -0.15, 0.117, -0.12 - u * 0.48), rim, CHIP, 0.142, h * 0.97);
    if (!s.low && s.left)
      s.kick(pt, s.z * 0.63 - s.x * 0.89, 1.44, s.z * -0.89 - s.x * 0.63, t, 9, RUBY, 0.083, h * 0.82, 0.047, CHIP);
  }
}
import { litter, loam } from './jointed.js';
function winnow(s, q, f, a) {
  const p = q.p,
    t = q.age,
    u = sat(t / 0.65),
    k = (1 - u) * a,
    side = q.a || 1;
  for (let i = 0; i < s.count(4, 2) && s.left; i++) {
    const j = f + i * 15,
      r = rand(j),
      sign = side * (i % 2 ? -1 : 1);
    const scatter = out(u) * (0.22 + r * 0.56),
      length = 0.11 + rand(i) * 0.16;
    const h = 0.4;
    const y = 0.09 + h * wave(u) * (0.4 + r * 0.7);
    const off = sign * scatter * (1 - 0.19 * sin(u * tau + r)),
      along = -scatter * (1.6 - r);
    const z = sin(r * 6 + 8 * u);
    const tip = s.flat(p, off, y, along);
    const tail = s.flat(p, off + z * length, y + 0.124 * cos(r * 4 + 9 * u), along + length * 0.66);
    s.line(tip, tail, JADE, EDGE, 0.123, k * 0.72, 0.046, k * 0.36, j);
    if (q.first && i < 3 && s.bits)
      s.bit(
        tip,
        (off * s.z - s.x) * 0.99,
        1.04 + r * 0.86,
        (-s.x * off - s.z) * 0.95,
        paper,
        "'",
        0.36,
        -7,
        true,
        true
      );
  }
}
function dust(s, q, f, a) {
  const t = q.age,
    p = q.p,
    m = q.name,
    ash = m === 'ash',
    dry = m === 'sand',
    cut = m === 'stone',
    u = sat(t / (cut ? 0.29 : ash ? 0.82 : 0.61));
  if (u >= 1) return;
  const shade = ash ? IVORY : dry ? GOLD : cut ? STEEL : IRON;
  const k = a * (1 - u) * (ash ? 1.49 : dry ? 1.32 : cut ? 1.55 : 1.43),
    rise = wave(u);
  // One dense skid on stone. Ash hangs as a fine veil just off the step.
  if (s.left) {
    const r = dry ? 0.83 : cut ? 0.36 : ash ? 0.61 : 0.54;
    if (ash && s.id === 'ash') {
      // A pressed heel and fading sole under the suspended soot. Grey
      // rather than hot so the marks never read as loose embers.
      const pivot = s.flat(p, 0.049, 0.11, -0.092),
        shift = rand(f) * 0.27 - 0.135;
      s.line(s.at(pivot, shift, 0, 0.224), pivot, DUSK, CHIP, 0.231, k * 1.35, 0.17, k * 1.06, f);
      if (s.left)
        s.line(
          s.at(pivot, 0, 0, -0.071),
          s.at(pivot, -shift, 0.044, -0.218 - 0.32 * out(u)),
          STEEL,
          MIST,
          0.193,
          k * 0.49,
          0.155,
          k * 0.23,
          f
        );
      if (!s.low && s.left) {
        const side = s.at(pivot, 0.126 + 0.41 * u, 0.13 * u, -r * out(u));
        s.line(side, s.at(side, 0.063, 0.165 * u, -0.13), IVORY, GRAIN, 0.146, k * 0.81, 0.076, 0.35 * k, f + 1);
      }
    } else
      s.line(
        s.flat(p, 0, 0.122, 0.073),
        s.flat(p, 0, 0.117, -r * out(u)),
        shade,
        cut ? CHIP : GRAIN,
        cut ? 0.124 : 0.171,
        k * (cut ? 0.53 : 0.58),
        0.125,
        k * 0.34,
        f
      );
  }
  for (let i = 0; i < s.count(cut ? 2 : 5, 1) && s.left; i++) {
    const r = rand(f + i),
      back = -(0.37 + r * 0.71) * out(u);
    const side = (i % 2 ? -1 : 1) * (0.41 + 0.4 * rand(i)) * -back;
    const x = dry ? side + 0.805 * u : ash ? side + 0.36 * u : side;
    const vy = ash ? u * (0.43 + r * 0.56) : cut ? 0.18 * rise : 0.27 * rise;
    const tip = s.flat(p, x, 0.131 + vy, back);
    if (ash && i % 2) s.heat(tip, 0.42, 0.39 * k, 'smoke');
    else
      s.line(
        tip,
        s.flat(p, x * 0.76, 0.112 + vy * 0.53, back * 0.63),
        shade,
        cut ? CHIP : ash ? THREAD : MIST,
        0.132,
        i ? 0.61 * k : 0.76 * k,
        0.036,
        0.12 * k,
        f + i
      );
    if (q.first && s.bits && i <= 2) {
      const tx = (i % 2 ? 1 : -1) * (0.29 + r),
        tz = -0.48 - r;
      s.bit(
        p,
        s.x * tz + s.z * tx,
        0.74 + r * 0.87,
        s.z * tz - s.x * tx,
        cut ? stone : dry ? straw : soot,
        i % 2 ? "'" : '.',
        cut ? 0.18 : ash ? 0.62 : 0.34,
        ash ? -3 : -8,
        true,
        true
      );
    }
  }
}
const surfaces = {
  stone: 'surface-stone',
  ash: 'surface-ash',
  grass: 'surface-grass',
  wet: 'surface-wet',
  earth: 'surface-earth',
  leaf: 'surface-leaf',
  script: 'surface-script',
  obsidian: 'surface-obsidian',
  sand: 'surface-sand',
};
export function footprints(s, e) {
  const list = e.steps;
  if (!list.latest().live || !s.left) return;
  for (let n = 0; n < s.count(4, 2) && s.left; n++) {
    const q = list.latest(n);
    if (!q.live || !s.app.responds(surfaces[q.name])) continue;
    const hot = (q.tag === 'heavy' ? 1.23 : q.tag === 'sprint' ? 0.94 : 0.72) * (s.quiet > 0 ? 0.52 : 1);
    s.axis(q.vx, q.vz);
    const f = floor(q.at * 7) % 4096;
    switch (q.name) {
      case 'wet':
        wake(s, q, f, hot);
        break;
      case 'sand':
        drift(s, q, f, hot);
        break;
      case 'script':
      case 'obsidian':
        memory(s, q, f, hot);
        break;
      case 'leaf':
        litter(s, q, f, hot);
        break;
      case 'earth':
        if (s.id === 'grove') loam(s, q, f, hot);
        else dust(s, q, f, hot);
        break;
      case 'grass':
        winnow(s, q, f, hot);
        break;
      default:
        dust(s, q, f, hot);
    }
    q.first = false;
  }
}

// Arc, printed grass and low quality use different cosmetic systems. When
// the blade emitter is hidden by a move's custom ink, sample the drawn steel
// instead. Never edit the torn field, fire, hit geometry or collision state.
function skim(s, e) {
  const h = s.hero,
    a = h.attack;
  if (!a || !h.drawn || !h.n || h.at < -0.03 || h.at > h.span + 0.116 || a.exec || a.wstop) return;
  if (e.grass.latest().age < 0.026) return;
  const G = s.g.world.grass,
    S = s.g.world.scorch,
    last = h.past[0];
  if (!G || !S || last.stroke !== h.now.stroke) return;
  const p = h.now.tip,
    l = last.tip,
    ux = p.x - l.x,
    uz = p.z - l.z,
    r = hypot(ux, uz);
  if (r < 0.079 || r > 3.54) return;
  for (let i = 0; i < 2; i++) {
    const t = i ? 0.33 : 0.83,
      x = l.x + ux * t,
      z = l.z + uz * t;
    const top = G.heightAt?.(x, z) ?? 0;
    if (top < 0.069 || lerp(l.y, p.y, t) > top + 0.44 || (G.densityAt?.(x, z) ?? 0) < 0.1 || S.burnAt(x, z) > 0.43)
      continue;
    s.app.cutGrass(x, top * 0.83, z, ux / r, uz / r);
  }
}
export function cuttings(s, e) {
  if (!s.app.responds('world-mow')) return;
  skim(s, e);
  if (!e.grass.latest().live) return;
  for (let i = 0; i < s.count(6, 2) && s.left; i++) {
    const q = e.grass.latest(i);
    if (!q.live) continue;
    const t = q.age,
      u = sat(t / 0.47),
      p = q.p,
      k = 1 - u,
      j = floor(q.at * 60);
    s.axis(q.vx, q.vz);
    const n = s.count(3, 2);
    for (let v = 0; v < n && s.left; v++) {
      const m = j + v * 9,
        side = rand(m) * 2 - 1;
      const a = out(u) * (0.36 + 0.91 * rand(m + 3));
      const head = s.at(p, side * 0.57 * a, wave(u) * (0.28 + rand(m + 4) * 0.37) - p.y * u * 0.76, a);
      const tail = s.at(head, cos(13 * u + m) * 0.127, 0.18 * sin(9 * u + m), -0.32 * k);
      s.line(head, tail, v === 1 ? GOLD : JADE, v === 0 ? EDGE : CHIP, 0.128, 0.87 * k, 0.051, 0.37 * k, m);
      if (q.first && v === 0 && s.bits)
        s.bit(p, ux(s, side), 1.61 + side * 0.79, uz(s, side), paper, '/', 0.39, -9, true, true);
    }
    q.first = false;
  }
}
function ux(s, side) {
  return 2.42 * s.x + s.z * side;
}
function uz(s, side) {
  return 2.42 * s.z - s.x * side;
}
