import { TUNING } from './tuning.js';
import { BROOD } from './tuningBrood.js';
import { TELL, RESULT } from '../../combat/rules.js';
import { K_FIRE, K_SMOKE } from '../enemies/duelist/fx.js';
import { spitAt } from './fireWarn.js';

// The fire phoenixes (ADR-phoenix): the drakelings' move (broodAttacks.js) calls these up instead of
// drakelings. They live in the brood's drakeling pool (brood.js: same spawn, count, hp, cut, hold and
// death) and differ in how they fight and how they are drawn, both here:
//   phoenixStep(B, c, dt, p)  one frame of one phoenix (B the Brood, c its record, p the hero's position)
//   drawPhoenix(B, c, dt)     its body: heat in the fire field (B.fx: DuelFx _dot / _ink / _blob)
//
// HOW IT FIGHTS. It bursts out of the circle and climbs (`emerge`), wheels round the hero (`circle`),
// and once its time has come (c.life) and none other is rearing, it strikes ONCE, like a missile:
//   pwind   the tell ('combat:tell', phoenix: true: a shriek): it rears back and up, wings flared and
//           trembling, facing him, heating toward white, for the windup (red 0.62 s, blue 0.72 s);
//           its flash waits (brood._hold) while a cue of the other answer is due beside it
//   strike  the flash ('combat:flash', phoenix: true: the dive's shriek), then committed: straight at
//           where he stood, arriving exactly flashLead s later. Red bursts there (roll out); blue
//           strikes him (parry it: it is thrown back dead; a block or a hit: it bursts on him).
// A cut (1 hp; 2 for a heavy swing) kills it, mid-dive too; a cut it survives sends it reeling and
// cancels a strike it was rearing for. No strike starts while the wyrm's running move has a blow to
// come (brood._wyrmBusy), at most busyWait s past its time. Numbers: BROOD.phoenix.
//
// THE LOOK (`?phoenix=a|b|c`; `off` the drakelings as before). A FILLED body of fire (many small cool
// blobs a second, each living ~0.1 s, so the shape boils like fire and holds no blank cell): a body
// and a raised head with a hooked beak written on the letter grid, a scowl and two white-hot eyes, a
// white-hot heart, wings filled edge to edge with a bright leading edge and flame feathers torn off
// their trailing edge, a crest of flame off the head, a long tail of streamers that follows its path,
// and a burning trail behind it when it flies fast. Look jitter from the brood's own stream (B.lr).

const PX = BROOD.phoenix, PS = PX.strike;
const LOOKS = ['a', 'b', 'c'];
export const PHOENIX_LOOKS = ['off', ...LOOKS];
let LOOK = 'a';
try {
  const q = new URLSearchParams(globalThis.location?.search ?? '').get('phoenix');
  if (PHOENIX_LOOKS.includes(q)) LOOK = q;
} catch {
  /* headless */
}
/** 'off' (the drakelings) | 'a' | 'b' | 'c'. A summon reads it as it spawns; the look is read live. */
export const phoenixLook = () => LOOK;
export const setPhoenixLook = (k) => {
  if (PHOENIX_LOOKS.includes(k)) LOOK = k;
  return LOOK;
};
// where a red dive's cue is drawn (`?phoenixSpark=0`: on the ground where it will burst, as before). Default: on the
// phoenix itself as it dives (the owner, 2026-12-06: the spark must show on it before it dives, so a roll at the spark is
// a perfect dodge), and the spot it will burst on heats up (the wyrm's heatFlare) so where it lands still reads
let SPARK_ON_BODY = true;
try {
  SPARK_ON_BODY = new URLSearchParams(globalThis.location?.search ?? '').get('phoenixSpark') !== '0';
} catch {
  /* headless */
}
/** Is a red dive's cue drawn on the phoenix (`?phoenixSpark=0`: on the ground)? */
export const phoenixSparkOnBody = () => SPARK_ON_BODY;

/** Does the drakelings' move call up phoenixes now? */
export const phoenixOn = () => LOOK !== 'off';

const _sp = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
const TAU = Math.PI * 2;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const perPh = (v, ph) => (Array.isArray(v) ? v[Math.max(0, Math.min(v.length - 1, (ph | 0) - 1))] : v);
const SEGS = 9; // the brood's chain (brood.js): links of its tail
const LINK = 0.44;

