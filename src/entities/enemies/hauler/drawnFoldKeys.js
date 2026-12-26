// How the Hauler goes down into a form and gets up out of it, for the eye (drawnFold.js; `?anatomy=`, the piece `hauler`).
// Content is data. The forms' own poses, the kits (the plates only a form needs) and every time are fold.js's; here is what his
// body does meanwhile. Times are shares of the old fold (0 its start, 1 its end; a way back up runs on to `end`, once he is the
// robot again). Lengths in metres of the game in the frame of his root: y up, z ahead, x to his left; a key [t, v, 1] is
// measured from the form's own pelvis.
//
//   y, z     the pelvis over the road and ahead of his root; rx its nod (PI / 2 = face down, PI = head down)
//   lean     the trunk's pitch over the road (forward > 0); the block's trunk goes from it to the form's own by `to.trunk`
//   arms     his arms while they are the robot's: { swing (back > 0), out, bend }; `apart` the right one swings the other way,
//            by that share
//   legs     per leg [from, to]: in the air between its foot on the road and its place in the form (on the way in the right one goes
//            first, or the left one with everything of the two changed over: drawnFold.js `_bear`). `foot` where the foot comes down
//            in a way back: [x, z, heading]
//   wheel    per leg: when its wheels (belts) come out, or go in
//   blades   [from, to]: when the helicopter's blades fold down his back (the outer half slides in ahead of them)
//   trail    the second foot, once it is behind him, stays on the road that much longer (ahead of him it has to pass under his hips
//            before they are down)
//   under    a foot is drawn in under him along the road, not laid back; `slow` a leg that has farther to go turns over evenly
//   cone     [from, to]: when the missile's cone lets go of the road (until then its tip stays in it, however long that makes it)
//   to       per part [from, to]: when it goes over from the robot's build to the form's (its lengths and places)
//   x        per part [from, to]: when its plates change over (the robot's draw in, the vehicle's come out over them)
//   head     when the head goes into the chest, or comes out of it
//   low      killed, he gets no higher in a way back than this: [from, y, lean] (or than the blow finds him)
//   dip      he springs off out of a crouch that is over by then: the quicker the fold, the shallower (FOLD.dip)
//   kneel    ... and killed on his wheels, the legs that still lie on the road stay there: his body over them (`thigh`: how
//            far his thighs lean ahead over the knees, rad, from where they are)

/** Onto the wheels: he sinks, one leg goes back onto the road on its shin's wheels, then the other, and he comes down onto
 *  the front axle between them. */
const DOWN = {
  y: [[0, 3.7], [0.1, 3.4], [0.2, 3.02], [0.3, 2.6], [0.42, 2.0], [0.53, 1.26], [0.61, 0.07, 1], [0.68, -0.06, 1], [0.79, 0.03, 1], [0.9, 0, 1], [1, 0, 1]],
  z: [[0, 0], [0.12, 0.1], [0.3, 0.55], [0.46, -0.36, 1], [0.64, 0, 1], [1, 0, 1]],
  rx: [[0, 0], [0.12, 0.12], [0.28, 0.26], [0.45, 0.16], [0.6, 0.02, 1], [0.68, 0.035, 1], [0.8, -0.015, 1], [0.92, 0, 1]],
  lean: [[0, 0], [0.14, 0.3], [0.3, 0.44], [0.46, 0.24], [0.6, 0.03], [0.7, 0.05], [0.85, 0]],
  arms: { swing: [[0, 0], [0.16, 0.25], [0.34, 0.75], [0.6, 0.5]], out: [[0, 0], [0.2, 0.22], [0.5, 0.05]], bend: [[0, 0], [0.16, -0.5], [0.4, -0.7], [0.6, 0]] },
  legs: { R: [0.04, 0.5], L: [0.18, 0.76] },
  trail: 0.14,
  wheel: { R: [0.3, 0.48], L: [0.5, 0.68] },
  to: { trunk: [0.22, 0.6], armL: [0.22, 0.6], armR: [0.2, 0.58], legR: [0.22, 0.48], legL: [0.4, 0.68] },
  x: { pelvis: [0.12, 0.27], trunk: [0.1, 0.27], armL: [0.12, 0.29], armR: [0.1, 0.27], legR: [0.12, 0.3], legL: [0.3, 0.48] },
  head: [0.03, 0.22],
};
/** (The tank's belts are longer than his shins: they come out once those lie flat, and are in before they lift. The bike's legs
 *  are short and close together: they take longer.) */
