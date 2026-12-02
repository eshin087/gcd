// The Hauler's shapes and the folds between them (Pit Viper, ADR-hauler-pit-viper; the mechanism ADR-hauler-proto).
// Content is data: each joint's value in each form, and the choreography of each fold as keyed tracks.
//
// A POSE is a joint's local transform per form: p (position, model units), r (Euler XYZ, rad), s (a uniform scale,
// or [x, y, z]: a kit telescoping along one axis). Model units are drawn at HAULER_SCALE (hauler.js).
//
// ROBOT  facing +Z, the root on the ground between the feet; every kit (body.js) folded small inside the body.
// TRUCK  a cab-over, its front at +Z: the chest the cab (its number plate under the windscreen kit, the pads the
//        roof's corners with the guns up), the pelvis the front axle and the bumper kit, the legs back as the
//        chassis on the shins' wheels, the arms down the cab's sides, the back plates laid back behind the cab
//        under the two swept launcher housings.
// JET    the robot face-down, head forward: the legs together back as the fuselage (the heel thrusters the
//        nozzles), the back plates and their extensions swept out as the wings (yellow tips), the nose cone kit
//        out over the sunk head (its amber canopy up), the calves' fins raised and canted.
// TANK   the legs spread back inside their track belts, the hull kit between them (its skirts over the tracks),
//        the chest sunk in the middle as the turret, the forearms out of its face as the twin barrels' mantlets
//        (the barrels telescoping out of them), the back plates folded on the turret's back.
// HELI   face-down as the jet: the legs together as the tail boom (fins up, the heel ring the tail rotor), the
//        back plates and extensions as the two rotor blades round a hub over the spine, the arms out as stub
//        wings with the rocket faces at their ends, the nose cone out.
// BIKE   a motorcycle (ADR-hauler-strikes): the pelvis the front axle (its two hub wheels side by side: one fat
//        tyre), the legs back as the frame to the shins' wheels (the rear tyre), the torso leaning back over them as
//        the tank and the seat, the arms down to the front axle as the forks, the heel thrusters the exhausts.
// MISSILE a cruise missile: the robot rigid and upright, the legs together (the heel thrusters the nozzles, the
//        calves' fins out), the arms tight down its sides, the jet's nose cone out over the sunk head.
// CAR    a sports car: the truck's chassis (the pelvis the front axle, the legs back on the shins' wheels), the
//        torso lying back low on it as the cabin, the bumper and its lamps out, the back plates up as a spoiler.
// (The driller and its undermining were taken out, the owner 2026-12-01: "lets get rid of the digging
// transformation"; ADR-hauler-strikes.)
//
// THE FOLD is a set of TRACKS (as before): a clip blends from form `a` (w = 0) to form `b` (w = 1); a track drives
// the weight w of some joints through its keys [t (s), w]; an ADD track adds an offset to one channel of one joint;
// `lift` keys raise the whole figure (world metres; `liftScale`: a share of the altitude it started at). Hermite
// through the keys with a flat tangent at an extreme. Each direction is its own clip. The body moves first and
// the kit deploys last; out of a form the kit stows first.

import { HAULER_MODEL_POSE } from './haulerModel.js';

const PI = Math.PI, PI2 = PI / 2;

/** The robot: every kit folded small inside the body. */
const ROBOT = {
  hips: { p: [0, 3.4, 0], r: [0, 0, 0] },
  waist: { p: [0, 0.3, 0], r: [0, 0, 0] },
  neck: { p: [0, 2.35, 0.05], r: [0, 0, 0] },
  visor: { p: [0, 0, 0], r: [0, 0, 0], s: 1 },
  bumper: { p: [0, 0.1, 0.1], r: [0, 0, 0], s: 0.22 },
  glass: { p: [0, 1.95, 0.4], r: [0, 0, 0], s: [0.4, 0.25, 0.4] },
  nose: { p: [0, 1.4, 0], r: [0, 0, 0], s: 0.3 },
  hull: { p: [0, 0, 0.05], r: [0, 0, 0], s: 0.09 },
  shL: { p: [1.25, 2.0, 0], r: [0, 0, 0.2] },
  padL: { p: [0, 0.15, 0], r: [0, 0, -0.5] },
  gunL: { p: [0.2, 0, 0.05], r: [0, 0, 0], s: 0.22 },
  elL: { p: [0, -1.3, 0], r: [-0.15, 0, 0] },
  barL: { p: [0, 0, 0], r: [0, 0, 0], s: [1, 0.28, 1] },
  tubeL: { p: [0, -0.8, 0], r: [0, 0, 0], s: 0.18 },
  fistL: { p: [0, -1.25, 0.04], r: [0, 0, 0], s: 1 },
  bpL: { p: [0.42, 2.2, -0.78], r: [PI - 0.12, 0, 0] },
  bxL: { p: [0, 0.05, -0.14], r: [0, 0, 0], s: [1, 0.5, 1] },
  lchL: { p: [0, 0.3, 0.1], r: [0, 0, 0], s: [0.3, 0.3, 0.05] },
  hipL: { p: [0.55, -0.2, 0], r: [-0.03, 0, 0.07] },
  knL: { p: [0, -1.35, 0], r: [0.06, 0, 0] },
  finL: { p: [0, -0.35, -0.42], r: [-PI2, 0, 0] },
  trkL: { p: [0, -0.8, 0], r: [0, 0, 0], s: 0.12 },
  anL: { p: [0, -1.5, 0], r: [-0.03, 0, -0.06] },
  wfL: { p: [0.26, 0, -0.04], r: [0, 0, 0], s: 0.3 },
  w1L: { p: [0.05, -0.5, -0.02], r: [0, 0, 0], s: 0.38 },
  w2L: { p: [0.05, -1.25, -0.02], r: [0, 0, 0], s: 0.38 },
};

// (the sunk head and the folded fist every form shares)
const SUNK = { neck: { p: [0, 1.3, 0], r: [0, 0, 0] }, visor: { p: [0, 0, 0], r: [0, 0, 0], s: 0.01 } };
const FIST_IN = { fistL: { p: [0, -0.75, 0.04], r: [0, 0, 0], s: 0.6 } };

