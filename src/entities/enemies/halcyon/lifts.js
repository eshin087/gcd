import { P } from '../../player/anim.js';
import { DIM } from '../../player/heroDims.js';
import { clamp, smoothstep } from '../../../core/math.js';

// WHAT HE THROWS HIS CITY WITH, AS IT IS DRAWN (`?anatomy=poses`; what he has in his hands: held.js): Curbside, Monument, The Falling
// Sky. His arms went up over nothing and the car, the statue's arm, the tower came to them. Here he takes hold of it, his hips bring it
// up, and what it weighs is in the piece, not in him: it comes late and settles, he looks at the hero.

const ANK = DIM.ankle;
const none = { roll: 0, hipX: 0, hipZ: 0, spZ: 0, hdZ: 0, bX: 0 };
const BELT_L = { lH: [0.15, -0.37, 0.05], lP: [0.95, 0.1, -0.45] };

// ---------------------------------------------------------------- Curbside: down by the car, up with it on one palm, thrown
/** He bends to it as to a case that stands there: over the near leg, the far one behind him on its toes, the hand under its sill. */
const STOOP = {
  ...none, yaw: -0.16, hip: 0.1, spY: -0.1, hdY: 0.2, bY: -0.27, bZ: 0.04, pitch: 0.6, spX: 0.3, hdX: -0.34, up: 0,
  rH: [0.02, -0.42, 0.26], rP: [-0.75, -0.2, -0.6], lH: [0.17, -0.3, -0.2], lP: [0.8, 0.1, -0.6],
  rF: [-0.14, ANK, 0.16], lF: [0.13, ANK + 0.12, -0.46], rK: [-0.28, 0.1, 1], lK: [0.12, 0, 1], rFy: -0.16, lFy: 0.1, flat: 1,
};
/** Overhead, on a straight arm, his other fist at his belt. */
const ALOFT = {
  ...none, yaw: -0.12, hip: 0.04, spY: -0.04, hdY: 0.14, bY: 0, bZ: 0, pitch: -0.05, spX: -0.06, hdX: 0.16, spZ: 0.07, hdZ: -0.05,
  rH: [0.02, 0.535, 0.03], rP: [-0.95, 0, -0.25], ...BELT_L,
};
const hang = { rF: [-0.1, ANK + 0.3, 0.1], lF: [0.12, ANK + 0.04, -0.14], rK: [-0.1, 0.3, 1], lK: [0.1, 0, 1], rFy: -0.1, lFy: 0.1, flat: 0.15 };
const stands = { rF: [-0.14, ANK, 0.12], lF: [0.13, ANK + 0.05, -0.24], rK: [-0.24, 0, 1], lK: [0.12, 0, 1], rFy: -0.18, lFy: 0.16, flat: 1 };

