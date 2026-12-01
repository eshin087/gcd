// The Hauler's shapes and the folds between them (a PROTOTYPE, ADR-hauler-proto). Content is data: the
// joints' values in each form, and the choreography of each fold as keyed tracks.
//
// A POSE is a joint's local transform per form: p (position, model units), r (Euler XYZ, rad), s (uniform
// scale). Only the joints listed move between the forms; everything else is fixed on its parent. Model
// units are drawn at HAULER_SCALE (hauler.js): the robot ~8.6 units = ~6 m.
//
// ROBOT  facing +Z, the root on the ground between the feet.
// TRUCK  a cab-over tractor, its front at +Z: the chest the cab (its windows the windscreen), the pelvis the
//        front axle and bumper, the legs swung back into the chassis on the calves' wheels, the arms down the
//        cab's sides and back along the deck (their tanks the fuel tanks), the back plates the flatbed.
// JET    the robot laid face-down, head forward: the legs straight back as the engines (the feet the
//        nozzles), the back plates swung out as the wings and their extensions out to the tips, the nose
//        cone (carried down the back) flipped forward over the sunk head, the arms tight along the
//        fuselage, two tail fins raised off the calves. It never touches the ground (the show flies it).
//
// THE FOLD is a set of TRACKS. A clip blends from form `a` (w = 0) to form `b` (w = 1); a track drives the
// weight w of some joints through its keys [t (s), w] (w past 1 or under 0 = an overshoot); an ADD track
// adds an offset to one channel of one joint ([t, value] keys: a crouch, a hop, a rear-up, the knees
// tucking in the air). `lift` keys raise the whole figure off the ground (world metres; `liftScale`: the
// keys are a share of the altitude it started at). Keys are passed through on a Hermite curve with
// tangents from the neighbours (ANIMATION.md 2: no dead stop on every key), zero speed at the ends. Each
// direction is its own clip: going back is its own move, not the fold played backwards.

const PI = Math.PI, PI2 = PI / 2;

/** The joints that move, per form. L / R: the left side is +x; the right is mirrored (mirror()). */
const ROBOT = {
  hips: { p: [0, 4.15, 0], r: [0, 0, 0] },
  waist: { p: [0, 0.45, 0], r: [0, 0, 0] },
  neck: { p: [0, 2.82, 0.08], r: [0, 0, 0] },
  visor: { p: [0, 0, 0], r: [0, 0, 0], s: 1 },
  nose: { p: [0, 2.85, -1.6], r: [PI, 0, 0] },
  shL: { p: [1.98, 2.32, 0], r: [0, 0, 0.13] },
  padL: { p: [0, 0.2, 0], r: [0, 0, 0.12] },
  elL: { p: [0, -1.85, 0], r: [-0.28, 0, 0] },
  fistL: { p: [0, -1.72, 0.06], r: [0, 0, 0], s: 1 },
  hipL: { p: [0.82, -0.25, 0], r: [-0.05, 0, 0.045] },
  knL: { p: [0, -2.0, 0], r: [0.1, 0, 0] },
  finL: { p: [0.18, -0.2, -0.7], r: [-PI2, 0, 0] },
  anL: { p: [0, -1.75, 0], r: [-0.05, 0, -0.045] },
  bpL: { p: [0.72, 0.28, -0.98], r: [-0.1, 0, 0] },
  bxL: { p: [0, 0.15, -0.2], r: [0, 0, 0] },
  // the wheels (they tuck half into the hips and shins in the jet)
  wfL: { p: [1.6, -0.22, 0.2], r: [0, 0, 0] },
  w1L: { p: [0.8, -0.5, -0.04], r: [0, 0, 0] },
  w2L: { p: [0.8, -1.42, -0.04], r: [0, 0, 0] },
  // the exhaust stacks behind the shoulders (the tank's twin cannon), pivoting at their feet
  stkL: { p: [1.5, 1.15, -0.78], r: [0, 0, 0] },
  // the drill bit, kept small inside the abdomen and chest (it slides out of the neck in the drill)
  drill: { p: [0, 0.55, 0], r: [0, 0, 0], s: 0.62 },
};
const TRUCK = {
  ...ROBOT,
  hips: { p: [0, 0.94, 1.55], r: [0, 0, 0] },
  waist: { p: [0, 0.45, 0.38], r: [0, 0, 0] },
  neck: { p: [0, 1.55, 0.0], r: [0, 0, 0] },
  visor: { p: [0, 0, 0], r: [0, 0, 0], s: 0.01 },
  shL: { p: [1.86, 2.05, 0.18], r: [0, 0, 0] },
  padL: { p: [-0.12, 0.05, 0], r: [0, 0, -0.04] },
  elL: { p: [0, -1.85, 0], r: [PI2, 0, 0] },
  fistL: { p: [0, -0.7, 0.06], r: [0, 0, 0], s: 0.62 },
  hipL: { p: [1.18, -0.26, -0.15], r: [PI2, 0, 0] },
  knL: { p: [0, -2.42, 0], r: [0, 0, 0] },
  anL: { p: [0, -1.75, 0], r: [PI, 0, 0] },
  bpL: { p: [0.72, 0.28, -0.98], r: [-PI2, 0, 0] },
  bxL: { p: [0, 1.6, -0.06], r: [0, 0, 0] },
};
/** The jet's wings, two looks (`?haulerJet=`): a swept fighter, b long straight wings (a gunship). */
export const JET_WINGS = {
  a: { bpL: { p: [0.95, 1.05, -1.08], r: [0, 0, -1.95] }, bxL: { p: [0.05, 1.7, -0.04], r: [0, 0, -0.22] } },
  b: { bpL: { p: [0.95, 0.75, -1.08], r: [0, 0, -1.62] }, bxL: { p: [0, 2.3, -0.04], r: [0, 0, -0.08] } },
};
const JET = {
  ...ROBOT,
  hips: { p: [0, 1.0, -0.4], r: [PI2, 0, 0] },
  waist: { p: [0, 0.45, 0.06], r: [0, 0, 0] },
  neck: { p: [0, 1.55, 0.0], r: [0, 0, 0] },
  visor: { p: [0, 0, 0], r: [0, 0, 0], s: 0.01 },
  nose: { p: [0, 2.72, -0.32], r: [0, 0, 0] },
  shL: { p: [1.7, 2.25, -0.12], r: [0, 0, 0] },
  padL: { p: [-0.18, 0.0, 0], r: [0, 0, -0.18] },
  elL: { p: [0, -1.85, 0], r: [0, 0, 0] },
  fistL: { p: [0, -0.7, 0.06], r: [0, 0, 0], s: 0.62 },
  hipL: { p: [0.6, -0.3, -0.1], r: [0, 0, 0] },
  knL: { p: [0, -2.15, 0], r: [0, 0, 0] },
  finL: { p: [0.18, -0.2, -0.7], r: [0, -0.32, 0] },
  anL: { p: [0, -1.75, 0], r: [PI2, 0, 0] },
  wfL: { p: [1.22, -0.22, 0.2], r: [0, 0, 0] },
  w1L: { p: [0.42, -0.5, -0.04], r: [0, 0, 0] },
  w2L: { p: [0.42, -1.42, -0.04], r: [0, 0, 0] },
};