// ---------------------------------------------------------------- how it fights
/** One frame of a phoenix. False once it is gone (burst, parried, guttered out). */
export function phoenixStep(B, c, dt, p) {
  const lead = TUNING.flashLead;
  switch (c.state) {
    case 'emerge': {
      if (c.spitT > 0) {
        // spat from the jaws to its sigil (brood.js spawn, fireWarn.js FIRE_SPIT)
        const u = Math.min(1, c.st / c.spitT), P = spitAt(c.spitFrom, c.spitTo, u, _sp);
        c.x = P.x;
        c.y = P.y;
        c.z = P.z;
        c.vx = P.vx / c.spitT;
        c.vy = P.vy / c.spitT;
        c.vz = P.vz / c.spitT;
        if (u >= 1) {
          // it lands on its sigil and bursts up out of the circle, as before
          c.spitT = 0;
          c.vx = c.spitTo.vx;
          c.vy = c.spitTo.vy;
          c.vz = c.spitTo.vz;
          B._burstOut(c);
        }
        break;
      }
      // thrown up out of the circle, climbing to its height, wings beating hard
      c.vy += (PX.height + 0.6 - c.y) * dt * 3 - c.vy * dt * 1.5;
      c.vx *= Math.exp(-1.5 * dt);
      c.vz *= Math.exp(-1.5 * dt);
      B._move(c, dt);
      if (c.st >= PX.emerge) B._to(c, 'circle');
      break;
    }
    case 'circle': {
      orbit(B, c, dt, p);
      if (c.t < c.life || B.time < B.nextLunge) break;
      let rearing = false;
      for (const o of B.drakes) if (o.alive && o !== c && o.state === 'pwind') rearing = true;
      if (rearing) break;
      const busy = B._wyrmBusy();
      if (!busy || c.t >= c.life + BROOD.busyWait) tryStrike(B, c, p);
      break;
    }
    case 'pwind': {
      const blue = c.tell === TELL.BLUE, S = blue ? PS.blue : PS.red, W = S.windup;
      const k = clamp01(c.st / W);
      // it rears back and up from him, facing him (it tracks him until its flash)
      const hx = p.x - c.x, hz = p.z - c.z, hl = Math.hypot(hx, hz) || 1;
      c.fx = hx / hl;
      c.fz = hz / hl;
      const back = PS.standoff + PS.pull * k;
      const gx = p.x - c.fx * back, gz = p.z - c.fz * back, gy = PX.height + PS.rise * k;
      const kk = Math.min(1, dt * 6);
      c.vx += ((gx - c.x) * 3 - c.vx) * kk;
      c.vz += ((gz - c.z) * 3 - c.vz) * kk;
      c.vy += ((gy - c.y) * 4 - c.vy) * kk;
      B._move(c, dt);
      const tti = W - c.st + lead;
      if (!c.flashed && tti <= lead + 0.1 && B._hold(c, dt, tti, blue ? 'guard' : 'dodge', 'drakelings')) break;
      if (c.st >= W) commit(B, c, p, S);
      break;
    }
    case 'strike': {
      // committed: straight on to where he stood (no turning)
      B._move(c, dt);
      if (c.st >= c.delay - 1e-6) {
        land(B, c, p);
        return false;
      }
      break;
    }
    case 'reel': {
      c.vx *= Math.exp(-3 * dt);
      c.vz *= Math.exp(-3 * dt);
      c.vy += (PX.height - c.y) * dt * 3 - c.vy * dt * 2;
      B._move(c, dt);
      if (c.st >= c.delay) B._to(c, 'circle');
      break;
    }
    default:
      B._to(c, 'circle');
  }
  return c.alive;
}

/** It wheels round him on its ring, bobbing, keeping apart from the others; it faces where it flies. */
function orbit(B, c, dt, p) {
  const rr = PX.orbitR[0] + (PX.orbitR[1] - PX.orbitR[0]) * (0.5 + 0.5 * Math.sin(c.seed + c.t * 0.7));
  c.slot += PX.orbitW * dt * (c.id % 2 ? 1 : 0.85);
  const gx = p.x + Math.cos(c.slot) * rr, gz = p.z + Math.sin(c.slot) * rr;
  const gy = PX.height + Math.sin(c.t * 2.1 + c.seed) * 0.35;
  const ax = gx - c.x, az = gz - c.z, al = Math.hypot(ax, az);
  const want = Math.min(PX.speed, al * 2.4);
  const tvx = al > 1e-3 ? (ax / al) * want : 0, tvz = al > 1e-3 ? (az / al) * want : 0;
  const k = Math.min(1, (PX.accel / Math.max(1, PX.speed)) * dt * 2);
  c.vx += (tvx - c.vx) * k;
  c.vz += (tvz - c.vz) * k;
  c.vy += (gy - c.y) * dt * 6 - c.vy * dt * 3;
  for (const o of B.drakes) {
    if (!o.alive || o === c) continue;
    const sx = c.x - o.x, sz = c.z - o.z, s2 = sx * sx + sz * sz;
    if (s2 < 4 && s2 > 1e-4) {
      c.vx += (sx / s2) * dt * 8;
      c.vz += (sz / s2) * dt * 8;
    }
  }
  B._move(c, dt);
  const hx = p.x - c.x, hz = p.z - c.z, hl = Math.hypot(hx, hz) || 1, sp = Math.hypot(c.vx, c.vz);
  const fx = sp > 2 ? c.vx / sp : hx / hl, fz = sp > 2 ? c.vz / sp : hz / hl;
  c.fx += (fx - c.fx) * Math.min(1, dt * 6);
  c.fz += (fz - c.fz) * Math.min(1, dt * 6);
  const fl = Math.hypot(c.fx, c.fz) || 1;
  c.fx /= fl;
  c.fz /= fl;
}

