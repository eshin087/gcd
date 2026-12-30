// ADR-hero-refine (`?thrust=a|b|c|d|e`): his thrusts go straight ahead, and the cut out of a run goes level (all); the sword arm
// does not turn about its own length behind the blade (`b`); the thrusts are made with the edge upright and the thumb up, the
// elbow tucked in behind the hand (`c`); the body is the one he had before all this, only the sword is level and does not
// turn (`d`, KEEP; `RL` stays the running light of `b`); and so are the arm and the hand, the sword lies level in the fist
// instead of the fist being bent down for it (`e`, OWN).
//
// Measured on the drawn blade with the camera's shear taken out, so none of it is perspective: the rolling light was
// held 18 degrees up at full reach, the charged heavy 15 (28 on the way back), the first heavy 18, and the running
// light's cut climbed a metre from his left hip to over his right shoulder. The cause is the body and not the wrist.
// The takes throw the trunk 50 to 60 degrees over the front knee, which leaves the shoulder below the line of the
// thrust, and the arm and the blade point up out of it.
//
// So the correction starts at the hips. The trunk stands up behind the blow until the shoulder is on the line, the fist
// travels at one height, the arm is solved to it with the elbow opening exactly when it did, and the blade lies along
// that line until the hand is home. It is worked into a copy of the take, once, and not into the pose of the frame:
// the clock, the joins, the limits and the trail then read a level take as they read any other. The hips, the legs, the
// left arm on its shoulder, the turn of the blade about its own length, the time of every frame and the clip the hits
// are read from are not touched.
import { Quaternion, Vector3 } from 'three';
import { refined, since } from '../refine.js';
import { dance } from './clips.js';
import { fitWrist } from './handClearance.js';
import { recovery } from './recovery.js';

// Rows by frame of the take. `raise`: the trunk stood up from the hips, degrees. `fist` and `blade`: [frame, how much of
// the correction, the value], the height of the fist (m) and how far the blade points up (degrees). `place`: 0, the elbow is
// as open as in the take; 1, the fist keeps its place over the ground and the elbow opens for it (a hand on its way home).
// `aim`: how far the blade points to his left (degrees), so the point stays on the foe while the thrust is held.
// `blow`: what the take strikes with, for a ward that turns it (contactPose.js).
// `arm` (`?thrust=b` only): [frame, how much, the side the elbow is on, how far the fist is turned back on the hilt, the
// forearm's turn on the elbow], degrees; the wrist has what is left between the forearm and the fist.
// The side: 0, straight under the line from the shoulder to the wrist; 90, level with it, to his right of a blow that goes
// ahead (on the leading side of a cut that goes round to his right).
export const LEVEL = {
  // the rolling light: out of the roll, one hand, from the ribs
  Roll: {
    blow: 'thrust',
    raise: [[78, 0], [87, 13], [93, 23], [101, 23], [116, 15], [131, 0]],
    fist: [[73, 0, 0.8], [83, 1, 0.95], [88, 1, 0.98], [112, 1, 0.98], [126, 1, 0.95], [140, 1, 0.92], [156, 0, 0.9]],
    blade: [[73, 0, 8], [83, 1, 1], [88, 1, 0], [116, 1, 0], [138, 1, -3], [152, 1, -6], [168, 0, -10]],
    arm: [[66, 0, 95, 0, 9], [73, 1, 85, 6, 22], [78, 1, 93, 14, 37], [82, 1, 98, 14, 48], [85, 1, 99, 9, 62], [87, 1, 100, 0, 76], [89, 1, 98, -11, 81], [91, 1, 89, -15, 80], [93, 1, 80, -20, 73], [97, 1, 68, -20, 61], [104, 1, 61, -33, 49], [110, 1, 63, 2, 48], [114, 1, 65, 26, 51], [119, 1, 62, 8, 55], [124, 1, 60, 27, 46], [132, 1, 62, 39, 35], [142, 1, 62, 23, 25], [150, 1, 66, 8, 24], [160, 0, 81, 0, 18]],
  },
  // the charged heavy, standing or out of a run: the coil swings round onto the line before the point leaves
  C: {
    blow: 'thrust',
    raise: [[72, 0], [77, 11], [82, 19], [93, 17], [101, 14], [111, 10], [126, 0]],
    fist: [[57, 0, 0.95], [66, 1, 0.975], [72, 1, 0.985], [77, 1, 0.985], [96, 1, 0.99], [108, 1, 0.98], [122, 1, 0.97], [138, 0, 1.0]],
    blade: [[57, 0, -24], [64, 1, -14], [69, 1, -3.5], [73, 1, 0], [112, 1, 0], [130, 1, -2], [156, 1, -5], [176, 0, -6]],
    aim: [[80, 0, 5], [92, 1, 5], [116, 1, 7], [140, 0, 3]],
    arm: [[50, 0, 122, 0, 17], [57, 1, 128, 2, 15], [64, 1, 116, 19, 13], [70, 1, 89, 34, 15], [74, 1, 62, 17, 17], [78, 1, 53, 9, 18], [84, 1, 50, 12, 24], [94, 1, 51, 28, 32], [102, 1, 51, 31, 40], [110, 1, 57, 27, 46], [116, 1, 65, 21, 54], [123, 1, 79, 12, 64], [130, 1, 86, 4, 63], [138, 1, 90, 5, 46], [148, 1, 92, 0, 30], [156, 1, 86, -1, 20], [168, 0, 79, 0, 17]],
  },
  // the first heavy: the same thrust, tapped
  H: {
    blow: 'thrust',
    raise: [[43, 0], [48, 16], [52, 28], [57, 28], [64, 22], [76, 16], [88, 8], [99, 0]],
    fist: [[32, 0, 0.84], [39, 1, 0.97], [44, 1, 1.0], [62, 1, 1.01], [76, 1, 1.01], [92, 1, 1.0], [102, 1, 0.99], [112, 1, 0.97], [126, 0, 0.93]],
    blade: [[32, 0, -10], [38, 1, -3], [42, 1, 0], [76, 1, 0], [92, 1, 1], [104, 1, 8], [112, 1, 8], [122, 1, 4], [138, 0, -8]],
    place: [[84, 0], [98, 1], [126, 1]],
    aim: [[54, 0, 5], [64, 1, 6], [72, 1, 10], [80, 1, 16], [91, 0.7, 11], [100, 0, 0]],
    arm: [[30, 0, 118, 0, 12], [36, 1, 118, 23, 19], [40, 1, 107, 41, 32], [44, 1, 81, 46, 41], [48, 1, 68, 18, 31], [54, 1, 60, 5, 27], [62, 1, 55, 3, 22], [70, 1, 53, 1, 21], [78, 1, 51, -1, 20], [86, 1, 57, 0, 25], [94, 1, 69, 3, 30], [102, 1, 88, 6, 20], [112, 1, 73, 0, 11], [124, 0, 60, 0, 22]],
  },
  // the second heavy and the second charge start in the first one's hold: level there, and theirs from where they leave it
  HH: {
    raise: [[43, 0], [48, 16], [52, 28], [58, 28], [66, 18], [74, 0]],
    fist: [[32, 0, 0.84], [39, 1, 0.97], [44, 1, 1.0], [62, 1, 1.01], [66, 1, 0.99], [74, 0, 0.75]],
    blade: [[32, 0, -10], [38, 1, -3], [42, 1, 0], [66, 1, 0], [74, 0, -9]],
    arm: [[30, 0, 118, 0, 12], [36, 1, 118, 23, 19], [40, 1, 107, 41, 32], [44, 1, 81, 46, 41], [48, 1, 68, 18, 31], [54, 1, 60, 5, 27], [58, 1, 57, 4, 24], [62, 1, 52, 1, 17], [66, 1, 48, -1, 12], [70, 1, 44, -10, 8], [74, 1, 37, 0, -5], [80, 1, 16, 15, -21], [88, 0, 10, 0, -27]],
  },
  CC: {
    raise: [[72, 0], [77, 11], [82, 19], [93, 17], [99, 13], [107, 0]],
    fist: [[57, 0, 0.95], [66, 1, 0.975], [72, 1, 0.985], [96, 1, 0.985], [101, 1, 0.94], [107, 0, 0.75]],
    blade: [[57, 0, -24], [64, 1, -14], [69, 1, -3.5], [73, 1, 0], [101, 1, 0], [107, 0, -9]],
    arm: [[50, 0, 122, 0, 17], [57, 1, 128, 2, 15], [64, 1, 116, 19, 13], [70, 1, 89, 34, 15], [74, 1, 62, 17, 17], [78, 1, 53, 9, 18], [84, 1, 50, 12, 24], [89, 1, 57, 6, 29], [94, 1, 67, 26, 40], [99, 1, 70, 37, 46], [104, 1, 68, 31, 33], [109, 1, 49, 43, 7], [116, 1, 30, 26, -14], [126, 0, 12, 0, -35]],
  },
  // the running light is a cut across him from the left, not a thrust: its plane is laid level at his chest
  RL: {
    blow: 'cut',
    raise: [[78, 0], [86, 7], [92, 11], [97, 8], [104, 0]],
    fist: [[80, 0, 0.82], [87, 1, 0.77], [92, 1, 0.81], [96, 1, 0.94], [99, 1, 1.03], [102, 1, 1.06], [110, 1, 1.09], [121, 0, 1.15]],
    blade: [[63, 0, 2], [69, 1, 5], [80, 1, 5], [87, 1, 2], [94, 1, -1], [98, 1, 0], [104, 1, 2], [112, 1, 3], [122, 0, 6]],
    arm: [[78, 0, 61, 0, 28], [84, 1, 66, -4, 23], [88, 1, 46, -4, 21], [92, 1, 109, 7, 46], [96, 1, 90, 16, 34], [100, 1, 105, 29, 36], [104, 1, 116, 19, 30], [108, 1, 117, 24, 28], [114, 1, 112, 31, 26], [122, 1, 108, 18, 25], [132, 1, 103, 0, 26], [144, 0, 101, 0, 25]],
  },
};

