// The hero's stand, fight hold and guard after the owner's reference footage (ADR-207; the owner,
// 2026-11-25: "review these sections on the videos for all the idle animation and poses for you to mirror
// to this game ... i also want you to adjust the guarding stance and animation from the reference video").
// Their answers: the two-handed hold is the FIGHT stance (locked on, a boss fight), at ease he stands
// one-handed; the put-away and the draw are an occasional idle moment (idles.js `stow`); today's habits,
// tricks and spells stay, starting from and coming back to this stand.
//
//   REF_STAND   at ease: tall, the feet about shoulder width, the left a short step ahead, hips and chest
//               square. The sword hand hangs at the right hip, the elbow soft; the blade runs on from it
//               forward, down and out to his right, the point at shin height well ahead of the right foot.
//               The free arm hangs relaxed a little off the body, the hand open by the left thigh. Only the
//               breath moves him.
//   REF_READY   the fight: both hands on the grip before the right of his belly, the left below the right,
//               the blade up and forward (~47°) and out to his right, the point above his head; upright,
//               relaxed. The footage stands the left foot ahead; this hold keeps the feet the light chain
//               steps from and comes home to (the right a short step ahead, the hips square; ADR-207).
//               Since ADR-275 the hold drawn is the owner's pick, the middle guard (HOLDS.a, below): setHold
//               copies it in here; these numbers stay as HOLDS.ref (`?hold=ref`).
//   REF_GUARD   the block (`?guard=ward` keeps the cross ward before it, anim.js blockPose): a braced
//               crouch, the knees bent and out, the feet wide, leaning in; both hands on the grip raised
//               before his right shoulder, the elbows out, the blade rising across his face to his left
//               (~32° up, the point past his left shoulder above his head), the flat to the foe. Seen from
//               his side the blade lies in the plane of his chest and reads as upright (the footage's side
//               view); from the front and behind it is the slant. The body sinks into it over ~0.3 s; the
//               hands come up with the clip's cross-fade.
//
// The stand's numbers start from the steel look set's (`?lights=steel`, the same footage) so the two agree. The
// blade's flat is rolled up off the sides (FLAT_ROLL): the footage holds it flat to the sides, edge down,
// which from the game camera above and behind him is the edge alone, a line one letter wide.
//
// Pose space: body axes (x his left, y up, z ahead); hand targets are offsets from each shoulder
// (anim.js). Every writer here only writes a pose: no allocation, never throws.
import { smoothstep } from '../../core/math.js';
import { DIM } from './heroDims.js';
import { standLife } from './stances.js';
import { REF11_FIST_POSE } from './gear/ref11.js';
import { tripoGuard } from './tripoPose.js';
import { COILED, GUARD_ARM, STANCES, asHold, guardRow, write } from './heroStance.js';
import { refined } from './refine.js';

const ANK = DIM.ankle;
const DEG = Math.PI / 180;
// a sword-hand offset → the same point as a free-hand offset (x): the two shoulders' spacing (anim.js's own)
const LEFT_FROM_RIGHT = -(DIM.shoulder[0] + DIM.gripShoulder[0]);

// ---------------------------------------------------------------- the guard switch
const GIDS = ['ref', 'ward'];
export const GUARD_IDS = Object.freeze(GIDS.slice());
export const GUARD_NAMES = Object.freeze({ ref: 'the braced guard, the blade upright (the reference)', ward: 'the cross ward (before)' });
const q = (name) => {
  try {
    return typeof location !== 'undefined' ? new URLSearchParams(location.search).get(name) : null;
  } catch {
    return null;
  }
};
const GPICK = { mode: q('guard') === 'ward' ? 'ward' : 'ref' };
/** The block's pose drawn now: 'ref' (REF_GUARD) or 'ward' (the cross ward before). */
export const guardMode = () => GPICK.mode;
/** Lab / tests: switch live. Returns the id now set. */
export function setGuard(id) {
  GPICK.mode = String(id) === 'ward' ? 'ward' : 'ref';
  return GPICK.mode;
}

