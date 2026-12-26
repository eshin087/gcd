import { DOWN, holds, pose } from './drawnForm.js';

// SHEN HUI'S CLIPS AS THEY ARE DRAWN (moves.js CLIPS, `?anatomy=poses`; duelist/twin.js hangTwins): [t seconds, pose]. Each is as long
// as the fight's own and does each thing when that one does it.
//
//   on his knees   he hovered: hips a hand over his heels, the knees off the floor and out to the sides, the toes standing in the
//                  stones. He sits on his heels with the toes tucked under, the way one sits who means to get up; and he gets up over
//                  his front foot (he went up from both knees at once, his feet together behind him)
//   his guards     the high ward had the fist in the hat's brim and the blade through it: it stands before the brim now. The free
//                  hand braces the flat with the elbow under it, or lies by the sword's wrist (it stood up beside him like a post)
//   struck         a free arm nobody had drawn kept the guard's raised elbow and stuck out level from the shoulder. The trunk goes
//                  first, the arms are left behind it and swing after

const both = (f) => ({ rF: [-f[0], ...f.slice(1)], lF: f });
const SQUARE = { yaw: 0, hip: 0, hipX: 0, hipZ: 0, spY: 0, spZ: 0, hdY: 0, hdZ: 0, bX: 0, rFy: 0, lFy: 0 };
/** Upright on both heels, the toes tucked under, the knees on the floor. (The ankles right under the hips: his soles put them up.) */
const HEELS = { ...SQUARE, bY: -0.58, bZ: -0.06, flat: 0, rK: [-0.22, -0.4, 1], lK: [0.22, -0.4, 1], ...both([0.11, -0.107]) };
/** ... the jian across his thighs, a hand on the hilt and one on the flat of it. */
const SIT = pose({ ...HEELS, turn: 0, pitch: 0.05, spX: 0.06, hdX: 0.34, sw: [1.5, -0.03], swF: [0, 1, 0], rH: [0.02, -0.5, 0.13], rP: [-0.8, -0.2, -0.55], lH: [0.02, -0.5, 0.13], lP: [0.8, -0.2, -0.55] });

// on his feet, the left one drawn up behind the right, tall: the way he stands to greet a man
const TALL = { ...SQUARE, bY: 0.012, bZ: 0.265, flat: 1, rF: [-0.11, 0.33], lF: [0.1, 0.2], rFy: -0.15, lFy: 0.25, rK: [-0.1, 0, 1], lK: [0.2, 0, 1] };
// the salute: the blade upright before his face, the free palm on the fist, the arms a ring
const SALUTE = { ...TALL, turn: 0, swF: [0, 0, 1], rH: [0.155, -0.12, 0.31], rP: [-0.85, -0.6, 0.05], lH: [-0.115, -0.135, 0.31], lP: [0.85, -0.6, 0.05] };

// ---------------------------------------------------------------- his guards (duelist/guard.js, the same blows met at the same time)
const TURN = { turn: 0, yaw: 0.5, hdY: -0.42, rF: [-0.12, 0.36], lF: [0.2, -0.3], bX: 0.02 };
const WARD_L = pose({ ...TURN, bY: -0.21, bZ: -0.04, pitch: -0.01, spX: 0.03, sw: [1.15, 0.86], swF: [0, 0.3, -1], rH: [0.12, -0.05, 0.36], rP: [-0.7, -0.7, -0.1], lH: [-0.03, 0.22, 0.42], lP: [0.45, -0.9, 0.1] });
const WARD_R = pose({ ...TURN, yaw: 0.36, bY: -0.21, bZ: -0.04, pitch: -0.01, spX: 0.03, spY: -0.3, sw: [-1.25, 1.0], swF: [0, 0.3, 1], rH: [-0.12, -0.04, 0.34], rP: [-0.8, -0.6, -0.1], lH: [-0.13, -0.16, 0.36], lP: [0.6, -0.8, 0.1] });
const WARD_HIGH = pose({ ...TURN, yaw: 0.3, bY: -0.26, bZ: -0.04, pitch: -0.03, spX: -0.04, hdX: -0.06, sw: [1.3, 0.06], swF: [0, 1, 0], rH: [-0.06, 0.32, 0.37], rP: [-0.95, -0.25, 0.1], lH: [0.0, 0.29, 0.41], lP: [0.85, -0.5, 0.1] });
/** The contact is the first frame (a hit-stop holds it); knees, chest and hand give with the blow; the guard stays up; the free hand lets
 *  go outward, so that it goes home round the hat and not through his face. */
