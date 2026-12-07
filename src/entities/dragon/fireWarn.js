import { TUNING } from './tuning.js';

// The fire warning (the owner, 2026-12-06: "all fire attacks needs to give a warning like a clear ascii smoke puffing out
// of the dragons nose and mouth"): before every fire move, smoke puffs out of the wyrm's nostrils and jaws, quicker and
// thicker as the fire comes, from the move's start (or a string's fire beat's windup) to its first timing cue. Grey
// smoke letters in the fire field (fx.fireSmoke, FIRE_KIND.smoke: it rides the level's wind) and a few embers. Visual
// only: nothing it does touches a hit or a timing. `?fireWarn=0` none (the moves as before).
//
//   fireWarnStep(d, a, dt)   called by the brain every frame (ai.js postRig) with the running action

export const FIRE_WARN = {
  // the moves whose fire leaves the wyrm (breath, spit, spells it breathes or roars up): smoke from the start of the move
  // to its first cue
  moves: [
    'breath', 'fireball', 'skyStrafe', 'hoverBarrage', 'emberStorm', 'fanVolley', 'cinderSpit', 'emberRain', 'fireWheel',
    'fireLanes', 'meteorRain', 'eruptions', 'flameRing', 'flameWall', 'nova', 'fireSerpent', 'firestorm', 'drakelings',
    'wisps', 'skyHunt', 'skyFurnace', 'skyCataclysm', 'fireBrand',
  ],
  rate: [3.5, 9], // puffs a second, the warning's start -> its cue
  min: 0.45, // s: a warning shorter than this still puffs this long (it starts that much ahead, k from 0.3)
  size: [0.32, 1.05], // m (x SCALE in fx): a puff's blob, leaving -> spread out
  life: [0.9, 1.4], // s a puff lives
  out: [0.9, 2.2], // m/s it leaves the nose / mouth along the head's facing, start -> cue
  up: 0.55, // m/s it rises
  heat: 0.32, // its heat (the field's smoke: soot, near black; the body under the letters)
  embers: [0, 3], // embers a mouth puff throws, start -> cue
  // the letters that make it read (fx.fireSmoke): the field's smoke is near black and vanishes on the dark forest, so
  // each puff throws a clump of pale grey glyph particles, a letter cell each, that spread and fade
  letters: { n: [6, 11], life: [1.0, 1.7], size: [0.42, 0.6], grow: 1.6, spread: 0.8, rise: 1.4, alpha: [0.65, 0.95] },
};

// Spat from the mouth (the owner, 2026-12-06: "all fire attacks or spells should be clear its coming from the dragon";
// picked: a fire bolt leaves its mouth and flies to where the spell rises). Visual only: a spell's circle starts writing
// itself where the bolt lands (incantation.js), a phoenix flies out of the jaws to its sigil as it emerges (brood.js);
// no hit and no timing moves. `?fireSpit=0` none (they appear in place, as before).
export const FIRE_SPIT = {
  speed: 22, // m/s the bolt flies
  time: [0.2, 0.5], // s it may take (clamped)
  arc: 0.12, // its arc's height, x the distance
  size: 0.55, // m (x SCALE in fx) the bolt's core
};

// The fire snap's burning ground (the owner, 2026-12-06, the furnace maw: "the fire wall spell needs to spawn naturally
// from the dragons mouth. right now it randomly together to the left at the same time"): it was laid from under the
// neck to 0.9 x the gout's range in one go (a 45 m/s front, the grass lit at three points at once). Now it starts on
// the ground under the jaws and rolls out along the gout at `speed` m/s, the grass catching as the front reaches it
// (hazards strip `ignite`). Its contact ticks keep their numbers. `?fireGround=0` as before. `back` (model units): it
// starts this far back from the jaws' ground point, still under the head; the snap's head lunges ~1.8 m past the hero
// it bites at, and from the jaws exactly the ground he stood on (under the head) no longer burned.
// `on`: false lays it as before (a headless scenario that must not change with it sets it)
export const FIRE_GROUND = { speed: 13, back: 1.0, on: true };
const GROUND_ON = (() => {
  try {
    return new URLSearchParams(globalThis.location?.search ?? '').get('fireGround') !== '0';
  } catch {
    return true;
  }
})();
/** Does the fire snap's ground roll out from the jaws (`?fireGround=0` off)? */
export const fireGroundOn = () => GROUND_ON && FIRE_GROUND.on !== false;

