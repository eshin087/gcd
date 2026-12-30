// THE COMBAT STANCE AND THE GUARD, REDRAWN (`?heroStance=`, refine.js; ADR-hero-refine).
// Content is data: a row is one whole pose, `write()` puts it on the animator's channels with its breath.
// Body axes: x his left, y up, z ahead (at the foe); angles in degrees here, hands from their own shoulder.
//   hand / off      the sword hand and the free hand, [x, y, z] from the shoulder
//   elbow / offElbow  the way each elbow points
//   blade           [azimuth + his left, elevation]; flat: the way its flat faces (else rolled `roll` off his side)
//   two             1: both hands on the grip
//   palm / fingers / shape  the free hand when it is off the grip
//   feet            [right x, z, left x, z]; toes, knees: [right, left] (deg, and the knees' push out)
//   body            [across, drop, ahead]; hips, chest, head: [pitch, turn, tilt], each on the one below it
//   life            how much of the stand's breath and sway (stances.js standLife) is in it; 1 when not named
//   fist            how far the sword elbow goes to where the fist would have it, not where `elbow` points (tripoClip.js _elbow)
//   turn            how much of the grip habit's roll of the blade is left (idles.js fightGrip); 1 when not named
import { DIM } from './heroDims.js';
import { standLife } from './stances.js';
import { refined } from './refine.js';

const RAD = Math.PI / 180, ANK = DIM.ankle, rad = (v) => v / RAD;

const BASE = { feet: [-0.2, -0.32, 0.16, 0.28], toes: [-56, 2], knees: [-0.7, 0.1] }; // one base for both: he guards from where he stands

export const STANCES = {
  // The blade drawn out: his left shoulder at the foe, the weight back over the bent rear leg, the chest open. The sword
  // hangs from a long arm behind his right hip and runs on out of it, back and to his right, so from the camera behind him
  // it stands clear of the cloak and leaves the ground between him and the foe empty. The lead hand is low, open, reaching.
  a: {
    hand: [-0.2, -0.43, -0.12], elbow: [-0.45, -0.3, -0.85], blade: [-130, -17], roll: 40, two: 0,
    off: [0.06, -0.41, 0.22], offElbow: [0.7, -0.5, -0.5], fingers: [-0.1, -0.35, 0.93], palm: [-0.3, -0.92, -0.2], shape: 0,
    ...BASE, body: [0, -0.115, -0.06], hips: [0, -38, 0], chest: [3, -9, -2], head: [5, 43, 0], life: 1.6,
  },
  // The coiled guard (refStance.js HOLDS.e) stood up into its arms: the owner turned `a` down on 2026-12-27 for the stance
  // before it, made better in three things. Its feet, knees, crouch and hips are the coiled guard's to the number; the edge
  // faces the foe (its flat was rolled 40 deg), the hands come up to his chest so both forearms rise to the grip (they hung
  // 38 and 18 deg down), and the sword elbow stands out at his right, clear of the cloak, so the arm shows from behind him
  // (it lay on the middle of his chest).
  b: {
    hand: [0.01, -0.055, 0.41], elbow: [-0.65, -0.75, 0], blade: [4, 46], roll: 0, two: 1, fist: 0.2, turn: 0.2,
    off: [0.01, -0.105, 0.38], offElbow: [0.6, -0.8, 0], fingers: [0.1, -0.5, 0.86], palm: [-0.9, 0, 0.3], shape: 0,
    feet: [-0.16, 0.31, 0.2, -0.28], toes: [rad(-0.3), rad(0.75)], knees: [-0.5, 0.45],
    body: [0, -0.15, 0.02], hips: [0, rad(0.34), 0], chest: [11, -22, 0], head: [-3, 2.5, 0], life: 1,
  },
};
export const GUARDS = {
  // Behind the blade: the hands up at his right collar, the blade straight across him with its flat to the foe, falling a
  // little to his left; the eyes stay on the foe over the edge. The right elbow stands out, the left hangs under the grip.
  a: {
    hand: [-0.09, 0, 0.31], elbow: [-0.85, -0.35, -0.4], blade: [83, -11], flat: [0, 0.05, 1], two: 1,
    off: [0, 0, 0.3], offElbow: [0.6, -0.8, 0.1], fingers: [0.1, -0.5, 0.86], palm: [-0.9, 0, 0.3], shape: 0, life: 0.6,
    ...BASE, body: [0, -0.16, -0.03], hips: [0, -32, 0], chest: [7, -5, 0], head: [8, 33, 0],
  },
};

