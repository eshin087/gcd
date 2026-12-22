import { FIRE_KIND } from '../render/firePalettes.js';

// One short-lived drawing per release. These read the same matrices, hand,
// projectile and clocks used by the boss, but write only into Astra's pools.
const { steel, fire, void: glow } = FIRE_KIND;
const { sin, cos, min, max, abs, PI } = Math;
const TAU = PI * 2;
const MOON = [3.4, 4.8, 5.2],
  GOLD = [7.5, 3.25, 0.37],
  RUST = [7.1, 0.56, 0.13];
const sat = x => min(1, max(0, x));
const ease = x => 1 - (1 - sat(x)) ** 3;

// Lateral and axial offsets are in the released strike's local XZ plane.
// Vertical values are world heights, including on airborne landings.
function light(s, p, x, y, z, r, h, kind) {
  s.mark(p.x + x * s.forward + z * s.right, y, p.z - x * s.right + z * s.forward, r, h, kind);
}
function spray(s, p, x, y, z, vx, vy, vz, letter, tint, g = -10) {
  s.dust(
    p.x + x * s.forward + z * s.right,
    y,
    p.z - x * s.right + z * s.forward,
    vx * s.forward + vz * s.right,
    vy,
    -vx * s.right + vz * s.forward,
    letter,
    tint,
    g
  );
}
function time(s, d, age) {
  // The whoosh leads the hit. Use the actual beat to avoid premature
  // floor contact and to survive a held beat or a change of phase speed.
  const a = d.brain?.act;
  if (a?.name === s.fired) {
    for (let i = a.beats.length - 1; i >= 0; i--) {
      const b = a.beats[i];
      if (b.flashed && !b.feint) return a.t - b.impact;
    }
  }
  return age - 0.12;
}

// Red Meridian. Draw the curved wake backwards from the actual blade,
// catching both the upright sweeping cut and its low, spinning return.
function meridian(s, d, t) {
  if (!d._tipOk || t > 0.19) return;
  const p = d._tip,
    q = d._tipPrev,
    o = d.position;
  const x = p.x - o.x,
    z = p.z - o.z,
    y = max(0.18, p.y);
  const sweep = (p.x - q.x) * z - (p.z - q.z) * x;
  if (s.redStamp !== s.releaseAt || (abs(sweep) > 0.025 && t < 0.045)) {
    s.redTurn = sweep >= 0 ? 1 : -1;
    s.redStamp = s.releaseAt;
  }
  const low = d.brain?.act?.beats?.[1]?.flashed;
  const h = sat((t + 0.13) * 13) * sat((0.19 - t) * 7);
  const span = (low ? 2.55 : 1.81) * ease((t + 0.12) * 6),
    n = s.astra.low ? 5 : 18;
  for (let i = 0; i < n && s.limit; i++) {
    const u = i / n,
      theta = -s.redTurn * span * u;
    const c = cos(theta),
      a = sin(theta),
      k = sin(PI * u);
    const rx = x * c + z * a,
      rz = z * c - x * a;
    const py = y + (low ? 0.08 : 0.48) * k;
    const g = h * (1 - u * u),
      r = 1 + 0.15 * k * sin(3 * PI * u);
    s.mark(o.x + rx, py, o.z + rz, 0.49 - 0.16 * u, 1.7 * g, i % 5 ? fire : steel);
    s.mark(o.x + rx * r, py + 0.36 * k, o.z + rz * r, 0.46, g * 1.32, glow);
    if (i % 6 === 2 && t > -0.03) s.dust(o.x + rx, py, o.z + rz, 1.7 * rx, 2.2, 1.7 * rz, '/', RUST);
  }
}

// Scissor. The two real blade axes stay separate until their points cross.
function scissor(s, d, t) {
  if (!d._tipOk || !d._offTip || t > 0.21) return;
  const h = sat((t + 0.135) * 14) * sat((0.21 - t) * 6);
  const n = s.astra.low ? 5 : 16;
  for (let j = -1; j <= 1; j += 2) {
    const a = j < 0 ? d._offTip : d._tip,
      b = j < 0 ? d._offHilt : d._hilt;
    for (let i = 0; i < n && s.limit; i++) {
      const u = i / n,
        side = j * u * u * (0.26 + 1.03 * ease((t + 0.08) * 7));
      const x = a.x + (b.x - a.x) * u + s.forward * side;
      const z = a.z + (b.z - a.z) * u - s.right * side;
      const y = a.y + (b.y - a.y) * u + sin(PI * u) * (0.08 + j * 0.17);
      s.mark(x, y, z, 0.46 - 0.18 * u, (1.83 - u) * h, i < 4 ? steel : glow);
      if (!s.astra.low && i % 4 === 2) s.mark(x, y + 0.18, z, 0.26, h, steel);
    }
    if (abs(t) < 0.08) spray(s, a, 0, a.y, 0, 4.3 * j, 1.4, 1.3, '/', MOON);
  }
}

