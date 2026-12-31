import { createDuelPoses } from '../duelist/poses.js';
import { BEHIND, GUARDS_REF, GEAR2_GUARD_REF } from './poses.js';
import { ANK, flip } from './drawnFlight.js';

// HOW XIN YI STANDS AS HE IS DRAWN (`?anatomy=poses`; ADR-boss-anatomy): his guards, the stances his blows go out of and come home
// to, and what his arms do meanwhile. drawnKeys.js has his blows, drawnMoves.js the moves that are nobody else's.

export const full = (f) => (f.length === 2 ? [f[0], ANK, f[1]] : f);
export const raised = (v, up) => [v[0], v[1] + up, v[2]];
export const HOLD = 0.055; // s: a blow stays on what it has struck
export const TALL = 0.035; // (he stands taller than the body the fight reads: his fist lands this much higher)

// ---------------------------------------------------------------- his guards: tall, his knees over his feet
export const GUARDS_D = Object.freeze([
  Object.freeze({ ...GUARDS_REF[0], bY: -0.03, rK: [-0.16, 0, 1], lK: [0.22, 0, 1] }),
  Object.freeze({ ...GUARDS_REF[1], bY: -0.045, rK: [-0.2, 0, 1], lK: [0.22, 0, 1] }),
  Object.freeze({ ...GUARDS_REF[2], bY: -0.025, rK: [-0.18, 0, 1], lK: [0.2, 0, 1] }),
  Object.freeze({ ...GEAR2_GUARD_REF, bY: -0.05, rK: [-0.2, 0, 1], lK: [0.24, 0, 1] }),
]);
const RUN = [
  { hand: [-0.04, -0.3, 0.1], pole: [-0.8, -0.4, -0.4], blade: [0.2, 0.8], flat: [0, 0, 1] },
  { hand: [-0.06, -0.3, 0.02], pole: [-0.8, -0.3, -0.5], blade: [0.0, 0.6], flat: [0, 0, 1] },
  { hand: [-0.14, -0.42, -0.16], pole: [-0.8, -0.3, -0.5], blade: [-0.6, -0.6], flat: [0, 0, 1] },
  { hand: [-0.04, -0.3, 0.1], pole: [-0.8, -0.4, -0.4], blade: [0.2, 0.8], flat: [0, 0, 1] },
];
/** The pose sets he is drawn with: phase 1, 2, 3 and phase 1's second gear. */
export const SETS_D = GUARDS_D.map((G, i) => createDuelPoses(G, { breath: { k: 1.5, period: i === 3 ? 3.4 : 4 }, run: RUN[i] }));

// ---------------------------------------------------------------- how he stands
export const S0 = { rF: [-0.19, -0.28], lF: [0.19, 0.3], rFy: -0.55, lFy: 0.1, rK: [-0.25, 0, 1], lK: [0.2, 0, 1], flat: 0.95 };
export const S1 = { rF: [-0.18, -0.36], lF: [0.17, 0.44], rFy: -0.5, lFy: 0.08, rK: [-0.22, 0, 1], lK: [0.18, 0, 1], flat: 0.95 }; // (a step into it)
/** The stance he strikes from with his hands: the foot that is in front stays there. */
export const feetOf = (from, S = S0) => (full(from.rF)[2] > full(from.lF)[2] + 0.12 ? flip(S) : S);
export const near = (a, b) => Math.hypot(full(a)[0] - full(b)[0], full(a)[2] - full(b)[2]);
export const LAND = { rF: [-0.17, -0.18], rFy: -0.4, rK: [-0.2, 0, 1], lF: [0.15, 0.14], lFy: 0.12, lK: [0.2, 0, 1], flat: 0.95 };

// ---------------------------------------------------------------- his arms while the legs work (his right side strikes)
export const ARMS = {
  easy: { rH: [-0.1, -0.12, 0.34], rP: [-0.6, -0.8, -0.1], lH: [0.06, -0.06, 0.34], lP: [0.7, -0.8, 0] },
  woundL: { rH: [0.2, -0.14, 0.32], rP: [-0.5, -0.8, 0.2], lH: [0.3, -0.12, -0.1], lP: [0.25, -0.6, -0.8] },
  whipR: { rH: [-0.32, 0.0, 0.26], rP: [-0.7, -0.6, -0.3], lH: [0.1, -0.06, 0.34], lP: [0.7, -0.7, 0.1] },
  drawn: { rH: [0.02, -0.18, 0.28], rP: [-0.8, -0.6, 0], lH: [0.0, -0.14, 0.3], lP: [0.8, -0.6, 0] },
  backR: { rH: [-0.3, -0.26, -0.14], rP: [-0.6, -0.3, -0.8], lH: [0.02, -0.04, 0.34], lP: [0.8, -0.6, 0] },
  swungBack: { rH: [-0.2, -0.4, -0.16], rP: [-0.6, -0.2, -0.8], lH: [0.2, -0.4, -0.16], lP: [0.6, -0.2, -0.8] },
  up: { rH: [-0.14, 0.36, 0.22], rP: [-0.9, -0.1, 0], lH: [0.14, 0.36, 0.22], lP: [0.9, -0.1, 0] },
  wide: { rH: [-0.44, -0.02, 0.08], rP: [-0.4, -0.6, -0.6], lH: [0.44, -0.02, 0.08], lP: [0.4, -0.6, -0.6] },
  low: { rH: [0.24, -0.3, 0.22], rP: [-0.6, -0.4, 0.2], lH: [0.36, -0.22, -0.04], lP: [0.25, -0.5, -0.85] },
  fists: { rH: [0.04, -0.06, 0.28], rP: [-0.7, -0.8, -0.1], lH: [-0.02, 0.0, 0.32], lP: [0.7, -0.8, 0] },
};
/** The free hand of a blow of the right one: before it, at it, after it (by phase; 3: phase 1 with both hands). */
export const FREE = [
  [BEHIND, BEHIND, BEHIND],
  [{ lH: [0.05, -0.2, 0.3], lP: [0.6, -0.6, -0.5] }, { lH: [0.1, -0.32, 0.06], lP: [0.4, -0.3, -0.9] }, { lH: [0.07, -0.26, 0.2], lP: [0.5, -0.5, -0.7] }],
  [{ lH: [0.04, -0.12, 0.34], lP: [0.6, -0.8, -0.2] }, { lH: [0.08, -0.3, 0.1], lP: [0.5, -0.4, -0.8] }, { lH: [0.07, -0.24, 0.24], lP: [0.5, -0.7, -0.5] }],
  [{ lH: [0.0, 0.02, 0.36], lP: [0.6, -0.9, 0] }, { lH: [0.02, -0.06, 0.13], lP: [0.7, -0.6, -0.3] }, { lH: [0.02, 0.0, 0.26], lP: [0.6, -0.9, -0.1] }],
];