const lift = () => [
  [0.12, { ...none, yaw: 0.04, hip: 0, spY: 0.05, hdY: 0, bY: -0.02, bZ: 0.04, pitch: 0.26, spX: 0.02, hdX: -0.14, rH: [-0.05, -0.42, 0.12], rP: [-0.75, -0.2, -0.6], lH: [0.16, -0.4, -0.04], lP: [0.8, 0, -0.6], rF: [-0.1, ANK + 0.24, 0.1], lF: [0.12, ANK + 0.1, -0.26], flat: 0.2, up: 0.42 }],
  [0.28, { ...none, yaw: 0, hip: 0.04, spY: 0, hdY: 0.05, bY: -0.05, bZ: 0.03, pitch: 0.34, spX: 0.1, hdX: -0.14, rH: [0, -0.43, 0.2], lH: [0.17, -0.36, -0.12], rF: [-0.13, ANK + 0.05, 0.22], lF: [0.13, ANK + 0.15, -0.42], flat: 0.7, up: 0.13 }],
  [0.38, { ...STOOP, bY: -0.24 }],
  [0.45, STOOP],
  // the load comes onto the leg; the hips go first, the arm after them
  [0.51, { ...STOOP, bY: -0.3, pitch: 0.56, spX: 0.27 }],
  [0.6, { ...STOOP, ...stands, yaw: -0.3, hip: 0.06, spY: -0.16, hdY: 0.34, bY: -0.1, bZ: 0.04, pitch: 0.2, spX: 0.1, hdX: 0, rH: [-0.05, -0.1, 0.32], rP: [-0.6, -0.8, 0.05], lH: [0.18, -0.36, -0.06] }],
  [0.69, { ...ALOFT, ...stands, yaw: -0.2, spY: -0.12, bY: -0.03, pitch: -0.02, spX: -0.04, rH: [-0.05, 0.3, 0.14], rP: [-0.85, -0.45, -0.1], up: 0 }],
  [0.77, { ...ALOFT, ...stands, lF: [0.13, ANK + 0.03, -0.2], up: 0.04 }],
  // it settles on him as he goes up with it
  [0.85, { ...ALOFT, ...hang, bY: -0.05, rH: [0, 0.49, 0.05], spX: 0, up: 0.26 }],
  [0.95, { ...ALOFT, ...hang, up: 0.47 }],
  [1, { ...ALOFT, ...hang, up: 0.5 }],
];

const throwIt = () => [
  [0.1, { ...ALOFT, ...hang, bY: -0.01 }],
  // drawn back under it, his eyes and the other hand on the hero: he picks his spot
  [0.44, { ...none, yaw: -0.5, hip: -0.06, spY: -0.24, hdY: 0.66, bY: -0.02, bZ: -0.03, pitch: -0.16, spX: -0.12, hdX: 0.22, rH: [-0.06, 0.5, -0.14], rP: [-0.9, 0, 0.1], lH: [0, 0.02, 0.48], lP: [0.8, -0.55, 0], rF: [-0.1, ANK + 0.16, -0.26], lF: [0.12, ANK + 0.24, 0.14], rK: [-0.1, 0, 1], lK: [0.1, 0.2, 1], rFy: -0.1, lFy: 0.1, flat: 0.1 }],
  [0.7, { yaw: -0.58, hip: -0.1, spY: -0.28, hdY: 0.76, bY: -0.03, bZ: -0.05, pitch: -0.22, spX: -0.16, hdX: 0.28, rH: [-0.08, 0.48, -0.2], lH: [-0.02, 0.04, 0.5], rF: [-0.1, ANK + 0.2, -0.32], lF: [0.12, ANK + 0.27, 0.16] }],
  // hips, ribs, shoulder, hand
  [0.86, { yaw: -0.16, hip: 0.16, spY: -0.34, hdY: 0.46, bZ: 0.07, pitch: -0.1, spX: -0.14, hdX: 0.2, rH: [-0.1, 0.5, -0.14], lH: [0.1, -0.08, 0.34], rF: [-0.1, ANK + 0.22, -0.36], lF: [0.12, ANK + 0.2, 0.02] }],
  [1, { yaw: 0.34, hip: 0.06, spY: 0.16, hdY: -0.42, bY: -0.04, bZ: 0.08, pitch: 0.2, spX: 0.12, hdX: -0.06, rH: [0.02, 0.42, 0.34], rP: [-0.85, 0.1, -0.3], lH: [0.2, -0.28, -0.06], lP: [0.8, 0.1, -0.6], rF: [-0.1, ANK + 0.16, -0.12], lF: [0.12, ANK + 0.2, 0.0], e: 'i' }],
  [1.45, { yaw: 0.56, hip: -0.06, spY: 0.3, hdY: -0.68, bY: -0.05, bZ: 0.04, pitch: 0.42, spX: 0.22, hdX: -0.3, rH: [0.16, -0.02, 0.5], rP: [-0.8, -0.5, -0.1], lH: [0.28, -0.26, -0.12], rF: [-0.1, ANK + 0.24, 0.14], lF: [0.12, ANK + 0.18, 0.1] }],
  [2, { yaw: 0.5, hip: -0.04, spY: 0.24, hdY: -0.58, bZ: 0.02, pitch: 0.32, spX: 0.16, hdX: -0.2, rH: [0.2, -0.32, 0.3], lH: [0.24, -0.34, -0.04], rF: [-0.1, ANK + 0.3, 0.14], lF: [0.12, ANK + 0.1, -0.02] }],
];