const met = (W) => [
  [0, W],
  [0.07, { ...W, e: 'o', bY: W.bY - 0.02, bZ: W.bZ - 0.07, pitch: W.pitch - 0.05, spX: W.spX - 0.05, rH: [W.rH[0], W.rH[1] - 0.01, W.rH[2] - 0.07], lH: [W.lH[0], W.lH[1] - 0.01, W.lH[2] - 0.05] }],
  [0.2, { ...W, bZ: W.bZ - 0.03 }],
  [0.34, { ...W, bZ: W.bZ - 0.02, lH: [0.34, 0.5 * W.lH[1], 0.22], lP: [0.7, -0.6, -0.2] }],
];
const BEAT = pose({ ...TURN, yaw: 0.72, hdY: -0.6, bY: -0.24, bZ: 0.08, pitch: 0.07, spY: -0.25, sw: [-1.35, 0.42], swF: [0, 1, 0.3], rH: [-0.16, 0.05, 0.42], rP: [-0.8, -0.6, 0], lH: [0.4, -0.3, -0.02], lP: [0.5, -0.7, -0.5] });

// ---------------------------------------------------------------- struck
const BACK_ON = { rF: [-0.12, 0.2], lF: [0.2, -0.38] };
const LOOSE = { lP: [0.5, -0.8, -0.3] };

const STAND_BACK = { rF: [-0.13, 0.26], lF: [0.2, -0.36], flat: 1 };
/** Over his pinned blade: `at` where the hilt, the point and the free hand are (drawnForm.js holds). */
const PIN = (k, at) => holds(pose({ turn: 0, yaw: 0.4, spY: -0.1, hdY: -0.24, bX: 0.02, rP: [-0.7, -0.6, -0.2], lH: [0.1, -0.3, 0.4], lP: [0.7, -0.65, 0.1], two: 1, swF: [1, 0, 0], sw: [0, 0], rH: [0, -0.3, 0.4], rF: [-0.1, 0.5], lF: [0.2, -0.4], ...k }), at);
/** The lock, `w` how much of his weight is on it (1 .. -1). */
const LOCK = (w) => pose({ turn: 0, two: 1, yaw: 0.36 + 0.03 * w, spY: -0.1, hdY: -0.26, bX: 0.02, bY: -0.24 - 0.02 * w, bZ: 0.08 + 0.03 * w, pitch: 0.13 + 0.03 * w, spX: 0.06 + 0.03 * w, hdX: 0.04, sw: [0.46 + 0.03 * w, 0.95], swF: [0, 0.3, -1], rH: [0.09, -0.03 + 0.01 * w, 0.4 + 0.02 * w], rP: [-0.75, -0.65, -0.1], lH: [-0.12, -0.12, 0.36], lP: [0.7, -0.7, 0.1], rF: [-0.12, 0.4], lF: [0.2, -0.42] });
/** Down on the rear knee and its heel, the feet where his guard has them, the jian's point on the stones before him; `drop`: how much
 *  lower than that he is, `z` further on, `down` how far under it the point is asked for (joints.js lifts him as he comes up). */
const KNEEL = ({ drop = 0, z = 0, down = 0, ...k }) => holds(
  pose({ turn: 0, yaw: 0.16, hip: 0, hipX: 0, hipZ: 0, spY: 0, hdY: -0.12, bX: 0.02, bY: -0.52 - drop, bZ: -0.16 + z, flat: 0.55, rF: [-0.12, 0.36], lF: [0.17, -0.3], rFy: -0.1, lFy: 0.1, rK: [-0.15, 0, 1], lK: [0.15, -0.7, 0.7], swF: [1, 0, 0], rH: [0, 0, 0], lH: [0, 0, 0], sw: [0, 0], rP: [-0.9, -0.2, -0.3], lP: [0.95, 0.1, -0.2], ...k }),
  { grip: [-0.2, 0.7 - 0.5 * drop, 0.34 + z], tip: [-0.42, 0.04 - down, 1.4 + z], left: [0.2, 0.46 - drop, 0.02 + z] },
);
/** On both heels, both hands on the hilt before him (`up`: where the point is asked for; bowed, his hands come out lower than asked). */
const REST_ON = ({ grip = [-0.02, 0.7, 0.32], left, up = 0.05, ...k }) => holds(
  pose({ ...HEELS, bZ: -0.22, ...both([0.11, -0.267]), turn: 0, two: 1, swF: [1, 0, 0], rH: [0, 0, 0], lH: [0.0, -0.3, 0.3], sw: [0, 0], rP: [-0.9, -0.35, -0.2], lP: [0.9, -0.35, -0.2], ...k }),
  { grip, tip: [0, up, 1.39], ...(left ? { left } : {}) },
);

