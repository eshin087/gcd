// THE HERO'S ANTICS (2026-11-29; the owner: "make gcd have way more dynamic cool fun idle poses and actions, same with
// the fairy. have it done fun cute cool cool stuff". Asked, they picked: "cool with a wink" (mostly flashy sword
// tricks, a few light human moments, a playful moment with the fairy), every way the fairy and he may meet (it lands
// on the blade, he plays with it, he shoos it, it startles at his blows), and the same rhythm as today with more
// variety). New idle actions at ease, mixed into idles.js's pool (anim.js EASE_LIST): each written as code keys over
// the stand (never footage), each behind `?antics=` so the owner can try and compare:
//
//   toss      (a trick) a dip, the blade flicked up and let go: it cartwheels twice in the air a metre over his
//             hand, his eyes follow it, he catches it with a dip and opens it down and out to rest
//   kata      (a trick) a short form in place: a rising cut from the left hip, a flat cut back across, a thrust
//             with a sink of the body, held, the free hand's sword fingers raised behind his head
//   shoulder  the blade swung up onto his right shoulder, his weight on one hip, the free hand on the belt; two taps
//             of the steel on the shoulder; swung down and out to rest
//   stretch   the free arm reaches up over his head, the back arches (a yawn), a lean to the side, a shake of the
//             hand, a roll of the neck
//   glance    a look back over his left shoulder, held, a small lift of the blade (ready), the head back
//   perch     (the fairy) the blade held out flat; the fairy lands on its point, he lifts it to look, it takes off
//             round his head and he follows it with his eyes
//   palm      (the fairy) the free hand held out open before his chest; the fairy lands on the palm, it bobs; it
//             takes off round his head
//   shoo      (the fairy) the fairy buzzes his face, he leans away and waves it off twice, it darts away (sulks
//             there) and comes back; he shakes his head
//
// `?antics=0` none (today's idles), `all` every one, or a comma list of names. No `location` (the headless suites):
// none, so the seeded sims do not move. The fairy's three only play while the fairy is drawn (presence.js; costume
// 11's own): the fairy reads `anim.antic` ({ kind, u, w }, anim.js _idleLife) and goes where the action calls it.
// The toss moves the sword itself off the hand (anim.js _tossSword reads `anim.toss`); every other one is a pose.
//
// Pose space as idles.js (body axes: x his left, y up, z ahead; hands offsets from each shoulder). Every function
// writes the pose and never allocates or throws; the noise is the idles' own (A.idleNoise), never Math.random.
import { TAU, clamp, lerp, smoothstep } from '../../core/math.js';
import { kf } from './anim.js';
import { onTheBelt } from './stances.js';
import { aimTo, armAlong, bump, flatAt, freeTo, leadArm, to3, EASE_AIM, EASE_BLADE, EASE_ELBOW } from './idles.js';

// ---------------------------------------------------------------- the switch
export const ANTIC_NAMES = Object.freeze(['toss', 'kata', 'shoulder', 'stretch', 'glance', 'perch', 'palm', 'shoo']);
export const ANTICS_IDS = Object.freeze(['0', 'all', ...ANTIC_NAMES]);
const q = (name) => {
  try {
    return typeof location !== 'undefined' ? new URLSearchParams(location.search).get(name) : null;
  } catch {
    return null;
  }
};
/** '0' | 'all' | a comma list of names → the names on (a frozen list; unknown names dropped). */
function parse(v) {
  if (v == null) return [];
  const s = String(v).trim();
  if (s === '' || s === '0' || s === 'off') return [];
  if (s === 'all' || s === '1' || s === 'on') return ANTIC_NAMES.slice();
  return ANTIC_NAMES.filter((n) => s.split(',').map((x) => x.trim()).includes(n));
}
// (the owner's picks, 2026-11-29/30, of three rounds of films: the toss, the shoulder, the glance and the fairy on the
// blade; the kata, the stretch, the palm and the shoo stay behind the switch. No `location` (the headless suites): none)
export const ANTICS_DEFAULT = 'toss,shoulder,glance,perch';
const DEFAULT = ANTICS_DEFAULT;
const PICK = { on: parse(typeof location !== 'undefined' ? q('antics') ?? DEFAULT : '0') };
PICK.key = PICK.on.join(',');
/** The names on now (in ANTIC_NAMES order). */
export const anticsOn = () => PICK.on;
/** A word for the set on now ('' none): the animator rebuilds its list when it changes. */
export const anticsKey = () => PICK.key;
/** Lab / tests: '0', 'all', a name or a comma list. Returns the key now set. */
export function setAntics(v) {
  PICK.on = parse(v);
  PICK.key = PICK.on.join(',');
  return PICK.key;
}