// ---------------------------------------------------------------- the guard's crouch (`?guardSink=`, ADR-guard-sink)
// The owner, 2026-12-06, on the Tripo hero: "the leg movement and bent shape is still looking bad and unnatural during
// the guard stance". The crouch was built for REF_GUARD's wide feet; since `?guardFeet=a` (ADR-308) the feet stay in
// the stand, so the same sink folded both knees to ~90 deg (a frog squat, the knees pushed out) and dropped him 25 cm
// on every press. Costume 11's trousers hide it; the Tripo legs show it. at: the body's drop as the guard starts (m);
// drop: the sink added over REF_GUARD.sink (m); knees: the knees' push out [right x, left x].
export const GUARD_SINK = Object.freeze({
  today: Object.freeze({ at: 0.08, drop: 0.17, knees: Object.freeze([-0.6, 0.5]) }), // knees ~92 deg
  a: Object.freeze({ at: 0.06, drop: 0.1, knees: Object.freeze([-0.45, 0.4]) }), // ~74
  b: Object.freeze({ at: 0.04, drop: 0.06, knees: Object.freeze([-0.35, 0.3]) }), // ~58
  c: Object.freeze({ at: 0.03, drop: 0.03, knees: Object.freeze([-0.25, 0.25]) }), // ~47 (the stand: ~25)
});
export const GUARD_SINK_IDS = Object.freeze(Object.keys(GUARD_SINK));
// the owner's pick, 2026-12-06: B ("Use B"), then "Only the Tripo hero": every other look keeps today's crouch
export const GUARD_SINK_DEFAULT = 'today';
export const GUARD_SINK_TRIPO = 'b';
const SINK = { mode: GUARD_SINK[q('guardSink')] ? q('guardSink') : null }; // null: each look's own default
/** The crouch drawn now; `tripo`: the rig wears the Tripo model. */
export const guardSinkMode = (tripo = false) => SINK.mode ?? (tripo ? GUARD_SINK_TRIPO : GUARD_SINK_DEFAULT);
/** Lab / tests: switch live (an unknown id: back to each look's default). Returns the id now set or null. */
export function setGuardSink(id) {
  SINK.mode = GUARD_SINK[id] ? String(id) : null;
  return SINK.mode;
}

// ---------------------------------------------------------------- the poses (content is data)
/** The stand at ease (body axes, m; blade [azimuth + his left, elevation] in degrees). */
export const REF_STAND = {
  rH: [-0.08, -0.49, 0.12], // the sword hand at the hip, a fist outside the thigh, a little ahead
  // its elbow soft, a little back and out: the upper arm off the ribs (pulled in, it hung 3.5 cm into the
  // warden cuirass's belt, ADR-207)
  rP: [-0.15, -0.3, -0.94],
  // the elbow the forearm-led tricks and spells start from (idles.js syncStandArm): the arm's pole as it was
  // before the elbow went out; from the elbow out, the salute's and the spells' raised fist turned 65-77° off the
  // forearm (≤ 60, ADR-186). Their envelope carries the arm between the two
  leadP: [0.45, -0.25, -0.85],
  sw: [-16, -19], // the blade: forward, down and out to his right
  lH: [0.14, -0.47, 0.08], // the free hand by the left thigh, a fist off it
  lP: [0.45, -0.2, -0.87],
  rF: [-0.23, -0.13], // the feet [x, z]: a little over shoulder width, the left a short step ahead
  lF: [0.23, 0.14],
};
/** The fight's two-handed hold. lH: where the free hand is drawn toward before it is on the grip (the blend
 *  from the stand carries it there in front of him, never through his hips). */
