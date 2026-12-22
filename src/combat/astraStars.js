// Round 09. All shapes live in the attacker’s facing plane or on a drawn limb.
// The outer loops distribute the low budget across the same strokes.
import { FIRE_KIND } from '../render/firePalettes.js';

const { steel, fire, void: glow } = FIRE_KIND;
const { sin, cos, max, min, PI } = Math;
const MINT = [1.34, 5.2, 3.24],
  STAR = [4.5, 2.0, 6.2],
  ICE = [3.9, 4.8, 5.2],
  RED = [6.9, 0.64, 0.22];
const clamp = x => max(0, min(x, 1));
const ease = x => 1 - (1 - clamp(x)) ** 3;

function draw(s, p, x, y, z, r, h, kind) {
  s.mark(p.x + s.forward * x + s.right * z, y, p.z - s.right * x + s.forward * z, r, h, kind);
}

function flick(s, p, x, y, z, vx, vy, vz, letter, tint, g = -11) {
  if (!s.sparks) return;
  s.dust(
    p.x + s.forward * x + s.right * z,
    y,
    p.z - s.right * x + s.forward * z,
    s.forward * vx + s.right * vz,
    vy,
    -s.right * vx + s.forward * vz,
    letter,
    tint,
    g
  );
}

// The blade drags a tapering meteor tail down. Two cracks sweep out
// across the floor under its point only after the flip lands.
function skyfall(s, p, t, h) {
  const n = s.astra.low ? 5 : 20,
    k = ease(t * 5.1),
    foot = max(0.12, p.y * (1 - k));
  for (let j = -1; j <= 1; j += 2) {
    for (let i = 0; i < n; i++) {
      const u = i / n,
        w = sin(PI * u),
        flare = k * (1.97 * u + 0.24);
      const x = j * (flare + (0.12 + w * 0.21) * (1 - k));
      const y = foot + (1 - k) * u * 2.24 + w * (0.14 + k * 0.21 * sin(u * 17) ** 2);
      const z = -1.13 * u + 0.35 * w * k;
      draw(s, p, x, y, z, 0.59 - u * 0.31, h * (1.68 - u), i < n * 0.22 ? steel : glow);
      if (t > 0 && t < 0.11 && i % 7 === 2) flick(s, p, x, y, z, j * (1.7 + u), 2 + 2.5 * w, z, '*', STAR, -18);
    }
  }
}

function reap(s, p, t, h) {
  const k = ease((t + 0.12) * 3.85),
    n = s.astra.low ? 5 : 20;
  for (let i = 0; i < n; i++) {
    const u = i / n,
      w = sin(PI * u),
      a = 3.8 * k - 1.63 - 3.56 * u;
    const x = sin(a),
      z = cos(a),
      r = 1.72 + 0.7 * w + 0.4 * k;
    draw(s, p, x * r, 0.16 + 0.28 * w, z * r, 0.4 + 0.17 * w, (1.68 - u) * h, u < 0.3 ? steel : glow);
    const tooth = 0.1 + 0.31 * sin(u * 6 * PI) ** 2;
    draw(s, p, x * (r - tooth), 0.13 + tooth, z * (r - tooth), 0.33, h * w, fire);
    if (i % 5 === 1 && t < 0.15) flick(s, p, x * r, 0.18, z * r, 4 * z, 1.5, -4 * x, '/', RED);
  }
}

// Alternating cuts roll into a rising pair. Close both wakes into
// narrow channels on the final thrust.
function tides(s, d, beat, k, h) {
  const n = s.astra.low ? 5 : 19,
    thrust = beat >= 4;
  for (let j = -1; j <= 1; j += 2) {
    const p = j < 0 && d._tipOk && d._offTip ? d._offTip : d._tipOk ? d._tip : s.cut;
    for (let i = 0; i < n; i++) {
      const u = i / n,
        w = sin(u * PI),
        dir = beat === 1 ? -j : j;
      const x = dir * (thrust ? 0.1 + 0.28 * w : k * u * 1.82);
      const z = thrust ? -u * 1.83 : -0.78 * u * u;
      const y = p.y + (thrust ? w * 0.18 : beat === 2 ? -1.33 * u : dir * (w * 0.42 - 0.28 * u));
      draw(s, p, x, y, z, 0.46 - u * 0.19, (1.65 - 0.93 * u) * h, i < n * 0.2 ? steel : glow);
      if (i === 3 && k < 0.99) flick(s, p, x, y, z, dir * 2.1, 2.3, -1, '~', STAR);
    }
  }
}