const TANK_DOWN = { ...DOWN, wheel: { R: [0.4, 0.56], L: [0.64, 0.82] } };
const BIKE_DOWN = { ...DOWN, legs: { R: [0.04, 0.57], L: [0.22, 0.82] }, wheel: { R: [0.34, 0.52], L: [0.6, 0.8] } };

/** Killed on his wheels he rears up on his shins and no foot gets under him: the wheels go in, the feet turn onto their toes, and
 *  he is on his knees by the time he is the robot (drawnTuning.js, the act `fall`, goes on from there). */
const KNEEL = {
  thigh: { from: 0.02, to: 0.62, at: 0.05 },
  rx: [[0, 0, 1], [0.05, 0.03, 1], [0.14, -0.16], [0.26, -0.18], [0.42, -0.08], [0.7, 0.04], [1, 0.03], [1.3, 0.03]],
  lean: [[0, 0], [0.05, 0.04], [0.16, -0.16], [0.34, -0.2], [0.52, -0.1], [0.74, 0.12], [1, 0.08], [1.3, 0.08]],
  arms: { swing: [[0.3, 0.5], [0.5, 0.1], [0.75, -0.12], [1, 0]], out: [[0.3, 0.1], [0.5, 0.3], [0.8, 0.22], [1, 0.12]], bend: [[0.3, -0.2], [0.55, -0.5], [0.85, -0.3], [1, -0.2]] },
};

/** Back up: he rears up over the wheels on his shins, one leg swings through and plants its foot; his weight goes over that one before the
 *  other leg leaves the road, and comes back between the two as that foot is down. The wheels go in as their leg leaves the road. */
const UP = {
  y: [[0, 0, 1], [0.05, -0.05, 1], [0.12, 0.98], [0.21, 1.46], [0.3, 1.88], [0.38, 2.05], [0.48, 2.16], [0.6, 2.4], [0.74, 2.76], [0.88, 3.1], [1.04, 3.4], [1.2, 3.6], [1.36, 3.7]],
  z: [[0, 0, 1], [0.08, 0.02, 1], [0.2, 1.05], [0.34, 0.72], [0.5, 0.58], [0.7, 0.5], [0.88, 0.3], [1.08, 0.08], [1.28, 0]],
  rx: [[0, 0, 1], [0.05, 0.03, 1], [0.14, -0.16], [0.26, -0.18], [0.4, -0.06], [0.6, 0.06], [0.76, 0.12], [0.95, 0.06], [1.25, 0]],
  lean: [[0, 0], [0.05, 0.04], [0.16, -0.16], [0.34, -0.16], [0.5, 0.02], [0.68, 0.2], [0.88, 0.17], [1.14, 0.04], [1.36, 0]],
  arms: { swing: [[0.3, 0.5], [0.46, -0.25], [0.7, -0.35], [1.0, -0.1], [1.3, 0]], out: [[0.3, 0.1], [0.5, 0.42], [0.8, 0.36], [1.3, 0]], bend: [[0.3, -0.2], [0.55, -0.7], [0.85, -0.6], [1.3, 0]] },
  legs: { L: [0.14, 0.52], R: [0.5, 0.86] },
  wheel: { L: [0.1, 0.27], R: [0.4, 0.57] },
  foot: { L: [0.8, 0.85, 0.24], R: [-0.78, -0.5, -0.3] },
  apart: 0.8,
  to: { trunk: [0.08, 0.4], armL: [0.16, 0.48], armR: [0.18, 0.5], legL: [0.06, 0.3], legR: [0.14, 0.5] },
  x: { pelvis: [0.38, 0.55], trunk: [0.37, 0.54], armL: [0.42, 0.6], armR: [0.44, 0.62], legL: [0.3, 0.46], legR: [0.57, 0.73] },
  head: [0.4, 0.62],
  end: 1.36,
  low: [0.4, 2.3, 0.3],
  kneel: KNEEL,
};
const TANK_UP = { ...UP, wheel: { L: [0.05, 0.21], R: [0.36, 0.53] } };