/**
 * The tank (v3): the truck's chassis spread wider (the legs the tracks, their wheels the road wheels), the
 * torso slid back and sunk into it as the TURRET (its windows the vision blocks), the arms laid straight
 * back along the turret's sides (its cheeks and bustle, the fuel tanks along them), the nose cone on the
 * turret's rear deck, the back plates swung down the flanks as the SKIRTS (their extensions slid out to the
 * full length), and the exhaust stacks risen out of their feet and tipped forward as the twin CANNON.
 * The turret turns on the waist (hauler.js `turret`); the skirts are the hull's, so they hold still.
 */
const TANK = {
  ...ROBOT,
  hips: { p: [0, 0.94, 1.7], r: [0, 0, 0] },
  waist: { p: [0, -0.68, -1.4], r: [0, 0, 0] },
  neck: { p: [0, 1.55, 0.0], r: [0, 0, 0] },
  visor: { p: [0, 0, 0], r: [0, 0, 0], s: 0.01 },
  nose: { p: [0, 2.3, -0.95], r: [1.5 * PI, PI, 0] },
  stkL: { p: [0.52, 1.9, 0.92], r: [PI2, 0, 0] },
  shL: { p: [1.85, 2.05, 0.3], r: [PI2, 0, 0] },
  padL: { p: [-0.1, 0.05, 0], r: [0, 0, -0.04] },
  elL: { p: [0, -1.85, 0], r: [0, 0, 0] },
  fistL: { p: [0, -0.7, 0.06], r: [0, 0, 0], s: 0.62 },
  hipL: { p: [1.35, -0.26, -0.15], r: [PI2, 0, 0] },
  knL: { p: [0, -2.42, 0], r: [0, 0, 0] },
  anL: { p: [0, -1.75, 0], r: [PI, 0, 0] },
  bpL: { p: [2.5, 0.45, -2.9], r: [PI2, PI2, 0] },
  bxL: { p: [0, 2.3, -0.04], r: [0, 0, 0] },
  // the front wheels tuck up into their fenders (the tracks carry it)
  wfL: { p: [1.22, -0.05, 0.2], r: [0, 0, 0] },
};

/**
 * The helicopter (v4): laid face-down as the jet, the legs pressed together straight back as the TAIL BOOM
 * (the tail fins raised, the wheels tucked in), the back plates turned flat
 * across the back as the two blades of the MAIN ROTOR round a hub over the spine (hauler.js spins them), the
 * arms straight out as stub wings with the forearms bent forward as ROCKET PODS, the nose cone over the sunk
 * head as the cockpit, and the stacks slid under the chest as the CHIN GUN.
 */
export const ROTOR_HUB = [0, 1.55, -1.62]; // in the waist's frame: the main rotor turns round its Z axis here
const HELI = {
  ...JET,
  hipL: { p: [0.45, -0.3, -0.1], r: [0, 0, 0] },
  knL: { p: [0, -2.2, 0], r: [0, 0, 0] },
  shL: { p: [1.55, 1.7, 0.1], r: [0, 0, PI2] },
  padL: { p: [0, 0.05, 0], r: [0, 0, 0.1] },
  elL: { p: [0, -1.85, 0], r: [0, 0, PI2] },
  fistL: { p: [0, -0.7, 0.06], r: [0, 0, 0], s: 0.62 },
  stkL: { p: [0.4, 0.6, 1.15], r: [0, 0, 0] },
  bpL: { p: [ROTOR_HUB[0] + 0.18, ROTOR_HUB[1], ROTOR_HUB[2]], r: [0, 0, -PI2] },
  bxL: { p: [0, 2.3, -0.04], r: [0, 0, 0] },
  // the wheels pulled into the pelvis and the tail boom
  wfL: { p: [0.55, 0.0, 0.2], r: [0, 0, 0] },
  w1L: { p: [0.05, -0.5, -0.04], r: [0, 0, 0] },
  w2L: { p: [0.05, -1.42, -0.04], r: [0, 0, 0] },
};

/**
 * The drill (v5): a mole machine low on the ground. The torso laid face-down forward off the hips (its back,
 * with the back plates and the nose cone, the top deck), the drill bit slid out of the neck and grown to its
 * size at the front, the arms laid straight back along its flanks as armour, the legs back as the tracks (the
 * tank's chassis), the stacks swung back over the deck as the exhausts.
 */
