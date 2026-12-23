// A posed clip's feet under root motion (anim.js HeroAnimator._feetClip): `at` m off its wanted spot a planted
// foot steps, `drag` m it is pulled along; a step lasts dur[0] + dur[1] × the distance (dur[2] at
// most) and rises lift[0] + lift[1] × its size; `cool` s between two steps; a foot wanted `air` m
// above the ankle's height, or a body carried faster than `free` m/s, is left to the clip.
// (a boss's own numbers may add `reach`, `roll`, `stand` (m), `look`, `ease` (s) and `quick` (m/s): _feetClip)
// In a file of its own: the bosses' numbers build on it without importing the hero (duelist/bodyPieces.js).
export const CLIP_STEP = { at: 0.14, drag: 0.5, dur: [0.07, 0.14, 0.15], lift: [0.03, 0.09], cool: 0.02, air: 0.035, free: 9 };