// The third round (`?thrust=c`): a thrust is an edge held upright behind a thumb that is up. In `b` the blade was level but lay
// on its flat or canted, and in the rolling light it sat a quarter turn off in the fist: to hold it there the elbow went out
// level with the shoulder and the hand was wrung on the forearm. So: the flat stands square to his sides from the launch to
// the way home, the fist sits round the hilt as it does at rest, the elbow comes down under the line, and while the arm is
// still bent the fist is low, because a wrist with the thumb up holds a blade level only on a forearm that is level or falls
// to the fist (the glove's own limits, performance.js seatWrist). The running light (`RL`) is `b`'s. `flat`: [frame, how much, which
// way the flat of the blade faces about its length], 180 (or 0): square to his sides, its thin edge to the front. `hand` in
// place of `arm`: [frame, how much, the side the elbow is on, which way the palm faces about the blade (0: to his left, the
// thumb up; more: turned up), the forearm's turn on the elbow]. `over` and `ahead`: [frame, how much, where the fist is] (m),
// to his left of the middle and before him. `open`: [frame, how much, the elbow's angle] (180: straight): the fist as far
// ahead as that.
export const EDGE = {
  Roll: {
    fist: [[72, 0, 0.72], [78, 1, 0.745], [82, 1, 0.755], [85, 1, 0.768], [87, 1, 0.787], [89, 1, 0.815], [91, 1, 0.845], [94, 1, 0.87], [98, 1, 0.885], [112, 1, 0.89], [126, 1, 0.9], [140, 1, 0.92], [156, 0, 0.9]],
    aim: [[80, 0, 0], [86, 1, 0], [110, 1, 0], [122, 0, 0]],
    flat: [[72, 0, -89], [78, 1, -100], [82, 1, -114], [85, 1, -126], [87, 1, -140], [89, 1, -154], [90, 1, -164], [91, 1, -171], [92, 1, -176], [93, 1, -178], [95, 1, -180], [140, 1, -180], [152, 0, -170]],
    over: [[72, 0, -0.49], [78, 1, -0.335], [82, 1, -0.27], [85, 1, -0.21], [87, 1, -0.14], [89, 1, -0.075], [91, 1, -0.035], [96, 1, -0.025], [112, 1, -0.05], [130, 0, -0.2]],
    ahead: [[72, 0, -0.13], [78, 1, -0.055], [82, 1, 0.1], [85, 1, 0.345], [87, 1, 0.61], [89, 0.5, 0.82], [91, 0, 0.94]],
    open: [[87, 0, 75], [90, 1, 128], [91, 1, 146], [93, 1, 162], [97, 1, 168], [104, 1, 168], [112, 1, 166], [117, 0.5, 130], [122, 0, 108]],
    hand: [[72, 0, 89, -41, 18], [78, 1, 87, -34, 26], [82, 1, 79, -28, 29], [85, 1, 70, -20, 30], [87, 1, 62, -15, 30], [89, 1, 54, -11, 30], [90, 1, 48, -8, 30], [91, 1, 41, -5, 30], [92, 1, 34, -1, 30], [93, 1, 28, 3, 30], [95, 1, 22, 9, 30], [104, 1, 20, 12, 30], [114, 1, 26, 12, 30], [130, 1, 42, 8, 28], [146, 1, 58, 2, 26], [168, 0, 62, 0, 25]],
  },
  C: {
    fist: [[57, 0, 0.95], [66, 1, 0.975], [72, 1, 0.985], [77, 1, 0.985], [96, 1, 0.985], [106, 1, 0.97], [113, 1, 0.95], [119, 1, 0.92], [125, 1, 0.9], [131, 1, 0.9], [137, 1, 0.92], [145, 1, 0.96], [154, 0.5, 0.98], [164, 0, 0.95]],
    aim: [[66, 0, 0], [73, 1, 0], [116, 1, 0], [134, 0, 0]],
    flat: [[58, 0, 180], [65, 0.3, 180], [70, 0.7, 180], [75, 0.95, 180], [78, 1, 180], [150, 1, 180], [172, 0, 180]],
    over: [[114, 0, -0.02], [120, 1, -0.1], [126, 1, -0.2], [131, 1, -0.27], [136, 1, -0.325], [140, 1, -0.355], [145, 1, -0.385], [152, 0.5, -0.4], [160, 0, -0.4]],
    ahead: [[114, 0, 0.85], [120, 1, 0.76], [126, 1, 0.59], [129, 1, 0.49], [132, 1, 0.39], [136, 1, 0.285], [139, 1, 0.2], [142, 1, 0.13], [145, 1, 0.07], [152, 0.5, 0], [160, 0, 0]],
    open: [[74, 0, 178], [79, 1, 172], [99, 1, 169], [104, 1, 158], [108, 0, 154]],
    hand: [[50, 0, 122, -46, 17], [57, 1, 127, -43, 15], [61, 1, 124, -37, 14], [64, 1, 119, -32, 14], [67, 1, 111, -30, 14], [70, 1, 96, -30, 15], [73, 1, 80, -27, 17], [76, 1, 64, -18, 19], [78, 1, 51, -8, 22], [80, 1, 41, 2, 25], [83, 1, 34, 8, 28], [90, 1, 30, 11, 30], [99, 1, 30, 11, 30], [106, 1, 32, 7, 30], [112, 1, 39, 1, 30], [117, 1, 50, -7, 30], [121, 1, 61, -14, 30], [125, 1, 68, -21, 30], [129, 1, 70, -23, 30], [134, 1, 70, -20, 30], [140, 1, 70, -13, 29], [148, 1, 71, -10, 27], [158, 1, 74, -6, 18], [170, 0, 76, 0, 12]],
  },
  H: {
    fist: [[32, 0, 0.84], [39, 1, 0.97], [44, 1, 1.0], [60, 1, 1.0], [68, 1, 0.98], [74, 1, 0.95], [80, 1, 0.92], [88, 1, 0.92], [94, 1, 0.94], [102, 1, 0.97], [112, 1, 0.97], [126, 0, 0.93]],
    aim: [[40, 0, 0], [46, 1, 0], [92, 1, 0], [102, 0, -4]],
    flat: [[32, 0, 180], [37, 0.35, 180], [41, 0.75, 180], [45, 1, 180], [142, 1, 180]],
    open: [[46, 0, 158], [48, 1, 172], [60, 1, 170], [65, 1, 162], [70, 0.5, 152], [74, 0, 140]],
    hand: [[26, 0, 113, -46, 8], [30, 1, 113, -36, 14], [33, 1, 112, -24, 18], [36, 1, 102, -13, 22], [38, 1, 89, -9, 24], [40, 1, 74, -7, 26], [42, 1, 58, -7, 28], [44, 1, 50, -7, 30], [46, 1, 42, -3, 30], [48, 1, 34, 0, 30], [51, 1, 30, 2, 30], [58, 1, 30, 3, 30], [64, 1, 36, 2, 30], [72, 1, 43, 0, 30], [78, 1, 48, 0, 30], [86, 1, 50, 1, 30], [92, 1, 52, 3, 30], [98, 1, 60, 4, 30], [104, 1, 69, 4, 29], [112, 1, 71, 2, 27], [120, 1, 70, 3, 25], [130, 1, 70, 12, 23], [142, 0, 56, 30, 20]],
  },
  HH: {
    fist: [[32, 0, 0.84], [39, 1, 0.97], [44, 1, 1.0], [60, 1, 1.0], [66, 1, 0.985], [74, 0, 0.75]],
    aim: [[40, 0, 0], [46, 1, 0], [62, 1, 0], [68, 0.5, 1], [72, 0, 9]],
    flat: [[32, 0, -180], [37, 0.35, -180], [41, 0.75, -180], [45, 1, -180], [64, 1, -180], [68, 1, -168], [72, 1, -140], [76, 0.6, -112], [80, 0, -75]],
    open: [[46, 0, 158], [48, 1, 172], [62, 1, 171], [70, 1, 171], [76, 0, 172]],
    hand: [[26, 0, 113, -46, 8], [30, 1, 113, -36, 14], [33, 1, 112, -24, 18], [36, 1, 102, -13, 22], [38, 1, 89, -9, 24], [40, 1, 74, -7, 26], [42, 1, 58, -7, 28], [44, 1, 50, -7, 30], [46, 1, 42, -3, 30], [48, 1, 34, 0, 30], [51, 1, 30, 2, 30], [60, 1, 30, 2, 30], [64, 1, 31, -1, 27], [68, 1, 32, -11, 19], [72, 1, 32, -28, 7], [76, 1, 27, -42, -9], [80, 1, 17, -32, -20], [88, 0, 10, -42, -27]],
  },
  CC: {
    fist: [[57, 0, 0.95], [66, 1, 0.975], [72, 1, 0.985], [96, 1, 0.985], [101, 1, 0.94], [107, 0, 0.75]],
    aim: [[66, 0, 0], [73, 1, 0], [96, 1, 0], [102, 0, 7]],
    flat: [[58, 0, -180], [65, 0.3, -180], [70, 0.7, -180], [75, 0.95, -180], [78, 1, -180], [98, 1, -180], [101, 1, -170], [104, 1, -145], [107, 1, -118], [110, 0.6, -95], [114, 0, -70]],
    open: [[74, 0, 178], [79, 1, 172], [96, 1, 170], [103, 1, 170], [107, 0.5, 172], [111, 0, 178]],
    hand: [[50, 0, 122, -46, 17], [57, 1, 127, -43, 15], [61, 1, 124, -37, 14], [64, 1, 119, -32, 14], [67, 1, 111, -30, 14], [70, 1, 96, -30, 15], [73, 1, 80, -27, 17], [76, 1, 64, -18, 19], [78, 1, 51, -8, 22], [80, 1, 41, 2, 25], [83, 1, 34, 8, 28], [90, 1, 30, 11, 30], [97, 1, 30, 10, 30], [101, 1, 32, 0, 28], [104, 1, 34, -16, 20], [107, 1, 34, -30, 10], [110, 1, 32, -32, 1], [114, 1, 28, -32, -9], [118, 1, 22, -46, -19], [122, 0.5, 16, -66, -30], [128, 0, 12, -75, -35]],
  },
};