const DOWNED = Math.PI / 2, TURNED = Math.PI;

/** The jet: a crouch, both feet on the road until his legs are straight, and off it; in the air he goes over onto his face and
 *  his legs trail back into the tail. */
const JET_IN = {
  dip: 0.26,
  y: [[0, 3.7], [0.05, 3.5], [0.1, 3.12], [0.15, 2.96], [0.21, 3.22], [0.3, 4.1], [0.42, 5.02], [0.57, 5.6], [0.76, 0, 1], [1, 0, 1]],
  z: [[0, 0], [0.12, -0.08], [0.26, 0.2], [0.45, 0.2, 1], [0.7, 0, 1], [1, 0, 1]],
  rx: [[0, 0], [0.1, 0.2], [0.2, 0.28], [0.3, 0.5], [0.45, 1.1], [0.62, 1.6], [0.75, 0, 1], [1, 0, 1]],
  lean: [[0, 0], [0.1, 0.4], [0.16, 0.48], [0.25, 0.3], [0.35, 0.55], [0.5, 1.22], [0.65, 1.58], [1, DOWNED]],
  arms: { swing: [[0, 0], [0.22, 0.5], [0.36, 0.34], [0.56, 0]], out: [[0, 0], [0.22, 0.3], [0.36, 0.26], [0.56, 0]], bend: [[0, 0], [0.22, -0.42], [0.36, -0.2], [0.56, 0]] },
  legs: { R: [0.29, 0.74], L: [0.31, 0.8] },
  to: { trunk: [0.26, 0.56], armL: [0.26, 0.56], armR: [0.26, 0.56], legR: [0.3, 0.6], legL: [0.34, 0.64] },
  x: { pelvis: [0.26, 0.42], trunk: [0.22, 0.38], armL: [0.26, 0.42], armR: [0.24, 0.4], legR: [0.3, 0.46], legL: [0.34, 0.5] },
  head: [0.04, 0.24],
};
/** ... and out of it: he rears up in the air as it brakes, his legs come down under him, and he lands in a deep crouch. */
const JET_BACK = {
  y: [[0, 0, 1], [0.06, 0.03, 1], [0.15, 0.35, 1], [0.25, 1.05, 1], [0.35, 1.72, 1], [0.44, 2.1, 1], [0.52, 2.2, 1], [0.6, 2.3], [0.67, 2.04], [0.74, 1.98], [0.84, 2.3], [0.97, 2.86], [1.1, 3.32], [1.24, 3.6], [1.36, 3.7]],
  z: [[0, 0, 1], [0.2, -0.2], [0.42, -0.3], [0.55, -0.25], [0.7, -0.2], [0.95, -0.06], [1.2, 0]],
  rx: [[0, 0, 1], [0.05, -0.1, 1], [0.15, 1.0], [0.25, 0.25], [0.35, -0.26], [0.45, -0.28], [0.53, -0.05], [0.62, 0.26], [0.75, 0.24], [0.95, 0.1], [1.2, 0]],
  lean: [[0, DOWNED], [0.06, 1.5], [0.16, 1.15], [0.26, 0.4], [0.36, -0.18], [0.46, -0.24], [0.54, 0.05], [0.64, 0.58], [0.78, 0.48], [0.95, 0.22], [1.15, 0.04], [1.36, 0]],
  arms: { swing: [[0, 0], [0.2, 0.1], [0.36, -0.42], [0.5, -0.32], [0.72, 0.28], [0.9, 0.18], [1.15, 0]], out: [[0, 0], [0.2, 0.2], [0.35, 0.75], [0.5, 0.7], [0.64, 0.35], [0.9, 0.25], [1.3, 0]], bend: [[0, 0], [0.3, -0.3], [0.5, -0.5], [0.64, -0.7], [0.9, -0.5], [1.3, 0]] },
  legs: { L: [0.06, 0.45], R: [0.1, 0.49] },
  foot: { L: [0.78, 0.45, 0.2], R: [-0.78, -0.3, -0.28] },
  to: { trunk: [0.16, 0.42], armL: [0.2, 0.46], armR: [0.22, 0.48], legL: [0.08, 0.34], legR: [0.12, 0.38] },
  x: { pelvis: [0.3, 0.46], trunk: [0.3, 0.46], armL: [0.36, 0.52], armR: [0.38, 0.54], legL: [0.24, 0.4], legR: [0.28, 0.44] },
  head: [0.33, 0.53],
  end: 1.36,
  low: [0.67, 2.1, 0.45],
};