// ---------------------------------------------------------------- tuning (content is data)
export const ANTICS = {
  toss: { dur: 2.8, release: 0.24, catch: 0.6, height: 1.2, turns: 2, pivot: 0.25, back: 0.1 },
  kata: { dur: 3.0 },
  shoulder: { dur: 3.8 },
  stretch: { dur: 3.6 },
  glance: { dur: 3.2 },
  perch: { dur: 5.6 }, // (the fairy glides onto the point and off it: long enough for it to sit a while)
  palm: { dur: 5.4 },
  shoo: { dur: 4.2 },
  // the eyes on the fairy (rad): how far the head may turn and nod toward it
  look: { yaw: 1.15, up: 0.5, down: 0.45 },
};

// ---------------------------------------------------------------- helpers (no allocation)
const M0 = Object.freeze({ sw: 0, brL: 0 }); // (onTheBelt's oscillators: still)
const KS = new Float32Array(24);
/** Channel j of keys [[u, v0, v1, ...], ...] at u, through the keys (kf: smoothstepped between neighbours);
 *  a key value null takes the stand's (`st[j]`). */
function chan(u, keys, j, st) {
  const n = Math.min(12, keys.length);
  for (let i = 0; i < n; i++) {
    KS[2 * i] = keys[i][0];
    const v = keys[i][1 + j];
    KS[2 * i + 1] = v == null ? st[j] : v;
  }
  return kf(u, KS.subarray(0, 2 * n));
}
const ARM_ST = [0, 0, 0, 0, 0];
const BLADE_ST = [0, 0];
function stand() {
  ARM_ST[0] = EASE_ELBOW[0];
  ARM_ST[1] = EASE_ELBOW[1];
  ARM_ST[2] = EASE_ELBOW[2];
  ARM_ST[3] = EASE_AIM[0];
  ARM_ST[4] = EASE_AIM[1];
  BLADE_ST[0] = EASE_BLADE[0];
  BLADE_ST[1] = EASE_BLADE[1];
}
/** The sword arm along arm keys ([u, ex, ey, ez, az, el], null = the stand's) and the blade along blade keys
 *  ([u, az, el]), by w. */
function swordAlong(p, P, u, arm, blade, w) {
  if (!(w > 0)) return;
  stand();
  armAlong(p, P, chan(u, arm, 0, ARM_ST), chan(u, arm, 1, ARM_ST), chan(u, arm, 2, ARM_ST), chan(u, arm, 3, ARM_ST), chan(u, arm, 4, ARM_ST), w);
  aimTo(p, P.swD, chan(u, blade, 0, BLADE_ST), chan(u, blade, 1, BLADE_ST), w);
}
/** The head turned toward the fairy (A.fairyAt: its place from his head in his body's axes, anim.js), by w,
 *  less the chest's own turn; returns whether it could. */
function lookAtFairy(p, P, A, w) {
  const f = A.fairyAt;
  if (!(w > 0) || !f || !f.on) return false;
  const L = ANTICS.look, h = Math.hypot(f.x, f.z);
  const yaw = clamp(Math.atan2(f.x, f.z) - p[P.pelvY] - p[P.spY], -L.yaw, L.yaw);
  const up = clamp(Math.atan2(f.y, Math.max(0.05, h)), -L.down, L.up);
  if (!Number.isFinite(yaw + up)) return false;
  p[P.hdY] += (yaw - p[P.hdY]) * w;
  p[P.hdX] += (-0.8 * up - p[P.hdX]) * w;
  // (past the neck's turn the chest helps a little)
  p[P.spY] += 0.25 * clamp(yaw, -1, 1) * w;
  return true;
}
const freeYaw = (p, P) => p[P.pelvY] + p[P.spY];

