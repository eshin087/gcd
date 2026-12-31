import * as THREE from 'three';
import { P } from '../../player/anim.js';
import { DIM } from '../../player/heroDims.js';
import { wrapAngle } from '../../../core/math.js';
import { DrawnAnimator } from '../duelist/drawnAnim.js';
import { createDuelPoses } from '../duelist/poses.js';
import { X } from '../ascendant/moves.js';
import { GUARD } from './poses.js';
import { pose as K, SEAT } from './drawnKeys.js';
import { installTripo } from './tripo.js';
import { handsOf, HOLDS, follow } from './hands.js';

// THE PAPER SELVES AS THEY ARE DRAWN (`?anatomy=selves`; ADR-boss-anatomy). clones.js books them, moves them, poses them and strikes
// with them, and all of that stays: where a self is, when it lands, the two spheres a cut finds. But its one animator held one pose
// from the puff to the burst: five statues of one man let down on strings. Here each has a second body, for the eye only, as he has
// (duelist/drawnBody.js, of which this is the light half: no body layer, no contact, no reaction; a self is out for a second):
//
//   a blow   a clip of its own on the self's own clock (seconds from its puff), made for the way clones.js carries it: torn out of the
//            air rolled up, opened, the blow, the landing. Its feet stand where they come down (`plant`) while the root still goes on.
//            Several of each and each of them in a mirror: no two in a pack are the same picture
//   a stand  the helpers and the one he has just left: his guard (every other one the other way round), on feet that step
//   seated   the four of his sleep breathe, each in its own time
//
// The step's order is his: off() before the fight's part of the step (clones.js reads its rigs), put() after a self's own pose, wear()
// for a step nobody lived.

const ANK = DIM.ankle, TAU = Math.PI * 2;
const { mirror } = X;
/** What a self's body has of the overhaul, whatever pieces he has. */
const PIECES = Object.freeze({ any: true, body: true, walk: true, stand: true, poses: true, contact: false, trunk: true, arms: true, legs: true, feet: true, react: false, cloth: true, selves: true });
const OPTS = ['armSoft', 'legSoft', 'kickStretch', 'gripMax', 'gripRate', 'elbowAhead', 'neckMax', 'kneeRate'];
const CLOTH = ['coatState', 'coatSide', 'stripState', 'streamState', 'clothRoot', 'clothVel', 'coatPrev', 'coatVel', 'hairState'];
const FEET = [[P.rF, P.rFy], [P.lF, P.lFy]];
const REACH = 0.12; // s: a foot on its way down is held out to the floor this long before it stands

// ---------------------------------------------------------------- the clips
const BREATH = { breath: { k: 1.1, period: 3.4 } };
/** His guard and its mirror. */
const SETS = [createDuelPoses(GUARD, BREATH), createDuelPoses(mirror(GUARD), BREATH)];

// a leaf rolled up: how each of them is torn out of the air
const ROLLED = { bY: -0.26, pitch: 0.72, spX: 0.42, hdX: -0.42, rH: [-0.16, 0.38, 0.02], lH: [0.18, 0.4, 0.04], rP: [-0.9, 0.1, -0.3], lP: [0.9, 0.1, -0.3], rF: [-0.1, 0.36, 0.06], lF: [0.1, 0.28, -0.1], rK: [-0.25, 0.5, 1], lK: [0.25, 0.3, 1], rFy: -0.1, lFy: 0.1, flat: 0.2 };
/** `p` carried `dy` m higher than the self is: clones.js lets a dive down ever more slowly, this one keeps falling. */
const over = (dy, p) => ({ ...p, bY: p.bY + dy, rF: [p.rF[0], p.rF[1] + dy, p.rF[2]], lF: [p.lF[0], p.lF[1] + dy, p.lF[2]] });
/** Down from a height: sunk into both knees, the arms flung out against it. */
const LANDED = { bY: -0.36, pitch: 0.3, spX: 0.18, rH: [-0.3, -0.28, 0.1], lH: [0.3, -0.26, 0.18], rP: [-0.8, -0.1, -0.6], lP: [0.8, -0.1, -0.6], rK: [-0.4, 0, 1], lK: [0.4, 0, 1], rFy: -0.3, lFy: 0.3, flat: 0.9 };

/**
 * The blows, by clones.js' name of each: (W its wind-up s, z how much further on than in the ring of 1.5 m he must reach, model m) →
 * { keys: [[s, pose]], hands: [[s, right, left]], plant: [[foot 0 R / 1 L, from s, to s]], tip: what strikes }. Heights over the
 * self's own (`c.y`), but for a foot that is planted: that one stands on the floor.
 */