const DRILL = {
  ...ROBOT,
  hips: { p: [0, 0.94, -0.3], r: [0, 0, 0] },
  waist: { p: [0, 0.06, 0.3], r: [PI2, 0, 0] },
  neck: { p: [0, 1.55, 0.0], r: [0, 0, 0] },
  visor: { p: [0, 0, 0], r: [0, 0, 0], s: 0.01 },
  drill: { p: [0, 2.7, 0], r: [0, 0, 0], s: 1.3 },
  stkL: { p: [1.5, 1.15, -0.78], r: [PI + 0.35, 0, 0] },
  shL: { p: [1.95, 2.0, -0.35], r: [0, 0, 0] },
  padL: { p: [-0.12, 0.05, 0], r: [0, 0, -0.04] },
  elL: { p: [0, -1.85, 0], r: [0, 0, 0] },
  fistL: { p: [0, -0.7, 0.06], r: [0, 0, 0], s: 0.62 },
  hipL: { p: [1.35, -0.26, -0.15], r: [PI2, 0, 0] },
  knL: { p: [0, -2.42, 0], r: [0, 0, 0] },
  anL: { p: [0, -1.75, 0], r: [PI, 0, 0] },
  wfL: { p: [1.22, -0.05, 0.2], r: [0, 0, 0] },
};

/** The right side: x and the rotations about y and z mirrored. */
function mirror(P) {
  const out = { ...P };
  for (const [k, v] of Object.entries(P)) {
    if (!k.endsWith('L')) continue;
    out[k.slice(0, -1) + 'R'] = { p: [-v.p[0], v.p[1], v.p[2]], r: [v.r[0], -v.r[1], -v.r[2]], s: v.s };
  }
  return out;
}

/** The three forms' poses; `jet`: the wing look ('a' | 'b'). */
export function makePoses(jet = 'a') {
  const W = JET_WINGS[jet] ?? JET_WINGS.a;
  return { robot: mirror(ROBOT), truck: mirror(TRUCK), jet: mirror({ ...JET, ...W }), tank: mirror(TANK), heli: mirror(HELI), drill: mirror(DRILL) };
}

const both = (n) => [n + 'L', n + 'R'];

/**
 * Robot -> truck: 2.05 s. A crouch, a hop that throws the legs back while the head drops into the chest,
 * the back plates swing down into the deck, the arms fold along the cab, a landing on the front wheels
 * with a squash, then the deck slides out and the lamps come on.
 */
export const TO_TRUCK = {
  a: 'robot', b: 'truck', dur: 2.05, fwd: true,
  tracks: [
    { j: ['visor'], keys: [[0.05, 0], [0.3, 1]] },
    { j: ['neck'], keys: [[0.12, 0], [0.5, 1]] },
    { j: both('pad'), keys: [[0.2, 0], [0.62, 1.15], [0.78, 1]] },
    { j: both('sh'), keys: [[0.25, 0], [0.8, 1.04], [0.95, 1]] },
    { j: both('el'), keys: [[0.38, 0], [0.98, 1.08], [1.14, 1]] },
    { j: both('fist'), keys: [[0.62, 0], [1.0, 1]] },
    { j: both('bp'), keys: [[0.28, 0], [0.82, 1.1], [0.96, 0.98], [1.06, 1]] },
    { j: both('bx'), keys: [[1.05, 0], [1.55, 1.03], [1.65, 1]] },
    { j: ['hips'], keys: [[0.16, 0], [0.58, 0.42], [0.98, 1]] },
    { j: ['waist'], keys: [[0.2, 0], [1.0, 1]] },
    { j: both('hip'), keys: [[0.2, 0], [0.88, 1.04], [1.04, 1]] },
    { j: both('kn'), keys: [[0.55, 0], [1.25, 1.02], [1.4, 1]] },
    { j: both('an'), keys: [[0.72, 0], [1.25, 1.05], [1.38, 1]] },
    { add: ['hips', 'p', 1], keys: [[0, 0], [0.16, -0.38], [0.44, 0.55], [0.72, 0.22], [0.98, 0], [1.05, -0.14], [1.24, 0.04], [1.42, 0]] },
    { add: ['waist', 'r', 0], keys: [[0.05, 0], [0.2, 0.18], [0.5, 0.34], [0.98, 0.04], [1.08, -0.06], [1.3, 0]] },
    { add: ['knL', 'r', 0], keys: [[0.22, 0], [0.55, 1.1], [0.95, 0.15], [1.15, 0]] },
    { add: ['knR', 'r', 0], keys: [[0.26, 0], [0.59, 1.1], [0.99, 0.15], [1.19, 0]] },
    { add: ['hips', 'r', 0], keys: [[0.9, 0], [1.05, 0.07], [1.25, -0.025], [1.45, 0]] },
  ],
  beats: { land: 0.98, lamps: 1.5 },
  wheels: [1.05, 99],
  lamps: [1.5, 99],
};

/**
 * Truck -> robot: 2.1 s. The cab rears up on its back wheels, the legs swing down under it and plant,
 * the body rises out of them, the deck folds up into the back, the arms unfold, and the head comes up
 * LAST with the visor lighting (the beat to hold).
 */