export const REF_READY = {
  // (the footage holds the grip at the belt; there the sword wrist bent 70-90° off the forearm, past the 60°
  // at which the fist, built on the sword's frame, turns off the wrist: a hand higher, the forearm rising)
  rH: [-0.05, -0.25, 0.3], // the grip before the right of his belly
  rP: [0.2, -0.95, -0.2], // the elbow down by the ribs
  sw: [-30, 47], // up and forward, a little out to his right: the point above his head
  lH: [-0.05 + LEFT_FROM_RIGHT, -0.33, 0.28],
  // (the free elbow out: across his front, the robe's sleeve wing on that upper arm swung through his chest
  // in the chain, 8.9 % of the route's frames; ADR-207)
  lP: [1, -0.2, -0.2],
  // (the feet the light chain steps from and comes home to: the right a short step ahead, the left back.
  // The footage stands the left ahead; from there every light stepped the other foot, the holding foot
  // settled 8-12 cm sideways and the way home drew back the wrong one: ADR-207)
  rF: [-0.12, 0.18],
  lF: [0.12, -0.18],
  hip: 0, // the hips' turn (pelvY: + the right hip ahead, with the right foot)
};
// ---------------------------------------------------------------- the fight hold switch (`?hold=`)
// The owner, 2026-11-27: "the way he holds the sword and the angle of the sword doesn't look like a good
// fighting stance. give me 4 new combat stance for me to review". Of four filmed holds they picked A, the
// middle guard: the default (ADR-275). `?hold=ref` keeps the hold above (ADR-207's, the blade up and out to his
// right), `?hold=b|c|d` the three turned down. Each writes the whole fight stance (refReady): the hands, the
// blade, the free arm, the body, the feet. The chosen one is copied into REF_READY (setHold), so every reader
// of the hold (idles.js's fight blade) sees it. Fields past REF_READY's: two (0 one-handed, 1 both hands on
// the grip), body [bodyY, bodyZ, spX, spY, hdX, hdY extra], pelvY via hip, knees [right x, left x], lD / lN /
// hs (the free hand's fingers, palm, shape: 1 the sword fingers), roll (the flat), toes [right, left].
//   a  Middle guard    both hands before the navel on his centre line, the blade forward at the foe's
//                      face (36° up: filmed at 30, raised so it clears a duelist 1.5 m off; duel `contact`), the knees bent, the right foot ahead.
//   b  High guard      both hands raised before his right shoulder, the blade standing upright beside his
//                      head, tilted back a touch: the cut from above loaded.
//   c  Sword fingers   one hand: the sword arm forward at the chest, the blade level at the foe; the free
//                      hand in the sword fingers raised above and behind his head, the body turned side-on.
//   d  Low trailing    one hand: the arm hangs by the right hip, the blade trails back and down behind his
//                      right leg, the point off the ground; the free hand open before his chest, crouched.
const REF_HOLD = {
  rH: REF_READY.rH.slice(), rP: REF_READY.rP.slice(), sw: REF_READY.sw.slice(), lH: REF_READY.lH.slice(), lP: REF_READY.lP.slice(),
  rF: REF_READY.rF.slice(), lF: REF_READY.lF.slice(), hip: REF_READY.hip,
  two: 1, body: [-0.03, 0, 0.05, 0.02, 0.04, 0], knees: [-0.3, 0.3], lD: [0.1, -0.5, 0.86], lN: [-0.9, 0, 0.3], hs: 0, roll: 40, toes: [-0.35, 0.6],
};
export const HOLDS = {
  ref: REF_HOLD,
  a: {
    rH: [0.12, -0.29, 0.3], rP: [0.45, -0.88, -0.15], sw: [-4, 36], // (the elbow a little in: out, the wrist bent 69°)
    lH: [0.12 + LEFT_FROM_RIGHT, -0.34, 0.27], lP: [0.7, -0.7, -0.15],
    rF: [-0.13, 0.24], lF: [0.15, -0.22], hip: 0.12,
    two: 1, body: [-0.075, 0.01, 0.1, -0.1, 0.02, 0], knees: [-0.35, 0.35], lD: [0.1, -0.5, 0.86], lN: [-0.9, 0, 0.3], hs: 0, roll: 40, toes: [-0.35, 0.6], // (the toes as ADR-207's: from -0.2 the right foot turned 0.07 rad in drawCut's pivot, under half its 0.3)
  },
  b: {
    rH: [-0.04, -0.1, 0.24], rP: [-0.3, -0.95, 0.05], sw: [-125, 76],
    lH: [-0.04 + LEFT_FROM_RIGHT, -0.16, 0.24], lP: [0.3, -0.95, 0.05],
    rF: [-0.13, 0.2], lF: [0.15, -0.2], hip: 0.2,
    two: 1, body: [-0.06, 0, 0.06, -0.12, 0.0, 0.02], knees: [-0.32, 0.32], lD: [0.1, -0.5, 0.86], lN: [-0.9, 0, 0.3], hs: 0, roll: 70, toes: [-0.25, 0.6],
  },
  c: {
    rH: [0.03, -0.17, 0.46], rP: [-0.2, -0.95, -0.1], sw: [2, 24],
    lH: [0.14, 0.42, -0.16], lP: [0.9, 0.1, -0.4],
    rF: [-0.06, 0.32], lF: [0.19, -0.26], hip: 0.5,
    two: 0, body: [-0.085, 0, 0.07, 0.12, 0.02, 0], knees: [-0.3, 0.4], lD: [-0.25, 0.35, 0.9], lN: [0.1, 0.9, -0.3], hs: 1, roll: 40, toes: [-0.1, 0.9],
  },
  d: {
    rH: [-0.1, -0.45, -0.2], rP: [-0.3, -0.2, -0.93], sw: [-150, -36],
    lH: [-0.08, -0.12, 0.38], lP: [0.8, -0.55, -0.1],
    rF: [-0.2, -0.2], lF: [0.17, 0.26], hip: -0.3,
    two: 0, body: [-0.17, 0.02, 0.24, 0.05, -0.16, 0], knees: [-0.4, 0.4], lD: [0.1, 0.92, 0.3], lN: [-0.15, 0.1, 0.98], hs: 0, roll: 40, toes: [-0.6, 0.3],
  },
};
// The owner, 2026-11-30, of A: "fix the combat default stance as it looks awkward and not cool, especially when viewed
// from the side" (the side view: upright, the knees nearly straight, both arms pushed straight out level; the legs read
// long). Their answer to "body or sword?": a mix of both. Four, graded (ANIMATION.md §4: a line of action, the hips
// turned against the shoulders, weight low between the feet, the blade a diagonal across the camera, not at the lens):
//   e  Coiled middle   A's grip and blade, the body fixed: sunk lower over wider feet, the right hip ahead and the chest
//                      turned back against it, leaning in, the elbows bent and in, the point at the foe's throat.
//   f  Low middle      e's body, the hands down at the belly, the blade lower and across to his left: the point at the
//                      foe's chest, a long diagonal from the camera.
//   g  Side-on low     the body turned side-on, both hands at his right hip, the blade forward, down and out to his right,
//                      the point at the foe's knee: coiled to cut up from below.
//   h  One-hand lead   the sword arm forward and bent, the blade angled up across his front to his left; the free hand open
//                      back by the left hip, low and wide, side-on: a duelist's lead.
HOLDS.e = {
  rH: [0.13, -0.34, 0.26], rP: [0.55, -0.82, -0.15], sw: [-6, 30],
  lH: [0.13 + LEFT_FROM_RIGHT, -0.39, 0.23], lP: [0.75, -0.65, -0.12],
  rF: [-0.16, 0.31], lF: [0.2, -0.28], hip: 0.34,
  two: 1, body: [-0.15, 0.02, 0.24, -0.2, -0.1, 0], knees: [-0.5, 0.45], lD: [0.1, -0.5, 0.86], lN: [-0.9, 0, 0.3], hs: 0, roll: 40, toes: [-0.3, 0.75],
};
HOLDS.f = {
  rH: [0.16, -0.42, 0.22], rP: [0.5, -0.86, -0.12], sw: [12, 14],
  lH: [0.16 + LEFT_FROM_RIGHT, -0.47, 0.19], lP: [0.7, -0.7, -0.1],
  rF: [-0.16, 0.31], lF: [0.2, -0.28], hip: 0.34,
  two: 1, body: [-0.16, 0.02, 0.26, -0.2, -0.12, 0], knees: [-0.5, 0.45], lD: [0.1, -0.5, 0.86], lN: [-0.9, 0, 0.3], hs: 0, roll: 50, toes: [-0.3, 0.75],
};
HOLDS.g = {
  rH: [0.02, -0.44, 0.14], rP: [-0.1, -0.9, -0.4], sw: [-34, -14],
  lH: [0.02 + LEFT_FROM_RIGHT, -0.48, 0.11], lP: [0.5, -0.85, -0.1],
  rF: [-0.2, 0.3], lF: [0.22, -0.3], hip: 0.6,
  two: 1, body: [-0.17, 0.02, 0.22, -0.3, -0.12, 0], knees: [-0.5, 0.5], lD: [0.1, -0.5, 0.86], lN: [-0.9, 0, 0.3], hs: 0, roll: 45, toes: [-0.2, 0.9],
};
HOLDS.h = {
  rH: [0.06, -0.22, 0.38], rP: [-0.2, -0.95, -0.15], sw: [28, 22],
  lH: [0.08, -0.4, -0.18], lP: [0.6, -0.6, -0.5],
  rF: [-0.16, 0.33], lF: [0.21, -0.3], hip: 0.5,
  two: 0, body: [-0.16, 0.02, 0.22, -0.18, -0.1, 0], knees: [-0.45, 0.5], lD: [0.1, -0.92, 0.3], lN: [-0.15, 0.1, 0.98], hs: 0, roll: 50, toes: [-0.25, 0.85],
};
// The owner, 2026-12-01, of E from the game camera (behind and above, the hero turned to his right): "this does not
// look like an anatomically natural, and good looking pose of the combat guard. fix the hands and sword angle".
// Measured: E's right elbow sat on his centre line before his chest (the upper arm across him), both fists low against
// his belly, and his blade pointed 11° out to his right of the foe; from above and behind, his hood and shoulders hid
// both hands, so the blade read as growing out of his right shoulder. Two fixes, on E's legs and feet:
//   k  Middle guard, fixed   the chest squared to the foe (the left shoulder up with the right foot ahead, so the free
//                            hand reaches the pommel), the fists a hand ahead of his belly and to the right of it, the
//                            right elbow down and out by the ribs, the arms a triangle; the blade on his centre line, the
//                            point at the foe's throat. From behind the fists show at his right side, the blade runs
//                            out from them.
//   l  Low guard             k's body and arms, the fists lower at the right hip, the blade forward and down across to
//                            his centre, the point at the foe's knee.
HOLDS.k = {
  rH: [0.02, -0.25, 0.38], rP: [-0.6, -0.8, 0.05], sw: [10, 32],
  lH: [0.02 + LEFT_FROM_RIGHT, -0.3, 0.33], lP: [0.5, -0.85, -0.15],
  rF: [-0.16, 0.31], lF: [0.2, -0.28], hip: 0.34,
  two: 1, body: [-0.15, 0.02, 0.24, -0.55, -0.1, 0], knees: [-0.5, 0.45], lD: [0.1, -0.5, 0.86], lN: [-0.9, 0, 0.3], hs: 0, roll: 40, toes: [-0.3, 0.75],
};
HOLDS.l = {
  rH: [0.04, -0.38, 0.3], rP: [-0.55, -0.8, 0], sw: [18, -8],
  lH: [0.04 + LEFT_FROM_RIGHT, -0.43, 0.25], lP: [0.45, -0.85, -0.2],
  rF: [-0.16, 0.31], lF: [0.2, -0.28], hip: 0.34,
  two: 1, body: [-0.17, 0.02, 0.26, -0.55, -0.12, 0], knees: [-0.5, 0.45], lD: [0.1, -0.5, 0.86], lN: [-0.9, 0, 0.3], hs: 0, roll: 40, toes: [-0.3, 0.75],
};
// (`?heroStance=`, heroStance.js: the stance redrawn, or the coiled guard with a few numbers changed: holds too, `s` + the option's letter)
for (const id of Object.keys(STANCES)) HOLDS['s' + id] = asHold(STANCES[id]);
for (const id of Object.keys(COILED)) HOLDS['s' + id] = { ...HOLDS.e, ...COILED[id] };
export const HOLD_IDS = Object.freeze(['a', 'ref', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'k', 'l']);
export const HOLD_NAMES = Object.freeze({ a: 'the middle guard, the blade at the foe (the owner’s pick before; the headless default)', ref: 'the two-handed hold before, the blade up and out (ADR-207)', b: 'the high guard, the blade upright by his head (turned down)', c: 'the sword fingers, one hand (turned down)', d: 'the low trailing guard, one hand (turned down)', e: 'the coiled middle guard: A sunk, wide, turned (the owner’s pick before)', f: 'the low middle: the point at the chest, across (to try)', g: 'side-on low: both hands at the hip, the point down (to try)', h: 'the one-hand lead: the blade up across (to try)', k: 'the middle guard fixed: the chest square, the fists ahead and to the right, the elbow down and out, the point at the throat (the owner’s pick, the default)', l: 'the low guard: k with the fists at the right hip, the point at the knee across the centre (to try)' });
/** The hold the game opens in: E, the coiled guard, the owner's pick 2026-12-06 for the stance taken while locked on
 *  (`?stance=lock`, the default since; K before it, the pick of 2026-12-01: `?hold=k`); the
 *  headless suites (no `location`) keep A, the hold their reach, contact and pose checks were measured on. */
