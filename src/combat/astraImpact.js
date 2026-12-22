import { FIRE_KIND } from '../render/firePalettes.js';

const { steel, fire, void: gold } = FIRE_KIND;
const { min, max, sin, cos, PI } = Math;
const BRASS = [6.2, 2.85, 0.37],
  CINDER = [6, 0.81, 0.08],
  WHITE = [5.2, 4.6, 3.45];
const sat = x => min(1, max(0, x));
const bloom = x => 1 - (1 - sat(x)) ** 3;

// Orient the ornament in the plane of the strike, never in screen space.
function mark(s, p, x, y, z, r, h, k) {
  s.mark(p.x + x * s.forward + z * s.right, y, p.z - x * s.right + z * s.forward, r, h, k);
}
function sparks(s, p, y, speed, lift, tint) {
  for (let i = 0; i < 6 && s.sparks; i++) {
    const side = (i % 2 ? 1 : -1) * speed * (1 - 0.09 * i);
    const f = 0.3 * speed * ((i % 3) - 1);
    s.dust(
      p.x,
      y,
      p.z,
      side * s.forward + f * s.right,
      lift + i * 0.61,
      f * s.forward - side * s.right,
      i % 2 ? '/' : '\\',
      tint,
      -13
    );
  }
}
function beat(a) {
  if (a?.beats)
    for (let i = a.beats.length - 1; i >= 0; i--) {
      const b = a.beats[i];
      if (b.flashed && !b.feint) return b;
    }
}

// Rake three tapering cuts off the leading paw. On the bite the two
// mandibles instead draw in until they meet just outside the muzzle.
function rend(s, p, side, jaw, t, h) {
  const n = jaw ? (s.astra.low ? 2 : 10) : s.astra.low ? 3 : 13,
    sweep = bloom((t + 0.11) * 6);
  for (let i = 0; i < n && s.limit; i++) {
    const u = i / n,
      k = sin(PI * u);
    for (let j = -1; j <= 1; j++) {
      if (jaw && j === 0) continue;
      const x = jaw ? side * (0.22 + 1.48 * u) : side * (3.2 * u * sweep + 0.14 * j);
      const y = p.y + (jaw ? j * (0.56 * k + 0.47 * (1 - sweep)) : 0.38 * j + 1.2 * u * u);
      const z = jaw ? -1.25 * u * u : 0.54 * k - u * u;
      mark(s, p, x, y, z, 0.49 - 0.19 * u, h * (1.67 - u), i < 2 ? steel : fire);
      if (jaw) mark(s, p, -x, y, z, 0.42, h * (1.55 - u), fire);
    }
  }
  if (t > -0.03 && t < 0.09) sparks(s, p, p.y, 6, 1, CINDER);
}

// Twin asymmetric swells from the grounded limb, with an open middle.
function scour(s, p, side, wing, t, h) {
  const n = s.astra.low ? 5 : 20,
    r = bloom((t + 0.025) * 3.8);
  const y = max(0.11, p.y - (wing ? 0.16 : 0.06));
  for (let i = 0; i < n && s.limit; i++) {
    const u = i / n,
      arch = sin(PI * u),
      x = side * (0.12 + r * (0.49 + 1.79 * arch));
    const z = (2 * u - 1) * r * (wing ? 3.05 : 1.92);
    const lift = wing ? u * u * r * 1.38 : arch * r * (0.25 + 0.18 * sin(u * 23));
    mark(s, p, x, y + lift, z, 0.55 - u * 0.16, h * (0.74 + arch), wing && i % 4 ? steel : fire);
  }
  if (t >= 0 && t < 0.12) sparks(s, p, y, 5.9, 2, CINDER);
}
function wyrm(s, d, age) {
  const a = d.brain?.action,
    b = beat(a),
    pt = d.rig?.pt;
  const t = b ? a.T - b.at - b.impactIn : age - 0.07;
  const h = sat((t + 0.14) * 12) * sat((0.345 - t) * 4.2) * sat((0.48 - age) * 9);
  if (!pt || h <= 0) return;
  const wi = a?.list?.[(b?.hit ?? 0) * 2]?.[2]?.wi ?? b?.wi ?? 0;
  const side = wi ? 1 : -1;
  if (s.fired === 'wingBuffet') {
    const w = pt.wings[wi];
    scour(s, w.tips[1], side, true, t, h);
    scour(s, w.tips[2], side, true, t, h * 0.72);
  } else if (s.fired === 'pounce' && !b?.hit) {
    if (t < -0.025) return;
    scour(s, pt.arms[0].toe, -1, false, t, h);
    scour(s, pt.arms[1].toe, 1, false, t, h);
  } else if (s.fired === 'tailLash' && b?.hit) {
    // The jab and sweep run along the articulated tail, even through its pivot.
    const tail = d.rig.tail,
      n = s.astra.low ? 5 : 20;
    const len = min(tail.n, b.hit === 1 ? 4 : 8);
    for (let i = 0; i < n && s.limit; i++) {
      const u = i / n,
        f = u * len,
        k = tail.n - Math.floor(f);
      const p = tail.p[k],
        q = tail.p[k - 1],
        v = f % 1;
      const x = p.x + v * (q.x - p.x),
        z = p.z + v * (q.z - p.z),
        y = p.y + v * (q.y - p.y);
      const barb = (0.41 + 0.25 * sin(5 * PI * u - 14 * t)) * (1 - u);
      s.mark(x, y, z, 0.59, h * (1.75 - u), fire);
      s.mark(x, y + barb, z, 0.38, h * (1.45 - u), i % 3 ? fire : steel);
    }
    if (t >= 0 && t < 0.1) sparks(s, tail.p[tail.n], tail.p[tail.n].y, 7, 1, CINDER);
  } else {
    const jaw = s.fired === 'pounce' || b?.hit === 2;
    rend(s, jaw ? pt.mouth : pt.arms[wi].toe, side, jaw, t, h);
  }
}