/** The helicopter: the blades fan out over his crouched back, he jumps and hangs under them with his legs down, then tips
 *  forward and his legs fold back into the tail. */
const HELI_IN = {
  dip: 0.18,
  y: [[0, 3.7], [0.045, 3.5], [0.1, 3.1], [0.15, 2.96], [0.22, 2.45, 1], [0.27, 2.3, 1], [0.34, 2.05, 1], [0.45, 1.75, 1], [0.56, 1.35, 1], [0.7, 0.8, 1], [0.85, 0.25, 1], [0.96, 0, 1], [1, 0, 1]],
  z: [[0, 0], [0.12, -0.08], [0.25, 0.1], [0.5, 0.35, 1], [0.8, 0.1, 1], [1, 0, 1]],
  rx: [[0, 0], [0.12, 0.16], [0.22, 0], [0.33, 0.02], [0.45, 0.2], [0.6, 0.75], [0.75, 1.3], [0.9, 1.6], [1, 0, 1]],
  lean: [[0, 0], [0.12, 0.36], [0.22, 0.1], [0.34, 0.06], [0.47, 0.3], [0.62, 0.9], [0.78, 1.4], [0.92, 1.59], [1, DOWNED]],
  arms: { swing: [[0, 0], [0.12, 0.5], [0.25, 0.1], [0.5, 0]], out: [[0, 0], [0.12, 0.3], [0.3, 0.5], [0.5, 0.6]], bend: [[0, 0], [0.12, -0.5], [0.3, -0.3], [0.5, 0]] },
  legs: { R: [0.235, 0.86], L: [0.26, 0.92] },
  to: { trunk: [0.3, 0.7], armL: [0.36, 0.72], armR: [0.36, 0.72], legR: [0.4, 0.76], legL: [0.44, 0.8] },
  x: { pelvis: [0.3, 0.46], trunk: [0.08, 0.24], armL: [0.36, 0.52], armR: [0.34, 0.5], legR: [0.42, 0.58], legL: [0.46, 0.62] },
  head: [0.04, 0.22],
};
/** ... and out of it: the blades stop square and fold down his back, he drops, upright by then, and catches himself. */
const HELI_BACK = {
  y: [[0, 0, 1], [0.05, 0.05, 1], [0.12, 0.55, 1], [0.2, 1.35, 1], [0.29, 2.05, 1], [0.37, 2.35, 1], [0.44, 2.38, 1], [0.52, 2.35], [0.58, 2.06], [0.66, 2.04], [0.8, 2.56], [0.95, 3.16], [1.1, 3.54], [1.25, 3.7]],
  z: [[0, 0, 1], [0.15, -0.15], [0.4, -0.12], [0.6, -0.15], [0.9, 0]],
  rx: [[0, 0, 1], [0.04, -0.06, 1], [0.12, 1.1], [0.2, 0.5], [0.28, 0.05], [0.37, -0.12], [0.45, 0], [0.53, 0.24], [0.65, 0.22], [0.85, 0.1], [1.1, 0]],
  lean: [[0, DOWNED], [0.05, 1.52], [0.13, 1.2], [0.21, 0.6], [0.29, 0.12], [0.38, -0.08], [0.46, 0.08], [0.55, 0.55], [0.68, 0.46], [0.88, 0.2], [1.1, 0]],
  arms: { swing: [[0, 0], [0.3, -0.1], [0.44, -0.2], [0.62, 0.36], [0.8, 0.24], [1.1, 0]], out: [[0, 1.2], [0.2, 1.1], [0.4, 0.8], [0.55, 0.4], [0.85, 0.25], [1.2, 0]], bend: [[0, 0], [0.3, -0.4], [0.5, -0.6], [0.85, -0.5], [1.2, 0]] },
  legs: { L: [0.05, 0.36], R: [0.08, 0.4] },
  foot: { L: [0.76, 0.38, 0.2], R: [-0.76, -0.3, -0.26] },
  blades: [0.2, 0.42],
  to: { trunk: [0.1, 0.34], armL: [0.16, 0.42], armR: [0.18, 0.44], legL: [0.06, 0.3], legR: [0.09, 0.33] },
  x: { pelvis: [0.26, 0.4], trunk: [0.26, 0.4], armL: [0.3, 0.44], armR: [0.32, 0.46], legL: [0.2, 0.34], legR: [0.23, 0.37] },
  head: [0.28, 0.45],
  end: 1.25,
  low: [0.58, 2.1, 0.45],
};

