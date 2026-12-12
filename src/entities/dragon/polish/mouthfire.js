// THE FIRE IN THE JAWS (`?fireMouth=a`; default `0` = as before). The owner: "fire attacks come out too close to the
// mouth and feel like flames spawn out of thin air instead of visibly building inside the mouth and transitioning into
// projectiles/streams". Filmed on main (2026-12-10): through every fire windup the open jaws stay nearly dark (a few red
// flecks under the warning smoke), then on the launch frame the fire is there whole at the lip: the cinder burst's cough
// (9 - 13 embers and the muzzle flash born on one point) sums to a white disc ~1.5 m across for ~0.1 s before the embers
// part, a fireball's shell is full size under the jaws on its first frame, and the bullets' muzzle flash is drawn at the
// drake's lip line (rig.pt.mouth), ~0.7 m off the GLB's jaws.
//
// With `a`, all of it visual (no launch time, aim, hit, cue or event moves; the hit spheres are where they were):
//   1. THE CORE: from a mouth-fire move's windup (or a fire snap's windup in a string) to its launch, a core of small
//      cool blobs sits INSIDE the jaws (`back` behind the jaws' midpoint, toward the throat), growing and heating as the
//      fire comes, and flames lick out of it between the jaws and curl up over the lip. Between coughs (the cinder
//      burst, the volley, the second spit) it gathers again. It is what leaves: a launch spends it.
//   2. THE HAND-OFF: each ember, shell or gout is born from the core: for its first `bridge.time` s a thread of heat runs
//      from the core in the jaws to it (it is pulled out of the mouth), the ember / shell is drawn small and cool as it
//      leaves and grows to its full size over `grow.time` s (a cone of embers no longer sums into one white disc at the
//      lip: they part as they grow), and the muzzle flash / spit puff / snap burst is born inside the jaws and pours out
//      through them instead of a stacked hot heart on the lip.
// Heat in the fire field only (game.fx.fire through fx._blob), and a few ember glyph particles; its own random stream; where
// it stands in for a drawing that took Math.random it burns the same count (burn below), so the fight's stream is untouched.
//
//   mouthFireStep(d, a, dt)          every frame (ai.js postRig): the core, the licks, the threads
//   mfBorn(fx, ref, kind)            a projectile left the jaws (bulletAttacks spit, fx.launchFireball)
//   mfMuzzle(fx, d, n) -> bool       the bullets' muzzle flash from inside the jaws (false: off, draw as before)
//   mfSpit(fx, from, v) -> bool      the fireball's spit puff (false: off)
//   mfSnapBurst(fx, mouth, yaw, pitch, vMax) -> bool   the fire snap's first burst (false: off)
//   mfDim(t) -> 0..1                 an ember's drawn heat at age t: mfGrow, a crowded cough's fresh embers dimmer
//   mfGrow(t, kind) -> 0..1          an ember's / shell's drawn size and heat at age t (1: off, or grown)
//   mfInhaleCore() -> bool           does the inhale draw its own core at the lip (true: off)

import { TUNING, SCALE } from '../tuning.js';

const S = SCALE;

export const MOUTH_FIRE = {
  back: 0.14, // m (x SCALE) the core sits behind the jaws' midpoint, toward the throat
  // the core: `n` held blobs (one copy a frame) within `r` m of its centre; size and heat k 0 -> 1 (each: they overlap, so
  // the heart sums to ~n x heat x 0.6: a yellow heart in an orange skin at the end, never one white disc)
  core: { n: 5, r: 0.16, size: [0.3, 0.56], heat: [0.16, 0.42], beat: 13 },
  // the licks: born in the core, out between the jaws and up over the lip (k 0 -> 1)
  licks: { rate: [14, 60], life: [0.16, 0.3], size: [0.38, 0.16], heat: [0.28, 0.46], out: [0.6, 2.0], up: [0.6, 1.6], side: 0.5 },
  regather: 0.55, // the core's level between coughs (a cast phase)
  rise: 9, // 1/s the core's level follows its target
  spend: 0.15, // the level left by a launch
  fade: 10, // 1/s the core dies once no fire is coming
  // the thread from the core to a projectile, while it leaves
  bridge: { time: 0.14, n: 6, size: [0.26, 0.42], heat: 0.42 },
  // a projectile's drawn size / heat grows from `from` to 1 over `time` s
  grow: { time: 0.13, from: 0.3, ember: 0.32, shell: 0.4, crowd: 0.22 },
  // the muzzle flash, the spit puff, the snap burst: blobs born along the jaws' line from the core out past the lip
  muzzle: { heat: 0.3, size: [0.32, 0.55], sizeEnd: [1.0, 1.5], life: [0.22, 0.42], speed: [2, 7] },
};