const SPIT_ON = (() => {
  try {
    return new URLSearchParams(globalThis.location?.search ?? '').get('fireSpit') !== '0';
  } catch {
    return true;
  }
})();
/** Are spells spat from the mouth (`?fireSpit=0` off)? */
export const fireSpitOn = () => SPIT_ON;

/** How long a bolt from the jaws (`from`, a point) to (x, y, z) flies, s. */
export function spitTime(from, x, y, z) {
  const S = FIRE_SPIT, L = Math.hypot(x - from.x, y - from.y, z - from.z);
  return Math.min(S.time[1], Math.max(S.time[0], L / S.speed));
}

/** Where a bolt from `from` to `to` is at u 0..1 along its arc: out.{x, y, z} (and its direction in out.vx/vy/vz). */
export function spitAt(from, to, u, out) {
  const L = Math.hypot(to.x - from.x, to.z - from.z), h = FIRE_SPIT.arc * L;
  out.x = from.x + (to.x - from.x) * u;
  out.z = from.z + (to.z - from.z) * u;
  out.y = from.y + (to.y - from.y) * u + h * 4 * u * (1 - u);
  out.vx = to.x - from.x;
  out.vz = to.z - from.z;
  out.vy = to.y - from.y + h * 4 * (1 - 2 * u);
  return out;
}

// A spark per wave (the owner, 2026-12-06: "a white spark when it comes per wave"; picked: on the fire itself, flashLead
// s before it reaches him): the waves that had none get their own (the fireball volley's flank shells, fx.js; every
// meteor, hazards.js), drawn where the fire is then, in the colour of its answer (red: roll). `?waveSpark=0` as before.
const WAVE_ON = (() => {
  try {
    return new URLSearchParams(globalThis.location?.search ?? '').get('waveSpark') !== '0';
  } catch {
    return true;
  }
})();
/** Do the waves that had no spark get one (`?waveSpark=0` off)? */
export const waveSparkOn = () => WAVE_ON;

// From the jaws (the owner, 2026-12-06: "some of the fire attacks the dragon spits out ... doesn't look like its coming
// directly from the dragons mouth"): every fire that leaves the mouth (bullets and their cues, fireballs, the meteor
// bolts, the snap's gout and smoke, the sky pillar) starts between the GLB's jaws (fx.fireFrom -> fx._jaws), as the
// breath already did; the hit cones keep rig.pt.mouth. `?fireJaws=0` the drake's lip line as before.
const JAWS_ON = (() => {
  try {
    return new URLSearchParams(globalThis.location?.search ?? '').get('fireJaws') !== '0';
  } catch {
    return true;
  }
})();
/** Does the fire leave from the GLB's jaws (`?fireJaws=0` off)? */
export const fireJawsOn = () => JAWS_ON;

const ON = (() => {
  try {
    return new URLSearchParams(globalThis.location?.search ?? '').get('fireWarn') !== '0';
  } catch {
    return true;
  }
})();
/** Is the fire warning on (`?fireWarn=0` off)? */
export const fireWarnOn = () => ON;

const MOVES = new Set(FIRE_WARN.moves);

/** One frame of the warning for the running action `a` (a brain action: name, T, beats, hits, cur). */
export function fireWarnStep(d, a, dt) {
  if (!ON || !a || !(dt > 0)) return;
  const pt = d.rig?.pt;
  if (!pt?.mouth || !pt.nostrils) return;
  const lead = TUNING.flashLead;
  let k = -1;
  if (MOVES.has(a.name)) {
    // the whole move: from its start to its first cue
    const b = a.beats?.[0];
    if (b && b.flashed) return;
    const end = b ? b.at + b.impactIn - lead : (a.dur ?? 1) * 0.5;
    k = warnK(a.T, 0, end);
  } else {
    // a string's fire beat (FIRE_SNAP, `fire: true`): from its windup to its cue
    const b = a.cur;
    if (!b || b.flashed || !a.hits?.[b.hit]?.K?.fire) return;
    k = warnK(a.T, b.at, b.at + b.impactIn - lead);
  }
  if (k < 0) return;
  d.fx?.fireSmoke?.(dt, pt.nostrils, pt.mouth, pt.headFwd, k);
}

/** 0 .. 1 through [t0, t1] (a short one starts at 0.3), or -1 outside it. */
function warnK(t, t0, t1) {
  if (!(t >= t0) || !(t <= t1)) return -1;
  const span = t1 - t0;
  if (span < FIRE_WARN.min) return 0.3 + 0.7 * Math.min(1, (t - t0) / Math.max(0.05, span));
  return (t - t0) / span;
}
