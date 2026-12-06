// The False Saint's close blows from the Tripo models' own clips (`?saintModel=tripo` only; moves/tripoMoves.js,
// tripoClip.js TripoAct; ADR-tripo-saint). Seconds, metres, damage in hit points. The man's (phases 1-2) and the
// machine's (phases 3-4: harder) are separate moves on the same clips; windups keep COMBAT.md's floors (the first
// blow >= TUNING.minFirstWindup x windupScale, a string's hits >= minHitGap apart; saint.mjs tripo checks them).
//
// `clip`: the clip's name and its frames (the clip's own numbering, 1-based as Tripo/Blender number them): `from` the
// first frame drawn, `hits` the frame of each blow's contact (in beat order), `to` the last. The game times the beats;
// the clip is stretched onto them (tripoClip.js: from -> the first impact over the windup, impact to impact, then the
// move's end at `to`). `turn` (rad, + to his left): a clip that strikes off his line (Tripo's front kick lands
// to his left side) is turned so the blow meets the hero at the contact, eased in and out (tripoClip.js clipTurnAt).
export const TUNING_TRIPO = Object.freeze({
  // ---- THE JAB (box_01 the man / box_03 the machine): the lead hand, one step in
  jab: {
    weight: [0.9, 0.8, 0, 0], weightM: [0, 0, 0.8, 0.7], cooldown: 5, band: [0, 3.2], recovery: 0.8,
    windup: 0.78, damage: 13, damageM: 18, knockback: 2.0, close: 0.9, reach: 2.0,
    clip: { name: 'box_01', from: 4, hits: [15], to: 40 }, clipM: { name: 'box_03', from: 6, hits: [17], to: 42 },
  },
  // ---- THE RISING STRING (box_02, the man only: the crouch, up into the guard, lead, cross, cross)
  rise: {
    weight: [0.8, 1.0, 0, 0], cooldown: 7, band: [0, 3.4], recovery: 0.75,
    windup: [0.9, 0.48, 0.55], damage: [12, 13, 20], knockback: [1.6, 1.8, 4.5], close: 1.0, reach: 2.1,
    clip: { name: 'box_02', from: 17, hits: [36, 44, 55], to: 68 },
  },
  // ---- THE FRONT KICK (front_kick_01): a step in and the right foot driven up at the face (blue: parry it)
  frontKick: {
    weight: [0.7, 0.8, 0, 0], weightM: [0, 0, 0.9, 0.9], cooldown: 7, band: [0, 3.4], recovery: 1.15,
    windup: 0.95, damage: 18, damageM: 26, knockback: 4.0, knockbackM: 5.5, close: 1.1, reach: 2.3,
    clip: { name: 'front_kick_01', from: 1, hits: [24], to: 61, turn: -1.5 },
  },
  // ---- THE SPINNING KICK (front_kick_02): a full turn, the heel swung round at head height (red: roll it)
  spinKick: {
    weight: [0.5, 0.7, 0, 0], weightM: [0, 0, 0.9, 1.0], cooldown: 9, band: [0, 3.0], recovery: 0.85,
    windup: 0.95, damage: 22, damageM: 30, knockback: 5.5, knockbackM: 7.0, close: 0.7, reach: 2.4, ang: 1.6,
    clip: { name: 'front_kick_02', from: 1, hits: [23], to: 34, turn: -0.3 },
  },
  /** `?tripoView=a|b` (tripo.js tripoView, after the Hauler's TRIPO_VIEW): the texture's tones lifted into the letter
   *  pass, c^lift x gain (the texture is read in linear light, where his charcoal suit is ~2 % bright: the Hauler's
   *  plain x 1.9 left it black, an exp curve whitened his face); under = [how bright the model shows between the
   *  letters, how much the letters dim] (pipeline uArtUnder) */
  // (c: the owner, 2026-12-06, "more detailed letters so the ascii fuzzy look doesn't hide too much of the 3d model
  // detail": his OWN fine letters with each letter's tone from the texture (tripo.js tripoInk), each part's fill x the
  // texture over its mean, at most `most` x)
  view: { a: { lift: 0.62, gain: 1.0, under: [0.5, 0.1] }, b: { lift: 0.62, gain: 1.0, under: [0.8, 0.25] }, c: { ink: true, most: 2.5, lift: 1, gain: 1, under: [0, 0] } },
  /** with no `?tripoView`, each model's view (the owner's picks: 2026-12-06 the man in `a`, then "too detailed, not ascii like
   *  the main character" and, on the next page, `c`: his own letters at the hero's size with the suit's tones; the machine its
   *  letters) */
  viewDefault: { human: 'c', cyborg: null },
  /** the machine's glowing green LEFT eye (the owner, 2026-12-06): the visor slit's triangles past this x at rest (m,
   *  his left is +x) drawn in the sensors' green (FS_ART flask); out this long into his dying (s, look.js SENSOR_OUT[0]);
   *  its lamp (tripo.js eyeLamp): radius r (head space) x 1 at `near` m from the camera up to x k at `far`; its light
   *  glow[0] + glow[1] x d.eyesK (today's sensors 0.28 + 0.5). The owner, 2026-12-06: "brighter / bigger", then "way
   *  too big, a normal eye size, the glow a bit bright to be noticeable": ~3 cm across up close, growing only to about one
   *  letter or two at the far camera (x5; with no growth or x3 it vanished there; x16 was three letters), the light near full */
  eyeL: { x0: 0.015, out: 1.0, r: 0.009, near: 5, far: 26, k: 5, glow: [0.85, 0.15] },
  /** the letter pass's box round the printed models, on his root (rig units): [reach either way, bottom, top] */
  printBox: [1.5, -0.15, 2.5],
  /** the clip on the pose: fade in at the move's start, out after it ends (s) */
  fadeIn: 0.1,
  fadeOut: 0.22,
});
