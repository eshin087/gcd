// Feet that grip the ground in the hero's fight moves (`?feetPlant=`, ADR-hero-feet-plant). Plan step 4b,
// 2026-12-02: the owner studied a reference game whose fighters' feet hold the ground, and picked "feet that grip
// the ground" to bring into gcd.
//
// Today (`0`): the walking planner (anim.js _feet) holds the feet on the ground only in the walking clips (loco,
// the guard, the parry, the charge, the heal). In every other clip the feet are the clip's own targets in MODEL
// space (anim.js P.rF / P.lF): wherever the root goes, they go. A swing that turns him to his aim, a step-in that
// carries the root further than the clip's footwork accounts for, a bounce off a guard, a stagger, a guard
// break: the feet slide over the grass with the body.
//
// `a`: in those clips a foot the clip has on the ground is pinned where it stands in the WORLD. When the spot the
// clip wants drifts more than `at` from it (the root carried on, a turn), it takes a quick arced step there, one
// foot at a time (the one further off first); a foot left further than `drag` is pulled along (the leg has an
// end). A foot the clip LIFTS (a step, a kick) is the clip's own, eased off the spot it stood on, and planted
// again where it comes down; a body carried faster than `free` m/s (a lunge, a dash) takes its feet with the move
// (the clip's own footwork already holds them where it means to). Knocked back (`skid` m/s of knockback) the
// planted feet skid with the body, as the walking planner's do. The same per-foot state as the walking planner,
// so a move starts from the feet he stood on and the walk resumes from where it left them.
// The guard's feet are untouched (the owner's pick `?guardFeet=a`: they stay where he stands; the guard is a
// walking clip already). Not the run cycle, the roll (its own keys: ADR-roll-run, ADR-roll-knee, ADR-roll-turn), the flurry or the plunge.
// The hero only (an animator built with opts.freeHand).
//
//     a       (the default, the owner's pick 2026-12-02) feet pinned in the world through the fight moves, quick arced re-steps, skids when shoved
//     0       the old way: the clip's model-space feet (`?feetPlant=0`; the headless suites build it)
//
// With no `location` (the headless suites) it is '0' unless GCD_FEETPLANT is set (moveChecks before / after).
const q = (name) => {
  try {
    return typeof location !== 'undefined' ? new URLSearchParams(location.search).get(name) : null;
  } catch {
    return null;
  }
};

export const FEET_PLANT_IDS = Object.freeze(['0', 'a']);
export const FEET_PLANT_NAMES = Object.freeze({
  0: "the fight moves' feet slide with the body (the old way)",
  a: 'feet pinned in the world through the fight moves: quick arced re-steps, a skid when shoved',
});
/** The clips whose feet it holds (the walking clips have the walking planner already). */
export const PLANT_KEYS = new Set(['attack', 'bounce', 'stagger', 'guardBreak', 'lean', 'lock']);
/**
 * at: m off its wanted spot before a planted foot steps (body metres); drag: m it is pulled along; turn: m of drift
 * per rad of the foot's turn off its wanted yaw; dur: a step lasts dur[0] + dur[1] × its size, dur[2] at most;
 * lift: it rises lift[0] + lift[1] × its size (m); cool: s between two steps; air: a foot wanted this far above the
 * ankle is the clip's; free: m/s of the root over which the feet are the clip's; skid: m/s of knockback over which
 * planted feet slide with the body; ease: s a foot the clip lifts eases off its spot.
 */
