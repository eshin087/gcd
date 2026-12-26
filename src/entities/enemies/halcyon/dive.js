import { DIM } from '../../player/heroDims.js';

// METEOR, AS IT IS DRAWN (`?anatomy=poses`). The old keys had him kneel on nothing nine metres up, both hands over his head, and come
// down folded on his own arms. Here he goes up on one fist, long as a spear; at the top he turns over: the fist goes back behind his
// ear, the open side and one knee come round to the hero below; he falls on that fist, and it is in the street with his foot and his
// knee (the three points the owner picked). He stays on it until the road has stopped shaking, looks up first, and rises over the
// front foot.

const ANK = DIM.ankle;
const none = { yaw: 0, roll: 0, hip: 0, hipX: 0, hipZ: 0, spY: 0, spZ: 0, hdY: 0, hdZ: 0, bX: 0 };
/** Down for it: the hips sink, the arms go behind him. */
const GATHER = {
  ...none, bY: -0.13, bZ: -0.03, pitch: 0.2, spX: 0.1, hdX: -0.24, rH: [-0.17, -0.42, -0.2], rP: [-0.8, 0.2, -0.5], lH: [0.17, -0.42, -0.2], lP: [0.8, 0.2, -0.5],
  rF: [-0.12, ANK + 0.44, 0.16], lF: [0.12, ANK + 0.2, -0.06], rK: [-0.14, 0.2, 1], lK: [0.14, 0.1, 1], rFy: -0.12, lFy: 0.12, flat: 0.3,
};
/** Up, on one line: the right fist first, the left at his side, his legs after him. */
const SPEAR = {
  ...none, yaw: 0.16, spY: 0.14, spZ: 0.12, hdY: -0.2, bY: 0.09, bZ: 0.04, pitch: 0.16, spX: -0.14, hdX: -0.36, rH: [0.0, 0.545, 0.08], rP: [-0.9, 0, -0.3], lH: [0.13, -0.5, -0.1], lP: [0.8, 0, -0.5],
  rF: [-0.08, ANK + 0.05, -0.32], lF: [0.09, ANK, -0.42], rK: [-0.1, 0, 1], lK: [0.1, 0, 1], rFy: -0.06, lFy: 0.06, flat: 0,
};
/** Over the top: the fist behind his ear, the other hand on the man below him, one knee up. */
const COCK = {
  ...none, yaw: -0.42, hip: -0.12, spY: -0.34, spZ: -0.06, hdY: 0.62, bY: -0.04, bZ: 0, pitch: 0.16, spX: -0.06, hdX: 0.42, rH: [-0.24, 0.24, -0.16], rP: [-0.7, -0.1, -0.7], lH: [-0.04, -0.12, 0.5], lP: [0.7, -0.6, 0.1],
  rF: [-0.13, ANK + 0.14, -0.4], lF: [0.13, ANK + 0.46, 0.18], rK: [-0.2, 0.1, 1], lK: [0.24, 0.2, 1], rFy: -0.2, lFy: 0.1, flat: 0.1,
};
/** Down on it: head and fist first, the leg he trails in one line with them. */
const DIVE = {
  ...none, yaw: 0.05, hip: 0.05, spY: -0.02, hdY: 0.06, bY: -0.04, bZ: 0.08, pitch: 0.92, spX: 0.12, hdX: -0.42, rH: [-0.02, 0.16, 0.4], rP: [-0.7, -0.5, -0.2], lH: [0.24, -0.34, -0.12], lP: [0.7, 0.1, -0.7],
  rF: [-0.12, ANK + 0.4, -0.58], lF: [0.13, ANK + 0.44, 0.06], rK: [-0.2, -0.2, 1], lK: [0.2, 0.1, 1], rFy: -0.1, lFy: 0.06, flat: 0.1,
};
/** The three points: the left foot, the right knee, the right fist; the left arm flung back by the stop. */
const DOWN3 = {
  ...none, yaw: 0.14, hip: 0.06, spY: 0.2, spZ: 0.16, hdY: -0.24, hdZ: -0.06, bX: -0.01, bY: -0.52, bZ: 0.02, pitch: 0.72, spX: 0.34, hdX: -0.12, rH: [-0.03, -0.26, 0.38], rP: [-0.9, 0.1, 0.1], lH: [0.4, 0.02, -0.22], lP: [0.4, 0.5, -0.7],
  rF: [-0.15, ANK + 0.13, -0.4], lF: [0.17, ANK, 0.36], rK: [-0.14, -0.7, 0.7], lK: [0.26, 0.1, 1], rFy: -0.06, lFy: 0.2, flat: 1,
};