function rift(s, d, age) {
  const list = d.fx?.crescents;
  if (!list) return;
  let n = 0;
  for (let i = 0; i < list.length; i++) if (list[i].alive && list[i].attack === 'rift') n++;
  if (!n) return;
  const steps = min(13, Math.floor(s.limit / n)),
    fade = sat((0.48 - age) * 8);
  for (let k = 0; k < list.length && s.limit; k++) {
    const q = list[k];
    if (!q.alive || q.attack !== 'rift') continue;
    // On the actual fracture, never in front of its live head. Each
    // fissure tears open with a hot seam and a broken, lifted violet lip.
    for (let i = 0; i < steps; i++) {
      const u = i / steps,
        a = u * min(2.9, q.age * q.speed),
        w = 1 - u;
      const tooth = sin(13 * u + k) * sin(9 * u),
        side = (0.11 + 0.31 * u) * tooth;
      const x = q.x - q.dx * a + q.dz * side,
        z = q.z - q.dz * a - q.dx * side;
      s.mark(x, 0.11 + abs(tooth) * w * 0.49, z, 0.37 + 0.22 * w, fade * (0.47 + w * 1.13), i % 3 ? glow : fire);
      if (i === 1) s.dust(x, 0.18, z, 2.7 * tooth * q.dz, 2.8 + tooth, -2.7 * tooth * q.dx, '/', RUST);
    }
  }
}

function darkStar(s, age) {
  // The mark is frozen at the flash. Four inward hooks fold down toward
  // the locked point, then flatten and race out through the burst.
  const p = s.cut,
    n = s.astra.low ? 2 : 10;
  const t = age - 0.17,
    k = ease(max(0, t) / 0.32),
    fade = sat((0.3 - t) * 5);
  for (let j = 0; j < 4 && s.limit; j++) {
    for (let i = 0; i < n; i++) {
      const u = i / n,
        theta = (j * PI) / 2 + 1.23 * u + 0.4 + age * 4.6;
      const r = (t < 0 ? 0.42 - t * 10.2 : 0.42 + k * 2.37) + u * (1.15 - 1.77 * k);
      const x = cos(theta) * r,
        z = sin(theta) * r,
        h = sin(u * PI);
      const y = 0.19 + (1 - k) * (u * 1.81 + 0.21 * h) + 0.33 * h;
      s.mark(p.x + x, y, p.z + z, 0.59 - 0.26 * u, fade * (1.5 - u * 0.61), i === 0 ? steel : glow);
      if (i === 0 && t > 0 && t < 0.12) s.dust(p.x + x, y, p.z + z, x * 2, 2, z * 2, '*');
    }
  }
}

function grasp(s, d, t) {
  // A set of four independent knuckles closes over the extended hand.
  const p = d._tipOk ? d._tip : s.cut,
    n = s.astra.low ? 2 : 10;
  const k = ease((t + 0.09) / 0.19),
    h = sat((t + 0.13) * 12) * sat((0.27 - t) * 6.2);
  for (let j = 0; j < 4 && s.limit; j++) {
    const a = (PI * (j + 0.5)) / 2 + k * 0.41;
    for (let i = 0; i < n; i++) {
      const u = i / n,
        r = 0.14 + u * (1.07 - 0.65 * k) + 0.23 * sin(PI * u);
      const x = r * cos(a),
        y = p.y + r * sin(a);
      const z = -0.48 + u * 1.09 + k * (0.32 * u - 0.49 * u ** 4);
      light(s, p, x, y, z, 0.34 + 0.07 * u, h * (1 + 0.48 * u), u > 0.74 ? steel : glow);
      if (i === n - 1 && t > 0 && t < 0.1) spray(s, p, x, y, z, x * 3.4, 1.87, 0.5, '+', GOLD);
    }
  }
}