// ---------------------------------------------------------------- Monument: his statue's arm, as a club in two hands
// (it points from his left hand through his right one: held.js)
const TWO = { ...none, rP: [-0.75, -0.5, -0.3], lP: [0.75, -0.6, -0.2], rK: [-0.1, 0.2, 1], lK: [0.1, 0.1, 1], rFy: -0.1, lFy: 0.1, flat: 0.12 };
/** One foot against the stone, both hands round the arm; he leans off it. */
const GRAB = { ...TWO, yaw: 0, hip: -0.1, spY: 0, hdY: 0, bY: -0.02, bZ: 0.12, pitch: 0.3, spX: 0.1, hdX: -0.2, rH: [0.12, 0.16, 0.46], lH: [-0.13, -0.06, 0.46], rF: [-0.12, ANK + 0.36, 0.5], lF: [0.12, ANK + 0.1, -0.2] };
const TORN = { ...GRAB, yaw: -0.24, spY: -0.1, bZ: -0.08, pitch: -0.3, spX: 0.06, hdX: 0.1, rH: [0.04, 0.08, 0.3], lH: [-0.18, -0.12, 0.34], rF: [-0.13, ANK + 0.3, 0.52], lF: [0.13, ANK + 0.12, 0.1] };
/** Over his right shoulder; `m`: how far he is wound up. */
const RIGHT = (m) => ({
  ...TWO, yaw: -0.24 - 0.5 * m, hip: -0.1 - 0.1 * m, spY: -0.16 - 0.24 * m, hdY: 0.36 + 0.68 * m, bY: -0.02 - 0.04 * m, bZ: 0, pitch: 0.02 + 0.08 * m, spX: 0.05, hdX: -0.05,
  rH: [-0.12 - 0.19 * m, 0.1 - 0.016 * m, 0.14 + 0.156 * m], rP: [-0.8, -0.5, -0.2], lH: [-0.34 - 0.128 * m, -0.04 + 0.02 * m, 0.262 - 0.012 * m], lP: [0.6, -0.75, 0.1], rF: [-0.1, ANK + 0.2, -0.3 - 0.06 * m], lF: [0.13, ANK + 0.24, 0.18],
});
/** Over his left one. */
const LEFT = (m) => ({
  ...TWO, yaw: 0.26 + 0.48 * m, hip: 0.1 + 0.1 * m, spY: 0.18 + 0.22 * m, hdY: -0.4 - 0.64 * m, bY: -0.02 - 0.04 * m, bZ: 0, pitch: 0.02 + 0.08 * m, spX: 0.05, hdX: -0.05,
  rH: [0.33 + 0.03 * m, 0.13 + 0.03 * m, 0.2 - 0.03 * m], rP: [0.2, -0.55, 0.8], lH: [-0.12, -0.05, 0.3], lP: [0.8, -0.5, -0.1], rF: [-0.13, ANK + 0.24, 0.18], lF: [0.12, ANK + 0.2, -0.32 - 0.06 * m],
});
/** The stone straight ahead of him as it goes through: his arms long, his hips past it. */
const BLOW_L = { ...TWO, yaw: 0.5, hip: 0.12, spY: 0.24, hdY: -0.6, bY: -0.04, bZ: -0.05, pitch: 0.14, spX: 0.12, hdX: -0.14, rH: [0.1, -0.24, 0.44], lH: [-0.1, -0.13, 0.33], rF: [-0.12, ANK + 0.24, -0.02], lF: [0.14, ANK + 0.12, -0.18], e: 'i' };
const BLOW_R = { ...TWO, yaw: -0.46, hip: -0.12, spY: -0.2, hdY: 0.54, bY: -0.04, bZ: -0.05, pitch: 0.14, spX: 0.12, hdX: -0.14, rH: [0.15, -0.24, 0.43], lH: [-0.33, -0.13, 0.28], rF: [-0.14, ANK + 0.12, -0.18], lF: [0.12, ANK + 0.24, -0.02], e: 'i' };
/** Behind his head, his back bent like a bow. */
const OVER = { ...TWO, yaw: -0.12, hip: 0, spY: -0.08, hdY: 0.18, bY: -0.03, bZ: 0.02, pitch: -0.2, spX: -0.16, hdX: 0.26, rH: [0.1, 0.42, -0.04], rP: [-0.9, 0.2, 0.2], lH: [-0.26, 0.3, 0.16], lP: [0.8, 0, 0.5], rF: [-0.1, ANK + 0.26, -0.36], lF: [0.12, ANK + 0.18, -0.24] };

