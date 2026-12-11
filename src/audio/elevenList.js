import { ELEVEN_FILES } from './elevenFiles.js';

// The ElevenLabs sound set (`?sfx=eleven`, ADR-eleven-sfx): gcd's sounds and the Cinder Wyrm's, made with
// ElevenLabs and picked by ear by the owner over eleven audition rounds (scripts/audio/elevenlabs-sfx.json
// holds every prompt and pick; build-eleven.py builds the files, elevenFiles.js lists them). Content is data:
// this file says which synth sound (audio.js play(name, opts)) each one stands in for, and how it plays.
//
// It replaces the synth recipe inside play(): the same voice, bus, pan, distance and reverb as the recipe it
// replaces, so where and how loud a sound sits in the world is the synth's. A sound with no file here (the
// owner kept today's: the footstep, the heal, the wyrm's windup), not loaded yet, or with no fetch (file://,
// the headless tests) plays its synth as before. The recorded set of `?sfx=new` stays off in this mode.

export const ELEVEN_ROOT = 'assets/audio/sfx-eleven/';

/** The wyrm's own sounds: only while the boss is the Cinder Wyrm (other bosses share some of these recipes:
 *  a land, an explosion, a stagger). */
const WYRM = new Set(['roar', 'wake', 'phase2', 'dragonStep', 'wingFlap', 'takeoff', 'land', 'bite', 'beast-claw', 'beast-tail',
  'dragonPain', 'dragonRecoil', 'postureBreak', 'stagger', 'fireball', 'explosion', 'emberHiss', 'dragonDeath']);

/** The wyrm's voice: these go through the shared finish (DRAGON_FINISH), so takes made apart sound like one
 *  animal (the owner's pick, round 7). */
export const DRAGON_VOICE = new Set(['wake', 'roar', 'bite', 'dragonPain', 'dragonRecoil', 'stagger', 'dragonDeath', 'phase2', 'postureBreak']);

/** The shared finish on the wyrm's voice: a fuller low end, the harsh upper mids eased, the top rolled off,
 *  and more of the engine's one reverb (the clearing) than the synth gave it. As auditioned (round 7). */
export const DRAGON_FINISH = { lowHz: 180, lowDb: 4, midHz: 3200, midQ: 0.9, midDb: -4, topHz: 7000, rev: 0.3 };

/**
 * Per sound: gain (linear, on top of the recipe's own: matched to the synth's level through the real engine,
 * each rendered offline through AudioEngine: the loudest 100 ms of the pick against the synth's, 2026-12-10;
 * capped at 2), jitter (± fraction of the rate per play, the
 * bank's own stream), and how its opts move it:
 *   combo   the hero's chain: each cut this much higher (as the synth's rising swing)
 *   flurry  the flurry's cuts: a step higher each (the synth's whole tone), capped at an octave
 */
export const ELEVEN = {
  swing: { gain: 0.89, jitter: 0.04, combo: 0.025 },
  'swing-heavy': { gain: 1.34, jitter: 0.03 },
  'swing-thrust': { gain: 0.88, jitter: 0.03 },
  hit: { gain: 0.83, jitter: 0.04 },
  'cut-light': { gain: 0.16, jitter: 0.03 },
  'cut-heavy': { gain: 0.28, jitter: 0.02 },
  slam: { gain: 1.35, jitter: 0.02 },
  parry: { gain: 1.26, jitter: 0.02 },
  'parry-blue': { gain: 1.62, jitter: 0.01 },
  block: { gain: 1.2, jitter: 0.03 },
  guardBreak: { gain: 1.36, jitter: 0.01 },
  hurt: { gain: 1.19, jitter: 0.04 },
  sizzle: { gain: 0.31, jitter: 0.04 },
  dodge: { gain: 0.36, jitter: 0.04 },
  roll: { gain: 0.91, jitter: 0.04 },
  noFlask: { gain: 0.35, jitter: 0.02 },
  'flurry-cut': { gain: 0.42, jitter: 0.005, flurry: true },
  'flurry-coil': { gain: 0.88, jitter: 0 },
  'plunge-dive': { gain: 0.52, jitter: 0 },
  'plunge-hit': { gain: 1.85, jitter: 0.01 },
  gong: { gain: 2, jitter: 0 },
  roar: { gain: 1.61, jitter: 0.02 },
  wake: { gain: 1.37, jitter: 0 },
  phase2: { gain: 2, jitter: 0 },
  dragonStep: { gain: 1.9, jitter: 0.05 },
  wingFlap: { gain: 1.31, jitter: 0.04 },
  takeoff: { gain: 1.58, jitter: 0.02 },
  land: { gain: 1.96, jitter: 0.03 },
  bite: { gain: 0.41, jitter: 0.03 },
  'beast-claw': { gain: 0.45, jitter: 0.04 },
  'beast-tail': { gain: 0.52, jitter: 0.04 },
  dragonPain: { gain: 1, jitter: 0.04 },
  dragonRecoil: { gain: 1.15, jitter: 0.03 },
  postureBreak: { gain: 1.92, jitter: 0 },
  stagger: { gain: 0.95, jitter: 0.02 },
  fireball: { gain: 0.81, jitter: 0.04 },
  explosion: { gain: 2, jitter: 0.04 },
  emberHiss: { gain: 0.45, jitter: 0.03 },
  dragonDeath: { gain: 1.98, jitter: 0 },
};

/** The light cut's weights (player:hitDragon weight) by their blade layer, as the recorded set (CUT_SLOT). */
const CUT_HEAVY = new Set(['slam', 'cleave', 'execute']);

/**
 * The sound of this set that stands in for synth recipe `name` with `opts`, or null (the synth plays).
 * `wyrm`: the boss is the Cinder Wyrm. Pure: the headless tests check every mapping.
 */
export function elevenKey(name, o, wyrm) {
  let k = null;
  switch (name) {
    case 'swing': k = o.thrust ? 'swing-thrust' : o.heavy ? 'swing-heavy' : 'swing'; break;
    case 'cut': k = CUT_HEAVY.has(o.weight) ? 'cut-heavy' : 'cut-light'; break;
    // a landed cut on the wyrm's scales (a wing keeps the synth's membrane; a duelist's cloth the synth)
    case 'hit': k = o.body === 'scale' && o.part !== 'wing' ? 'hit' : null; break;
    // a blade's parry: a blue blow or a perfect parry rings the heavy one (a bullet's keeps the synth)
    case 'parry': k = o.melee === false ? null : o.tell === 'blue' || o.perfectMelee ? 'parry-blue' : 'parry'; break;
    case 'flurryCut': k = 'flurry-cut'; break;
    case 'flurryCoil': k = 'flurry-coil'; break;
    case 'plungeDive': k = 'plunge-dive'; break;
    case 'plungeHit': k = 'plunge-hit'; break;
    case 'dragonSwipe': k = o.beast === 'claw' ? 'beast-claw' : o.beast === 'tail' ? 'beast-tail' : null; break;
    default: k = ELEVEN[name] ? name : null;
  }
  if (!k || !ELEVEN_FILES[k]) return null;
  if (WYRM.has(k) && !wyrm) return null;
  return k;
}

/** Every sound's file ({ file, peak_ms }), or null. */
export const elevenFile = (k) => ELEVEN_FILES[k] || null;
export { ELEVEN_FILES };