function saint(s, p, knee, t, h) {
  const n = s.astra.low ? 5 : 20,
    a = bloom((t + 0.11) * 5.4);
  const sweep = s.fired === 'genuflect' && !knee,
    rise = knee || s.fired === 'penance';
  const heavy = s.fired === 'longWalk';
  for (let i = 0; i < n && s.limit; i++) {
    const u = i / n,
      k = sin(PI * u),
      f = h * (1.52 - u * 0.78);
    for (let j = -1; j <= 1; j += 2) {
      let x, y, z;
      if (sweep) {
        x = j * (0.1 + a * 1.83 * u);
        y = max(0.12, p.y * 0.6) + k * 0.19;
        z = -u * u * 1.12;
      } else if (rise) {
        x = j * (0.14 + (knee ? 0.52 : 0.91) * k * a);
        y = p.y + (knee ? 1.4 : 2.1) * (0.56 * a - u);
        z = -0.74 * u * u;
      } else if (heavy) {
        const theta = 4.4 * u + 2.2 * a,
          r = 0.24 + a * (0.48 + k * 0.44);
        x = j * r * cos(theta);
        y = p.y + j * r * sin(theta);
        z = 0.44 * a - u * 1.38;
      } else {
        x = j * (0.09 + 1.36 * a * u);
        y = p.y + j * (0.56 * u - 0.34 * k);
        z = -0.69 * u * u;
      }
      mark(s, p, x, y, z, (heavy ? 0.46 : 0.34) - 0.12 * u, f, i < 3 ? steel : heavy || sweep ? fire : gold);
    }
  }
  if (t >= 0 && t < 0.082) sparks(s, p, p.y, rise ? 2.6 : heavy ? 7 : 4.8, rise ? 4.4 : 1.2, BRASS);
}
function idol(s, p, slap, cross, t, h) {
  const fly = s.fired === 'flyBy',
    snap = s.fired === 'flick';
  const a = bloom((t + 0.115) * 6),
    n = s.astra.low ? 5 : 20;
  for (let i = 0; i < n && s.limit; i++) {
    const u = i / n,
      k = sin(PI * u);
    for (let j = -1; j <= 1; j += 2) {
      let x, y, z;
      if (fly) {
        x = j * (0.48 + u * a * 1.27);
        y = p.y + 0.36 * k - 0.63 * u;
        z = -0.3 - 5.6 * a * u;
      } else if (snap || slap) {
        x = (u - 0.45) * a * (snap ? 2.44 : 1.98);
        y = p.y + (snap ? 0.71 * u - 0.25 : 0.1) + j * k * (snap ? 0.16 : 0.31);
        z = -0.41 + k * 0.51;
      } else {
        const theta = 2.8 * u - 1.4,
          r = (cross ? 1.16 : 0.73) * (0.19 + a * 0.81);
        x = j * r * cos(theta);
        y = p.y + r * sin(theta) * 0.78;
        z = -0.46 * u;
      }
      mark(s, p, x, y, z, (fly ? 0.48 : 0.31) - 0.13 * u, h * (1.62 - u), i % 5 < 2 ? gold : steel);
    }
  }
  if (t >= 0 && t < 0.085) sparks(s, p, p.y, cross ? 6.1 : 4, 0.65, WHITE);
}

