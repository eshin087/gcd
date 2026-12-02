// THE LIGHT ATTACKS' STEP (the owner, 2026-11-29: "adjust the forward movement during the light auto attack a little
// bit so it doesn't have as much forward momentum"). Measured on a mashed chain (the move sheet's `combo`, a duelist
// standing in front of him): the five hits carry him 0.55, 0.55, 0.7, 0.8 and 0.75 m of their own (combat.js LIGHT
// `lunge`), 3.35 m a chain with the foe already in reach, and the first one up to 1.3 m more when the step-in assist
// closes a gap (1.85 m from 5 m off). Every hit is one passing step: the lead foot swaps and a foot travels 1.4 - 1.7 m.
// `?atkStep=0|a|b|c`: the share of each light hit's own step he takes ('0' today's). The step-in assist is as it was,
// on top of the shorter step: a swing started out of reach still closes on the foe. The five hits of the light chain
// only (the sprint slash, the rolling cut, the heavies and the cleave keep their travel).
export const ATK_STEP_LEVELS = Object.freeze({ 0: 1, a: 0.75, b: 0.55, c: 0.35 });
let mode = (() => {
  try {
    const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('atkStep');
    return q != null && Object.hasOwn(ATK_STEP_LEVELS, q) ? q : '0';
  } catch {
    return '0';
  }
})();
/** The light attacks' step now ('0' today's, or 'a' / 'b' / 'c'). */
export const atkStepMode = () => mode;
/** Set it (tests, the Lab); false for an unknown id. */
export function setAtkStep(m) {
  const id = String(m);
  if (!Object.hasOwn(ATK_STEP_LEVELS, id)) return false;
  mode = id;
  return true;
}
/** The share of a light hit's own step he takes (1 today's). */
export const atkStepK = () => ATK_STEP_LEVELS[mode];

// THE STEP STOPS AT FIGHTING RANGE (ADR-lunge-stop; the owner, 2026-12-01: "once gcd is in a good combat range, the
// light attack will stop pushing gcd into that weird zone where they overlap each other"). Every swing's own step
// (combat.js `lunge`) was taken whole however close the foe stood: the step-in assist only ever lengthened it, so a
// chain into a boss walking in carried his face onto the boss's. Now a swing's step never carries him nearer than
// `stand` m to the foe's nearest hurt surface ahead (he steps less, or not at all, already that close); out of range
// it is as before. `?lungeStop=0|a|b`: '0' the step taken whole (before), 'a' 1.0 m (the default), 'b' 1.4 m.
export const LUNGE_STOP_LEVELS = Object.freeze({ 0: 0, a: 1.0, b: 1.4 });
export const LUNGE_STOP_DEFAULT = 'a';
let stopMode = (() => {
  try {
    const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('lungeStop');
    return q != null && Object.hasOwn(LUNGE_STOP_LEVELS, q) ? q : LUNGE_STOP_DEFAULT;
  } catch {
    return LUNGE_STOP_DEFAULT;
  }
})();
/** The lunge stop now ('0' off, 'a', 'b'). */
export const lungeStopMode = () => stopMode;
/** Set it (tests, the Lab); false for an unknown id. */
export function setLungeStop(m) {
  const id = String(m);
  if (!Object.hasOwn(LUNGE_STOP_LEVELS, id)) return false;
  stopMode = id;
  return true;
}
/** The gap (m) to the foe's hurt surface a swing's step stops at; 0 = none. */
export const lungeStand = () => LUNGE_STOP_LEVELS[stopMode];

// THE CHAIN'S FOOTWORK AND LEVEL (the owner, 2026-11-29, asked what looks wrong about his legs in the light combo, ticked
// "Feet swap every hit" and "Too much bobbing"). Measured: every hit is one passing step (anim.js lungeFeet: the foot
// that is behind steps through, so the lead foot changes five times a chain and a foot travels 1.4 - 1.7 m a hit, even
// where the root moves 0.24 m), and his pelvis moves between 0.63 and 1.0 m high through a chain.
//   `?atkFeet=0|a|b`   the hits that KEEP their front foot: it steps a little further and the rear foot follows (a
//                      fencer's advance, lungeFeet's own follow step), where today the rear foot passes it. a: every
//                      hit after the first (the first still steps in from the stance); b: all but hit 3 (the lead
//                      changes once, mid chain). (Session 25's owner note was the other end: "his legs and feet do the
//                      same thing every hit", a left-foot lunge five times. b keeps one change for that.)
//   `?atkLevel=0|a|b`  the share of the hips' rise and fall he keeps (a 0.6, b 0.35), about ATK_LEVEL_AT, the cuts' own
//                      mid crouch: he stays low, he bobs less. The skip on hit 3 shrinks with it.
let CHAIN = null;
/** The light chain's defs (combat.js LIGHT; player.js hands them over, so this file imports nothing). */
export const setLightChain = (defs) => {
  CHAIN = defs;
};
const inChain = (def) => !!def && !!CHAIN && CHAIN.includes(def);
// (`def`: what the game wears when the URL names nothing. The headless suites (no `location`) keep '0', today's
// footwork, as they keep production's chain: the owner's pick is a look of the game, the sims' fights do not move.)
const urlPick = (key, table, def = '0') => {
  try {
    if (typeof location === 'undefined') return '0';
    const q = new URLSearchParams(location.search).get(key);
    return q != null && Object.hasOwn(table, q) ? q : def;
  } catch {
    return '0';
  }
};
export const ATK_FEET = Object.freeze({ 0: [], a: [2, 3, 4, 5], b: [2, 4, 5] });
export const ATK_LEVEL = Object.freeze({ 0: 1, a: 0.6, b: 0.35 });
export const ATK_LEVEL_AT = -0.2;
// (the owner, 2026-11-29, of three filmed options: "go with option 2": the front foot changes once, at hit 3, and the
// hips keep 0.6 of their rise and fall. `?atkFeet=0&atkLevel=0` the footwork before.)
let feet = urlPick('atkFeet', ATK_FEET, 'b'), level = urlPick('atkLevel', ATK_LEVEL, 'a');
export const atkFeetMode = () => feet;
export const atkLevelMode = () => level;
export function setAtkFeet(m) {
  if (!Object.hasOwn(ATK_FEET, String(m))) return false;
  feet = String(m);
  return true;
}
export function setAtkLevel(m) {
  if (!Object.hasOwn(ATK_LEVEL, String(m))) return false;
  level = String(m);
  return true;
}
/** This hit of the chain keeps its front foot (it steps on, the rear follows). */
export const atkFeetKeep = (def) => inChain(def) && ATK_FEET[feet].includes(def.combo);
/** The share of the hips' rise and fall this hit keeps (1: as before). */
export const atkLevelK = (def) => (inChain(def) ? ATK_LEVEL[level] : 1);

