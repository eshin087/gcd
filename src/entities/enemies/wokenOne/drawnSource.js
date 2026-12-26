import { DIM } from '../../player/heroDims.js';
import { contactOf } from '../duelist/drawnParts.js';
import { TUNING } from './tuning.js';
import { ANK, curve, gripAt, handAt, strike } from './drawnFlight.js';
import { TALL, raised } from './drawnStand.js';
import { aimed, own, since } from './drawnMoves.js';

// THE SOURCE'S MOVES AS HE IS DRAWN (phase 3; `?anatomy=poses`, ADR-boss-anatomy): the palms that throw, the held hand, his flight, the
// Dive Within. Each is a list of poses by the clock, as in drawnMoves.js; where he throws, the palm is where the fight has it.

const Z = TUNING.scale;
/** The elbow of a palm that pushes: under it, so that its fingers point up. */
const PALM = { rP: [-0.7, -0.75, -0.2], lP: [0.7, -0.75, -0.2] };
/** The left hand of a push: open, pressed down by his hip. */
const PRESS = { lH: [0.1, -0.39, 0.13], lP: [0.6, -0.1, -0.8] };
const LONG = { rF: [-0.18, -0.3], lF: [0.17, 0.46], rFy: -0.55, lFy: 0.06, rK: [-0.24, 0, 1], lK: [0.18, 0, 1], flat: 0.95 };

// ================================================================ the palms that throw
/** A push with the right palm to where the fight has it: the hips come round on to the front leg, the hand last. */
const push = (at, o = {}) => ({ ...strike({ yaw: 0.16, hip: 0.12, spY: 0.3, pitch: 0.1, spX: 0.03, roll: 0, spZ: 0, bY: -0.14, bX: 0.02, rP: PALM.rP, ...LONG, ...o }, -1, raised(handAt(at, -1), TALL), 0.505), ...PRESS });

// ================================================================ off the floor
const up1 = [[0, 0], [0.655, 0], [0.736, 1.0], [0.886, 3.65], [1.0, 4.68], [1.16, 5.08], [1.45, 5.16], [1.764, 5.2]];
/** How high he is through the whole move (m over the floor, s from its start), by the ending it has. */
const FLIGHT = {
  fist: curve([...up1, [2.2, 5.45], [2.5, 5.58], [2.62, 4.75], [2.76, 2.2], [2.86, 0, 'l'], [9, 0, 'l']].map(([t, y, e]) => [t, [y], e])),
  pass: curve([...up1, [2.1, 5.32], [2.36, 5.2], [2.5, 3.6], [2.6, 1.6], [2.664, 0.98], [2.75, 0.86], [2.9, 0.88], [2.99, 0.0, 'i'], [9, 0]].map(([t, y, e]) => [t, [y], e])),
};
/** Before the Low Pass he draws back along its line (m), and is on his way as it begins. */
const drawnBack = curve([[2.3, [0]], [2.48, [0.5]], [2.58, [0.36]], [2.664, [0], 'l'], [9, [0], 'l']]);
const ending = (beats) => (beats[beats.length - 1].def.pass ? FLIGHT.pass : FLIGHT.fist);
/** Hanging in the air: his toes down, one knee a little ahead of the other, the hands open and low, his eyes down on the hero. */
const HOVER = { yaw: -0.04, hip: 0, spY: 0, roll: 0, spZ: 0, hipX: 0, pitch: 0.03, spX: 0.05, bX: 0, bY: 0, bZ: 0, hdX: 0.4, hdY: 0.03, rH: [-0.2, -0.41, 0.08], rP: [-0.5, -0.4, -0.8], lH: [0.2, -0.43, 0.03], lP: [0.5, -0.4, -0.8], R: [0.04, 0.05, 0.2], L: [0.32, 0.07, 0.66], flat: 0.12 };