const BLOWS = {
  dive: {
    /** The flying kick: the knee, the shin out of it, the other leg folded under; down in front of it. */
    kick: (W, z) => ({
      tip: 'footR',
      plant: [[0, W + 0.13, 9], [1, W + 0.15, 9]],
      keys: [
        [0, K({ yaw: -0.25, ...ROLLED })],
        [W * 0.3, over(0.06, K({ yaw: -0.62, bY: -0.1, pitch: 0.66, roll: 0.16, spX: 0.02, hdX: -0.45, rH: [-0.36, 0.26, -0.14], lH: [0.3, 0.34, 0.14], rP: [-0.9, 0, -0.5], lP: [0.9, 0.1, -0.4], rF: [-0.12, 0.36, -0.2], lF: [0.13, 0.26, -0.5], rK: [-0.3, 0.2, 1], lK: [0.3, -0.3, 1], flat: 0.2 }))],
        [W * 0.6, over(0.22, K({ yaw: -0.1, bY: 0.06, bZ: z * 0.6, pitch: 0.36, roll: 0.08, spX: 0.1, hdX: -0.2, rH: [-0.36, 0.04, -0.12], lH: [0.18, 0.14, 0.34], rP: [-0.9, -0.2, -0.5], lP: [0.8, -0.4, -0.1], rF: [-0.07, 0.66, 0.1 + z], lF: [0.14, 0.36, -0.38 + z], rK: [-0.15, 0.8, 1], lK: [0.35, -0.1, 1], flat: 0.1 }))],
        [W * 0.84, over(0.16, K({ yaw: 0.36, hip: 0.1, bY: 0.08, bZ: 0.1 + z, pitch: -0.02, roll: 0.06, spX: 0.04, spY: -0.12, rH: [-0.36, -0.2, -0.2], lH: [0.08, 0.02, 0.36], rP: [-0.8, -0.1, -0.7], lP: [0.8, -0.5, -0.1], rF: [-0.05, 0.74, 0.7 + z], lF: [0.15, 0.42, -0.14 + z], rK: [-0.1, 0.7, 1], lK: [0.55, 0, 0.9], flat: 0 }))],
        [W, { ...K({ yaw: 0.6, hip: 0.18, bY: 0.06, bZ: 0.2 + z, pitch: -0.24, roll: 0.1, spY: -0.2, rH: [-0.34, -0.3, -0.24], lH: [0.08, 0, 0.36], rP: [-0.7, -0.1, -0.8], lP: [0.8, -0.5, -0.1], rF: [-0.03, 0.68, 1.08 + z], lF: [0.15, 0.46, 0.04 + z], rK: [-0.1, 0.5, 1], lK: [0.6, -0.1, 0.8], flat: 0 }), e: 'l' }],
        [W + 0.06, { ...K({ yaw: 0.58, hip: 0.18, bY: -0.03, bZ: 0.26 + z, pitch: -0.18, roll: 0.08, spY: -0.2, rH: [-0.36, -0.2, -0.2], lH: [0.14, 0.04, 0.34], rF: [-0.04, 0.5, 1.02 + z], lF: [0.15, 0.3, 0.06 + z], rK: [-0.1, 0.4, 1], lK: [0.55, 0, 0.9], flat: 0.1 }), e: 'o' }],
        [W + 0.15, K({ yaw: 0.15, ...LANDED, bZ: 0.24 + z, rF: [-0.13, 0.56 + z], lF: [0.15, 0.06 + z] })],
        [W + 0.3, K({ yaw: 0, ...LANDED, bY: -0.28, pitch: 0.2, bZ: 0.26 + z, rH: [-0.14, -0.26, 0.2], lH: [0.12, -0.16, 0.34], rF: [-0.13, 0.56 + z], lF: [0.15, 0.06 + z] })],
      ],
      hands: [[0, 'SOFT', 'SOFT'], [W + 0.02, 'HANG', 'SOFT']],
    }),
    /** The pounce: rolled up, out long like a cat, both claws from behind the head down through him; on all fours. */
    claws: (W, z) => ({
      tip: 'handR',
      both: true,
      plant: [[0, W + 0.08, 9], [1, W + 0.06, 9]],
      keys: [
        [0, K({ yaw: 0, ...ROLLED, pitch: 1.05, rH: [-0.06, 0.12, 0.3], lH: [0.06, 0.1, 0.3] })],
        [W * 0.34, over(0.06, K({ yaw: 0.12, bY: -0.06, pitch: 0.96, spX: -0.12, hdX: -0.75, rH: [-0.04, 0.48, 0.12], lH: [0.04, 0.44, 0.2], rP: [-0.9, 0.2, 0], lP: [0.9, 0.2, 0], rF: [-0.12, 0.46, -0.62], lF: [0.12, 0.28, -0.52], rK: [-0.2, -0.3, 1], lK: [0.2, -0.3, 1], flat: 0 }))],
        [W * 0.7, over(0.24, K({ yaw: -0.12, bY: 0.06, bZ: z * 0.7, pitch: 0.66, spX: -0.26, hdX: -0.3, rH: [-0.08, 0.38, -0.14], lH: [0.08, 0.42, -0.08], rP: [-0.9, 0.4, 0.1], lP: [0.9, 0.4, 0.1], rF: [-0.16, 0.62, -0.44 + z], lF: [0.16, 0.44, -0.3 + z], rK: [-0.35, 0, 1], lK: [0.35, 0.1, 1], flat: 0.1 }))],
        [W, { ...K({ yaw: -0.05, bY: -0.02, bZ: 0.2 + z, pitch: 0.42, spX: 0.24, hdX: -0.4, rH: [0.05, 0.02, 0.54], lH: [-0.03, 0.1, 0.53], rP: [-0.9, 0.1, -0.2], lP: [0.9, 0.1, -0.2], rF: [-0.19, 0.24, 0.04 + z], lF: [0.19, 0.18, 0.3 + z], rK: [-0.4, 0.2, 1], lK: [0.4, 0.3, 1], flat: 0.6 }), e: 'i' }],
        [W + 0.09, { ...K({ yaw: 0, bY: -0.3, bZ: 0.22 + z, pitch: 0.62, spX: 0.3, hdX: -0.5, rH: [0.1, -0.3, 0.44], lH: [-0.08, -0.26, 0.46], rP: [-0.9, 0.1, -0.4], lP: [0.9, 0.1, -0.4], rF: [-0.22, -0.02 + z], lF: [0.22, 0.32 + z], rFy: -0.35, lFy: 0.3, rK: [-0.5, 0, 1], lK: [0.5, 0, 1], flat: 0.8 }), e: 'l' }],
        [W + 0.2, K({ yaw: 0.05, bY: -0.42, bZ: 0.14 + z, pitch: 0.92, spX: 0.34, hdX: -0.75, rH: [0.02, -0.42, 0.34], lH: [-0.02, -0.4, 0.36], rP: [-0.9, 0.1, -0.4], lP: [0.9, 0.1, -0.4], rF: [-0.22, -0.02 + z], lF: [0.22, 0.32 + z], rFy: -0.4, lFy: 0.35, rK: [-0.6, 0.1, 0.9], lK: [0.6, 0.1, 0.9], flat: 0.6 })],
        [W + 0.5, K({ yaw: 0.02, bY: -0.38, bZ: 0.12 + z, pitch: 0.86, spX: 0.34, hdX: -0.7, rH: [0.02, -0.4, 0.34], lH: [-0.02, -0.38, 0.36], rP: [-0.9, 0.1, -0.4], lP: [0.9, 0.1, -0.4], rF: [-0.22, -0.02 + z], lF: [0.22, 0.32 + z], rFy: -0.4, lFy: 0.35, rK: [-0.6, 0.1, 0.9], lK: [0.6, 0.1, 0.9], flat: 0.6 })],
      ],
      hands: [[0, 'SOFT', 'SOFT'], [W * 0.5, 'BITE', 'BITE'], [W + 0.02, 'TORN', 'TORN'], [W + 0.14, 'FLOOR', 'FLOOR']],
    }),
    /** Both soles: the arms up like a sail, the knees to the chest, both legs driven out; down in a deep squat, a hand behind. */
    soles: (W, z) => ({
      tip: 'footR',
      both: true,
      plant: [[0, W + 0.13, 9], [1, W + 0.12, 9]],
      keys: [
        [0, K({ yaw: 0.2, ...ROLLED, pitch: 0.5 })],
        [W * 0.34, over(0.06, K({ yaw: 0.25, bY: -0.02, pitch: 0.4, roll: -0.2, spX: -0.22, hdX: -0.05, rH: [-0.36, 0.38, -0.04], lH: [0.36, 0.36, 0], rP: [-0.9, 0.3, -0.2], lP: [0.9, 0.3, -0.2], rF: [-0.16, 0.42, -0.46], lF: [0.14, 0.24, -0.3], rK: [-0.4, -0.1, 1], lK: [0.3, 0, 1], flat: 0.2 }))],
        [W * 0.7, over(0.2, K({ yaw: 0, bY: 0.12, bZ: 0.02 + z, pitch: 0.12, spX: 0.34, hdX: -0.1, rH: [-0.36, 0.2, 0.06], lH: [0.36, 0.22, 0.08], rP: [-0.9, 0, -0.4], lP: [0.9, 0, -0.4], rF: [-0.1, 0.72, 0.2 + z], lF: [0.1, 0.68, 0.18 + z], rK: [-0.3, 0.9, 0.9], lK: [0.3, 0.9, 0.9], flat: 0.1 }))],
        [W, { ...K({ yaw: 0, bY: 0.05, bZ: 0.14 + z, pitch: -0.5, spX: 0.1, rH: [-0.36, 0.06, -0.22], lH: [0.38, 0.02, -0.18], rP: [-0.7, -0.2, -0.8], lP: [0.7, -0.2, -0.8], rF: [-0.09, 0.62, 0.98 + z], lF: [0.09, 0.7, 0.96 + z], rK: [-0.2, 0.7, 1], lK: [0.2, 0.7, 1], flat: 0 }), e: 'i' }],
        [W + 0.06, { ...K({ yaw: 0, bY: -0.1, bZ: 0.14 + z, pitch: -0.36, spX: 0.16, rH: [-0.36, 0.16, -0.16], lH: [0.38, 0.12, -0.12], rP: [-0.8, -0.2, -0.7], lP: [0.8, -0.2, -0.7], rF: [-0.1, 0.42, 0.84 + z], lF: [0.1, 0.46, 0.8 + z], rK: [-0.2, 0.6, 1], lK: [0.2, 0.6, 1], flat: 0.2 }), e: 'l' }],
        [W + 0.16, K({ yaw: -0.1, ...LANDED, bY: -0.44, bZ: 0.14 + z, pitch: 0.24, rH: [-0.2, -0.46, -0.02], lH: [0.34, -0.1, 0.2], rF: [-0.17, 0.4 + z], lF: [0.17, 0.26 + z], rFy: -0.4, lFy: 0.4, rK: [-0.55, 0, 0.9], lK: [0.55, 0, 0.9], flat: 0.7 })],
        [W + 0.4, K({ yaw: -0.1, ...LANDED, bY: -0.38, bZ: 0.14 + z, pitch: 0.3, rH: [-0.14, -0.42, 0.08], lH: [0.24, -0.24, 0.26], rF: [-0.17, 0.4 + z], lF: [0.17, 0.26 + z], rFy: -0.4, lFy: 0.4, rK: [-0.55, 0, 0.9], lK: [0.55, 0, 0.9], flat: 0.75 })],
      ],
      hands: [[0, 'SOFT', 'SOFT'], [W * 0.3, 'WIDE', 'WIDE'], [W + 0.08, 'FLOOR', 'SOFT']],
    }),
    /** The heel: the leg carried up beside the head as he comes and brought down on him like an axe, through to the floor. */
    heel: (W, z) => ({
      tip: 'footR',
      plant: [[0, W + 0.1, 9], [1, W + 0.07, 9]],
      keys: [
        [0, K({ yaw: -0.1, ...ROLLED })],
        [W * 0.32, over(0.06, K({ yaw: -0.3, bY: -0.02, pitch: 0.5, roll: 0.1, spX: 0.1, hdX: -0.3, rH: [-0.36, 0.1, -0.06], lH: [0.32, 0.26, 0.1], rP: [-0.9, 0, -0.4], lP: [0.9, 0, -0.4], rF: [-0.1, 0.62, 0.16], lF: [0.13, 0.24, -0.46], rK: [-0.15, 0.8, 1], lK: [0.3, -0.3, 1], flat: 0.2 }))],
        [W * 0.52, over(0.16, K({ yaw: -0.08, bY: 0.08, bZ: 0.02 + z, pitch: 0.12, spX: 0.1, hdX: -0.1, rH: [-0.38, 0.12, -0.02], lH: [0.34, 0.2, 0.1], rP: [-0.9, 0, -0.4], lP: [0.9, 0, -0.4], rF: [-0.08, 0.96, 0.74 + z], lF: [0.13, 0.24, -0.4 + z], rK: [-0.1, 1, 0], lK: [0.3, -0.1, 1], flat: 0.2 }))],
        [W * 0.7, over(0.2, K({ yaw: 0.1, bY: 0.1, bZ: 0.04 + z, pitch: -0.1, spX: 0.1, rH: [-0.38, 0.12, -0.02], lH: [0.36, 0.16, 0.1], rP: [-0.9, 0, -0.4], lP: [0.9, 0, -0.4], rF: [-0.07, 1.56, 0.57 + z], lF: [0.14, 0.24, -0.26 + z], rK: [-0.05, 0.7, -0.7], lK: [0.3, 0, 1], flat: 0.2 }))],
        [W, { ...K({ yaw: 0.12, bY: 0.02, bZ: 0.2 + z, pitch: 0.06, spX: 0.24, rH: [-0.36, -0.1, -0.1], lH: [0.3, 0, 0.24], rP: [-0.8, -0.2, -0.6], lP: [0.9, -0.2, -0.3], rF: [-0.05, 0.92, 1.0 + z], lF: [0.15, 0.2, -0.04 + z], rK: [-0.05, 1, 0], lK: [0.35, 0, 1], flat: 0.1 }), e: 'i' }],
        [W + 0.1, { ...K({ yaw: 0.06, bY: -0.24, bZ: 0.26 + z, pitch: 0.34, spX: 0.24, rH: [-0.32, -0.3, 0.02], lH: [0.28, -0.24, 0.2], rP: [-0.8, -0.1, -0.6], lP: [0.8, -0.1, -0.6], rF: [-0.12, 0.74 + z], lF: [0.17, -0.1 + z], rFy: -0.05, lFy: 0.55, rK: [-0.15, 0, 1], lK: [0.45, 0, 0.9], flat: 0.8 }), e: 'l' }],
        [W + 0.22, K({ yaw: 0, bY: -0.34, bZ: 0.26 + z, pitch: 0.36, spX: 0.2, rH: [-0.16, -0.36, 0.16], lH: [0.24, -0.2, 0.26], rP: [-0.8, -0.1, -0.6], lP: [0.8, -0.1, -0.6], rF: [-0.12, 0.74 + z], lF: [0.17, -0.1 + z], rFy: -0.05, lFy: 0.6, rK: [-0.15, 0, 1], lK: [0.5, 0, 0.9], flat: 0.8 })],
      ],
      hands: [[0, 'SOFT', 'SOFT'], [W * 0.4, 'WIDE', 'WIDE'], [W + 0.05, 'SOFT', 'SOFT']],
    }),
  },
  cross: {
    /** The leaping cross: long through the air with the fist behind him, the front foot finds the floor, the fist lands with the weight. */
    fist: (W, z) => ({
      tip: 'handR',
      plant: [[1, W * 0.94, 9], [0, W + 0.05, 9]],
      keys: [
        [0, K({ yaw: -0.5, bY: -0.1, bZ: -0.04, pitch: 0.42, spX: 0.02, rH: [-0.24, 0.1, -0.2], lH: [0.08, 0.12, 0.44], rP: [-0.6, 0.2, -1], lP: [0.8, -0.4, -0.1], rF: [-0.16, 0.24, -0.5], lF: [0.14, 0.4, 0.16], rK: [-0.2, -0.3, 1], lK: [0.2, 0.6, 1], flat: 0.2 })],
        [W * 0.45, K({ yaw: -0.78, hip: -0.05, spY: -0.14, bY: -0.04, bZ: -0.02, pitch: 0.3, spX: 0.02, roll: 0.04, rH: [-0.24, 0.02, -0.28], lH: [0.06, 0.06, 0.48], rP: [-0.6, 0.3, -1], lP: [0.8, -0.5, -0.1], rF: [-0.17, 0.3, -0.6], lF: [0.15, 0.44, 0.34], rK: [-0.2, -0.3, 1], lK: [0.25, 0.8, 1], flat: 0.2 })],
        [W * 0.8, K({ yaw: -0.6, hip: 0, spY: -0.18, bY: -0.12, bZ: 0.06 + z * 0.5, pitch: 0.2, spX: 0.04, rH: [-0.18, -0.04, -0.12], lH: [0.05, 0.02, 0.44], rP: [-0.7, 0.1, -0.9], lP: [0.8, -0.5, -0.2], rF: [-0.18, 0.12, -0.56 + z], lF: [0.17, 0.1, 0.6 + z], rK: [-0.2, -0.2, 1], lK: [0.25, 0.5, 1], rFy: -0.2, lFy: 0.12, flat: 0.5 })],
        [W, { ...K({ yaw: 0.42, hip: 0.24, spY: 0.1, bY: -0.18, bZ: 0.26 + z, pitch: 0.16, spX: 0.08, roll: -0.04, rH: [0.12, 0.08, 0.56], lH: [0.02, -0.02, 0.18], rP: [-0.8, -0.3, -0.2], lP: [0.8, -0.6, -0.5], rF: [-0.17, -0.4 + z], lF: [0.18, 0.56 + z], rFy: 0.1, lFy: 0.15, rK: [-0.05, -0.1, 1], lK: [0.22, 0, 1], flat: 0.8 }), e: 'l' }],
        [W + 0.08, { ...K({ yaw: 0.56, hip: 0.24, spY: 0.14, bY: -0.35, bZ: 0.32 + z, pitch: 0.2, spX: 0.12, roll: -0.04, rH: [0.16, 0.02, 0.55], lH: [0, -0.08, 0.12], rP: [-0.8, -0.3, -0.2], lP: [0.8, -0.5, -0.6], rF: [-0.17, -0.4 + z], lF: [0.18, 0.56 + z], rFy: 0.1, lFy: 0.15, rK: [-0.05, -0.1, 1], lK: [0.22, 0, 1], flat: 0.75 }), e: 'o' }],
        [W + 0.26, K({ yaw: 0.1, hip: 0.08, bY: -0.26, bZ: 0.24 + z, pitch: 0.16, spX: 0.08, rH: [0.04, -0.14, 0.32], lH: [0.02, -0.04, 0.3], rF: [-0.17, -0.4 + z], lF: [0.18, 0.56 + z], rFy: -0.1, lFy: 0.15, rK: [-0.15, 0, 1], lK: [0.25, 0, 1], flat: 0.8 })],
      ],
      hands: [[0, 'SOFT', 'FEEL'], [W * 0.62, 'KNUCK', 'SOFT'], [W + 0.16, 'SOFT', 'SOFT']],
    }),
    /** The overhand claw: arched back over the way he flies, down on the foot of the same side, the claw torn across to the other knee. */
    claw: (W, z) => ({
      tip: 'handR',
      plant: [[0, W * 0.95, 9], [1, W + 0.06, 9]],
      keys: [
        [0, K({ yaw: -0.3, bY: -0.06, pitch: 0.3, spX: -0.1, rH: [-0.2, 0.4, 0], lH: [0.12, 0.16, 0.4], rP: [-0.9, 0.4, -0.2], lP: [0.8, -0.3, -0.2], rF: [-0.14, 0.42, 0.14], lF: [0.15, 0.3, -0.5], rK: [-0.2, 0.7, 1], lK: [0.2, -0.3, 1], flat: 0.2 })],
        [W * 0.45, K({ yaw: -0.62, hip: 0.06, spY: -0.16, bY: 0.02, pitch: 0.06, spX: -0.22, roll: 0.06, hdX: 0.06, rH: [-0.22, 0.44, -0.16], lH: [0.1, 0.1, 0.44], rP: [-0.9, 0.5, 0], lP: [0.8, -0.3, -0.2], rF: [-0.15, 0.48, 0.3], lF: [0.15, 0.4, -0.56], rK: [-0.25, 0.8, 1], lK: [0.2, -0.3, 1], flat: 0.2 })],
        [W * 0.8, K({ yaw: -0.5, hip: 0.06, spY: -0.18, bY: -0.06, bZ: 0.04 + z * 0.5, pitch: 0.08, spX: -0.14, rH: [-0.16, 0.44, -0.04], lH: [0.08, 0, 0.4], rP: [-0.9, 0.4, 0], lP: [0.8, -0.4, -0.2], rF: [-0.19, 0.12, 0.54 + z], lF: [0.17, 0.2, -0.5 + z], rK: [-0.3, 0.5, 1], lK: [0.2, -0.2, 1], rFy: -0.15, lFy: 0.2, flat: 0.5 })],
        [W, { ...K({ yaw: 0.3, hip: 0.06, spY: 0.16, bY: -0.22, bZ: 0.26 + z, pitch: 0.38, spX: 0.14, roll: -0.06, rH: [0.14, 0.1, 0.53], lH: [0.1, -0.16, 0.1], rP: [-0.9, 0.1, -0.1], lP: [0.8, -0.4, -0.6], rF: [-0.19, 0.5 + z], lF: [0.17, -0.42 + z], rFy: -0.15, lFy: 0.35, rK: [-0.25, 0, 1], lK: [0.2, -0.1, 1], flat: 0.8 }), e: 'i' }],
        [W + 0.09, { ...K({ yaw: 0.6, hip: 0.1, spY: 0.22, bY: -0.36, bZ: 0.26 + z, pitch: 0.6, spX: 0.24, roll: -0.08, rH: [0.4, -0.3, 0.22], lH: [0.16, -0.24, -0.08], rP: [-0.7, 0, 0.3], lP: [0.8, -0.2, -0.7], rF: [-0.19, 0.5 + z], lF: [0.17, -0.42 + z], rFy: -0.15, lFy: 0.35, rK: [-0.25, 0, 1], lK: [0.25, -0.1, 1], flat: 0.7 }), e: 'l' }],
        [W + 0.27, K({ yaw: 0.5, hip: 0.08, spY: 0.16, bY: -0.32, bZ: 0.2 + z, pitch: 0.42, spX: 0.18, rH: [0.32, -0.32, 0.16], lH: [0.16, -0.2, 0.02], rP: [-0.7, -0.1, 0.2], lP: [0.8, -0.2, -0.7], rF: [-0.19, 0.5 + z], lF: [0.17, -0.42 + z], rFy: -0.2, lFy: 0.35, rK: [-0.3, 0, 1], lK: [0.25, 0, 1], flat: 0.75 })],
      ],
      hands: [[0, 'SOFT', 'FEEL'], [W * 0.4, 'BITE', 'SOFT'], [W + 0.03, 'TORN', 'SOFT']],
    }),
  },
  upkick: {
    /** The slide: on his hip under everything, a hand on the floor; the folded foot bites, he goes up over it and the other leg on up. */
    slide: (W) => ({
      tip: 'footR',
      plant: [[1, W * 0.64, 9]],
      keys: [
        [0, K({ yaw: 0.3, bY: -0.4, pitch: -0.36, roll: -0.28, spX: 0.1, hdX: 0.1, rH: [-0.2, 0.04, 0.34], lH: [0.24, -0.46, -0.14], rP: [-0.9, -0.2, -0.2], lP: [0.8, 0, -0.8], rF: [-0.1, 0.14, 0.72], lF: [0.17, 0.1, 0.1], rK: [-0.25, 0.9, 0.7], lK: [1, 0.25, 0.55], rFy: 0, lFy: 0.7, flat: 0.1 })],
        [W * 0.38, K({ yaw: 0.36, bY: -0.44, pitch: -0.42, roll: -0.32, spX: 0.14, hdX: 0.1, rH: [-0.24, 0.12, 0.32], lH: [0.24, -0.48, -0.18], rP: [-0.9, -0.1, -0.2], lP: [0.8, 0, -0.8], rF: [-0.1, 0.12, 0.8], lF: [0.17, 0.09, 0.14], rK: [-0.25, 0.9, 0.7], lK: [1, 0.25, 0.55], rFy: 0, lFy: 0.7, flat: 0.1 })],
        [W * 0.64, K({ yaw: 0.2, bY: -0.36, bZ: 0.02, pitch: -0.06, roll: -0.12, spX: 0.16, rH: [-0.3, 0.06, 0.1], lH: [0.24, -0.36, 0.0], rP: [-0.9, -0.1, -0.4], lP: [0.8, -0.1, -0.7], rF: [-0.1, 0.34, 0.5], lF: [0.13, 0.3], rK: [-0.2, 1, 0.8], lK: [0.6, 0.1, 0.9], rFy: 0, lFy: 0.5, flat: 0.5 })],
        [W * 0.84, K({ yaw: 0.16, hip: 0.08, bY: -0.12, bZ: 0.04, pitch: -0.06, spX: 0.06, rH: [-0.34, -0.1, -0.06], lH: [0.16, 0, 0.3], rP: [-0.9, -0.2, -0.5], lP: [0.8, -0.4, -0.3], rF: [-0.08, 0.62, 0.44], lF: [0.13, 0.04], rK: [-0.1, 0.9, 1], lK: [0.3, 0, 1], rFy: 0, lFy: 0.6, flat: 0.5 })],
        [W, { ...K({ yaw: 0.26, hip: 0.14, bY: -0.03, bZ: 0.12, pitch: -0.3, spX: 0.02, rH: [-0.34, -0.26, -0.16], lH: [0.12, 0.08, 0.34], rP: [-0.8, -0.1, -0.7], lP: [0.8, -0.4, -0.3], rF: [-0.05, 1.02, 0.94], lF: [0.13, 0.02], rK: [-0.05, 0.6, 1], lK: [0.3, 0, 1], rFy: 0, lFy: 0.6, flat: 0.45 }), e: 'l' }],
        [W + 0.08, { ...K({ yaw: 0.24, hip: 0.14, bY: 0.02, bZ: 0.12, pitch: -0.36, rH: [-0.36, -0.14, -0.16], lH: [0.18, 0.12, 0.3], rP: [-0.8, -0.1, -0.7], lP: [0.8, -0.4, -0.3], rF: [-0.04, 1.2, 0.86], lF: [0.13, 0.02], rK: [-0.05, 0.6, 1], lK: [0.3, 0, 1], rFy: 0, lFy: 0.6, flat: 0.45 }), e: 'o' }],
        [W + 0.22, K({ yaw: 0.05, bY: -0.12, bZ: 0.04, pitch: 0, spX: 0.1, rH: [-0.16, -0.12, 0.14], lH: [0.08, 0.04, 0.34], rF: [-0.1, 0.52, 0.28], lF: [0.13, 0.02], rK: [-0.1, 0.9, 1], lK: [0.3, 0, 1], lFy: 0.5, flat: 0.6 })],
        [W + 0.34, K({ yaw: -0.2, bY: -0.2, bZ: 0.06, pitch: 0.1, spX: 0.08, rH: [0.0, -0.18, 0.2], lH: [0.04, -0.02, 0.38], rF: [-0.16, 0.36], lF: [0.13, 0.02], rK: [-0.2, 0, 1], lK: [0.3, 0, 1], lFy: 0.5, flat: 0.8 })],
      ],
      hands: [[0, 'SOFT', 'FLOOR'], [W * 0.66, 'SOFT', 'SOFT']],
    }),
  },
};
/** Which of them, by the body's place in its pack, and whether it is in the mirror. */
const CAST = {
  dive: { ring: [['kick', 0], ['claws', 0], ['kick', 1], ['soles', 0], ['heel', 1], ['claws', 1]], above: [['claws', 0], ['soles', 0], ['heel', 1], ['claws', 1]] },
  cross: { ring: [['fist', 0], ['claw', 1], ['fist', 1], ['claw', 0], ['fist', 0], ['claw', 1]] },
  upkick: { ring: [['slide', 0], ['slide', 1], ['slide', 0]] },
};
const CLIPS = new Map(); // (each made the first time it is asked for)
/** The drawn clip of pack body `c`, or null (a blow with none of its own: the fight's is shown). */
function clipOf(c) {
  const B = BLOWS[c.blow];
  if (!B) return null;
  const near = c.r < 1.25, L = (near && CAST[c.blow].above) || CAST[c.blow].ring, [name, left] = L[c.k % L.length], id = `${c.blow}.${name}.${left}.${near ? 1 : 0}.${c.W}`;
  let C = CLIPS.get(id);
  if (!C) {
    const S = B[name](c.W, near ? -0.3 : 0), T = SETS[left], keys = S.keys.map(([t, p]) => ({ t, ...(left ? mirror(p) : p) }));
    C = T.compileClip(keys, c.W + 1.2, { hold: true });
    // (poses.js reads the left hand late, as a free one: here the one that strikes is on the clock, whichever it is)
    for (const T of C.tracks) if (/^[rl][HP]$/.test(T.f)) T.grp = S.both || T.f[0] === (left ? 'l' : 'r') ? null : 'free';
    C.plant = left ? S.plant.map(([f, a, b]) => [1 - f, a, b]) : S.plant;
    C.hands = S.hands.map(([t, R, Lh]) => (left ? [t, HOLDS[Lh], HOLDS[R]] : [t, HOLDS[R], HOLDS[Lh]]));
    C.tip = left ? S.tip.replace(/.$/, 'L') : S.tip;
    C.breath = 1.6; // (come down, they are out of breath)
    C.rest = c.W + 0.25;
    CLIPS.set(id, C);
  }
  return C;
}

