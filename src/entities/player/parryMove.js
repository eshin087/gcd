// The hero's parry motion (`?parryMove=`; the owner, 2026-11-30, on the parry before: "doesnt look like the
// player is parrying. the motion should look like its knocking the sword away not retreating"). Their pick the
// same day, from the films: `b`, the default (ADR-307).
//
// What the parry before did (`old`; measured with the move sheet, scripts/moves): the blow is met beside his chest, so on the
// contact frame the sword hand jumps ~45 cm BACK (and 30 cm to his right, 25 cm down) from the guard, the chest
// rocks back 10 cm, the freeze holds that, and then the hand comes forward again to the guard. Every part of
// the move goes backward: it reads as shrinking away from the blow. The cause is where the blades meet: at the
// parry the boss's blade already runs past the hero (measured on the Ash Disciple: his hilt 0.1 - 0.9 m ahead
// of the hero's chest, his point up to 1.2 m BEHIND it; parryContact steps it back at most 0.06 s of clip),
// and the hero's steel is laid on its far half (0.4 .. 1 of it), beside or behind his chest, so the grip is
// nudged back to it (deflect.nz at its −0.3 limit on every blow tried).
//
//   old    the parry before this switch (`?parryMove=old`).
//   a      MEET + KNOCK: the blow is met out in front of him, on the front of HIS blade (near his hands), the
//          contact reached over the freeze's first three real frames (no one-frame jump), the chest leaning INTO
//          it; once the freeze lets go the blade knocks the blow up and out to its own side (fast out, 0.06 s;
//          the hand ~16 cm out, 12 up and 12 ahead, the point thrown up and wide, the chest turning with it),
//          holds a beat, and eases home to the guard by 0.34 s. Turned down for b.
//   b      THE BEAT (the default, the owner's pick): a's contact, a bigger, heavier knock (0.08 s): he steps in behind it (the lead foot and the
//          hips forward), the blade beats the blow down and away, the free hand pushes out for balance.
//
// Nothing of the rules moves: the parry's windows, its length (TUNE.parryDur), the riposte cancel, the
// pushback (deflectPush), the guard given back, the boss's side. Only the hero's poses and where on the boss's
// blade the two are drawn meeting. A trade clash (which shares _meetBlade) keeps the old pose (deflect.knock).
// Every writer only reads numbers here: no allocation, never throws.

const IDS = ['old', 'a', 'b'];
export const PARRY_MOVE_IDS = Object.freeze(IDS.slice());
export const PARRY_MOVE_NAMES = Object.freeze({
  old: 'the parry before (met beside him, the body rocks back)',
  a: 'meet + knock: met in front, the blade knocks the blow out to its side',
  b: 'the beat (the default): met in front, a step in and a wide beat down and away',
});
export const PARRY_MOVE_DEFAULT = 'b'; // (the owner's pick, 2026-11-30)

// Content is data. Body axes: x his left, y up, z ahead (model m); hand offsets are added to the sword hand's
// target (anim.js rH, from the shoulder). Times are the parry clip's own (game s from the contact; the freeze
// holds t at ~0, so the contact pose is what the freeze shows).
//   meet    [from, to]: the stretch of HIS blade (0 = his hilt, 1 = its point) the hero's steel is laid on
//           (old: 0.4 .. 1, its far half)
//   arrive  REAL s over which the contact pose is reached from the pose before it, through the parry's freeze
//           (anim.arrive; old: none, a one-frame jump); arrive0: the share shown on the contact frame itself
//           (0.34 of 0.05 s: three even steps of about a third)
//   out     s: the knock's travel (easeOutCubic: fast out of the contact, slow into its end)
//   lead    s: the hand and the blade start the knock this much after the hips (the chest half of it)
//   back    [s, s]: the knock and the contact pose ease home to the guard between these
//   hand    [out to the blow's side, up, ahead] m at the knock's end; high / low: the y for a blow from above /
//           a low cut
//   dir     the blade's way at the knock's end [out to the blow's side, up, ahead] (normalised by dirTo);
//           high / low its y; turn: how far the blade turns there (0..1)
//   twist   rad: the chest turns with the knock (the hips 40 % of it)
//   lean    rad forward at the contact and through the knock (old rocks 0.12 back)
//   in      m: the body forward (bodyZ) through the knock
//   step    m: the lead foot forward through the knock (b; the pushback slides him back ~0.14 m meanwhile,
//           so the foot reads planted while the hips go in)
//   free    [x, y, z]: the free hand pushed out for balance (null: the old one, the fingers at the foe)
//   perfect amplitude × on a perfect parry
export const PARRY_MOVES = {
  a: {
    meet: [0.12, 0.6], arrive: 0.05, arrive0: 0.34, out: 0.06, lead: 0.025, back: [0.1, 0.34],
    hand: [0.16, 0.12, 0.12], handHigh: 0.14, handLow: -0.04,
    dir: [0.65, 0.6, 0.45], dirHigh: 0.8, dirLow: -0.2, turn: 1,
    twist: 0.18, lean: 0.06, in: 0.03, step: 0, free: null, perfect: 1.15,
  },
  b: {
    meet: [0.12, 0.6], arrive: 0.05, arrive0: 0.34, out: 0.08, lead: 0.03, back: [0.13, 0.3],
    hand: [0.2, -0.08, 0.14], handHigh: 0.1, handLow: -0.14,
    dir: [0.7, -0.35, 0.62], dirHigh: 0.7, dirLow: -0.7, turn: 0.95,
    twist: 0.3, lean: 0.12, in: 0.07, step: 0.1, free: [0.36, -0.06, 0.3], perfect: 1.15,
  },
};

const q = (name) => {
  try {
    return typeof location !== 'undefined' ? new URLSearchParams(location.search).get(name) : null;
  } catch {
    return null;
  }
};
const PICK = { mode: IDS.includes(q('parryMove')) ? q('parryMove') : PARRY_MOVE_DEFAULT };
/** The parry motion drawn now: 'old' | 'a' | 'b'. */
export const parryMove = () => PICK.mode;
/** The numbers of the motion drawn now (null: the old parry). */
export const parryMoveDef = () => PARRY_MOVES[PICK.mode] ?? null;
/** Lab / tests: switch live. Returns the id now set. */
export function setParryMove(id) {
  PICK.mode = IDS.includes(String(id)) ? String(id) : PARRY_MOVE_DEFAULT;
  return PICK.mode;
}