export const SOURCE_D = {
  /** Pushing Hands: a step into the long stance and the palm; he draws it back round over the rear leg and pushes again. */
  pushingHands: [
    (I, old, b) => {
      const t = (x) => x - (b.W + b.H), K = push(contactOf(old)[1]);
      return own(I, b, [
        [t(0.12), { yaw: -0.18, hip: -0.06, spY: -0.14, pitch: 0.05, spX: 0.02, roll: 0, spZ: 0, bY: -0.075, bX: -0.02, bZ: 0.0, rH: [-0.12, -0.25, 0.24], rP: [-0.6, -0.6, -0.5], lH: [0.08, -0.26, 0.28], lP: [0.6, -0.5, -0.6], lF: [0.17, ANK + 0.045, 0.28], rFy: -0.55, flat: 0.9 }],
        [t(0.27), { yaw: -0.3, hip: -0.14, spY: -0.26, pitch: 0.03, spX: 0.02, bY: -0.125, bX: -0.03, bZ: K.bZ - 0.2, rH: [-0.04, -0.23, 0.04], rP: [-0.35, -0.62, -0.7], ...PRESS, ...LONG }],
        [t(0.43), { yaw: -0.33, hip: -0.15, spY: -0.29, bY: -0.135, bZ: K.bZ - 0.21, rH: [-0.03, -0.21, 0.02], rP: [-0.35, -0.62, -0.7], ...PRESS, ...LONG }],
        [0, { e: 'l', ...K }],
        [0.055, { e: 'l', ...K, bZ: K.bZ + 0.012 }],
      ], { turns: 0 });
    },
    (I, old, b, beats) => {
      const K = push(contactOf(old)[1]);
      return own(I, b, [
        [-0.36, { yaw: 0.04, hip: 0.04, spY: 0.1, pitch: 0.06, bY: -0.12, bZ: K.bZ - 0.09, rH: [-0.14, 0.05, 0.36], rP: [-0.75, -0.65, -0.2], ...PRESS, ...LONG }],
        [-0.24, { yaw: -0.24, hip: -0.12, spY: -0.22, pitch: 0.03, spX: 0.02, bY: -0.12, bX: -0.03, bZ: K.bZ - 0.21, rH: [-0.16, 0.0, 0.14], rP: [-0.6, -0.65, -0.5], ...PRESS, ...LONG }],
        [-0.12, { yaw: -0.33, hip: -0.15, spY: -0.29, bY: -0.14, bZ: K.bZ - 0.21, rH: [-0.05, -0.17, 0.04], rP: [-0.35, -0.62, -0.7], ...PRESS, ...LONG }],
        [0, { e: 'l', ...K }],
        [0.055, { e: 'l', ...K, bZ: K.bZ + 0.012 }],
        [0.2, { ...K, yaw: 0.1, hip: 0.08, spY: 0.2, pitch: 0.07, bY: -0.1, bZ: K.bZ - 0.03, rH: [-0.03, -0.12, 0.42], rP: PALM.rP }],
      ], { from: since(I, b, beats), turns: 0 });
    },
  ],

  /** Return to Sender: his arms go out and up under what hangs there, he draws them in to his shoulders and sends it all with both
   *  palms and a step. */
  sentBack: [(I, old, b) => {
    const t = (x) => x - (b.W + b.H), K = aimed({ yaw: 0, hip: 0, spY: 0, pitch: 0.11, spX: 0.03, roll: 0, spZ: 0, bY: -0.1, bX: 0, ...LONG }, contactOf(old)[1], { reach: 0.49 });
    return own(I, b, [
      [t(0.14), { yaw: -0.05, hip: 0, spY: 0, pitch: 0.06, spX: 0.06, roll: 0, spZ: 0, bY: -0.09, bX: 0, bZ: 0, rH: [-0.22, -0.38, 0.14], rP: [-0.4, -0.3, -0.9], lH: [0.22, -0.38, 0.12], lP: [0.4, -0.3, -0.9], flat: 0.95 }],
      [t(0.34), { yaw: -0.04, pitch: -0.05, spX: -0.07, bY: -0.045, bZ: -0.05, rH: [-0.4, 0.1, 0.18], rP: [-0.5, -0.85, 0.0], lH: [0.4, 0.13, 0.16], lP: [0.5, -0.85, 0.0], rF: LONG.rF, rFy: -0.55 }],
      [t(0.5), { yaw: -0.03, pitch: 0.0, spX: -0.05, bY: -0.1, bZ: -0.09, rH: [-0.2, 0.06, 0.16], rP: [-0.55, -0.8, -0.25], lH: [0.2, 0.08, 0.15], lP: [0.55, -0.8, -0.25], rF: LONG.rF, lF: [0.17, ANK + 0.05, 0.3] }],
      [t(0.68), { yaw: -0.02, pitch: 0.02, spX: -0.03, bY: -0.13, bZ: K.bZ - 0.16, rH: [-0.08, -0.03, 0.1], rP: [-0.5, -0.8, -0.4], lH: [0.08, -0.03, 0.1], lP: [0.5, -0.8, -0.4], ...LONG }],
      [0, { e: 'l', ...K }],
      [0.07, { e: 'l', ...K, bZ: K.bZ + 0.015 }],
      [0.24, { ...K, pitch: 0.07, bY: -0.08, rH: [K.rH[0], K.rH[1] - 0.1, K.rH[2] * 0.85], lH: [K.lH[0], K.lH[1] - 0.13, K.lH[2] * 0.82] }],
    ], { turns: 0 });
  }],

  /** Unwriting: the palms turned up low before him and lifted, the right one ahead (the stones come out of the pillars with them); a push
   *  of the right hand for the first of them and of the left for the next, and each sinks after it. */
  unwriting: [(I, old, b) => {
    const t = (x) => x - (b.W + b.H), K = aimed({ yaw: -0.05, hip: -0.02, spY: 0, pitch: -0.03, spX: -0.05, roll: 0, spZ: 0, bY: -0.035, bX: 0, bZ: -0.02 }, contactOf(old)[1]);
    const held = (k, r = 0, l = 0) => ({ ...k, rH: raised(K.rH, r), lH: raised(K.lH, l), rP: PALM.rP, lP: PALM.lP });
    return own(I, b, [
      [t(0.13), { yaw: -0.1, hip: 0, spY: 0, pitch: 0.06, spX: 0.06, roll: 0, spZ: 0, bY: -0.07, bX: 0, bZ: 0, rH: [-0.1, -0.32, 0.26], rP: [-0.5, -0.4, -0.8], lH: [0.12, -0.38, 0.16], lP: [0.5, -0.3, -0.8], flat: 0.95 }],
      [t(0.33), { yaw: -0.12, pitch: 0.07, spX: 0.09, bY: -0.1, bZ: 0.015, rH: [-0.1, -0.22, 0.35], rP: [-0.5, -0.8, -0.3], lH: [0.13, -0.28, 0.3], lP: [0.5, -0.8, -0.3] }],
      [t(0.52), { yaw: -0.08, pitch: 0.02, spX: 0.0, bY: -0.07, rH: [K.rH[0], K.rH[1] - 0.05, K.rH[2]], rP: PALM.rP, lH: [0.16, -0.12, 0.36], lP: PALM.lP }],
      [0, { e: 'l', ...K }],
      [0.35, { ...held({ spX: -0.06, pitch: -0.035, bY: -0.03 }, 0.012, 0.02) }],
      [0.6, { ...held({ yaw: -0.14, spY: -0.06, spX: -0.04, pitch: -0.02, bY: -0.04 }, 0.01, 0.0), rH: [K.rH[0] + 0.03, K.rH[1] + 0.02, K.rH[2] - 0.12] }],
      [0.72, { ...held({ yaw: 0.02, spY: 0.1, spX: 0.02, pitch: 0.03, bY: -0.055 }), rH: [-0.08, 0.02, 0.5] }],
      [0.98, { ...held({ yaw: -0.02, spY: 0.0, spX: -0.02, pitch: 0.0, bY: -0.04 }, 0, 0.0), rH: [-0.12, -0.2, 0.36], rP: [-0.5, -0.7, -0.5] }],
      [1.14, { yaw: 0.04, spY: 0.08, spX: -0.02, pitch: 0.0, bY: -0.04, rH: [-0.13, -0.3, 0.26], rP: [-0.4, -0.6, -0.7], lH: [K.lH[0] - 0.03, K.lH[1] - 0.02, K.lH[2] - 0.12], lP: PALM.lP }],
      [1.25, { yaw: -0.1, spY: -0.1, spX: 0.02, pitch: 0.03, bY: -0.05, rH: [-0.12, -0.34, 0.22], rP: [-0.4, -0.6, -0.7], lH: [0.08, -0.02, 0.49], lP: PALM.lP }],
      [1.42, { yaw: -0.08, spY: 0, spX: 0, pitch: 0.0, bY: -0.035, rH: I.G.rH, rP: I.G.rP, lH: [0.12, -0.28, 0.28], lP: [0.4, -0.5, -0.8] }],
    ], { turns: 0 });
  }],

  /** The Still Hand: the palm comes up along his middle, and stays; he breathes, nothing else. */
  stillHand: [(I, old, b) => {
    const t = (x) => x - (b.W + b.H), side = { lH: [0.13, -0.42, 0.08], lP: [0.4, -0.3, -1] }, S = { rF: [-0.17, -0.19], lF: [0.17, 0.23], rFy: -0.4, lFy: 0.2, rK: [-0.25, 0, 1], lK: [0.25, 0, 1], flat: 0.95 };
    const K = { yaw: -0.18, hip: -0.05, spY: 0, pitch: -0.03, spX: -0.02, roll: 0, spZ: 0, bY: -0.065, bX: 0, bZ: -0.03, rH: [0.04, 0.1, 0.49], rP: [-0.6, -0.8, -0.2], ...side, ...S };
    return own(I, b, [
      [t(0.13), { ...K, pitch: 0.02, spX: 0.03, bY: -0.075, bZ: 0, rH: [-0.05, -0.26, 0.26], rP: [-0.6, -0.6, -0.5] }],
      [t(0.27), { ...K, pitch: -0.01, spX: 0, rH: [0.02, 0.02, 0.4] }],
      [t(0.38), { ...K }],
      [-0.02, { ...K, spX: -0.04, bY: -0.058, rH: [0.04, 0.095, 0.497] }],
      [0.03, { ...K, spX: -0.04, bY: -0.058, rH: [0.04, 0.095, 0.497] }],
    ], { turns: 0 });
  }],

  /** Leaving the Floor: he sinks between his knees, and the floor drops away from under his toes; he hangs and looks down at the hero.
   *  Then the fist, or the pass. */
  leaveFloor: [
    (I, old, b, beats) => {
      const t = (x) => x - b.impact, H = ending(beats), S = { rF: [-0.18, -0.08], lF: [0.18, 0.1], rFy: -0.42, lFy: 0.3, rK: [-0.4, 0, 0.95], lK: [0.4, 0, 0.95] };
      const base = { yaw: -0.04, hip: 0, spY: 0, roll: 0, spZ: 0, hipX: 0, bX: 0, bZ: 0 };
      return own(I, b, [
        [t(0.15), { ...base, pitch: -0.02, spX: -0.05, bY: -0.02, hdX: -0.02, hdY: 0.04, rH: [-0.2, -0.3, 0.24], rP: [-0.6, -0.5, -0.6], lH: [0.2, -0.32, 0.2], lP: [0.6, -0.5, -0.6], ...S, flat: 0.95 }],
        [t(0.38), { ...base, pitch: 0.2, spX: 0.08, bY: -0.22, bZ: -0.02, hdX: -0.16, rH: [-0.2, -0.42, -0.08], rP: [-0.5, -0.2, -0.9], lH: [0.2, -0.42, -0.08], lP: [0.5, -0.2, -0.9], ...S, flat: 0.95 }],
        [t(0.56), { ...base, pitch: 0.36, spX: 0.16, bY: -0.37, bZ: -0.04, hdX: -0.34, rH: [-0.24, -0.3, -0.3], rP: [-0.5, 0.1, -0.9], lH: [0.24, -0.3, -0.3], lP: [0.5, 0.1, -0.9], ...S, flat: 0.9 }],
        [t(0.61), { ...base, pitch: 0.2, spX: 0.08, bY: -0.22, bZ: -0.02, hdX: -0.22, rH: [-0.2, -0.42, -0.12], rP: [-0.5, 0, -0.9], lH: [0.2, -0.42, -0.12], lP: [0.5, 0, -0.9], rF: [-0.18, ANK + 0.02, -0.07], lF: [0.18, ANK + 0.02, 0.1], flat: 0.75 }],
        [t(0.655), { ...base, pitch: 0.04, spX: -0.02, bY: 0.05, bZ: 0.0, hdX: -0.1, rH: [-0.17, -0.47, 0.05], rP: [-0.6, -0.2, -0.8], lH: [0.17, -0.47, 0.05], lP: [0.6, -0.2, -0.8], rF: [-0.16, ANK + 0.1, -0.06], lF: [0.16, ANK + 0.1, 0.07], flat: 0.35 }],
        [0, { ...base, pitch: -0.03, spX: -0.08, bY: 0.02, hdX: 0.0, rH: [-0.27, -0.42, 0.0], rP: [-0.6, -0.1, -0.8], lH: [0.27, -0.42, 0.0], lP: [0.6, -0.1, -0.8], R: [-0.08, 0.05, 0.16], L: [0.02, 0.04, 0.12], flat: 0.05 }],
        [t(0.86), { ...base, pitch: -0.01, spX: -0.06, bY: 0.0, hdX: 0.12, rH: [-0.24, -0.45, -0.02], lH: [0.24, -0.45, -0.02], R: [-0.1, 0.04, 0.1], L: [0.02, 0.04, 0.08], flat: 0.02 }],
      ], { flights: (s) => H(s + b.impact)[0], turns: null });
    },
    (I, old, b, beats) => {
      const t = (x) => x - b.impact, H = ending(beats);
      return own(I, b, [
        [t(0.95), { ...HOVER, pitch: 0.0, spX: -0.02, hdX: 0.22, rH: [-0.25, -0.44, 0.0], lH: [0.25, -0.44, 0.0], R: [-0.08, 0.04, 0.14], L: [0.05, 0.05, 0.2] }],
        [t(1.14), { ...HOVER, pitch: 0.04, spX: 0.06, bY: 0.0, rH: [-0.33, -0.33, 0.12], lH: [0.34, -0.35, 0.06], R: [0.16, 0.06, 0.42], L: [0.5, 0.08, 0.98], flat: 0.15 }],
        [t(1.42), { ...HOVER }],
        [t(1.6), { ...HOVER, spX: 0.02, bY: 0.012, rH: [-0.22, -0.4, 0.09], lH: [0.22, -0.42, 0.04], R: [0.03, 0.05, 0.17], L: [0.29, 0.07, 0.6] }],
        [t(1.76), { ...HOVER, spX: 0.04, rH: [-0.2, -0.41, 0.09], lH: [0.2, -0.43, 0.04] }],
      ], { from: since(I, b, beats), flights: (s) => H(s + b.impact)[0], turns: null });
    },
    (I, old, b, beats) => (b.def.pass ? lowPass : fallingFist)(I, old, b, beats),
  ],

  /** The Dive Within: his arms open low and round, and what they gather is held before his chest, one palm over the other, as he sinks
   *  back over the rear leg and closes on it; then all of him goes, flat over the floor off that leg, and lands behind the palm. */
  diveWithin: [(I, old, b) => {
    const t = (x) => x - (b.W + b.H), go = -(1 - b.def.cock) * b.W, one = { roll: 0, spZ: 0, hipX: 0, hipZ: 0 };
    // (both feet stand until he springs, and the front one is down with the palm: footwork.js `rush`)
    const low = { rF: [-0.19, -0.44], lF: [0.17, 0.28], rFy: -0.65, lFy: 0.08, rK: [-0.35, 0, 1], lK: [0.22, 0, 1], flat: 0.95 };
    const land = { lF: [0.15, 0.52], lFy: 0.04, lK: [0.16, 0, 1], rF: [-0.16, ANK + 0.03, -0.54], rFy: -0.35, rK: [-0.2, -0.2, 1], flat: 0.75 };
    const K = strike({ ...one, yaw: 0.14, hip: 0.16, spY: 0.34, pitch: 0.54, spX: 0.05, bY: -0.33, bX: 0.02, rP: PALM.rP, ...land }, -1, handAt(contactOf(old)[1], -1), 0.5);
    const back = { lH: [0.14, -0.36, -0.12], lP: [0.6, 0.1, -0.9] };
    return own(I, b, [
      [t(0.13), { ...one, yaw: -0.16, hip: -0.05, spY: -0.04, pitch: 0.06, spX: 0.04, bY: -0.07, bX: 0.02, bZ: 0.0, rH: [-0.2, -0.36, 0.16], rP: [-0.5, -0.3, -0.8], lH: [0.2, -0.38, 0.12], lP: [0.5, -0.3, -0.8], rF: [-0.18, ANK + 0.05, -0.24], rFy: -0.5, lF: low.lF, lFy: 0.08 }],
      [t(0.32), { ...one, yaw: -0.18, hip: -0.06, spY: -0.04, pitch: 0.0, spX: -0.05, bY: -0.12, bX: -0.01, bZ: -0.14, rH: [-0.42, -0.14, 0.1], rP: [-0.4, -0.85, -0.2], lH: [0.42, -0.14, 0.1], lP: [0.4, -0.85, -0.2], ...low }],
      [t(0.6), { ...one, yaw: -0.18, hip: -0.06, spY: -0.04, pitch: 0.02, spX: -0.02, bY: -0.16, bX: -0.02, bZ: -0.18, rH: [-0.26, 0.08, 0.34], rP: [-0.8, -0.6, 0], lH: [0.28, -0.1, 0.34], lP: [0.8, -0.6, 0], ...low }],
      [t(0.9), { ...one, yaw: -0.22, hip: -0.08, spY: -0.08, pitch: 0.1, spX: 0.1, bY: -0.21, bX: -0.02, bZ: -0.22, rH: [0.03, -0.02, 0.25], rP: [-0.9, -0.2, -0.3], lH: [-0.02, -0.22, 0.24], lP: [0.8, -0.6, -0.3], ...low }],
      [t(1.187), { ...one, yaw: -0.27, hip: -0.12, spY: -0.14, pitch: 0.18, spX: 0.2, bY: -0.27, bX: -0.02, bZ: -0.25, rH: [0.05, -0.08, 0.2], rP: [-0.9, -0.2, -0.4], lH: [-0.03, -0.24, 0.2], lP: [0.8, -0.6, -0.4], ...low }],
      [go, { ...one, yaw: -0.3, hip: -0.13, spY: -0.17, pitch: 0.24, spX: 0.24, bY: -0.29, bX: -0.02, bZ: -0.24, rH: [0.05, -0.1, 0.18], rP: [-0.9, -0.2, -0.5], lH: [-0.03, -0.24, 0.18], lP: [0.8, -0.6, -0.5], ...low }],
      [-0.12, { ...one, yaw: -0.16, hip: -0.02, spY: -0.1, pitch: 0.5, spX: 0.16, bY: -0.27, bX: 0.0, bZ: -0.02, rH: [0.02, -0.1, 0.18], rP: [-0.7, -0.4, -0.6], lH: [0.02, -0.22, 0.2], lP: [0.8, -0.4, -0.5] }],
      [-0.05, { ...one, yaw: 0.02, hip: 0.1, spY: 0.12, pitch: 0.58, spX: 0.08, bY: -0.29, bZ: K.bZ - 0.05, rH: [-0.02, -0.06, 0.32], rP: PALM.rP, lH: [0.08, -0.32, 0.08], lP: [0.7, 0, -0.8] }],
      [0, { e: 'l', ...K, ...back }],
      [0.055, { e: 'l', ...K, bZ: K.bZ + 0.02, bY: K.bY - 0.02, ...back }],
      [0.2, { ...K, ...back, pitch: 0.5, bY: -0.35, bZ: K.bZ + 0.03, rH: [K.rH[0], K.rH[1] - 0.05, K.rH[2] - 0.03] }],
      [0.42, { ...K, yaw: 0.02, hip: 0.06, spY: 0.12, pitch: 0.26, spX: 0.1, bY: -0.2, bZ: K.bZ + 0.08, rH: [-0.06, -0.3, 0.3], rP: [-0.6, -0.6, -0.5], lH: [0.14, -0.42, 0.02], rF: [-0.17, ANK + 0.07, -0.3], rFy: -0.35, rK: [-0.22, 0, 1], flat: 0.8 }],
      [0.6, { ...one, yaw: -0.08, hip: 0, spY: 0, pitch: 0.1, spX: 0.05, bY: -0.09, bX: 0, bZ: 0.14, rH: [-0.1, -0.32, 0.28], rP: [-0.5, -0.5, -0.7], lH: [0.13, -0.44, 0.05], lP: [0.5, -0.3, -0.8], rF: [-0.17, 0.06], rFy: -0.4, lF: [0.15, 0.4], flat: 0.95 }],
    ], { turns: 0 });
  }],
};