export const HOLD_DEFAULT = typeof location !== 'undefined' ? 'e' : 'a';
const HPICK = { id: 'ref', h: REF_HOLD };
/** The fight hold drawn now (an id of HOLD_IDS). */
export const holdMode = () => HPICK.id;
/** The fight habits (grip, shift, loosen: both hands on the grip, about the hold's blade) only in a two-handed hold. */
export const holdHabits = () => HPICK.h.two === 1;
/** How far the sword elbow goes to where the fist would have it in the hold drawn now (heroStance.js `fist`); null: as ever. */
export const holdFist = () => (HPICK.h.row ?? HPICK.h.habit)?.fist ?? null;
/** Lab / tests: switch the fight hold live. Copies its numbers into REF_READY. Returns the id now set. */
export function setHold(id) {
  const k = HOLDS[String(id)] ? String(id) : HOLD_DEFAULT, H = HOLDS[k];
  HPICK.id = k;
  HPICK.h = H;
  for (const f of ['rH', 'rP', 'sw', 'lH', 'lP', 'rF', 'lF']) for (let i = 0; i < H[f].length; i++) REF_READY[f][i] = H[f][i];
  REF_READY.hip = H.hip;
  const own = H.row ?? H.habit;
  REF_READY.roll = own?.roll ?? null; // (where the fight's habits hold the flat, idles.js; null: FLAT_ROLL, the holds of before)
  REF_READY.turn = own?.turn ?? 1;
  return k;
}
setHold(q('hold') ?? (refined('heroStance') !== '0' ? 's' + refined('heroStance') : HOLD_DEFAULT));