/** The missile: he goes down deep, draws one foot in under him, then the other, and straightens onto them. */
const MISSILE_IN = {
  y: [[0, 3.7], [0.06, 3.46], [0.13, 2.98], [0.21, 2.58], [0.29, 2.46], [0.37, 2.56], [0.47, 2.76], [0.58, -0.11, 1], [0.68, -0.035, 1], [0.78, 0, 1], [1, 0, 1]],
  z: [[0, 0], [0.18, -0.12], [0.45, 0]],
  rx: [[0, 0], [0.12, 0.14], [0.24, 0.2], [0.4, 0.06], [0.55, 0]],
  lean: [[0, 0], [0.12, 0.4], [0.24, 0.55], [0.36, 0.35], [0.5, 0.04], [0.6, -0.02], [0.7, 0]],
  arms: { swing: [[0, 0], [0.15, 0.5], [0.3, 0.6], [0.5, 0]], out: [[0, 0], [0.2, 0.3], [0.45, 0]], bend: [[0, 0], [0.2, -0.6], [0.5, 0]] },
  legs: { R: [0.17, 0.5], L: [0.33, 0.66] },
  under: true,
  to: { trunk: [0.26, 0.56], armL: [0.26, 0.56], armR: [0.26, 0.56], legR: [0.26, 0.52], legL: [0.38, 0.66] },
  x: { pelvis: [0.3, 0.46], trunk: [0.2, 0.36], armL: [0.26, 0.42], armR: [0.26, 0.42], legR: [0.3, 0.46], legL: [0.42, 0.58] },
  head: [0.04, 0.24],
};
/** ... and out of it, nose down in its crater: the cone stays in the road and lets him down as it slides into his chest, his
 *  hands go to the road beside it, his legs come over and stand on both sides, then he pulls the rest of him up out of it as a
 *  man stands up from touching his toes. */