// ---- the twin across the hero: coiled behind its Pearl with its hands well off it, let go with it, low over the floor
const TWIN_T = { coil: 0.34, go: 0.3 };
const TWIN = (() => {
  const G = TWIN_T.coil, H = G + 0.16, Z = H + TWIN_T.go, low = { rH: [-0.36, -0.22, -0.18], lH: [0.36, -0.2, -0.14], rP: [-0.7, 0.1, -0.8], lP: [0.7, 0.1, -0.8] };
  const coil = K({ yaw: -0.12, bY: -0.34, bZ: -0.08, pitch: 0.34, spX: 0.14, ...low, rF: [-0.2, -0.34], lF: [0.19, 0.2], rFy: -0.45, lFy: 0.2, rK: [-0.4, 0, 0.95], lK: [0.35, 0, 1], flat: 0.85 });
  const C = SETS[0].compileClip([
    { t: 0, ...K({ yaw: -0.34, bY: -0.12, pitch: 0.04, rH: [0.04, -0.24, 0.12], lH: [0.16, -0.12, 0.34], rF: [-0.18, -0.2], lF: [0.18, 0.24] }) },
    { t: G, ...coil },
    { t: H, ...coil, bY: -0.42, bZ: -0.12, pitch: 0.42 },
    { t: H + 0.09, ...K({ yaw: 0, bY: -0.08, bZ: 0.1, pitch: 0.72, spX: -0.04, rH: [-0.3, -0.12, -0.4], lH: [0.3, -0.1, -0.38], rP: [-0.5, 0.4, -0.8], lP: [0.5, 0.4, -0.8], rF: [-0.12, 0.2, -0.62], lF: [0.13, 0.36, 0.3], rK: [-0.1, -0.3, 1], lK: [0.2, 0.7, 1], flat: 0.1 }) },
    { t: Z - 0.06, ...K({ yaw: 0, bY: -0.1, bZ: 0.1, pitch: 0.7, spX: 0, rH: [-0.32, -0.02, -0.42], lH: [0.32, 0, -0.4], rP: [-0.5, 0.4, -0.8], lP: [0.5, 0.4, -0.8], rF: [-0.12, 0.3, -0.6], lF: [0.14, 0.18, 0.56], rK: [-0.1, -0.3, 1], lK: [0.2, 0.5, 1], flat: 0.2 }) },
    { t: Z, ...K({ yaw: 0, bY: -0.24, bZ: 0.14, pitch: 0.6, spX: 0.08, rH: [-0.34, 0, -0.38], lH: [0.34, 0.02, -0.36], rP: [-0.6, 0.3, -0.8], lP: [0.6, 0.3, -0.8], rF: [-0.15, 0.1, -0.52], lF: [0.17, 0.54], rK: [-0.15, -0.2, 1], lK: [0.25, 0, 1], rFy: -0.1, lFy: 0.1, flat: 0.7 }) },
    { t: Z + 0.16, ...K({ yaw: -0.05, bY: -0.38, bZ: 0.18, pitch: 0.52, spX: 0.16, rH: [-0.3, -0.24, -0.16], lH: [0.3, -0.22, -0.1], rP: [-0.7, 0.1, -0.8], lP: [0.7, 0.1, -0.8], rF: [-0.17, -0.34], lF: [0.17, 0.54], rFy: -0.2, lFy: 0.15, rK: [-0.25, 0, 1], lK: [0.3, 0, 1], flat: 0.75 }) },
  ], Z + 1, { hold: true });
  C.plant = [[0, 0, H + 0.02], [1, 0, H + 0.03], [1, Z - 0.01, 9], [0, Z + 0.09, 9]];
  C.hands = [[0, HOLDS.SOFT, HOLDS.UP], [0.2, HOLDS.WIDE, HOLDS.WIDE], [H, HOLDS.HANG, HOLDS.HANG]];
  C.at = Z; // its contact
  C.breath = 1.2;
  C.rest = Infinity;
  C.still = H; // (behind its Pearl it breathes)
  return C;
})();
/** A lifter gone up with him: hung in the air, the legs left behind. */
const AIR = [0, 1].map((m) => {
  const p = K({ yaw: -0.2, bY: 0.02, pitch: 0.2, spX: -0.06, hdX: -0.3, rH: [-0.34, 0.06, 0.04], lH: [0.34, 0.12, 0.1], rP: [-0.9, -0.1, -0.4], lP: [0.9, -0.1, -0.4], rF: [-0.13, 0.12, -0.42], lF: [0.13, 0.42, -0.04], rK: [-0.2, -0.2, 1], lK: [0.25, 0.4, 1], flat: 0.1 });
  const C = SETS[m].compileClip([{ t: 0, ...(m ? mirror(p) : p) }], 1, { hold: true });
  C.hands = [[0, HOLDS.WIDE, HOLDS.WIDE]];
  C.breath = 1.4;
  C.rest = -1;
  return C;
});
/** Asleep round him: his seat, four times (the hands in the lap or on the knees, the head further down, the other leg in front). */
const SEATS = [[0, {}], [0, { rH: [-0.18, -0.4, 0.25], lH: [0.18, -0.4, 0.26], rP: [-0.9, -0.3, -0.4], lP: [0.9, -0.3, -0.4], spX: 0.02, hdX: 0.18 }], [1, { spX: 0.2, hdX: 0.5, hdZ: 0.08 }], [1, { pitch: 0.02, spX: 0.06, hdX: 0.26, hdZ: -0.1 }]].map(([m, p], i) => {
  const o = { ...SEAT, ...p }, C = SETS[0].compileClip([{ t: 0, ...(m ? mirror(o) : o) }], 1, { hold: true });
  C.hands = i === 1 ? [[0, HOLDS.UP, HOLDS.UP]] : [[0, HOLDS.LAP, HOLDS.LAP]];
  C.breath = 1;
  C.rest = -1;
  return C;
});
const GUARDED = [[0, HOLDS.HANG, HOLDS.UP]], GUARDED_L = [[0, HOLDS.UP, HOLDS.HANG]];