// The fourth round (`?thrust=d`): the thrusts as they were, only level and without a twist. The owner turned the rebuilt ones
// down, so the body is the take's own here: the lean, the hips, the reach and the time are not touched, the elbow is where the
// take has it, and there is no `raise`. Two things are put right. The blade is level and on the foe from the launch until the
// hand is home, and then rises once, into the stance. And nothing turns about its length while it goes: the takes rolled the
// blade 40 to 110 degrees and the arm behind it 140, from the wind-up to the way home. The flat stands square to his sides, as
// it does in the stance he leaves and comes back to; what turn that takes is made in the coil, where the arm is on its way
// anyway, and is over when the point leaves. A level blade is held by a level forearm, so the fist goes 8 to 12 cm lower than
// behind the raised one. `whole`: the rows hold from the take's first frame to its last, and the sword turns in the fist, not
// the fist with it. The rolling light's begin with the light (`Takes.lent`): the dodge roll plays the same take up to there.
export const KEEP = {
  // the rolling light: the turn the blade is in as he gets up runs on while the hand is drawn back, and is over before it leaves
  Roll: {
    blow: 'thrust',
    whole: true,
    fist: [[72, 0, 0.706], [78, 1, 0.79], [83, 1, 0.835], [88, 1, 0.85], [94, 1, 0.855], [100, 1, 0.875], [106, 1, 0.905], [112, 1, 0.935], [118, 1, 0.955], [126, 1, 0.97], [136, 1, 0.98], [146, 0.6, 0.965], [156, 0, 0.9]],
    blade: [[72, 0, 8], [77, 1, 4], [82, 1, 1], [86, 1, 0], [138, 1, 0], [150, 1, -2], [160, 1, -5], [170, 0, -8]],
    aim: [[84, 0, 0], [90, 1, 0], [110, 1, 0], [124, 1, 5], [136, 0, 8]],
    flat: [[59, 0, -100], [64, 0.2, -180], [70, 0.62, -180], [76, 0.94, -180], [80, 1, -180], [999, 1, -180]],
    over: [[86, 0, -0.2], [90, 1, -0.05], [94, 1, -0.02], [106, 1, -0.03], [114, 1, -0.08], [120, 0, -0.15]],
    open: [[89, 0, 118], [92, 1, 155], [95, 1, 174], [98, 1, 176], [110, 1, 176], [113, 1, 168], [117, 0, 128]],
    hand: [[59, 0, 70, -43, 18], [66, 1, 90, -40, 3], [74, 1, 90, -34, 15], [80, 1, 96, -24, 21], [85, 1, 95, -13, 34], [89, 1, 96, -4, 54], [93, 1, 98, -1, 48], [100, 1, 94, -2, 42], [110, 1, 92, -6, 40], [116, 1, 88, -7, 44], [122, 1, 70, -12, 32], [130, 1, 59, -16, 22], [138, 1, 57, -19, 26], [148, 1, 61, -18, 29], [158, 1, 74, -17, 22], [168, 0, 82, 0, 19]],
  },
  // the charged heavy, standing or out of a run: the turn is made while the blade is behind him
  C: {
    blow: 'thrust',
    whole: true,
    fist: [[57, 0, 0.95], [64, 1, 0.93], [70, 1, 0.935], [76, 1, 0.94], [82, 1, 0.935], [96, 1, 0.94], [106, 1, 0.945], [116, 1, 0.955], [126, 1, 0.97], [136, 1, 0.99], [146, 1, 1.02], [152, 1, 1.01], [158, 1, 0.97], [165, 1, 0.91], [172, 1, 0.875], [178, 0, 0.858]],
    blade: [[57, 0, -24], [64, 1, -14], [69, 1, -3.5], [73, 1, 0], [122, 1, 0], [132, 1, 4], [142, 1, 10], [152, 1, 14], [166, 1, 13], [182, 1, 10]],
    aim: [[66, 0, 3], [73, 1, 3], [100, 1, 3], [114, 1, 5], [124, 1, 6], [134, 0, 3]],
    flat: [[0, 1, 180], [999, 1, 180]],
    over: [[92, 0, -0.08], [100, 1, -0.07], [112, 1, -0.07], [120, 1, -0.12], [128, 0, -0.22]],
    open: [[74, 0, 172], [78, 1, 176], [97, 1, 176], [101, 1, 168], [107, 1, 156], [113, 0, 140]],
    hand: [[4, 0, 91, -28, 8], [16, 1, 94, -50, 14], [28, 1, 114, -47, 25], [40, 1, 123, -56, 24], [50, 1, 138, -60, 24], [57, 1, 157, -46, 24], [62, 1, 150, -36, 25], [66, 1, 140, -28, 28], [70, 1, 114, -24, 28], [73, 1, 90, -24, 29], [77, 1, 80, -23, 32], [82, 1, 82, -24, 32], [96, 1, 84, -29, 32], [106, 1, 86, -30, 34], [114, 1, 89, -29, 38], [120, 1, 94, -24, 45], [128, 1, 100, -18, 50], [136, 1, 102, -12, 40], [144, 1, 106, -2, 27], [152, 1, 102, 6, 23], [160, 1, 94, 10, 23], [168, 1, 94, 10, 22], [178, 0, 84, 20, 24]],
  },
  // the first heavy, tapped
  H: {
    blow: 'thrust',
    whole: true,
    fist: [[32, 0, 0.84], [38, 1, 0.885], [42, 1, 0.925], [47, 1, 0.935], [62, 1, 0.935], [70, 1, 0.945], [78, 1, 0.97], [86, 1, 1.015], [93, 1, 1.06], [99, 1, 1.08], [105, 1, 1.07], [111, 1, 1.03], [117, 1, 0.975], [123, 1, 0.925], [129, 1, 0.89], [138, 0, 0.862]],
    blade: [[32, 0, -10], [38, 1, -3], [42, 1, 0], [86, 1, 0], [93, 1, 4], [101, 1, 11], [110, 1, 16], [126, 1, 16], [142, 1, 14]],
    aim: [[40, 0, 3], [46, 1, 3], [62, 1, 3], [74, 1, 5], [82, 1, 6], [90, 1, 5], [100, 0, 0]],
    flat: [[0, 1, 180], [999, 1, 180]],
    open: [[45, 0, 145], [48, 1, 171], [51, 1, 176], [59, 1, 176], [63, 1, 170], [68, 0.6, 156], [73, 0, 138]],
    hand: [[4, 0, 81, -30, 8], [14, 1, 116, -36, 36], [22, 1, 128, -38, 17], [30, 1, 134, -35, 6], [36, 1, 128, -25, 17], [42, 1, 83, -19, 27], [47, 1, 62, -20, 18], [56, 1, 74, -24, 27], [66, 1, 82, -23, 34], [76, 1, 86, -18, 40], [84, 1, 89, -17, 39], [91, 1, 96, -14, 46], [98, 1, 104, -11, 42], [106, 1, 100, -7, 33], [114, 1, 83, -1, 26], [122, 1, 78, 3, 24], [131, 1, 84, 2, 23], [142, 0, 70, 26, 21]],
  },
  // the second ones: the first one's until they leave its hold
  HH: {
    whole: true,
    fist: [[32, 0, 0.84], [38, 1, 0.885], [42, 1, 0.925], [47, 1, 0.935], [62, 1, 0.935], [67, 1, 0.91], [74, 0, 0.75]],
    blade: [[32, 0, -10], [38, 1, -3], [42, 1, 0], [64, 1, 0], [74, 0, -9]],
    aim: [[40, 0, 3], [46, 1, 3], [62, 1, 3], [68, 0.5, 4], [73, 0, 9]],
    flat: [[0, 1, -180], [63, 1, -180], [68, 1, -168], [72, 1, -140], [76, 0.6, -112], [80, 0, -75]],
    open: [[45, 0, 145], [48, 1, 171], [51, 1, 176], [59, 1, 176], [68, 1, 174], [76, 0, 172]],
    hand: [[4, 0, 81, -30, 8], [14, 1, 116, -36, 36], [22, 1, 128, -38, 17], [30, 1, 134, -35, 6], [36, 1, 128, -25, 17], [42, 1, 83, -19, 27], [47, 1, 62, -20, 18], [56, 1, 74, -24, 27], [62, 1, 68, -34, 19], [66, 1, 63, -41, 13], [70, 1, 58, -48, 6], [74, 1, 50, -56, -2], [78, 1, 30, -37, -14], [82, 1, 16, -32, -22], [88, 0, 10, -42, -27]],
  },
  CC: {
    whole: true,
    fist: [[57, 0, 0.95], [64, 1, 0.93], [70, 1, 0.935], [76, 1, 0.94], [82, 1, 0.935], [96, 1, 0.94], [101, 1, 0.91], [107, 0, 0.75]],
    blade: [[57, 0, -24], [64, 1, -14], [69, 1, -3.5], [73, 1, 0], [99, 1, 0], [107, 0, -9]],
    aim: [[66, 0, 3], [73, 1, 3], [96, 1, 3], [102, 0, 7]],
    flat: [[0, 1, -180], [98, 1, -180], [101, 1, -170], [104, 1, -145], [107, 1, -118], [110, 0.6, -95], [114, 0, -70]],
    open: [[74, 0, 172], [78, 1, 176], [97, 1, 176], [103, 1, 172], [107, 0.5, 172], [111, 0, 178]],
    hand: [[4, 0, 91, -28, 8], [16, 1, 94, -50, 14], [28, 1, 114, -47, 25], [40, 1, 123, -56, 24], [50, 1, 138, -60, 24], [57, 1, 157, -46, 24], [62, 1, 150, -36, 25], [66, 1, 140, -28, 28], [70, 1, 114, -24, 28], [73, 1, 90, -24, 29], [77, 1, 80, -23, 32], [82, 1, 82, -24, 32], [90, 1, 83, -27, 32], [96, 1, 80, -34, 29], [100, 1, 76, -45, 24], [104, 1, 68, -68, 12], [107, 1, 55, -62, 4], [110, 1, 42, -49, -3], [114, 1, 30, -45, -12], [118, 1, 22, -48, -16], [122, 0.5, 20, -44, -10], [128, 0, 12, -75, -35]],
  },
};