const TRUCK = {
  ...ROBOT,
  ...SUNK,
  ...FIST_IN,
  hips: { p: [0, 1.0, 1.8], r: [0, 0, 0] },
  waist: { p: [0, -0.65, 0.05], r: [0, 0, 0] },
  bumper: { p: [0, -0.25, 0.72], r: [0, 0, 0], s: 1 },
  glass: { p: [0, 2.72, 0.5], r: [-0.12, 0, 0], s: 1 },
  shL: { p: [1.25, 2.28, -0.1], r: [0, 0, 0] },
  padL: { p: [0, 0.22, 0], r: [0, 0, 0] },
  gunL: { p: [0.12, 0.38, 0.3], r: [0, 0, 0], s: 1 },
  elL: { p: [0, -1.3, 0], r: [PI2, 0, 0] },
  bpL: { p: [0.78, 1.05, -0.75], r: [-PI2, 0, 0] },
  bxL: { p: [0, 1.9, -0.1], r: [0, 0, 0] },
  lchL: { p: [0, 0, 0.12], r: [0, 0, 0], s: 1 },
  hipL: { p: [1.05, -0.2, -0.2], r: [PI2, 0, 0] },
  knL: { p: [0, -2.2, 0], r: [0, 0, 0] },
  anL: { p: [0, -1.5, 0], r: [PI, 0, 0] },
  wfL: { p: [1.55, -0.15, 0.12], r: [0, 0, 0], s: 1 },
  w1L: { p: [0.5, -0.45, -0.02], r: [0, 0, 0], s: 1 },
  w2L: { p: [0.5, -2.2, -0.02], r: [0, 0, 0], s: 1 },
};

const JET = {
  ...ROBOT,
  ...SUNK,
  ...FIST_IN,
  hips: { p: [0, 1.0, -0.4], r: [PI2, 0, 0] },
  waist: { p: [0, 0.3, 0.06], r: [0, 0, 0] },
  nose: { p: [0, 2.4, 0.1], r: [0, 0, 0], s: 1.3 },
  shL: { p: [1.0, 2.0, 0.05], r: [0, 0, 0] },
  padL: { p: [0, 0.1, 0], r: [0, 0, -0.1] },
  elL: { p: [0, -1.3, 0], r: [0, 0, 0] },
  bpL: { p: [0.5, 1.9, -0.62], r: [0, 0, -2.4] },
  bxL: { p: [0.02, 1.85, -0.04], r: [0, 0, -0.1] },
  hipL: { p: [0.46, -0.25, -0.05], r: [0, 0, 0] },
  knL: { p: [0, -1.4, 0], r: [0, 0, 0] },
  finL: { p: [0.2, -0.3, -0.42], r: [0, -0.34, 0] },
  anL: { p: [0, -1.5, 0], r: [-PI2, 0, 0] },
};

const TANK = {
  ...ROBOT,
  ...SUNK,
  ...FIST_IN,
  hips: { p: [0, 0.95, 1.4], r: [0, 0, 0] },
  hull: { p: [0, 0, -0.6], r: [0, 0, 0], s: 1 },
  waist: { p: [0, -0.6, -1.7], r: [0, 0, 0] },
  shL: { p: [0.32, 1.62, -0.6], r: [-PI2, 0, 0] },
  padL: { p: [0, 0.15, 0], r: [0, 0, 0] },
  elL: { p: [0, -1.3, 0], r: [0, 0, 0] },
  barL: { p: [0, 0, 0], r: [0, 0, 0], s: 1 },
  fistL: { p: [0, -0.75, 0.04], r: [0, 0, 0], s: 0.5 },
  hipL: { p: [1.35, -0.2, -0.15], r: [PI2, 0, 0] },
  knL: { p: [0, -1.9, 0], r: [0, 0, 0] },
  trkL: { p: [0, -0.15, 0], r: [0, 0, 0], s: 1 },
  anL: { p: [0, -1.5, 0], r: [PI, 0, 0] },
};

/** The helicopter's rotor turns round its Z axis here (in the waist's frame: over the spine). */
export const ROTOR_HUB = [0, 1.6, -1.8];
const HELI = {
  ...JET,
  nose: { p: [0, 2.45, 0.12], r: [0, 0, 0], s: 1 },
  hipL: { p: [0.32, -0.25, -0.05], r: [0, 0, 0] },
  knL: { p: [0, -1.45, 0], r: [0, 0, 0] },
  shL: { p: [1.45, 1.75, 0.1], r: [0, 0, PI2] },
  padL: { p: [0, 0.05, 0], r: [0, 0, 0.1] },
  elL: { p: [0, -1.3, 0], r: [0, 0, PI2] },
  tubeL: { p: [0, -1.4, 0], r: [0, 0, 0], s: 1 },
  bpL: { p: [ROTOR_HUB[0] + 0.18, ROTOR_HUB[1], ROTOR_HUB[2]], r: [0, 0, -PI2] },
  bxL: { p: [0, 1.9, -0.04], r: [0, 0, 0] },
};

const BIKE = {
  ...ROBOT,
  ...SUNK,
  ...FIST_IN,
  hips: { p: [0, 1.0, 1.2], r: [0, 0, 0] },
  waist: { p: [0, 0.3, -0.35], r: [-1.0, 0, 0] },
  shL: { p: [0.85, 2.0, 0], r: [0, 0, 0.04] },
  padL: { p: [0, 0.1, 0], r: [0, 0, -0.2] },
  elL: { p: [0, -1.3, 0], r: [0, 0, 0] },
  bpL: { p: [0.42, 2.0, -0.7], r: [PI, 0, 0] },
  hipL: { p: [0.28, -0.05, 0], r: [PI2, 0, 0] },
  knL: { p: [0, -1.35, 0], r: [0, 0, 0] },
  anL: { p: [0, -1.5, 0], r: [-PI2, 0, 0] },
  wfL: { p: [0.33, 0, -0.04], r: [0, 0, 0], s: 1.25 },
  w2L: { p: [0.05, -1.25, -0.02], r: [0, 0, 0], s: 1.25 },
};