/** It rears to strike (blue by the phase's share), unless a cue of the other answer is due then. */
function tryStrike(B, c, p) {
  const d = B.d;
  const blue = Math.random() < perPh(PX.blue, d.phase ?? 1);
  const S = blue ? PS.blue : PS.red;
  const impactIn = S.windup + TUNING.flashLead;
  const now = B.game.time ?? B.time;
  // (the wyrm's own blows, bullets and hazards are in the brain's cue ledger)
  if (d.brain?._clash?.(now + impactIn, blue ? 'guard' : 'dodge', 0.45, null)) {
    B.nextLunge = B.time + 0.35;
    return;
  }
  c.tell = blue ? TELL.BLUE : TELL.RED;
  B._to(c, 'pwind', true);
  c.told = true;
  B.stats.strikes = (B.stats.strikes ?? 0) + 1;
  d.emit?.('combat:tell', { source: 'dragon', attack: 'drakelings', tell: c.tell, impactIn, x: blue ? c.x : p.x, z: blue ? c.z : p.z, hazard: true, brood: true, phoenix: true });
  // its wings flare: a gout of flame off each wing and a scatter of embers
  const fx = B.fx;
  if (fx) {
    const rx = c.fz, rz = -c.fx;
    for (let i = 0; i < 12; i++) {
      const side = i % 2 ? 1 : -1, o = B.lrand(0.6, 2.2);
      fx._blob(c.x + rx * side * o, c.y + B.lrand(0, 0.5), c.z + rz * side * o, rx * side * B.lrand(1, 3), B.lrand(1, 3), rz * side * B.lrand(1, 3), B.lrand(0.25, 0.4), 0.55, 0.9, 0.3, 0, K_FIRE, 2, 1.5);
    }
  }
  B._embers(c.x, c.y, c.z, 8, 0, 0, 0);
}

/** The flash: it locks onto where he stands and dives, arriving exactly flashLead s later. */
function commit(B, c, p, S) {
  const lead = TUNING.flashLead, red = c.tell === TELL.RED;
  c.tx = p.x;
  c.tz = p.z;
  c.ty = S.aimY;
  if (red && !SPARK_ON_BODY) B._flash(c, c.tell, p.x, 0.6, p.z);
  else B._flash(c, c.tell, c.x, c.y, c.z); // (the cue on its body: red for a dive, blue for a strike)
  if (red && SPARK_ON_BODY) B.d.fx?.heatFlare?.(p.x, p.z, PS.red.r); // (where it will burst)
  const dx = c.tx - c.x, dy = c.ty - c.y, dz = c.tz - c.z;
  c.vx = dx / lead;
  c.vy = dy / lead;
  c.vz = dz / lead;
  const l = Math.hypot(dx, dz) || 1;
  c.fx = dx / l;
  c.fz = dz / l;
  B._to(c, 'strike');
  c.delay = lead;
  B.nextLunge = B.time + PX.salvo;
  if (red) B.stats.dives++;
  else B.stats.lunges++;
}

/** It arrives: red bursts on the spot; blue strikes him (a parry throws it back dead). */
function land(B, c, p) {
  c.x = c.tx;
  c.y = c.ty;
  c.z = c.tz;
  if (c.tell === TELL.RED) {
    const S = PS.red;
    B._burst(c, c.tx, c.tz, S.r, S.damage, S.burn, S.knockback, 'drakelings');
  } else {
    const S = PS.blue;
    if (B._touches(c, p, S.hitR)) {
      const r = B._blow(c, TELL.BLUE, S.damage, S.knockback, 0, 'drakelings');
      if (r === RESULT.PARRIED) {
        B.stats.cut++;
        B._die(c, true, -c.fx, -c.fz);
        return;
      }
    }
    B._burst(c, c.tx, c.tz, S.popR, 0, 0, 0, 'drakelings', false);
  }
  wingBurst(B, c);
}

