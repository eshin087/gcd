// Additive keys from the movement, light, heavy, sprint and guard studies.
// Angles are model-space degrees (pitch, side, yaw), then knee compression
// and free-hand lift in cm. Never derive contact or state from this table.
const rest = [0, 0, 0, 0, 0];
const light = {
  drawCut: [
    [-3, -4, -7, 2, 3],
    [6, 3, 9, 3, 5],
    [3, 5, 8, 1, 4],
  ],
  flatBackhand: [
    [2, 5, 6, 2, 4],
    [5, -5, -9, 2, 6],
    [1, -4, -7, 0, 4],
  ],
  flipCut: [
    [-4, -3, -5, 2, 5],
    [7, 4, 8, 4, 6],
    [5, 3, 6, 3, 4],
  ],
  risingSlash: [
    [3, -4, -6, 3, 4],
    [-2, 2, 7, 0, 5],
    [-3, 4, 6, 0, 3],
  ],
  straightThrustB: [
    [-4, -2, -5, 3, 4],
    [9, 0, 6, 3, 5],
    [6, 0, 4, 2, 3],
  ],
  heavyCrush: [
    [-5, -2, -4, 1, 0],
    [8, 1, 4, 4, 0],
    [5, 2, 3, 3, 0],
  ],
  fallingCut: [
    [-3, -3, -5, 1, 1],
    [5, 2, 7, 2, 2],
    [3, 4, 6, 2, 1],
  ],
  risingBackhand: [
    [4, 3, 5, 3, 1],
    [-2, -3, -7, 0, 2],
    [-2, -3, -5, 0, 1],
  ],
  fallingBackhand: [
    [-3, 3, 4, 1, 2],
    [6, -4, -7, 3, 2],
    [4, -3, -6, 2, 1],
  ],
  lowSweep: [
    [2, -3, -6, 2, 1],
    [4, 3, 7, 3, 1],
    [2, 3, 5, 1, 1],
  ],
  whirl: [
    [2, 0, 5, 2, 0],
    [3, 0, -6, 0, 0],
    [4, 0, -4, 3, 0],
  ],
  risingWhirl: [
    [5, 2, -4, 3, 0],
    [-3, 2, 6, 0, 1],
    [1, 0, 3, 2, 1],
  ],
  risingThrust: [
    [3, 2, 5, 3, 1],
    [-1, 2, -7, 0, 2],
    [2, -1, -5, 1, 1],
  ],
  heavyRise: [
    [4, -1, -3, 4, 1],
    [-5, 3, 6, 0, 0],
    [-2, 3, 3, 0, 0],
  ],
  lunge: [
    [-3, 2, -6, 3, 0],
    [9, -2, 6, 3, 2],
    [6, 0, 5, 1, 2],
  ],
  slam: [
    [-4, 1, -3, 1, 1],
    [6, 2, 4, 0, 0],
    [8, 1, 3, 5, 0],
  ],
  rgOut1: [
    [-3, 3, 5, 2, 1],
    [4, -2, -5, 3, 2],
    [3, -3, -4, 2, 1],
  ],
  rgHook: [
    [2, -4, -4, 2, 1],
    [6, 2, 7, 4, 3],
    [3, 3, 4, 3, 1],
  ],
  rgOut: [
    [-2, 3, 6, 1, 1],
    [6, -4, -7, 2, 2],
    [4, -3, -6, 1, 1],
  ],
  rgRise: [
    [4, 1, -4, 4, 1],
    [-4, 2, 6, 0, 1],
    [-2, 3, 4, 0, 1],
  ],
};
const stroke = {
  // Time is 0..1 for preparation, 1..2 for active and 2..3 for recovery.
  piercingGale: [
    [0.48, -3, 2, -4, 2, 1],
    [0.76, -4, 2, -6, 4, 0],
    [1.28, 8, -2, 4, 3, 0],
    [2.04, 5, -4, 3, 3, 0],
    [2.39, 3, -2, 1, 2, 0],
  ],
  risingCrescent: [
    [0.68, 5, 3, 7, 4, 2],
    [1.04, 3, 2, 3, 2, 0],
    [1.46, -5, -2, -9, 0, 0],
    [2.08, -3, -3, -7, 0, 0],
    [2.38, 1, -1, -4, 1, 0],
  ],
  horizonCleave: [
    [0.72, -1, -2, -8, 3, 1],
    [1.35, 4, 2, 10, 4, 0],
    [2.02, 3, 2, 7, 2, 0],
    [2.4, 2, 1, 4, 1, 0],
  ],
  mountainSplitter: [
    [0.36, 2, 2, 3, 2, 1],
    [0.81, -5, 2, 5, 0, 0],
    [1.38, 6, 2, -5, 3, 0],
    [2.08, 7, 5, -3, 4, 0],
    [2.39, 4, 3, -2, 2, 0],
  ],
  earthbreaker: [
    [0.33, 3, -2, -5, 3, 1],
    [0.78, -5, -2, -4, 0, 0],
    [1.36, 6, 1, 4, 2, 0],
    [1.93, 7, -2, 5, 5, 0],
    [2.32, 4, -2, 4, 3, 0],
  ],
  sprintSlash: [
    [0.64, 3, 3, -5, 2, 2],
    [1.34, 8, -1, 8, 4, 3],
    [1.98, 5, -2, 6, 3, 1],
    [2.3, 3, -1, 4, 2, 0],
    [2.7, 1, 0, 1, 1, 0],
  ],
  rollCut: [
    [0.18, -3, 7, 18, 1, 2],
    [0.58, 3, 4, 4, 3, 3],
    [1, 5, 2, -6, 4, 5],
    [1.41, 7, 0, 6, 5, 5],
    [2.03, 4, -3, 7, 4, 4],
    [2.31, 2, -2, 4, 3, 2],
    [2.72, 1, 0, 0, 1, 0],
  ],
  oneBreath: [
    [0.68, 3, -3, -7, 3, 0],
    [1.33, 8, 2, 10, 2, 0],
    [2.1, 5, 1, 6, 3, 0],
  ],
  thrust: [
    [0.74, -4, -1, -5, 3, 0],
    [1.42, 8, 2, 5, 4, 0],
    [2.15, 4, 1, 3, 3, 0],
  ],
};
const plunge = [
  [2, 0, -2, 0, 0],
  [-4, 2, -4, 0, 0],
  [6, -2, 4, 0, 0],
  [8, -3, 4, 0, 0],
  [0, 1, -1, 0, 1],
  [7, 3, 3, 5, 1],
];
export function ease(t) {
  return t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
}
export const bell = (t, a, b, c) => ease((t - a) / (b - a)) * ease((c - t) / (c - b));
export const cap = (v, n) => Math.max(-n, Math.min(n, v));

