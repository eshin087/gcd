// THE PARRY'S WEIGHT (`?parryWeight=0|a|b`; `b` the default, the owner's pick 2026-12-02: as `a`, stronger; '0' the parry as it
// was before; ADR-parry-weight). The owner,
// 2026-12-02, from a study of another fight game's parry: keep our parry's look and the "no colour change on a
// single parry" rule (ADR-181), but let a parry FEEL its blow: a light one barely moves the hero, a heavy one
// shoves him back with his feet skidding on the ground, and the boss's blade is thrown back by the same weight,
// so a watcher sees who won the contact (HANDOVER "Combat must read to a watcher").
//
// Three weights, from what the combat already knows about the blow (weightOf):
//   light   a string's blow that is not its last (the exchange goes on): a short shove back, a little dust
//   medium  a single blow, or a string's last: today's push, a puff of dust at his feet as he slides
//   heavy   a BLUE blow (the one to parry) or a parry moment (the blue flare): a long skid with dust off his
//           feet the whole way, a shallow furrow under each foot where he slid (world.groundBlow 'dash'),
//           a deeper sink at the contact, and the boss thrown further back with a harder jolt
// A perfect parry weighs the same: with ?parry=one (the default, ADR-279) every parry is perfect, so a perfect
// discount would only shrink every weight.
//
// Nothing of the rules moves but the push itself (the parry's windows, freeze, guard, posture, the riposte and the
// deathblow are the same in every mode). The owner picked `b` from a filmed five-blow string (2026-12-02: "every
// parry adds the push"), so it is the game's default; the headless sims keep '0' (no `location`: their checks are
// written for today's push) unless a scenario sets it, as clashDance.js does. No allocation per frame; never throws;
// no Math.random (the dust uses PlayerFx's own stream).

const OPTS = ['0', 'a', 'b'];
export const PARRY_WEIGHT_IDS = Object.freeze(OPTS.slice());
export const PARRY_WEIGHT_NAMES = Object.freeze({
  0: 'the parry as it was (one push for every blow)',
  a: 'by weight: a light blow barely moves him, a heavy one skids him back on his heels; the boss thrown back to match',
  b: 'as a, stronger: a heavy blow skids him about twice as far, deeper furrows, more dust, a deeper sink; the boss thrown further',
});
/** the game's default (a page); a headless sim (no `location`) starts at '0' */
export const PARRY_WEIGHT_DEFAULT = 'b';
const HEADLESS = typeof location === 'undefined';

const q = (name) => {
  try {
    return typeof location !== 'undefined' ? new URLSearchParams(location.search).get(name) : null;
  } catch {
    return null;
  }
};
const PICK = { mode: OPTS.includes(q('parryWeight')) ? q('parryWeight') : HEADLESS ? '0' : PARRY_WEIGHT_DEFAULT };
/** The mode now: '0' | 'a' | 'b'. */
export const parryWeightMode = () => PICK.mode;
/** Lab / tests: switch live. Returns the mode now set. */
export function setParryWeight(m) {
  PICK.mode = OPTS.includes(String(m)) ? String(m) : PARRY_WEIGHT_DEFAULT;
  return PICK.mode;
}

// Content is data. Per weight (`a`; `b`'s in PARRY_WEIGHT_B):
//   push    m the hero slides back (today: 0.16, × 1.6 for a blue blow, × 0.25 for a bullet)
//   sink    m the body drops at the contact and rises with the knock's way home (anim.js deflect poses)
//   dust    letters of dust thrown off his feet per 0.1 s while he slides faster than `skid.speed`
//   heel    letters of dust in the puff where his heels stop
//   furrow  the furrow's power under each foot where he slid (0: none; world.groundBlow 'dash', `by: 'player'`)
//   boss    × his recoil's travel back (a parried last blow) and his jolt (every parried blow)
export const PARRY_WEIGHT = Object.freeze({
  // (every parry moves him, the owner 2026-12-02: "in 5 parries, the player should move 5 times")
  light: Object.freeze({ push: 0.12, sink: 0.015, dust: 2, heel: 2, furrow: 0, boss: 1.05 }),
  medium: Object.freeze({ push: 0.2, sink: 0.025, dust: 3, heel: 4, furrow: 0, boss: 1.15 }),
  heavy: Object.freeze({ push: 0.55, sink: 0.07, dust: 8, heel: 10, furrow: 0.5, boss: 1.6 }),
  /** the skid: dust only while he slides faster than `speed` m/s, at most `max` s; the feet `foot` m either side;
   *  `decay` 1/s how fast the slide slows (TUNE.knockbackDecay is 6: a weighted slide is over in ~0.25 s of game
   *  time, so it is done before the deathblow combo steps in after a blue parry) */
  skid: Object.freeze({ speed: 0.5, max: 0.5, foot: 0.16, decay: 12 }),
  /** the most a boss's jolt may reach (poses.js clamps it to 1 too) */
  joltMax: 1,
});

/** `b`: as `a`, stronger (a firmer light and medium, a heavy skid about twice as long). */
export const PARRY_WEIGHT_B = Object.freeze({
  light: Object.freeze({ push: 0.2, sink: 0.025, dust: 3, heel: 4, furrow: 0, boss: 1.1 }),
  medium: Object.freeze({ push: 0.3, sink: 0.035, dust: 4, heel: 6, furrow: 0, boss: 1.25 }),
  heavy: Object.freeze({ push: 0.95, sink: 0.11, dust: 12, heel: 16, furrow: 1.0, boss: 2 }),
});

/**
 * The weight of a parried blow, or null when the switch is off (or the blow is a bullet: a thrown thing keeps
 * its own small push). `o`: { tell ('blue' heavy), last (false: a string's blow before its last), moment (the
 * blue flare), light (a bullet) }.
 */
export function weightOf(o) {
  if (PICK.mode === '0' || !o || o.light) return null;
  if (o.tell === 'blue' || o.moment) return 'heavy';
  return o.last === false ? 'light' : 'medium';
}

/** The numbers of a weight ('light' | 'medium' | 'heavy'), or null. */
export const weightDef = (w) => (w === 'light' || w === 'medium' || w === 'heavy' ? (PICK.mode === 'b' ? PARRY_WEIGHT_B : PARRY_WEIGHT)[w] : null);