// The fifth round (`?thrust=e`): the same, and the hand too is the take's own. In `d` the fist went lower and bent down on the
// forearm to hold the sword level, and that hand looked wrong. Here (`kept`) the shoulder, the elbow, the cuff and the fist are
// where the take has them, the coil with them, and the hand sits on the forearm as it did: only the sword moves, in the fist.
// `flat` rolls it there before the point leaves. `up` and `foe` ([frame, how much, degrees up, or to his left]) lay it on the
// line, which is not worked into the take but put on the sword as it is drawn (cant.js): the grip lies slanted in the palm, and
// the wrist and the joins go on reading the hold the glove was made for. As the arm is drawn back the takes raise the sword to 29
// degrees, more than a grip can slant: there the blade comes up a little with the hand (8 at most, the thrust is over), for the
// wrist, which would have to take the rest, went 12 degrees off the take's. `arm` as above, without the slip: what is left of the
// sleeve's own roll, which went 130 degrees round behind a hand that stood still.
export const OWN = {
  Roll: {
    blow: 'thrust',
    kept: true,
    whole: true,
    flat: [[59, 0, -100], [64, 0.2, -180], [70, 0.62, -180], [76, 0.94, -180], [80, 1, -180], [999, 1, -180]],
    up: [[76, 0, 0], [84, 1, 0], [120, 1, 0], [130, 1, 4], [138, 1, 7], [144, 1, 6.5], [150, 1, 6], [160, 0, 4]],
    foe: [[84, 0, 0], [90, 1, 0], [110, 1, 0], [124, 0, 6]],
    arm: [[70, 0, 90, 0, 30], [76, 1, 83, 0, 42], [80, 1, 105, 0, 58], [84, 1, 99, 0, 77], [88, 1, 98, 0, 106], [92, 1, 55, 0, 66], [96, 1, 42, 0, 50], [102, 1, 38, 0, 48], [108, 1, 40, 0, 46], [114, 1, 53, 0, 54], [120, 1, 71, 0, 67], [132, 0, 60, 0, 25]],
  },
  C: {
    blow: 'thrust',
    kept: true,
    whole: true,
    flat: [[46, 0, 180], [52, 0.12, 180], [58, 0.42, 180], [64, 0.82, 180], [69, 1, 180], [999, 1, 180]],
    up: [[68, 0, 0], [74, 1, 0], [92, 1, 0], [98, 1, 3.5], [105, 1, 8.5], [111, 1, 7], [118, 1, 5], [134, 0, 4]],
    foe: [[68, 0, 3], [75, 1, 3], [94, 1, 3], [110, 0, 8]],
    arm: [[50, 0, 116, 0, 19], [57, 1, 133, 0, 18], [62, 1, 123, 0, 15], [66, 1, 103, 0, 13], [70, 1, 70, 0, 10], [74, 1, 30, 0, 3], [78, 1, 20, 0, 0], [84, 1, 25, 0, 8], [90, 1, 40, 0, 25], [96, 1, 50, 0, 36], [102, 1, 60, 0, 50], [110, 1, 77, 0, 68], [118, 1, 90, 0, 86], [128, 0, 104, 0, 97]],
  },
  H: {
    blow: 'thrust',
    kept: true,
    whole: true,
    // (out of a stance that holds it straight the sword goes to the coil's own turn in one way, not past it and back)
    flat: [[0, 1, 180], [6, 1, 176], [13, 0.9, 150], [20, 0, 126], [28, 0, 180], [32, 0.2, 180], [37, 0.65, 180], [41, 0.93, 180], [44, 1, 180], [999, 1, 180]],
    up: [[38, 0, 0], [43, 1, 0], [61, 1, 0], [72, 1, 3], [86, 1, 3], [93, 1, 5], [101, 1, 11], [110, 1, 16], [126, 0, 16]],
    foe: [[38, 0, 3], [44, 1, 3], [58, 1, 3], [70, 0, 10]],
    arm: [[24, 0, 115, 0, 10], [30, 1, 120, 0, 12], [34, 1, 120, 0, 18], [38, 1, 107, 0, 28], [42, 1, 56, 0, 37], [46, 1, 2, 0, -12], [50, 1, -2, 0, -20], [56, 1, -2, 0, -20], [62, 1, 0, 0, -18], [68, 1, 10, 0, -8], [74, 1, 28, 0, 10], [80, 1, 46, 0, 28], [90, 0, 95, 0, 45]],
  },
  HH: {
    kept: true,
    whole: true,
    flat: [[28, 0, -180], [32, 0.2, -180], [37, 0.65, -180], [41, 0.93, -180], [44, 1, -180], [63, 1, -180], [68, 1, -168], [72, 1, -140], [76, 0.6, -112], [80, 0, -75]],
    up: [[38, 0, 0], [43, 1, 0], [66, 1, 0], [71, 1, -1], [76, 0, -14]],
    foe: [[38, 0, 3], [44, 1, 3], [58, 1, 3], [68, 0, 8]],
    arm: [[50, 1, -2, 0, -20], [57, 1, -2, 0, -20], [62, 1, 4, 0, -20], [68, 1, 14, 0, -18], [74, 1, 21, 0, -18], [80, 1, 12, 0, -24], [88, 0, 10, 0, -28]],
  },
  CC: {
    kept: true,
    whole: true,
    flat: [[46, 0, -180], [52, 0.12, -180], [58, 0.42, -180], [64, 0.82, -180], [69, 1, -180], [98, 1, -180], [101, 1, -170], [104, 1, -145], [107, 1, -118], [110, 0.6, -95], [114, 0, -70]],
    up: [[68, 0, 0], [74, 1, 0], [99, 1, 0], [102, 1, 0], [107, 0, -14]],
    foe: [[68, 0, 3], [75, 1, 3], [94, 1, 3], [102, 0, 7]],
    arm: [[78, 1, 20, 0, 0], [84, 1, 25, 0, 8], [88, 1, 2, 0, -16], [92, 1, -13, 0, -29], [97, 1, -46, 0, -64], [102, 1, -42, 0, -68], [107, 1, 6, 0, -46], [112, 1, 6, 0, -42], [120, 0, 10, 0, -38]],
  },
};