export const TRUCK_TO_ROBOT = {
  a: 'robot', b: 'truck', dur: 2.1,
  tracks: [
    { j: both('bx'), keys: [[0.0, 1], [0.38, 0]] },
    { j: ['hips'], keys: [[0.15, 1], [0.55, 0.72], [1.0, -0.04], [1.18, 0]] },
    { j: ['waist'], keys: [[0.2, 1], [1.0, 0]] },
    { j: both('hip'), keys: [[0.12, 1], [0.78, -0.07], [0.98, 0]] },
    { j: both('kn'), keys: [[0.2, 1], [0.8, -0.03], [0.98, 0]] },
    { j: both('an'), keys: [[0.1, 1], [0.6, 0]] },
    { j: both('bp'), keys: [[0.4, 1], [0.95, -0.08], [1.12, 0]] },
    { j: both('sh'), keys: [[0.5, 1], [1.08, -0.05], [1.25, 0]] },
    { j: both('el'), keys: [[0.62, 1], [1.2, -0.12], [1.42, 0]] },
    { j: both('fist'), keys: [[1.0, 1], [1.3, 0]] },
    { j: both('pad'), keys: [[0.7, 1], [1.2, -0.2], [1.4, 0]] },
    { j: ['neck'], keys: [[1.15, 1], [1.45, -0.16], [1.62, 0]] },
    { j: ['visor'], keys: [[1.42, 1], [1.56, 0]] },
    { add: ['hips', 'r', 0], keys: [[0, 0], [0.32, -0.42], [0.7, -0.18], [1.0, 0.06], [1.2, 0]] },
    { add: ['hips', 'p', 1], keys: [[0.75, 0], [1.02, -0.3], [1.3, 0.05], [1.5, 0]] },
    { add: ['knL', 'r', 0], keys: [[0.8, 0], [1.05, 0.32], [1.4, 0]] },
    { add: ['knR', 'r', 0], keys: [[0.8, 0], [1.05, 0.32], [1.4, 0]] },
    { add: ['hipL', 'r', 0], keys: [[0.8, 0], [1.05, -0.2], [1.4, 0]] },
    { add: ['hipR', 'r', 0], keys: [[0.8, 0], [1.05, -0.2], [1.4, 0]] },
    { add: ['waist', 'r', 0], keys: [[0.9, 0], [1.2, 0.12], [1.55, -0.05], [1.8, 0]] },
  ],
  beats: { plant: 1.02, visor: 1.45 },
  wheels: [0, 0.95],
  lamps: [0, 0.2],
};

/**
 * Robot -> jet: 1.9 s. A deep crouch, a LEAP; in the air the body pitches forward into a dive, the legs
 * snap together behind it, the nose cone flips over from the back, the wings swing out and their tips
 * slide out, the fins rise, and the engines light (the beat 'ignite'): it is flying before it lands.
 */
export const TO_JET = {
  a: 'robot', b: 'jet', dur: 1.9, fwd: true,
  lift: [[0, 0], [0.3, 0], [0.75, 3.4], [1.3, 5.0], [1.9, 5.6]],
  tracks: [
    { j: ['visor'], keys: [[0.05, 0], [0.3, 1]] },
    { j: ['neck'], keys: [[0.1, 0], [0.5, 1]] },
    { j: ['hips'], keys: [[0.32, 0], [1.1, 1.05], [1.32, 1]] },
    { j: ['waist'], keys: [[0.3, 0], [1.0, 1]] },
    { j: both('hip'), keys: [[0.35, 0], [0.95, 1.05], [1.1, 1]] },
    { j: both('kn'), keys: [[0.4, 0], [1.0, 1]] },
    { j: both('an'), keys: [[0.55, 0], [1.1, 1.06], [1.24, 1]] },
    { j: both('sh'), keys: [[0.4, 0], [1.05, 1.04], [1.2, 1]] },
    { j: both('pad'), keys: [[0.45, 0], [1.05, 1]] },
    { j: both('el'), keys: [[0.4, 0], [1.0, 1]] },
    { j: both('fist'), keys: [[0.5, 0], [0.85, 1]] },
    { j: ['nose'], keys: [[0.45, 0], [1.08, 1.04], [1.22, 1]] },
    { j: both('bp'), keys: [[0.72, 0], [1.25, 1.07], [1.4, 1]] },
    { j: both('bx'), keys: [[1.15, 0], [1.55, 1.04], [1.65, 1]] },
    { j: both('fin'), keys: [[1.05, 0], [1.4, 1.12], [1.55, 1]] },
    { j: [...both('wf'), ...both('w1'), ...both('w2')], keys: [[0.9, 0], [1.3, 1]] },
    // the crouch before the leap
    { add: ['hips', 'p', 1], keys: [[0, 0], [0.26, -0.75], [0.45, 0.2], [0.7, 0]] },
    { add: ['waist', 'r', 0], keys: [[0.05, 0], [0.26, 0.3], [0.55, -0.1], [0.9, 0]] },
    // the knees tuck in the air and kick straight
    { add: ['knL', 'r', 0], keys: [[0.05, 0], [0.26, 0.55], [0.5, 1.0], [0.95, 0]] },
    { add: ['knR', 'r', 0], keys: [[0.05, 0], [0.26, 0.55], [0.54, 1.0], [0.99, 0]] },
    { add: ['hipL', 'r', 0], keys: [[0.05, 0], [0.26, -0.45], [0.5, -0.2], [0.9, 0]] },
    { add: ['hipR', 'r', 0], keys: [[0.05, 0], [0.26, -0.45], [0.5, -0.2], [0.9, 0]] },
  ],
  beats: { leap: 0.34, ignite: 1.2 },
  burn: [1.2, 99],
  lamps: [1.2, 99],
};

/**
 * Jet -> robot: 2.0 s. It drops out of the sky nose-up, the wings fold, the body swings upright feet
 * first, the legs open and it LANDS (the beat 'slam': a crouch into the floor), the arms come down and the
 * head rises last. The altitude it starts at is scaled down by `lift` (liftScale).
 */