// The guard before (refStance.js refGuard), its sword arm: m down for the grip, the way its elbow points and the way its flat
// faces. `b`: a touch lower (asked for over `GUARDS.a`, and turned down on sight: 2026-12-27). `c`: the guard's own height and
// line, the edge turned to the foe, and the elbow up at his right until the forearm rises beside the blade (33 and 32 degrees,
// seen from the front; it came up to the hilt at 68, across the blade). `turn`: how much of the sword's half turn in the guard's
// hand there is (tripoClip.js TripoGrip; 1: as before). `c` has none, its flat is given as it is seen: the blade rolls 86 degrees
// over on the way up, in one turn, and back on the way down; with the half turn beside it, it went 274 the other way round.
// `blade`: where it points once it is up, in his chest's axes: the further the sword has to come round to it out of a run, the
// longer it is given (motion/performance.js bridge). `d`, over `c`: the guard before again, its blade, its flat to the foe and
// its feet, only the sword arm lower: the grip 7 cm down, so his face shows over the hilt, and the elbow down with it, nearer
// his ribs. `e`: the same guard on the stance's own feet (GUARD_BASE), so nothing steps as it goes up: these stay. `f`, on
// them, by the player's own view: behind and above him the blade rose steeply off his shoulder (38 degrees on the screen, for its
// 32) and the arm that held it was folded up to his collar. Here it lies across him, 15 degrees up on that screen, the hands
// before his chest, and the elbow stands out at his right, so the forearm runs on into the hilt and is seen from there. `g`:
// half as far, 24 degrees up. `hand`: the grip, from his shoulder; `sw`: the blade, deg [to his left, up]. `rise`: half way up out
// of his stance the hands are so far out of the straight way there (m), and the blade is so much higher, when it has a quarter
// turn to go: it goes over, not straight across him, where it dipped under level and his wrist bent 95 degrees to turn it over
// (67 now, as in the guard before). The less it has to go the less there is of it: a guard let go and pressed again does not hop.
// `h`: between `g` and the guard before, 30 degrees up on that screen (`f` lay too flat there, `g` a little). `i`: 34.
export const GUARD_ARM = {
  b: { low: 0.05, elbow: [-0.38, -0.92, -0.11] },
  c: { low: -0.037, elbow: [-0.96, -0.2, -0.3], flat: [-0.53, 0.84, 0], turn: 0, blade: [0.84, 0.53, 0.12] },
  d: { low: 0.07, elbow: [-0.45, -0.88, -0.13], blade: [0.84, 0.53, 0.12] },
};
GUARD_ARM.e = GUARD_ARM.d;
const RISE = { hand: [0, -0.05, 0], blade: 0.56 };
GUARD_ARM.f = { hand: [0.05, -0.13, 0.37], sw: [84, 10], elbow: [-0.78, -0.62, 0], blade: [0.98, 0.17, 0.1], rise: RISE };
GUARD_ARM.g = { hand: [0.05, -0.12, 0.36], sw: [81, 17], elbow: [-0.68, -0.72, -0.05], blade: [0.94, 0.29, 0.15], rise: RISE };
GUARD_ARM.h = { hand: [0.045, -0.11, 0.355], sw: [80, 22.5], elbow: [-0.64, -0.76, -0.06], blade: [0.91, 0.38, 0.16], rise: RISE };
GUARD_ARM.i = { hand: [0.04, -0.1, 0.35], sw: [80.5, 27.5], elbow: [-0.6, -0.79, -0.08], blade: [0.88, 0.44, 0.15], rise: RISE };
// `j`: `i` with a foe locked on, where it was tried and accepted; with none the guard before, as it was, all of him (`own`: only
// how long it takes out of a run is told here).
GUARD_ARM.own = { blade: [0.84, 0.53, 0.12] };
/** Which guard he raises: a row's name here. Settled as it goes up (`A.guardLock`, anim.js): a lock taken or lost behind it moves nothing. */
export function guardRow(A) {
  const id = refined('heroStance');
  return id !== 'j' ? id : A?.guardLock ?? !!A?.player?.lockOn ? 'i' : 'own';
}

// The coiled guard (refStance.js HOLDS.e) with a few numbers of its own. `c`, over `STANCES.b` (the owner, 2026-12-27: back to
// the pose before, the sword held straight, better feet): the body, the height of the hands and the left arm are the coiled
// guard's. The blade is rolled upright, its thin edge to the foe and its flat to his sides (it was canted 40 degrees). The sword
// elbow hangs at his right (it lay across his belly, where neither he nor the foe's side showed the arm). The feet are turned
// in and each knee stands over its own toes. (`toes`: rad. The Tripo boots are drawn 20 degrees further out than the foot's own
// yaw, so these are the boots at 10 and 35; the coiled guard's are at 37 and 61.) `habit`: what a row has of its own for the
// fight's habits, `roll`, `turn` and `fist` as above.
export const COILED = {
  c: { rP: [-0.3, -0.95, -0.15], roll: 0, toes: [0.22, 0.24], knees: [-0.15, 0.6], habit: { roll: 0, turn: 0.2, fist: 0.3 } },
};
COILED.d = COILED.e = COILED.f = COILED.g = COILED.h = COILED.i = COILED.j = COILED.c; // (accepted: it stays)
// The feet and hips under that guard, by the foot he has ahead as it goes up (that foot stays ahead): the stance's own, so
// nothing steps as he guards out of it, and their mirror for the stand at ease. `hip`: rad; the chest stays where it was.
export const GUARD_BASE = {
  c: {
    right: { feet: [-0.16, 0.31, 0.2, -0.28], toes: [0.22, 0.24], knees: [-0.15, 0.6], hip: 0.34 },
    left: { feet: [-0.2, -0.28, 0.16, 0.31], toes: [-0.24, -0.22], knees: [-0.6, 0.15], hip: -0.34 },
  },
};
GUARD_BASE.e = GUARD_BASE.f = GUARD_BASE.g = GUARD_BASE.h = GUARD_BASE.i = GUARD_BASE.c;