// ---------------------------------------------------------------- toss (a trick)
// (the dip lays the blade out low at his right, and the flick swings it up through his right side, in the plane
// facing the camera: the spin in the air goes on the same way round, and so does the opening after the catch)
const TOSS_ARM = [
  [0, null, null, null, null, null],
  [0.13, -0.1, -0.25, 0.04, -62, -35], // the dip: the hand low out at his right, the blade out and down
  [0.24, -0.06, -0.2, 0.14, -10, 55], // the flick up: let go before his shoulder
  [0.34, -0.06, -0.22, 0.13, -12, 38], // (the hand follows through a little …)
  [0.56, -0.06, -0.2, 0.14, -10, 55], // (… and comes up for it)
  [0.65, -0.06, -0.25, 0.12, -10, 36], // caught: the hand gives with the weight
  [0.78, -0.07, -0.25, 0.06, -68, -42], // opened down and out to his right
  [0.94, null, null, null, null, null],
];
const TOSS_BLADE = [
  [0, null, null],
  [0.13, -70, -40],
  [0.24, -8, 82],
  [0.6, -8, 82],
  [0.65, -10, 72],
  [0.78, -70, -40],
  [0.94, null, null],
];
function anticToss(p, P, A, u, e) {
  leadArm(p, P, e);
  const T = ANTICS.toss;
  swordAlong(p, P, u, TOSS_ARM, TOSS_BLADE, e);
  flatAt(p, P, kf(u, [0.13, 0.2, 0.24, 0, 0.6, 0, 0.78, 0.3]), e);
  // the eyes follow it up and down (its height: the toss's own arc)
  const s = clamp((u - T.release) / (T.catch - T.release), 0, 1), hgt = 4 * s * (1 - s);
  p[P.hdX] -= (0.42 * hgt + 0.08 * bump(u, 0.18, 0.24, 0.6, 0.66)) * e;
  p[P.spX] -= 0.04 * hgt * e;
  // the dip into the flick, and the catch's
  const dip = bump(u, 0.04, 0.13, 0.15, 0.24) + 0.7 * bump(u, 0.58, 0.62, 0.64, 0.72);
  p[P.bodyY] -= 0.035 * dip * e;
  p[P.spX] += 0.05 * dip * e;
  // the free arm out a little: balance
  const yaw = freeYaw(p, P), lf = bump(u, 0.1, 0.24, 0.64, 0.82) * e;
  freeTo(p, P.lH, 0.13, -0.4, 0.08, yaw, lf * 0.7);
  p[P.hs] += (0 - p[P.hs]) * lf;
  p[P.lk] *= 1 - e;
  p[P.twoHand] *= 1 - e;
}
/** The sword off the hand (anim.js _tossSword): out.w its weight, out.y m up in his body's axes, out.ang rad turned
 *  round his body's forward axis about out.piv m up the blade. */
function tossFlight(A, u, w, out) {
  const T = ANTICS.toss, s = (u - T.release) / (T.catch - T.release);
  out.live = true;
  if (!(s > 0 && s < 1) || !(w > 0)) {
    out.w = 0;
    return;
  }
  out.w = w;
  out.x = 0.04 * Math.sin(Math.PI * s); // (a breath toward his middle at the top)
  out.y = 4 * T.height * s * (1 - s);
  out.z = 0.05 * Math.sin(Math.PI * s);
  out.ang = -T.turns * TAU * s;
  out.piv = T.pivot;
}