const tear = () => [
  [0.14, { ...TWO, yaw: 0, hip: 0, spY: 0, hdY: 0, bY: -0.02, bZ: 0.05, pitch: 0.32, spX: 0.02, hdX: -0.2, rH: [-0.08, -0.38, 0.1], lH: [0.1, -0.38, 0.06], rF: [-0.1, ANK + 0.26, 0.05], lF: [0.12, ANK + 0.14, -0.3], up: 0.9 }],
  [0.38, { ...GRAB, bZ: 0.1, up: 1.95 }],
  [0.5, { ...GRAB, up: 2.0 }],
  [0.56, { ...GRAB, bZ: 0.06, pitch: 0.1, spX: 0.12, up: 2.0 }],
  [0.66, { ...TORN, up: 1.8 }],
  [0.84, { ...RIGHT(0), pitch: -0.1, up: 0.9 }],
  [1, { ...RIGHT(0.2), up: 0.5 }],
];
const swingL = () => [
  [0.34, RIGHT(0.6)],
  [0.75, RIGHT(1)],
  [0.89, { ...RIGHT(0.6), yaw: -0.14, hip: 0.2, spY: -0.5, hdY: 0.5, rF: [-0.12, ANK + 0.24, -0.2], lF: [0.13, ANK + 0.18, 0.04] }],
  [1, BLOW_L],
  [1.35, { ...BLOW_L, yaw: 0.86, hip: 0.04, spY: 0.4, hdY: -0.9, bZ: 0, pitch: 0.12, rH: [0.4, 0.0, 0.36], lH: [-0.12, 0.0, 0.22], rF: [-0.12, ANK + 0.22, 0.22], lF: [0.14, ANK + 0.16, -0.3], e: 'l' }],
  [2, LEFT(0.2)],
];
const swingR = () => [
  [0.34, LEFT(0.7)],
  [0.75, LEFT(1)],
  [0.89, { ...LEFT(0.6), yaw: 0.2, hip: -0.2, spY: 0.5, hdY: -0.56, lF: [0.12, ANK + 0.24, -0.2], rF: [-0.13, ANK + 0.18, 0.04] }],
  [1, BLOW_R],
  [1.35, { ...BLOW_R, yaw: -0.84, hip: -0.04, spY: -0.36, hdY: 0.86, bZ: 0, pitch: 0.08, rH: [-0.22, 0.02, 0.36], lH: [-0.42, -0.02, 0.24], rF: [-0.14, ANK + 0.16, -0.3], lF: [0.12, ANK + 0.22, 0.2], e: 'l' }],
  [2, { ...RIGHT(0), yaw: -0.5, rH: [-0.1, 0.24, 0.06], lH: [-0.4, 0.08, 0.2] }],
];
const armThrow = () => [
  [0.3, { ...OVER, pitch: -0.06, spX: -0.06, yaw: -0.26 }],
  [0.7, OVER],
  [0.86, { ...OVER, bZ: 0.08, pitch: -0.16, spX: -0.2, rF: [-0.1, ANK + 0.28, -0.42], lF: [0.12, ANK + 0.22, -0.32] }],
  [1, { ...TWO, yaw: 0.04, hip: 0, spY: 0.02, hdY: 0, bY: -0.05, bZ: 0.04, pitch: 0.24, spX: 0.2, hdX: -0.14, rH: [0.12, 0.28, 0.34], lH: [-0.24, 0.08, 0.44], rF: [-0.1, ANK + 0.2, 0.0], lF: [0.12, ANK + 0.24, 0.1], e: 'i' }],
  [1.4, { ...TWO, yaw: 0.1, hip: 0, spY: 0.06, hdY: -0.06, bY: -0.05, bZ: 0.0, pitch: 0.46, spX: 0.26, hdX: -0.34, rH: [0.04, -0.16, 0.5], lH: [-0.06, -0.18, 0.48], rF: [-0.1, ANK + 0.24, 0.24], lF: [0.12, ANK + 0.2, 0.3] }],
  [2, { ...TWO, yaw: 0.04, hip: 0, spY: 0.02, hdY: 0, bY: -0.02, bZ: 0, pitch: 0.26, spX: 0.14, hdX: -0.2, rH: [-0.02, -0.38, 0.3], lH: [0.04, -0.38, 0.28], rF: [-0.1, ANK + 0.28, 0.16], lF: [0.12, ANK + 0.12, 0.06] }],
];