/** It bursts into wings of fire: a ring of flame thrown out low along the ground. */
function wingBurst(B, c) {
  const fx = B.fx;
  if (!fx || !Number.isFinite(c.x + c.z)) return;
  const n = B.low ? 10 : 20;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + B.lrand(-0.15, 0.15), sp = B.lrand(4, 8);
    fx._blob(c.x, 0.85, c.z, Math.cos(a) * sp, B.lrand(0.5, 2), Math.sin(a) * sp, B.lrand(0.3, 0.45), 0.7, 1.1, 0.35, 0, K_FIRE, 3, 1);
  }
}

// ---------------------------------------------------------------- how it is drawn
/** n blobs due this frame on accumulator `slot` at `rate` a second (at most `cap`). */
function due(c, slot, rate, dt, cap) {
  const A = c.pacc;
  A[slot] += rate * dt;
  let n = Math.floor(A[slot]);
  if (n <= 0) return 0;
  A[slot] -= n;
  if (n > cap) n = cap;
  return n;
}

// its frame this frame: forward f (3D), right r (level), up u
const F = { fx: 0, fy: 0, fz: 1, rx: 1, rz: 0, ux: 0, uy: 1, uz: 0 };
// the wing's points (shoulder, wrist, tip, trailing middle, trailing root)
const Wg = new Float32Array(15);

const O = new Float32Array(3); // its centre this frame
let SC = 1; // its look's scale this frame
const _q = new Float32Array(3);
const _q2 = new Float32Array(3);
/** A point of its body: `a` m forward, `l` m right, `h` m up from its centre (in its frame F). */
function P(a, l, h, out) {
  a *= SC;
  l *= SC;
  h *= SC;
  out[0] = O[0] + F.fx * a + F.rx * l + F.ux * h;
  out[1] = O[1] + F.fy * a + F.uy * h;
  out[2] = O[2] + F.fz * a + F.rz * l + F.uz * h;
  return out;
}

function frame(c) {
  const sp = Math.hypot(c.vx, c.vy, c.vz);
  const k = c.state === 'strike' ? 1 : clamp01((sp - 3) / 8) * 0.6;
  let fx = c.fx * (1 - k) + (sp > 1e-3 ? (c.vx / sp) * k : 0);
  let fy = sp > 1e-3 ? (c.vy / sp) * k : 0;
  let fz = c.fz * (1 - k) + (sp > 1e-3 ? (c.vz / sp) * k : 0);
  let l = Math.hypot(fx, fy, fz);
  if (!(l > 1e-3)) {
    fx = c.fx;
    fy = 0;
    fz = c.fz;
    l = Math.hypot(fx, fz) || 1;
  }
  fx /= l;
  fy /= l;
  fz /= l;
  let rx = fz, rz = -fx, rl = Math.hypot(rx, rz);
  if (!(rl > 0.2)) {
    rx = c.fz;
    rz = -c.fx;
    rl = Math.hypot(rx, rz) || 1;
  }
  rx /= rl;
  rz /= rl;
  F.fx = fx;
  F.fy = fy;
  F.fz = fz;
  F.rx = rx;
  F.rz = rz;
  // up = f x r
  F.ux = fy * rz;
  F.uy = fz * rx - fx * rz;
  F.uz = -fy * rx;
  if (F.uy < 0) {
    F.ux = -F.ux;
    F.uy = -F.uy;
    F.uz = -F.uz;
  }
  return F;
}

/** A look hash 0..1 of a phoenix's seed and an index (a ragged wing's feather lengths). */
function hashOf(seed, i) {
  const h = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  return h - Math.floor(h);
}
/** How far a tail streamer `s` (-1..1) is off the tail's line at `u` (0 its root, 1 its tip). */
function tailOff(L, s, u, wave) {
  return s * L.tailFan * SC * u * (1 + 0.3 * Math.sin(wave + u * 4 + s * 2));
}

/**
 * A phoenix this frame, in the house style: a FILLED body of fire (many small blobs a second, each
 * living ~0.1 s: it boils like fire and holds no blank cell) inside an outline of strokes written on the
 * letter grid (DuelFx._ink in the script ink, which holds its shape): the wings' leading edges and the
 * jagged line of their feathers, the hooked beak, a scowl; white-hot eyes and heart (one or two cells).
 * Its tail streams back along its path (the brood's chain, eased out behind it while it hangs) as
 * streamers of fire; a burning trail is left in the air when it flies fast. Heats rise through its
 * windup and burn hottest in its dive.
 */