function eclipse(s, p, beat, k, h) {
  const n = s.astra.low ? 5 : 20,
    sign = beat % 2 ? -1 : 1;
  // Opposing arcs leave the face visible through the hollow.
  for (let j = -1; j <= 1; j += 2) {
    for (let i = 0; i < n; i++) {
      const u = i / n,
        a = sign * (k * 2.3 - u * 2.58),
        w = sin(u * PI);
      const r = 0.56 + 0.98 * k + 0.23 * w;
      const x = j * r * cos(a),
        y = 1.46 + j * 0.73 * r * sin(a),
        z = 0.61 + 0.37 * j * sin(a);
      draw(s, p, x, y, z, 0.29 + w * 0.27, (1.48 - u * 0.66) * h, u < 0.12 ? steel : j < 0 ? glow : fire);
      if (i % 8 === 1 && k < 0.98) flick(s, p, x, y, z, x * 1.9, y - 1, 0.1, '.', j < 0 ? STAR : RED, -3);
    }
  }
}

function pinwheel(s, d, beat, k, h) {
  const n = s.astra.low ? 2 : 10;
  for (let j = 0; j < 4; j++) {
    const p = j % 2 && d._tipOk && d._offTip ? d._offTip : d._tipOk ? d._tip : s.cut;
    for (let i = 0; i < n; i++) {
      const u = (i + 1) / n,
        cross = beat === 3;
      const a = j * PI * 0.5 + (cross ? PI * 0.25 : (beat === 1 ? -1 : 1) * (k * 2.48 - u * 1.36));
      const r = u * (0.28 + k * (cross ? 1.28 : 0.82)),
        x = cos(a) * r,
        y = p.y + sin(a) * r;
      draw(s, p, x, y, -0.28 * u, 0.29 + u * 0.19, (0.66 + u) * h, i === n - 1 ? steel : glow);
      if (i === n - 1 && k < 0.98) flick(s, p, x, y, 0, x * 3, (y - p.y) * 3, 0, '+', STAR, -4);
    }
  }
}

function bite(s, p, k, h) {
  const n = s.astra.low ? 2 : 10;
  for (let j = 0; j < 4; j++) {
    const side = j % 2 ? 1 : -1,
      top = j < 2 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const u = i / n,
        x = side * (0.16 + 0.74 * u),
        z = 0.19 - u * u * 1.3;
      const y = p.y + top * ((1 - k) * 0.61 + 0.48 * sin(u * 2.35));
      draw(s, p, x, y, z, 0.24 + sin(PI * u) * 0.26, h * (1.76 - u), i < n * 0.28 ? steel : glow);
      if (i === 0 && k > 0.86 && k < 1) flick(s, p, x, y, z, side * 3.8, top * 2.3, 0.67, '*', MINT, -4);
    }
  }
}

function tail(s, p, t, h) {
  const n = s.astra.low ? 5 : 19,
    k = ease((t + 0.12) * 3.4);
  for (let i = 0; i < n; i++) {
    const u = i / n,
      a = 1.83 - k * 4.1 + 3.5 * u,
      w = sin(u * PI);
    const x = sin(a),
      z = cos(a),
      r = 2.21 - 0.71 * u * u;
    const y = 0.14 + 0.15 * w + u ** 4 * 0.97;
    draw(s, p, x * r, y, z * r, 0.46 + 0.17 * w, h * (1.49 - u * 0.62), glow);
    draw(s, p, x * (r + 0.29 * w), y + 0.13 * w, z * (r + 0.29 * w), 0.27, h * (1.52 - u), steel);
    if (i % 4 === 2 && t < 0.12) flick(s, p, x * r, y, z * r, -2.8 * z, 2.36, 2.8 * x, ',', MINT, -7);
  }
}