/** The Falling Fist: the fist back by his ear and the other hand on the hero; over he goes, the fist behind his shoulder and his legs
 *  after him, one line; they come through under him, and knee, foot and fist are down together. He comes up from his knees. */
function fallingFist(I, old, b, beats) {
  const t = (x) => x - b.impact, H = ending(beats);
  const cocked = { rH: [-0.12, 0.09, -0.09], rP: [-0.6, 0.25, -0.9] }, aim = { lH: [-0.02, 0.05, 0.5], lP: [0.7, -0.7, 0] };
  const down = { yaw: 0.02, hip: 0.0, roll: 0.08, hipX: 0, bX: 0, lF: [0.2, 0.4], lFy: 0.25, lK: [0.3, 0.1, 1], rF: [-0.17, ANK + 0.07, -0.36], rFy: -0.1, rK: [-0.12, -0.8, 0.5], flat: 0.7 };
  const land = (o) => { const k = { ...down, pitch: 0.78, spX: 0.42, spY: 0.34, spZ: 0.12, bY: -0.47, bZ: 0.02, hdX: -0.85, hdY: -0.2, ...o }; return { ...k, rH: gripAt(k, -1, [-0.05, 0.075, 0.5]), rP: [-0.7, -0.2, -0.4] }; };
  return own(I, b, [
    [t(1.9), { ...HOVER, spX: 0.0, hdX: 0.36, spY: -0.08, rH: [-0.26, -0.2, 0.08], rP: [-0.7, -0.4, -0.6], lH: [0.12, -0.26, 0.28], lP: [0.7, -0.6, -0.3], R: [0.1, 0.06, 0.4], L: [0.42, 0.08, 0.8] }],
    [t(2.15), { ...HOVER, yaw: -0.22, hip: -0.1, spY: -0.34, pitch: 0.0, spX: -0.1, hdX: 0.42, hdY: 0.5, ...cocked, ...aim, R: [0.05, 0.1, 0.85], L: [0.75, 0.1, 1.3], flat: 0.15 }],
    [t(2.4), { ...HOVER, yaw: -0.22, hip: -0.1, spY: -0.36, pitch: 0.24, spX: -0.12, hdX: 0.25, hdY: 0.5, ...cocked, ...aim, R: [-0.05, 0.1, 1.0], L: [0.55, 0.1, 1.2], flat: 0.15 }],
    [t(2.54), { yaw: -0.2, hip: -0.08, spY: -0.34, roll: 0, spZ: 0, pitch: 0.95, spX: -0.1, bX: 0, bY: 0, bZ: 0, hdX: -0.45, hdY: 0.35, ...cocked, ...aim, R: [-0.2, 0.08, 0.6], L: [0.1, 0.08, 0.55], flat: 0.08 }],
    [t(2.66), { yaw: -0.16, hip: -0.04, spY: -0.3, pitch: 1.32, spX: -0.12, bY: 0.02, hdX: -0.75, hdY: 0.3, ...cocked, lH: [0.1, 0.14, 0.42], lP: [0.7, -0.6, 0.1], R: [-0.1, 0.06, 0.3], L: [0.05, 0.05, 0.25], flat: 0.05 }],
    [t(2.77), { yaw: -0.12, hip: 0, spY: -0.24, pitch: 1.12, spX: 0.1, bY: -0.12, bZ: -0.02, hdX: -0.8, hdY: 0.2, ...cocked, lH: [0.3, -0.1, 0.16], lP: [0.7, -0.4, -0.5], R: [0.35, 0.08, 1.35], L: [1.3, 0.12, 1.55], flat: 0.4 }],
    // (the fist goes last of all: he is all but down)
    [-0.036, { yaw: -0.06, spY: -0.06, pitch: 1.02, spX: 0.22, bY: -0.25, bZ: -0.01, hdY: 0.1, rH: [-0.15, 0.08, 0.02], rP: [-0.8, 0.1, -0.5], lH: [0.32, -0.14, -0.04], lP: [0.7, -0.1, -0.7] }],
    [0, { e: 'l', ...land(), lH: [0.3, -0.14, -0.34], lP: [0.6, 0.2, -0.8] }],
    [0.06, { e: 'o', ...land({ bY: -0.5, pitch: 0.84, spX: 0.46 }), lH: [0.32, -0.08, -0.36], lP: [0.6, 0.2, -0.8] }],
    [0.17, { ...land({ bY: -0.48, pitch: 0.8, spX: 0.44, hdX: -0.8 }), lH: [0.3, -0.14, -0.32], lP: [0.6, 0.2, -0.8] }],
    [0.32, { yaw: 0.0, spY: 0.1, spZ: 0.04, roll: 0.02, pitch: 0.42, spX: 0.26, bY: -0.32, bZ: 0.1, hdX: -0.4, hdY: 0, rH: [-0.08, -0.4, 0.2], rP: [-0.6, -0.2, -0.8], lH: [0.24, -0.36, -0.04], lP: [0.5, -0.1, -0.9], lF: down.lF, rF: [-0.17, ANK + 0.05, -0.3], rK: [-0.15, -0.1, 1], flat: 0.85 }],
    [0.46, { yaw: -0.04, spY: 0, spZ: 0, roll: 0, pitch: 0.14, spX: 0.1, bY: -0.12, bZ: 0.06, hdX: -0.12, rH: [-0.12, -0.4, 0.2], lH: [0.14, -0.44, 0.06], rF: [-0.17, -0.16], rFy: -0.35, rK: [-0.2, 0, 1], flat: 0.95 }],
  ], { from: since(I, b, beats), flights: (s) => H(s + b.impact)[0], turns: null });
}