function votive(s, d, t) {
  const p = d._tipOk ? d._tip : s.cut,
    n = s.astra.low ? 5 : 19;
  const k = ease((t + 0.13) * 6),
    h = sat((t + 0.14) * 11) * sat((0.24 - t) * 5.4);
  for (let j = -1; j <= 1; j += 2) {
    for (let i = 0; i < n && s.limit; i++) {
      const u = i / n,
        a = u * TAU * 0.91 - t * 8;
      const r = j * (0.22 + u * 0.8) * (1 + 0.27 * sin(PI * u));
      const x = r * cos(a),
        y = p.y + r * sin(a),
        z = 0.22 - u * (0.87 + 1.62 * k);
      light(s, p, x, y, z, 0.58 - 0.23 * u, h * (1.55 - u), i < 3 ? steel : j < 0 ? fire : glow);
      if (i === 3 && t < 0.1) spray(s, p, x, y, z, j * 4.4, 1.8, -5, '-', GOLD);
    }
  }
}

// Descent shears the floor around the knee. Low fragments, staggered
// heights and contact shadows instead of a raised wall around the hero.
function descent(s, d, t) {
  if (t < 0 || t > 0.35) return;
  const p = d.position,
    k = ease(t * 3.2),
    h = sat(1.68 - 5.05 * t);
  const n = s.astra.low ? 2 : 8;
  for (let j = 0; j < 5 && s.limit; j++) {
    const a = 0.19 + (j * TAU) / 5,
      dx = cos(a),
      dz = sin(a);
    for (let i = 0; i < n; i++) {
      const u = i / n,
        f = sin((i + 2) * 3.8 + j);
      const r = 0.49 + (0.92 + 2.19 * u) * k,
        side = 0.23 * k * f;
      const x = dx * r + dz * side,
        z = dz * r - dx * side;
      const y = 0.2 + max(0, t * (3.1 + 9.4 * u + f) - 23 * t * t);
      light(s, p, x, y, z, 0.79 - 0.2 * u, (1.96 - u * 0.34) * h, i === n - 1 ? glow : fire);
      if (i === 1 && t < 0.17) spray(s, p, x, y, z, dx * 4, 2.2 + f, dz * 4, '/', GOLD);
    }
  }
}

function choir(s, d, age) {
  const slots = d.parts?.arsenal?.M,
    p = s.cut;
  const t = age - 0.17,
    k = ease(t * 3.8),
    h = sat((0.3 - t) * 5);
  // Draw highlights at actual missile noses. Never light a missile that
  // is still in its launcher, already cut, or reusing a different slot.
  if (slots)
    for (let i = 0; i < slots.length && s.limit; i++) {
      const slot = slots[i],
        m = slot.rec;
      if (!m?.alive || slot.id !== m.id || m.t < m.T * (m.hold || 0)) continue;
      s.mark(m.x, m.y, m.z, 0.49, 1.47 * h, steel);
    }
  if (t < 0) return;
  const n = s.astra.low ? 2 : 6;
  for (let j = 0; j < 5 && s.limit; j++) {
    const a = 0.3 + (TAU * j) / 5,
      dx = cos(a),
      dz = sin(a);
    for (let i = 0; i < n && s.limit; i++) {
      const u = i / n,
        r = 0.49 + (0.89 + u * 1.39) * k;
      const y = 0.24 + (1.17 + 0.27 * (j % 3)) * sin(PI * u) * (1 - k * 0.48);
      s.mark(p.x + r * dx, y, p.z + r * dz, 0.53 - u * 0.14, h * (1.72 - 0.52 * u), i === n - 1 ? steel : glow);
      if (i === n - 1 && t < 0.07) s.dust(p.x + r * dx, y, p.z + r * dz, dx * 3.6, 2.6, dz * 3.6, '*', GOLD);
    }
  }
}

