import { min, max, rand, floor, sin, cos, fract, gate, out, wave } from './pen.js';
import {
  GOLD,
  IVORY,
  STEEL,
  GLARE,
  EDGE,
  THREAD,
  SHINE,
  CHIP,
  GRAIN,
  RAY,
  MIST,
  CONTACT,
  RUSH,
  CARRY,
} from './strokes.js';

// Thin, white-gold light over wet asphalt. The core is still Halcyon's
// heat field. Never draw across a piece of cover, even for a single frame.
// Read the actual look of the eyes, including the two optional palettes.
export function metal(d) {
  const h = d.fx?.heat;
  return !h ? GLARE : h.light[2] > 0.7 ? STEEL : GOLD;
}
export function optic(k) {
  return k === 'redGlare' || k === 'crossedGlare' || k === 'stare' || k === 'scorchedAvenue';
}

// Stray points flow into the two pupils. Leave a breath of darkness
// for the real blue and red tells, particularly the short second sweep.
function focus(s, c, d, h) {
  if (!c.form || !d.glare || c.open > 0.92) return;
  const t = c.open,
    rise = gate(t, 0.09, 0.46),
    shut = gate(t, 0.39, 0.803);
  const hot = rise * (1 - gate(t, 0.544, 0.85));
  if (hot < 0.04) return;
  const eyes = d.glare.eyePoint(s.pt()),
    twin = c.i === 1;
  const stare = c.name === 'stare',
    high = c.name === 'scorchedAvenue';
  const side = twin ? -1 : 1;
  for (let j = 0; j < s.count(8, 3) && s.left; j++) {
    const sign = (j & 1 ? -1 : 1) * side;
    const u = fract(t * 2.01 + j * 0.277),
      lift = 0.31 + 0.56 * rand(j);
    const p = s.at(eyes, sign * 0.084);
    const a = s.at(p, sign * (0.41 + rand(j) * 0.62), high ? -0.44 - lift : lift - 0.49, -0.38 - 0.53 * rand(9 + j));
    const e = s.mix(a, p, out(u)),
      trail = s.mix(a, p, out(u - 0.146));
    s.line(e, trail, j % 2 ? h : IVORY, THREAD, 0.167, 1.27 * hot * wave(u), 0.041, 0.14 * hot, j);
  }
  for (let i = -1; i <= 1 && s.left; i += 2) {
    const a = s.at(eyes, i * 0.074);
    const w = (stare ? 0.46 : 0.71) * hot;
    const end = s.at(a, i * (0.13 + w), high ? -0.31 : i * 0.045, -0.11);
    s.line(a, end, h, SHINE, 0.192, 1.76 * hot, 0.039, 0.16 * hot);
    if (s.left) s.dot(a, IVORY, 0.193, 2.06 * hot, CONTACT);
    if (!s.low && s.left) {
      const f = s.at(eyes, i * (0.33 + 0.74 * (1 - shut)), 0.048);
      s.line(f, s.at(f, 0.17 * i), STEEL, EDGE, 0.129, hot * 0.73);
    }
  }
}