export const JET_TO_ROBOT = {
  a: 'robot', b: 'jet', dur: 2.0, liftScale: true,
  lift: [[0, 1], [0.35, 0.92], [0.85, 0.32], [1.1, 0]],
  tracks: [
    { j: both('bx'), keys: [[0, 1], [0.3, 0]] },
    { j: both('fin'), keys: [[0, 1], [0.3, 0]] },
    { j: [...both('wf'), ...both('w1'), ...both('w2')], keys: [[0.2, 1], [0.6, 0]] },
    { j: both('bp'), keys: [[0.1, 1], [0.6, -0.06], [0.75, 0]] },
    { j: ['nose'], keys: [[0.2, 1], [0.72, -0.04], [0.85, 0]] },
    { j: ['hips'], keys: [[0.1, 1], [0.8, 0.05], [1.0, -0.05], [1.12, 0]] },
    { j: ['waist'], keys: [[0.15, 1], [0.9, 0]] },
    { j: both('hip'), keys: [[0.3, 1], [0.95, 0]] },
    { j: both('kn'), keys: [[0.3, 1], [0.95, 0]] },
    { j: both('an'), keys: [[0.3, 1], [0.95, 0]] },
    { j: both('sh'), keys: [[0.7, 1], [1.3, -0.06], [1.45, 0]] },
    { j: both('pad'), keys: [[0.75, 1], [1.3, -0.2], [1.45, 0]] },
    { j: both('el'), keys: [[0.8, 1], [1.35, -0.12], [1.5, 0]] },
    { j: both('fist'), keys: [[1.1, 1], [1.4, 0]] },
    { j: ['neck'], keys: [[1.3, 1], [1.55, -0.16], [1.72, 0]] },
    { j: ['visor'], keys: [[1.55, 1], [1.68, 0]] },
    // the landing: a deep crouch into the floor, one knee down, the chest over it, then up
    { add: ['hips', 'p', 1], keys: [[1.05, 0], [1.16, -0.95], [1.5, -0.7], [1.8, 0.04], [1.95, 0]] },
    { add: ['knL', 'r', 0], keys: [[1.05, 0], [1.16, 0.75], [1.5, 0.6], [1.85, 0]] },
    { add: ['knR', 'r', 0], keys: [[1.05, 0], [1.16, 1.3], [1.5, 1.15], [1.85, 0]] },
    { add: ['hipL', 'r', 0], keys: [[1.05, 0], [1.16, -0.75], [1.5, -0.6], [1.85, 0]] },
    { add: ['hipR', 'r', 0], keys: [[1.05, 0], [1.16, -0.3], [1.5, -0.25], [1.85, 0]] },
    { add: ['anR', 'r', 0], keys: [[1.05, 0], [1.16, -0.8], [1.5, -0.7], [1.85, 0]] },
    { add: ['waist', 'r', 0], keys: [[1.05, 0], [1.16, 0.32], [1.5, 0.25], [1.9, 0]] },
    // the nose-up flare before it drops (the hips pitch back past the jet's level)
    { add: ['hips', 'r', 0], keys: [[0, 0], [0.3, -0.5], [0.7, -0.25], [1.0, 0]] },
  ],
  beats: { slam: 1.1, visor: 1.6 },
  burn: [0, 0.55],
  lamps: [0, 0.25],
};

/**
 * Robot -> tank: 2.3 s. The truck's start (a crouch, a hop that throws the legs back, the landing on the
 * wheels), then the tank's own half: the cab slides back along the chassis and sinks in as the turret, the
 * back plates swing down the flanks and their extensions run out, the arms lay back along the turret, the
 * nose cone tips onto its rear deck, and LAST the stacks rise out of their feet, tip over and drop level as
 * the cannon (the beat 'lock': they clank home and the hull rocks).
 */
export const TO_TANK = {
  a: 'robot', b: 'tank', dur: 2.3, fwd: true,
  tracks: [
    { j: ['visor'], keys: [[0.05, 0], [0.3, 1]] },
    { j: ['neck'], keys: [[0.12, 0], [0.5, 1]] },
    { j: ['hips'], keys: [[0.16, 0], [0.58, 0.42], [0.98, 1]] },
    { j: ['waist'], keys: [[0.2, 0], [0.9, 0.42], [1.32, 1.04], [1.48, 1]] },
    { j: both('hip'), keys: [[0.2, 0], [0.88, 1.04], [1.04, 1]] },
    { j: both('kn'), keys: [[0.55, 0], [1.25, 1.02], [1.4, 1]] },
    { j: both('an'), keys: [[0.72, 0], [1.25, 1.05], [1.38, 1]] },
    { j: both('bp'), keys: [[0.35, 0], [1.15, 1.05], [1.3, 1]] },
    { j: both('bx'), keys: [[1.2, 0], [1.55, 1.03], [1.65, 1]] },
    { j: both('pad'), keys: [[0.25, 0], [0.8, 1]] },
    { j: both('sh'), keys: [[0.3, 0], [1.05, 1.05], [1.2, 1]] },
    { j: both('el'), keys: [[0.35, 0], [1.0, 1]] },
    { j: both('fist'), keys: [[0.5, 0], [0.9, 1]] },
    { j: ['nose'], keys: [[0.55, 0], [1.25, 1.04], [1.4, 1]] },
    { j: both('stk'), keys: [[1.0, 0], [1.62, 1.05], [1.78, 1]] },
    { j: both('wf'), keys: [[1.0, 0], [1.4, 1]] },
    // the stacks rise out of their feet before they tip over the shoulders
    { add: ['stkL', 'p', 1], keys: [[0.95, 0], [1.25, 1.7], [1.55, 0.7], [1.75, 0]] },
    { add: ['stkR', 'p', 1], keys: [[0.95, 0], [1.25, 1.7], [1.55, 0.7], [1.75, 0]] },
    { add: ['hips', 'p', 1], keys: [[0, 0], [0.16, -0.38], [0.44, 0.55], [0.72, 0.22], [0.98, 0], [1.05, -0.14], [1.24, 0.04], [1.42, 0]] },
    { add: ['waist', 'r', 0], keys: [[0.05, 0], [0.2, 0.18], [0.5, 0.34], [0.98, 0.04], [1.08, -0.06], [1.3, 0]] },
    { add: ['knL', 'r', 0], keys: [[0.22, 0], [0.55, 1.1], [0.95, 0.15], [1.15, 0]] },
    { add: ['knR', 'r', 0], keys: [[0.26, 0], [0.59, 1.1], [0.99, 0.15], [1.19, 0]] },
    // the hull rocks on the landing, and again as the cannon locks
    { add: ['hips', 'r', 0], keys: [[0.9, 0], [1.05, 0.07], [1.25, -0.025], [1.45, 0], [1.78, 0], [1.86, -0.05], [2.02, 0.015], [2.2, 0]] },
  ],
  beats: { land: 0.98, lock: 1.78 },
  wheels: [1.05, 99],
  lamps: [1.6, 99],
};