// ---------------------------------------------------------------- The Falling Sky: the top of a tower, on both palms
const legs = (r, l) => ({ rF: [-0.1, ANK + r[0], r[1]], lF: [0.12, ANK + l[0], l[1]], rK: [-0.1, 0.2, 1], lK: [0.1, 0.1, 1], rFy: -0.1, lFy: 0.1, flat: 0.12 });
/** On his way up to it: one line, the chest ahead, his arms along him. */
const UP = { ...none, yaw: 0, hip: 0, spY: 0, hdY: 0, bY: -0.02, bZ: 0.05, pitch: 0.86, spX: -0.2, hdX: -0.6, rH: [-0.1, -0.5, -0.12], rP: [-0.8, 0, -0.6], lH: [0.1, -0.5, -0.12], lP: [0.8, 0, -0.6], ...legs([0.32, -0.56], [0.24, -0.64]) };
/** Under it: his hands flat to it at his shoulders, his knees drawn up. */
const UNDER = { ...none, yaw: 0, hip: 0, spY: 0, hdY: 0, bY: -0.05, bZ: 0, pitch: -0.02, spX: 0.02, hdX: 0.1, rH: [-0.14, 0.2, 0.14], rP: [-0.7, -0.7, 0], lH: [0.14, 0.2, 0.14], lP: [0.7, -0.7, 0], ...legs([0.36, 0.14], [0.2, -0.1]) };
/** Up with it: two straight arms, everything under them hangs. */
const BEARS = { ...none, yaw: 0, hip: 0, spY: 0, hdY: 0, bY: -0.03, bZ: 0, pitch: 0, spX: -0.05, hdX: 0.3, rH: [-0.02, 0.535, 0.02], rP: [-0.95, 0, -0.2], lH: [0.02, 0.535, 0.02], lP: [0.95, 0, -0.2], ...legs([0.14, 0.02], [0.02, -0.08]) };
/** Behind his head with it, bent like a bow. */
const DRAWS = { ...BEARS, bY: -0.02, bZ: 0.06, pitch: -0.24, spX: -0.24, hdX: 0.6, rH: [0, 0.42, -0.24], rP: [-0.9, 0.3, 0.3], lH: [0, 0.42, -0.24], lP: [0.9, 0.3, 0.3], ...legs([0.4, -0.36], [0.34, -0.44]) };
/** Down with it: he folds over his own arms, his legs come to meet them. */
const FLINGS = { ...BEARS, bY: -0.05, bZ: -0.04, pitch: 0.62, spX: 0.34, hdX: -0.1, rH: [0.04, 0.12, 0.5], rP: [-0.8, -0.4, -0.2], lH: [-0.04, 0.12, 0.5], lP: [0.8, -0.4, -0.2], ...legs([0.32, 0.36], [0.2, 0.2]) };
/** He drops after it: one knee up, the other leg long, his arms left behind above him. */
const AFTER = { ...BEARS, bY: -0.02, bZ: 0, pitch: 0.34, spX: 0.1, hdX: 0.24, rH: [-0.36, 0.06, -0.02], rP: [-0.5, -0.4, -0.7], lH: [0.36, 0.1, -0.04], lP: [0.5, -0.4, -0.7], ...legs([0.36, 0.2], [0.02, -0.18]) };
/** He comes down after it, his knees given, his arms thrown wide by the stop. (What the floor gives comes on top: trunk.js. With his hips
 *  at his heels he was gone in the block he had thrown.) */