// Hard seams in one side of the travelling shaft. A single sweep combs
// the air behind it, the second pass through the crossing cuts the comb
// into matched pairs. Never move the head, centre or path of the beam.
function sweep(s, c, a, h, t, hot) {
  const x = a.p,
    y = a.to,
    side = a.c === 'returned' ? 1 : a.vz;
  const twice = a.tag === 'crossedGlare',
    returning = twice && c.i === 1;
  const n = s.count(twice ? 9 : 7, 2);
  const travel = t * (returning ? 1.65 : 1.16),
    lens = gate(x.distanceToSquared(y), 2, 25);
  for (let j = 0; j < n && s.left; j++) {
    const u = fract(travel + j / n);
    const k = hot * wave(u) * lens,
      edge = 0.18 + u * 0.18;
    const v = 0.06 + 0.923 * u;
    const p = s.mix(x, y, v),
      q = s.mix(x, y, max(0.032, v - (returning ? 0.085 : 0.061)));
    const sign = twice && j % 2 ? side : -side;
    const r = rand(j + 8),
      w = 2.42 + 2.81 * r;
    const m = 0.5 + 0.5 * cos(w * t + j * 0.74 - 2.51 * v),
      lift = 0.21 * m;
    const tail = s.at(q, sign * (edge + 0.13 + 0.42 * m), lift + 0.09);
    s.line(
      s.at(p, sign * 0.13, 0.063),
      tail,
      returning ? IVORY : h,
      CARRY + RUSH,
      0.192,
      1.64 * k,
      0.026,
      k * 0.105,
      3 * j
    );
    if (!s.low && s.left && (!twice || !(j & 1))) {
      const inner = s.at(q, sign * (edge + 0.045), lift * 0.54);
      s.line(
        inner,
        s.at(tail, sign * (0.105 + rand(j) * 0.225), 0.026, -0.24),
        STEEL,
        THREAD,
        0.117,
        0.994 * k,
        0.036,
        0.083 * k,
        2 * j
      );
    }
    // Broken gold strokes on the street sit below the line. They stay
    // behind the sweep and stop short of the contact shower.
    if (s.left && u < 0.86) {
      const r = s.flat(p, -side * 0.135, 0.069);
      s.line(r, s.flat(q, -side * (0.37 + 0.42 * u), 0.078), h, GRAIN, 0.228, 0.94 * k, 0.13, 0.33 * k, j);
    }
  }
  // The repeat cuts through a second, colder set of caustics. These
  // shards open on either side of the moving hot front, then close.
  if (twice) {
    const f = fract(t * 1.846 + (returning ? 0.136 : 0.524));
    for (let j = 0; j < s.count(6, 2) && s.left; j++) {
      const side = j & 1 ? -1 : 1;
      const r = fract(f + (j >> 1) * 0.321),
        v = wave(r),
        z = returning ? 1 - r : r;
      const x0 = s.mix(x, y, z),
        x1 = s.mix(x, y, max(0.024, z - 0.063));
      const w = returning ? 0.795 : 0.533;
      const feather = s.at(x1, side * w * v, 0.253 * v);
      s.line(s.at(x0, side * 0.193, 0.056), feather, STEEL, SHINE, 0.196, hot * 2.01 * v, 0.096, 0.91 * hot * v, j);
      if (!s.low && s.left) s.dot(s.at(feather, 0.162 * side, 0.025, -0.224), h, 0.154, hot * v * 1.84, CHIP);
    }
  }
  const f = gate(t, 0, 0.053) * (1 - gate(t, 0.097, 0.314)) * hot;
  if (s.left && f > 0.07) {
    const start = s.at(x, -0.147 * side);
    s.line(
      start,
      s.at(start, -side * (returning ? 1.51 : 1.16), 0.043, -0.17),
      h,
      CARRY + SHINE,
      0.214,
      1.9 * f,
      0.026,
      0.17 * f
    );
    if (s.left && twice) s.line(x, s.at(x, side * (returning ? 1.14 : 0.664), -0.087), IVORY, EDGE, 0.149, 1.41 * f);
  }
}