// ---------------------------------------------------------------- the fight stance switch (ADR-no-fight-stance)
/** Whether he takes the fight stance (the hold above) in a fight. The owner, 2026-12-01: "i really hate the
 *  fight stance. lets just get rid of it": the game opens with 'ease', the stand he takes out of a fight is
 *  the one he fights in (his swings, guard, dodges and parries start and end there); `?stance=fight` brings
 *  back the guard taken while locked on or in a boss fight. The headless suites (no `location`) keep 'fight',
 *  the stance their reach, contact and pose checks were measured on. */
// 'lock' (the owner, 2026-12-06: "i also want to add a combat stance when he's in combat and locked onto a target. it looks
// weird when he comes into his neutral stance where he looks relaxed after a run animation and in general during the
// fight"): the guard only while locked on, at ease otherwise (a boss fight without a lock included). The owner picked it
// with hold E, the coiled guard (2026-12-06, of three filmed: K, E, the blade upright), over ease: the browser opens
// with 'lock' and HOLD_DEFAULT 'e'; `?stance=ease` is the stand at ease of ADR-no-fight-stance.
export const STANCE_IDS = Object.freeze(['ease', 'fight', 'lock']);
export const STANCE_DEFAULT = typeof location !== 'undefined' ? 'lock' : 'fight';
const SPICK = { id: STANCE_DEFAULT };
/** 'ease' (no fight stance), 'fight' (the guard in a fight) or 'lock' (the guard while locked on). */
export const stanceMode = () => SPICK.id;
/** Lab / tests: switch live. Returns the id now set. */
export function setStanceMode(id) {
  SPICK.id = STANCE_IDS.includes(String(id)) ? String(id) : STANCE_DEFAULT;
  return SPICK.id;
}
setStanceMode(q('stance') ?? STANCE_DEFAULT);

