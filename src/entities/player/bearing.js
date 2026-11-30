// THE HERO'S BEARING (ADR-292; the owner, 2026-11-28: "try to make gcd feel like the main character of an anime in
// terms of vibe and confidence"; asked which touches, they picked a taller, chin-up posture and a blade flick
// after the combo). Two layers over the poses (anim.js HeroAnimator.update), each with its switch:
//
//   BEARING  `?bearing=0` as before. The chest carried up and the chin lifted: standing (at ease and in the
//            fight stance) and between the hits of a chain (from the end of a swing's active frames into its
//            recovery, so the cut itself keeps all its lean and sink). Measured before: at ease the head hung
//            0.08 rad forward (a bowed head), in the fight stance the chest leaned 0.1 rad over the guard.
//              chest / head   rad taken off the chest's lean forward / the head's nod (+ = up), standing at
//                             ease, standing in the fight, and in a swing's recovery
//              ease           s it takes to come in after the active frames (a swing) and to go (anything
//                             else: a run, a roll, a block keep their own bearing)
//   FLICK    `?flick=0` none. After the chain's last hit, when he stops there (no button within the hit's
//            recovery, standing still), a chiburi: the blade comes up, snaps down and out to his right to
//            throw it clean, holds a beat, and the free hand comes to the hilt as it goes back to rest. The
//            idle trick's motion (idles.js trickFlick) on a quicker clock (`dur` s, the snap `snap` of the way
//            in); played as an idle action (anim.js _idleLife), so a step, a guard, an attack or a roll cuts it
//            at once, the way they cut every idle action. `within` s: how long after the hit it may still start.

export const BEARING = {
  chest: { ease: 0.05, fight: 0.06, swing: 0.05 },
  head: { ease: 0.09, fight: 0.06, swing: 0.08 },
  ease: [0.15, 0.25],
};
export const FLICK = { dur: 1.7, snap: 0.3, within: 0.45 };

const q = (name) => {
  try {
    return typeof location !== 'undefined' ? new URLSearchParams(location.search).get(name) : null;
  } catch {
    return null;
  }
};
// (the owner, 2026-11-29, ticked "the return after a combo" in a review of the hero. Measured: the chain's last cut ends
// with the blade low out to his right, the recovery brings it up to the guard, then the chiburi lifts it, snaps it back
// down to that same spot (2 degrees from where the cut ended), holds, and brings it up to the guard again: two trips
// down and two up in 2.2 s. `?flickFrom=finish` (the default): the chiburi starts from the cut's own end, the blade held
// where the cut put it (the cut IS the snap), the chin up, the free hand to the hilt, then one way home; 'guard' as
// before.)
// (the owner, 2026-11-29, of the before / after film: "Keep the new one": from the finish is the game's default;
// `?flickFrom=guard` as before. The headless suites, with no `location`, keep the flick as before.)
const S = { bearing: q('bearing') !== '0', flick: q('flick') !== '0', finish: typeof location !== 'undefined' && q('flickFrom') !== 'guard' };
/** The chiburi starts from the chain's last cut (`?flickFrom=finish`), not from the guard. */
export const flickFromFinish = () => S.flick && S.finish;
export const bearingOn = () => S.bearing;
export const flickOn = () => S.flick;
/** Lab / tests: switch either live. */
export function setBearing(on) {
  S.bearing = !!on;
  return S.bearing;
}
export function setFlick(on) {
  S.flick = !!on;
  return S.flick;
}