function set(out, x, y, z, dip, lift, k = 1) {
  out[0] = k * x;
  out[1] = k * y;
  out[2] = k * z;
  out[3] = k * dip;
  out[4] = k * lift;
}
function blend(out, from, to, t, a = 0, b = 0) {
  const k = ease(t);
  for (let i = 0; i < 5; i++) out[i] = from[i + a] + (to[i + b] - from[i + a]) * k;
}
function sample(out, start, keys, u, end = 2.94) {
  let t = 0,
    from = start;
  for (const to of keys) {
    if (u <= to[0]) return blend(out, from, to, (u - t) / (to[0] - t), t ? 1 : 0, 1);
    from = to;
    t = to[0];
  }
  blend(out, from, rest, (u - t) / (end - t), 1);
}
function lightShape(out, from, row, u) {
  if (u < 0.64) blend(out, from, row[0], u / 0.64);
  else if (u < 1.35) blend(out, row[0], row[1], (u - 0.64) / 0.71);
  else if (u < 2.1) blend(out, row[1], row[2], (u - 1.35) / 0.75);
  else blend(out, row[2], rest, (u - 2.1) / 0.87);
}

// The body uses the same simulation time as the blade. During contact the
// animator can rewind the blade. Don't repeat the gather after that rewind.
function strike(out, from, p) {
  const a = p.atk,
    d = a?.def;
  if (!d || !(d.windup > 0 && d.active > 0 && d.recovery > 0)) return;
  const w = d.windup,
    b = d.active,
    r = d.recovery;
  const t = Math.max(p.animT, Math.min(a.t, w + b * 0.39));
  const u = t < w ? t / w : t < w + b ? 1 + (t - w) / b : 2 + (t - w - b) / r;
  const clip = p.anim.atkAnim?.clip ?? d.anim?.clip;
  const keys = stroke[d.name] ?? (a.exec ? stroke.thrust : null);
  if (keys) sample(out, from, keys, u, d.name === 'piercingGale' ? 2.76 : 2.94);
  else if (d.kind === 'cleave') {
    const k = a.charge || 0;
    if (u < 1.43) {
      set(out, 5 + 4 * k, -2, 4 + 3 * k, 2 + 2 * k, 0);
      blend(out, from, out, u / 1.43);
    } else if (u < 2.04) set(out, 5 + 4 * k, -2 - 2 * ease((u - 1.43) / 0.61), 4, 3 + 2 * k, 0);
    else set(out, 5 + 4 * k, -4, 4, 3 + 2 * k, 0, 1 - ease((u - 2.04) / (0.66 + 0.24 * k)));
  } else if (clip === 'dbIaiDrawWS') {
    // Stay quietly coiled while sheathed. The draw comes from the hips.
    set(out, 3, -2, -6, 3, 0, bell(u, 0, 0.7, 1.15));
    out[2] += 6 * bell(u, 0.98, 1.5, 2.35);
  } else lightShape(out, from, light[clip] ?? light.drawCut, u);
  if (a.quick) {
    out[2] += 9 * bell(t, 0, 0.055, 0.103) - 6 * bell(t, 0.065, 0.105, 0.16);
    out[1] -= 3 * bell(t, 0.065, 0.105, 0.16);
  }
  if (a.rip?.db) for (let i = 0; i < 5; i++) out[i] *= 0.7;
}

