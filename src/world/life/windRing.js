// A RING FRONT (ADR-clash-gust): a gust front that runs OUT from a point as an expanding circle, the air
// a big clash pushes (life.clashGust, `?gust=`). It lives in the wind's own front slots (wind.js: `front({ ring:
// true, ... })`), so everything that reads the fronts answers it with no code of its own: the grass and what
// sways or hangs on the GPU (WIND_GLSL's windFronts: a slot whose B.w >= 1 is a ring), and on the CPU every
// reader of wind.at() (the litter, the smoke, the fire field, the hero's cloth, the creatures). Kept here so
// wind.js only calls in: born here, stepped here, read here, written here.
//
// Its slot record (wind.js's front fields, plus): ring true, cx / cz the point it was born at, pos its radius
// now (m), end the radius it dies at, speed (m/s, slowing toward vmin over `slow` s), grass (the meadow's own
// gain on it, the shader's B.w). Its strength fades as it grows: (1 - pos / end)^1.5. Born at full strength
// (no swell: the owner's "subtle AND immediate", nothing that starts after the blow).
//
// The shape (keep in step with WIND_GLSL's ring branch): `lead` m ahead of the edge the air rises, behind
// it the gust decays over `tail` m; the edge wavers a little with the ground's position and its strength
// comes in soft patches, so it is a ring of air, not a drawn circle.

const TAU = Math.PI * 2;
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** strength a ring may have at most (the grass's gain comes on top of it, its own) */
export const RING_MAX = 3;

/** the outward direction of the last ringAt() that returned > 0 (read at once) */
export const RD = { x: 0, z: 0 };

/**
 * Take a slot for a ring (a free one; else the ring furthest along; else the ambient front furthest along)
 * and start it. o: { x, z, strength, reach (m), r0 (m, the radius it is born at), speed (m/s at birth),
 * vmin (m/s), slow (s), tail (m), lead (m), air (m/s of wind per strength), grass (>= 1) }. Returns the slot.
 */
export function ringFront(W, o) {
  const x = Number(o.x), z = Number(o.z);
  if (!Number.isFinite(x + z)) return -1;
  const S = W.fronts;
  let slot = -1;
  for (let i = 0; i < S.length && slot < 0; i++) if (!S[i].on) slot = i;
  if (slot < 0) {
    let best = -1;
    for (let i = 0; i < S.length; i++) {
      const F = S[i];
      if (!F.ring) continue;
      const u = F.pos / (F.end || 1);
      if (u > best) {
        best = u;
        slot = i;
      }
    }
  }
  if (slot < 0) {
    slot = 0;
    for (let i = 1; i < S.length; i++) if (S[i].pos - S[i].end > S[slot].pos - S[slot].end) slot = i;
  }
  const F = S[slot];
  const n = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
  F.ring = true;
  F.cx = x;
  F.cz = z;
  F.nx = 1;
  F.nz = 0;
  F.end = Math.max(1, Math.min(40, n(o.reach, 8)));
  F.pos = Math.max(0, Math.min(F.end * 0.5, n(o.r0, 0.5)));
  F.speed = Math.max(0.5, n(o.speed, 14));
  F.vmin = Math.max(0.5, n(o.vmin, 2));
  F.slow = Math.max(0.05, n(o.slow, 0.45));
  F.strength = Math.max(0, Math.min(RING_MAX, n(o.strength, 1)));
  F.tail = Math.max(0.5, n(o.tail, 2.4));
  F.lead = Math.max(0.2, n(o.lead, 0.8));
  F.air = Math.max(0, n(o.air, 3));
  F.grass = Math.max(1, n(o.grass, 1));
  F.phase = W.life.range(0, TAU);
  F.env = 1;
  F.ease = 0.03;
  F.born = true;
  F.quiet = false;
  F.on = true;
  return slot;
}

/** How much of ring F passes (x, z) (its strength x the profile x the patch x env x k); RD its way out. */
export function ringAt(F, x, z, k) {
  const rx = x - F.cx, rz = z - F.cz;
  const dist = Math.sqrt(rx * rx + rz * rz);
  const e = F.pos + 0.3 * Math.sin(rx * 0.4 + F.phase) + 0.3 * Math.sin(rz * 0.45 + F.phase * 1.3);
  const d = e - dist;
  if (d < -F.lead || d > F.tail * 5) return 0;
  const f = d < 0 ? smooth(-F.lead, 0, d) : Math.exp(-d / F.tail);
  const m = F.strength * F.env * k * (0.78 + 0.22 * Math.sin(rx * 0.55 + F.phase) * Math.sin(rz * 0.6 - F.phase)) * smooth(0, 1.2, dist);
  if (!(m > 0) || dist < 1e-3) return 0;
  RD.x = rx / dist;
  RD.z = rz / dist;
  return f * m;
}

/** One step of ring F: it grows, slows and fades. Returns false once it is spent (the slot is freed). */
export function ringStep(F, dt) {
  F.pos += F.speed * dt;
  F.speed = F.vmin + (F.speed - F.vmin) * Math.exp(-dt / F.slow);
  const u = F.pos / F.end;
  if (!(u < 1)) {
    F.on = false;
    F.ring = false;
    F.env = 0;
    return false;
  }
  F.env = Math.pow(1 - u, 1.5);
  return true;
}

/** Write ring F into its two uniform slots (a: cx, cz, radius, strength; b: tail, lead, phase, grass >= 1). */
export function ringWrite(F, a, b, k) {
  a.set(F.cx, F.cz, F.pos, F.strength * F.env * k);
  b.set(F.tail, F.lead, F.phase, Math.max(1, F.grass));
}