const MODES = ['0', 'a'];
let MODE = (() => {
  try {
    const v = new URLSearchParams(globalThis.location?.search ?? '').get('fireMouth');
    return MODES.includes(v) ? v : 'a'; // (the owner kept a, 2026-12-11: ?fireMouth=0 the fire as before)
  } catch {
    return 'a';
  }
})();
/** The mode (`?fireMouth=0|a`). */
export const fireMouthMode = () => MODE;
/** (tests) set the mode. */
export const setFireMouth = (v) => {
  if (MODES.includes(v)) MODE = v;
};
const on = () => MODE === 'a';
/** Is the fire in the jaws on (`?fireMouth=a`)? */
export const mfOn = on;

// ------------------------------------------------------------------ state (one wyrm: kept on its fx)
const BIRTHS = 24;
function state(fx) {
  let st = fx._mf;
  if (!st) {
    st = fx._mf = {
      lvl: 0, hold: 0, lickAcc: 0, seed: 0x2f6b1d3, t: 0, blobs: 0, frameBlobs: 0,
      c: { x: 0, y: 0, z: 0 }, fx: 0, fy: 0, fz: 1, valid: false,
      births: Array.from({ length: BIRTHS }, () => ({ on: false, ref: null, kind: 0, age: 0, hold: 0, share: 1 })),
      lastBornT: -1, bornNow: 0,
    };
  }
  return st;
}
/** (tests, the report) heat blobs this effect spawned in the last frame / in all. */
export function mfStats(fx) {
  const st = fx?._mf;
  return st ? { frame: st.frameBlobs, total: st.blobs, lvl: st.lvl } : { frame: 0, total: 0, lvl: 0 };
}