export const DRAWN_CLIPS = {
  ward: met(WARD_L), wardR: met(WARD_R), wardHigh: met(WARD_HIGH), clash: met(WARD_L),
  wardHold: [[0, WARD_L]],
  deflect: [[0, { ...WARD_L, bZ: 0 }], [0.07, { ...BEAT, e: 'o' }], [0.17, { ...BEAT, bZ: 0.05, sw: [-1.2, 0.36], lH: [0.43, -0.22, -0.04] }]],
  // a heavy blow: his chest is driven in and back, the arms fall forward after it; a step; he gathers them again
  stagger: [
    [0.06, pose({ turn: 0, yaw: 0.5, spY: -0.12, hdY: -0.4, bX: 0.02, bY: -0.2, bZ: -0.07, pitch: -0.02, spX: 0.14, hdX: 0.16, sw: [-0.75, -0.02], rH: [-0.04, -0.2, 0.4], rP: [-0.7, -0.7, -0.1], lH: [0.22, -0.02, 0.43], lP: [0.6, -0.8, 0.0], ...BACK_ON })],
    [0.2, { ...pose({ turn: 0, yaw: 0.36, spY: -0.1, hdY: -0.28, bX: 0.02, bY: -0.17, bZ: -0.12, pitch: -0.2, spX: -0.06, hdX: 0.0, sw: [-1.2, -0.28], rH: [-0.2, -0.32, 0.28], rP: [-0.6, -0.7, -0.4], lH: [0.24, -0.25, 0.36], ...LOOSE, ...BACK_ON }), e: 'o' }],
    [0.44, pose({ turn: 0, yaw: 0.46, spY: -0.12, hdY: -0.38, bX: 0.02, bY: -0.24, bZ: -0.04, pitch: 0.06, spX: 0.1, hdX: 0.02, sw: [-1.0, -0.24], rH: [-0.16, -0.34, 0.26], rP: [-0.6, -0.75, -0.3], lH: [0.31, -0.39, 0.06], ...LOOSE, ...BACK_ON })],
    [0.62, pose({ turn: 0, yaw: 0.56, spY: -0.16, hdY: -0.44, bX: 0.02, bY: -0.19, bZ: 0.0, pitch: 0.04, sw: [-0.7, 0.02], rH: [-0.04, -0.2, 0.38], rP: [-0.7, -0.65, -0.2], lH: [0.46, -0.08, -0.06], lP: [0.6, -0.65, -0.45], rF: [-0.12, 0.34], lF: [0.2, -0.32] })],
  ],
  // his blade knocked up off the hero's: the hand goes with it, the shoulder and the chest are turned after the hand
  recoil: [
    [0.08, { ...pose({ turn: 0, yaw: 0.42, spY: -0.24, hdY: -0.24, bX: 0.02, bY: -0.17, bZ: -0.06, pitch: -0.08, spX: -0.04, hdX: 0.04, sw: [-0.7, 1.25], swF: [1, 0, 0], rH: [-0.16, 0.14, 0.32], rP: [-0.85, -0.35, 0.1], lH: [0.26, -0.08, 0.39], lP: [0.6, -0.8, 0.0], ...BACK_ON }), e: 'o' }],
    [0.24, pose({ turn: 0, yaw: 0.24, spY: -0.34, hdY: 0.02, bX: 0.02, bY: -0.15, bZ: -0.13, pitch: -0.17, spX: -0.08, hdX: -0.02, sw: [-1.3, 1.35], swF: [1, 0, 0], rH: [-0.24, 0.22, 0.16], rP: [-0.9, -0.2, 0.1], lH: [0.27, -0.35, 0.22], ...LOOSE, ...BACK_ON })],
    [0.5, pose({ turn: 0, yaw: 0.4, spY: -0.22, hdY: -0.22, bX: 0.02, bY: -0.23, bZ: -0.06, pitch: 0.02, spX: 0.05, sw: [-1.1, 0.8], swF: [0.6, 0.6, 0], rH: [-0.2, -0.04, 0.26], rP: [-0.8, -0.6, -0.1], lH: [0.31, -0.39, -0.02], ...LOOSE, ...BACK_ON })],
    [0.76, pose({ turn: 0, yaw: 0.56, spY: -0.18, hdY: -0.42, bX: 0.02, bY: -0.19, bZ: 0.0, pitch: 0.04, sw: [-0.75, 0.42], rH: [-0.06, -0.12, 0.38], rP: [-0.75, -0.65, -0.2], lH: [0.46, -0.08, -0.06], lP: [0.6, -0.65, -0.45], rF: [-0.12, 0.34], lF: [0.2, -0.32] })],
  ],
  // thrown off his balance: hips first, then the chest over them, then the arms; two steps to catch himself, bent over the last one
  reeling: [
    [0.08, pose({ turn: 0, yaw: 0.3, spY: -0.2, hdY: -0.1, bX: 0.02, bY: -0.14, bZ: -0.12, pitch: -0.08, spX: 0.1, hdX: 0.18, sw: [-1.3, 0.7], swF: [0, 1, 0], rH: [-0.26, 0.04, 0.28], rP: [-0.85, -0.4, 0.1], lH: [0.2, 0.08, 0.43], lP: [0.7, -0.7, 0.0], rF: [-0.12, 0.12], lF: [0.2, -0.46] })],
    [0.26, { ...pose({ turn: 0, yaw: 0.0, spY: -0.3, hdY: 0.24, bX: 0.0, bY: -0.12, bZ: -0.17, pitch: -0.28, spX: -0.12, hdX: -0.04, sw: [-2.1, 0.5], swF: [0, 1, 0], rH: [-0.36, 0.1, 0.04], rP: [-0.8, -0.5, -0.3], lH: [0.33, -0.04, 0.37], lP: [0.6, -0.8, -0.1], rF: [-0.13, 0.05], lF: [0.2, -0.5] }), e: 'o' }],
    [0.52, pose({ turn: 0, yaw: 0.02, spY: -0.14, hdY: 0.1, bX: 0.0, bY: -0.22, bZ: -0.12, pitch: -0.08, spX: 0.02, hdX: 0.0, sw: [-2.3, 0.05], swF: [0, 1, 0], rH: [-0.36, -0.2, 0.0], rP: [-0.6, -0.65, -0.45], lH: [0.34, -0.28, 0.24], ...LOOSE, rF: [-0.13, -0.1], lF: [0.2, -0.46] })],
    [0.8, pose({ turn: 0, yaw: 0.24, spY: 0.06, hdY: -0.26, bX: 0.02, bY: -0.33, bZ: 0.0, pitch: 0.2, spX: 0.14, hdX: -0.14, sw: [-1.9, -0.32], swF: [0, 1, 0], rH: [-0.26, -0.4, 0.08], rP: [-0.5, -0.65, -0.55], lH: [0.27, -0.4, 0.14], ...LOOSE, rF: [-0.14, 0.1], lF: [0.2, -0.44] })],
    [1.12, pose({ turn: 0, yaw: 0.5, spY: -0.12, hdY: -0.4, bX: 0.02, bY: -0.22, bZ: 0.02, pitch: 0.07, spX: 0.08, hdX: 0.0, sw: [-1.0, -0.05], swF: [0, 1, 0], rH: [-0.1, -0.26, 0.34], rP: [-0.65, -0.7, -0.25], lH: [0.45, -0.18, -0.06], lP: [0.55, -0.7, -0.45], rF: [-0.12, 0.3], lF: [0.2, -0.34] })],
  ],
  // the hero's boot on his blade: he is pulled down over it, takes it in both hands and hauls, his seat going back until his arms are
  // long; it comes free, he goes back with it and gets it up before him
  trampled: [
    [0.13, { ...PIN({ bZ: 0.08, bY: -0.3, pitch: 0.36, spX: 0.16, hdX: 0.02 }, { grip: [0.06, 0.62, 0.52], tip: [0.02, 0.02, 1.62], left: [0.32, 0.74, 0.34] }), lP: [0.7, -0.6, -0.3], two: 0, e: 'o' }],
    [0.32, PIN({ bZ: 0.0, bY: -0.34, pitch: 0.38, spX: 0.18, hdX: 0.04 }, { grip: [0.05, 0.6, 0.57], tip: [0.02, 0.02, 1.68], left: [0.1, 0.62, 0.5] })],
    [0.5, PIN({ bZ: -0.1, bY: -0.33, pitch: 0.36, spX: 0.14, hdX: -0.06 }, { grip: [0.05, 0.63, 0.6], tip: [0.02, 0.02, 1.7], left: [0.1, 0.62, 0.52] })],
    [0.7, { ...PIN({ bZ: -0.18, bY: -0.35, pitch: 0.34, spX: 0.12, hdX: -0.08 }, { grip: [0.05, 0.65, 0.6], tip: [0.02, 0.02, 1.7], left: [0.1, 0.64, 0.52] }), e: 'h' }],
    [0.84, { ...pose({ turn: 0, yaw: 0.44, spY: -0.2, hdY: -0.26, bX: 0.02, bY: -0.2, bZ: -0.16, pitch: -0.12, spX: -0.05, hdX: 0.06, sw: [-0.45, 0.6], rH: [-0.08, -0.12, 0.34], rP: [-0.75, -0.65, -0.1], two: 0.3, lH: [0.1, -0.16, 0.38], lP: [0.6, -0.8, 0], ...BACK_ON }), e: 'o' }],
    [1.02, pose({ turn: 0, yaw: 0.44, spY: -0.2, hdY: -0.26, bX: 0.02, bY: -0.22, bZ: -0.08, pitch: 0.0, spX: 0.02, sw: [-0.6, 0.75], rH: [-0.1, -0.08, 0.36], rP: [-0.75, -0.65, -0.1], lH: [0.36, -0.24, 0.26], ...LOOSE, ...BACK_ON })],
    [1.26, pose({ turn: 0, yaw: 0.58, spY: -0.18, hdY: -0.44, bX: 0.02, bY: -0.19, bZ: 0.0, pitch: 0.04, sw: [-0.6, 0.3], rH: [-0.02, -0.14, 0.4], rP: [-0.72, -0.62, -0.2], lH: [0.46, -0.04, -0.06], lP: [0.6, -0.65, -0.45], rF: [-0.12, 0.34], lF: [0.2, -0.32] })],
  ],
  // the blades locked: both hands on the hilt, the rear leg driving; his weight comes and goes behind it
  lock: [
    [0.12, { ...LOCK(0), e: 'o' }],
    ...[0.55, 1.0, 1.5, 2.0, 2.5].map((t, i) => [t, LOCK(i % 2 ? -0.6 : 1)]),
    [3, LOCK(0.2)],
  ],
  // his balance gone: he sinks back onto the rear knee and its heel (the feet stay where his guard had them), leans on the jian;
  // breathes; tries to get up, and cannot; and gets up
  broken: [
    [0.12, { ...pose({ turn: 0, yaw: 0.45, spY: -0.1, hdY: -0.3, bX: 0.02, bY: -0.28, bZ: -0.08, pitch: -0.08, spX: 0.04, hdX: -0.16, sw: [-0.5, -0.3], rH: [-0.1, -0.24, 0.38], rP: [-0.7, -0.6, -0.2], lH: [0.34, -0.2, 0.3], ...LOOSE, rF: [-0.12, 0.36], lF: [0.19, -0.3], flat: 0.8 }), e: 'i' }],
    [0.32, KNEEL({ pitch: 0.36, spX: 0.2, hdX: 0.42, drop: 0.04 })],
    [0.55, KNEEL({ pitch: 0.24, spX: 0.1, hdX: 0.42 })],
    [0.95, KNEEL({ pitch: 0.29, spX: 0.17, hdX: 0.5, drop: 0.015 })],
    [1.3, KNEEL({ pitch: 0.24, spX: 0.09, hdX: 0.36 })],
    [1.75, KNEEL({ pitch: 0.24, spX: 0.02, hdX: -0.04, drop: -0.045, down: 0.14, z: 0.02 })],
    [1.95, KNEEL({ pitch: 0.26, spX: 0.05, hdX: 0.02, drop: -0.04, down: 0.12, z: 0.02 })],
    [2.2, KNEEL({ pitch: 0.34, spX: 0.19, hdX: 0.5, drop: 0.03 })],
    [2.5, KNEEL({ pitch: 0.25, spX: 0.1, hdX: 0.34 })],
    [2.8, KNEEL({ pitch: 0.28, spX: 0.12, hdX: 0.16, drop: 0.0 })],
    [3.2, KNEEL({ pitch: 0.24, spX: 0.06, hdX: 0.0, drop: -0.16, z: 0.1, down: 0.22 })],
  ],
  // the deathblow. The blow itself folds him round the steel (the hits' own layer, react.js: a good radian): under it he only holds his
  // back straight and the jian clear of the stones; he is driven up off his knee and back over both feet, bent over the hurt; his guard
  executed: [
    [0, KNEEL({ pitch: 0.25, spX: 0.1, hdX: 0.34 })],
    [0.1, { ...pose({ turn: 0, yaw: 0.26, spY: -0.06, hdY: -0.16, bX: 0.0, bY: -0.42, bZ: -0.16, pitch: -0.02, spX: 0.02, hdX: 0.1, sw: [-1.0, 0.42], rH: [-0.24, -0.08, 0.36], rP: [-0.8, -0.55, -0.2], lH: [0.02, -0.26, 0.36], lP: [0.7, -0.6, 0], ...STAND_BACK }), e: 'o' }],
    [0.34, pose({ turn: 0, yaw: 0.26, spY: -0.1, hdY: -0.14, bX: 0.0, bY: -0.3, bZ: -0.12, pitch: -0.14, spX: -0.02, hdX: -0.06, sw: [-1.2, 0.18], rH: [-0.3, -0.2, 0.24], rP: [-0.7, -0.65, -0.35], lH: [-0.08, -0.3, 0.26], lP: [0.8, -0.5, -0.1], ...STAND_BACK })],
    [0.7, pose({ turn: 0, yaw: 0.34, spY: -0.06, hdY: -0.24, bX: 0.02, bY: -0.31, bZ: -0.02, pitch: 0.2, spX: 0.16, hdX: 0.16, sw: [-1.0, -0.3], rH: [-0.18, -0.36, 0.28], rP: [-0.6, -0.7, -0.4], lH: [-0.1, -0.32, 0.22], lP: [0.8, -0.5, -0.1], ...STAND_BACK })],
    [1.05, pose({ turn: 0, yaw: 0.52, spY: -0.14, hdY: -0.42, bX: 0.02, bY: -0.22, bZ: 0.0, pitch: 0.08, spX: 0.08, hdX: 0.02, sw: [-0.7, -0.05], rH: [-0.06, -0.24, 0.36], rP: [-0.7, -0.65, -0.2], lH: [0.42, -0.16, 0.1], lP: [0.6, -0.75, -0.3], rF: [-0.12, 0.34], lF: [0.2, -0.32] })],
  ],
  // beaten: one knee, leaning on the jian; the other; both hands on the hilt before him, and his head goes down
  death: [
    [0.14, { ...pose({ turn: 0, yaw: 0.4, spY: -0.1, hdY: -0.26, bX: 0.02, bY: -0.3, bZ: -0.08, pitch: -0.06, spX: 0.06, hdX: -0.14, sw: [-0.5, -0.3], rH: [-0.1, -0.24, 0.38], rP: [-0.7, -0.6, -0.2], lH: [0.34, -0.2, 0.3], ...LOOSE, rF: [-0.12, 0.36], lF: [0.19, -0.3], flat: 0.8 }), e: 'i' }],
    [0.36, KNEEL({ pitch: 0.32, spX: 0.18, hdX: 0.4, drop: 0.03 })],
    [0.72, KNEEL({ pitch: 0.24, spX: 0.1, hdX: 0.26 })],
    [0.95, REST_ON({ bY: -0.5, pitch: 0.22, spX: 0.12, hdX: 0.24, rF: [-0.12, 0.05, 0.05], grip: [-0.1, 0.7, 0.4], left: [0.16, 0.5, 0.2], two: 0 })],
    [1.2, REST_ON({ pitch: 0.16, spX: 0.1, hdX: 0.16 })],
    [1.7, REST_ON({ pitch: 0.2, spX: 0.16, hdX: 0.4, up: 0.09 })],
    [2.4, REST_ON({ pitch: 0.24, spX: 0.24, hdX: 0.62, up: 0.12 })],
  ],

  meditate: [[0, SIT]],
  // he looks up, sets the right foot before him and rises over it, the jian coming up across him; flicks it clean to his right;
  // salutes, the feet together; and steps back with the left one into his guard
  intro: [
    [0, SIT],
    [0.22, { ...SIT, spX: 0.0, hdX: -0.06, bY: -0.575 }],
    [0.42, pose({ ...HEELS, turn: 0, bY: -0.52, bZ: 0.0, pitch: 0.2, spX: 0.08, hdX: -0.16, sw: [1.4, 0.0], swF: [0, 1, 0], rH: [0.06, -0.44, 0.26], rP: [-0.8, -0.35, -0.45], lH: [0.1, -0.48, 0.16], lP: [0.8, -0.3, -0.5], rF: [-0.13, 0.16, 0.2], rK: [-0.2, 0.3, 1] })],
    [0.6, pose({ ...HEELS, turn: 0, bY: -0.44, bZ: 0.08, pitch: 0.2, spX: 0.06, hdX: -0.14, sw: [1.3, 0.15], swF: [0, 1, 0], rH: [0.1, -0.36, 0.32], rP: [-0.75, -0.5, -0.3], lH: [0.2, -0.46, 0.1], lP: [0.8, -0.3, -0.5], flat: 0.35, rF: [-0.12, 0.33], rK: [-0.2, 0.1, 1] })],
    [0.85, pose({ ...SQUARE, turn: 0, bY: -0.13, bZ: 0.23, pitch: 0.1, spX: 0.02, hdX: -0.06, sw: [1.25, 0.4], swF: [0, 1, 0], rH: [0.14, -0.2, 0.34], rP: [-0.7, -0.6, 0], lH: [0.27, -0.44, 0.06], lP: [0.7, -0.4, -0.5], flat: 0.8, rF: [-0.12, 0.33], lF: [0.12, -0.24], rK: [-0.15, 0, 1], lK: [0.25, 0, 1], rFy: -0.15, lFy: 0.25 })],
    [1.0, { lF: [0.11, 0.135, -0.02] }], // (a step: that foot was drawn up to the other one, and back again, flat along the stones)
    [1.15, pose({ ...TALL, turn: 0, yaw: 0.2, spY: 0.18, hdY: -0.36, pitch: -0.02, spX: -0.03, sw: [1.0, 0.85], swF: [0, 1, 0], rH: [0.2, 0.0, 0.3], rP: [-0.6, -0.75, 0.2], lH: [0.28, -0.42, 0.06], lP: [0.6, -0.5, -0.5] })],
    [1.45, { ...pose({ ...TALL, turn: 0, yaw: 0.02, spY: -0.2, hdY: 0.12, bY: -0.03, pitch: 0.03, sw: [-1.45, -0.28], swF: [0, 1, 0], rH: [-0.3, -0.34, 0.18], rP: [-0.5, -0.7, -0.45], lH: [0.38, -0.33, -0.06], lP: [0.5, -0.6, -0.6] }), e: 'i' }],
    [1.56, pose({ ...TALL, turn: 0, yaw: 0.0, spY: -0.22, hdY: 0.16, bY: -0.035, pitch: 0.04, sw: [-1.65, -0.3], swF: [0, 1, 0], rH: [-0.33, -0.36, 0.12], rP: [-0.5, -0.7, -0.45], lH: [0.36, -0.36, 0.0], lP: [0.5, -0.6, -0.6] })],
    [1.85, pose({ ...SALUTE, pitch: -0.02, spX: -0.02, hdX: 0.0, sw: [0.0, 1.42] })],
    [2.12, pose({ ...SALUTE, bY: 0.0, bZ: 0.245, pitch: 0.13, spX: 0.05, hdX: 0.2, sw: [0.0, 1.42] })],
    [2.32, pose({ ...SALUTE, bZ: 0.25, pitch: 0.04, spX: 0.0, hdX: 0.04, sw: [0.0, 1.4] })],
    [2.45, { lF: [0.15, 0.135, -0.03] }],
    [2.58, pose({ turn: 0, yaw: 0.44, spY: -0.14, hdY: -0.34, bY: -0.15, bZ: 0.08, pitch: 0.05, spX: 0.04, sw: [-0.36, 0.5], rH: [0.06, -0.12, 0.4], rP: [-0.75, -0.6, -0.1], ...DOWN, rF: [-0.12, 0.35], lF: [0.19, -0.26] })],
  ],
};