const set = (p, i, v, y = 0) => {
  p[i] = v[0];
  p[i + 1] = v[1] + y;
  p[i + 2] = v[2];
};

/** One row on the channels. t: the animator's clock. flatRolled: refStance.js's (the flat rolled off his side). */
export function write(p, P, S, t, flatRolled) {
  const m = standLife(Number.isFinite(t) ? t : 0, true), k = S.life ?? 1;
  p[P.bodyX] = S.body[0] + 0.01 * m.sw * k; // the weight drifts between the feet ...
  p[P.bodyY] = S.body[1] + 0.007 * m.br * k; // ... and he rises on the breath
  p[P.bodyZ] = S.body[2] + 0.01 * m.dr * k;
  p[P.pelvX] = S.hips[0] * RAD;
  p[P.pelvY] = S.hips[1] * RAD + 0.012 * m.dr * k;
  p[P.pelvZ] = S.hips[2] * RAD - 0.012 * m.sw * k;
  p[P.spX] = S.chest[0] * RAD - 0.02 * m.br * k;
  p[P.spY] = S.chest[1] * RAD - 0.01 * m.dr * k;
  p[P.spZ] = S.chest[2] * RAD + 0.01 * m.sw * k;
  p[P.hdX] = S.head[0] * RAD + 0.014 * m.br * k;
  p[P.hdY] = S.head[1] * RAD + 0.02 * m.look * k;
  p[P.hdZ] = S.head[2] * RAD;
  set(p, P.rH, S.hand, 0.009 * m.brL * k);
  p[P.rH] += 0.005 * m.tipB * k;
  p[P.rH + 2] += 0.007 * m.tipA * k;
  set(p, P.rP, S.elbow);
  const az = (S.blade[0] + 2.4 * m.tipA * k) * RAD, el = (S.blade[1] + 1.8 * m.tipB * k + 1.2 * m.brL * k) * RAD;
  p[P.swD] = Math.cos(el) * Math.sin(az);
  p[P.swD + 1] = Math.sin(el);
  p[P.swD + 2] = Math.cos(el) * Math.cos(az);
  if (S.flat) set(p, P.swF, S.flat);
  else flatRolled(p, P, S.roll);
  set(p, P.lH, S.off, S.two ? 0 : 0.012 * m.brL * k);
  if (!S.two) p[P.lH + 2] += 0.006 * m.tipB * k;
  set(p, P.lP, S.offElbow);
  set(p, P.lD, S.fingers ?? [0.1, -0.5, 0.86]);
  set(p, P.lN, S.palm ?? [-0.9, 0, 0.3]);
  p[P.hs] = S.shape ?? 0;
  p[P.lk] = 0;
  p[P.twoHand] = S.two;
  p[P.offAt] = S.offAt ?? 0;
  p[P.rF] = S.feet[0];
  p[P.rF + 1] = ANK;
  p[P.rF + 2] = S.feet[1];
  p[P.lF] = S.feet[2];
  p[P.lF + 1] = ANK;
  p[P.lF + 2] = S.feet[3];
  set(p, P.rK, [S.knees[0], 0, 1]);
  set(p, P.lK, [S.knees[1], 0, 1]);
  p[P.rFy] = S.toes[0] * RAD;
  p[P.lFy] = S.toes[1] * RAD;
  p[P.rFf] = S.heels?.[0] ?? 1;
  p[P.lFf] = S.heels?.[1] ?? 1;
  p[P.footFlat] = 0.95;
}

/** The base fields every reader of a hold expects (refStance.js HOLDS, REF_READY), from a row. */
export const asHold = (S) => ({
  rH: S.hand, rP: S.elbow, sw: S.blade, lH: S.off, lP: S.offElbow, rF: [S.feet[0], S.feet[1]], lF: [S.feet[2], S.feet[3]],
  hip: S.hips[1] * RAD, two: S.two, body: [S.body[1], S.body[2], S.chest[0] * RAD, S.chest[1] * RAD, S.head[0] * RAD, 0],
  knees: S.knees, lD: S.fingers, lN: S.palm, hs: S.shape ?? 0, roll: S.roll ?? 40, toes: [S.toes[0] * RAD, S.toes[1] * RAD], row: S,
});
