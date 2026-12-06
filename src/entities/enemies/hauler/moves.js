// The Hauler's attack poses (the fight, ADR-hauler-fight): keyed offsets added to the robot's joints over its
// pose, played by Hauler.doAct. Content is data: [joint, 'p' | 'r', axis] and [t (s), value] keys, Hermite
// through them (fold.js sampleKeys). R is its right side (-x), L its left; a shoulder's rotation about x
// below 0 swings the arm forward, an elbow's below 0 brings the forearm up and forward; the waist's turn
// about y above 0 brings the right shoulder forward.
//
// Every strike is cocked, held, snapped and followed through (ANIMATION.md): the windup ends on the key the
// boss's move names as `at` (tuning.js), the snap is the next ~0.15 s.

import { lookOf } from '../duelist/lookSwitch.js';
import { TRIPO_ACTS } from './tripoMoves.js';

const k = (...keys) => keys;

export const ACTS = {
  // the Tripo body's boxing and kicks (clips, not keyed offsets: tripoMoves.js; ?haulerBody=tripo only)
  ...TRIPO_ACTS,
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
  // a stomp (`?stompWind=`, STOMP_WIND below; read at each stomp's start)
  get stomp() {
    return STOMP_WIND[lookOf('stompWind', 'a')] ?? STOMP_TODAY;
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

// ---- THE STOMP'S WIND-UP (`?stompWind=0|a|b|c`; the owner's note 2026-12-04 on the black Stomp: "make the wind up
// animation more scarier and epic"; the owner picked a, heavier, 2026-12-05, ADR-stomp-wind). The timing is the black blow's and is the same in every option (tuning.js:
// the foot lands at 1.45, the cue 0.35 s before it, the knee held from 0.9 to the snap at 1.42 -> 1.48); only the
// motion of the wind-up changes. '0': the stomp before, the knee pulled up, the arms a little out, held.
//   a  HEAVIER (the default): it first sinks its weight into both legs (hunched, the head down at the hero), then the knee comes
//      up higher, the chest arches back and the arms open wide; the hold creeps higher; the slam drives the whole
//      body down after the foot.
//   (turned down 2026-12-05, kept behind the switch:)
//   b  THE ROAR: a's legs, but the arms are flung up overhead and the head thrown back as the knee rises; at the cue
//      the head snaps down to stare at the hero and the raised body shivers; both fists hammer down with the foot.
//   c  THE SHIKO: the weight sinks, then the leg swings high out to its side, the body leaning far over the standing
//      leg, the arms out for balance; held; the leg chops down from the side into a wide sumo squat.
// The standing (left) foot stays on the floor through each crouch: plant(d) is the hip / knee / ankle bend that
// lowers the hips by d with the foot under them (thigh 1.35, shin 1.5, the robot's units).
const STOMP_TODAY = {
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
  };

/** The left leg's bend that lowers the hips by d with the foot flat, straight under the hip: [hip, knee, ankle]. */
function plant(d) {
  const L1 = 1.35, L2 = 1.5;
  let lo = 0, hi = 1.5;
  for (let i = 0; i < 40; i++) {
    const a = (lo + hi) / 2, b = Math.asin((L1 * Math.sin(a)) / L2);
    if (L1 * Math.cos(a) + L2 * Math.cos(b) > L1 + L2 - d) lo = a;
    else hi = a;
  }
  const b = Math.asin((L1 * Math.sin(lo)) / L2);
  return [-lo, lo + b, -b];
}
/** The keys of a held value that shivers: from t0 to t1, round base, +-amp every `step` s (the strain of the hold). */
function shiver(t0, t1, base0, base1, amp, step = 0.05) {
  const out = [];
  for (let t = t0, i = 0; t < t1 - 1e-6; t += step, i++) out.push([t, base0 + (base1 - base0) * ((t - t0) / (t1 - t0)) + (i % 2 ? amp : -amp) * Math.min(1, (t - t0) / 0.2)]);
  out.push([t1, base1]);
  return out;
}
// the left leg's three tracks through a list of [t, hips drop] keys
const legL = (drops) => {
  const at = (j) => drops.map(([t, d]) => [t, d ? plant(d)[j] : 0]);
  return [
    { add: ['hipL', 'r', 0], keys: at(0) },
    { add: ['knL', 'r', 0], keys: at(1) },
    { add: ['anL', 'r', 0], keys: at(2) },
  ];
};
const P3 = plant(0.3);
// the times every option shares: the load, the knee at its peak, the cue, the last held key, the foot down, the end
const LD = 0.3, PK = 0.9, CUE = 1.1, HELD = 1.42, DOWN = 1.48, END = 1.75;
const DROPS = [[0, 0], [LD, 0.3], [PK, 0], [HELD, 0], [DOWN, 0.5], [1.56, 0.42], [END, 0]];

const STOMP_WIND = {
  a: {
    dur: END,
    tracks: [
      { add: ['hips', 'p', 1], keys: k([0, 0], [LD, -0.3], [PK, 0], [HELD, 0], [DOWN, -0.5], [1.56, -0.42], [END, 0]) },
      ...legL(DROPS),
      { add: ['hipR', 'r', 0], keys: k([0, 0], [LD, P3[0]], [PK, -1.95], [HELD, -2.05], [DOWN, -0.25], [1.56, -0.3], [END, 0]) },
      { add: ['knR', 'r', 0], keys: k([0, 0], [LD, P3[1]], [PK, 2.2], [HELD, 2.3], [DOWN, 0.6], [1.56, 0.66], [END, 0]) },
      { add: ['anR', 'r', 0], keys: k([0, 0], [LD, P3[2]], [PK, -0.35], [HELD, -0.38], [DOWN, -0.35], [END, 0]) },
      { add: ['waist', 'r', 0], keys: k([0, 0], [LD, 0.2], [PK, -0.32], [HELD, -0.4], [DOWN, 0.45], [1.6, 0.34], [END, 0]) },
      { add: ['neck', 'r', 0], keys: k([0, 0], [LD, 0.22], [PK, 0.3], [HELD, 0.36], [DOWN, 0.1], [END, 0]) },
      { add: ['shL', 'r', 2], keys: k([0, 0], [LD, 0.25], [PK, 1.0], [HELD, 1.1], [DOWN, 0.3], [END, 0]) },
      { add: ['shR', 'r', 2], keys: k([0, 0], [LD, -0.25], [PK, -1.0], [HELD, -1.1], [DOWN, -0.3], [END, 0]) },
      { add: ['shL', 'r', 0], keys: k([0, 0], [LD, -0.2], [PK, 0.25], [HELD, 0.3], [DOWN, -0.45], [END, 0]) },
      { add: ['shR', 'r', 0], keys: k([0, 0], [LD, -0.2], [PK, 0.25], [HELD, 0.3], [DOWN, -0.45], [END, 0]) },
      { add: ['elL', 'r', 0], keys: k([0, 0], [LD, -0.45], [PK, -0.7], [HELD, -0.75], [DOWN, -0.3], [END, 0]) },
      { add: ['elR', 'r', 0], keys: k([0, 0], [LD, -0.45], [PK, -0.7], [HELD, -0.75], [DOWN, -0.3], [END, 0]) },
    ],
  },
  b: {
    dur: END,
    tracks: [
      { add: ['hips', 'p', 1], keys: k([0, 0], [LD, -0.3], [PK, 0], [HELD, 0], [DOWN, -0.55], [1.56, -0.46], [END, 0]) },
      ...legL([[0, 0], [LD, 0.3], [PK, 0], [HELD, 0], [DOWN, 0.55], [1.56, 0.46], [END, 0]]),
      { add: ['hipR', 'r', 0], keys: k([0, 0], [LD, P3[0]], [PK, -1.95], [HELD, -2.05], [DOWN, -0.25], [1.56, -0.3], [END, 0]) },
      { add: ['knR', 'r', 0], keys: k([0, 0], [LD, P3[1]], [PK, 2.2], [HELD, 2.3], [DOWN, 0.6], [1.56, 0.66], [END, 0]) },
      { add: ['anR', 'r', 0], keys: k([0, 0], [LD, P3[2]], [PK, -0.35], [HELD, -0.38], [DOWN, -0.35], [END, 0]) },
      { add: ['waist', 'r', 0], keys: k([0, 0], [LD, 0.2], [PK, -0.42], [CUE, -0.4], [HELD, -0.36], [DOWN, 0.55], [1.6, 0.42], [END, 0]) },
      { add: ['waist', 'r', 2], keys: [[0, 0], ...shiver(PK, HELD, 0, 0, 0.03)] },
      // the head thrown back as the arms go up, then down at the hero on the cue: it looks at him before it stamps
      { add: ['neck', 'r', 0], keys: k([0, 0], [LD, 0.22], [0.75, -0.45], [0.98, -0.45], [CUE, 0.38], [HELD, 0.4], [DOWN, 0.15], [END, 0]) },
      { add: ['shL', 'r', 0], keys: [[0, 0], [LD, -0.2], [PK, -2.55], ...shiver(0.95, HELD, -2.55, -2.65, 0.05), [DOWN, -0.6], [1.6, -0.5], [END, 0]] },
      { add: ['shR', 'r', 0], keys: [[0, 0], [LD, -0.2], [PK, -2.55], ...shiver(0.95, HELD, -2.55, -2.65, 0.05), [DOWN, -0.6], [1.6, -0.5], [END, 0]] },
      { add: ['shL', 'r', 2], keys: k([0, 0], [LD, 0.25], [PK, 0.75], [HELD, 0.7], [DOWN, 0.25], [END, 0]) },
      { add: ['shR', 'r', 2], keys: k([0, 0], [LD, -0.25], [PK, -0.75], [HELD, -0.7], [DOWN, -0.25], [END, 0]) },
      // (the elbows folded: two fists raised over the head; straight up, the forearms read as its arm cannon aimed)
      { add: ['elL', 'r', 0], keys: k([0, 0], [LD, -0.45], [PK, -1.35], [HELD, -1.45], [DOWN, -0.1], [END, 0]) },
      { add: ['elR', 'r', 0], keys: k([0, 0], [LD, -0.45], [PK, -1.35], [HELD, -1.45], [DOWN, -0.1], [END, 0]) },
    ],
  },
  c: {
    dur: END,
    tracks: [
      { add: ['hips', 'p', 1], keys: k([0, 0], [LD, -0.3], [PK, 0], [HELD, 0], [DOWN, -0.6], [1.56, -0.5], [END, 0]) },
      // the hips slide over the standing foot (to its left, +x), the standing leg leaning in to keep the foot put
      { add: ['hips', 'p', 0], keys: k([0, 0], [LD, 0.05], [PK, 0.32], [HELD, 0.34], [DOWN, 0.05], [END, 0]) },
      { add: ['hipL', 'r', 2], keys: k([0, 0], [LD, -0.015], [PK, -0.11], [HELD, -0.115], [DOWN, -0.02], [END, 0]) },
      { add: ['anL', 'r', 2], keys: k([0, 0], [LD, 0.015], [PK, 0.11], [HELD, 0.115], [DOWN, 0.02], [END, 0]) },
      ...legL([[0, 0], [LD, 0.3], [PK, 0], [HELD, 0], [DOWN, 0.6], [1.56, 0.5], [END, 0]]),
      // the right leg swung up and out to its side, the knee bent; it chops down from the side
      { add: ['hipR', 'r', 2], keys: k([0, 0], [LD, -0.05], [PK, -1.15], [HELD, -1.28], [DOWN, -0.22], [1.56, -0.26], [END, 0]) },
      { add: ['hipR', 'r', 0], keys: k([0, 0], [LD, P3[0]], [PK, -0.75], [HELD, -0.8], [DOWN, -0.45], [1.56, -0.5], [END, 0]) },
      { add: ['knR', 'r', 0], keys: k([0, 0], [LD, P3[1]], [PK, 1.05], [HELD, 1.1], [DOWN, 0.95], [1.56, 1.0], [END, 0]) },
      { add: ['anR', 'r', 0], keys: k([0, 0], [LD, P3[2]], [PK, -0.25], [HELD, -0.25], [DOWN, -0.5], [END, 0]) },
      { add: ['anR', 'r', 2], keys: k([0, 0], [PK, 0.5], [HELD, 0.55], [DOWN, 0.2], [END, 0]) },
      // the body leans far over the standing leg, the head kept level, staring at the hero
      { add: ['waist', 'r', 2], keys: k([0, 0], [LD, -0.04], [PK, -0.38], [HELD, -0.42], [DOWN, 0.06], [1.6, 0.02], [END, 0]) },
      { add: ['waist', 'r', 0], keys: k([0, 0], [LD, 0.2], [PK, 0.05], [HELD, 0.02], [DOWN, 0.42], [1.6, 0.32], [END, 0]) },
      { add: ['neck', 'r', 2], keys: k([0, 0], [PK, 0.3], [HELD, 0.33], [DOWN, -0.04], [END, 0]) },
      { add: ['neck', 'r', 0], keys: k([0, 0], [LD, 0.22], [PK, 0.25], [HELD, 0.3], [DOWN, 0.1], [END, 0]) },
      { add: ['shL', 'r', 2], keys: k([0, 0], [LD, 0.25], [PK, 0.75], [HELD, 0.8], [DOWN, 0.35], [END, 0]) },
      { add: ['shR', 'r', 2], keys: k([0, 0], [LD, -0.25], [PK, -1.15], [HELD, -1.25], [DOWN, -0.35], [END, 0]) },
      { add: ['shL', 'r', 0], keys: k([0, 0], [LD, -0.2], [PK, -0.2], [HELD, -0.2], [DOWN, -0.7], [END, 0]) },
      { add: ['shR', 'r', 0], keys: k([0, 0], [LD, -0.2], [PK, 0.1], [HELD, 0.1], [DOWN, -0.7], [END, 0]) },
      { add: ['elL', 'r', 0], keys: k([0, 0], [LD, -0.45], [PK, -0.5], [HELD, -0.55], [DOWN, -0.2], [END, 0]) },
      { add: ['elR', 'r', 0], keys: k([0, 0], [LD, -0.45], [PK, -0.35], [HELD, -0.4], [DOWN, -0.2], [END, 0]) },
    ],
  },
};