export const FEET_PLANT = Object.freeze({
  a: Object.freeze({ at: 0.12, drag: 0.45, turn: 0.22, dur: [0.07, 0.16, 0.16], lift: [0.035, 0.09], cool: 0.03, air: 0.03, free: 5.5, skid: 0.8, ease: 0.06 }),
});
export const FEET_PLANT_DEFAULT = 'a'; // the owner's pick, 2026-12-02 (the headless suites build '0')
const pick = (v, d) => (FEET_PLANT_IDS.includes(String(v)) ? String(v) : d);
const S = {
  mode: typeof location !== 'undefined' ? pick(q('feetPlant'), FEET_PLANT_DEFAULT) : pick(globalThis.process?.env?.GCD_FEETPLANT, '0'),
};
export const feetPlantMode = () => S.mode;
export const feetPlantTune = () => FEET_PLANT[S.mode] ?? null;
/** Lab / tests: switch live. Returns the id now set. */
export function setFeetPlant(id) {
  S.mode = pick(id, '0');
  return S.mode;
}
/** Does it hold this animator's feet in its current clip? (anim.js _feet) */
export const plantsFeet = (A) => A.freeHand === true && PLANT_KEYS.has(A.key) && !!feetPlantTune();

const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const wrap = (a) => a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

/**
 * The planner, on A.cur after the clip's pose (anim.js _feet calls it in place of leaving the feet to the clip).
 * `ch`: { rF, lF, rFy, lFy } the foot channels, `ANK` the ankle's height. Uses the animator's own per-foot state
 * (A.feet), its wanted feet (A.feetWant) and its _plant / _lift, as the walking planner and _feetClip do.
 */