// ---------------------------------------------------------------- a self's animator
const KIT = { id: 'thousandFox', blade: null };
class SelfAnimator extends DrawnAnimator {
  /** What a held pose does with its breath (a clip's keys leave no room for the guard's), rad / m at the most. */
  breathe(p, k) {
    const t = this.time, b = Math.sin((t * TAU) / 3.9), s = Math.sin((t * TAU) / 7.3 + 1), h = Math.sin((t * TAU) / 9.7 + 2.2);
    p[P.spX] += 0.028 * b * k;
    p[P.bodyY] += 0.005 * b * k;
    p[P.rH + 1] += 0.01 * b * k;
    p[P.lH + 1] += 0.01 * b * k;
    p[P.hdX] += (0.05 * h - 0.02 * b) * k;
    p[P.hdY] += 0.07 * s * k;
    p[P.hdZ] += 0.05 * h * k;
  }

  /** The clip's feet: a planted one stays on its spot in the world while his root goes on, and lets go of it softly. All else of the
   *  pose is as high as the self is (its root stays on the floor: his feet reach it before clones.js has him down). */
  _feet(dt) {
    super._feet(dt);
    const S = this.self, C = this.key === 'duel' ? this.def : null, cur = this.cur, pl = this.player, HS = this.drawScale;
    if (!C) return;
    const yaw = pl.yaw, c = Math.cos(yaw), s = Math.sin(yaw), up = S.up / HS;
    cur[P.bodyY] += up;
    for (let i = 0; i < 2; i++) {
      const F = S.foot[i], [at, fy] = FEET[i];
      let on = false, near = 0;
      if (C.plant) {
        for (const w of C.plant) {
          if (w[0] !== i) continue;
          if (this.t >= w[1] && this.t < w[2]) on = true;
          else if (this.t < w[1]) near = Math.max(near, 1 - (w[1] - this.t) / REACH);
        }
      }
      if (on && !F.on) {
        F.wx = pl.position.x + HS * (cur[at] * c + cur[at + 2] * s);
        F.wz = pl.position.z + HS * (cur[at + 2] * c - cur[at] * s);
        F.wyaw = yaw + cur[fy];
      }
      F.on = on;
      if (on) {
        const x = (F.wx - pl.position.x) / HS, z = (F.wz - pl.position.z) / HS;
        F.x = x * c - z * s - cur[at];
        F.z = x * s + z * c - cur[at + 2];
        F.y = wrapAngle(F.wyaw - yaw - cur[fy]);
      } else {
        const k = Math.exp(-14 * dt);
        F.x *= k;
        F.z *= k;
        F.y *= k;
        cur[at + 1] += up * (1 - near * near * (3 - 2 * near)); // (it reaches for the floor)
      }
      cur[at] += F.x;
      cur[at + 2] += F.z;
      cur[fy] += F.y;
    }
  }
}