function target(out, from, p, shock) {
  const t = p.stateT,
    s = p.deflect?.side < 0 ? -1 : 1;
  const f = p.flurryAnim,
    pl = p.plungeAnim;
  const down = p.kdProne ? 1 : -1;
  if (p.anim.key === 'clash') return set(out, 0, 0, 0, 0, 0); // (all of it is in the pose: combat/shotcut/hold.js)
  switch (p.state) {
    case 'attack':
    case 'heavy':
      return strike(out, from, p);
    case 'charge': {
      const k = p.chargeK;
      set(out, 2 + 4 * k, 2 + 2 * k, -3 - 5 * k, 2 + 3 * k, 0);
      return blend(out, from, out, t / 0.21);
    }
    case 'block': {
      const v = p.groundVel;
      const side = cap((v.x * Math.cos(p.yaw) - v.z * Math.sin(p.yaw)) / 2.2, 1);
      const dip = bell(t, 0.01, 0.135, 0.3);
      return set(
        out,
        4.5 + dip - 8 * shock,
        -1.8 + side * 4.5 + shock * 6,
        -5.5 + side * 2 + shock * 12,
        4.7 - 1.1 * ease((t - 0.14) / 0.21) + 1.6 * dip + 6.5 * shock,
        0,
        ease(t / 0.145)
      );
    }
    case 'parry': {
      const k = bell(t, 0, 0.105, 0.24);
      set(out, 3.8, s * (2 + k * 3), s * (7 + k * 7), 2.4 + k * 1.2, 0, 1 - ease((t - 0.14) / 0.16));
      return;
    }
    case 'lock':
      return set(out, 4 + 3 * shock, 2, -4 - 3 * shock, 3 + 2 * shock, 0);
    case 'guardBreak':
      return set(out, 5.5, -5, 9, 6, 0, bell(t, 0, 0.085, 0.4));
    case 'stagger': {
      if (p.anim.key === 'guardBreak') return set(out, -5, -3, 8, 4, 0, 1 - ease(t / 0.6));
      return set(out, -8, s * 5, s * 7, 4, 3, bell(t, 0, 0.09, 0.34));
    }
    case 'bounce':
      return set(out, -6, -3, -8, 3, 2, bell(t, 0, 0.09, 0.31));
    case 'ghostep':
      return set(out, 6, -4, 6, 4, 2, bell(t, 0, 0.063, 0.3));
    case 'mikiri':
      return set(out, 8, 3, -7, 3, 4, bell(t, 0, 0.155, 0.48));
    case 'roll': {
      if (p.rollLean) return set(out, -7, 2, -4, 2, 2, bell(t, 0, 0.18, 0.36));
      if (p.rollBack) return set(out, 5, -2, 4, 2, 2, bell(t, 0, 0.13, 0.35));
      // Leave the authored somersault alone. Cushion the exit.
      return set(out, 5, 2, -4, 3.4, 3, bell(t, 0.28, 0.445, 0.59));
    }
    case 'heal': {
      const drink = bell(t, 0.1, 0.425, 0.73);
      return set(out, -4 * drink, 2 * drink, 2 * drink, 1.5 * drink, 0);
    }
    case 'knockdown':
      // Unweight the upper back before extending the legs on the rise.
      return set(
        out,
        down * (5 * bell(t, 0, 0.13, 0.33) - 6 * bell(t, 0.77, 1.01, 1.24)),
        2 * bell(t, 0.77, 1.07, 1.28),
        down * 5 * bell(t, 0.77, 1.05, 1.29),
        0,
        0
      );
    case 'dead':
      return set(out, p.deadDown ? down * 2 : 5, -2, 3, 0, 0, bell(t, 0, 0.12, p.deadDown ? 0.31 : 0.52));
    case 'iai':
      return set(out, 4, -3, -7, 3, 0, ease(t / 0.23));
    case 'plunge': {
      const k = pl.phase === 4 ? 0 : pl.phase === 5 ? 1 - ease((pl.u - 0.2) / 0.77) : 0.8;
      return blend(out, rest, plunge[pl.phase] ?? rest, k);
    }
    case 'flurry': {
      if (f.pose === 'coil') return set(out, 5, -2, -7, f.air ? 0 : 3, 0, f.k);
      if (f.pose === 'raise') return set(out, -5, 1, 4, 0, 0, f.k);
      if (f.pose === 'crouch') return set(out, 4, -3, -5, 3, 0, f.k);
      if (f.pose === 'flip') return;
      lightShape(out, from, light[f.clip] ?? light.lunge, f.u);
      if (f.air) out[3] = 0;
      return;
    }
    default: {
      const F = p.anim.fidget;
      const breath = Math.sin(p.time * 1.52);
      const w = F.w * Math.sin(F.t * 2);
      // The spells and idles already own the hand and blade paths.
      return set(out, 0.75 * breath + 1.3 * w, -0.52 * breath + 1.7 * w, 1.8 * w, 0.36 * (1 - breath), 0);
    }
  }
}

