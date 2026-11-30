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