const _v = new THREE.Vector3();
let seed = 0x2f6e2b1;
/** `f()` with a random of its own: what THREE builds in it would draw on the fight's. */
function quietly(f) {
  const r = Math.random;
  Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  try {
    return f();
  } finally {
    Math.random = r;
  }
}
/** The second bodies of the pool. */
export class DrawnSelves {
  constructor(C) {
    this.C = C; // clones.js FoxClones
    this.list = C.list.map(() => null);
    this.said = false;
  }

  /** Self c's, made the first time it is seen. */
  _of(c) {
    let S = this.list[c.i];
    if (S) return S;
    const d = this.C.d, A = c.anim, r = c.rig;
    S = this.list[c.i] = {
      c, on: false, fresh: true, nodes: [], byNode: new Map(), B: null, pilot: null, clip: null, set: 0, up: 0, x: 0, z: 0, tip: new THREE.Vector3(), tipOk: false,
      foot: [0, 1].map(() => ({ on: false, wx: 0, wz: 0, wyaw: 0, x: 0, z: 0, y: 0 })), hold: { R: HOLDS.SOFT, L: HOLDS.SOFT }, hands: handsOf(r),
    };
    const add = (o) => {
      if (!o?.isObject3D || S.byNode.has(o)) return;
      const n = { o, a: new Float64Array(7), b: new Float64Array(7) };
      S.byNode.set(o, n);
      S.nodes.push(n);
      read(n.a, o);
    };
    for (const k of ['body', 'pelvis', 'spine', 'chest', 'head', 'pauldron', 'sword', 'blade']) add(r[k]);
    for (const k of ['R', 'L']) {
      const a = r.arms[k], g = r.legs[k];
      for (const j of [a.upper, a.fore, a.wrist, a.point, g.thigh, g.shin, g.foot]) add(j);
    }
    for (const F of r.follows ?? []) add(F.joint);
    for (const o of r.body.children) add(o);
    const pl = (S.pilot = Object.assign(Object.create(null), c.pilot, { atk: { def: null }, groundVel: { x: 0, z: 0 }, kb: { x: 0, z: 0 }, turnLag: 0, hipShift: 0, stride: null, swing: null, position: c.root.position }));
    if (A._tripo?.chestRest) r.chest.quaternion.copy(A._tripo.chestRest);
    const E = d.kit.animOpts ?? {}, B = (S.B = quietly(() => new SelfAnimator(r, pl, d.kit.poses, { liftEase: E.liftEase, liftFromStep: E.liftFromStep, kitId: d.kit.id })));
    B.self = S;
    B.host = { drawn: S, kit: KIT, bossBody: { lunge: { kick: -1 } } };
    B.pieces = PIECES;
    B.time = c.i * 1.73;
    for (const k of CLOTH) B[k] = A[k];
    quietly(() => installTripo(B, r, pl));
    // (his guard and its mirror; what is held breathes)
    S.sets = SETS.map((T) => ({ ...B.poses, loco: T.POSES.loco, duel: (p, an) => { T.duelClip(p, an); const C = an.def; const k = !C?.breath ? 0 : an.t > C.rest ? Math.min(1, (an.t - C.rest) * 3) : C.still > an.t ? Math.min(1, (C.still - an.t) * 8) : 0; if (k > 0) an.breathe(p, C.breath * k); } }));
    B.poses = S.sets[0];
    for (const n of S.nodes) read(n.b, n.o), write(n.a, n.o);
    S.hands?.show(true);
    return S;
  }

