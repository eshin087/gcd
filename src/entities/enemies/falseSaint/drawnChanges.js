import { elbowAt, drawnAt, add, sub, unit, ANK } from './drawnPose.js';

// ANSELM TURNS INTO THE MACHINE, DRAWN (`?anatomy=poses`; ADR-boss-anatomy): the drawn twins of the three changes of phase (moves.js
// TRANSITION_MOVES). The old keys had two of them in the same crouch and the same opened arms at the same frames, a plank leaning
// back over bent knees, and in the first nothing of him answered his own skin bursting off. Three different things happen to him:
//
//   the skin breaks   he stops and looks at the arm that is cut open; takes hold of what is left of its skin by the elbow and tears it
//                     off over the hand. It comes away all at once: the chest goes back, the arms apart, he catches it a step behind
//   weapons free      he folds down over it while the right side burns; the jets light under him, and he comes up out of it, hips
//                     first, then the breast, the arms last
//   the true frame    he does nothing. He stands up to his full height, the arms at his sides, the head bowed over the core as it draws
//                     the heat in; then it vents, and arches him over his straight legs. The head is the last thing to come back
//
// The impact (the shell's next phase, the light, the ring that pushes) is at u 1 of each, 1.7 s in; the feet stay the guard's own way
// round, so none of them ends in a change of feet.