/** The guard (the block). feet: where the stance settles once held [right x, z, left x, z]. */
export const REF_GUARD = {
  rH: [0.0, 0.02, 0.3], // the grip before the right shoulder, at the chin
  rP: [-0.85, -0.45, -0.25], // the elbows out
  sw: [82, 32], // across his face to his left and up, a touch ahead of the chest's plane
  lH: [-0.07 + LEFT_FROM_RIGHT, -0.05, 0.3],
  lP: [0.85, -0.45, -0.25],
  feet: [-0.27, -0.36, 0.21, 0.36],
  sink: 0.3, // s: the body sinks into the crouch over this
};
/** The blade's flat rolled up off his sides by this much (deg; see the header). */
export const FLAT_ROLL = 40;

// ---------------------------------------------------------------- helpers (no allocation)
function set3(p, i, x, y, z) {
  p[i] = x;
  p[i + 1] = y;
  p[i + 2] = z;
}
function dir(p, i, az, el) {
  const a = az * DEG, e = el * DEG, c = Math.cos(e);
  p[i] = c * Math.sin(a);
  p[i + 1] = Math.sin(e);
  p[i + 2] = c * Math.cos(a);
}
/** The flat's normal for the blade p[swD]: its side (horizontal, square to the blade, toward his right for a
 *  blade ahead) rolled up by `roll` degrees toward the blade's own up. */
export function flatRolled(p, P, roll) {
  const dx = p[P.swD], dy = p[P.swD + 1], dz = p[P.swD + 2];
  // side = d × up = (-dz, 0, dx)
  let sx = -dz, sz = dx;
  let sl = Math.hypot(sx, sz);
  if (sl < 1e-4) {
    sx = -1;
    sz = 0;
    sl = 1;
  }
  sx /= sl;
  sz /= sl;
  // its up: side × d
  let ux = -dy * sz, uy = sz * dx - sx * dz, uz = sx * dy;
  const ul = Math.hypot(ux, uy, uz) || 1;
  ux /= ul;
  uy /= ul;
  uz /= ul;
  const c = Math.cos(roll * DEG), s = Math.sin(roll * DEG);
  set3(p, P.swF, sx * c + ux * s, uy * s, sz * c + uz * s);
}

// ---------------------------------------------------------------- the writers
/** At ease (the whole body over guard()'s). P = anim.js's channel map; A = the animator (its time). */
export function refStand(p, P, A) {
  const m = standLife(Number.isFinite(A.time) ? A.time : 0, false), S = REF_STAND;
  p[P.bodyX] = 0.012 * m.sw; // the weight drifts from foot to foot
  p[P.bodyY] = -0.012 + 0.006 * m.br;
  p[P.bodyZ] = 0.005;
  p[P.pelvX] = 0;
  p[P.pelvY] = -0.06; // the left hip a touch ahead, with the left foot
  p[P.pelvZ] = -0.015 * m.sw;
  p[P.spX] = 0.04 + 0.018 * m.br; // tall; the chest rises with the breath
  p[P.spY] = 0.05;
  p[P.spZ] = 0.012 * m.sw;
  p[P.hdX] = 0.07 - 0.015 * m.br; // looking ahead, a little down
  p[P.hdY] = 0.04 + 0.06 * m.look;
  p[P.hdZ] = 0;
  set3(p, P.rH, S.rH[0] + 0.004 * m.tipB, S.rH[1] + 0.008 * m.brL, S.rH[2] + 0.006 * m.tipA);
  set3(p, P.rP, S.rP[0], S.rP[1], S.rP[2]);
  dir(p, P.swD, S.sw[0] + 1.6 * m.tipA, S.sw[1] + 1.4 * m.tipB + 0.8 * m.brL);
  flatRolled(p, P, FLAT_ROLL);
  // the free arm hanging, the hand open, the fingers down, the palm in toward the thigh
  // (`?bareHands=`: the bare fist held a little off the hip, its outline clear of the coat)
  set3(p, P.lH, S.lH[0] + (REF11_FIST_POSE?.out ?? 0) + 0.004 * m.sw, S.lH[1] + 0.008 * m.brL, S.lH[2] + 0.004 * m.brL);
  set3(p, P.lP, S.lP[0], S.lP[1], S.lP[2]);
  set3(p, P.lD, 0.06, -0.97, 0.22);
  set3(p, P.lN, -0.97, -0.02, 0.18);
  p[P.hs] = 0;
  p[P.lk] = 0;
  p[P.twoHand] = 0;
  p[P.offAt] = 0;
  set3(p, P.rF, S.rF[0], ANK, S.rF[1]);
  set3(p, P.lF, S.lF[0], ANK, S.lF[1]);
  set3(p, P.rK, -0.25, 0, 1);
  set3(p, P.lK, 0.25, 0, 1);
  p[P.rFy] = -0.3;
  p[P.lFy] = 0.25;
  p[P.rFf] = 1;
  p[P.lFf] = 1;
  p[P.footFlat] = 0.95;
}