/**
 * Tank -> robot: 2.3 s. The cannon rises and swings back over the shoulders into stacks, the skirts fold up
 * the back, the turret slides forward out of the chassis, the hull rears up on its back wheels, the legs
 * swing down and plant, the arms come down, and the head rises last.
 */
export const TANK_TO_ROBOT = {
  a: 'robot', b: 'tank', dur: 2.3,
  tracks: [
    { j: both('stk'), keys: [[0.0, 1], [0.55, 0]] },
    { add: ['stkL', 'p', 1], keys: [[0, 0], [0.18, 1.5], [0.42, 0.8], [0.6, 0]] },
    { add: ['stkR', 'p', 1], keys: [[0, 0], [0.18, 1.5], [0.42, 0.8], [0.6, 0]] },
    { j: both('bx'), keys: [[0.1, 1], [0.42, 0]] },
    { j: both('wf'), keys: [[0.2, 1], [0.5, 0]] },
    { j: both('bp'), keys: [[0.3, 1], [0.9, -0.06], [1.05, 0]] },
    { j: ['nose'], keys: [[0.3, 1], [0.9, 0]] },
    { j: ['waist'], keys: [[0.35, 1], [1.15, 0]] },
    { j: ['hips'], keys: [[0.45, 1], [0.8, 0.72], [1.25, -0.04], [1.42, 0]] },
    { j: both('hip'), keys: [[0.4, 1], [1.02, -0.07], [1.22, 0]] },
    { j: both('kn'), keys: [[0.45, 1], [1.04, -0.03], [1.22, 0]] },
    { j: both('an'), keys: [[0.35, 1], [0.85, 0]] },
    { j: both('sh'), keys: [[0.55, 1], [1.3, -0.05], [1.45, 0]] },
    { j: both('el'), keys: [[0.85, 1], [1.42, -0.12], [1.62, 0]] },
    { j: both('fist'), keys: [[1.2, 1], [1.5, 0]] },
    { j: both('pad'), keys: [[0.9, 1], [1.42, -0.2], [1.6, 0]] },
    { j: ['neck'], keys: [[1.38, 1], [1.68, -0.16], [1.85, 0]] },
    { j: ['visor'], keys: [[1.65, 1], [1.79, 0]] },
    { add: ['hips', 'r', 0], keys: [[0.25, 0], [0.56, -0.42], [0.94, -0.18], [1.24, 0.06], [1.44, 0]] },
    { add: ['hips', 'p', 1], keys: [[0.99, 0], [1.26, -0.3], [1.54, 0.05], [1.74, 0]] },
    { add: ['knL', 'r', 0], keys: [[1.04, 0], [1.29, 0.32], [1.64, 0]] },
    { add: ['knR', 'r', 0], keys: [[1.04, 0], [1.29, 0.32], [1.64, 0]] },
    { add: ['hipL', 'r', 0], keys: [[1.04, 0], [1.29, -0.2], [1.64, 0]] },
    { add: ['hipR', 'r', 0], keys: [[1.04, 0], [1.29, -0.2], [1.64, 0]] },
    { add: ['waist', 'r', 0], keys: [[1.14, 0], [1.44, 0.12], [1.79, -0.05], [2.04, 0]] },
  ],
  beats: { plant: 1.26, visor: 1.68 },
  wheels: [0, 1.2],
  lamps: [0, 0.3],
};

/**
 * Robot -> helicopter: 2.5 s. A crouch while the back plates fan out sideways on its back (the rotor), a
 * jump, the rotor whirs up (the beat 'spin') as the body tips forward in the air, the legs close into the
 * tail, the arms swing out into stub wings and the forearms fold forward as the pods, the cockpit flips
 * over the head, the chin gun slides under; it hangs in the air at the end. `rotor`: the spin-up starts.
 */