/** @param G the drawn guard  @param T what drawnMelee.js throws a blow with  @param O the boosters' poses (drawnBoost.js) */
export function changeKeys(G, T, O) {
  const { W, GUARD } = T, { mix } = O;
  const OUT = { rP: [-0.75, -0.5, -0.5], lP: [0.75, -0.5, -0.5] };

  // ---------------------------------------------------------------- the skin breaks
  /** The left hand on the right forearm, `t` of the way from its elbow to its wrist: over it, the fingers round it. */
  const grasp = (k, t, off = 0.065) => {
    const E = elbowAt(k, 'R'), w = drawnAt(k, 'R'), p = add(E, sub(w, E), t), from = unit(sub([0.3, 1.22, 0.1], p));
    return W({ ...k, atL: add(add(p, from, off), [0, 1, 0], 0.03), hand: false, sw: k.sw, swF: k.swF });
  };
  /** The forearm held across before him, his face to it; the weight goes over on to the right leg. `k` 0..1: how close he looks. */
  const look = (k, p = {}) => W({
    bX: -0.05 - 0.02 * k, bZ: -0.03, bY: -0.08 - 0.02 * k, pitch: 0.06 + 0.04 * k, spX: 0.08 + 0.05 * k, yaw: -0.14, hip: -0.02, spY: 0.02, hdX: 0.42 + 0.1 * k, hdY: -0.1 - 0.12 * k, hdZ: 0.06 * k,
    atR: [0.0, 1.13 + 0.03 * k, 0.45], rP: [-0.85, -0.5, 0], hand: { palm: 0.15 }, thumb: [0, 0.7 - 1.2 * k, -0.7], lH: [0.06, -0.47, 0.1], lP: [0.6, -0.4, -0.7],
    rF: [-0.21, -0.14], rFy: -0.4, lF: [0.2, 0.15], lFy: 0.2, ...p,
  });
  const reach = look(1, { lH: [-0.08, -0.26, 0.34], lP: [0.8, -0.6, 0], bX: -0.06 });
  const grip = grasp(look(1, { atR: [0.02, 1.13, 0.43] }), 0.24);
  /** He pulls against it: the shoulders come up, the knees give, the arms work one against the other. */
  const strain = grasp(look(1, { bX: -0.04, bY: -0.15, pitch: 0.16, spX: 0.16, yaw: -0.2, hip: -0.06, spY: -0.06, hdX: 0.36, atR: [0.0, 1.1, 0.41], rP: [-0.95, -0.25, 0] }), 0.3);
  /** … and round to his left, off the right leg: it slides down the arm. */
  const slip = grasp(look(1, { bX: 0.02, bY: -0.15, bZ: -0.02, pitch: 0.12, spX: 0.1, yaw: -0.04, hip: 0.06, spY: 0.04, hdX: 0.3, hdY: -0.12, atR: [-0.01, 1.11, 0.42], rP: [-0.95, -0.2, 0] }), 0.82);
  /** Off over the hand. */
  const torn = W({ ...OUT, bX: 0.04, bZ: -0.05, bY: -0.11, pitch: -0.02, spX: -0.02, yaw: 0.04, hip: 0.06, spY: 0.08, hdX: 0.16, atR: [-0.13, 1.16, 0.42], rP: [-0.95, -0.2, -0.2], hand: { palm: 0.4 }, thumb: [0, 0.2, -1], atL: [0.36, 1.17, 0.4], lP: [0.7, -0.6, -0.4], rF: [-0.21, -0.14], rFy: -0.4, lF: [0.2, 0.15], lFy: 0.2 });
  /** Thrown back by it, the arms apart, the foot behind on its way to catch him. */
  const flung = W({ bX: 0.0, bZ: -0.12, bY: -0.12, pitch: -0.17, spX: -0.1, yaw: -0.1, hip: 0, spY: -0.06, hdX: -0.1, rHc: [-0.27, 0.1, 0.25], rPc: [-0.75, -0.65, -0.1], lHc: [0.42, 0.12, 0.12], lPc: [0.5, -0.8, -0.35], hand: { palm: 0.5 }, thumb: [0.3, 0.3, -1], rF: [-0.25, -0.37], rFy: -0.5, lF: [0.2, 0.15], lFy: 0.2 });
  /** Caught, over that foot: the knee gives, the arms go on out and down. */
  const caught = W({ bX: -0.02, bZ: -0.14, bY: -0.19, pitch: -0.02, spX: 0.02, yaw: -0.2, hip: -0.06, spY: -0.06, hdX: 0.1, rHc: [-0.2, -0.05, 0.32], rPc: [-0.8, -0.6, 0], lHc: [0.32, -0.26, 0.18], lPc: [0.6, -0.5, -0.6], hand: { palm: 0.35 }, thumb: [0.4, 0.4, -0.8], rF: [-0.25, -0.37], rFy: -0.5, lF: [0.2, 0.15], lFy: 0.2 });
  /** Up again, the bare arm before him; he looks from it to the hero. */
  const shown = W({ bX: -0.02, bZ: -0.07, bY: -0.1, pitch: 0.02, spX: 0.0, yaw: -0.24, hip: -0.05, spY: -0.05, hdX: 0.1, rHc: [-0.06, -0.06, 0.33], rPc: [-0.75, -0.65, 0], lHc: [0.14, -0.38, 0.22], lPc: [0.6, -0.5, -0.6], hand: { palm: 0.25 }, thumb: [0.2, 0.6, -0.6], rF: [-0.27, -0.34], rFy: -0.5, lF: [0.22, 0.17], lFy: 0.2 });
  const skin = () => [[0.12, { ...mix(GUARD, look(0), 0.6), hdX: 0.3 }], [0.26, look(0)], [0.42, look(1)], [0.53, reach], [0.62, grip], [0.8, strain], [0.92, slip], [1, { ...torn, e: 'l' }], [1.38, { ...flung, e: 'o' }], [1.72, caught], [2, mix(caught, shown, 0.5)]];

  /** The guard, not sunk into: from phase 3 the jets take him off the floor as this ends (drawnFlight.js). */
  const light = { ...GUARD, bY: -0.12, rF: [-0.23, ANK, -0.17], lF: [0.21, ANK, 0.14] };

  // ---------------------------------------------------------------- weapons free
  /** Folded over it, the fists drawn in to the ribs, the shoulder that burns forward and down. `k` 0..1: how far. */
  const over = (k, p = {}) => W({
    bX: -0.01, bZ: -0.02 - 0.03 * k, bY: -0.24 - 0.08 * k, pitch: 0.28 + 0.12 * k, spX: 0.14 + 0.08 * k, yaw: -0.06, hip: 0.02, spY: 0.12 + 0.05 * k, hdX: 0.1 + 0.1 * k,
    rHc: [0.05 + 0.02 * k, -0.2, 0.26 - 0.03 * k], rPc: [-0.9, -0.3, -0.3], lHc: [0.02 - 0.02 * k, -0.25, 0.22 - 0.03 * k], lPc: [0.9, -0.3, -0.3],
    rF: [-0.22, -0.19], rFy: -0.4, lF: [0.2, 0.15], lFy: 0.22, ...p,
  });
  /** The hips come up under him first, the breast still down over the arms. */
  const rising = over(0.6, { bZ: 0.05, bY: -0.15, pitch: 0.24, spX: 0.2, yaw: -0.02, spY: 0.06, hdX: 0.1 });
  const burst = W({ bZ: 0.05, bY: -0.03, pitch: -0.04, spX: -0.04, yaw: -0.02, hip: 0, spY: 0, hdX: 0.06, rHc: [-0.2, -0.34, 0.2], rPc: [-0.7, 0.1, -0.7], lHc: [0.2, -0.34, 0.2], lPc: [0.7, 0.1, -0.7], hand: { palm: 0.5 }, thumb: [0.7, 0.2, -0.7], rF: [-0.22, -0.19], rFy: -0.4, lF: [0.2, 0.15], lFy: 0.22 });
  /** At his full height, the breast up, the arms thrown down and out from it. */
  const free = W({ bZ: 0.04, bY: 0.01, pitch: -0.12, spX: -0.16, yaw: -0.04, hip: 0, spY: 0, hdX: -0.1, rHc: [-0.38, -0.375, -0.02], rPc: [-0.6, 0.2, -0.75], lHc: [0.38, -0.375, -0.02], lPc: [0.6, 0.2, -0.75], hand: { palm: 0.7 }, thumb: [1, 0, 0.2], rF: [-0.22, -0.19], rFy: -0.4, lF: [0.2, 0.15], lFy: 0.22 });
  const down = W({ bZ: 0.0, bY: -0.12, pitch: 0.05, spX: 0.02, yaw: -0.14, hip: -0.02, spY: -0.02, hdX: -0.04, rHc: [-0.24, -0.4, 0.14], rPc: [-0.75, -0.2, -0.6], lHc: [0.24, -0.38, 0.18], lPc: [0.75, -0.2, -0.6], hand: { palm: 0.4 }, thumb: [0.8, 0.3, -0.4], rF: [-0.22, -0.19], rFy: -0.4, lF: [0.2, 0.15], lFy: 0.22 });
  const weapons = () => [[0.12, mix(GUARD, over(0), 0.45)], [0.3, over(0.2)], [0.5, over(0.65)], [0.7, over(0.85)], [0.89, over(1)], [0.95, rising], [1, { ...burst, e: 'l' }], [1.4, { ...free, e: 'o' }], [2, mix(free, down, 0.35)]];

  // ---------------------------------------------------------------- the true frame
  /** Up to his height, over both feet, the hands open at his sides, the face down. `k`: what the core draws in draws him in with it. */
  const quiet = (k, p = {}) => W({
    bX: 0, bZ: 0.0 - 0.01 * k, bY: 0.005 - 0.015 * k, pitch: 0.02 + 0.03 * k, spX: 0.02 + 0.14 * k, yaw: -0.08, hip: 0, spY: 0, hdX: 0.3 + 0.12 * k,
    rHc: [-0.1 - 0.02 * k, -0.51 + 0.05 * k, 0.06 + 0.1 * k], rPc: [-0.45, 0.1, -0.9], lHc: [0.1 + 0.02 * k, -0.51 + 0.05 * k, 0.06 + 0.1 * k], lPc: [0.45, 0.1, -0.9], hand: { palm: 0.25 }, thumb: [0.8, 0, 0.6],
    rF: [-0.17, -0.1], rFy: -0.3, lF: [0.16, 0.09], lFy: 0.2, ...p,
  });
  const vent = W({ bZ: 0.04, bY: 0.005, pitch: -0.06, spX: -0.08, yaw: -0.06, hip: 0, spY: 0, hdX: 0.1, rHc: [-0.2, -0.46, -0.02], rPc: [-0.5, 0.4, -0.75], lHc: [0.2, -0.46, -0.02], lPc: [0.5, 0.4, -0.75], hand: { palm: 0.5 }, thumb: [1, 0, 0.3], rF: [-0.17, -0.1], rFy: -0.3, lF: [0.16, 0.09], lFy: 0.2 });
  /** Bent back over it like a bow: the hips forward, the breast to the sky, the arms trailing behind. `k` 0..1. */
  const arch = (k) => W({ bZ: 0.05 + 0.03 * k, bY: 0.01, pitch: -0.08 - 0.06 * k, hipX: 0.06, spX: -0.16 - 0.08 * k, yaw: -0.04, hip: 0, spY: 0, hdX: -0.14 - 0.14 * k, rHc: [-0.3, -0.38, -0.16 - 0.06 * k], rPc: [-0.4, 0.5, -0.75], lHc: [0.3, -0.38, -0.16 - 0.06 * k], lPc: [0.4, 0.5, -0.75], hand: { palm: 0.6 }, thumb: [1, 0, 0.3], rF: [-0.17, -0.1], rFy: -0.3, lF: [0.16, 0.09], lFy: 0.2 });
  /** The breast comes down over the hips again, the head still back. */
  const back = W({ bZ: 0.01, bY: -0.07, pitch: 0.03, spX: 0.0, yaw: -0.14, hip: -0.02, spY: -0.02, hdX: -0.2, rHc: [-0.2, -0.44, 0.08], rPc: [-0.7, 0.0, -0.7], lHc: [0.18, -0.4, 0.14], lPc: [0.7, 0.0, -0.7], hand: { palm: 0.35 }, thumb: [0.8, 0.2, 0], rF: [-0.2, -0.14], rFy: -0.35, lF: [0.18, 0.11], lFy: 0.2 });
  const frame = () => [[0.1, { ...mix(GUARD, quiet(0), 0.4), hdX: 0.16 }], [0.28, quiet(0)], [0.55, quiet(0.35)], [0.78, quiet(0.8)], [0.93, quiet(1)], [1, { ...vent, e: 'l' }], [1.38, { ...arch(0.8), e: 'o' }], [1.7, arch(1)], [2, mix(arch(1), back, 0.4)]];

  return {
    skinBreaks: { beats: { 0: skin }, recovery: () => [[0.42, shown], [1, GUARD]] },
    weaponsFree: { beats: { 0: weapons }, recovery: () => [[0.5, down], [1, light]] },
    trueFrame: { beats: { 0: frame }, recovery: () => [[0.5, back], [1, light]] },
  };
}