/** `secs`: how long a move's recovery is in a phase. */
export const dive = (HOME, secs) => ({
  beats: {
    0: () => [
      [0.06, { ...GATHER, bY: -0.08 }],
      [0.13, GATHER],
      [0.21, { ...SPEAR, bY: 0.06, rH: [-0.1, 0.2, 0.36], rF: [-0.1, ANK + 0.14, -0.14], lF: [0.1, ANK + 0.04, -0.3] }],
      [0.3, SPEAR],
      [0.42, { ...SPEAR, hdX: -0.1, spX: -0.16 }],
      [0.58, { ...COCK, yaw: -0.34, rH: [-0.26, 0.3, -0.08] }],
      [0.74, { ...COCK, yaw: -0.46, spY: -0.38, hdX: 0.5, pitch: 0.22 }],
      [0.87, { ...DIVE, rH: [-0.2, 0.26, -0.06], rP: [-0.7, -0.1, -0.7], pitch: 0.8, yaw: -0.24, spY: -0.2, hdY: 0.36 }],
      [0.95, { ...DIVE, bY: -0.12, rF: [-0.13, ANK + 0.34, -0.5], lF: [0.15, ANK + 0.2, 0.26] }],
      [1, { ...DOWN3, bY: -0.42, pitch: 0.7, hdX: -0.05, rH: [-0.02, -0.24, 0.48], lH: [0.34, 0.1, -0.16], e: 'i' }],
      [1.12, { ...DOWN3, bY: -0.55, pitch: 0.78, hdX: 0.08 }],
      [1.45, { ...DOWN3, hdX: 0 }],
      [2, { ...DOWN3, hdX: -0.34, lH: [0.36, -0.12, -0.1] }],
    ],
  },
  // (the brain has him down here for most of a second: the fight is his to be hit then. The way up is the last half second of it in every
  // phase, his knee off the street first: a share of the time, it was a quarter of a second in the third, and he shot up)
  recovery: (old, m, phase) => {
    const T = secs(m, phase), up = Math.max(0.12, T - 0.52), r = (s) => Math.min(0.97, (up + s) / T);
    return [
      [r(-0.3 * up), { ...DOWN3, hdX: -0.62, lH: [0.3, -0.24, 0.06], lP: [0.8, 0.1, -0.5] }],
      [r(0), { ...DOWN3, bY: -0.51, pitch: 0.68, hdX: -0.66, lH: [0.22, -0.3, 0.12], lP: [0.8, 0, -0.5] }],
      [r(0.13), { ...DOWN3, bY: -0.44, bZ: 0.08, pitch: 0.56, spX: 0.28, spZ: 0.1, hdX: -0.52, rH: [-0.06, -0.36, 0.32], rP: [-0.9, 0, -0.2], lH: [0.16, -0.36, 0.18], lP: [0.8, -0.1, -0.5], rF: [-0.14, ANK + 0.15, -0.36], rK: [-0.15, -0.2, 1] }],
      [r(0.27), { ...DOWN3, yaw: 0.06, spY: 0.08, bY: -0.31, bZ: 0.13, pitch: 0.36, spX: 0.18, spZ: 0.04, hdX: -0.3, rH: [-0.1, -0.41, 0.18], rP: [-0.9, 0, -0.4], lH: [0.13, -0.4, 0.16], lP: [0.8, -0.1, -0.5], rF: [-0.14, ANK + 0.15, -0.24], rK: [-0.16, 0.1, 1], lK: [0.28, 0.05, 1] }],
      [r(0.4), { ...HOME, yaw: 0, bY: -0.15, bZ: 0.17, pitch: 0.14, spX: 0.06, hdX: -0.1, rH: [-0.13, -0.42, 0.06], lH: [0.13, -0.42, 0.1], rF: [-0.13, ANK + 0.1, -0.02], lF: [0.16, ANK, 0.34], rK: [-0.16, 0, 1], lK: [0.3, 0, 1] }],
      [1, { ...HOME, bY: 0, bZ: 0.2, rF: [-0.13, ANK, 0.16], lF: [0.15, ANK, 0.3] }],
    ];
  },
});