function stare(s, a, h, t, hot) {
  const x = a.p,
    y = a.to,
    back = a.c === 'returned' && a.a > 0.74;
  const flick = a.saved;
  const pulse = fract(3.71 * t),
    kick = 1 - gate(pulse, 0.08, 0.481);
  const n = s.count(flick ? 3 : 6, 2);
  // Two coaxial ripples race along the held ray. Each leaves the centre
  // alone, then folds into it. On a return use the new blade-to-eye axis.
  for (let j = 0; j < n && s.left; j++) {
    const u = fract(2.42 * t + 0.325 * (j >> 1));
    const k = hot * wave(u),
      side = j % 2 ? -1 : 1;
    const w = (back ? 0.566 : flick ? 0.224 : 0.588) + 0.163 * kick;
    const lead = s.mix(x, y, min(0.998, u + 0.107)),
      b = s.mix(x, y, max(0, u - 0.09));
    const mid = s.at(s.mix(x, y, u), side * w, 0.1 + 0.09 * kick);
    const q = s.at(lead, side * 0.08);
    s.line(q, mid, j < 2 ? STEEL : h, SHINE, 0.212, 1.951 * k, 0.124, 1.165 * k, j);
    if (!s.low && s.left) s.line(mid, b, h, THREAD, 0.138, 1.12 * k, 0.042, 0.19 * k, j);
    if (!flick && s.left && j < 2) {
      const tip = s.at(mid, 0.039 * side, 0.145);
      s.line(tip, s.at(tip, 0.171 * side, 0.162, -0.247), IVORY, CHIP, 0.133, 1.51 * k, 0.075, 0.44 * k);
    }
  }
  if (flick || back) {
    const f = back ? 0.3 : 0.18;
    const side = back ? -1 : 1;
    const gain = hot * (0.8 + 0.37 * wave(t / f));
    if (s.left) s.dot(y, STEEL, 0.307, 2.11 * gain, CONTACT);
    for (let j = 0; j < s.count(10, 2) && s.left; j++) {
      const sign = j & 1 ? -1 : 1;
      const r = 0.47 + rand(j) * 0.91;
      const v = fract(t * 3.15 + 0.197 * j);
      const end = s.at(y, sign * r * out(v), (0.25 + rand(33 + j) * 1.15) * wave(v), -v * side);
      s.line(
        end,
        s.mix(end, y, 0.576),
        j % 3 ? IVORY : STEEL,
        CHIP,
        0.166,
        1.39 * gain * wave(v),
        0.071,
        0.1 * gain,
        j
      );
    }
  } else {
    for (let j = 0; j < s.count(4, 1) && s.left; j++) {
      const v = fract(1.52 * t + 0.25 * j);
      const p = s.mix(x, y, v),
        q = s.mix(x, y, min(1, v + 0.11));
      s.line(
        s.flat(p, 0.036, 0.081),
        s.flat(q, 0.036, 0.076),
        h,
        GRAIN,
        0.191,
        hot * wave(v) * 0.85,
        0.115,
        0.17 * hot,
        j
      );
    }
  }
}

// The descending foot runs from the caster along the actual road marker.
// A chisel of light throws two uneven rows of liquid anvil sparks behind
// the moving contact. The shield and the character still occlude the pen.
function avenue(s, a, h, t, hot) {
  const p = a.to,
    ground = s.flat(p, 0, 0.073);
  const f = a.c === 'lit' ? 1 : hot;
  if (s.left) s.line(p, ground, IVORY, SHINE, 0.314, 2.17 * hot, 0.239, 1.55 * hot);
  const n = s.count(12, 4);
  for (let i = 0; i < n && s.left; i++) {
    const side = i % 2 ? 1 : -1,
      u = fract(3.41 * t + i * 0.286);
    const k = f * hot * (1 - gate(u, 0.37, 1));
    const y = (0.43 + 0.84 * rand(i + 3)) * wave(u);
    const outDist = 0.59 + 1.19 * rand(4 + i);
    const edge = s.at(ground, side * (0.124 + outDist * u), y, -u * (1.25 + 1.16 * rand(9 + i)));
    const tail = s.at(s.mix(edge, ground, 0.47), 0, 0.093);
    s.line(tail, edge, i % 4 ? h : STEEL, CARRY + SHINE, 0.211, 1.84 * k, 0.041, 0.34 * k, i);
    if (!s.low && s.left && i % 3 === 0) {
      const slip = s.at(edge, 0.16 * side, 0.04, -0.24);
      s.dot(slip, IVORY, 0.129, 1.25 * k, CHIP, i);
    }
  }
  if (!s.low)
    for (let j = 0; j < 6 && s.left; j++) {
      const z = fract(j * 0.153 + 2.21 * t);
      const a0 = s.mix(a.p, p, z),
        a1 = s.mix(a.p, p, max(z - 0.09, 0));
      const side = j % 2 ? -1 : 1;
      s.line(
        s.at(a0, 0.187 * side),
        s.at(a1, 0.32 * side, 0.175),
        IVORY,
        RUSH,
        0.133,
        1.08 * wave(z) * hot,
        0.031,
        0.24 * hot
      );
    }
  for (let i = -1; i <= 1 && s.left; i += 2) {
    const b = s.at(ground, i * 0.16, 0, -0.194);
    s.line(b, s.at(b, i * 0.81, 0.017, -1.3), h, EDGE, 0.227, 1.79 * hot, 0.084, 0.32 * hot);
    if (s.tick && s.bits)
      s.bit(
        p,
        i * s.z * 5.77 - s.x * 3.31,
        2.66 + 2 * rand(floor(t * 22) + i),
        -i * s.x * 5.77 - s.z * 3.31,
        h,
        '/',
        0.367,
        -15
      );
  }
}