const LANDS = {
  ...none, yaw: -0.14, hip: 0, spY: 0.06, hdY: 0.1, bY: -0.24, bZ: 0.0, pitch: 0.46, spX: 0.26, hdX: -0.06, rH: [-0.3, -0.3, -0.04], rP: [-0.6, 0.1, -0.8], lH: [0.34, -0.26, 0.02], lP: [0.6, 0.1, -0.8],
  rF: [-0.2, ANK, 0.2], lF: [0.19, ANK + 0.06, -0.2], rK: [-0.4, 0.1, 1], lK: [0.4, 0.1, 1], rFy: -0.3, lFy: 0.34, flat: 1,
};

// (`up`: how high he is drawn, m, as the fight flies him, but for the last of it: there he is through the floor in three frames)
const skyLift = () => [
  [0, { up: 0.5 }],
  [0.06, { up: 0.7 }],
  [0.12, { ...UP, pitch: 0.4, up: 1.15 }],
  [0.3, { up: 3.25 }],
  [0.42, { up: 4.9 }],
  [0.52, { up: 5.9 }],
  [0.6, { up: 6.2 }],
  [0.4, UP],
  [0.56, UNDER],
  [0.68, { ...UNDER, bY: -0.12, hdX: 0.16, ...legs([0.42, 0.16], [0.26, -0.04]), up: 6.12 }],
  [0.86, { ...BEARS, bY: 0, pitch: -0.05, ...legs([0.06, -0.06], [0.02, -0.16]) }],
  [1, { ...BEARS, bY: -0.06, up: 6.66 }],
];
const skyDrop = () => [
  [0, { up: 6.75 }],
  [0.08, { up: 6.95, ...BEARS, bY: -0.1, rH: [-0.04, 0.5, 0.03], lH: [0.04, 0.5, 0.03], ...legs([0.2, 0.08], [0.06, -0.02]) }],
  [0.24, { up: 8.4, ...BEARS, pitch: 0.2, spX: -0.12, hdX: 0.34, bY: -0.02, ...legs([0.1, -0.24], [0.06, -0.34]) }],
  [0.42, { up: 10.3, ...BEARS, pitch: 0.12, spX: -0.08, hdX: 0.44, ...legs([0.12, -0.12], [0.05, -0.22]) }],
  [0.56, { up: 11, ...BEARS, bY: -0.05, pitch: -0.06, hdX: 0.56, ...legs([0.24, 0.16], [0.1, 0.04]) }],
  [0.68, { ...DRAWS, pitch: -0.18, spX: -0.18 }],
  [0.745, DRAWS],
  [0.8, { ...FLINGS, pitch: 0.34, spX: 0.1, hdX: 0.3, rH: [0.02, 0.4, 0.34], lH: [-0.02, 0.4, 0.34], ...legs([0.34, -0.12], [0.28, -0.2]), e: 'i' }],
  [0.85, { ...FLINGS, up: 11.1 }],
  [0.92, { ...AFTER, up: 10.6, pitch: 0.46, spX: 0.2, rH: [-0.24, -0.26, 0.24], lH: [0.24, -0.26, 0.24] }],
  [1, { ...AFTER, up: 8.8 }],
  // (down through the dust of it, a tenth of a second after it)
  [1.16, { up: 4.4, ...LANDS, bY: -0.06, pitch: 0.24, spX: 0.08, hdX: 0.2, rH: [-0.38, 0.12, 0], lH: [0.38, 0.14, 0], rF: [-0.17, ANK + 0.12, 0.16], lF: [0.17, ANK + 0.06, -0.14], flat: 0.6 }],
  [1.33, { ...LANDS, bY: -0.12, pitch: 0.3, up: 0 }],
  [1.6, LANDS],
  [2, { ...LANDS, bY: -0.25, pitch: 0.48 }],
];

