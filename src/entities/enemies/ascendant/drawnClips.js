import { SET, SETS, chest, clipFrom, pose } from './drawnFrame.js';
import { HANDS } from './hands.js';
import { hangTwins } from '../duelist/twin.js';

// WHAT IS DONE TO TIAN LEI, AS HE IS DRAWN (drawnFrame.js says how a key is written). Hit, thrown back, broken and killed he is
// drawn by the body's own piece (duelist/drawnReact.js); here is what that takes from him.

/** Down on the right knee, the left foot before him, his weight on neither: a fist by the floor, the other arm across his thigh. */
export const KNELT = pose({
  bY: -0.565, bZ: 0.0, pitch: 0.2, spX: 0.16, yaw: -0.1, lF: [0.15, 0.42], lFy: 0.1, rF: [-0.15, 0.13, -0.13], rFy: -0.1, Rk: [-0.1, -0.5, 1], Lk: [0.2, 0.2, 1],
  R: [-0.3, 0.34, 0.24], Rp: [-1, -0.2, -0.5], hr: HANDS.loose, L: chest(0.06, -0.24, 0.34), Lp: [1, -0.4, 0], hl: HANDS.loose, look: [0, 0.3, 1.4], flat: 0.6,
});

/** He waits, his arms folded before his chest (the right one over the left, each hand along the other arm) and his head down. */
const FOLDED = {
  bY: -0.02, pitch: -0.03, spX: 0, lF: [0.15, 0], lFy: 0.15, rF: [-0.15, 0], rFy: -0.15, Lk: [0.1, 0, 1], Rk: [-0.1, 0, 1], flat: 1,
  R: [0.04, 1.19, 0.225], Rp: [-1, -1, 0], hr: HANDS.fold, L: [-0.06, 1.13, 0.17], Lp: [1, -1, 0.1], hl: HANDS.fold, look: [0, 1.05, 1.7],
};
const LOOKS = { ...FOLDED, look: [0, 1.5, 1.7] };

const CLIPS = {
  meditate: [[0, pose(FOLDED)]],
  // his head comes up; the arms come apart, down and out; one foot goes ahead, the other back, and his fists come up between
  intro: [
    [0, pose(FOLDED)],
    [0.5, pose(LOOKS)],
    [0.76, pose({ ...LOOKS, bY: -0.04, spX: 0.03, R: [-0.05, 1.13, 0.29], hr: HANDS.loose, L: [0.03, 1.07, 0.25], hl: HANDS.loose })],
    [1.04, pose({ ...LOOKS, bY: -0.12, bX: -0.02, yaw: -0.12, spX: -0.05, lF: [0.19, 0.26], lFy: 0.12, R: [-0.46, 0.92, 0.08], Rp: [-0.6, 0, -1], hr: HANDS.easy, L: [0.47, 0.95, 0.16], Lp: [0.6, 0, -1], hl: HANDS.easy })],
    [1.32, pose({ ...LOOKS, bY: -0.17, yaw: -0.34, spX: 0.04, ...SET, R: [-0.34, 0.98, 0.16], Rp: [-1, -0.5, -0.6], hr: HANDS.fist, L: [0.3, 1.04, 0.36], Lp: [1, -0.7, -0.4], hl: HANDS.fist })],
  ],
  // the deathblow that ends a form leaves him on the knee he was broken to: there the next one begins (drawnKi.js `ascend`)
  executed: [
    [0, KNELT],
    [0.2, pose({ ...KNELT, bY: -0.48, bZ: -0.06, pitch: -0.1, spX: -0.16, R: [-0.44, 0.78, 0.02], Rp: [-0.6, -1, -0.4], L: [0.42, 0.88, 0.1], Lp: [0.6, -1, -0.4], look: [0, 1.6, 1.4] })],
    [0.75, pose({ ...KNELT, bY: -0.59, pitch: 0.32, spX: 0.28, look: [0, 0.1, 1.0] })],
    [1.2, KNELT],
  ],
};
/** Hung on his clips, form by form (`BY_FORM`: compiled). */
export function hangClips(BY_FORM) {
  BY_FORM.forEach((C, i) => hangTwins(C, (k, c) => CLIPS[k] && clipFrom(SETS[i], CLIPS[k], c.dur, { hold: c.hold })));
}