// ---------------------------------------------------------------- kata (a trick)
const KATA_ARM = [
  [0, null, null, null, null, null],
  [0.12, 0.02, -0.26, 0.12, 70, -25], // the coil at the left hip
  [0.22, -0.12, -0.08, 0.18, -45, 50], // the rising cut: up and out to his right
  [0.3, -0.14, -0.22, 0.06, -80, 5], // out at his right, the blade flat
  [0.39, 0.06, -0.22, 0.16, 55, 0], // the flat cut back across
  [0.48, -0.06, -0.28, -0.02, -5, 10], // drawn back: the chamber
  [0.54, -0.02, -0.17, 0.24, 14, 6], // the thrust, a little across and up (read from behind, not end-on)
  [0.74, -0.02, -0.17, 0.24, 14, 6], // held
  [0.92, null, null, null, null, null],
];
const KATA_BLADE = [
  [0, null, null],
  [0.12, 100, -20],
  [0.22, -50, 55],
  [0.3, -90, 5],
  [0.39, 65, 0],
  [0.48, -3, 5],
  [0.54, 16, 9],
  [0.74, 16, 9],
  [0.92, null, null],
];
function anticKata(p, P, A, u, e) {
  leadArm(p, P, e);
  swordAlong(p, P, u, KATA_ARM, KATA_BLADE, e);
  // the edge leads each cut: the flat turned square to its way
  flatAt(p, P, kf(u, [0.12, 0.2, 0.22, 1.4, 0.3, 0, 0.39, 0, 0.48, 1.57, 0.74, 1.57, 0.9, 0.6]), e);
  // the body turns with the cuts, the head stays on the line
  const tw = kf(u, [0.0, 0, 0.12, 0.32, 0.22, -0.28, 0.3, -0.32, 0.39, 0.26, 0.48, 0.05, 0.54, -0.05, 0.74, -0.05, 0.92, 0]);
  p[P.spY] += tw * e;
  p[P.pelvY] += 0.4 * tw * e;
  p[P.hdY] -= 0.7 * tw * e;
  // the sink into the coil and the thrust (the weight forward), held
  const sink = kf(u, [0.0, 0, 0.12, 0.6, 0.22, 0.2, 0.39, 0.35, 0.48, 0.5, 0.54, 1, 0.74, 1, 0.9, 0]);
  p[P.bodyY] -= 0.055 * sink * e;
  p[P.bodyZ] += 0.04 * smoothstep(0.48, 0.54, u) * (1 - smoothstep(0.74, 0.9, u)) * e;
  p[P.spX] += 0.06 * sink * e;
  // the free hand: out for balance through the cuts, then the sword fingers raised behind his head for the thrust
  const yaw = freeYaw(p, P), out = bump(u, 0.06, 0.14, 0.4, 0.48) * e, hi = bump(u, 0.46, 0.54, 0.76, 0.9) * e;
  freeTo(p, P.lH, 0.16, -0.32, 0.02, yaw, out);
  p[P.hs] += (0 - p[P.hs]) * out;
  freeTo(p, P.lH, 0.06, 0.2, -0.12, yaw, hi);
  to3(p, P.lP, 0.95, 0.1, -0.3, hi);
  p[P.hs] += (1 - p[P.hs]) * hi;
  freeTo(p, P.lD, -0.2, 0.55, 0.8, yaw, hi);
  freeTo(p, P.lN, -0.9, 0.1, -0.3, yaw, hi);
  p[P.lk] *= 1 - e;
  p[P.twoHand] *= 1 - e;
  p[P.hdX] -= 0.06 * hi;
}

// ---------------------------------------------------------------- shoulder
const SHOULDER_ARM = [
  [0, null, null, null, null, null],
  [0.12, -0.06, -0.2, 0.16, -15, 50], // swung up before him
  [0.24, -0.06, -0.14, 0.2, -192, 45], // over onto the shoulder: the hand above it, the forearm up and back
  [0.84, -0.06, -0.14, 0.2, -192, 45],
  [0.92, -0.08, -0.22, 0.12, -60, 10], // swung down and out at his right
  [1, null, null, null, null, null],
];
const SHOULDER_BLADE = [
  [0, null, null],
  [0.12, -25, 80],
  [0.24, -170, 30],
  [0.84, -170, 30],
  [0.92, -70, 5],
  [1, null, null],
];
function anticShoulder(p, P, A, u, e) {
  leadArm(p, P, e);
  swordAlong(p, P, u, SHOULDER_ARM, SHOULDER_BLADE, e);
  // two taps of the steel on the shoulder
  const tap = bump(u, 0.4, 0.44, 0.44, 0.49) + bump(u, 0.52, 0.56, 0.56, 0.61);
  p[P.swD + 1] += 0.22 * tap * e;
  p[P.rH + 1] += 0.02 * tap * e;
  flatAt(p, P, 1.57 * bump(u, 0.18, 0.26, 0.82, 0.9), e);
  // the weight on his left hip, the head tilted, the free hand on the belt
  const on = bump(u, 0.14, 0.3, 0.8, 0.94) * e;
  p[P.bodyX] += 0.035 * on;
  p[P.pelvZ] += 0.07 * on;
  p[P.spZ] -= 0.06 * on;
  p[P.hdZ] += 0.16 * on;
  p[P.hdY] += 0.18 * on;
  p[P.hdX] -= 0.04 * on;
  if (on > 0.001) {
    // (onTheBelt writes the free hand whole: blended in by `on`)
    if (!BELT_CH.length) BELT_CH = [P.lH, P.lH + 1, P.lH + 2, P.lP, P.lP + 1, P.lP + 2, P.lD, P.lD + 1, P.lD + 2, P.lN, P.lN + 1, P.lN + 2, P.hs, P.lk, P.twoHand, P.offAt];
    for (let i = 0; i < BELT_CH.length; i++) SCR[i] = p[BELT_CH[i]];
    onTheBelt(p, P, M0, freeYaw(p, P));
    for (let i = 0; i < BELT_CH.length; i++) p[BELT_CH[i]] = SCR[i] + (p[BELT_CH[i]] - SCR[i]) * on;
  }
  p[P.lk] *= 1 - e;
  p[P.twoHand] *= 1 - e;
}
const SCR = new Float32Array(24);
let BELT_CH = [];