export function exposed(s, c, d, e) {
  const a = e.beams.latest(),
    h = metal(d),
    b = d.glare?.B;
  if (!a.live || !optic(a.tag) || a.tag !== b?.attack) {
    if (!b?.on) focus(s, c, d, h);
    return;
  }
  if (!s.app.allows(a.tag)) return;
  const p = a.p,
    q = a.to;
  if (p.distanceToSquared(q) < 0.01) return;
  s.axis(q.x - p.x, q.z - p.z);
  const hot = a.b * (1 - gate(a.age, 0.012, 0.078)),
    t = a.c === 'lit' ? b.t : a.saved || a.c === 'returned' ? b.fadeT : b.t + b.fadeT;
  if (hot < 0.034) return;
  const back = a.c === 'returned' && a.a > 0.74;
  if (s.left) s.line(p, q, back ? STEEL : IVORY, RAY, 0.133, 1.89 * hot, 0.124, 1.56 * hot);
  if (s.left) s.dot(p, back ? STEEL : h, 0.241, 1.89 * hot, SHINE);
  if (a.tag === 'stare') stare(s, a, h, t, hot);
  else if (a.tag === 'scorchedAvenue') avenue(s, a, h, t, hot);
  else sweep(s, c, a, h, t, hot);
}

// The elbow of light stays at the first covered point. Previous samples
// carry away short ballistic curls instead of jumping to the next car.
// Keep the source alive on every tick in contact including the first.
export function filings(s, d, e) {
  const a = e.echoSparks.latest();
  if (!a.live || !s.app.allows(a.name)) return;
  const p = a.p,
    h = metal(d),
    car = a.tag === 'car',
    glass = a.tag === 'screen' || a.tag === 'kiosk';
  const live = a.age < 0.037,
    glow = 1 - gate(a.age, 0.021, 0.163);
  const t = s.now;
  if (glow > 0.04) {
    s.axis(a.vx, a.vz);
    const heat = (a.a ? 1.14 : 1) * glow;
    if (s.left) s.dot(p, IVORY, car ? 0.39 : 0.295, 2.32 * heat, CARRY + CONTACT);
    if (s.left && live) s.heat(p, car ? 0.48 : 0.38, 1.45, 'steel');
    const n = s.count(car ? 10 : glass ? 8 : 6, car ? 5 : 3);
    for (let j = 0; j < n && s.left; j++) {
      const sign = j % 3 ? a.c : -a.c;
      const seed = a.id * 9 + j;
      const r = rand(seed + 23),
        k = rand(seed + 57),
        v = 0.53 + 0.47 * sin(t * (38 + r * 24) + seed);
      const w = sign * (0.39 + 0.96 * r + 0.53 * v) * (car ? 1 : 0.83);
      const lift = (0.25 + 0.76 * k + 0.74 * v) * (j % 3 ? 1.16 : 0.57);
      const end = s.at(
        p,
        w,
        lift,
        j === 1 ? -1.17 - 0.57 * r : j === 3 ? 0.31 + 0.36 * k : -0.18 - (0.64 + 0.32 * r) * v
      );
      // Start at the measured height even when the foot is masked by
      // a roof. The brighter leading chips emerge past its silhouette.
      const shade = j % 3 ? (glass ? STEEL : h) : IVORY;
      s.line(p, end, shade, CARRY + SHINE, 0.192, heat * (1.84 + 0.28 * v), 0.049, 0.44 * heat, seed);
      if (!s.low && s.left && j % 2 === 0) {
        const last = s.at(end, 0.23 * sign, lift * 0.062, -0.19);
        s.line(last, s.at(last, 0.16 * sign, 0.054, -0.075), STEEL, EDGE, 0.122, heat * 1.68, 0.061, 0.39 * heat, j);
      }
      if (s.tick && live && s.bits)
        s.bit(p, (end.x - p.x) * 5.39, 3.0 + lift * 2.73, (end.z - p.z) * 5.39, shade, j ? '*' : '/', 0.376, -24);
    }
  }
  for (let i = 0; i < s.count(12, 4) && s.left; i++) {
    const q = e.echoSparks.latest(i);
    if (!q.live || q.name !== a.name) continue;
    const j = q.id + floor(q.at * 77),
      side = rand(j + 7) < 0.76 ? q.c : -q.c;
    const spread = side * (3.8 + rand(j) * 4.24),
      back = 1.16 + rand(j + 9) * 4.25;
    const vx = q.vz * spread - q.vx * back,
      vz = -q.vx * spread - q.vz * back;
    const k = 1 - gate(q.age, 0.053, 0.383);
    s.kick(q.p, vx, 1.68 + rand(j + 12) * 4.62, vz, q.age, 27, i % 2 ? IVORY : h, 0.169, 1.66 * k, 0.067, SHINE);
    if (s.left && !s.low && i < 6)
      s.kick(q.p, -vx * 0.42, 5.21, -vz * 0.51, q.age, 31, STEEL, 0.154, 1.52 * k, 0.051, EDGE);
  }
}