/** The fight's two-handed hold (the whole body over guard()'s). */
export function refReady(p, P, A) {
  if (HPICK.h.row) return write(p, P, HPICK.h.row, A.time, flatRolled);
  const m = standLife(Number.isFinite(A.time) ? A.time : 0, true), S = REF_READY, H = HPICK.h, B = H.body;
  p[P.bodyX] = 0.008 * m.sw;
  p[P.bodyY] = B[0] + 0.006 * m.br; // the knees soft
  p[P.bodyZ] = B[1] + 0.008 * m.dr;
  p[P.pelvX] = 0;
  p[P.pelvY] = S.hip; // turned a little, the right hip ahead with the right foot
  p[P.pelvZ] = -0.01 * m.sw;
  p[P.spX] = B[2] + 0.016 * m.br;
  p[P.spY] = B[3];
  p[P.spZ] = 0;
  p[P.hdX] = B[4] - 0.012 * m.br;
  p[P.hdY] = -(S.hip + B[3]) + B[5] + 0.03 * m.look; // the eyes ahead, on the foe
  p[P.hdZ] = 0;
  set3(p, P.rH, S.rH[0] + 0.004 * m.tipB, S.rH[1] + 0.01 * m.brL, S.rH[2] + 0.006 * m.tipA);
  set3(p, P.rP, S.rP[0], S.rP[1], S.rP[2]);
  dir(p, P.swD, S.sw[0] + 1.8 * m.tipA, S.sw[1] + 1.6 * m.tipB + 1.0 * m.brL);
  flatRolled(p, P, H.roll);
  set3(p, P.lH, S.lH[0] + (H.two ? 0 : 0.006 * m.brL), S.lH[1] + (H.two ? 0 : 0.01 * m.br), S.lH[2]);
  set3(p, P.lP, S.lP[0], S.lP[1], S.lP[2]);
  set3(p, P.lD, H.lD[0], H.lD[1], H.lD[2]);
  set3(p, P.lN, H.lN[0], H.lN[1], H.lN[2]);
  p[P.hs] = H.hs; // an open hand to the grip (or the hold's own)
  p[P.lk] = 0;
  p[P.twoHand] = H.two;
  p[P.offAt] = 0;
  set3(p, P.rF, S.rF[0], ANK, S.rF[1]);
  set3(p, P.lF, S.lF[0], ANK, S.lF[1]);
  set3(p, P.rK, H.knees[0], 0, 1);
  set3(p, P.lK, H.knees[1], 0, 1);
  p[P.rFy] = H.toes[0];
  p[P.lFy] = H.toes[1];
  p[P.rFf] = 1;
  p[P.lFf] = 1;
  p[P.footFlat] = 0.95;
}

/** The guard's blade (the owner, 2026-12-06: "guard stance from facing left side doesnt show swords flat side still").
 *  REF_GUARD holds the blade across his face to his left and up (82 degrees round, 32 up) with its flat to the foe, so
 *  from the camera behind him the flat shows (0.9 - 0.97 of it, costume 11 and the Tripo hero alike), and from his left
 *  side the blade points almost straight at the camera: end-on, however it is turned. `a`: the blade more upright and
 *  less to his left (`sw`: degrees round, up), its flat turned halfway between behind him and his left (`flat`, body
 *  axes: + x his left, + z ahead), so about 0.7 of the flat shows from behind and from his left. '0' the guard as it was.
 *  Both looks. */
