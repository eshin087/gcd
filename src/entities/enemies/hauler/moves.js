// The Hauler's attack poses (the fight, ADR-hauler-fight): keyed offsets added to the robot's joints over its
// pose, played by Hauler.doAct. Content is data: [joint, 'p' | 'r', axis] and [t (s), value] keys, Hermite
// through them (fold.js sampleKeys). R is its right side (-x), L its left; a shoulder's rotation about x
// below 0 swings the arm forward, an elbow's below 0 brings the forearm up and forward; the waist's turn
// about y above 0 brings the right shoulder forward.
//
// Every strike is cocked, held, snapped and followed through (ANIMATION.md): the windup ends on the key the
// boss's move names as `at` (tuning.js), the snap is the next ~0.15 s.

const k = (...keys) => keys;

export const ACTS = {
  // a right haymaker: the torso winds back, the right arm cocked, then the whole body turns through it
  haymaker: {
    dur: 1.15,
    tracks: [
      { add: ['waist', 'r', 1], keys: k([0, 0], [0.7, -0.5], [0.85, 0.55], [0.95, 0.42], [1.15, 0]) },
      { add: ['waist', 'r', 0], keys: k([0, 0], [0.7, -0.1], [0.85, 0.24], [0.967, 0.16], [1.15, 0]) },
      { add: ['shR', 'r', 0], keys: k([0, 0], [0.7, 0.6], [0.85, -1.55], [0.95, -1.4], [1.15, 0]) },
      { add: ['elR', 'r', 0], keys: k([0, 0], [0.7, -1.25], [0.85, -0.1], [0.967, -0.25], [1.15, 0]) },
      { add: ['shL', 'r', 0], keys: k([0, 0], [0.7, -0.45], [0.85, 0.4], [1.15, 0]) },
      { add: ['elL', 'r', 0], keys: k([0, 0], [0.7, -0.6], [1.15, 0]) },
      { add: ['hips', 'p', 1], keys: k([0, 0], [0.7, -0.22], [0.867, -0.1], [1.15, 0]) },
      { add: ['hipL', 'r', 0], keys: k([0, 0], [0.7, 0.1], [0.85, -0.35], [0.967, -0.3], [1.15, 0]) },
      { add: ['knL', 'r', 0], keys: k([0, 0], [0.85, 0.35], [1.15, 0]) },
    ],
  },
  // a left jab, then the right fist brought down overhead with the body dropping behind it
  combo: {
    dur: 1.95,
    tracks: [
      { add: ['shL', 'r', 0], keys: k([0, 0], [0.67, 0.32], [0.85, -1.5], [1.05, -1.3], [1.2, -0.3], [1.85, 0]) },
      { add: ['elL', 'r', 0], keys: k([0, 0], [0.67, -1.3], [0.85, -0.1], [1.05, -0.3], [1.25, -0.8], [1.85, 0]) },
      { add: ['waist', 'r', 1], keys: k([0, 0], [0.67, 0.32], [0.85, -0.35], [1.1, -0.2], [1.5, -0.45], [1.65, 0.4], [1.755, 0.3], [1.95, 0]) },
      { add: ['shR', 'r', 0], keys: k([0, 0], [0.9, 0], [1.47, -2.75], [1.65, -1.1], [1.77, -0.95], [1.95, 0]) },
      { add: ['elR', 'r', 0], keys: k([0, 0], [1.2, 0], [1.47, -0.95], [1.65, -0.1], [1.95, 0]) },
      { add: ['waist', 'r', 0], keys: k([0, 0], [1.47, -0.16], [1.65, 0.36], [1.77, 0.3], [1.95, 0]) },
      { add: ['hips', 'p', 1], keys: k([0, 0], [1.5, 0.05], [1.65, -0.5], [1.785, -0.32], [1.95, 0]) },
      { add: ['knL', 'r', 0], keys: k([0, 0], [1.5, 0], [1.65, 0.45], [1.785, 0.35], [1.95, 0]) },
      { add: ['knR', 'r', 0], keys: k([0, 0], [1.5, 0], [1.65, 0.45], [1.785, 0.35], [1.95, 0]) },
    ],
  },
  // a stomp: the right knee pulled high, held, and the foot driven into the floor (a shock round it)
  stomp: {
    dur: 1.75, // (was 1.35: the knee held 0.4 s longer for the black charge, ADR-combat-standard)
    tracks: [
      { add: ['hipR', 'r', 0], keys: k([0, 0], [0.85, -1.3], [1.42, -1.38], [1.48, 0.05], [1.564, 0], [1.75, 0]) },
      { add: ['knR', 'r', 0], keys: k([0, 0], [0.85, 1.5], [1.42, 1.52], [1.48, 0.12], [1.75, 0]) },
      { add: ['anR', 'r', 0], keys: k([0, 0], [0.85, -0.3], [1.42, -0.3], [1.48, 0], [1.75, 0]) },
      { add: ['waist', 'r', 0], keys: k([0, 0], [0.85, -0.16], [1.42, -0.16], [1.48, 0.26], [1.595, 0.16], [1.75, 0]) },
      { add: ['shL', 'r', 2], keys: k([0, 0], [0.85, 0.55], [1.42, 0.55], [1.48, 0.18], [1.75, 0]) },
      { add: ['shR', 'r', 2], keys: k([0, 0], [0.85, -0.55], [1.42, -0.55], [1.48, -0.18], [1.75, 0]) },
      { add: ['hips', 'p', 1], keys: k([0, 0], [0.85, 0.28], [1.42, 0.28], [1.48, -0.4], [1.595, -0.22], [1.75, 0]) },
      { add: ['knL', 'r', 0], keys: k([0, 0], [0.85, 0], [1.42, 0], [1.48, 0.5], [1.595, 0.3], [1.75, 0]) },
    ],
  },
  // the arm cannon: the right arm brought up level at the hero, the fist slid back into the forearm (the
  // muzzle), the torso turned into it; held while it fires (the boss lets it go)
  aim: {
    dur: 99,
    tracks: [
      { add: ['shR', 'r', 0], keys: k([0, 0], [0.32, -1.55], [99, -1.55]) },
      { add: ['elR', 'r', 0], keys: k([0, 0], [0.18, -0.7], [0.32, 0], [99, 0]) },
      { add: ['fistR', 'p', 1], keys: k([0, 0], [0.28, 0.95], [99, 0.95]) },
      { add: ['waist', 'r', 1], keys: k([0, 0], [0.32, 0.38], [99, 0.38]) },
      { add: ['shL', 'r', 0], keys: k([0, 0], [0.32, 0.3], [99, 0.3]) },
      { add: ['elL', 'r', 0], keys: k([0, 0], [0.32, -0.9], [99, -0.9]) },
      { add: ['hips', 'p', 1], keys: k([0, 0], [0.32, -0.15], [99, -0.15]) },
      { add: ['hipL', 'r', 0], keys: k([0, 0], [0.32, -0.25], [99, -0.25]) },
      { add: ['knL', 'r', 0], keys: k([0, 0], [0.32, 0.3], [99, 0.3]) },
    ],
  },
  // the missile rain: it braces, leans in, the back plates swing open and the stacks stand up behind it
  // (the missiles go up out of them); held while it fires
  launch: {
    dur: 99,
    tracks: [
      { add: ['waist', 'r', 0], keys: k([0, 0], [0.32, 0.38], [99, 0.38]) },
      { add: ['hips', 'p', 1], keys: k([0, 0], [0.32, -0.5], [99, -0.5]) },
      { add: ['knL', 'r', 0], keys: k([0, 0], [0.32, 0.65], [99, 0.65]) },
      { add: ['knR', 'r', 0], keys: k([0, 0], [0.32, 0.65], [99, 0.65]) },
      { add: ['hipL', 'r', 0], keys: k([0, 0], [0.32, -0.35], [99, -0.35]) },
      { add: ['hipR', 'r', 0], keys: k([0, 0], [0.32, -0.35], [99, -0.35]) },
      { add: ['shL', 'r', 2], keys: k([0, 0], [0.32, 0.5], [99, 0.5]) },
      { add: ['shR', 'r', 2], keys: k([0, 0], [0.32, -0.5], [99, -0.5]) },
      { add: ['bpL', 'r', 0], keys: k([0, 0], [0.32, -0.55], [99, -0.55]) },
      { add: ['bpR', 'r', 0], keys: k([0, 0], [0.32, -0.55], [99, -0.55]) },
    ],
  },
  // the waking: it straightens, the arms thrown wide, the head back (the visor lights), and settles
  rise: {
    dur: 2.4,
    tracks: [
      { add: ['hips', 'p', 1], keys: k([0, -0.9], [0.6, -0.9], [1.3, 0.1], [1.6, 0], [2.4, 0]) },
      { add: ['knL', 'r', 0], keys: k([0, 1.0], [0.6, 1.0], [1.3, 0], [2.4, 0]) },
      { add: ['knR', 'r', 0], keys: k([0, 1.0], [0.6, 1.0], [1.3, 0], [2.4, 0]) },
      { add: ['hipL', 'r', 0], keys: k([0, -0.5], [0.6, -0.5], [1.3, 0], [2.4, 0]) },
      { add: ['hipR', 'r', 0], keys: k([0, -0.5], [0.6, -0.5], [1.3, 0], [2.4, 0]) },
      { add: ['waist', 'r', 0], keys: k([0, 0.5], [0.6, 0.5], [1.3, -0.2], [1.9, -0.25], [2.4, 0]) },
      { add: ['neck', 'r', 0], keys: k([0, 0.5], [1.0, 0.4], [1.4, -0.4], [1.9, -0.4], [2.4, 0]) },
      { add: ['shL', 'r', 2], keys: k([0, 0], [1.1, 0], [1.4, 0.9], [1.9, 0.85], [2.4, 0]) },
      { add: ['shR', 'r', 2], keys: k([0, 0], [1.1, 0], [1.4, -0.9], [1.9, -0.85], [2.4, 0]) },
    ],
  },
  // knocked back on its heels (its last blow parried)
  recoil: {
    dur: 0.75,
    tracks: [
      { add: ['waist', 'r', 0], keys: k([0, 0], [0.12, -0.3], [0.45, -0.15], [0.75, 0]) },
      { add: ['hips', 'p', 2], keys: k([0, 0], [0.12, -0.35], [0.75, 0]) },
      { add: ['neck', 'r', 0], keys: k([0, 0], [0.12, -0.3], [0.75, 0]) },
    ],
  },
  // its posture broken: it sags to one knee, steam and sparks, the visor dim (held by the boss)
  broken: {
    dur: 99,
    tracks: [
      { add: ['hips', 'p', 1], keys: k([0, 0], [0.35, -1.0], [0.6, -0.9]) },
      { add: ['knL', 'r', 0], keys: k([0, 0], [0.35, 1.5], [0.6, 1.4]) },
      { add: ['hipL', 'r', 0], keys: k([0, 0], [0.35, -0.9], [0.6, -0.85]) },
      { add: ['knR', 'r', 0], keys: k([0, 0], [0.35, 0.8], [0.6, 0.75]) },
      { add: ['hipR', 'r', 0], keys: k([0, 0], [0.35, 0.3], [0.6, 0.25]) },
      { add: ['waist', 'r', 0], keys: k([0, 0], [0.35, 0.55], [0.6, 0.5]) },
      { add: ['neck', 'r', 0], keys: k([0, 0], [0.35, 0.5], [0.6, 0.45]) },
      { add: ['shL', 'r', 0], keys: k([0, 0], [0.35, -0.4], [0.6, -0.35]) },
      { add: ['shR', 'r', 0], keys: k([0, 0], [0.35, -0.2], [0.6, -0.15]) },
    ],
  },
  // its death: down on both knees, then forward onto its fists
  fall: {
    dur: 99,
    tracks: [
      { add: ['hips', 'p', 1], keys: k([0, 0], [0.5, -1.6], [1.2, -1.7]) },
      { add: ['knL', 'r', 0], keys: k([0, 0], [0.5, 1.9], [1.2, 1.9]) },
      { add: ['knR', 'r', 0], keys: k([0, 0], [0.55, 1.9], [1.2, 1.9]) },
      { add: ['hipL', 'r', 0], keys: k([0, 0], [0.5, -0.4], [1.2, -0.3]) },
      { add: ['hipR', 'r', 0], keys: k([0, 0], [0.55, -0.4], [1.2, -0.3]) },
      { add: ['waist', 'r', 0], keys: k([0, 0], [0.5, 0.3], [1.1, 0.9], [1.4, 0.85]) },
      { add: ['shL', 'r', 0], keys: k([0, 0], [0.8, 0], [1.1, -0.9], [1.4, -0.85]) },
      { add: ['shR', 'r', 0], keys: k([0, 0], [0.8, 0], [1.1, -0.9], [1.4, -0.85]) },
      { add: ['neck', 'r', 0], keys: k([0, 0], [1.1, 0.6], [1.4, 0.55]) },
    ],
  },
};