// The trench follows recorded samples of the moving foot. No full-width
// decal. After the tip has passed, droplets cool into two offset lips.
export function asphalt(s, c, d, e) {
  const h = metal(d);
  for (let i = 0; i < e.lens.n && s.left; i++) {
    const q = e.lens.latest(i);
    if (!q.live || q.name !== 'scorchedAvenue' || !s.app.allows(q.name)) continue;
    const t = q.age,
      k = 1 - gate(t, 0.107, 0.682),
      p = q.p;
    s.axis(q.vx, q.vz);
    const seed = floor(30 * q.at);
    const f = out(3.76 * t),
      r = 0.15 + 0.59 * rand(11 + seed);
    s.line(p, s.at(p, 0, 0.009, -1.083), h, GRAIN, 0.235, 1.34 * k, 0.101, 0.45 * k, seed);
    for (let j = 0; j < s.count(2, 1) && s.left; j++) {
      const sign = j ? -1 : 1;
      const a = s.at(p, sign * (0.21 + f * r), 0.009, 0);
      const z = s.at(a, sign * 0.186, 0.013, -0.28 - 0.46 * rand(seed + 4 * j));
      s.line(a, z, j ? h : IVORY, j === 0 ? CHIP : THREAD, 0.182, 1.43 * k, 0.071, 0.36 * k, seed + j);
    }
    if (!s.low && s.left) {
      const a = s.at(p, r * (rand(seed * 3) < 0.5 ? -1 : 1), 0.023, -0.28);
      s.line(a, s.at(a, 0.091 * sin(seed), 0.21 + 0.46 * k, -0.21), IVORY, MIST, 0.224, k * 0.87);
    }
  }
}