const MISSILE = {
  ...ROBOT,
  ...SUNK,
  ...FIST_IN,
  hips: { p: [0, 3.9, 0], r: [0, 0, 0] },
  nose: { p: [0, 2.45, 0], r: [0, 0, 0], s: 1.35 },
  shL: { p: [0.95, 1.85, 0], r: [0, 0, 0] },
  padL: { p: [0, 0.1, 0], r: [0, 0, 0.2] },
  elL: { p: [0, -1.3, 0], r: [0, 0, 0] },
  hipL: { p: [0.24, -0.2, 0], r: [0, 0, 0] },
  knL: { p: [0, -1.35, 0], r: [0, 0, 0] },
  anL: { p: [0, -1.5, 0], r: [-PI2, 0, 0] },
  finL: { p: [0.3, -0.7, 0], r: [-PI2, 0, -0.55] },
};

const CAR = {
  ...TRUCK,
  glass: ROBOT.glass,
  gunL: ROBOT.gunL,
  lchL: ROBOT.lchL,
  bxL: ROBOT.bxL,
  hips: { p: [0, 0.95, 1.7], r: [0, 0, 0] },
  waist: { p: [0, -0.3, -0.2], r: [-1.42, 0, 0] },
  shL: { p: [0.95, 2.0, 0], r: [0, 0, 0.1] },
  padL: { p: [0, 0.1, 0], r: [0, 0, -0.3] },
  elL: { p: [0, -1.3, 0], r: [0, 0, 0] },
  bpL: { p: [0.6, 2.25, -0.5], r: [PI2 + 0.3, 0, 0] },
  bumper: { p: [0, -0.3, 0.7], r: [0, 0, 0], s: 1 },
  wfL: { p: [1.45, -0.12, 0.1], r: [0, 0, 0], s: 1.05 },
  w1L: ROBOT.w1L,
  w2L: { p: [0.5, -2.2, -0.02], r: [0, 0, 0], s: 1.05 },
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

/**
 * The sculpted body's robot (`?haulerBody=sheet`, ADR-hauler-sheet-body): the back plates fold up into a V between
 * the shoulder blades, shorter, as on the sheet's back, instead of hanging down it as a slab (seen from the front, the
 * slab filled the waist the sheet keeps open). Every clip unfolds them from here as from the robot.
 */
const SHEET_ROBOT = {
  bpL: { p: [0.36, 2.3, -0.7], r: [PI - 0.22, 0, 0.42], s: [0.9, 0.62, 1] },
  bxL: { p: [0, 0.05, -0.14], r: [0, 0, 0], s: [0.8, 0.4, 1] },
};

/**
 * The modelled robot's rest pose (`?haulerBody=model`, ADR-hauler-sheet-body): its joints where the sheet's are (longer
 * legs in a wider stance, the arms hanging a little forward), as hauler_robot.py modelled it; the kits (the vehicles'
 * parts, which the sheet's robot does not show) folded away inside the body. Every clip unfolds them from here.
 */
const TUCK = (p) => ({ p, r: [0, 0, 0], s: 0.02 });
const MODEL_ROBOT = {
  ...Object.fromEntries(Object.entries(HAULER_MODEL_POSE).filter(([k]) => !k.endsWith('R')).map(([k, v]) => [k, { p: v.p, r: v.r, s: 1 }])),
  bumper: TUCK([0, 0.1, 0]), glass: TUCK([0, 1.0, 0]), nose: TUCK([0, 1.0, 0]), hull: TUCK([0, 0, 0]),
  gunL: TUCK([0, 0, 0]), barL: TUCK([0, 0, 0]), tubeL: TUCK([0, -0.4, 0]), finL: TUCK([0, -0.4, 0]), trkL: TUCK([0, -0.6, 0]),
  wfL: TUCK([0.1, 0, 0]), w1L: TUCK([0, -0.5, 0]), w2L: TUCK([0, -1.0, 0]),
  bpL: { p: [0.2, 1.0, -0.2], r: [PI - 0.12, 0, 0], s: 0.02 }, bxL: TUCK([0, 0.05, -0.14]), lchL: TUCK([0, 0.3, 0.1]),
};

/** The forms' poses (`body`: body.js bodyOf(): 'sheet' and 'model' pose the robot their own way). */
export function makePoses(body = 'box') {
  const robot = body === 'sheet' ? { ...ROBOT, ...SHEET_ROBOT } : body === 'model' ? { ...ROBOT, ...MODEL_ROBOT } : ROBOT;
  return { robot: mirror(robot), truck: mirror(TRUCK), jet: mirror(JET), tank: mirror(TANK), heli: mirror(HELI), bike: mirror(BIKE), missile: mirror(MISSILE), car: mirror(CAR) };
}

const both = (n) => [n + 'L', n + 'R'];
/** A weight track for paired joints by their stem ('gun' -> gunL, gunR). */
const kit = (stems, keys) => ({ j: stems.flatMap(both), keys });

/**
 * Robot -> truck: 2.05 s. A crouch, a hop that throws the legs back as the chassis while the head drops into the
 * chest; the torso sinks onto the pelvis as the cab and the arms fold down its sides; the back plates swing over
 * and down behind the cab, and on the landing (on the wheels, a squash) the kit deploys: the housings rise out of
 * the plates, the windscreen and roof slide up out of the chest, the bumper spreads, the roof guns come up.
 */
export const TO_TRUCK = {
  a: 'robot', b: 'truck', dur: 2.05, fwd: true,
  tracks: [
    { j: ['visor'], keys: [[0.05, 0], [0.3, 1]] },
    { j: ['neck'], keys: [[0.12, 0], [0.5, 1]] },
    { j: ['hips'], keys: [[0.16, 0], [0.58, 0.42], [0.98, 1]] },
    { j: ['waist'], keys: [[0.2, 0], [1.0, 1.03], [1.12, 1]] },
    kit(['pad', 'sh'], [[0.25, 0], [0.85, 1.04], [0.98, 1]]),
    kit(['el'], [[0.38, 0], [0.98, 1.08], [1.14, 1]]),
    kit(['fist'], [[0.5, 0], [0.9, 1]]),
    kit(['bp'], [[0.28, 0], [0.85, 1.08], [0.98, 1]]),
    kit(['bx'], [[0.5, 0], [0.9, 1]]),
    kit(['hip'], [[0.2, 0], [0.88, 1.04], [1.04, 1]]),
    kit(['kn'], [[0.55, 0], [1.25, 1.02], [1.4, 1]]),
    kit(['an'], [[0.72, 0], [1.25, 1.05], [1.38, 1]]),
    kit(['wf', 'w1', 'w2'], [[0.7, 0], [1.05, 1]]),
    // the kit, on the landing
    kit(['lch'], [[1.0, 0], [1.5, 1.04], [1.62, 1]]),
    { j: ['glass'], keys: [[1.05, 0], [1.55, 1.03], [1.65, 1]] },
    { j: ['bumper'], keys: [[1.0, 0], [1.4, 1]] },
    kit(['gun'], [[1.4, 0], [1.8, 1.06], [1.9, 1]]),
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
 * Truck -> robot: 2.1 s. The kit stows first (the guns, the windscreen, the bumper, the housings into the plates),
 * then the cab rears up on its back wheels, the legs swing down under it and plant, the body rises out of them,
 * the plates fold up the back, the arms unfold, and the head comes up LAST with the eyes lighting.
 */
export const TRUCK_TO_ROBOT = {
  a: 'robot', b: 'truck', dur: 2.1,
  tracks: [
    kit(['gun'], [[0, 1], [0.25, 0]]),
    { j: ['glass'], keys: [[0, 1], [0.35, 0]] },
    { j: ['bumper'], keys: [[0.05, 1], [0.35, 0]] },
    kit(['lch'], [[0.05, 1], [0.45, 0]]),
    kit(['wf', 'w1', 'w2'], [[0.6, 1], [1.0, 0]]),
    { j: ['hips'], keys: [[0.15, 1], [0.55, 0.72], [1.0, -0.04], [1.18, 0]] },
    { j: ['waist'], keys: [[0.2, 1], [1.0, 0]] },
    kit(['hip'], [[0.12, 1], [0.78, -0.07], [0.98, 0]]),
    kit(['kn'], [[0.2, 1], [0.8, -0.03], [0.98, 0]]),
    kit(['an'], [[0.1, 1], [0.6, 0]]),
    kit(['bx'], [[0.35, 1], [0.7, 0]]),
    kit(['bp'], [[0.45, 1], [0.95, -0.08], [1.12, 0]]),
    kit(['sh', 'pad'], [[0.5, 1], [1.08, -0.05], [1.25, 0]]),
    kit(['el'], [[0.62, 1], [1.2, -0.12], [1.42, 0]]),
    kit(['fist'], [[1.0, 1], [1.3, 0]]),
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
 * Robot -> jet: 1.9 s. A deep crouch, a LEAP; in the air the body pitches forward into a dive, the legs snap
 * together behind it (the heels turned back: the nozzles), the plates swing out as the wings and their
 * extensions run out to the yellow tips, the nose cone slides out over the sunk head, the fins rise, and the
 * engines light ('ignite'): it is flying before it would have landed.
 */
export const TO_JET = {
  a: 'robot', b: 'jet', dur: 1.9, fwd: true,
  lift: [[0, 0], [0.3, 0], [0.75, 3.4], [1.3, 5.0], [1.9, 5.6]],
  tracks: [
    { j: ['visor'], keys: [[0.05, 0], [0.3, 1]] },
    { j: ['neck'], keys: [[0.1, 0], [0.5, 1]] },
    { j: ['hips'], keys: [[0.32, 0], [1.1, 1.05], [1.32, 1]] },
    { j: ['waist'], keys: [[0.3, 0], [1.0, 1]] },
    kit(['hip'], [[0.35, 0], [0.95, 1.05], [1.1, 1]]),
    kit(['kn'], [[0.4, 0], [1.0, 1]]),
    kit(['an'], [[0.55, 0], [1.1, 1.06], [1.24, 1]]),
    kit(['sh'], [[0.4, 0], [1.05, 1.04], [1.2, 1]]),
    kit(['pad'], [[0.45, 0], [1.05, 1]]),
    kit(['el'], [[0.4, 0], [1.0, 1]]),
    kit(['fist'], [[0.5, 0], [0.85, 1]]),
    { j: ['nose'], keys: [[0.6, 0], [1.15, 1.04], [1.28, 1]] },
    kit(['bp'], [[0.72, 0], [1.25, 1.07], [1.4, 1]]),
    kit(['bx'], [[1.15, 0], [1.55, 1.04], [1.65, 1]]),
    kit(['fin'], [[1.05, 0], [1.4, 1.12], [1.55, 1]]),
    { add: ['hips', 'p', 1], keys: [[0, 0], [0.26, -0.75], [0.45, 0.2], [0.7, 0]] },
    { add: ['waist', 'r', 0], keys: [[0.05, 0], [0.26, 0.3], [0.55, -0.1], [0.9, 0]] },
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
 * Jet -> robot: 2.0 s. It drops nose-up, the wings fold, the nose cone slides home, the body swings upright feet
 * first, the legs open and it LANDS ('slam': a crouch into the floor), the arms come down, the head rises last.
 */
export const JET_TO_ROBOT = {
  a: 'robot', b: 'jet', dur: 2.0, liftScale: true,
  lift: [[0, 1], [0.35, 0.92], [0.85, 0.32], [1.1, 0]],
  tracks: [
    kit(['bx'], [[0, 1], [0.3, 0]]),
    kit(['fin'], [[0, 1], [0.3, 0]]),
    kit(['bp'], [[0.1, 1], [0.6, -0.06], [0.75, 0]]),
    { j: ['nose'], keys: [[0.15, 1], [0.6, 0]] },
    { j: ['hips'], keys: [[0.1, 1], [0.8, 0.05], [1.0, -0.05], [1.12, 0]] },
    { j: ['waist'], keys: [[0.15, 1], [0.9, 0]] },
    kit(['hip', 'kn', 'an'], [[0.3, 1], [0.95, 0]]),
    kit(['sh'], [[0.7, 1], [1.3, -0.06], [1.45, 0]]),
    kit(['pad'], [[0.75, 1], [1.3, -0.2], [1.45, 0]]),
    kit(['el'], [[0.8, 1], [1.35, -0.12], [1.5, 0]]),
    kit(['fist'], [[1.1, 1], [1.4, 0]]),
    { j: ['neck'], keys: [[1.3, 1], [1.55, -0.16], [1.72, 0]] },
    { j: ['visor'], keys: [[1.55, 1], [1.68, 0]] },
    { add: ['hips', 'p', 1], keys: [[1.05, 0], [1.16, -0.95], [1.5, -0.7], [1.8, 0.04], [1.95, 0]] },
    { add: ['knL', 'r', 0], keys: [[1.05, 0], [1.16, 0.75], [1.5, 0.6], [1.85, 0]] },
    { add: ['knR', 'r', 0], keys: [[1.05, 0], [1.16, 1.3], [1.5, 1.15], [1.85, 0]] },
    { add: ['hipL', 'r', 0], keys: [[1.05, 0], [1.16, -0.75], [1.5, -0.6], [1.85, 0]] },
    { add: ['hipR', 'r', 0], keys: [[1.05, 0], [1.16, -0.3], [1.5, -0.25], [1.85, 0]] },
    { add: ['anR', 'r', 0], keys: [[1.05, 0], [1.16, -0.8], [1.5, -0.7], [1.85, 0]] },
    { add: ['waist', 'r', 0], keys: [[1.05, 0], [1.16, 0.32], [1.5, 0.25], [1.9, 0]] },
    { add: ['hips', 'r', 0], keys: [[0, 0], [0.3, -0.5], [0.7, -0.25], [1.0, 0]] },
  ],
  beats: { slam: 1.1, visor: 1.6 },
  burn: [0, 0.55],
  lamps: [0, 0.25],
};

/**
 * Robot -> tank: 2.3 s. The truck's start (a crouch, a hop, the legs thrown back), then the tank's own half: the
 * track belts run out of the shins round the legs, the torso slides back and sinks in as the turret, the plates
 * swing down the flanks, the arms lay forward out of its face and LAST the barrels telescope out of the forearms
 * ('lock': they clank home and the hull rocks).
 */
export const TO_TANK = {
  a: 'robot', b: 'tank', dur: 2.3, fwd: true,
  tracks: [
    { j: ['visor'], keys: [[0.05, 0], [0.3, 1]] },
    { j: ['neck'], keys: [[0.12, 0], [0.5, 1]] },
    { j: ['hips'], keys: [[0.16, 0], [0.58, 0.42], [0.98, 1]] },
    { j: ['waist'], keys: [[0.2, 0], [0.9, 0.42], [1.32, 1.04], [1.48, 1]] },
    kit(['hip'], [[0.2, 0], [0.88, 1.04], [1.04, 1]]),
    kit(['kn'], [[0.55, 0], [1.25, 1.02], [1.4, 1]]),
    kit(['an'], [[0.72, 0], [1.25, 1.05], [1.38, 1]]),
    kit(['trk'], [[0.85, 0], [1.3, 1.04], [1.42, 1]]),
    { j: ['hull'], keys: [[0.95, 0], [1.38, 1.04], [1.5, 1]] },
    kit(['pad'], [[0.25, 0], [0.8, 1]]),
    kit(['sh'], [[0.6, 0], [1.4, 1.05], [1.55, 1]]),
    kit(['el'], [[0.6, 0], [1.3, 1]]),
    kit(['fist'], [[0.5, 0], [0.9, 1]]),
    kit(['bar'], [[1.5, 0], [1.85, 1.06], [1.98, 1]]),
    { add: ['hips', 'p', 1], keys: [[0, 0], [0.16, -0.38], [0.44, 0.55], [0.72, 0.22], [0.98, 0], [1.05, -0.14], [1.24, 0.04], [1.42, 0]] },
    { add: ['waist', 'r', 0], keys: [[0.05, 0], [0.2, 0.18], [0.5, 0.34], [0.98, 0.04], [1.08, -0.06], [1.3, 0]] },
    { add: ['knL', 'r', 0], keys: [[0.22, 0], [0.55, 1.1], [0.95, 0.15], [1.15, 0]] },
    { add: ['knR', 'r', 0], keys: [[0.26, 0], [0.59, 1.1], [0.99, 0.15], [1.19, 0]] },
    { add: ['hips', 'r', 0], keys: [[0.9, 0], [1.05, 0.07], [1.25, -0.025], [1.45, 0], [1.98, 0], [2.04, -0.05], [2.18, 0.015], [2.3, 0]] },
  ],
  beats: { land: 0.98, lock: 1.98 },
  wheels: [1.05, 99],
  lamps: [1.6, 99],
};

/**
 * Tank -> robot: 2.3 s. The barrels run back into the forearms, the arms swing down, the plates fold up the
 * back, the turret slides forward out of the hull, the track belts run into the shins, the hull rears up, the legs
 * plant, and the head rises last.
 */
export const TANK_TO_ROBOT = {
  a: 'robot', b: 'tank', dur: 2.3,
  tracks: [
    kit(['bar'], [[0, 1], [0.3, 0]]),
    kit(['sh'], [[0.2, 1], [0.9, -0.05], [1.05, 0]]),
    kit(['el'], [[0.25, 1], [1.0, 0]]),
    kit(['fist'], [[0.9, 1], [1.2, 0]]),
    kit(['pad'], [[0.5, 1], [1.0, 0]]),
    { j: ['hull'], keys: [[0.1, 1], [0.5, 0]] },
    { j: ['waist'], keys: [[0.35, 1], [1.15, 0]] },
    kit(['trk'], [[0.35, 1], [0.75, 0]]),
    { j: ['hips'], keys: [[0.45, 1], [0.8, 0.72], [1.25, -0.04], [1.42, 0]] },
    kit(['hip'], [[0.4, 1], [1.02, -0.07], [1.22, 0]]),
    kit(['kn'], [[0.45, 1], [1.04, -0.03], [1.22, 0]]),
    kit(['an'], [[0.35, 1], [0.85, 0]]),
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
 * Robot -> helicopter: 2.5 s. A crouch while the plates fan out sideways on its back (the rotor), a jump, the
 * rotor whirs up ('spin') as the body tips forward in the air, the legs close into the tail, the arms swing out
 * into stub wings and the rocket faces slide out of the forearms, the nose cone slides out; it hangs in the air.
 */
export const TO_HELI = {
  a: 'robot', b: 'heli', dur: 2.5, fwd: true, rotor: 0.85,
  lift: [[0, 0], [0.38, 0], [0.8, 1.8], [1.4, 3.2], [2.5, 4.6]],
  tracks: [
    { j: ['visor'], keys: [[0.05, 0], [0.3, 1]] },
    { j: ['neck'], keys: [[0.1, 0], [0.5, 1]] },
    kit(['bp'], [[0.12, 0], [0.72, 1.04], [0.85, 1]]),
    kit(['bx'], [[0.5, 0], [0.82, 1.03], [0.9, 1]]),
    { j: ['nose'], keys: [[0.9, 0], [1.5, 1.04], [1.62, 1]] },
    { j: ['hips'], keys: [[0.45, 0], [1.45, 1.04], [1.6, 1]] },
    { j: ['waist'], keys: [[0.45, 0], [1.4, 1]] },
    kit(['hip'], [[0.5, 0], [1.3, 1.04], [1.45, 1]]),
    kit(['kn'], [[0.5, 0], [1.3, 1]]),
    kit(['an'], [[0.6, 0], [1.35, 1.05], [1.5, 1]]),
    kit(['sh'], [[0.8, 0], [1.6, 1.05], [1.75, 1]]),
    kit(['pad'], [[0.8, 0], [1.5, 1]]),
    kit(['el'], [[1.0, 0], [1.8, 1.06], [1.95, 1]]),
    kit(['fist'], [[0.9, 0], [1.3, 1]]),
    kit(['tube'], [[1.6, 0], [2.0, 1.05], [2.1, 1]]),
    kit(['fin'], [[1.5, 0], [1.95, 1.1], [2.1, 1]]),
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
 * Helicopter -> robot: 2.75 s. It settles as the body swings upright under the rotor, the rocket faces and the
 * nose cone slide home, the legs open and it TOUCHES down ('touch'), the rotor runs down and stops square
 * (`rotorStop`), the blades fold back down its back, the arms come in, and the head rises last.
 */
export const HELI_TO_ROBOT = {
  a: 'robot', b: 'heli', dur: 2.75, liftScale: true, rotorStop: 1.5,
  lift: [[0, 1], [0.5, 0.75], [1.1, 0.12], [1.3, 0]],
  tracks: [
    kit(['tube'], [[0, 1], [0.3, 0]]),
    kit(['fin'], [[0, 1], [0.3, 0]]),
    { j: ['nose'], keys: [[0.1, 1], [0.5, 0]] },
    { j: ['hips'], keys: [[0.15, 1], [1.1, 0.04], [1.3, -0.04], [1.42, 0]] },
    { j: ['waist'], keys: [[0.2, 1], [1.1, 0]] },
    kit(['hip', 'kn', 'an'], [[0.3, 1], [1.15, 0]]),
    kit(['el'], [[0.5, 1], [1.2, -0.1], [1.4, 0]]),
    kit(['sh'], [[0.6, 1], [1.3, -0.05], [1.45, 0]]),
    kit(['pad'], [[0.7, 1], [1.35, -0.2], [1.5, 0]]),
    kit(['fist'], [[1.2, 1], [1.5, 0]]),
    kit(['bx'], [[1.5, 1], [1.8, 0]]),
    kit(['bp'], [[1.55, 1], [2.15, -0.05], [2.3, 0]]),
    { j: ['neck'], keys: [[2.2, 1], [2.5, -0.12], [2.62, 0]] },
    { j: ['visor'], keys: [[2.45, 1], [2.6, 0]] },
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
 * Robot -> bike: 2.0 s. A drop into a crouch that pitches the body back; the legs swing back level as the frame
 * while the pelvis comes forward and down onto the front axle; the torso lies back over them and the arms come
 * down to the axle as the forks; the feet turn back (the exhausts) and LAST the wheels grow out of the pelvis and
 * the shins ('land': on its tyres, a squash).
 */
export const TO_BIKE = {
  a: 'robot', b: 'bike', dur: 2.0, fwd: true,
  tracks: [
    { j: ['visor'], keys: [[0.05, 0], [0.3, 1]] },
    { j: ['neck'], keys: [[0.1, 0], [0.45, 1]] },
    { j: ['hips'], keys: [[0.15, 0], [0.62, 0.55], [0.95, 1.03], [1.08, 1]] },
    { j: ['waist'], keys: [[0.18, 0], [0.85, 1.05], [1.0, 1]] },
    kit(['hip'], [[0.2, 0], [0.82, 1.05], [0.98, 1]]),
    kit(['kn'], [[0.25, 0], [0.85, 1]]),
    kit(['an'], [[0.45, 0], [1.0, 1.06], [1.12, 1]]),
    kit(['sh', 'pad'], [[0.3, 0], [0.95, 1.04], [1.08, 1]]),
    kit(['el'], [[0.35, 0], [1.0, 1]]),
    kit(['fist'], [[0.45, 0], [0.85, 1]]),
    kit(['bp'], [[0.3, 0], [0.95, 1]]),
    kit(['wf', 'w2'], [[0.75, 0], [1.12, 1.06], [1.22, 1]]),
    { add: ['hips', 'p', 1], keys: [[0, 0], [0.15, -0.45], [0.45, 0.1], [0.7, 0], [0.98, -0.1], [1.15, 0]] },
    { add: ['knL', 'r', 0], keys: [[0.05, 0], [0.18, 0.7], [0.6, 0.2], [0.9, 0]] },
    { add: ['knR', 'r', 0], keys: [[0.05, 0], [0.18, 0.7], [0.64, 0.2], [0.94, 0]] },
    { add: ['hipL', 'r', 0], keys: [[0.05, 0], [0.18, -0.5], [0.5, 0], [0.8, 0]] },
    { add: ['hipR', 'r', 0], keys: [[0.05, 0], [0.18, -0.5], [0.5, 0], [0.8, 0]] },
  ],
  beats: { land: 0.98 },
  wheels: [0.9, 99],
  lamps: [1.0, 99],
  burn: [1.1, 99],
};

/**
 * Bike -> robot: 2.0 s. A WHEELIE: the front lifts as the wheels sink into the pelvis and the shins, the torso
 * swings up off the frame, the legs swing down under it and plant ('plant'), the arms come back and the head rises
 * last.
 */
export const BIKE_TO_ROBOT = {
  a: 'robot', b: 'bike', dur: 2.0,
  tracks: [
    kit(['wf', 'w2'], [[0.15, 1], [0.55, 0]]),
    kit(['an'], [[0, 1], [0.45, 0]]),
    { j: ['waist'], keys: [[0.05, 1], [0.8, -0.06], [0.98, 0]] },
    { j: ['hips'], keys: [[0.1, 1], [0.55, 0.6], [0.95, -0.04], [1.1, 0]] },
    kit(['hip'], [[0.15, 1], [0.8, -0.06], [0.98, 0]]),
    kit(['kn'], [[0.2, 1], [0.85, 0]]),
    kit(['bp'], [[0.2, 1], [0.8, 0]]),
    kit(['sh', 'pad'], [[0.3, 1], [1.0, -0.06], [1.15, 0]]),
    kit(['el'], [[0.35, 1], [1.05, 0]]),
    kit(['fist'], [[0.8, 1], [1.15, 0]]),
    { j: ['neck'], keys: [[1.0, 1], [1.3, -0.14], [1.45, 0]] },
    { j: ['visor'], keys: [[1.28, 1], [1.42, 0]] },
    // the wheelie: the front up on the back wheel, then down onto the feet
    { add: ['hips', 'r', 0], keys: [[0, 0], [0.3, -0.55], [0.6, -0.35], [0.9, 0.05], [1.1, 0]] },
    { add: ['hips', 'p', 1], keys: [[0.85, 0], [0.98, -0.35], [1.25, 0.04], [1.45, 0]] },
    { add: ['knL', 'r', 0], keys: [[0.85, 0], [0.98, 0.35], [1.35, 0]] },
    { add: ['knR', 'r', 0], keys: [[0.85, 0], [0.98, 0.35], [1.35, 0]] },
    { add: ['hipL', 'r', 0], keys: [[0.85, 0], [0.98, -0.2], [1.35, 0]] },
    { add: ['hipR', 'r', 0], keys: [[0.85, 0], [0.98, -0.2], [1.35, 0]] },
  ],
  beats: { plant: 0.98, visor: 1.3 },
  wheels: [0, 0.6],
  lamps: [0, 0.3],
  burn: [0, 0.4],
};

/**
 * Robot -> missile: 1.8 s. A deep crouch, then it straightens rigid: the legs snap together, the feet turn down
 * (the nozzles), the arms clamp to its sides, the head sinks and the nose cone slides out over it, the fins kick
 * out of the calves and the engines light ('ignite').
 */
export const TO_MISSILE = {
  a: 'robot', b: 'missile', dur: 1.8, fwd: true,
  tracks: [
    { j: ['visor'], keys: [[0.05, 0], [0.3, 1]] },
    { j: ['neck'], keys: [[0.1, 0], [0.5, 1]] },
    { j: ['hips'], keys: [[0.35, 0], [0.95, 1.04], [1.1, 1]] },
    kit(['hip'], [[0.3, 0], [0.85, 1.05], [0.98, 1]]),
    kit(['kn'], [[0.3, 0], [0.85, 1]]),
    kit(['an'], [[0.4, 0], [0.95, 1.06], [1.08, 1]]),
    kit(['sh', 'pad'], [[0.3, 0], [0.85, 1.05], [0.98, 1]]),
    kit(['el'], [[0.35, 0], [0.9, 1]]),
    kit(['fist'], [[0.4, 0], [0.8, 1]]),
    { j: ['nose'], keys: [[0.55, 0], [1.1, 1.04], [1.22, 1]] },
    kit(['fin'], [[0.95, 0], [1.3, 1.12], [1.42, 1]]),
    { add: ['hips', 'p', 1], keys: [[0, 0], [0.25, -0.85], [0.5, -0.6], [0.8, 0]] },
    { add: ['knL', 'r', 0], keys: [[0.05, 0], [0.25, 1.1], [0.5, 0.9], [0.8, 0]] },
    { add: ['knR', 'r', 0], keys: [[0.05, 0], [0.25, 1.1], [0.5, 0.9], [0.8, 0]] },
    { add: ['hipL', 'r', 0], keys: [[0.05, 0], [0.25, -0.7], [0.5, -0.55], [0.8, 0]] },
    { add: ['hipR', 'r', 0], keys: [[0.05, 0], [0.25, -0.7], [0.5, -0.55], [0.8, 0]] },
    { add: ['waist', 'r', 0], keys: [[0.05, 0], [0.25, 0.35], [0.5, 0.25], [0.8, 0]] },
  ],
  beats: { ignite: 1.2 },
  burn: [1.2, 99],
  lamps: [1.2, 99],
};

/**
 * Missile -> robot: 1.8 s. The fins and the nose cone go first, the legs open and bend as it lands in a crouch
 * ('plant'), the arms come off its sides, and the head rises last.
 */
export const MISSILE_TO_ROBOT = {
  a: 'robot', b: 'missile', dur: 1.8,
  tracks: [
    kit(['fin'], [[0, 1], [0.3, 0]]),
    { j: ['nose'], keys: [[0.05, 1], [0.5, 0]] },
    { j: ['hips'], keys: [[0.1, 1], [0.6, 0]] },
    kit(['hip'], [[0.1, 1], [0.6, -0.06], [0.75, 0]]),
    kit(['kn'], [[0.1, 1], [0.6, 0]]),
    kit(['an'], [[0, 1], [0.45, 0]]),
    kit(['sh', 'pad'], [[0.3, 1], [0.95, -0.06], [1.1, 0]]),
    kit(['el'], [[0.35, 1], [1.0, -0.1], [1.15, 0]]),
    kit(['fist'], [[0.7, 1], [1.05, 0]]),
    { j: ['neck'], keys: [[0.9, 1], [1.2, -0.14], [1.35, 0]] },
    { j: ['visor'], keys: [[1.18, 1], [1.32, 0]] },
    { add: ['hips', 'p', 1], keys: [[0.2, 0], [0.4, -0.9], [0.75, -0.6], [1.15, 0]] },
    { add: ['knL', 'r', 0], keys: [[0.2, 0], [0.4, 1.15], [0.75, 0.9], [1.15, 0]] },
    { add: ['knR', 'r', 0], keys: [[0.2, 0], [0.4, 1.15], [0.75, 0.9], [1.15, 0]] },
    { add: ['hipL', 'r', 0], keys: [[0.2, 0], [0.4, -0.75], [0.75, -0.55], [1.15, 0]] },
    { add: ['hipR', 'r', 0], keys: [[0.2, 0], [0.4, -0.75], [0.75, -0.55], [1.15, 0]] },
    { add: ['waist', 'r', 0], keys: [[0.2, 0], [0.4, 0.4], [0.75, 0.25], [1.15, 0]] },
  ],
  beats: { plant: 0.4, visor: 1.2 },
  burn: [0, 0.3],
  lamps: [0, 0.25],
};

/**
 * Robot -> car: 2.05 s. The truck's start (a crouch, a hop that throws the legs back as the chassis), then the
 * torso lies back low on it as the cabin, the arms fold along its flanks, the plates swing up at the tail as the
 * spoiler and on the landing the bumper and its lamps spread ('land').
 */
export const TO_CAR = {
  a: 'robot', b: 'car', dur: 2.05, fwd: true,
  tracks: [
    { j: ['visor'], keys: [[0.05, 0], [0.3, 1]] },
    { j: ['neck'], keys: [[0.12, 0], [0.5, 1]] },
    { j: ['hips'], keys: [[0.16, 0], [0.58, 0.42], [0.98, 1]] },
    { j: ['waist'], keys: [[0.2, 0], [1.0, 1.04], [1.12, 1]] },
    kit(['pad', 'sh'], [[0.25, 0], [0.85, 1.04], [0.98, 1]]),
    kit(['el'], [[0.38, 0], [0.98, 1]]),
    kit(['fist'], [[0.5, 0], [0.9, 1]]),
    kit(['bp'], [[0.45, 0], [1.05, 1.08], [1.18, 1]]),
    kit(['hip'], [[0.2, 0], [0.88, 1.04], [1.04, 1]]),
    kit(['kn'], [[0.55, 0], [1.25, 1.02], [1.4, 1]]),
    kit(['an'], [[0.72, 0], [1.25, 1.05], [1.38, 1]]),
    kit(['wf', 'w2'], [[0.7, 0], [1.05, 1]]),
    { j: ['bumper'], keys: [[1.0, 0], [1.4, 1]] },
    { add: ['hips', 'p', 1], keys: [[0, 0], [0.16, -0.38], [0.44, 0.55], [0.72, 0.22], [0.98, 0], [1.05, -0.12], [1.24, 0.03], [1.42, 0]] },
    { add: ['knL', 'r', 0], keys: [[0.22, 0], [0.55, 1.1], [0.95, 0.15], [1.15, 0]] },
    { add: ['knR', 'r', 0], keys: [[0.26, 0], [0.59, 1.1], [0.99, 0.15], [1.19, 0]] },
  ],
  beats: { land: 0.98 },
  wheels: [1.05, 99],
  lamps: [1.3, 99],
};

/**
 * Car -> robot: 2.0 s. A HANDBRAKE TURN: the bumper and the spoiler go in, the cabin rears up, the legs swing down
 * and plant ('plant'), the arms come off its flanks and the head rises last.
 */
export const CAR_TO_ROBOT = {
  a: 'robot', b: 'car', dur: 2.0,
  tracks: [
    { j: ['bumper'], keys: [[0, 1], [0.3, 0]] },
    kit(['bp'], [[0.05, 1], [0.55, 0]]),
    kit(['wf', 'w2'], [[0.5, 1], [0.9, 0]]),
    { j: ['hips'], keys: [[0.15, 1], [0.55, 0.72], [1.0, -0.04], [1.18, 0]] },
    { j: ['waist'], keys: [[0.12, 1], [0.95, 0]] },
    kit(['hip'], [[0.12, 1], [0.78, -0.07], [0.98, 0]]),
    kit(['kn'], [[0.2, 1], [0.8, -0.03], [0.98, 0]]),
    kit(['an'], [[0.1, 1], [0.6, 0]]),
    kit(['sh', 'pad'], [[0.4, 1], [1.05, -0.05], [1.2, 0]]),
    kit(['el'], [[0.5, 1], [1.15, -0.1], [1.3, 0]]),
    kit(['fist'], [[0.9, 1], [1.2, 0]]),
    { j: ['neck'], keys: [[1.1, 1], [1.4, -0.16], [1.55, 0]] },
    { j: ['visor'], keys: [[1.38, 1], [1.5, 0]] },
    { add: ['hips', 'r', 0], keys: [[0, 0], [0.32, -0.42], [0.7, -0.18], [1.0, 0.06], [1.2, 0]] },
    { add: ['hips', 'p', 1], keys: [[0.75, 0], [1.02, -0.3], [1.3, 0.05], [1.5, 0]] },
    { add: ['knL', 'r', 0], keys: [[0.8, 0], [1.05, 0.32], [1.4, 0]] },
    { add: ['knR', 'r', 0], keys: [[0.8, 0], [1.05, 0.32], [1.4, 0]] },
    { add: ['hipL', 'r', 0], keys: [[0.8, 0], [1.05, -0.2], [1.4, 0]] },
    { add: ['hipR', 'r', 0], keys: [[0.8, 0], [1.05, -0.2], [1.4, 0]] },
  ],
  beats: { plant: 1.02, visor: 1.4 },
  wheels: [0, 0.95],
  lamps: [0, 0.2],
};

export const CLIPS = {
  toTruck: TO_TRUCK, truckToRobot: TRUCK_TO_ROBOT, toJet: TO_JET, jetToRobot: JET_TO_ROBOT, toTank: TO_TANK, tankToRobot: TANK_TO_ROBOT,
  toHeli: TO_HELI, heliToRobot: HELI_TO_ROBOT,
  toBike: TO_BIKE, bikeToRobot: BIKE_TO_ROBOT, toMissile: TO_MISSILE, missileToRobot: MISSILE_TO_ROBOT, toCar: TO_CAR, carToRobot: CAR_TO_ROBOT,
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