// The sixth round (`?thrust=f`): the same arm and hand, and neither turns. The takes roll the hand palm down and back again as the
// arm shoots out (48 degrees in the first heavy, 76 in the rolling light), and in `e` it did that round a sword that kept still.
// Here the hand has one place on the forearm (`hold`: the take and the frame it is read off, that at full reach) and the palm one
// way it faces about the hilt (`palm`: [frame, deg], 0 to his left, - down) from the launch until he draws the arm back; the
// wind-up keeps the take's own. `still`: [frame, how much of that hand, how much of its line]: it straightens after it has
// rolled, or the blade left its path. `arm`, as in OWN: the side the elbow is on, so that the forearm goes out level behind the
// blade (the elbow sagged under it, the forearm 15 degrees up). `cloth`: the sleeve of the upper arm turned with neither
// (sleeveTurn.js): seen from outside it stays as it is at frame `at`, `turn` degrees off the arm there (its ragged edge up
// against the shoulder: at 0 a scrap of it hung off the arm), for as much as `rows` has it.
export const STILL = {
  Roll: {
    ...OWN.Roll,
    cloth: { at: 96, turn: -20, rows: [[56, 0], [64, 1], [116, 1], [146, 0]] },
    hold: { take: 'Roll', at: 96 },
    still: [[78, 0, 0], [84, 0.6, 0.1], [90, 1, 0.9], [92, 1, 1], [112, 1, 1], [128, 0, 0]],
    palm: [[80, -46], [90, -42], [112, -42], [128, -46]],
    arm: [[60, 0, 100], [72, 1, 92], [84, 1, 90], [92, 1, 85], [112, 1, 82], [130, 0, 70]],
  },
  C: {
    ...OWN.C,
    cloth: { at: 78, turn: -15, rows: [[36, 1], [98, 1], [124, 0]] },
    hold: { take: 'C', at: 78 },
    still: [[62, 0, 0], [70, 0.6, 0], [77, 1, 1], [94, 1, 1], [116, 0, 0]],
    palm: [[66, -46], [76, -44], [94, -44], [120, -32]],
    arm: [[50, 0, 116], [57, 1, 133], [62, 1, 123], [66, 1, 103], [70, 1, 70], [74, 1, 32], [78, 1, 22], [94, 1, 22], [106, 1, 60], [118, 0, 90]],
  },
  H: {
    ...OWN.H,
    cloth: { at: 50, turn: -60, rows: [[10, 0], [22, 1], [66, 1], [100, 0]] },
    hold: { take: 'H', at: 50 },
    still: [[33, 0, 0], [39, 0.5, 0], [46, 1, 1], [62, 1, 1], [84, 0, 0]],
    palm: [[34, -46], [44, -42], [66, -42], [90, -52]],
    arm: [[16, 0, 113], [26, 1, 104], [32, 1, 96], [38, 1, 86], [44, 1, 74], [48, 1, 72], [64, 1, 72], [92, 0, 95]],
  },
  HH: {
    ...OWN.HH,
    cloth: { at: 50, turn: -60, rows: [[24, 1], [60, 1], [80, 0]] },
    hold: { take: 'H', at: 50 },
    still: [[33, 0, 0], [39, 0.5, 0], [46, 1, 1], [61, 1, 1], [74, 0, 0]],
    palm: [[34, -46], [44, -42], [61, -42], [74, -50]],
    arm: [[38, 1, 86], [44, 1, 74], [48, 1, 72], [62, 1, 72], [78, 0, 30]],
  },
  CC: {
    ...OWN.CC,
    cloth: { at: 78, turn: -15, rows: [[62, 1], [94, 1], [112, 0]] },
    hold: { take: 'C', at: 78 },
    still: [[62, 0, 0], [70, 0.6, 0], [77, 1, 1], [92, 1, 1], [106, 0, 0]],
    palm: [[66, -46], [76, -44], [94, -44], [108, -60]],
    arm: [[70, 1, 70], [74, 1, 32], [78, 1, 22], [94, 1, 22], [112, 0, 10]],
  },
};

// The seventh round (`?thrust=g`): the rolling light's arm goes out as level as the running charge's, the other thrusts stay `f`'s.
// Out of the roll his shoulder is 10 cm lower than in the charge, and the take brings the hand down by only 4: the arm climbed 11
// degrees to a fist beside his chin (the sleeve, as it is seen from his right, 13 to 16; the charge's 5 to 7). `cuff`, [frame, how
// much, over the shoulder in m/1.08]: how high the end of the forearm is, as far out from the shoulder as the take has it. The
// hand comes up to the height of the shoulder as it shoots out; as he straightens out of the lunge the shoulder rises over it (with
// the arm held to the shoulder's height the point climbed 15 cm).
export const EVEN = {
  Roll: {
    ...STILL.Roll,
    cuff: [[80, 0, -0.13], [84, 0.5, -0.115], [87, 1, -0.075], [90, 1, -0.004], [92, 1, 0.005], [98, 1, 0.003], [104, 1, -0.012], [112, 1, -0.032], [120, 0, -0.04]],
  },
};

const SLANT = { grip: 17, soft: 4 }; // deg: so far the sword is turned in the palm, and how softly the wrist comes in over that
const one = 1 / 16384;
const rad = Math.PI / 180;
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const q = () => new Quaternion();
const X = v(1, 0, 0);
const Y = v(0, 1, 0);
const Z = v(0, 0, 1);
/** Where the sleeve ends on the forearm (performance.js `edge`), and that line's turn from straight down. */
const edge = v(-0.060243, -0.215106, -0.007788);
const inverseScan = q().setFromUnitVectors(v(0, -1, 0), edge.clone().normalize());
/** From the end of the sleeve to the middle of the fist. */
const PALM = 0.116;
/** The glove's own way from the wrist to the fist. */
const INLET = v(0.088047, 0.087236, -0.042221).normalize().negate();