function paws(s, p, beat, k, h) {
  const n = s.astra.low ? 3 : 13;
  for (let j = -1; j <= 1; j++) {
    for (let i = 0; i < n; i++) {
      const u = i / n,
        w = sin(PI * u),
        finish = beat >= 2;
      const x = finish ? j * (0.18 + 1.24 * k * u) : (beat ? -1 : 1) * (u * k * 1.1 + j * 0.17);
      const y = p.y + (finish ? w * 0.57 - 0.82 * u : j * 0.21 * (1 + u) - u * 0.42 + w * 0.34);
      draw(s, p, x, y, -u, 0.42 - 0.18 * u, h * (1.59 - u), i < n * 0.27 ? steel : glow);
      if (i === 2 && k < 0.97) flick(s, p, x, y, -u, j * 3.4, 1.7, -1.1, '/', MINT);
    }
  }
}

// Each clone sends a separate attack with its own position and impact time.
function leaves(s, age) {
  const p = s.cut,
    n = s.astra.low ? 5 : 19,
    k = ease(age * 2.76),
    h = clamp((0.36 - age) * 5.15);
  for (let j = -1; j <= 1; j += 2) {
    for (let i = 0; i < n; i++) {
      const u = i / n,
        w = sin(PI * u),
        x = j * (u * 1.25 + k * 0.77);
      const z = -0.8 * u + (i % 2 ? 1 : -1) * w * 0.38;
      const y = 0.13 + (1 - k) * u * 1.73 + w * 0.54;
      draw(s, p, x, y, z, 0.34 + w * 0.17, h * (1.63 - u), i % 2 ? glow : steel);
      if (i % 8 === 2 && age < 0.13) flick(s, p, x, y, z, j * 1.8, 2.8 * w, z, ',', MINT, -9);
    }
  }
}

function sparks(s, p, beat, k, h) {
  const n = s.astra.low ? 2 : 8;
  for (let j = 0; j < 5; j++) {
    const a = j * 1.257 + beat * 0.63;
    for (let i = 0; i < n; i++) {
      const u = (i + 1) / n,
        r = u * (0.19 + k * (1.12 + (j % 2) * 0.46));
      const b = a + 0.21 * sin(i * 2.3 + j),
        x = cos(b) * r,
        y = p.y + sin(b) * r * 0.71;
      draw(s, p, x, y, -0.37 * u, 0.47 - u * 0.2, h * (1.62 - u * 0.52), i === n - 1 ? steel : fire);
      if (i === n - 1 && k < 0.99) flick(s, p, x, y, 0, x * 3, (y - p.y) * 3, 0.2, '*', RED);
    }
  }
}

function plant(s, p, beat, t, k, h) {
  const n = s.astra.low ? 5 : 19;
  for (let j = -1; j <= 1; j += 2) {
    for (let i = 0; i < n; i++) {
      const u = i / n,
        w = sin(u * PI),
        r = ease(t * 4.3) * 2.27;
      const x = j * (beat ? 0.24 + r * u : 0.14 + k * w * 0.54);
      const y = beat ? 0.12 + w * (max(0, -t * 11) + 0.38 * sin(14 * u) ** 2) : p.y + k * 0.56 - u * 1.18;
      const z = beat ? 0.58 + 0.39 * w : -0.41 * u;
      draw(s, p, x, y, z, 0.48 - 0.12 * u, h * (1.46 - u * 0.5), beat && i % 3 ? fire : steel);
      if (beat && i % 7 === 2 && t > 0 && t < 0.13) flick(s, p, x, y, z, j * 2.9, 2 + w * 3, 0, '/', RED, -20);
    }
  }
}

function palms(s, d, k, h) {
  const n = s.astra.low ? 5 : 20;
  for (let j = -1; j <= 1; j += 2) {
    const p = d.tellPoint(j < 0 ? 'fistR' : 'fistL', s.astra.tip);
    for (let i = 0; i < n; i++) {
      const u = i / n,
        w = sin(PI * u),
        x = j * (0.09 + k * w * 1.2),
        y = p.y + (2 * u - 1) * k;
      draw(s, p, x, y, k * 0.74 - w * 0.43, 0.28 + w * 0.23, h * (0.62 + w), i % 5 ? steel : glow);
      if (i % 7 === 2 && k < 0.97) flick(s, p, x, y, 0, j * 3.7, (u - 0.5) * 5, 2.2, '-', ICE, -5);
    }
  }
}