export const TO_HELI = {
  a: 'robot', b: 'heli', dur: 2.5, fwd: true, rotor: 0.85,
  lift: [[0, 0], [0.38, 0], [0.8, 1.8], [1.4, 3.2], [2.5, 4.6]],
  tracks: [
    { j: ['visor'], keys: [[0.05, 0], [0.3, 1]] },
    { j: ['neck'], keys: [[0.1, 0], [0.5, 1]] },
    { j: both('bp'), keys: [[0.12, 0], [0.72, 1.04], [0.85, 1]] },
    { j: both('bx'), keys: [[0.5, 0], [0.82, 1.03], [0.9, 1]] },
    { j: ['nose'], keys: [[0.25, 0], [0.8, 1.04], [0.92, 1]] },
    { j: ['hips'], keys: [[0.45, 0], [1.45, 1.04], [1.6, 1]] },
    { j: ['waist'], keys: [[0.45, 0], [1.4, 1]] },
    { j: both('hip'), keys: [[0.5, 0], [1.3, 1.04], [1.45, 1]] },
    { j: both('kn'), keys: [[0.5, 0], [1.3, 1]] },
    { j: both('an'), keys: [[0.6, 0], [1.35, 1.05], [1.5, 1]] },
    { j: both('sh'), keys: [[0.8, 0], [1.6, 1.05], [1.75, 1]] },
    { j: both('pad'), keys: [[0.8, 0], [1.5, 1]] },
    { j: both('el'), keys: [[1.0, 0], [1.8, 1.06], [1.95, 1]] },
    { j: both('fist'), keys: [[0.9, 0], [1.3, 1]] },
    { j: both('stk'), keys: [[1.1, 0], [1.8, 1]] },
    { j: both('fin'), keys: [[1.5, 0], [1.95, 1.1], [2.1, 1]] },
    { j: [...both('wf'), ...both('w1'), ...both('w2')], keys: [[1.0, 0], [1.6, 1]] },
    // the crouch and the jump; the knees tuck in the air and kick straight into the tail
    { add: ['hips', 'p', 1], keys: [[0, 0], [0.3, -0.55], [0.45, 0.15], [0.7, 0]] },
    { add: ['waist', 'r', 0], keys: [[0.05, 0], [0.3, 0.25], [0.6, 0]] },
    { add: ['knL', 'r', 0], keys: [[0.05, 0], [0.3, 0.6], [0.6, 0.8], [1.2, 0]] },
    { add: ['knR', 'r', 0], keys: [[0.05, 0], [0.3, 0.6], [0.64, 0.8], [1.24, 0]] },
    { add: ['hipL', 'r', 0], keys: [[0.05, 0], [0.3, -0.45], [0.6, -0.3], [1.1, 0]] },
    { add: ['hipR', 'r', 0], keys: [[0.05, 0], [0.3, -0.45], [0.6, -0.3], [1.1, 0]] },
  ],
  beats: { leap: 0.4, spin: 0.85 },
  lamps: [0.9, 99],
};

/**
 * Helicopter -> robot: 2.75 s. It settles out of the air as the body swings upright under the rotor, the
 * legs open and it TOUCHES down in a crouch (the beat 'touch'), the rotor runs down and stops square
 * (`rotorStop`: by then), the blades fold back down its back, the arms come in, and the head rises last.
 */
export const HELI_TO_ROBOT = {
  a: 'robot', b: 'heli', dur: 2.75, liftScale: true, rotorStop: 1.5,
  lift: [[0, 1], [0.5, 0.75], [1.1, 0.12], [1.3, 0]],
  tracks: [
    { j: both('fin'), keys: [[0, 1], [0.3, 0]] },
    { j: [...both('wf'), ...both('w1'), ...both('w2')], keys: [[0.2, 1], [0.7, 0]] },
    { j: both('stk'), keys: [[0.3, 1], [0.9, 0]] },
    { j: ['hips'], keys: [[0.15, 1], [1.1, 0.04], [1.3, -0.04], [1.42, 0]] },
    { j: ['waist'], keys: [[0.2, 1], [1.1, 0]] },
    { j: both('hip'), keys: [[0.3, 1], [1.15, 0]] },
    { j: both('kn'), keys: [[0.3, 1], [1.15, 0]] },
    { j: both('an'), keys: [[0.3, 1], [1.15, 0]] },
    { j: both('el'), keys: [[0.5, 1], [1.2, -0.1], [1.4, 0]] },
    { j: both('sh'), keys: [[0.6, 1], [1.3, -0.05], [1.45, 0]] },
    { j: both('pad'), keys: [[0.7, 1], [1.35, -0.2], [1.5, 0]] },
    { j: both('fist'), keys: [[1.2, 1], [1.5, 0]] },
    { j: both('bx'), keys: [[1.5, 1], [1.8, 0]] },
    { j: both('bp'), keys: [[1.55, 1], [2.15, -0.05], [2.3, 0]] },
    { j: ['nose'], keys: [[1.6, 1], [2.15, 0]] },
    { j: ['neck'], keys: [[2.2, 1], [2.5, -0.12], [2.62, 0]] },
    { j: ['visor'], keys: [[2.45, 1], [2.6, 0]] },
    // the touchdown: a soft crouch, then up
    { add: ['hips', 'p', 1], keys: [[1.22, 0], [1.34, -0.6], [1.6, -0.45], [1.95, 0]] },
    { add: ['knL', 'r', 0], keys: [[1.22, 0], [1.34, 0.7], [1.6, 0.55], [1.95, 0]] },
    { add: ['knR', 'r', 0], keys: [[1.22, 0], [1.34, 0.7], [1.6, 0.55], [1.95, 0]] },
    { add: ['hipL', 'r', 0], keys: [[1.22, 0], [1.34, -0.5], [1.6, -0.4], [1.95, 0]] },
    { add: ['hipR', 'r', 0], keys: [[1.22, 0], [1.34, -0.5], [1.6, -0.4], [1.95, 0]] },
    { add: ['waist', 'r', 0], keys: [[1.22, 0], [1.34, 0.2], [1.7, 0.1], [2.0, 0]] },
  ],
  beats: { touch: 1.3, visor: 2.5 },
  lamps: [0, 0.3],
};

/**
 * Robot -> drill: 2.3 s. The truck's start (a crouch, a hop that throws the legs back as the tracks), but the
 * body pitches all the way forward and lies down on them; the arms lie back along its flanks, the stacks
 * swing back over the deck, and last the drill slides out of the neck and grows to size (the beat 'bore': it
 * starts to spin from `spin`).
 */