  /** The step begins: every one of them in the body the fight knows. */
  off() {
    for (const S of this.list) if (S?.on) this._off(S);
  }
  _off(S) {
    S.on = false;
    for (const n of S.nodes) read(n.b, n.o), write(n.a, n.o);
    S.c.root.position.y = S.c.y;
    S.c.root.updateMatrixWorld(true);
  }

  /** The step is over: whoever did not live it is seen as he was. */
  wear() {
    for (const S of this.list) {
      if (!S || S.on || S.fresh || !S.c.root.visible) continue;
      S.on = true;
      for (const n of S.nodes) read(n.a, n.o), write(n.b, n.o);
      S.c.root.position.y = S.floor ? 0 : S.c.y;
      S.c.root.updateMatrixWorld(true);
    }
  }

  /** Self c is about to be shown (clones.js _show): the fight's joints on it, and nothing left of its last time out. `his`: he has just
   *  gone from there (swapIn): it is he for one more moment, in the pose he was drawn in. */
  fresh(c, his = null) {
    const S = this.list[c.i];
    if (S?.on) this._off(S);
    if (S) S.fresh = true;
    c._from = his;
  }

  /** What strikes of self c, as it was last drawn, or null. */
  tip(c) {
    const S = this.list[c.i];
    return S?.tipOk && !S.fresh ? S.tip : null;
  }