export function drawPhoenix(B, c, dt) {
  const fx = B.fx;
  if (!fx || !B.game.fx?.fire || !(dt > 0)) return;
  const etched = B.game.fx?.astra?.pass('drakelings')?.revision === 11;
  // A stroke is tied to a single wing pose. Settle the ordinary shared
  // exposure clock first for any other tell in the same simulation step.
  // Submit just the final pose once, including when coming out of a
  // hit pause at a different frame rate. Still age the live fire below.
  const print = !etched || (B.game.visualStep !== false && B.game.fxDt > 0);
  const pose = etched ? -1 : 0;
  if (etched) {
    fx._frame();
    B.game.fx.fire.recyclePrinted?.(B.game.fxDt);
  }
  const L = PX.looks[LOOK] ?? PX.looks.a;
  const low = B.low, share = (low ? 0.5 : 1) * (L.dens ?? 1), HK = 1 / Math.sqrt(Math.max(0.25, share));
  const f = frame(c);
  const x = c.x, y = c.y, z = c.z;
  const wind = c.state === 'pwind' ? clamp01(c.st / (c.tell === TELL.BLUE ? PS.blue.windup : PS.red.windup)) : 0;
  const dive = c.state === 'strike';
  const hk = (1 + 0.35 * wind + (dive ? 0.3 : 0)) * (c.state === 'emerge' ? 0.7 + 0.3 * clamp01(c.st / PX.emerge) : 1);
  // While the original warning plays, leave a dark edge around the
  // new flight feathers and a clear gap between the signal and bill.
  const hush = etched ? (dive ? 0.49 : 0.83 - 0.29 * wind) : 1;
  const lk = Math.min(1.15, hk) * hush; // (a line's heat: above ~1.2 a stroke prints as a white digit)
  const ink = B._ink, fill = L.ink === 'fire' ? K_FIRE : ink;
  SC = L.scale ?? 1;
  // Clear the space between the serrated feather tips and the fine
  // lines on the shoulders, especially on the plunge. Retain the full
  // sampling of the bill, crest and supporting flight feathers.
  const SZ = (L.size ?? 0.7) * SC * (etched ? 0.73 : 1);
  c.unfolded = etched;
  // the body moves with it for its short life (else it smears into a streak at speed)
  const bvx = c.vx * 0.9, bvy = c.vy * 0.9, bvz = c.vz * 0.9;
  O[0] = x;
  O[1] = y;
  O[2] = z;
  const q = _q, q2 = _q2;

  // --- the tail: the chain eased out behind it (it streams back while it hangs)
  const C = c.chain;
  const ease = 1 - Math.exp(-dt * (dive ? 1 : 4));
  for (let i = 1; i < SEGS; i++) {
    const j = i * 3, back = (i * LINK + 0.2) * SC;
    C[j] += (x - f.fx * back - C[j]) * ease;
    C[j + 1] += (y - f.fy * back - 0.1 * i * (1 - Math.abs(f.fy)) - C[j + 1]) * ease;
    C[j + 2] += (z - f.fz * back - C[j + 2]) * ease;
  }
  const nT = Math.max(1, L.tailN | 0), wave = c.t * 5 + c.seed;
  // its streamers: a stroke each from the root of the tail out along the first half of the chain,
  // fanning apart (the fire round them carries them on: a stroke per cell costs a blob a frame)
  for (let s0 = 0; s0 < nT; s0++) {
    const s = nT === 1 ? 0 : nT === 2 ? (s0 ? 0.5 : -0.5) : s0 - 1;
    let px = C[3], py = C[4], pz = C[5];
    for (let i = 2; i < SEGS - 3; i++) {
      const j = i * 3, u = i / (SEGS - 1), off = tailOff(L, s, u, wave);
      const nx = C[j] + f.rx * off, ny = C[j + 1] + 0.12 * Math.sin(wave * 1.3 + u * 6 + s), nz = C[j + 2] + f.rz * off;
      if (print) fx._ink(px, py, pz, nx, ny, nz, pose, L.tailLine * lk * (1 - 0.45 * u), 0, L.tailLine * lk * (1 - 0.45 * (u + 1 / 8)), i > 2 ? 1 : 0, ink);
      px = nx;
      py = ny;
      pz = nz;
    }
  }
  // and the fire round them
  let m = due(c, 0, 420 * share, dt, 36);
  while (m-- > 0) {
    const s = nT === 1 ? 0 : nT === 2 ? (B.lr() < 0.5 ? -0.5 : 0.5) : Math.floor(B.lr() * 3) - 1;
    const u = 0.1 + B.lr() * 0.9, fi = u * (SEGS - 1), i0 = Math.min(SEGS - 2, Math.floor(fi)), tt = fi - i0;
    const j0 = i0 * 3, j1 = j0 + 3, off = tailOff(L, s, u, wave);
    const px = C[j0] + (C[j1] - C[j0]) * tt + f.rx * off, py = C[j0 + 1] + (C[j1 + 1] - C[j0 + 1]) * tt, pz = C[j0 + 2] + (C[j1 + 2] - C[j0 + 2]) * tt + f.rz * off;
    const sz = SZ * (1 - 0.4 * u);
    fx._blob(px + B.lrand(-0.1, 0.1), py, pz + B.lrand(-0.1, 0.1), bvx * (1 - u) * 0.6, B.lrand(0.3, 0.9), bvz * (1 - u) * 0.6, B.lrand(0.1, 0.16), sz, sz * 0.6, L.tail * HK * hk * hush * (1 - 0.5 * u), 0.02, fill, 1, 0);
  }
  // a burning trail left in the air behind it (fast flight: its dive draws a streak of fire)
  const spd = Math.hypot(c.vx, c.vy, c.vz);
  m = due(c, 1, (dive ? 180 : 20 + spd * 5) * share, dt, 12);
  const T = (SEGS - 1) * 3;
  while (m-- > 0) {
    const u = B.lr();
    const px = dive ? x - c.vx * dt * u : C[T - 3] + (C[T] - C[T - 3]) * u, py = dive ? y - c.vy * dt * u : C[T - 2] + (C[T + 1] - C[T - 2]) * u, pz = dive ? z - c.vz * dt * u : C[T - 1] + (C[T + 2] - C[T - 1]) * u;
    fx._blob(px + B.lrand(-0.15, 0.15), py + B.lrand(-0.1, 0.1), pz + B.lrand(-0.15, 0.15), 0, B.lrand(0.4, 1.2), 0, B.lrand(0.3, 0.5), 0.6, 0.3, L.trail * HK * (dive ? 1.4 : 1), 0, K_FIRE, 1.5, 0);
  }

  // --- the wings: beating as it wheels; flared high and trembling as it rears; swept back in the dive
  const ph = c.t * (c.state === 'emerge' ? 13 : 7.5) + c.seed;
  let open, lift, sweep = L.sweep;
  if (dive) {
    open = 0.45;
    lift = 0.15;
    sweep = L.sweep + 0.9;
  } else if (c.state === 'pwind') {
    open = 1 + 0.15 * wind;
    lift = 0.3 + 0.4 * wind + 0.07 * Math.sin(c.t * 47);
    sweep = L.sweep * (1 - 0.4 * wind);
  } else {
    open = 0.8 + 0.2 * Math.cos(ph);
    lift = 0.6 * Math.sin(ph);
  }
  const span = L.span * (etched ? 1.08 : 1), chord = L.chord, NF = 6;
  for (let side = -1; side <= 1; side += 2) {
    // shoulder, wrist, tip, trailing middle, trailing root
    P(0.15, side * 0.2, 0.1, q);
    Wg[0] = q[0]; Wg[1] = q[1]; Wg[2] = q[2];
    P(0.25 - 0.25 * sweep, side * span * 0.45 * open, lift * 0.45 + 0.08, q);
    Wg[3] = q[0]; Wg[4] = q[1]; Wg[5] = q[2];
    P(-sweep, side * span * open, lift, q);
    Wg[6] = q[0]; Wg[7] = q[1]; Wg[8] = q[2];
    if (etched) {
      const at = side < 0 ? 0 : 9;
      for (let j = 0; j < 9; j++) c.edges[at + j] = Wg[j];
    }
    P(-sweep * 0.5 - chord * 0.8, side * span * 0.5 * open, lift * 0.4 - 0.05, q);
    Wg[9] = q[0]; Wg[10] = q[1]; Wg[11] = q[2];
    P(-chord * 0.55, side * 0.16, 0, q);
    Wg[12] = q[0]; Wg[13] = q[1]; Wg[14] = q[2];
    const slot = side < 0 ? 2 : 3;
    // the membrane: filled edge to edge (three triangles: shoulder-wrist-tip, shoulder-tip-middle,
    // shoulder-middle-root), hotter toward the leading edge
    let n = due(c, slot, 1000 * share, dt, 60);
    while (n-- > 0) {
      const tri = B.lr(), a = 0, b = tri < 0.3 ? 3 : tri < 0.75 ? 6 : 9, cc = tri < 0.3 ? 6 : tri < 0.75 ? 9 : 12;
      const r1 = Math.sqrt(B.lr()), r2 = B.lr();
      const wa = 1 - r1, wb = r1 * (1 - r2), wc = r1 * r2;
      const px = Wg[a] * wa + Wg[b] * wb + Wg[cc] * wc, py = Wg[a + 1] * wa + Wg[b + 1] * wb + Wg[cc + 1] * wc, pz = Wg[a + 2] * wa + Wg[b + 2] * wb + Wg[cc + 2] * wc;
      const leading = tri < 0.3 ? 1 - wc * 0.4 : 0.5 - 0.3 * wc;
      const bs = SZ * (0.85 + 0.3 * B.lr());
      fx._blob(px, py, pz, bvx, bvy + B.lrand(0.1, 0.4), bvz, B.lrand(0.08, 0.12), bs, bs * 0.8, L.wing * HK * hk * hush * (0.7 + 0.6 * leading), 0.02, fill, 0, 0);
      if (L.smoke > 0 && (n & 1) === 0) fx._blob(px, py - 0.05, pz, bvx, bvy, bvz, 0.12, bs * 1.5, bs * 1.3, 0.35 * L.smoke, 0.2, K_SMOKE, 0, 0);
    }
    // the outline: the leading edge (shoulder, wrist, tip) bright, then the feathers' jagged edge
    // from the tip back to the body: each primary a point thrown back off the trailing edge
    if (print) fx._ink(Wg[0], Wg[1], Wg[2], Wg[3], Wg[4], Wg[5], pose, L.edge * lk * 0.85, 0, L.edge * lk, 0, ink);
    if (print) fx._ink(Wg[3], Wg[4], Wg[5], Wg[6], Wg[7], Wg[8], pose, L.edge * lk, 0, L.edge * lk * 0.9, 1, ink);
    let ax = Wg[6], ay = Wg[7], az = Wg[8];
    for (let i = 1; i <= NF; i++) {
      const u = i / NF, a0 = u <= 0.5 ? 6 : 9, b0 = u <= 0.5 ? 9 : 12, t = u <= 0.5 ? u * 2 : (u - 0.5) * 2;
      const bx = Wg[a0] + (Wg[b0] - Wg[a0]) * t, by = Wg[a0 + 1] + (Wg[b0 + 1] - Wg[a0 + 1]) * t, bz = Wg[a0 + 2] + (Wg[b0 + 2] - Wg[a0 + 2]) * t;
      // (a ragged wing: feathers of every length, a few burnt short)
      const rag = L.ragged * (hashOf(c.seed, i + side * 9) - 0.5) * 2;
      const len = L.feather * (1.15 - 0.6 * u) * (1 + rag) * (dive ? 1.4 : 1) *
        (etched ? (i % 2 ? 1.71 : 0.82) : 1);
      const flick = 0.06 * Math.sin(c.t * 19 + i * 2.1 + side);
      // the feather's tip, back from the edge between this point and the last
      const mx = (ax + bx) / 2 - f.fx * len + f.rx * side * (0.1 * (1 - u) + flick), my = (ay + by) / 2 - f.fy * len - 0.04, mz = (az + bz) / 2 - f.fz * len + f.rz * side * (0.1 * (1 - u) + flick);
      const e = L.edge * lk * (0.75 - 0.25 * u) * (etched ? (i % 2 ? 1.14 : 0.75) : 1);
      if (print) fx._ink(ax, ay, az, mx, my, mz, pose, e, 0, e * 0.8, 1, ink);
      if (print) fx._ink(mx, my, mz, bx, by, bz, pose, e * 0.8, 0, e, 1, ink);
      // and the feather filled to its tip
      let k = due(c, slot + 2, 30 * share, dt, 3);
      while (k-- > 0) {
        const w = B.lr() * 0.8;
        fx._blob(bx + (mx - bx) * w, by + (my - by) * w, bz + (mz - bz) * w, bvx, bvy + 0.3, bvz, 0.1, SZ * 0.8, SZ * 0.5, L.wing * HK * hk * hush * 0.9, 0.02, fill, 0, 0);
      }
      ax = bx;
      ay = by;
      az = bz;
    }
  }

  // --- the body: a filled egg of fire from the tail's root to the breast
  let n = due(c, 6, 520 * share, dt, 40);
  while (n-- > 0) {
    const a = B.lrand(-0.6, 0.62), w = L.bodyW * Math.sqrt(Math.max(0.05, 1 - ((a - 0.05) / 0.68) ** 2));
    const l = B.lrand(-1, 1) * w, h = B.lrand(-0.7, 0.8) * w;
    const cen = 1 - Math.abs(l) / Math.max(0.05, w);
    P(a, l, h, q);
    const bs = SZ * (0.8 + 0.4 * B.lr());
    fx._blob(q[0], q[1], q[2], bvx, bvy + B.lrand(0.1, 0.4), bvz, B.lrand(0.09, 0.13), bs, bs * 0.75, L.body * HK * hk * hush * (0.75 + 0.5 * cen), 0.02, fill, 0, 0);
    if (L.smoke > 0 && (n & 1) === 0) fx._blob(q[0], q[1] - 0.05, q[2], bvx, bvy, bvz, 0.12, bs * 1.6, bs * 1.4, 0.4 * L.smoke, 0.2, K_SMOKE, 0, 0);
  }
  // the head: raised on the neck, a ball of fire
  const hdA = 0.85 + (dive ? 0.12 : 0), hdH = dive ? 0.05 : 0.28;
  n = due(c, 7, 260 * share, dt, 24);
  while (n-- > 0) {
    const t = B.lr();
    // (the neck: from the breast up to the head; the rest the head)
    const a = t < 0.35 ? 0.4 + (hdA - 0.4) * (t / 0.35) : hdA + B.lrand(-0.18, 0.16), hh = t < 0.35 ? hdH * (t / 0.35) : hdH + B.lrand(-0.12, 0.14);
    const l = B.lrand(-1, 1) * (t < 0.35 ? 0.15 : 0.2);
    P(a, l, hh, q);
    fx._blob(q[0], q[1], q[2], bvx, bvy + B.lrand(0.1, 0.3), bvz, B.lrand(0.08, 0.12), SZ * 0.8, SZ * 0.6, L.head * HK * hk * hush, 0.02, fill, 0, 0);
  }
  // the beak: a hooked wedge written on the grid (the upper bill out and down to the hook, the jaw under)
  const bk = L.beak * lk;
  P(hdA + 0.14, 0, hdH + 0.08, q);
  const b0x = q[0], b0y = q[1], b0z = q[2];
  P(hdA + 0.55, 0, hdH - 0.02, q);
  const b1x = q[0], b1y = q[1], b1z = q[2];
  P(hdA + 0.48, 0, hdH - 0.24, q);
  if (print) fx._ink(b0x, b0y, b0z, b1x, b1y, b1z, pose, bk * 0.9, 0, bk, 0, ink);
  if (print) fx._ink(b1x, b1y, b1z, q[0], q[1], q[2], pose, bk, 0, bk * 0.8, 1, ink);
  P(hdA + 0.1, 0, hdH - 0.12, q2);
  if (print) fx._ink(q2[0], q2[1], q2[2], q[0], q[1], q[2], pose, bk * 0.6, 0, bk * 0.7, 1, ink);
  // the scowl over each eye and the eyes: white-hot, one cell each
  const eye = L.eye * (1 + 0.2 * wind + (dive ? 0.25 : 0));
  for (let side = -1; side <= 1; side += 2) {
    P(hdA + 0.22, side * 0.06, hdH + 0.17, q);
    P(hdA - 0.04, side * 0.24, hdH + 0.27, q2);
    if (print) fx._ink(q[0], q[1], q[2], q2[0], q2[1], q2[2], pose, L.brow * lk, 0, L.brow * lk * 0.7, 0, ink);
    P(hdA + 0.1, side * 0.13, hdH + 0.07, q);
    if (!etched) fx._dot(q[0], q[1], q[2], 0.14, eye, K_FIRE);
    else if (print) fx._blob(q[0], q[1], q[2], 0, 0, 0, pose, 0.14, 0.14, eye, eye, K_FIRE);
  }
  // the heart: a white-hot knot in its breast, throbbing (faster as it rears)
  P(0.1, 0, 0.02, q);
  if (!etched) fx._dot(q[0], q[1], q[2], 0.22, L.core * (0.85 + 0.15 * Math.sin(c.t * (9 + 14 * wind))) * lk, K_FIRE);
  else if (print) fx._blob(q[0], q[1], q[2], 0, 0, 0, pose, 0.22, 0.22, L.core * (0.85 + 0.15 * Math.sin(c.t * (9 + 14 * wind))) * lk, L.core * (0.85 + 0.15 * Math.sin(c.t * (9 + 14 * wind))) * lk, K_FIRE);
  // the crest: tongues of flame streaming back off the head
  n = due(c, 5, 150 * share * (L.crest > 0 ? 1 : 0), dt, 10);
  while (n-- > 0) {
    P(hdA - 0.05, B.lrand(-0.08, 0.08), hdH + 0.2, q);
    const sp = B.lrand(2.2, 3.4);
    fx._blob(q[0], q[1], q[2], bvx - f.fx * sp + f.ux * 1.2, bvy - f.fy * sp + f.uy * 1.2, bvz - f.fz * sp + f.uz * 1.2, B.lrand(0.14, 0.22), 0.4, 0.16, L.crest * HK * hk, 0, K_FIRE, 1, 0);
  }
}