/** The Low Pass: he draws back and goes over, head first down on to the line, and flat along it behind his fist; then his chest comes
 *  up, his hips drop, he lands on his left foot out ahead of him and all that way goes out of him over it. */
function lowPass(I, old, b, beats) {
  const t = (x) => x - b.impact, H = ending(beats), z = (T) => -drawnBack(T)[0] / Z, one = { roll: 0, hip: 0, spY: 0, spZ: 0, hipX: 0, bX: 0 };
  const line = { rH: [0.06, 0.5, 0.05], rP: [-0.9, 0.1, 0.3], lH: [0.12, -0.49, -0.05], lP: [0.6, 0.1, -0.8], R: [-0.08, 0.03, 0.14], L: [0.02, 0.03, 0.08], flat: 0.02 };
  const stop = { lF: [0.13, 0.5], lFy: 0.12, lK: [0.15, 0.1, 1], rF: [-0.17, -0.2], rFy: -0.6, rK: [-0.35, 0, 0.95] };
  return own(I, b, [
    [t(1.92), { ...HOVER, spX: 0.0, spY: -0.1, rH: [-0.2, -0.2, 0.1], rP: [-0.6, -0.4, -0.8], lH: [0.08, -0.2, 0.32], lP: [0.7, -0.6, -0.3], R: [0.12, 0.06, 0.5], L: [0.45, 0.08, 0.85] }],
    [t(2.14), { ...HOVER, ...one, yaw: -0.2, spY: -0.24, pitch: -0.12, spX: -0.06, hdX: 0.5, hdY: 0.36, bZ: 0, rH: [-0.1, -0.16, 0.02], rP: [-0.5, -0.4, -0.9], lH: [0.02, 0.0, 0.46], lP: [0.7, -0.7, 0], R: [0.35, 0.08, 1.15], L: [0.8, 0.1, 1.35], flat: 0.15 }],
    [t(2.34), { ...one, yaw: -0.16, spY: -0.2, pitch: 0.35, spX: 0.0, hdX: 0.3, hdY: 0.3, bY: 0, bZ: z(2.34), rH: [-0.1, -0.12, 0.04], rP: [-0.6, -0.3, -0.8], lH: [0.0, 0.08, 0.48], lP: [0.7, -0.7, 0], R: [0.1, 0.06, 0.9], L: [0.5, 0.08, 1.05], flat: 0.1 }],
    [t(2.46), { ...one, yaw: -0.08, spY: -0.1, pitch: 1.35, spX: 0.0, hdX: -0.2, hdY: 0.1, bY: 0, bZ: z(2.46), rH: [0.0, 0.3, 0.26], rP: [-0.8, 0, -0.2], lH: [0.14, -0.2, 0.3], lP: [0.7, -0.5, -0.3], R: [-0.1, 0.05, 0.45], L: [0.05, 0.05, 0.4], flat: 0.05 }],
    [t(2.57), { ...one, yaw: 0, pitch: 2.0, spX: -0.12, hdX: -0.55, hdY: 0, bY: 0, bZ: z(2.57), ...line }],
    [0, { ...one, yaw: 0, pitch: 1.52, spX: -0.12, hdX: -0.95, hdY: 0, bY: 0, bZ: 0, ...line }],
    [t(2.78), { ...one, yaw: 0, pitch: 1.42, spX: -0.08, hdX: -0.95, bY: 0, bZ: 0, ...line }],
    [t(2.9), { ...one, yaw: 0, pitch: 1.34, spX: -0.12, hdX: -0.95, bY: 0, bZ: 0, ...line }],
    [t(2.955), { ...one, pitch: 0.6, spX: -0.1, hdX: -0.5, bY: -0.04, bZ: 0, rH: [-0.3, 0.05, 0.34], rP: [-0.7, -0.5, -0.4], lH: [0.36, -0.16, 0.08], lP: [0.6, -0.4, -0.7], R: [0.25, 0.12, 1.2], L: [1.1, 0.08, 0.95], flat: 0.5 }],
    [t(3.0), { ...one, yaw: -0.1, pitch: -0.06, spX: 0.0, hdX: -0.05, bY: -0.2, bZ: -0.04, rH: [-0.38, 0.02, 0.24], rP: [-0.6, -0.5, -0.6], lH: [0.4, 0.0, 0.14], lP: [0.6, -0.5, -0.6], R: [0.45, 0.2, 1.45], lF: stop.lF, lFy: 0.12, lK: stop.lK, flat: 0.85 }],
    [t(3.05), { ...one, yaw: -0.14, pitch: 0.06, spX: 0.14, hdX: -0.1, bY: -0.31, bZ: 0.0, rH: [-0.36, -0.06, 0.32], lH: [0.36, -0.04, 0.28], ...stop, flat: 0.95 }],
    [t(3.13), { ...one, yaw: -0.14, pitch: 0.26, spX: 0.24, hdX: -0.25, bY: -0.34, bZ: 0.1, rH: [-0.2, -0.3, 0.3], rP: [-0.5, -0.4, -0.8], lH: [0.22, -0.3, 0.24], lP: [0.5, -0.4, -0.8], ...stop }],
    [t(3.24), { ...one, yaw: -0.1, pitch: 0.18, spX: 0.14, hdX: -0.14, bY: -0.22, bZ: 0.12, rH: [-0.15, -0.38, 0.2], rP: [-0.5, -0.4, -0.8], lH: [0.18, -0.4, 0.1], lP: [0.5, -0.3, -0.8], ...stop }],
    [t(3.36), { ...one, yaw: -0.08, pitch: 0.05, spX: 0.04, hdX: 0, bY: -0.07, bZ: 0.06, rH: [-0.13, -0.38, 0.22], lH: [0.13, -0.46, 0.05], rF: [-0.17, -0.02], rFy: -0.4, lF: [0.15, 0.3], flat: 0.95 }],
  ], { from: since(I, b, beats), flights: (s) => H(s + b.impact)[0], turns: null });
}