const MISSILE_BACK = {
  y: [[0, 0, 1], [0.08, 0, 1], [0.3, 4.2], [0.44, 3.72], [0.56, 3.38], [0.66, 3.12], [0.76, 3.04], [0.88, 3.2], [1.02, 3.46], [1.18, 3.64], [1.36, 3.7]],
  z: [[0, 0], [0.1, 0.02], [0.28, 0.3], [0.44, 0.08], [0.56, -0.24], [0.7, -0.42], [0.86, -0.3], [1.04, -0.08], [1.2, 0]],
  rx: [[0, TURNED], [0.08, TURNED], [0.24, 2.98], [0.4, 2.7], [0.56, 2.28], [0.67, 1.78], [0.78, 1.16], [0.89, 0.66], [1.0, 0.3], [1.14, 0.08], [1.3, 0]],
  lean: [[0, TURNED], [0.12, 3.16], [0.28, 3.21], [0.44, 3.16], [0.56, 2.98], [0.66, 2.5], [0.77, 1.72], [0.88, 0.98], [1.0, 0.42], [1.12, 0.1], [1.24, 0]],
  arms: { swing: [[0, 0], [0.04, 0], [0.144, -0.3], [0.196, -0.63], [0.248, -1.02], [0.3, -1.45], [0.352, -1.88], [0.404, -2.27], [0.456, -2.6], [0.508, -2.82], [0.56, -2.9], [0.66, -2.45], [0.77, -1.68], [0.88, -0.95], [1.0, -0.42], [1.12, -0.1], [1.24, 0]], out: [[0, 0], [0.16, 0.25], [0.46, 0.2], [0.72, 0.3], [1.1, 0.06], [1.24, 0]], bend: [[0, 0], [0.2, -0.3], [0.46, -0.95], [0.6, -0.8], [0.8, -0.35], [1.0, -0.3], [1.24, 0]] },
  legs: { L: [0.05, 0.58], R: [0.1, 0.67] },
  slow: true,
  foot: { L: [0.92, 0.08, 0.2], R: [-0.92, -0.34, -0.26] },
  cone: [0.54, 0.68],
  to: { trunk: [0.1, 0.44], armL: [0.04, 0.42], armR: [0.04, 0.42], legL: [0.1, 0.32], legR: [0.14, 0.36] },
  x: { pelvis: [0.5, 0.66], trunk: [0.54, 0.7], armL: [0.4, 0.56], armR: [0.43, 0.59], legL: [0.36, 0.52], legR: [0.42, 0.58] },
  head: [0.68, 0.86],
  end: 1.36,
  low: [0.76, 3.04, 0],
};
/** ... and out of it standing on its feet (killed before it is off, or on its way up): one foot goes out from under him, then the
 *  other, and he gets up off his haunches. */
const MISSILE_OFF = {
  y: [[0, 0, 1], [0.1, -0.02, 1], [0.2, -0.1, 1], [0.32, 2.72], [0.44, 2.54], [0.56, 2.5], [0.68, 2.64], [0.82, 2.95], [0.98, 3.32], [1.16, 3.6], [1.36, 3.7]],
  z: [[0, 0], [0.3, 0.02], [0.56, -0.1], [0.82, -0.08], [1.1, 0]],
  rx: [[0, 0], [0.24, 0.04], [0.5, 0.18], [0.7, 0.15], [0.96, 0.05], [1.2, 0]],
  lean: [[0, 0], [0.16, 0], [0.32, 0.14], [0.5, 0.42], [0.66, 0.42], [0.86, 0.22], [1.06, 0.06], [1.26, 0]],
  arms: { swing: [[0, 0], [0.3, 0.1], [0.56, 0.5], [0.82, 0.3], [1.1, 0]], out: [[0, 0], [0.26, 0.1], [0.5, 0.4], [0.82, 0.28], [1.2, 0]], bend: [[0, 0], [0.3, -0.2], [0.56, -0.6], [0.86, -0.4], [1.2, 0]] },
  legs: { L: [0.1, 0.46], R: [0.3, 0.68] },
  under: true,
  foot: { L: [0.74, 0.36, 0.2], R: [-0.74, -0.38, -0.28] },
  to: { trunk: [0.12, 0.42], armL: [0.14, 0.44], armR: [0.16, 0.46], legL: [0.1, 0.36], legR: [0.28, 0.54] },
  x: { pelvis: [0.34, 0.5], trunk: [0.36, 0.52], armL: [0.38, 0.54], armR: [0.4, 0.56], legL: [0.24, 0.4], legR: [0.42, 0.58] },
  head: [0.46, 0.64],
  end: 1.36,
  low: [0.5, 2.5, 0.4],
};

/** Per form: into it, and out of it (`off`: out of it upright). `road`: it drives; `turned`: it comes down nose first; `lift`: how far its back plates lie
 *  higher in the trunk (its own units, along the trunk's z) than in fold.js, to keep off the road when it squats. */