export const GUARD_BLADE = Object.freeze({ a: Object.freeze({ sw: [40, 55], flat: [0.71, 0, -0.71] }) });
export const GUARD_BLADE_ID = (() => {
  const v = q('guardBlade');
  return v && GUARD_BLADE[v] ? v : '0';
})();

/** The guard's arms on the way up out of his stance, `s` (0..1) of it (heroStance.js `rise`): over, not straight there. */
export function riseGuard(p, P, A, s, from, to) {
  const R = GUARD_ARM[guardRow(A)]?.rise;
  if (!R) return;
  let dot = 0, a = 0, b = 0;
  for (let i = P.swD; i < P.swD + 3; i++) (dot += from[i] * to[i]), (a += from[i] * from[i]), (b += to[i] * to[i]);
  const k = 4 * s * (1 - s) * Math.min(1, 1 - dot / Math.max(1e-6, Math.sqrt(a * b))), { hand } = R; // (none where the blade is there already)
  for (let i = 0; i < 3; i++) {
    p[P.rH + i] += hand[i] * k;
    p[P.lH + i] += hand[i] * k;
  }
  p[P.swD + 1] += R.blade * k;
  const n = Math.hypot(p[P.swD], p[P.swD + 1], p[P.swD + 2]);
  for (let i = 0; i < 3; i++) p[P.swD + i] /= n;
}

/** The guard's upper body and crouch (anim.js blockPose writes the feet, the breath, the recoil). */
export function refGuard(p, P, A) {
  const G = REF_GUARD, t = Number.isFinite(A.t) ? A.t : 1;
  const k = smoothstep(0, G.sink, t); // the body sinks into the crouch
  p[P.bodyX] = 0;
  const S = GUARD_SINK[guardSinkMode(A.rig?.loadout?.waist === 'tripo.coat')] ?? GUARD_SINK.today; // (?guardSink=, above)
  p[P.bodyY] = -S.at - S.drop * k;
  p[P.bodyZ] = 0.01 * k;
  p[P.pelvX] = 0.06 * k;
  p[P.pelvY] = -0.25;
  p[P.pelvZ] = 0;
  // (`?tripoGuard=a|b`, tripoPose.js: on the Tripo hero the chest stays nearer upright over the shallow crouch)
  const TG = tripoGuard(A.rig);
  p[P.spX] = TG ? TG.spX[0] + TG.spX[1] * k : 0.16 + 0.26 * k; // leaning in over the front knee
  p[P.spY] = 0.12;
  p[P.spZ] = 0;
  p[P.hdX] = TG ? TG.hdX[0] + TG.hdX[1] * k : -0.12 - 0.2 * k; // the head up behind the blade, the eyes ahead
  p[P.hdY] = 0.12;
  p[P.hdZ] = 0;
  set3(p, P.rH, G.rH[0], G.rH[1], G.rH[2]);
  if (TG) set3(p, P.rP, TG.rP[0], TG.rP[1], TG.rP[2]);
  else set3(p, P.rP, G.rP[0], G.rP[1], G.rP[2]);
  // (`?guardBlade=`: the blade more upright, its flat to behind him and his left, GUARD_BLADE)
  const GB = GUARD_BLADE[GUARD_BLADE_ID];
  dir(p, P.swD, GB ? GB.sw[0] : G.sw[0], GB ? GB.sw[1] : G.sw[1]);
  if (GB) set3(p, P.swF, GB.flat[0], GB.flat[1], GB.flat[2]);
  else set3(p, P.swF, -0.12, 0, 1); // the flat to the foe
  set3(p, P.lH, G.lH[0], G.lH[1], G.lH[2]);
  set3(p, P.lP, G.lP[0], G.lP[1], G.lP[2]);
  // (`?heroStance=`, heroStance.js: the sword arm a touch lower (b, d, e), or the edge to the foe and the forearm along the blade (c))
  const low = GUARD_ARM[guardRow(A)];
  if (low?.elbow && TG) {
    if (low.hand) { // (`f`, `g`: both hands and the blade's line are its own)
      set3(p, P.rH, low.hand[0], low.hand[1], low.hand[2]);
      set3(p, P.lH, low.hand[0] - 0.07 + LEFT_FROM_RIGHT, low.hand[1] - 0.07, low.hand[2]);
      dir(p, P.swD, low.sw[0], low.sw[1]);
    } else {
      p[P.rH + 1] -= low.low;
      p[P.lH + 1] -= low.low;
    }
    set3(p, P.rP, low.elbow[0], low.elbow[1], low.elbow[2]);
    if (low.flat) set3(p, P.swF, low.flat[0], low.flat[1], low.flat[2]);
  }
  p[P.twoHand] = 1;
  p[P.offAt] = 0;
  p[P.hs] = 0;
  p[P.lk] = 0;
  set3(p, P.rK, S.knees[0], 0, 1); // the knees out
  set3(p, P.lK, S.knees[1], 0, 1);
}
