import { ELEVEN_FILES } from './elevenFiles.js';

// The ElevenLabs sound set (`?sfx=eleven`, ADR-eleven-sfx): gcd's sounds and the Cinder Wyrm's, made with
// ElevenLabs and picked by ear by the owner over eleven audition rounds (scripts/audio/elevenlabs-sfx.json
// holds every prompt and pick; build-eleven.py builds the files, elevenFiles.js lists them). Content is data:
// this file says which synth sound (audio.js play(name, opts)) each one stands in for, and how it plays.
//
// It replaces the synth recipe inside play(): the same voice, bus, pan, distance and reverb as the recipe it
// replaces, so where and how loud a sound sits in the world is the synth's. A sound with no file here (the
// owner kept today's: the footstep, the heal, the wyrm's windup, the blue / red warnings and their timing flashes), not loaded yet, or with no fetch (file://,
// the headless tests) plays its synth as before. The recorded set of `?sfx=new` stays off in this mode.

export const ELEVEN_ROOT = 'assets/audio/sfx-eleven/';

/** The wyrm's own sounds: only while the boss is the Cinder Wyrm (other bosses share some of these recipes:
 *  a land, an explosion, a stagger). */
const WYRM = new Set(['roar', 'wake', 'phase2', 'dragonStep', 'wingFlap', 'takeoff', 'land', 'bite', 'beast-claw', 'beast-tail',
  'dragonPain', 'dragonRecoil', 'postureBreak', 'stagger', 'fireball', 'explosion', 'emberHiss', 'dragonDeath']);

/** The wyrm's voice: these go through the shared finish (DRAGON_FINISH), so takes made apart sound like one
 *  animal (the owner's pick, round 7). */
export const DRAGON_VOICE = new Set(['wake', 'roar', 'dragonPain', 'dragonRecoil', 'stagger', 'dragonDeath', 'phase2', 'postureBreak']);

/** The shared finish on the wyrm's voice: a fuller low end, the harsh upper mids eased, the top rolled off,
 *  and more of the engine's one reverb (the clearing) than the synth gave it. As auditioned (round 7). */
export const DRAGON_FINISH = { lowHz: 180, lowDb: 4, midHz: 3200, midQ: 0.9, midDb: -4, topHz: 7000, rev: 0.3 };

/**
 * Per sound: gain (linear, on top of the recipe's own: matched to the synth's level through the real engine,
 * each rendered offline through AudioEngine: the loudest 100 ms of the pick against the synth's, 2026-12-10;
 * capped at 2; round 14's and round 16's picks matched the same way, 2026-12-11), rate (the pick's speed and pitch: below 1 lower), jitter (± fraction of the rate per play, the
 * bank's own stream), silent (this set plays nothing for it; the synth does not play either), and how its opts move it:
 *   combo   the hero's chain: each cut this much higher (as the synth's rising swing)
 *   flurry  the flurry's cuts: a step higher each (the synth's whole tone), capped at an octave
 */
export const ELEVEN = {
  swing: { gain: 0.67, jitter: 0.04, combo: 0.025 },
  'swing-heavy': { gain: 2, jitter: 0.03 },
  'swing-thrust': { gain: 0.88, jitter: 0.03 },
  hit: { gain: 0.83, jitter: 0.04 },
  'cut-light': { gain: 0.29, jitter: 0.03 },
  'cut-heavy': { gain: 0.28, jitter: 0.02 },
  slam: { gain: 1.89, jitter: 0.02 },
  parry: { gain: 1.63, jitter: 0.02 },
  block: { gain: 1.2, jitter: 0.03 },
  guardBreak: { gain: 1.36, jitter: 0.01 },
  hurt: { gain: 2, jitter: 0.04 },
  sizzle: { gain: 0.31, jitter: 0.04 },
  dodge: { gain: 0.38, jitter: 0.04 },
  roll: { gain: 0.91, jitter: 0.04 },
  noFlask: { gain: 0.35, jitter: 0.02 },
  'flurry-cut': { gain: 0.64, jitter: 0.005, flurry: true },
  'flurry-coil': { gain: 0.7, jitter: 0 },
  'plunge-dive': { gain: 0.46, jitter: 0 },
  'plunge-hit': { gain: 1.85, jitter: 0.01 },
  gong: { gain: 2, jitter: 0 },
  roar: { gain: 1.93, jitter: 0.02 },
  wake: { gain: 1.37, jitter: 0 },
  phase2: { gain: 2, jitter: 0 },
  dragonStep: { silent: true },
  wingFlap: { gain: 1.57, jitter: 0.04 },
  takeoff: { gain: 1.58, jitter: 0.02 },
  land: { gain: 1.96, jitter: 0.03 },
  bite: { gain: 1.3, jitter: 0.03 },
  'beast-claw': { gain: 0.45, jitter: 0.04 },
  'beast-tail': { gain: 0.5, jitter: 0.04 },
  dragonPain: { gain: 0.94, jitter: 0.04 },
  dragonRecoil: { gain: 1.29, jitter: 0.03 },
  postureBreak: { gain: 1.92, jitter: 0 },
  stagger: { gain: 0.95, jitter: 0.02 },
  fireball: { gain: 0.81, jitter: 0.04 },
  explosion: { gain: 2, jitter: 0.04 },
  emberHiss: { gain: 0.45, jitter: 0.03 },
  dragonDeath: { gain: 1.98, jitter: 0 },
  // the blue / red warnings and their timing flashes keep the original synth (the owner, round 16): no entry
  // the charge: charge.js holds the file on its loop (elevenFiles.js) in place of the synth hum (round 16)
  charge: { gain: 1.15, jitter: 0 },
};