// its own stream (mulberry32), never Math.random
function rnd(st) {
  let t = (st.seed = (st.seed + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rr = (st, a, b) => a + (b - a) * rnd(st);
const lerp = (a, b, k) => a + (b - a) * k;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (k) => k * k * (3 - 2 * k);

function blob(fx, st, x, y, z, vx, vy, vz, life, size, sizeEnd, heat, heatEnd, drag = 0, gravity = 0) {
  if (!Number.isFinite(x + y + z + vx + vy + vz)) return;
  fx._blob(x, y, z, vx, vy, vz, life, size, sizeEnd, heat, heatEnd, drag, gravity);
  st.frameBlobs++;
  st.blobs++;
}

/** Where the core is this frame: behind the jaws' midpoint (fx._jaws) along the head's facing. */
function place(fx, d, st) {
  const pt = d.rig?.pt;
  const m = pt?.mouth, f = pt?.headFwd;
  if (!m || !f) return (st.valid = false);
  const j = fx._jaws?.(m) ?? m;
  const l = Math.hypot(f.x, f.y, f.z) || 1;
  st.fx = f.x / l;
  st.fy = f.y / l;
  st.fz = f.z / l;
  const b = MOUTH_FIRE.back * S;
  st.c.x = j.x - st.fx * b;
  st.c.y = j.y - st.fy * b;
  st.c.z = j.z - st.fz * b;
  return (st.valid = Number.isFinite(st.c.x + st.c.y + st.c.z));
}

const MOVES = new Set(TUNING.inhale?.moves ?? ['breath', 'fireball', 'fanVolley', 'cinderSpit']);
/** The core's target for the running action: 0..1, or -1 (no fire coming). */
function target(a) {
  if (!a) return -1;
  if (MOVES.has(a.name)) {
    if (a.phase === 'windup') return clamp01(Number.isFinite(a.k) ? a.k : 0);
    // (the breath is a stream once lit: the core becomes it and dies)
    if ((a.phase === 'cast' || a.phase === 'active') && a.name !== 'breath') return MOUTH_FIRE.regather;
    return -1;
  }
  // a string's fire beat (FIRE_SNAP: its windup puffs the warning smoke, fireWarn.js): from its start to its fire
  const b = a.cur;
  if (!b || !a.hits?.[b.hit]?.K?.fire) return -1;
  const t = a.T - b.at, span = b.impactIn;
  if (!(span > 0) || !(t >= 0) || t > span) return -1;
  return clamp01(t / span);
}

// ------------------------------------------------------------------ every frame
/** The core, its licks and the threads to what just left (ai.js postRig: `a` the running action or null). */
export function mouthFireStep(d, a, dt) {
  if (!on() || !(dt > 0)) return;
  const fx = d?.fx;
  if (!fx?._blob) return;
  const st = state(fx);
  st.frameBlobs = 0;
  st.t += dt;
  if (!place(fx, d, st)) return;
  const want = target(a);
  if (want >= 0) st.lvl += (want - st.lvl) * Math.min(1, dt * MOUTH_FIRE.rise);
  else st.lvl *= Math.exp(-dt * MOUTH_FIRE.fade);
  if (!Number.isFinite(st.lvl)) st.lvl = 0;
  const k = st.lvl;
  if (k > 0.03) core(fx, st, k, dt);
  threads(fx, st, dt);
}

function core(fx, st, k, dt) {
  const C = MOUTH_FIRE.core, L = MOUTH_FIRE.licks, c = st.c;
  // the core: small blobs held in the jaws, boiling (one copy a frame)
  const life = fx._hold(st, 'hold', dt);
  if (life > 0) {
    const beat = 0.85 + 0.15 * Math.sin(st.t * C.beat);
    for (let i = 0; i < C.n; i++) {
      const r = C.r * S * (i === 0 ? 0.3 : 1);
      const sz = lerp(C.size[0], C.size[1], k) * S * rr(st, 0.8, 1.15);
      const ht = lerp(C.heat[0], C.heat[1], k) * beat * rr(st, 0.85, 1.15);
      blob(fx, st, c.x + rr(st, -r, r), c.y + rr(st, -r, r) * 0.7, c.z + rr(st, -r, r), 0, 0, 0, life, sz, sz, ht, ht);
    }
  }
  // the licks: out of the core between the jaws, curling up over the lip
  st.lickAcc += dt * lerp(L.rate[0], L.rate[1], k);
  let n = 0;
  while (st.lickAcc >= 1 && n++ < 6) {
    st.lickAcc -= 1;
    // a side axis across the facing (horizontal)
    let sx = st.fz, sz = -st.fx;
    const sl = Math.hypot(sx, sz) || 1;
    sx /= sl;
    sz /= sl;
    const out = rr(st, L.out[0], L.out[1]) * (0.6 + 0.4 * k), up = rr(st, L.up[0], L.up[1]), sd = rr(st, -L.side, L.side);
    const r = MOUTH_FIRE.core.r * S;
    blob(
      fx, st, c.x + rr(st, -r, r), c.y + rr(st, -r, r) * 0.5, c.z + rr(st, -r, r),
      st.fx * out + sx * sd, st.fy * out + up, st.fz * out + sz * sd,
      rr(st, L.life[0], L.life[1]), L.size[0] * S * rr(st, 0.8, 1.2), L.size[1] * S, lerp(L.heat[0], L.heat[1], k), 0, 1.5, 2.5,
    );
  }
  if (st.lickAcc > 4) st.lickAcc = 0;
}

/** The threads: core -> each projectile that has just left, held one copy a frame, thinning as it stretches. */
function threads(fx, st, dt) {
  const B = MOUTH_FIRE.bridge, c = st.c;
  for (const b of st.births) {
    if (!b.on) continue;
    b.age += dt;
    const r = b.ref;
    const p = b.kind === 1 ? r?.p : r;
    if (!p || b.age > B.time || (b.kind === 0 && !r.alive) || (b.kind === 1 && !r.alive)) {
      b.on = false;
      b.ref = null;
      continue;
    }
    const life = fx._hold(b, 'hold', dt);
    if (!(life > 0)) continue;
    // (where it is drawn this frame: the bullets move after the brain; one frame ahead)
    const vx = b.kind === 1 ? r.v.x : r.vx ?? 0, vy = b.kind === 1 ? r.v.y : r.vy ?? 0, vz = b.kind === 1 ? r.v.z : r.vz ?? 0;
    const px = p.x + vx * dt, py = p.y + vy * dt, pz = p.z + vz * dt;
    if (!Number.isFinite(px + py + pz)) continue;
    const u = b.age / B.time, fade = 1 - u * u;
    for (let i = 1; i <= B.n; i++) {
      const s = i / (B.n + 1);
      const ht = B.heat * fade * b.share * (0.55 + 0.45 * s);
      const sz = lerp(B.size[0], B.size[1], s) * S;
      blob(fx, st, c.x + (px - c.x) * s + rr(st, -0.05, 0.05), c.y + (py - c.y) * s + rr(st, -0.05, 0.05), c.z + (pz - c.z) * s + rr(st, -0.05, 0.05), 0, 0, 0, life, sz, sz, ht, ht);
    }
  }
}

// ------------------------------------------------------------------ the hooks
/**
 * A projectile just left the jaws: `ref` a bullet record (kind 0: x, y, z, vx, vy, vz, alive) or a fireball slot (kind 1:
 * p, v, alive). Spends the core and starts its thread. Projectiles born on the same frame share the thread's heat (a cone
 * of thirteen is not thirteen times as hot at the jaws).
 */
export function mfBorn(fx, ref, kind = 0) {
  if (!on() || !fx || !ref) return;
  const st = state(fx);
  if (st.lastBornT !== st.t) {
    st.lastBornT = st.t;
    st.bornNow = 0;
    st.lvl *= MOUTH_FIRE.spend;
  }
  st.bornNow++;
  let slot = null;
  for (const b of st.births) if (!b.on) { slot = b; break; }
  if (!slot) return;
  slot.on = true;
  slot.ref = ref;
  slot.kind = kind;
  slot.age = 0;
  slot.hold = 0;
  slot.share = 1;
  // (the cough's threads share: 1 for one, ~1 / sqrt(n) each for n)
  const share = 1 / Math.sqrt(st.bornNow);
  for (const b of st.births) if (b.on && b.age === 0) b.share = share;
  if (kind === 0) crowd = st.bornNow;
}

/** An ember's (kind 0) or a shell's (kind 1) drawn size and heat at age `t` s: grows from `from` to 1 (1 when off). */
export function mfGrow(t, kind = 0) {
  if (!on()) return 1;
  const G = MOUTH_FIRE.grow;
  const from = kind === 1 ? G.shell : G.ember;
  if (!(t >= 0)) return from;
  return t >= G.time ? 1 : from + (1 - from) * smooth(t / G.time);
}

/**
 * An ember's drawn heat at age `t` s (bulletFx's dim): mfGrow, and while a cough's embers still sit on top of each other
 * (`crowd` born on one frame) each one at 1 / sqrt(crowd), back to full by `grow.crowd` s as they part (1 when off).
 */
let crowd = 1;
export function mfDim(t) {
  if (!on()) return 1;
  const g = mfGrow(t, 0), T = MOUTH_FIRE.grow.crowd;
  if (!(t >= 0) || t >= T || crowd <= 1) return g;
  const c = 1 / Math.sqrt(crowd);
  return g * (c + (1 - c) * smooth(t / T));
}

const EMBER_TAIL = ".'`*";
const HOT = [4.6, 3.5, 1.5];
const DARK = [0.8, 0.08, 0.012];
const FIRE_LIGHT = [1, 0.5, 0.15];

/** Blobs born along the jaws' line, from the core out past the lip, thrown along (dx, dy, dz) * speed. */
function pour(fx, st, n, dx, dy, dz, speed, k = 1) {
  const M = MOUTH_FIRE.muzzle, c = st.c, reach = (MOUTH_FIRE.back + 0.25) * S;
  for (let i = 0; i < n; i++) {
    const u = rnd(st), sp = rr(st, speed[0], speed[1]);
    blob(
      fx, st, c.x + st.fx * reach * u + rr(st, -0.1, 0.1), c.y + st.fy * reach * u + rr(st, -0.08, 0.08), c.z + st.fz * reach * u + rr(st, -0.1, 0.1),
      dx * sp + rr(st, -1.2, 1.2), dy * sp + rr(st, -0.2, 1.6), dz * sp + rr(st, -1.2, 1.2),
      rr(st, M.life[0], M.life[1]), rr(st, M.size[0], M.size[1]) * k, rr(st, M.sizeEnd[0], M.sizeEnd[1]) * k, M.heat * (0.6 + 0.4 * u), 0, 2.6, 1.4,
    );
  }
}

/**
 * Draw what the replaced code would have drawn from Math.random and throw it away: its look took its
 * randomness from the game's stream, and the bullets' spread, the brood and the rest draw from the same
 * stream after it. Burning the same count keeps every later draw (and a seeded test run) exactly as with
 * the switch off. (BFX.muzzle(n): 12 for its heart when n >= 6, then 10 a puff, 9 an ember; the
 * fireball's spit 9 x 6; the snap's burst 14 x 7.)
 */
function burn(n) {
  for (let i = 0; i < n; i++) Math.random();
}
function muzzleDraws(n) {
  let k = n >= 6 ? 12 : 0;
  for (let i = 0; i < n; i++) k += i % 3 !== 2 ? 10 : 9;
  return k;
}

/** The bullets' muzzle flash (BFX.muzzle's place): born in the jaws, pouring out along the head's facing. */
export function mfMuzzle(fx, d, n = 8) {
  if (!on() || !fx?._blob) return false;
  const st = state(fx);
  if (!place(fx, d, st)) return false;
  const k = Math.min(1.5, n / 10);
  pour(fx, st, Math.round(n * 0.9), st.fx, st.fy, st.fz, MOUTH_FIRE.muzzle.speed, 0.8 + 0.2 * k);
  // embers thrown out of the jaws
  for (let i = 0; i < Math.ceil(n / 3); i++) {
    fx._col(HOT, 1, DARK, 1);
    const o = fx._rec(st.c.x + st.fx * 0.4 * S, st.c.y + st.fy * 0.4 * S, st.c.z + st.fz * 0.4 * S, rr(st, 0.25, 0.5), rr(st, 0.2, 0.3), 0.08, EMBER_TAIL);
    const sp = rr(st, 3, 10);
    o.vx = st.fx * sp + rr(st, -2, 2);
    o.vy = st.fy * sp + rr(st, -0.5, 3);
    o.vz = st.fz * sp + rr(st, -2, 2);
    o.drag = 2.5;
    o.flicker = 0.3;
    fx._spawn(fx.add, o);
  }
  if (n >= 6) fx._light({ x: st.c.x + st.fx * S, y: st.c.y, z: st.c.z + st.fz * S, color: FIRE_LIGHT, intensity: 2 + 1.6 * k, radius: 7, life: 0.12, fade: 0.1 });
  burn(muzzleDraws(n));
  return true;
}

/** The fireball's spit puff (launchFireball's place): from inside the jaws along the shell's flight. */
export function mfSpit(fx, v) {
  if (!on() || !fx?._blob || !fx.d) return false;
  const st = state(fx);
  if (!place(fx, fx.d, st)) return false;
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  pour(fx, st, 9, v.x / l, v.y / l, v.z / l, [2, 6], 1);
  burn(54);
  return true;
}

/** The fire snap's first burst (snapFire's place): the gout's first fire, born in the jaws and thrown out wide. */
export function mfSnapBurst(fx, mouth, yaw, pitch, vMax) {
  if (!on() || !fx?._blob || !fx.d) return false;
  const st = state(fx);
  if (!place(fx, fx.d, st)) return false;
  st.lvl *= MOUTH_FIRE.spend;
  const reach = (MOUTH_FIRE.back + 0.3) * S, c = st.c;
  for (let i = 0; i < 14; i++) {
    const y = yaw + rr(st, -0.35, 0.35), pj = pitch + rr(st, -0.12, 0.1), cp = Math.cos(pj), sp = rr(st, 0.25, 0.6) * vMax, u = rnd(st);
    blob(
      fx, st, c.x + st.fx * reach * u, c.y + st.fy * reach * u, c.z + st.fz * reach * u,
      Math.sin(y) * cp * sp, -Math.sin(pj) * sp + rr(st, 0, 2), Math.cos(y) * cp * sp,
      rr(st, 0.35, 0.55), rr(st, 0.35, 0.55) * S, rr(st, 1.6, 2.3) * S, 0.3, 0, 2.2, 2.5,
    );
  }
  const sa = Math.sin(yaw), ca = Math.cos(yaw);
  fx._light({ x: mouth.x + sa * 3, y: 1.4, z: mouth.z + ca * 3, color: [1, 0.5, 0.16], intensity: 3.2, radius: 6 * S, life: 0.5, fadeIn: 0.05, fade: 0.3, flicker: 0.5 });
  burn(98);
  return true;
}

/** Does the inhale draw its own hot core at the lip (fx.inhaleTell)? Not with `a`: the core in the jaws is it. */
export const mfInhaleCore = () => !on();