export const TO_DRILL = {
  a: 'robot', b: 'drill', dur: 2.3, fwd: true, spin: 1.75,
  tracks: [
    { j: ['visor'], keys: [[0.05, 0], [0.3, 1]] },
    { j: ['neck'], keys: [[0.12, 0], [0.5, 1]] },
    { j: ['hips'], keys: [[0.16, 0], [0.58, 0.42], [0.98, 1]] },
    { j: ['waist'], keys: [[0.2, 0], [0.9, 1.05], [1.05, 1]] },
    { j: both('hip'), keys: [[0.2, 0], [0.88, 1.04], [1.04, 1]] },
    { j: both('kn'), keys: [[0.55, 0], [1.25, 1.02], [1.4, 1]] },
    { j: both('an'), keys: [[0.72, 0], [1.25, 1.05], [1.38, 1]] },
    { j: both('sh'), keys: [[0.3, 0], [1.1, 1.05], [1.25, 1]] },
    { j: both('pad'), keys: [[0.3, 0], [0.9, 1]] },
    { j: both('el'), keys: [[0.4, 0], [1.0, 1]] },
    { j: both('fist'), keys: [[0.5, 0], [0.9, 1]] },
    { j: both('stk'), keys: [[0.6, 0], [1.3, 1.05], [1.45, 1]] },
    { j: both('wf'), keys: [[1.0, 0], [1.4, 1]] },
    { j: ['drill'], keys: [[1.3, 0], [1.85, 1.04], [1.98, 1]] },
    { add: ['hips', 'p', 1], keys: [[0, 0], [0.16, -0.38], [0.44, 0.55], [0.72, 0.22], [0.98, 0], [1.05, -0.14], [1.24, 0.04], [1.42, 0]] },
    { add: ['knL', 'r', 0], keys: [[0.22, 0], [0.55, 1.1], [0.95, 0.15], [1.15, 0]] },
    { add: ['knR', 'r', 0], keys: [[0.26, 0], [0.59, 1.1], [0.99, 0.15], [1.19, 0]] },
    { add: ['hips', 'r', 0], keys: [[0.9, 0], [1.05, 0.07], [1.25, -0.025], [1.45, 0], [1.9, 0], [1.98, -0.04], [2.12, 0]] },
  ],
  beats: { land: 0.98, bore: 1.9 },
  wheels: [1.05, 99],
  lamps: [1.5, 99],
};

/**
 * Drill -> robot: 2.2 s. The drill spins down and slides back into the neck, the stacks swing up behind the
 * shoulders, the arms come back, the body rears up off the tracks, the legs plant, and the head rises last.
 */
export const DRILL_TO_ROBOT = {
  a: 'robot', b: 'drill', dur: 2.2,
  tracks: [
    { j: ['drill'], keys: [[0.1, 1], [0.55, 0]] },
    { j: both('stk'), keys: [[0.15, 1], [0.8, 0]] },
    { j: both('wf'), keys: [[0.1, 1], [0.4, 0]] },
    { j: both('sh'), keys: [[0.35, 1], [1.15, -0.05], [1.3, 0]] },
    { j: both('el'), keys: [[0.45, 1], [1.2, 0]] },
    { j: both('fist'), keys: [[1.0, 1], [1.3, 0]] },
    { j: both('pad'), keys: [[0.6, 1], [1.2, -0.15], [1.35, 0]] },
    { j: ['waist'], keys: [[0.35, 1], [1.15, -0.05], [1.3, 0]] },
    { j: ['hips'], keys: [[0.45, 1], [0.8, 0.72], [1.25, -0.04], [1.42, 0]] },
    { j: both('hip'), keys: [[0.4, 1], [1.02, -0.07], [1.22, 0]] },
    { j: both('kn'), keys: [[0.45, 1], [1.04, -0.03], [1.22, 0]] },
    { j: both('an'), keys: [[0.35, 1], [0.85, 0]] },
    { j: ['neck'], keys: [[1.35, 1], [1.65, -0.16], [1.82, 0]] },
    { j: ['visor'], keys: [[1.62, 1], [1.76, 0]] },
    { add: ['hips', 'r', 0], keys: [[0.25, 0], [0.56, -0.3], [0.94, -0.12], [1.24, 0.05], [1.44, 0]] },
    { add: ['hips', 'p', 1], keys: [[0.99, 0], [1.26, -0.3], [1.54, 0.05], [1.74, 0]] },
    { add: ['knL', 'r', 0], keys: [[1.04, 0], [1.29, 0.32], [1.64, 0]] },
    { add: ['knR', 'r', 0], keys: [[1.04, 0], [1.29, 0.32], [1.64, 0]] },
    { add: ['hipL', 'r', 0], keys: [[1.04, 0], [1.29, -0.2], [1.64, 0]] },
    { add: ['hipR', 'r', 0], keys: [[1.04, 0], [1.29, -0.2], [1.64, 0]] },
  ],
  beats: { plant: 1.26, visor: 1.68 },
  wheels: [0, 1.2],
  lamps: [0, 0.3],
};

export const CLIPS = {
  toTruck: TO_TRUCK, truckToRobot: TRUCK_TO_ROBOT, toJet: TO_JET, jetToRobot: JET_TO_ROBOT, toTank: TO_TANK, tankToRobot: TANK_TO_ROBOT,
  toHeli: TO_HELI, heliToRobot: HELI_TO_ROBOT, toDrill: TO_DRILL, drillToRobot: DRILL_TO_ROBOT,
};

/** Hermite through the keys [t, v] (tangents from the neighbours; zero at the ends). */
export function sampleKeys(keys, t) {
  const n = keys.length;
  if (!n) return 0;
  if (t <= keys[0][0]) return keys[0][1];
  if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 0;
  while (i < n - 2 && t > keys[i + 1][0]) i++;
  const [t0, v0] = keys[i], [t1, v1] = keys[i + 1];
  const h = Math.max(1e-6, t1 - t0), u = (t - t0) / h;
  const slope = (a, b) => (keys[b][1] - keys[a][1]) / Math.max(1e-6, keys[b][0] - keys[a][0]);
  // (a key that is a local extreme gets a flat tangent: an overshoot turns there, it does not run past)
  const tan = (k) => {
    if (k <= 0 || k >= n - 1) return 0;
    const a = slope(k - 1, k), b = slope(k, k + 1);
    if (a * b <= 0) return 0;
    return 0.5 * (a + b);
  };
  const m0 = tan(i) * h, m1 = tan(i + 1) * h;
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * v0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * v1 + (u3 - u2) * m1;
}