export class Phrase {
  pose = new Float64Array(5);
  from = new Float64Array(5);
  goal = new Float64Array(5);
  reset() {
    this.pose.fill(0);
    this.from.fill(0);
    this.shock = 0;
    this.vx = this.vz = this.x = this.z = this.dx = this.dz = 0;
    this.id = null;
  }
  sample(p, dt) {
    const id = p.atk ?? p.state;
    if (id !== this.id) {
      this.id = id;
      this.from.set(this.pose);
    }
    const g = this.goal;
    g.fill(0);
    const recoil = cap(p.recoil || 0, 1);
    this.shock += (recoil - this.shock) * (1 - Math.exp(-dt / (recoil > this.shock ? 0.034 : 0.075)));
    target(g, this.from, p, this.shock);

    // Keep momentum in world space across reversals and lock changes.
    // Critically damp both axes analytically, including variable-rate draws.
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw),
      vx = p.groundVel.x,
      vz = p.groundVel.z;
    const moving = p.anim.key === 'loco';
    const side = cap(0.038 * (vx * c - vz * s), 0.145),
      along = cap(0.01 * (vx * s + vz * c), 0.048);
    const x = moving ? side * c + along * s + (vx - this.vx) * 0.035 : 0;
    const z = moving ? along * c - side * s + (vz - this.vz) * 0.035 : 0;
    const k = Math.min(1, 0.168 / Math.max(1e-8, Math.hypot(x, z)));
    const w = moving ? 32 : 55,
      decay = Math.exp(-w * dt);
    const ax = this.x - k * x,
      bx = this.dx + w * ax,
      az = this.z - k * z,
      bz = this.dz + w * az;
    this.x = k * x + (ax + dt * bx) * decay;
    this.z = k * z + (az + dt * bz) * decay;
    this.dx = (this.dx - w * dt * bx) * decay;
    this.dz = (this.dz - w * dt * bz) * decay;
    this.vx += (vx - this.vx) * (1 - Math.exp(-dt / 0.09));
    this.vz += (vz - this.vz) * (1 - Math.exp(-dt / 0.09));
    g[0] += 57.296 * (this.x * s + this.z * c);
    g[1] += 57.296 * (this.x * c - this.z * s);
    const response = 1 - Math.exp(-dt / (p.atk ? 0.014 : moving ? 0.046 : 0.026));
    for (let i = 0; i < 5; i++) this.pose[i] += (g[i] - this.pose[i]) * response;
    return this.pose;
  }
}