function hauler(s, d, age) {
  const m = d.move,
    h = d.h,
    n = s.astra.low ? 5 : 20;
  if (m?.name !== s.fired || !h) return;
  if (s.fired === 'wheelie') {
    if (m.stage === 'start' || m.stage === 'fold' || !(h.speed > 0)) return;
    // The same lateral shift and travel axis as the rear-wheel strike.
    const k = m.stage === 'drift' ? sat(m.st / 0.22) : m.struck[0] ? 1 : 0;
    const x = h.x - m.dx * 0.6 + m.dz * m.side * 1.1 * k;
    const z = h.z - m.dz * 0.6 - m.dx * m.side * 1.1 * k;
    const f = sat(h.speed / 13);
    for (let i = 0; i < n && s.limit; i++) {
      const u = i / n,
        back = u * 4.62;
      for (let j = -1; j <= 1; j += 2) {
        const w = j * (0.14 + u * 0.84) - m.side * k * u * u;
        const px = x - m.dx * back + m.dz * w,
          pz = z - m.dz * back - m.dx * w;
        s.mark(px, 0.12 + u * (j > 0 ? 0.52 : 0.11), pz, 0.44 - 0.21 * u, f * (1.75 - u), i % 5 ? fire : steel);
        if (i % 7 === 1 && f > 0.55) s.dust(px, 0.16, pz, j * m.dz * 4, 2 + 3 * u, -j * m.dx * 4, '/', BRASS);
      }
    }
    return;
  }
  const arm = m.flashed[1] ? 1 : 0,
    p = h.P.fist[arm];
  const t = (m.t - m.def.hits[arm].at) / m.rate,
    a = bloom((t + 0.12) * 6);
  const f = a * sat((0.3 - t) * 5) * sat((0.48 - age) * 9);
  for (let i = 0; i < n && s.limit; i++) {
    const u = i / n,
      k = sin(u * PI);
    for (let j = -1; j <= 1; j += 2) {
      const x = j * (0.37 + a * (arm ? u * 1.31 : 0.53 * k));
      const y = p.y + (arm ? 1.64 * u * u - 0.45 * k : (i % 4) * 0.047);
      mark(s, p, x, y, -u * (arm ? 0.72 : 1.95), 0.52 - 0.19 * u, f * (1.72 - u), i % 6 < 2 ? steel : fire);
    }
  }
  if (t >= 0 && t < 0.11) sparks(s, p, p.y, arm ? 8 : 5, arm ? 2 : 1, BRASS);
}

export function impact(s, d, age) {
  const m = s.fired;
  if (s.level === 'cinderwood') {
    if (m !== 'clawCombo' && m !== 'tailLash' && m !== 'wingBuffet' && m !== 'pounce') return false;
    wyrm(s, d, age);
  } else if (s.level === 'interchange') {
    if (m !== 'combo' && m !== 'wheelie') return false;
    hauler(s, d, age);
  } else {
    const city = s.level === 'city';
    if (
      city
        ? m !== 'meetAndGreet' && m !== 'flick' && m !== 'flyBy'
        : s.level !== 'foundry' || (m !== 'genuflect' && m !== 'rebuke' && m !== 'longWalk' && m !== 'penance')
    )
      return false;
    const a = d.brain?.act,
      b = beat(a);
    const t = b ? a.t - b.impact : age - 0.09;
    const h = sat((t + 0.135) * 12) * sat(((m === 'flick' ? 0.18 : 0.31) - t) * 6) * sat((0.48 - age) * 9);
    if (h > 0) {
      const p = d._tipOk ? d._tip : s.cut;
      if (city) idol(s, p, b === a?.beats?.[1], b === a?.beats?.[2], t, h);
      else saint(s, p, m === 'genuflect' && b?.def?.part === 'kneeR', t, h);
    }
  }
  return true;
}