/** The light cut's weights (player:hitDragon weight) by their blade layer, as the recorded set (CUT_SLOT). */
export const CUT_HEAVY = new Set(['slam', 'cleave', 'execute']);

/**
 * A landed LIGHT cut on the wyrm's scales, `?cutMix=` (the owner: the light cut and the scale's sound together
 * read cluttered, 2026-12-11). Three sounds meet within 0.2 s there: the swing's whoosh still sounding, the
 * scale's thud ('hit': a bright rattle held within 10 dB of its peak for ~0.25 s, into the next cut) and the
 * blade's ('cut-light', ~0.1 s as loud): two takes of one prompt stacked. A heavy blow, a wing and a duelist
 * are as before in every mix. Default 'c' (the owner's pick, 2026-12-11).
 *   '0' as before: all three
 *   'a' one impact: the scale's thud alone (no blade layer)
 *   'b' one impact: the blade's thud alone (no scale thud)
 *   'c' one blended hit: the scale's thud under the blade's (scaleGain), cut short (scaleCut, scaleFade), their
 *       peaks together, the whoosh faded at the contact (swingFade)
 */
export const CUT_MIXES = ['0', 'a', 'b', 'c'];
export const CUT_BLEND = { scaleGain: 0.5, scaleCut: 0.16, scaleFade: 0.06, swingFade: 0.04 };
export const DEFAULT_CUT_MIX = 'c';
let cutMixMode = DEFAULT_CUT_MIX;
try {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cutMix') : null;
  if (CUT_MIXES.includes(q)) cutMixMode = q;
} catch {
  /* no location */
}
export const cutMix = () => cutMixMode;
/** Switch live (tests); returns the mix now. */
export function setCutMix(m) {
  cutMixMode = CUT_MIXES.includes(m) ? m : DEFAULT_CUT_MIX;
  return cutMixMode;
}
/** Which layers a landed cut plays under mix `m`: { scale, blade, blend }. `light`: a light cut on the
 *  wyrm's scales (not a wing, not a heavy weight). Pure: the tests check it. */
export function cutLayers(m, light) {
  if (!light) return { scale: true, blade: true, blend: false };
  return { scale: m !== 'b', blade: m !== 'a', blend: m === 'c' };
}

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
    // a blade's parry, a perfect one too: one sound (the owner, 2026-12-11; a bullet's keeps the synth)
    case 'parry': k = o.melee === false ? null : 'parry'; break;
    case 'flurryCut': k = 'flurry-cut'; break;
    case 'flurryCoil': k = 'flurry-coil'; break;
    case 'plungeDive': k = 'plunge-dive'; break;
    case 'plungeHit': k = 'plunge-hit'; break;
    case 'dragonSwipe': k = o.beast === 'claw' ? 'beast-claw' : o.beast === 'tail' ? 'beast-tail' : null; break;
    // the warnings (tellBlue / tellRed) and the timing flash keep the original synth (round 16): never here
    case 'tellBlue': case 'tellRed': case 'flash': k = null; break;
    default: k = ELEVEN[name] ? name : null;
  }
  if (!k) return null;
  if (WYRM.has(k) && !wyrm) return null;
  // silent: this set plays nothing for it (the wyrm's step: the owner, 2026-12-11)
  if (ELEVEN[k]?.silent) return k;
  if (!ELEVEN_FILES[k]) return null;
  return k;
}

/** Every sound's file ({ file, peak_ms }), or null. */
export const elevenFile = (k) => ELEVEN_FILES[k] || null;
export { ELEVEN_FILES };