  /** After its own pose: self c in the body it is drawn with, `dt` s on. */
  put(c, dt) {
    const S = this._of(c);
    if (S.on) return;
    S.on = true;
    for (const n of S.nodes) read(n.a, n.o), write(n.b, n.o);
    try {
      this._pose(S, c, dt);
    } catch (e) {
      // (never a frame without it: what it was drawn in last stays on, and it is said once)
      if (!this.said) console.warn('a paper self', e);
      this.said = true;
    } finally {
      c.lean.on = true;
      c.root.updateMatrixWorld(true);
    }
  }

  _pose(S, c, dt) {
    const d = this.C.d, B = S.B, pl = S.pilot, root = c.root, clock = this.C.clock;
    // ---- what it does now
    const state = c.state, odd = c.state === 'lifting' ? (c.side > 0 ? 1 : 0) : c.state === 'assist' ? 1 : 0;
    let clip = null, t = 0, hands = odd ? GUARDED_L : GUARDED;
    S.floor = false;
    S.up = 0;
    if (state === 'pack') {
      clip = clipOf(c);
      t = c.W - (c.impact - clock);
      if (clip) (S.floor = true), (S.up = c.y);
      else clip = c.pilot.atk.def, t = c.pilot.animT;
    } else if (state === 'twin') {
      const left = c.impact - clock;
      clip = TWIN;
      t = left > TWIN_T.go + 0.16 ? Math.min(TWIN_T.coil, c.W - left) : TWIN.at - left;
    } else if (state === 'seated') clip = SEATS[c.i % SEATS.length];
    else if (state === 'lifting' && c.y > 0.04) clip = AIR[odd];
    // (`?foxPearl=0`: a helper's hands are on the Pearl)
    if (state !== 'pack' && state !== 'seated' && c.pilot.atk.def) (clip = c.pilot.atk.def), (t = 0);
    const set = clip === AIR[1] || (!clip && odd) ? 1 : 0;
    B.poses = S.sets[set];
    // ---- where it has gone
    const go = S.fresh || !(dt > 0) ? 0 : 1 / dt, jump = !S.fresh && Math.hypot(c.x - S.x, c.z - S.z) > 1.5;
    pl.groundVel.x = go * (c.x - S.x);
    pl.groundVel.z = go * (c.z - S.z);
    S.x = c.x;
    S.z = c.z;
    pl.yaw = c.yaw;
    pl.drawScale = c.pilot.drawScale;
    root.position.y = S.floor ? 0 : c.y;
    if (S.fresh) {
      const time = B.time;
      B.reset();
      B.time = time + 0.61; // (each keeps its own time)
      for (const F of S.foot) F.on = false, (F.x = F.y = F.z = 0);
      S.clip = null;
      const his = c._from;
      if (his) {
        B.cur.set(his.cur);
        B.key = 'duel';
        B.play('loco', 0.24);
      } else B.play(clip ? 'duel' : 'loco', 0.01, true);
      c._from = null;
      S.clip = clip;
      S.fresh = false;
    } else if (clip !== S.clip) {
      B.play(clip ? 'duel' : 'loco', clip ? 0.16 : 0.2, false);
      S.clip = clip;
    }
    if (jump) B.teleported();
    pl.atk.def = clip;
    pl.stateT = pl.animT = Math.max(0, t);
    // (when it strikes: joints.js leads that hand round nobody's head)
    const at = state === 'pack' ? c.W : state === 'twin' ? TWIN.at : Infinity;
    B.footwork.tc = clip && t < at ? at - t : Infinity;
    B.footwork.since = clip && t >= at ? t - at : Infinity;
    for (const k of OPTS) B[k] = d.anim[k];
    B.host.bossBody.lunge.kick = clip?.tip === 'footR' ? 0 : clip?.tip === 'footL' ? 1 : -1;
    // ---- the pose
    c.lean.on = false;
    B.update(dt, false, d.game?.visualStep !== false, dt);
    B.finish(dt);
    c.lean.on = true;
    root.updateMatrixWorld(true);
    if (S.hands) {
      if (clip?.hands) hands = clip.hands;
      follow(hands, t, S.hold);
      S.hands.pose(S.hold, dt, root.rotation.y);
    }
    // ---- what strikes
    S.tipOk = false;
    if (clip?.tip) {
      const L = clip.tip.endsWith('L') ? 'L' : 'R', j = clip.tip.startsWith('foot') ? c.rig.legs[L].foot : c.rig.arms[L].fore;
      _v.set(0, clip.tip.startsWith('foot') ? 0 : -DIM.foreArm - 0.06, 0).applyMatrix4(j.matrixWorld);
      if (Number.isFinite(_v.x + _v.y + _v.z)) S.tip.copy(_v), (S.tipOk = true);
    }
  }

  /** The switch is off: the fight's bodies alone again. */
  dispose() {
    this.off();
    for (const S of this.list) {
      if (!S) continue;
      S.hands?.show(false);
      const A = S.c.anim;
      A._visDt = 0;
      A.coatInit = A.hairInit = A.streamInit = false;
    }
  }
}

function read(s, o) {
  const p = o.position, q = o.quaternion;
  s[0] = p.x;
  s[1] = p.y;
  s[2] = p.z;
  s[3] = q.x;
  s[4] = q.y;
  s[5] = q.z;
  s[6] = q.w;
}
function write(s, o) {
  o.position.set(s[0], s[1], s[2]);
  o.quaternion.set(s[3], s[4], s[5], s[6]);
}