function backhand(s, d, t) {
  if (!d._tipOk) return;
  const p = d._tip,
    q = d._tipPrev;
  const speed = (p.x - q.x) * s.forward - (p.z - q.z) * s.right;
  if (s.slapAt !== s.releaseAt || (t < 0.03 && abs(speed) > 0.035)) {
    s.slapAt = s.releaseAt;
    s.slap = speed < 0 ? 1 : -1;
  }
  const k = ease((t + 0.13) * 6),
    h = sat((0.2 - t) * 6.4) * sat((t + 0.13) * 12);
  const n = s.astra.low ? 5 : 19;
  for (let i = 0; i < n && s.limit; i++) {
    const u = i / n,
      arc = sin(PI * u);
    const x = s.slap * sin(u * 1.43) * (0.27 + 1.36 * k),
      z = arc * 0.53 - u * 0.43;
    const y = p.y + (0.34 + 0.49 * k) * u;
    light(s, p, x, y, z, 0.48 - 0.16 * u, h * (1.58 - u), steel);
    light(s, p, x, y - 0.39 * arc, z - 0.14, 0.64 - 0.36 * u, h * (1.27 - u * 0.56), glow);
    if (i % 6 === 1 && abs(t) < 0.075) spray(s, p, x, y, z, -4.1 * s.slap, 1.25 + u, 1.71, '-', MOON);
  }
}

function applause(s, d, t) {
  if (t < 0) return;
  const p = d.position,
    n = s.astra.low ? 5 : 19;
  const k = ease(t * 2.97),
    h = sat((0.34 - t) * 4);
  // Two thin, broken pressure fronts run sideways from the clap,
  // carrying a few tumbling shards. Leave the lane to gcd open.
  for (let j = -1; j <= 1; j += 2) {
    for (let i = 0; i < n && s.limit; i++) {
      const u = i / n,
        a = 3.65 * u + 0.45,
        w = 1 - (2 * u - 1) ** 2;
      const x = j * (0.25 + k * (2.24 + 0.96 * w));
      const y = p.y + 1.01 + (1 - 0.44 * k) * sin(a) * 0.9;
      const z = 0.53 + cos(a) * (0.38 + k * 1.23);
      light(s, p, x, y, z, 0.38 + 0.21 * k, h * (1.01 + w * 0.46), i % 5 === 2 ? glow : steel);
      if (i % 7 === 3 && t < 0.15) spray(s, p, x, y, z, j * 6, 3.3 * u, 1.32 * z, '/', MOON, -12);
    }
  }
}

function meteor(s, d, t) {
  const p = d.position,
    n = s.astra.low ? 5 : 19;
  const k = ease(t * 3.1),
    h = sat((0.35 - t) * 4) * sat((t + 0.135) * 11);
  // The same pair of streaks folds over on impact and unrolls across
  // the asphalt as a spray of hot fragments.
  for (let j = -1; j <= 1; j += 2) {
    for (let i = 0; i < n && s.limit; i++) {
      const u = i / n,
        tooth = sin(i * 1.98);
      const x = j * (0.3 + 0.29 * u + k * (0.4 + 2.5 * u + 0.19 * tooth));
      const y = 0.18 + (1 - k) * (p.y + 2.27 * u) + k * (1 - k) * (0.25 + tooth * 1.67);
      const z = (1 + u) * (k - 0.4) + 0.26 * k * tooth;
      light(s, p, x, max(0.1, y), z, 0.67 - 0.24 * u, (1.45 - u * 0.6) * h, i % 4 ? glow : steel);
      if (i % 8 === 2 && t >= 0 && t < 0.13) spray(s, p, x, y, z, j * 5.2, 3.4 + tooth, 0.7, '/', RUST);
    }
  }
}

function ladder(s, d, t) {
  const p = d._tipOk ? d._tip : s.cut,
    n = s.astra.low ? 5 : 18;
  const k = ease((t + 0.1) * 6),
    h = sat((0.22 - t) * 5.8) * sat((t + 0.13) * 12);
  for (let j = -1; j <= 1; j += 2) {
    for (let i = 0; i < n && s.limit; i++) {
      const u = i / n,
        x = j * (0.14 + sin(PI * u) * (0.27 + 0.46 * k));
      const y = p.y + u * (0.67 + k * 1.34),
        z = -u * u * (0.32 + k * 0.96);
      light(s, p, x, y, z, 0.47 - u * 0.16, h * (1.59 - u), i % 6 < 2 ? steel : glow);
      if (i % 8 === 1 && t < 0.06) spray(s, p, x, y, z, x * 1.3, -2.6, -0.27, '.', MOON, -6);
    }
  }
}