/** A smooth line through rows that never overshoots them (monotone cubic): column `k` at frame `f`. */
export function curve(rows, f, k = 1) {
  const n = rows.length;
  if (f <= rows[0][0]) return rows[0][k];
  if (f >= rows[n - 1][0]) return rows[n - 1][k];
  let i = 0;
  while (rows[i + 1][0] < f) i++;
  const slope = (j) => (rows[j + 1][k] - rows[j][k]) / (rows[j + 1][0] - rows[j][0]);
  const bend = (j) => {
    if (j === 0 || j === n - 1) return 0; // (it joins the take at rest)
    const a = slope(j - 1), b = slope(j);
    if (a * b <= 0) return 0;
    const wa = 2 * (rows[j + 1][0] - rows[j][0]) + rows[j][0] - rows[j - 1][0];
    const wb = rows[j + 1][0] - rows[j][0] + 2 * (rows[j][0] - rows[j - 1][0]);
    return (wa + wb) / (wa / a + wb / b);
  };
  const span = rows[i + 1][0] - rows[i][0], t = (f - rows[i][0]) / span, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * rows[i][k] + (t3 - 2 * t2 + t) * span * bend(i)
    + (3 * t2 - 2 * t3) * rows[i + 1][k] + (t3 - t2) * span * bend(i + 1);
}

/** What the recovery puts on the arm after the take is read (performance.js recoverGrip): the hand's turn, the socket's, and
 *  the forearm's about its own length. */
function turnOf(token, f) {
  const rows = recovery[token];
  if (!rows || f <= rows[0][0] || f >= rows.at(-1)[0]) return { turn: q(), socket: q(), sleeve: 0 };
  let i = 1;
  while (rows[i][0] < f) i++;
  const a = rows[i - 1], b = rows[i], u = (f - a[0]) / (b[0] - a[0]);
  return {
    turn: q().fromArray(a, 1).normalize().slerp(q().fromArray(b, 1).normalize(), u),
    socket: q().setFromAxisAngle(Z, -(a[5] + (b[5] - a[5]) * u)),
    sleeve: a[6] + (b[6] - a[6]) * u,
  };
}
/** How far a turn goes round an axis, rad. */
function about(turn, axis) {
  const angle = 2 * Math.atan2(turn.x * axis.x + turn.y * axis.y + turn.z * axis.z, turn.w);
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}
/** The turn that carries one direction and the side of a bend onto another pair. */
function carry(from, side, to, next) {
  const turn = q().setFromUnitVectors(from, to);
  const was = side.clone().applyQuaternion(turn).projectOnPlane(to).normalize();
  const now = next.clone().projectOnPlane(to).normalize();
  const angle = Math.atan2(was.clone().cross(now).dot(to), was.dot(now));
  return q().setFromAxisAngle(to, angle).multiply(turn);
}

/** Which way the palm of a hand faces about its own grip, rad: 0 to his left (the thumb up), up from there. */
function palmOf(hand) {
  const grip = Z.clone().applyQuaternion(hand), palm = grip.clone().cross(INLET.clone().applyQuaternion(hand));
  const left = Y.clone().cross(grip).normalize(), over = grip.clone().cross(left);
  return Math.atan2(palm.dot(over), palm.dot(left));
}
/** The hand on the forearm at a frame of a take: its turn, the way from the cuff to the fist, and the sleeve's turn to it. */
function holdOf({ take: token, at: f }) {
  const { samples, stride } = dance[token], at = f * stride, get = (k) => q().fromArray(samples, at + k).normalize();
  const { turn, sleeve } = turnOf(token, f);
  // (in the forearm's own axes: what the recovery turns is turned in the world)
  let fore = get(3);
  for (const k of [7, 11, 55, 59]) fore = fore.multiply(get(k));
  fore.multiply(inverseScan);
  const back = fore.clone().invert(), hand = back.clone().multiply(turn).multiply(fore).multiply(get(63));
  const palm = v(samples[at + 71], samples[at + 72], samples[at + 73]).normalize().applyQuaternion(fore).applyQuaternion(turn).applyQuaternion(back);
  return { hand, palm, sleeve };
}