// ---------------------------------------------------------------- stretch
function anticStretch(p, P, A, u, e) {
  const yaw = freeYaw(p, P);
  // the free arm up over his head, palm ahead, then over to his right with the lean, then down
  const up = bump(u, 0.06, 0.24, 0.66, 0.8) * e, over = bump(u, 0.44, 0.54, 0.62, 0.72);
  freeTo(p, P.lH, lerp(0.0, -0.1, over), lerp(0.47, 0.42, over), 0.03, yaw, up);
  to3(p, P.lP, 0.95, 0.15, -0.2, up);
  p[P.hs] += (0 - p[P.hs]) * up;
  freeTo(p, P.lD, -0.15 * over, 0.95, 0.15, yaw, up);
  freeTo(p, P.lN, 0, 0.1, 0.95, yaw, up);
  // the sword arm reaches long and low out to his right (the stretch goes down that arm too)
  const reach = bump(u, 0.1, 0.26, 0.6, 0.76) * e;
  leadArm(p, P, reach);
  stand();
  armAlong(p, P, lerp(ARM_ST[0], -0.12, reach), lerp(ARM_ST[1], -0.25, reach), lerp(ARM_ST[2], 0.02, reach), lerp(ARM_ST[3], -60, reach), lerp(ARM_ST[4], -38, reach), e);
  aimTo(p, P.swD, lerp(BLADE_ST[0], -62, reach), lerp(BLADE_ST[1], -42, reach), e);
  // the arch and the yawn (the head back), then the lean to his right
  const arch = bump(u, 0.14, 0.28, 0.4, 0.5);
  p[P.spX] -= 0.15 * arch * e;
  p[P.hdX] -= 0.34 * arch * e;
  p[P.bodyY] += 0.018 * arch * e;
  p[P.spZ] -= 0.14 * over * e;
  p[P.hdZ] -= 0.12 * over * e;
  p[P.bodyX] += 0.02 * over * e;
  // the shake of the free hand as it comes down, and the neck rolled
  const sh = bump(u, 0.76, 0.8, 0.86, 0.9) * e;
  p[P.lH] += 0.025 * Math.sin(u * 160) * sh;
  p[P.hs] += (0 - p[P.hs]) * sh;
  p[P.hdZ] += kf(u, [0.78, 0, 0.84, 0.3, 0.9, -0.26, 0.97, 0]) * e;
  p[P.lk] *= 1 - e;
  p[P.twoHand] *= 1 - e;
}

// ---------------------------------------------------------------- glance
function anticGlance(p, P, A, u, e) {
  const turn = bump(u, 0.08, 0.26, 0.66, 0.8);
  p[P.pelvY] += 0.12 * turn * e;
  p[P.spY] += 0.38 * turn * e;
  p[P.hdY] += (1.0 * turn + 0.05 * Math.sin(u * 9) * turn) * e;
  p[P.hdX] += 0.06 * turn * e;
  p[P.bodyX] -= 0.015 * turn * e;
  // ready: the blade lifted a hand's width in the fist and the flat turned, as if to draw on what is behind
  const ready = bump(u, 0.36, 0.44, 0.58, 0.68) * e;
  p[P.rH + 1] += 0.04 * ready;
  p[P.rH + 2] += 0.03 * ready;
  p[P.swD + 1] += 0.18 * ready;
  flatAt(p, P, 0.7, ready);
  // the free hand: the sword fingers to his chest while he looks
  const yaw = freeYaw(p, P), fh = bump(u, 0.2, 0.32, 0.62, 0.74) * e;
  freeTo(p, P.lH, -0.04, -0.3, 0.18, yaw, fh);
  p[P.hs] += (1 - p[P.hs]) * fh;
  freeTo(p, P.lD, -0.2, 0.9, 0.3, yaw, fh);
  freeTo(p, P.lN, -0.95, 0, 0.2, yaw, fh);
  // the wink: back to the front with a tilt of the head
  p[P.hdZ] += kf(u, [0.76, 0, 0.82, -0.14, 0.9, -0.14, 0.97, 0]) * e;
  p[P.lk] *= 1 - e;
}