function brushFire(s, d, t) {
  const kick = d.brain?.act?.beats?.[1]?.flashed;
  const p = kick ? d.position : d._tipOk ? d._tip : s.cut;
  const k = ease((t + 0.13) * 4.8),
    h = sat((0.28 - t) * 5.3) * sat((t + 0.13) * 13);
  const n = s.astra.low ? 3 : 14;
  for (let j = 0; j < 3 && s.limit; j++) {
    for (let i = 0; i < n; i++) {
      const u = i / n,
        w = sin(u * PI);
      const angle = kick ? 2.7 * k - 1.32 - 2.31 * u + j * 0.32 : (j * TAU) / 3 + 0.79 * u;
      const r = kick ? 1.05 + j * 0.49 + w * 0.53 : 0.08 + k * u * 0.56;
      const x = r * sin(angle),
        z = kick ? r * cos(angle) : 0.12 - u * 0.99;
      const y = kick ? 0.21 + (0.27 + j * 0.29) * w + u ** 4 * 0.35 : p.y + r * cos(angle);
      light(s, p, x, y, z, 0.54 - u * 0.27, h * (1.42 - 0.77 * u), i === 0 ? steel : glow);
      if (i === 2 && t > -0.02 && t < 0.14) spray(s, p, x, y, z, x, 2.12, z, '/');
    }
  }
}

function greatPearl(s, d, t) {
  if (t < 0 || t > 0.35) return;
  const p = d.position,
    k = ease(t * 3.1),
    h = sat((0.35 - t) * 4.6);
  const n = s.astra.low ? 2 : 8;
  // Five hollow lobes peel out of the dropped pearl and rain down.
  for (let j = 0; j < 5 && s.limit; j++) {
    const a = (TAU * j) / 5 + 0.47 * k;
    for (let i = 0; i < n; i++) {
      const u = i / n,
        w = sin(PI * u),
        r = 0.5 + k * (1.58 + w * 0.98);
      const th = a + u * 0.96;
      const x = cos(th) * r,
        z = sin(th) * r;
      const y = 0.19 + w * max(0, t * (12 + (j % 3)) - t * t * 39);
      light(s, p, x, y, z, 0.46 + w * 0.14, h * (1.4 - w * 0.29), i === n >> 1 ? steel : glow);
      if (i === 1 && t < 0.12) spray(s, p, x, y, z, x * 1.54, 3.82, z * 1.54, '.', MOON, -14);
    }
  }
}

function haymaker(s, d, age) {
  const p = d.h?.P?.fist?.[1];
  const m = d.move;
  if (!p || m?.name !== 'haymaker') return;
  const hit = m.struck[0],
    n = s.astra.low ? 3 : 13;
  const t = hit ? age : (m.t - m.def.hits[0].at) / m.rate;
  const k = ease((t + 0.17) * 5.89),
    h = sat((0.24 - t) * 6) * k;
  for (let j = -1; j <= 1; j++) {
    for (let i = 0; i < n && s.limit; i++) {
      const u = i / n,
        x = -u * k * (1.71 + j * 0.19);
      const y = p.y + j * (0.32 + 0.38 * u) + 0.46 * u * u;
      const z = 0.11 + 0.27 * sin(PI * u) - k * u * u * 1.3;
      light(s, p, x, y, z, 0.62 - 0.24 * u, (1.56 - u) * h, j ? fire : steel);
      if (hit && i === 1 && age < 0.11) spray(s, p, x, y, z, 5.42, 1.3 + j * 2, j + 1, '-', GOLD);
    }
  }
}

function stomp(s, d, age) {
  const p = d.h?.P?.foot?.[1];
  if (!p || !d.move?.struck?.[0]) return;
  const k = ease(age * 2.68),
    h = sat((0.43 - age) * 4),
    n = s.astra.low ? 2 : 7;
  // A hot tread splits six seams into the road. The seams stay on the
  // paving and the material kicked up from each is separate from it.
  for (let j = 0; j < 6 && s.limit; j++) {
    const a = 0.3 + (j * TAU) / 6;
    for (let i = 0; i < n && s.limit; i++) {
      const u = i / n,
        r = 0.45 + k * u * (2.5 + 0.52 * sin(j * 2.3));
      const th = a + 0.14 * sin(i * 2.8 + j);
      const x = sin(th) * r,
        z = cos(th) * r;
      light(s, p, x, 0.23 + 0.19 * u, z, 0.87 - u * 0.26, (2.13 - 0.47 * u) * h, i === n - 1 ? steel : fire);
      if (i === 1 && age < 0.13) spray(s, p, x, 0.2, z, x * 4.4, 3.8, z * 4.4, '/', GOLD, -13);
    }
  }
}