// HIT 4'S THRUST ARM (`?atkThrust=0|a`; swings.js straightThrustB): the arm already straight as the hit lands. a the default.
export const ATK_THRUST = Object.freeze({ 0: 'straightThrust', a: 'straightThrustB' });
// (the owner, 2026-11-29, of the before / after film: "Keep new thrust". `?atkThrust=0` the thrust before; the headless
// suites keep it, as they keep today's footwork)
const thrust = urlPick('atkThrust', ATK_THRUST, 'a');
export const atkThrustMode = () => thrust;
/** The clip combo A's fourth hit plays. */
export const atkThrustClip = () => ATK_THRUST[thrust];

// CLOAK DRAMA (`?cloakKick=0|a|b`; the owner, 2026-11-29, ticked "Cloak drama" among ways to make gcd look cool,
// mysterious and powerful: "the cloak snaps out with each cut and settles slowly afterwards"). Today a light cut gives the
// cloak only a small random flick (anim.js kickCoat's ±1 rad/s on the streamers). Here every cut (the chain's and the
// heavies) throws the cloak's free sheets OUT from his back (`out` rad/s on the lower half, half that on the upper)
// and toward the side the body turns from (`side`), and the cloak's own springs bring it down. a modest, b strong.
export const CLOAK_KICK = Object.freeze({ 0: null, a: { out: 3.2, side: 2.2 }, b: { out: 5.5, side: 3.6 } });
// (the owner, 2026-11-29, of the side-by-side film: "Cloak A": a the game's default; `?cloakKick=0` none)
const cloakKick = urlPick('cloakKick', CLOAK_KICK, 'a');
export const cloakKickMode = () => cloakKick;
/** The kick's numbers now, or null (none). */
export const cloakKickLook = () => CLOAK_KICK[cloakKick];

// THE CLOAK THROUGH A QUICK COMBO (`?comboCloak=0|a`; the owner, 2026-11-30: "something about the cape motion during the
// quick light attack combos is unnatural where it sways from left and right. the transition due to the quick attacks
// doesn't make it look smooth and natural and flowing"). Each light cut threw the cloak out and toward the side the
// blade swept from (above), and a random flick on top (anim.js kickCoat's streamers); the chain's cuts alternate, so
// the cloak was thrown left, right, left every 0.3 s. a: a sideways kick that would undo the one before it (within
// COMBO_CLOAK.mem s) is left out, and one the same way is a third as strong; the outward kick gives less the more
// recent kicks there were, so the cloak stays out through the chain instead of snapping out on every cut; the light
// cut's random flick leaves the cloak alone (the skirts keep theirs). '0' as before.
export const COMBO_CLOAK = Object.freeze({ mem: 0.7, same: 0.35, outLess: 0.55 });
const comboCloak = urlPick('comboCloak', { 0: 0, a: 1 }, 'a');
export const comboCloakOn = () => comboCloak === 'a';

// HIDDEN POWER: THE CLASP'S GLINT (`?claspGlint=0|a`; the owner, 2026-11-29, ticked "Hidden power" among ways to make gcd
// look cool, mysterious and powerful, and picked "The diamond clasp" for where it shows): at a big moment (a perfect parry
// or dodge, the chain's last cut landing, a deathblow) the crystal on his chest glints once, a small white star of letters
// that turns and is gone in 0.3 s (fx.js claspGlint). Only an outfit with a clasp (costume 11). None by default.
// (a: faint, 0.3 s; b: bigger and longer, 0.5 s)
export const CLASP_GLINT = Object.freeze({ 0: 0, a: 1, b: 1.7 });
// (the owner, 2026-11-29, of the side-by-side film: "glint A": a the game's default; `?claspGlint=0` none)
const claspGlint = urlPick('claspGlint', CLASP_GLINT, 'a');
export const claspGlintMode = () => claspGlint;
export const claspGlintOn = () => CLASP_GLINT[claspGlint] > 0;
/** Its size and length (× the faint one's). */
export const claspGlintK = () => CLASP_GLINT[claspGlint];