// ---------------------------------------------------------------- perch (the fairy on the blade)
// (held out to his right, where the game camera behind him sees the steel side on: held straight ahead it was end-on)
const PERCH_ARM = [
  [0, null, null, null, null, null],
  [0.14, -0.1, -0.25, 0.06, -55, 5], // held out at his right, flat and level
  [0.28, -0.1, -0.25, 0.06, -55, 5],
  [0.42, -0.08, -0.24, 0.08, -35, 25], // lifted toward his face to look at it
  [0.68, -0.08, -0.24, 0.08, -35, 25],
  [0.9, null, null, null, null, null],
];
const PERCH_BLADE = [
  [0, null, null],
  [0.14, -58, 4],
  [0.28, -58, 4],
  [0.42, -30, 38],
  [0.68, -30, 38],
  [0.9, null, null],
];
function anticPerch(p, P, A, u, e) {
  leadArm(p, P, e);
  swordAlong(p, P, u, PERCH_ARM, PERCH_BLADE, e);
  // a jiggle of the point under it (a gentle bounce), the flat up
  const jig = bump(u, 0.52, 0.55, 0.58, 0.62);
  p[P.swD + 1] += 0.06 * Math.sin((u - 0.52) * 90) * jig * e;
  flatAt(p, P, 0, bump(u, 0.08, 0.16, 0.7, 0.86) * e);
  // the free hand on the belt (he is easy), the eyes on the fairy (or the point)
  const on = bump(u, 0.1, 0.2, 0.8, 0.92) * e;
  const yaw = freeYaw(p, P);
  freeTo(p, P.lH, 0.12, -0.42, 0.02, yaw, on);
  if (!lookAtFairy(p, P, A, bump(u, 0.12, 0.2, 0.92, 0.99) * e)) {
    p[P.hdY] -= 0.5 * on;
    p[P.hdX] -= 0.12 * on;
  }
  p[P.hdZ] += 0.12 * bump(u, 0.42, 0.48, 0.6, 0.66) * e; // (a tilt of the head: curious)
  p[P.lk] *= 1 - e;
  p[P.twoHand] *= 1 - e;
}

// ---------------------------------------------------------------- palm (the fairy on his hand)
function anticPalm(p, P, A, u, e) {
  const yaw = freeYaw(p, P), on = bump(u, 0.06, 0.2, 0.74, 0.9) * e;
  const bob = 0.03 * Math.sin(Math.PI * clamp((u - 0.46) / 0.1, 0, 1)) + 0.015 * Math.sin(Math.PI * clamp((u - 0.58) / 0.06, 0, 1));
  // (out at his left side, where the game camera behind him sees the palm past his body: before his chest his body hid
  // the fairy on it)
  freeTo(p, P.lH, 0.12, -0.14 + bob, 0.33, yaw, on);
  to3(p, P.lP, 0.85, -0.45, -0.3, on);
  p[P.hs] += (0 - p[P.hs]) * on;
  freeTo(p, P.lD, 0.1, 0.15, 0.98, yaw, on);
  freeTo(p, P.lN, 0.05, 0.98, -0.1, yaw, on);
  p[P.spX] += 0.04 * on;
  if (!lookAtFairy(p, P, A, bump(u, 0.1, 0.2, 0.94, 0.99) * e)) {
    p[P.hdX] += 0.3 * on;
    p[P.hdY] += 0.15 * on;
  }
  p[P.hdZ] -= 0.1 * bump(u, 0.36, 0.42, 0.6, 0.68) * e;
  p[P.lk] *= 1 - e;
  p[P.twoHand] *= 1 - e;
}