export function plantFeet(A, dt, ch, ANK) {
  const T = feetPlantTune();
  const pl = A.player, cur = A.cur;
  if (!T || !pl?.position) return;
  const yaw = fin(pl.yaw), px = fin(pl.position.x), pz = fin(pl.position.z);
  const c = Math.cos(yaw), s = Math.sin(yaw), HS = A.drawScale;
  const sp = pl.groundVel ? Math.hypot(fin(pl.groundVel.x), fin(pl.groundVel.z)) : 0;
  const kb = pl.kb ? Math.hypot(fin(pl.kb.x), fin(pl.kb.z)) : 0;
  const skid = kb > T.skid;
  const off = fin(pl.position.y) > 0.03 || sp > T.free;
  if (A.stepCool > 0) A.stepCool -= dt;
  const W = A.feetWant;
  for (let fi = 0; fi < 2; fi++) {
    const i = fi ? ch.lF : ch.rF, iy = fi ? ch.lFy : ch.rFy, o = fi * 4;
    W[o] = cur[i];
    W[o + 1] = cur[i + 1];
    W[o + 2] = cur[i + 2];
    W[o + 3] = cur[iy];
  }
  // a planted foot's spot in model space, and how far it is from where the clip wants it
  const spot = (F, out) => {
    const wx = (F.wx - px) / HS, wz = (F.wz - pz) / HS;
    out[0] = wx * c - wz * s;
    out[1] = wx * s + wz * c;
    out[2] = wrap(F.wyaw - yaw);
    return out;
  };
  const drift = (F, o) => {
    if (!F.lock) return 0;
    spot(F, _m);
    return Math.hypot(_m[0] - W[o], _m[1] - W[o + 2]) + T.turn * Math.abs(wrap(_m[2] - W[o + 3]));
  };
  for (let fi = 0; fi < 2; fi++) {
    const F = A.feet[fi], O = A.feet[1 - fi];
    const i = fi ? ch.lF : ch.rF, iy = fi ? ch.lFy : ch.rFy, o = fi * 4;
    const dx = W[o], dy = W[o + 1], dz = W[o + 2], dyaw = W[o + 3];
    const air = off || dy > ANK + T.air;
    if (!F.init) {
      // (a clip entered with no planner state: the feet stand where the clip has them)
      F.init = true;
      F.hold = false;
      F.lock = false;
      F.mode = 2;
    }
    if (air) {
      // the clip's own: a step it lifts, a kick, a lunge carried fast. A planted foot eases off its spot
      if (F.lock && !off && T.ease > 0) {
        spot(F, _m);
        F.rx = _m[0];
        F.rz = _m[1];
        F.ryaw = _m[2];
        F.ry = ANK;
        F.mode = 3;
        F.s = 0;
        F.dur = T.ease;
      } else if (F.mode === 1 && !off && T.ease > 0) {
        // (mid-step: from where it was drawn last frame)
        F.rx = fin(F.ox, dx);
        F.rz = fin(F.oz, dz);
        F.ryaw = fin(F.oyaw, dyaw);
        F.ry = Math.max(ANK, fin(F.oy, ANK));
        F.mode = 3;
        F.s = 0;
        F.dur = T.ease;
      } else if (F.mode !== 3 || off) F.mode = 2;
      F.lock = false;
    } else if (!F.lock && F.mode === 3) {
      // it comes down while still easing: planted where it is drawn
      const e = ease(Math.min(1, F.s + dt / F.dur));
      A._plant(F, lerp(F.rx, dx, e), lerp(F.rz, dz, e), F.ryaw + wrap(dyaw - F.ryaw) * e, px, pz, c, s, yaw);
    } else if (!F.lock && F.mode !== 1) {
      A._plant(F, dx, dz, dyaw, px, pz, c, s, yaw); // it comes down: planted where the clip sets it
    } else if (F.lock) {
      if (skid) A._plant(F, dx, dz, dyaw, px, pz, c, s, yaw); // shoved: it skids with the body
      let d = drift(F, o);
      if (d > T.drag) {
        // the leg has an end: the spot is pulled along behind the body
        spot(F, _m);
        const k = 1 - T.drag / d;
        A._plant(F, _m[0] + (dx - _m[0]) * k, _m[1] + (dz - _m[1]) * k, _m[2] + wrap(dyaw - _m[2]) * k, px, pz, c, s, yaw);
        d = T.drag;
      }
      if (d > T.at && O.lock && A.stepCool <= 0 && d >= drift(O, (1 - fi) * 4)) {
        spot(F, _m);
        A._lift(F, 1, _m[0], ANK, _m[1], _m[2], clamp(T.dur[0] + T.dur[1] * d, T.dur[0], T.dur[2]));
        F.lift = clamp(d / T.drag, 0.2, 1);
      }
    }
    // write the foot
    if (F.lock) {
      spot(F, _m);
      cur[i] = _m[0];
      cur[i + 1] = ANK;
      cur[i + 2] = _m[1];
      cur[iy] = _m[2];
    } else if (F.mode === 3) {
      // released by the clip: from the spot it stood on to the clip's key (the key moves on meanwhile)
      F.s = Math.min(1, F.s + dt / F.dur);
      const e = ease(F.s);
      cur[i] = lerp(F.rx, dx, e);
      cur[i + 1] = lerp(fin(F.ry, ANK), dy, e);
      cur[i + 2] = lerp(F.rz, dz, e);
      cur[iy] = F.ryaw + wrap(dyaw - F.ryaw) * e;
      if (F.s >= 1) F.mode = 2;
    } else if (F.mode === 1) {
      // a quick arced step to the spot the clip wants (it moves on meanwhile: aimed at where it is now)
      F.s = Math.min(1, F.s + dt / F.dur);
      const e = ease(F.s);
      cur[i] = lerp(F.lx, dx, e);
      cur[i + 1] = lerp(F.ly, Math.max(ANK, dy), e) + Math.sin(Math.PI * F.s) * (T.lift[0] + T.lift[1] * F.lift);
      cur[i + 2] = lerp(F.lz, dz, e);
      cur[iy] = F.lyaw + wrap(dyaw - F.lyaw) * e;
      if (F.s >= 1) {
        A._plant(F, cur[i], cur[i + 2], cur[iy], px, pz, c, s, yaw);
        A.stepCool = T.cool;
      }
    }
    F.prevU = 0;
    F.ox = cur[i];
    F.oy = cur[i + 1];
    F.oz = cur[i + 2];
    F.oyaw = cur[iy];
  }
}
const _m = new Float64Array(3);