function maw(s, d, age) {
  const p = d.rig?.pt?.mouth;
  const a = d.brain?.action;
  if (!p || a?.name !== 'blackMaw') return;
  const held = a.phase.startsWith('windup');
  const n = s.astra.low ? 2 : 10,
    k = held ? 0 : ease(age * 11);
  const h = held ? 0.56 * sat(8 * age) : sat((0.31 - age) * 4.8);
  // A brief inverted pair closes against the lower fangs. The tips
  // shear away into the air as the black bite recoils.
  for (let j = 0; j < 4 && s.limit; j++) {
    const side = j % 2 ? -1 : 1,
      top = j < 2 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const x = side * (0.43 + u * 0.95 + 0.57 * sin(PI * u) + k * 0.29);
      const y = p.y + top * ((1 - k) * 0.91 + u * 1.06);
      const z = 0.32 - 1.43 * u;
      light(s, p, x, y, z, 0.77 - u * 0.34, h * (1.55 - 0.67 * u), i < 2 ? steel : fire);
      if (i === 1 && !held && age < 0.13) spray(s, p, x, y, z, side * 6.8, top * 3.1, 0.77, '/', GOLD);
    }
  }
}

function roar(s, d, age) {
  const p = d.rig?.pt?.mouth;
  if (!p || d.brain?.action?.phase !== 'roar') return;
  const n = s.astra.low ? 5 : 19,
    k = ease(age * 2.07),
    h = sat((0.48 - age) * 3.56);
  // Leave the original warning ring on the ground. The roar travels
  // above it in two broad, scalloped lobes of incandescent breath.
  for (let j = -1; j <= 1; j += 2) {
    for (let i = 0; i < n && s.limit; i++) {
      const u = i / n,
        a = (u - 0.5) * 2.5;
      const r = 0.78 + k * (2.96 + 0.41 * sin(PI * u * 5));
      const x = j * r * cos(a),
        y = p.y + r * sin(a) * 0.52 - k * 0.79;
      const z = 0.32 + k * (3.21 - 1.18 * cos(a));
      light(s, p, x, y, z, 0.41 + k * 0.26, h * (0.46 + 0.74 * cos(a)), i % 8 === 2 && k > 0.4 ? steel : fire);
      if (i % 8 === 3 && age < 0.17) spray(s, p, x, y, z, x * 1.96, 1.83 + 2.7 * sin(a), 3.44, '.', GOLD);
    }
  }
}

export function tempest(s, d, age) {
  switch (s.fired) {
    case 'meridian':
      meridian(s, d, time(s, d, age));
      break;
    case 'scissor':
      scissor(s, d, time(s, d, age));
      break;
    case 'rift':
      rift(s, d, age);
      break;
    case 'star':
      darkStar(s, age);
      break;
    case 'layHands':
      grasp(s, d, time(s, d, age));
      break;
    case 'votiveFist':
      votive(s, d, time(s, d, age));
      break;
    case 'descent':
      descent(s, d, time(s, d, age));
      break;
    case 'choir':
      choir(s, d, age);
      break;
    case 'backhand':
      backhand(s, d, time(s, d, age));
      break;
    case 'applause':
      applause(s, d, time(s, d, age));
      break;
    case 'meteor':
      meteor(s, d, time(s, d, age));
      break;
    case 'moonLadder':
      ladder(s, d, time(s, d, age));
      break;
    case 'burningBrush':
      brushFire(s, d, time(s, d, age));
      break;
    case 'greatPearl':
      greatPearl(s, d, time(s, d, age));
      break;
    case 'haymaker':
      haymaker(s, d, age);
      break;
    case 'stomp':
      if (s.level !== 'interchange') return false;
      stomp(s, d, age);
      break;
    case 'blackMaw':
      maw(s, d, age);
      break;
    case 'roar':
      roar(s, d, age);
      break;
    default:
      return false;
  }
  return true;
}