/** Where a take whose hand is its own (OWN) wants the blade, from where it points (`now`, his own axes); null: nowhere. */
function asked(spec, f, now) {
  const lift = curve(spec.up, f), round = curve(spec.foe, f);
  if (!(lift > 0) && !(round > 0)) return null;
  const up = Math.asin(Math.max(-1, Math.min(1, now.y))), left = Math.atan2(now.x, now.z);
  const pitch = up + (curve(spec.up, f, 2) * rad - up) * lift, yaw = left + wrap(curve(spec.foe, f, 2) * rad - left) * round;
  return v(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
}
/**
 * One take with its blow laid level: { samples, stride, count }, as clips.js has them. `nodes`: performance.js anchors.
 * `steady`: the arm does not turn about its own length either (`?thrust=b`). In the takes an arm that is held straight
 * behind a still blade goes on rolling: the elbow of a straight arm is a few millimetres off its line, and it wandered from
 * under it to beside it and back, which took the sleeve 130 to 200 degrees round while the blade stood still. So the elbow
 * has a side of its own (`arm`) and the upper arm turns with it, the forearm has a turn of its own on the elbow, and the
 * wrist is seated where the glove can be, with the fist and the blade exactly where they were: the fist may shift round the
 * hilt for that. Each is one slow line over the whole blow. The sleeve now goes 25 to 50 degrees round in all.
 */
export function levelled(token, nodes, steady = false, spec = LEVEL[token]) {
  if (!spec) return null;
  const { samples, stride, count } = dance[token];
  const { kept, still } = spec; // (`?thrust=e`: the hand is the take's, and the blade is laid level as it is drawn)
  const held = still && holdOf(spec.hold);
  const out = Float32Array.from(samples);
  const joint = (i) => nodes[i][0].node.position;
  // (as far as the correction goes, and as far as the recovery's turn does: all of that is in the copy)
  const rows = Object.entries(spec).filter(([k, v]) => Array.isArray(v) && (steady || k !== 'arm')).map(([, v]) => v);
  const lines = spec.hand ?? spec.arm;
  const ends = rows.concat([recovery[token] || []]).flat().map((row) => row[0]);
  for (let f = Math.max(0, Math.floor(Math.min(...ends))); f <= Math.min(count - 1, Math.ceil(Math.max(...ends))); f++) {
    const at = f * stride;
    const get = (k) => q().fromArray(samples, at + k).normalize();
    const put = (k, turn) => {
      // (the sign the take has there: its neighbours are read across it)
      const s = turn.x * samples[at + k] + turn.y * samples[at + k + 1] + turn.z * samples[at + k + 2] + turn.w * samples[at + k + 3] < 0 ? -1 : 1;
      out[at + k] = (s * turn.x) / one;
      out[at + k + 1] = (s * turn.y) / one;
      out[at + k + 2] = (s * turn.z) / one;
      out[at + k + 3] = (s * turn.w) / one;
    };
    // The trunk and the sword arm as the take has them, in his own axes: x his left, y up, z ahead.
    const pelvis = get(3), spine = pelvis.clone().multiply(get(7)), chest = spine.clone().multiply(get(11));
    const head = chest.clone().multiply(get(15));
    const upper = chest.clone().multiply(get(55)), lower = upper.clone().multiply(get(59));
    const waist = v(samples[at] * one, samples[at + 1] * one + 0.1, samples[at + 2] * one).add(joint(1));
    waist.add(joint(2).clone().applyQuaternion(pelvis));
    const ribs = joint(3).clone().applyQuaternion(spine);
    const shoulder = waist.clone().add(ribs).add(joint(14).clone().applyQuaternion(chest));
    const elbow = shoulder.clone().add(joint(15).clone().applyQuaternion(upper));
    const wrist = elbow.clone().add(edge.clone().applyQuaternion(lower));
    const fore = lower.clone().multiply(inverseScan);
    const { turn, socket, sleeve } = turnOf(token, f), slot = get(67);
    const hand = turn.clone().multiply(fore).multiply(get(63));
    const palm = v(samples[at + 71], samples[at + 72], samples[at + 73]).normalize().applyQuaternion(fore).applyQuaternion(turn).multiplyScalar(PALM);
    const blade = Z.clone().applyQuaternion(slot.clone().invert()).applyQuaternion(hand);
    const fist = wrist.clone().add(palm);

    // 1. The trunk stands up from the hips. His eyes stay on the foe.
    const raise = spec.raise ? curve(spec.raise, f) * rad : 0;
    const stand = q().setFromAxisAngle(X, -raise);
    const spine2 = q().setFromAxisAngle(X, -raise * 0.6).multiply(spine);
    const chest2 = stand.clone().multiply(chest);
    const head2 = q().setFromAxisAngle(X, -raise * 0.45).multiply(head);
    const shoulder2 = waist.clone().add(joint(3).clone().applyQuaternion(spine2)).add(joint(14).clone().applyQuaternion(chest2));
    // 2. The blade on its line, its own turn about its length kept.
    const flat = kept ? 0 : curve(spec.blade, f, 1);
    const up = Math.asin(Math.max(-1, Math.min(1, blade.y)));
    const pitch = kept ? up : up + (curve(spec.blade, f, 2) * rad - up) * flat;
    // (the turn that keeps it on the foe is shared by the wrist and the arm at the shoulder)
    let yaw = Math.atan2(blade.x, blade.z);
    const swerve = spec.aim ? (curve(spec.aim, f, 2) * rad - yaw) * curve(spec.aim, f, 1) : 0;
    yaw += swerve;
    const line = v(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const lay = q();
    if (!kept) lay.setFromUnitVectors(blade, line);
    else {
      // (what the grip cannot slant is the wrist's, and comes in softly)
      const to = asked(spec, f, blade), far = to ? blade.angleTo(to) / rad : 0, over = far - SLANT.grip;
      const much = over > SLANT.soft ? over : over > -SLANT.soft ? (over + SLANT.soft) ** 2 / (4 * SLANT.soft) : 0;
      if (much > 0) lay.slerp(q().setFromUnitVectors(blade, to), much / far);
      line.copy(blade).applyQuaternion(lay);
    }
    const hand2 = lay.clone().multiply(hand), palm2 = palm.clone().applyQuaternion(lay);
    // 3. The fist at its height, straight under or over where the take has it, as far out as the elbow is open there.
    const w = kept ? 0 : curve(spec.fist, f, 1);
    const wrist2 = kept ? wrist.clone() : fist.clone().setY(fist.y + (curve(spec.fist, f, 2) - fist.y) * w).sub(palm2);
    if (spec.cuff) {
      const span = shoulder.distanceTo(wrist), ahead = wrist2.clone().sub(shoulder2).setY(0).normalize(), own = wrist.y - shoulder.y;
      const up = own + (curve(spec.cuff, f, 2) - own) * curve(spec.cuff, f, 1);
      wrist2.copy(shoulder2).addScaledVector(ahead, Math.sqrt(Math.max(0, span * span - up * up)));
      wrist2.y += up;
    }
    const reach = shoulder.distanceTo(wrist), a = shoulder.distanceTo(elbow), b = elbow.distanceTo(wrist);
    const out2 = wrist2.clone().sub(shoulder2).applyAxisAngle(Y, swerve / 2), side2 = Math.hypot(out2.x, out2.z);
    // (nearer or further along the ground, only as much as the correction is on: it joins the take where it starts)
    const stay = Math.min(Math.hypot(side2, out2.y), Math.max(reach, (a + b) * 0.965));
    const far = reach + (stay - reach) * (spec.place ? curve(spec.place, f) : 0);
    const level2 = Math.sqrt(Math.max(1e-6, far * far - out2.y * out2.y));
    const k = side2 > 1e-4 ? 1 + (level2 / side2 - 1) * Math.max(w, flat) : 1;
    wrist2.set(shoulder2.x + out2.x * k, wrist2.y, shoulder2.z + out2.z * k);
    // 4. Shoulder and elbow for it, the elbow on the side it was.
    const calm = steady && lines ? curve(lines, f, 1) : 0;
    const was = wrist.clone().sub(shoulder).normalize();
    const hinge = X.clone().applyQuaternion(upper); // the axis the elbow turns on
    const bent = elbow.clone().sub(shoulder).projectOnPlane(was);
    const straight = bent.lengthSq() <= 1e-7;
    bent.normalize();
    const dir = (from, to) => to.clone().sub(from).normalize();
    const bend = () => {
      const now = wrist2.clone().sub(shoulder2);
      const d = Math.min(a + b - 1e-4, now.length());
      now.normalize();
      const swing = q().setFromUnitVectors(was, now);
      const hinge2 = hinge.clone().applyQuaternion(swing).projectOnPlane(now).normalize();
      const out3 = straight ? hinge2.clone().cross(now) : bent.clone().applyQuaternion(swing);
      out3.projectOnPlane(now).normalize();
      if (calm) {
        const side = v(0, -1, 0).projectOnPlane(now).normalize().applyAxisAngle(now, -curve(lines, f, 2) * rad);
        const round = q().setFromAxisAngle(now, Math.atan2(out3.clone().cross(side).dot(now), out3.dot(side)) * calm);
        out3.applyQuaternion(round);
        swing.premultiply(round);
      }
      const along = (a * a - b * b + d * d) / (2 * d);
      const elbow2 = shoulder2.clone().addScaledVector(now, along).addScaledVector(out3, Math.sqrt(Math.max(0, a * a - along * along)));
      return {
        elbow: elbow2,
        upper: carry(dir(shoulder, elbow), hinge, dir(shoulder2, elbow2), hinge.clone().applyQuaternion(swing)).multiply(upper),
        lower: carry(dir(elbow, wrist), hinge, dir(elbow2, wrist2), hinge.clone().applyQuaternion(swing)).multiply(lower),
      };
    };
    const much = still ? curve(still, f, 1) : 0;
    let arm = bend(), sleeve2 = null;
    if (still) {
      // The hand of the take on the forearm as it lies now, and on its way to the one it has at the hold: with the wrist as it is
      // there, and turned with the forearm until the palm faces the way it is to.
      const F = dir(arm.elbow, wrist2), moved = q().setFromUnitVectors(dir(elbow, wrist), F);
      hand2.copy(moved).multiply(hand);
      palm2.copy(palm).normalize().applyQuaternion(moved);
      const own = q().setFromAxisAngle(F, sleeve).multiply(moved).multiply(lower); // (its sleeve, as the recovery turns it)
      const fore2 = arm.lower.clone().multiply(inverseScan), there = q();
      for (let i = 0; i < 6; i++) {
        there.copy(fore2).multiply(held.hand);
        fore2.premultiply(q().setFromAxisAngle(F, wrap(curve(spec.palm, f) * rad - palmOf(there))));
      }
      there.copy(fore2).multiply(held.hand);
      const grip = Z.clone().applyQuaternion(hand2);
      grip.applyQuaternion(q().slerp(q().setFromUnitVectors(grip, Z.clone().applyQuaternion(there)), curve(still, f, 2)));
      hand2.slerp(there, much);
      palm2.lerp(held.palm.clone().applyQuaternion(fore2), much);
      const aim = q().setFromUnitVectors(Z.clone().applyQuaternion(hand2), grip);
      hand2.premultiply(aim);
      palm2.applyQuaternion(aim).setLength(PALM);
      const other = fore2.multiply(q().setFromAxisAngle(v(0, -1, 0), -held.sleeve)).multiply(inverseScan.clone().invert());
      sleeve2 = own.premultiply(q().setFromAxisAngle(F, about(other.multiply(own.clone().invert()), F) * much));
      // (what the grip cannot slant is the wrist's, as before)
      const now = Z.clone().applyQuaternion(hand2), to = asked(spec, f, now), far = to ? now.angleTo(to) / rad : 0, over = far - SLANT.grip;
      const rest = over > SLANT.soft ? over : over > -SLANT.soft ? (over + SLANT.soft) ** 2 / (4 * SLANT.soft) : 0;
      lay.identity();
      if (rest > 0) lay.slerp(q().setFromUnitVectors(now, to), rest / far);
      hand2.premultiply(lay);
      palm2.applyQuaternion(lay);
      line.copy(now).applyQuaternion(lay);
    }
    if (calm || spec.whole) {
      // The fist stays where it is, and the blade in it. It may turn on the hilt, about the blade's length, and the wrist
      // goes to the side of the fist the forearm comes from, as far as the glove is bent for that when it is drawn
      // (performance.js seatWrist: past it the glove would take the blade along).
      const held = wrist2.clone().add(palm2);
      let slip = still ? 0 : curve(lines, f, 3) * rad;
      if (spec.hand || kept) {
        // (the blade turned edge up with the fist round it, then the fist on the hilt: each on its own line)
        const left = Y.clone().cross(line).normalize(), over = line.clone().cross(left);
        const facing = (d) => Math.atan2(d.dot(over), d.dot(left));
        const prop = hand2.clone().multiply(socket.clone().multiply(slot).invert());
        const roll = wrap(curve(spec.flat, f, 2) * rad - facing(Y.clone().applyQuaternion(prop))) * curve(spec.flat, f, 1);
        // (`whole`: from the take's first frame to its last, so also where the arm is still the take's: the sword turns in the fist)
        if (spec.whole) socket.premultiply(q().setFromAxisAngle(Z, -roll));
        else {
          hand2.premultiply(q().setFromAxisAngle(line, roll));
          palm2.applyAxisAngle(line, roll);
        }
        if (spec.hand) slip = wrap(slip - facing(line.clone().cross(INLET.clone().applyQuaternion(hand2))));
        for (const [k, axis] of [['over', 'x'], ['ahead', 'z']]) if (spec[k]) held[axis] += (curve(spec[k], f, 2) - held[axis]) * curve(spec[k], f, 1);
      }
      const wide = spec.open ? curve(spec.open, f, 1) : 0;
      const span = wide && Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(curve(spec.open, f, 2) * rad));
      const settle = () => {
        wrist2.copy(held).sub(palm2);
        if (!wide) return;
        const x = wrist2.x - shoulder2.x, y = wrist2.y - shoulder2.y;
        const z = shoulder2.z + Math.sqrt(Math.max(0, span * span - x * x - y * y));
        held.z += (z - wrist2.z) * wide;
        wrist2.z += (z - wrist2.z) * wide;
      };
      slip *= calm;
      hand2.premultiply(q().setFromAxisAngle(line, slip));
      palm2.applyAxisAngle(line, slip);
      socket.premultiply(q().setFromAxisAngle(Z, slip));
      const inlet = INLET.clone().applyQuaternion(hand2), own = palm2.clone().normalize();
      for (let i = kept ? 6 : 0; i < 6; i++) {
        settle();
        arm = bend();
        const fore = dir(arm.elbow, wrist2), t = Math.max(0, Math.min(1, (fore.dot(line) - 0.8) / 0.138)), reach = t * t * (3 - 2 * t);
        const seat = fitWrist(own.clone(), inlet, line, fore, 0.604 + 0.143 * reach, 0.493 + 0.048 * reach, 0.8, 8);
        palm2.copy(own).applyQuaternion(q().slerp(q().setFromUnitVectors(own, seat), calm)).multiplyScalar(PALM);
      }
      if (!kept) {
        settle();
        arm = bend();
      }
    }
    if (kept) { // (the recovery still puts its turn on this hand after the wrist's limits, as it does on the take's)
      const undo = turn.clone().invert();
      hand2.premultiply(undo);
      palm2.applyQuaternion(undo);
      socket.multiply(turnOf(token, f).socket.invert());
    }
    const elbow2 = arm.elbow, upper2 = arm.upper, lower2 = arm.lower;
    if (still) {
      const axis = dir(elbow2, wrist2);
      lower2.premultiply(q().setFromAxisAngle(axis, about(sleeve2.multiply(lower2.clone().invert()), axis)));
    } else if (steady && lines) {
      const own = about(upper2.clone().invert().multiply(lower2), edge.clone().normalize()); // (its turn on the elbow)
      lower2.premultiply(q().setFromAxisAngle(dir(elbow2, wrist2), sleeve * (1 - calm) + (curve(lines, f, 4) * rad - own) * calm));
    }
    const fore2 = lower2.clone().multiply(inverseScan).invert();

    if (raise) {
      put(7, pelvis.clone().invert().multiply(spine2));
      put(11, spine2.clone().invert().multiply(chest2));
      put(15, chest2.clone().invert().multiply(head2));
    }
    put(55, chest2.clone().invert().multiply(upper2));
    put(59, upper2.clone().invert().multiply(lower2));
    // (the hand as it is seen, with the recovery's turn in it, so that the wrist is held to its limits on the pose that is
    // drawn: the turn comes after them otherwise, and they swung a level blade 17 degrees off its line)
    put(63, fore2.clone().multiply(hand2));
    put(67, socket.multiply(slot));
    palm2.applyQuaternion(fore2).normalize();
    out[at + 71] = palm2.x / one;
    out[at + 72] = palm2.y / one;
    out[at + 73] = palm2.z / one;
  }
  return { samples: out, stride, count, cloth: spec.cloth && clothOf(out, stride, count, joint(15), spec.cloth) };
}

/** How the sleeve of the sword's upper arm lies on the arm at each frame of a take so that, seen from outside, it does not turn
 *  about its length; at frame `at` it is `turn` degrees off the arm's own (sleeveTurn.js). */
function clothOf(samples, stride, count, elbow, { at, turn }) {
  const get = (f, k) => q().fromArray(samples, f * stride + k).normalize();
  const along = elbow.clone().normalize(), out = new Float32Array(count);
  let last = null;
  for (let f = 0; f < count; f++) {
    const upper = get(f, 3).multiply(get(f, 7)).multiply(get(f, 11)).multiply(get(f, 55));
    if (last) out[f] = out[f - 1] + about(last.invert().multiply(upper), along);
    last = upper;
  }
  const from = out[at];
  return out.map((a) => a - from + turn * rad);
}

/** The takes of one figure as he is to be drawn: the level ones while the switch is on, else the takes as they are. */
export class Takes {
  constructor(nodes) {
    this.nodes = nodes;
    this.level = {};
    this.table(); // (4 to 12 ms: with his first blow, before it is drawn, and never while the switch is off)
  }
  /** The level takes of the option the switch is at, worked out once; null with it off. */
  table() {
    const id = refined('thrust');
    if (id === '0') return null;
    return (this.level[id] ??= Object.fromEntries(
      Object.keys(LEVEL).map((token) => [token, levelled(token, this.nodes, id !== 'a', this.spec(token))])
    ));
  }
  /** The rows of a take as the switch has them. */
  spec(token) {
    const id = refined('thrust');
    if (id >= 'g' && EVEN[token]) return EVEN[token];
    if (id >= 'f' && STILL[token]) return STILL[token];
    if (id >= 'e' && OWN[token]) return OWN[token];
    if (id === 'd' && KEEP[token]) return KEEP[token];
    return id === 'c' && EDGE[token] ? { ...LEVEL[token], ...EDGE[token] } : LEVEL[token];
  }
  /** The dodge roll is drawn from the take of the light that can follow it (clock.js): from `?thrust=d` on it is left alone. */
  lent(stage) {
    return stage === 'roll' && since('thrust', 'd');
  }
  get(token, stage) {
    return this.levels(token, stage) || dance[token];
  }
  /** The level take that stands in for this one, or null. */
  levels(token, stage) {
    return this.lent(stage) ? null : this.table()?.[token] || null;
  }
  /** The forearm's turn is in the take too, and nothing puts one on it after (`?thrust=b`). */
  whole(token) {
    return !['0', 'a'].includes(refined('thrust')) && !!LEVEL[token]?.arm;
  }
  /** The recovery's turn of the hand is in the take already (not in a hand that is the take's own). */
  baked(token) {
    return !!this.levels(token) && !this.spec(token).kept;
  }
  /** The hand is the take's own (`?thrust=e`). */
  kept(token) {
    return !!this.levels(token) && !!this.spec(token).kept;
  }
  /** How much of the arm's own line is on at a frame of it, 0 .. 1: as much as the wrist is seated already. */
  seated(token, frame, stage) {
    const spec = this.whole(token) && !this.lent(stage) && this.spec(token);
    return spec && !spec.kept ? curve(spec.hand ?? spec.arm, frame) : 0;
  }
  /** How much of the correction is on at a frame of it, 0 .. 1. */
  share(token, frame, stage) {
    const spec = this.levels(token, stage) && this.spec(token);
    return spec && !spec.kept ? curve(spec.blade, frame) : 0;
  }
  /** How the sleeve lies on the sword's upper arm at a frame of it (rad), and how much of that is on; null: as the rule has it. */
  cloth(token, frame, stage) {
    const take = this.levels(token, stage), rows = take?.cloth;
    if (!rows) return null;
    const i = Math.max(0, Math.min(take.count - 2, Math.floor(frame)));
    return { turn: rows[i] + (rows[i + 1] - rows[i]) * Math.min(1, frame - i), much: curve(this.spec(token).cloth.rows, frame) };
  }
  /** Where the drawn sword is to point at a frame of a take whose hand is its own (cant.js), from where it points (`now`, his
   *  own axes); null where nothing asks for that. */
  line(token, frame, stage, now) {
    const spec = this.levels(token, stage) && this.spec(token);
    if (!spec?.kept) return null;
    return asked(spec, frame, now);
  }
}