export const FOLDS = {
  truck: { road: true, in: DOWN, back: UP },
  car: { road: true, in: DOWN, back: UP, lift: 0.09 },
  tank: { road: true, in: TANK_DOWN, back: TANK_UP },
  bike: { road: true, in: BIKE_DOWN, back: UP },
  jet: { in: JET_IN, back: JET_BACK },
  heli: { in: HELI_IN, back: HELI_BACK },
  missile: { turned: true, in: MISSILE_IN, back: MISSILE_BACK, off: MISSILE_OFF },
};

export const FOLD = {
  dip: [1.9, 3.4, 0.55], // folds a second: from here on he crouches less before he springs off, from here on by this much of it: a body of his size does not drop in a frame
  root: 20, // 1/s: in a form the body is on his root (a blow is where its front is): what it is off it by after a start or a turn
  pull: 200, // in one frame is gone at this rate; what the engine gives (up to `pull` m/s^2) it has at once
  corner: 0.1, // s: the drift's cut is a corner taken from this long before it to this long after
  air: 18, // (high in the air, where nothing is hit, a dash leaves the body behind, `lag` m at the most)
  lag: 2.6,
  yaw: 45, // ... and a heading set in one frame is skidded round to, `turn` rad/s^2 at the most
  turn: 420,
  blend: 16, // 1/s: how fast what he was doing gives way to the fold
  shin: 1.24, // the shin is ahead of the thigh on a leg's way by this
  thigh: 0,
  sit: 0.25, // (shares of a thigh) how soon the knee gives way back as his hips come down to it
  behind: 0.25, // m: standing, the foot that is this far behind the other goes first (else the right one) ...
  ahead: 0.3, // ... and on his way, a foot in the air this far ahead of the one he stands on comes down and holds him
  heel: 0.42, // rad: how far the heel comes up as a foot leaves the road, and as he jumps
  flat: 0.8, // rad: how far a shin leans over a foot flat on the road (from there on its heel comes up)
  tiptoe: 0.6,
  tips: 14, // 1/s: ... and how quickly
  drop: 0.4, // m: how high over its spot a foot comes before it lands
  clear: 0.07, // m: the least a foot passes over the road, and a knee
  hem: 0.01, // ... and a shin's lower end
  trunk: 0.61, // the robot's trunk against the block's (waist to neck)
  foot: 1.7, // ... and the height of his foot
  wheel0: 0.38, // the wheels folded in
  hang: 0.16, // m: how far a wheel hangs down out of its arch before it leaves the road
  // how long a leg gets (of its length), and over how much of that it eases: with a foot on the road; pushing off it; feeling
  // for it on the way down
  on: [0.996, 0],
  off: [0.99, 0.2],
  land: [0.95, 0.42],
  rotor: 0.15, // s: the blades stop square in this
  kick: 14, // 1/s: how fast a barrel comes back out of its shot once he folds
  rocket: 16, // 1/s: how fast the missile takes up its speed as it lifts off
  fall: 0.64, // killed in the air he is down on the road by this share of the fold
  // killed, he gives up getting up in this long (s); a leg that lies on the road has its wheels in, its own length and place, its
  // plates changed over and its foot turned onto its toes (`toes`: the heel up by that, rad) this far on (shares of the fold: from,
  // to)
  die: 0.16,
  toes: 1.1,
  stay: { from: 0.06, wheel: [0.1, 0.32], to: [0.02, 0.3], x: [0.06, 0.42], foot: [0.02, 0.44] },
  mast: { from: -0.66, hub: 0.3, w: 0.85 }, // the rotor's mast: from his back (the waist's frame) to the hub's near end
  // sliding out of a run on wheels he stays low, his weight back over the rear leg, the front one thrown ahead, his arms wide
  // (full at `at` m/s, none below `from`: his feet stay where they came down); his feet stop at `stop` 1/s once his root has, his
  // body goes on over them (`kick`) and `rest` s later he comes up out of it on a step
  skid: { from: 2.5, at: 9, w: 14, low: 2.12, back: 0.34, lean: 0.12, foot: { L: [0.16, 0.75], R: [-0.2, 0.12] }, arms: 0.45, stop: 30, kick: 3, rest: 0.1 },
};