function kicks(s, p, beat, axe, k, h) {
  const n = s.astra.low ? 5 : 20;
  for (let j = -1; j <= 1; j += 2) {
    for (let i = 0; i < n; i++) {
      const u = i / n,
        w = sin(PI * u);
      const x = beat === 1 ? (0.24 * j + 1.73 * u) * k : j * k * (0.14 + u * (beat ? 1.36 : 0.68));
      const y = p.y + (axe ? 1.3 * w : j * 0.23 * w + 0.39 * u);
      draw(s, p, x, y, -u * u * 1.18, 0.52 - u * 0.23, h * (1.64 - u), beat === 2 && i > 3 ? fire : steel);
      if (i % 9 === 1 && k < 0.94) flick(s, p, x, y, 0, j * 3.3, 2.1, -1.4, '/', ICE);
    }
  }
}

// The moving double crescents have their own launch timing. Keep their
// leading edge and their separation visible even on the reduced tier.
function chase(s, d) {
  const arcs = d.fx?.crescents;
  if (!arcs) return false;
  const n = s.astra.low ? 5 : 20;
  let found = false;
  for (let j = 0; j < arcs.length && s.limit; j++) {
    const c = arcs[j];
    if (!c.alive || c.done || c.attack !== s.fired) continue;
    found = true;
    const side = c.dx * s.forward - c.dz * s.right < 0 ? -1 : 1;
    for (let i = 0; i < n && s.limit; i++) {
      const u = i / n,
        back = u * u * 1.3,
        turn = side * sin(2.6 * u) * 0.53;
      const x = c.x - c.dx * back + c.dz * turn,
        z = c.z - c.dz * back - c.dx * turn;
      const y = 0.9 + (s.fired === 'pinwheel' ? side * (u - 0.45) * 1.37 : sin(u * PI) * 0.46);
      s.mark(x, y, z, 0.36 - 0.14 * u, 1.43 - 0.96 * u, i < n / 4 ? steel : glow);
      if (i === n - 1 && s.sparks) s.dust(x, y, z, -c.dx, 1.38, -c.dz, '/', STAR);
    }
  }
  return found;
}

export function stars(s, d, age) {
  if (s.level !== 'starless' && s.level !== 'fox' && s.level !== 'veil') return false;
  const a = d.brain?.act;
  if (s.level === 'starless' && (s.fired === 'pinwheel' || s.fired === 'crossedTides') && chase(s, d)) return true;
  let beat = -1,
    t = age - 0.06;
  if (a?.name === s.fired) {
    for (let i = a.beats.length - 1; i >= 0; i--) {
      const b = a.beats[i];
      // Pinwheel can finish too close for its traveling crescents. Keep the
      // crossed cut on the blades in that case, without extending the shot.
      const cross = s.fired === 'pinwheel' && i === 3 && b.def?.release && a.t >= b.impact - 0.045;
      if (cross || (b.flashed && !b.feint)) {
        beat = i;
        t = a.t - b.impact;
        break;
      }
    }
  }
  const h = clamp((0.31 - t) * 5.2) * clamp((t + 0.14) * 11);
  const k = ease((t + 0.095) * 4.2),
    p = d._tipOk ? d._tip : s.cut;
  beat = max(beat, 0);
  switch (s.level) {
    case 'starless':
      switch (s.fired) {
        case 'skyfall':
          skyfall(s, p, t, h);
          break;
        case 'reap':
          reap(s, d.position, t, h);
          break;
        case 'crossedTides':
          tides(s, d, beat, k, h);
          break;
        case 'eclipse':
          eclipse(s, d.position, beat, k, h);
          break;
        case 'pinwheel':
          pinwheel(s, d, beat, k, h);
          break;
        default:
          return false;
      }
      break;
    case 'fox':
      switch (s.fired) {
        case 'foxBite':
          bite(s, p, k, h);
          break;
        case 'sweepingBrush':
          tail(s, d.position, t, h);
          break;
        case 'brushstrokes':
          paws(s, p, beat, k, h);
          break;
        case 'twinFall':
          leaves(s, age);
          break;
        default:
          return false;
      }
      break;
    case 'veil':
      switch (s.fired) {
        case 'doubleSpark':
          sparks(s, p, beat, k, h);
          break;
        case 'risePlant':
          plant(s, beat ? d.position : p, beat, t, k, h);
          break;
        case 'twoHands':
          palms(s, d, k, h);
          break;
        case 'threeCount':
          kicks(s, p, beat, !!a?.beats[beat]?.def?.ring, k, h);
          break;
        default:
          return false;
      }
      break;
    default:
      return false;
  }
  return true;
}