// ---------------------------------------------------------------- shoo (the fairy in his face)
// (the owner, 2026-11-29, of the first film: "the shoo motion from the player doesn't look like an obvious shoo. make it
// more recognizable": now a flinch, then three big swats out at it, the open palm leading and the wrist flicking, the
// last the widest as it goes, then a shake of the head and a glare after it)
const SWAT = [0.2, 0, 0.26, 1, 0.31, 0.12, 0.36, 1, 0.41, 0.12, 0.47, 1.15, 0.55, 0.3, 0.64, 0];
function anticShoo(p, P, A, u, e) {
  const yaw = freeYaw(p, P);
  // the flinch as it arrives: the head jerks back, the shoulders come up, he leans away
  const flinch = bump(u, 0.1, 0.14, 0.18, 0.26) * e, away = bump(u, 0.12, 0.2, 0.52, 0.62) * e;
  p[P.hdX] -= 0.2 * flinch + 0.1 * away;
  p[P.spX] -= 0.05 * flinch + 0.07 * away;
  p[P.bodyZ] -= 0.03 * away;
  p[P.bodyY] -= 0.012 * flinch;
  const f = A.fairyAt;
  const side = f && f.on ? -Math.sign(f.x || 1) : 1;
  p[P.hdY] += 0.3 * side * away;
  // the swats: the free hand from beside his face out at it (forward and out to his left), the palm leading, the wrist
  // flicking the fingers out on each; the chest turns into them
  const arm = bump(u, 0.14, 0.2, 0.58, 0.68) * e, k = kf(u, SWAT);
  freeTo(p, P.lH, lerp(-0.02, 0.22, k), lerp(0.02, -0.04, k), lerp(0.16, 0.42, k), yaw, arm);
  to3(p, P.lP, 0.9, -0.25, -0.3, arm);
  p[P.hs] += (0 - p[P.hs]) * arm;
  freeTo(p, P.lD, lerp(-0.1, 0.55, k), lerp(0.95, 0.55, k), lerp(0.2, 0.6, k), yaw, arm);
  freeTo(p, P.lN, lerp(0.2, 0.6, k), 0.05, lerp(0.95, 0.75, k), yaw, arm);
  p[P.spY] += 0.12 * (k - 0.4) * arm;
  p[P.spZ] -= 0.04 * k * arm;
  // … and shakes his head as it goes, then glares after it
  p[P.hdY] += 0.2 * Math.sin(u * 60) * bump(u, 0.6, 0.64, 0.72, 0.77) * e;
  lookAtFairy(p, P, A, 0.7 * bump(u, 0.76, 0.82, 0.92, 0.99) * e);
  p[P.hdX] += 0.06 * bump(u, 0.78, 0.84, 0.9, 0.97) * e;
  p[P.lk] *= 1 - e;
  p[P.twoHand] *= 1 - e;
}

// ---------------------------------------------------------------- the list (anim.js mixes it into the pool at ease)
/** Each: name, dur, fn(p, P, A, u, e); `trick` (counts as a trick: idles.js trickEvery), `blade` (it swings the
 *  blade: from a low rest only), `fairy` (it calls the fairy: 'blade' | 'palm' | 'buzz'; only while the fairy is
 *  drawn), `toss` (the sword off the hand: anim.js). */
export const ANTICS_LIST = Object.freeze([
  { name: 'toss', dur: ANTICS.toss.dur, fn: anticToss, trick: true, blade: true, toss: tossFlight },
  { name: 'kata', dur: ANTICS.kata.dur, fn: anticKata, trick: true, blade: true },
  { name: 'shoulder', dur: ANTICS.shoulder.dur, fn: anticShoulder, blade: true },
  { name: 'stretch', dur: ANTICS.stretch.dur, fn: anticStretch, blade: true },
  { name: 'glance', dur: ANTICS.glance.dur, fn: anticGlance },
  { name: 'perch', dur: ANTICS.perch.dur, fn: anticPerch, blade: true, fairy: 'blade' },
  { name: 'palm', dur: ANTICS.palm.dur, fn: anticPalm, fairy: 'palm' },
  { name: 'shoo', dur: ANTICS.shoo.dur, fn: anticShoo, fairy: 'buzz' },
]);
/** The antics on now, in the list's order. */
export const anticsList = () => ANTICS_LIST.filter((D) => PICK.on.includes(D.name));