/** The three moves' own keys (drawnKeys.js); `HANG`: how he hangs once it is over; `HOME`: how he stands. */
export const lifts = (HANG, HOME) => ({
  curbside: { beats: { 0: lift, 1: throwIt }, recovery: () => [[0.6, HANG], [1, HANG]] },
  fallingSky: {
    beats: { 0: skyLift, 1: skyDrop },
    recovery: () => [
      [0.14, { ...LANDS, bY: -0.24, hdX: -0.16, rH: [-0.2, -0.38, 0.06], lH: [0.24, -0.36, 0.08] }],
      [0.42, { ...LANDS, bY: -0.13, pitch: 0.24, spX: 0.12, hdX: -0.1, rH: [-0.13, -0.42, 0.08], rP: [-0.8, -0.2, -0.6], lH: [0.14, -0.42, 0.1], lP: [0.8, -0.2, -0.6], rF: [-0.16, ANK, 0.08], lF: [0.16, ANK, -0.06], rFy: -0.24, lFy: 0.32 }],
      [0.68, { ...HOME, bY: -0.01, pitch: 0.04 }],
      [1, HOME],
    ],
  },
  monument: { beats: { 0: tear, 1: swingL, 2: swingR, 3: armThrow }, recovery: () => [[0.6, HANG], [1, HANG]] },
});

// ---------------------------------------------------------------- where he stands to it
const NEAR = 0.62, BACK = 0.42; // m from his root to its near side as the keys have it; how far he goes to have that
/** He stands as far from the car as it is long that way: at its nose he was in its bonnet (over the keys' pose `p`). */
export function beside(p, A) {
  const d = A.host, act = d?.mode === 'act' ? d.brain?.act : null, b = act?.beats[0], pc = act?._hal?.piece;
  if (!pc || b?.def.halCurb !== 'lift') return;
  const T = b.impact - b.start, u = (A.t - b.start) / T, k = smoothstep(0.12, 0.38, u) * (1 - smoothstep(0.72, 1, u));
  if (!(k > 0)) return;
  const dx = pc.x - d.position.x, dz = pc.z - d.position.z, l = Math.hypot(dx, dz) || 1, D = pc.def ?? pc, h = D.carRy;
  let e = pc.r ?? 1;
  if (D.carHalf && Number.isFinite(h)) {
    const c = Math.abs((dx * Math.cos(h) - dz * Math.sin(h)) / l), s = Math.sqrt(Math.max(0, 1 - c * c));
    e = Math.min(c > 1e-3 ? D.carHalf / c : 9, s > 1e-3 ? D.carSide / s : 9);
  }
  const by = (clamp((pc.r ?? 1) + 0.6 - e - NEAR, -BACK, 0.25) / (A.drawScale || 1)) * k;
  p[P.bodyZ] += by;
  p[P.rF + 2] += by;
  p[P.lF + 2] += by;
}
