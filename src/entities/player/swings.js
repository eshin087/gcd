// The hero's swings as keyframed clips (data only; anim.js `swingPose` plays them, combat.js names
// one per hit: `anim: { kind: 'clip', clip: '<name>' }`).
//
// A clip is a list of KEYS over the attack's own phases, so a clip follows its hit's timing:
//   u  0 … 1  the windup      (0 = the pose he was in when the swing started: the clip always
//                               starts from there, whatever it was)
//      1 … 2  the active frames (the hit test reads the drawn blade: it must cross his front here)
//      2 … 3  the recovery     (from `home`, default 0.3 of it, anim.js eases him back to the ready
//                               stance while the last keys are still moving, so the follow-through
//                               runs into the way home without a stop; a clip that HOLDS its finish
//                               gives a later `home` and keys up to it)
// A held attack button freezes the clip at u = 1 (the coil), so that key is a pose worth holding.
//
// Key fields (body axes: +x his LEFT, +y up, +z forward; metres, radians). A field missing from a
// key is interpolated between the keys that have it (Catmull-Rom: the motion runs through the keys
// without stopping; two keys close together with the same value make a hold):
//   h   the sword hand, as an offset from the right shoulder (reach 0.55)
//   a   the blade's direction as [azimuth, elevation] in DEGREES: azimuth round the body (0 = ahead,
//       + = his left, 180 = behind), elevation above level. Consecutive keys at most ~100° apart.
//   l   the free hand, as an offset from the left shoulder
//   ld  the free hand's fingers as [azimuth, elevation] in DEGREES (like `a`), × `lw` (0..1, default
//       1: the length is the weight; 0 = the hand rigid on the forearm)
//   pn  the way the free palm faces (a vector, length ≥ 0.6: its weight, like `ld`'s)
//   hs  the free hand's shape: 0 open, 1 sword fingers (jian jue; the fist on the grip comes from
//       `two` and the hand being there, never from `hs`)
//   lk  0..1 the free hand resting on the sword wrist (the fingers along the sword forearm)
//   fh  a free-hand place from FH below ('aim', 'chest', 'wing', ...): its fields, under the key's own
//   by bx bz   the hips: sink (−) / across (+ = toward the foot that steps; mirrored per swing,
//              anim.js swingPose: + = his left when the left foot steps) / forward
//   hip sy     the hips' and the chest's turn (+ = to his left); the chest's is on top of the hips'
//   sx sz      the chest's lean forward (+) and to his right (+)
//   hy hx hz   the head (default: the eyes stay on the target)
//   two        0..1 the free hand on the grip (then `l` is ignored);  offAt  m up the blade (a brace)
//   rp lp      elbow directions (default: worked out from where the hand is)
//   f          the flat's normal (default: the plane the blade is swinging in, so the edge leads)
// Clip options: `rF` / `lF` [x, z] the stance the step lands in (default: the fighting stance),
//   `step` [u0, u1] when the front foot steps, `flat` the flat's normal while the blade is slow
//   (and the side the swing's plane is taken on: give it for a vertical cut), `home` the fraction of
//   the recovery after which he eases back to the ready stance, `line` the line the cut runs along
//   as he sees it ('right': the diagonal between high right and low left, either way; 'left': its
//   mirror; 'flat'; 'down' the middle; 'low' along the grass; 'spiral'; 'point' a thrust): the
//   animator never follows a swing with another on the same line (anim.js _pickVariant).
//   `lead` [hipsSec, chestSec] (default [0.033, 0.017]): how far ahead of the hand the hips and the
//   chest run (anim.js swingPose: the hips' and chest's keys are played that much earlier);
//   `fy` [frontYaw, rearYaw] (rad, for a left-front stance, mirrored when the right foot steps): the
//   stance's foot yaws; `drag` (default 0.22: m the holding foot may stretch past the stance's rear
//   spot before its toe drags after the body); `fold` (0..1, default 1: × the chest's fold and the
//   head's nod in the bite after a landed hit, anim.js BITE: 0 for a blade held upright before the
//   face, which they would put his head into).
//
// Authoring notes: a cut reads as powered by the body when the hips lead (their turn is ahead of the
// chest's at mid-cut), the hand is furthest from the shoulder as the blade crosses his front, and the
// weight goes from the back foot (`bz` -, the hips up) into the front one (`bz` +, the hips down).
// The COIL is one key, at u = 1: the blade is still moving as it gets there and turns into the cut
// (two keys there made a dead stop, a hitch between the hits of a chain). Around it, two BODY-ONLY
// keys (no `h` / `a`; the free hand's fields may ride on them): an ANTICIPATION key at u 0.5-0.8
// (the hips 0.06-0.08 rad and the chest 0.04-0.06 past the coil's turn, away from the cut; the
// weight back, `bz` −0.02; `bx` −0.06 toward the trail foot; `by` +0.03, a rise, before a falling
// cut, −0.04, a sink, before a rising one) and an OVERSHOOT key at u 2.1-2.15 (the hips and chest
// 0.08-0.14 rad past the u = 2 key, 2 cm deeper); the last key settles back between the two. Never
// key an overshoot on `h` / `a`: the blade's own follow-through is the hand's (the one-cut test).
// Keep the hips low enough for the legs to reach planted feet: standing up onto a straight front leg
// over a long bow, or rising and drawing back from a far front foot (the anticipation's rise), puts
// the holding foot out of its leg's reach and its toe skates after the body (anim.js HOLD_REACH;
// HEROWEIGHT bounds the toe drag at 12 cm a swing). Each hit of the chain
// cuts in a different plane, and each starts on the side where the hit before it leaves the blade
// (hit 1 ends on his left, hit 2 on his right), so the steel swings back the way a pendulum does.
// The planes are DIAGONALS, never straight up and down: the blade crosses his front near chest
// height (elevation within ~15° of level at mid-cut) and no key stands it above ~45°, so a "falling"
// cut runs from a high shoulder across the chest to the far hip, not over the top of his head. (The
// game camera looks down from behind him: a cut in an upright plane is drawn as one straight bar up
// the screen. Session 25, owner: "not so perfectly top to bottom, more diagonals".)
// The blade WHIPS: through the first half of a cut the hand runs ahead and the blade hangs back
// (at mid-cut the hand is at full reach in front of him and the blade is still ~30° short of
// pointing ahead), then it comes through and passes the hand as the cut ends.
// THE FREE HAND holds sword fingers (jian jue) and answers the blade (at the game camera it is a
// pale point off a clear arm line: WHERE it goes is what reads, so every finish puts it somewhere):
//   (a) GATHER then SPLIT: before a backhand the fingers come to the sword wrist (`lk`), and as the
//       cut goes out they leave it at waist level and open the other way.
//   (b) OPPOSITION: at the finish the free arm makes one line through the body against the blade.
//   (c) OUT OF THE BLADE'S PATH: a cut ending on his left sends the hand high-back or behind the hip.
//   (d) ARMS IN through the turns (the chest tuck), ARMS OUT as the brake.
//   (e) The POINT leads: with the blade cocked back, the fingers point at the foe.
//   (f) Overhead is rare: the Ash Disciple's mark (only the low sweep's `high`, beside the head).
//   (g) Key a large elbow change (> ~60°) in the windup: ELBOW_RATE (14 rad/s, anim.js) lags it in
//       a seven-frame cut.
//   (h) At contact (u ≈ 1.45) the hand is ≥ 45 % of the way to its finish (the hit-stop shows it).
//   (i) Rest it on the sword wrist only where that wrist is ≤ 0.43 m from the left shoulder.
//   (j) Avoid a palm opposite the IK's neutral (the twist is clamped at ±85°).
// It is never flung from in front of him to behind him and snapped forward again for the next coil
// in one frame: the arm-snap test bounds it.

import { searchLook } from './gear/gameLook.js';

/** The free hand's places (a key's `fh`; the key's own fields win): where it is (`l`), its elbow
 *  (`lp`), where the sword fingers point (`ld`), the palm (`pn`) and the sword wrist (`lk`). */
export const FH = {
  aim: { l: [-0.02, 0, 0.4], lp: [0.35, -0.9, -0.1], ld: [-6, 10], pn: [-1, 0, 0], lk: 0 }, // 立剑指: at the foe, the thumb up, the elbow dropped
  aimLo: { l: [0.06, -0.26, 0.36], lp: [0.45, -0.85, -0.2], ld: [-4, -12], pn: [0, -1, 0], lk: 0 }, // 平剑指: a low point, the palm down
  chest: { l: [-0.1, -0.22, 0.26], lp: [0.6, -0.75, -0.2], ld: [22, 55], pn: [-1, 0, 0], lk: 0 }, // tucked before the left chest, the fingers up (arms in)
  wrist: { l: [-0.1, -0.25, 0.3], lp: [0.5, -0.85, -0.1], ld: [-60, -20], pn: [0, -1, 0], lk: 1 }, // 合: on the sword wrist (give `l` per clip)
  highWing: { l: [0.3, -0.02, -0.2], lp: [0.35, -0.8, -0.45], ld: [130, 25], pn: [-0.5, -1, 0.2], lk: 0 }, // drawn back-left at shoulder height (a bow draw)
  // (Session 30: it was LEVEL at shoulder height, [0.46, -0.06, -0.1]: with the whirl's and the flat
  // backhand's finish he stood like a scarecrow, one arm straight out. The hand sits a hand's width
  // under the shoulder now and the elbow hangs: a line that slopes away from the blade)
  wing: { l: [0.44, -0.17, -0.12], lp: [0.2, -0.75, -0.65], ld: [100, -8], pn: [0, -1, 0], lk: 0 }, // 展: out to his left, sloping down from the shoulder
  wingLo: { l: [0.4, -0.3, -0.14], lp: [0.3, -0.45, -0.85], ld: [110, -35], pn: [0, -1, 0], lk: 0 }, // low, out to his left
  tail: { l: [0.22, -0.38, -0.22], lp: [0.75, -0.3, -0.6], ld: [170, -58], pn: [-1, 0, 0], lk: 0 }, // behind the hip, the fingers back and down
  high: { l: [0.2, 0.3, -0.1], lp: [0.85, -0.3, 0.4], ld: [-10, 75], pn: [0.2, 0, 1], lk: 0 }, // RARE (the low sweep only): beside the head, never over the crown
  // (the stand's own rest, anim.js: the sword fingers low by the left hip, ahead and down, the palm down and back, the elbow by the ribs)
  rest: { l: [0.07, -0.5, 0.06], lp: [0.36, -0.2, -0.9], ld: [14, -50], pn: [-0.35, -0.6, -0.72], lk: 0 },
};

export const SWINGS = {
  // ---- hit 1: right to left ------------------------------------------------------------------
  /** The falling cut: cocked beside the head, a diagonal from high right across his chest down
   *  past the left hip. */
  fallingCut: {
    line: 'right',
    lF: [0.15, 0.48], rF: [-0.17, -0.46], fy: [0.15, -0.75], drag: 0.14,
    keys: [
      { u: 0.6, by: -0.04, bz: -0.09, bx: -0.06, hip: -0.44, sy: -0.5, sx: -0.1 },
      { u: 1.0, h: [-0.06, 0.2, 0.0], a: [-152, 40], by: -0.08, bz: -0.07, bx: -0.05, hip: -0.36, sy: -0.44, sx: -0.04, sz: 0.05, fh: 'aim' },
      { u: 1.25, h: [0.02, 0.14, 0.24], a: [-102, 32] },
      { u: 1.5, h: [0.14, -0.05, 0.46], a: [-30, 12], by: -0.21, bz: 0.09, bx: 0.01, hip: 0.18, sy: 0.0, sx: 0.3, sz: 0.0, l: [0.26, -0.06, 0.06], lp: [0.45, -0.85, -0.3], ld: [70, 15], pn: [-0.3, -1, 0], lk: 0 },
      { u: 1.75, h: [0.25, -0.22, 0.41], a: [30, -16] },
      { u: 2.0, h: [0.31, -0.33, 0.3], a: [72, -34], by: -0.28, bz: 0.13, bx: 0.05, hip: 0.38, sy: 0.4, sx: 0.42, sz: -0.07, fh: 'highWing', l: [0.32, 0.01, -0.22] },
      { u: 2.15, by: -0.3, bz: 0.15, bx: 0.06, hip: 0.48, sy: 0.54, sx: 0.47 },
      { u: 2.4, h: [0.34, -0.36, 0.16], a: [126, -24], by: -0.25, bz: 0.1, bx: 0.04, hip: 0.43, sy: 0.47, sx: 0.38, sz: -0.06, fh: 'highWing' },
    ],
  },
  /** The flip cut (hit 3 of combo A after the long backhand: `?hit3=0` the rising slash; ADR-tripo-hero). The owner,
   *  2026-12-06: from the arm straight out to the right "gcd quickly flips his right hand to have his fist up with the
   *  sword and goes back to a natural right arm bent to swing to the left"; the sword reference's third cut is the same
   *  (from over the right shoulder down to the left hip). The falling cut, with the flip keyed first: the arm still out,
   *  the wrist turns the blade straight up (u 0.8), then the elbow bends and cocks it beside the head (u 1.0). */
  flipCut: {
    line: 'right',
    lF: [0.15, 0.48], rF: [-0.17, -0.46], fy: [0.15, -0.75], drag: 0.14,
    keys: [
      { u: 0.6, by: -0.12, bz: -0.08, bx: -0.06, hip: -0.44, sy: -0.5, sx: 0.0 },
      { u: 0.8, h: [-0.47, 0.12, 0.02], a: [-100, 80] },
      { u: 1.0, h: [-0.08, 0.2, 0.02], a: [-150, 42], by: -0.08, bz: -0.07, bx: -0.05, hip: -0.36, sy: -0.44, sx: -0.04, sz: 0.05, fh: 'aim' },
      { u: 1.25, h: [0.02, 0.14, 0.24], a: [-102, 32] },
      { u: 1.5, h: [0.14, -0.05, 0.46], a: [-30, 12], by: -0.21, bz: 0.09, bx: 0.01, hip: 0.18, sy: 0.0, sx: 0.3, sz: 0.0, l: [0.26, -0.06, 0.06], lp: [0.45, -0.85, -0.3], ld: [70, 15], pn: [-0.3, -1, 0], lk: 0 },
      { u: 1.75, h: [0.25, -0.22, 0.41], a: [30, -16] },
      { u: 2.0, h: [0.31, -0.33, 0.3], a: [72, -34], by: -0.28, bz: 0.13, bx: 0.05, hip: 0.38, sy: 0.4, sx: 0.42, sz: -0.07, fh: 'highWing', l: [0.32, 0.01, -0.22] },
      { u: 2.15, by: -0.3, bz: 0.15, bx: 0.06, hip: 0.48, sy: 0.54, sx: 0.47 },
      { u: 2.4, h: [0.34, -0.36, 0.16], a: [126, -24], by: -0.25, bz: 0.1, bx: 0.04, hip: 0.43, sy: 0.47, sx: 0.38, sz: -0.06, fh: 'highWing' },
    ],
  },
  /** The draw cut: low from behind the right hip, sinking into it, rising a little as it ends. */
  drawCut: {
    line: 'flat',
    lF: [0.18, 0.4], fy: [0.55, -0.6],
    keys: [
      { u: 0.6, by: -0.24, bz: -0.08, bx: -0.06, hip: -0.5, sy: -0.54, sx: 0.3 },
      { u: 1.0, h: [-0.14, -0.37, -0.16], a: [-156, -12], by: -0.22, bz: -0.06, bx: -0.05, hip: -0.42, sy: -0.48, sx: 0.26, fh: 'aimLo' },
      { u: 1.3, h: [0.0, -0.34, 0.26], a: [-104, -10] },
      { u: 1.5, h: [0.14, -0.3, 0.44], a: [-32, -5], by: -0.3, bz: 0.09, bx: 0.01, hip: 0.14, sy: 0.02, sx: 0.36, l: [0.24, -0.08, 0.14], lp: [0.45, -0.85, -0.3], ld: [60, 10], pn: [0, -1, 0], lk: 0 },
      { u: 1.75, h: [0.3, -0.25, 0.36], a: [36, 3] },
      { u: 2.0, h: [0.38, -0.19, 0.2], a: [96, 12], by: -0.25, bz: 0.12, bx: 0.05, hip: 0.4, sy: 0.42, sx: 0.28, fh: 'highWing', l: [0.34, 0.02, -0.18] },
      { u: 2.15, by: -0.23, bz: 0.13, bx: 0.06, hip: 0.5, sy: 0.54, sx: 0.3 },
      { u: 2.4, h: [0.36, -0.12, 0.1], a: [138, 22], by: -0.19, bz: 0.08, bx: 0.04, hip: 0.45, sy: 0.49, sx: 0.21, fh: 'highWing', l: [0.32, -0.02, -0.17] },
    ],
  },
  /** The rising slash: a skip in (combat.js `hop`), from behind the right knee up across his front
   *  to high left: the falling cut's other diagonal. */
  risingSlash: {
    line: 'left',
    fy: [0.3, -0.6],
    keys: [
      { u: 0.6, by: -0.31, bz: -0.08, bx: -0.06, hip: -0.44, sy: -0.5, sx: 0.42 },
      { u: 1.0, h: [-0.16, -0.36, -0.14], a: [-154, -34], by: -0.27, bz: -0.06, bx: -0.05, hip: -0.36, sy: -0.44, sx: 0.36, fh: 'chest' },
      { u: 1.25, h: [-0.01, -0.3, 0.26], a: [-102, -28] },
      { u: 1.5, h: [0.14, -0.12, 0.46], a: [-30, -6], by: -0.15, bz: 0.08, bx: 0.01, hip: 0.14, sy: 0.02, sx: 0.24, l: [0.16, -0.34, 0.06], lp: [0.6, -0.6, -0.4], ld: [100, -50], pn: [-1, 0, 0], lk: 0 },
      { u: 1.75, h: [0.3, 0.08, 0.38], a: [32, 22] },
      // (the hips end at −0.08-0.1, not −0.02-0.04: higher, the rear toe skated 10 cm a frame)
      { u: 2.0, h: [0.38, 0.2, 0.22], a: [72, 44], by: -0.1, bz: 0.11, bx: 0.05, hip: 0.34, sy: 0.38, sx: 0.02, sz: -0.05, fh: 'tail', l: [0.24, -0.42, -0.3] },
      { u: 2.15, by: -0.08, bz: 0.12, bx: 0.06, hip: 0.44, sy: 0.5, sx: -0.05 },
      { u: 2.4, h: [0.4, 0.26, 0.08], a: [124, 54], by: -0.08, bz: 0.08, bx: 0.04, hip: 0.41, sy: 0.45, sx: -0.03, fh: 'tail' },
    ],
  },

  // ---- hit 2: left to right ------------------------------------------------------------------
  /** The rising backhand: from the left hip up across his front to high on the right. */
  risingBackhand: {
    line: 'right',
    fy: [0.45, -0.6],
    keys: [
      { u: 0.6, by: -0.28, bz: -0.07, bx: -0.06, hip: 0.46, sy: 0.53, sx: 0.36, fh: 'wrist', l: [0.1, -0.33, 0.28] },
      { u: 1.0, h: [0.36, -0.37, 0.06], a: [148, -30], by: -0.25, bz: -0.06, bx: -0.05, hip: 0.38, sy: 0.47, sx: 0.32, fh: 'wrist', l: [0.1, -0.33, 0.28], lk: 0.85 },
      { u: 1.1, l: [0.2, -0.3, 0.22], lp: [0.5, -0.8, -0.2], ld: [60, -30], pn: [0, -1, 0], lk: 0.25 },
      { u: 1.25, h: [0.28, -0.3, 0.32], a: [98, -26] },
      { u: 1.5, h: [0.13, -0.14, 0.46], a: [30, -8], by: -0.15, bz: 0.08, bx: 0.01, hip: -0.06, sy: 0.08, sx: 0.22, l: [0.34, -0.3, 0], lp: [0.4, -0.6, -0.6], ld: [95, -30], pn: [0, -1, 0], lk: 0 },
      { u: 1.75, h: [-0.08, 0.06, 0.42], a: [-30, 18] },
      { u: 2.0, h: [-0.2, 0.18, 0.3], a: [-70, 40], by: -0.05, bz: 0.11, bx: 0.05, hip: -0.34, sy: -0.34, sx: 0.04, sz: 0.06, fh: 'wingLo', l: [0.42, -0.32, -0.16] },
      { u: 2.15, by: -0.03, bz: 0.12, bx: 0.06, hip: -0.45, sy: -0.47, sx: -0.02 },
      { u: 2.4, h: [-0.24, 0.24, 0.12], a: [-118, 52], by: -0.04, bz: 0.08, bx: 0.04, hip: -0.41, sy: -0.43, sx: -0.03, sz: 0.05, fh: 'wingLo' },
    ],
  },
  /** The flat backhand: at chest height, rising a little, the whole body pivoting round with it. */
  flatBackhand: {
    line: 'flat',
    lF: [0.2, 0.36], fy: [0.7, -0.55],
    keys: [
      { u: 0.6, by: -0.19, bz: -0.07, bx: -0.06, hip: 0.48, sy: 0.56, sx: 0.18, fh: 'wrist', l: [0.08, -0.12, 0.3] },
      { u: 1.0, h: [0.36, -0.1, 0.16], a: [148, 6], by: -0.17, bz: -0.06, bx: -0.05, hip: 0.4, sy: 0.5, sx: 0.16, fh: 'wrist', l: [0.08, -0.12, 0.3], lk: 0.85 },
      { u: 1.1, l: [0.22, -0.1, 0.22], lp: [0.3, -0.8, -0.4], ld: [70, 0], pn: [0, -1, 0], lk: 0.25 },
      { u: 1.25, h: [0.28, -0.1, 0.34], a: [100, 2] },
      { u: 1.5, h: [0.1, -0.08, 0.46], a: [32, 2], by: -0.21, bz: 0.08, bx: 0.01, hip: -0.06, sy: 0.04, sx: 0.22, l: [0.4, -0.08, 0.02], lp: [0.15, -0.65, -0.75], ld: [95, 5], pn: [0, -1, 0], lk: 0 },
      { u: 1.75, h: [-0.16, -0.05, 0.42], a: [-34, 6] },
      { u: 2.0, h: [-0.3, -0.02, 0.26], a: [-94, 12], by: -0.19, bz: 0.11, bx: 0.05, hip: -0.38, sy: -0.38, sx: 0.12, fh: 'wing', l: [0.45, -0.16, -0.13] },
      { u: 2.15, by: -0.2, bz: 0.12, bx: 0.06, hip: -0.49, sy: -0.5, sx: 0.14 },
      { u: 2.4, h: [-0.32, 0.0, 0.1], a: [-138, 16], by: -0.16, bz: 0.08, bx: 0.04, hip: -0.45, sy: -0.47, sx: 0.09, fh: 'wing' },
    ],
  },
  /** The falling backhand: lifted over the left shoulder, a diagonal across his chest down to the
   *  right hip. */
  fallingBackhand: {
    line: 'left',
    lF: [0.15, 0.48], rF: [-0.17, -0.46], fy: [0.15, -0.75], drag: 0.14,
    keys: [
      // (no rise before it, `by` at the coil's height: out of a long stance the rise and the weight
      // drawn back took the front foot out of reach, and it skated 15 cm back through the windup)
      { u: 0.6, by: -0.1, bz: -0.08, bx: -0.06, hip: 0.42, sy: 0.51, sx: -0.06, l: [0.18, -0.3, 0.08] },
      { u: 1.0, h: [0.32, 0.14, 0.1], a: [156, 44], by: -0.09, bz: -0.06, bx: -0.05, hip: 0.34, sy: 0.45, sx: 0.0, sz: -0.05, fh: 'chest', l: [-0.06, -0.2, 0.26], ld: [15, 55] },
      { u: 1.25, h: [0.24, 0.1, 0.32], a: [104, 34] },
      { u: 1.5, h: [0.1, -0.06, 0.46], a: [30, 12], by: -0.21, bz: 0.09, bx: 0.01, hip: -0.06, sy: 0.0, sx: 0.3, l: [0.22, -0.1, 0.12], lp: [0.4, -0.85, -0.3], ld: [60, 40], pn: [-0.4, -1, 0], lk: 0 },
      { u: 1.75, h: [-0.12, -0.24, 0.4], a: [-30, -16] },
      { u: 2.0, h: [-0.24, -0.34, 0.26], a: [-70, -34], by: -0.28, bz: 0.13, bx: 0.05, hip: -0.34, sy: -0.38, sx: 0.4, sz: 0.07, fh: 'highWing', l: [0.32, 0.04, -0.2] },
      { u: 2.15, by: -0.3, bz: 0.15, bx: 0.06, hip: -0.45, sy: -0.5, sx: 0.45 },
      { u: 2.4, h: [-0.26, -0.38, 0.08], a: [-124, -26], by: -0.25, bz: 0.1, bx: 0.04, hip: -0.41, sy: -0.45, sx: 0.36, sz: 0.06, fh: 'highWing' },
    ],
  },

  // ---- hit 3 ---------------------------------------------------------------------------------
  /** The whirl: he follows the backhand round to his right, a full turn (combat.js `spin`) with the
   *  sword arm thrown out and the free arm carried out by the turn; the blade dips through the turn,
   *  crosses his front late in it and carries on round to his right. */
  whirl: {
    line: 'flat',
    keys: [
      { u: 0.5, by: -0.2, sx: 0.2 },
      { u: 1.0, h: [-0.34, -0.05, 0.0], a: [-128, 12], by: -0.16, hip: -0.16, sy: -0.24, sx: 0.14, fh: 'chest', bx: -0.04 },
      { u: 1.5, h: [-0.4, -0.06, 0.14], a: [-100, 4], by: -0.2, hip: -0.1, sy: -0.12, sx: 0.22, fh: 'chest', l: [-0.06, -0.24, 0.24] },
      { u: 2.0, h: [-0.36, -0.1, 0.26], a: [-62, -6], by: -0.24, bz: 0.06, hip: -0.12, sy: -0.2, sx: 0.26, fh: 'wing', l: [0.45, -0.16, -0.1], bx: 0.05 },
      { u: 2.35, h: [-0.34, -0.18, 0.1], a: [-115, -16], by: -0.2, bz: 0.05, hip: -0.32, sy: -0.4, sx: 0.2, fh: 'wing' },
    ],
  },
  /** The rising whirl: the same turn out of a crouch, the blade spiralling up from the knee. */
  risingWhirl: {
    line: 'spiral',
    keys: [
      { u: 0.5, by: -0.31, sx: 0.36 },
      { u: 1.0, h: [-0.3, -0.3, 0.0], a: [-128, -32], by: -0.28, hip: -0.16, sy: -0.24, sx: 0.32, fh: 'chest', l: [-0.06, -0.3, 0.26], ld: [0, 40], bx: -0.04 },
      { u: 1.5, h: [-0.4, -0.14, 0.14], a: [-100, -5], by: -0.17, hip: -0.1, sy: -0.12, sx: 0.2, fh: 'chest', l: [-0.04, -0.3, 0.24], ld: [0, 40] },
      { u: 2.0, h: [-0.34, 0.1, 0.26], a: [-62, 30], by: -0.05, bz: 0.06, hip: -0.12, sy: -0.2, sx: 0.04, fh: 'wingLo', l: [0.42, -0.3, -0.12], bx: 0.05 },
      { u: 2.35, h: [-0.3, 0.2, 0.1], a: [-115, 48], by: -0.03, bz: 0.05, hip: -0.32, sy: -0.38, sx: -0.02, fh: 'wingLo' },
    ],
  },
  /** The low sweep: dropping from the backhand's finish into a crouch, the blade skimming the grass
   *  right to left and lifting as it ends, the free hand up for balance. */
  lowSweep: {
    line: 'low',
    lF: [0.2, 0.44], rF: [-0.19, -0.44], fy: [0.5, -0.85],
    keys: [
      { u: 0.6, by: -0.3, bz: -0.08, bx: -0.06, hip: -0.44, sy: -0.48, sx: 0.38 },
      { u: 1.0, h: [-0.22, -0.32, -0.16], a: [-150, -14], by: -0.35, bz: -0.06, hip: -0.36, sy: -0.42, sx: 0.42, fh: 'chest', l: [-0.04, -0.24, 0.28], bx: -0.05 },
      { u: 1.4, h: [-0.06, -0.36, 0.24], a: [-84, -13] },
      // (the blade crosses his front late in the cut, when the step in is nearly done: a low blade
      // reaches less far under a tall target, combat.js REACH)
      { u: 1.65, h: [0.13, -0.34, 0.45], a: [-8, -10], by: -0.37, bz: 0.08, hip: 0.1, sy: 0.05, sx: 0.5, l: [0.18, 0.12, 0.06], lp: [0.8, -0.5, 0.3], ld: [-5, 75], pn: [0.2, 0, 1], lk: 0, bx: 0.02 },
      { u: 1.85, h: [0.28, -0.35, 0.34], a: [52, -9] },
      { u: 2.0, h: [0.36, -0.32, 0.18], a: [98, -4], by: -0.36, bz: 0.1, hip: 0.36, sy: 0.4, sx: 0.44, fh: 'high', bx: 0.05 },
      { u: 2.15, by: -0.37, bz: 0.11, bx: 0.06, hip: 0.44, sy: 0.5, sx: 0.47 },
      { u: 2.4, h: [0.36, -0.26, 0.08], a: [138, 6], by: -0.31, bz: 0.08, hip: 0.41, sy: 0.46, sx: 0.39, fh: 'high', l: [0.26, 0.16, -0.08], bx: 0.04 },
    ],
  },

  // ---- hit 4: along the line ------------------------------------------------------------------
  // Both thrusts RISE: the point is driven up at 35-45°, at a tall foe's chest. (They were level. The
  // game camera looks down at 58° on a hero drawn leaned upright: a level blade pointed toward that
  // camera is drawn straight down the screen from his hand to the grass between his feet, as if he
  // had planted it in the ground. Session 26, owner: "the 4th poke on the sword combo is like
  // clipping through the ground".)
  /** The lunge: the hand drawn back to the ribs with the point already up, then one long line from
   *  the rear heel through the arm to the point, driven forward and up; the free hand drawn back to
   *  the hip as the sword arm drives out. */
  lunge: {
    line: 'point',
    rF: [-0.17, -0.5], fy: [0.1, -0.8], drag: 0.12,
    lF: [0.14, 0.58],
    keys: [
      { u: 0.6, by: -0.14, bz: -0.11, bx: -0.05, hip: -0.42, sy: -0.56, sx: 0.02 },
      { u: 1.0, h: [-0.03, -0.2, -0.08], a: [3, 20], by: -0.18, bz: -0.09, hip: -0.34, sy: -0.5, sx: 0.08, fh: 'aim', l: [0.02, -0.08, 0.36], ld: [-6, 12], bx: -0.04 },
      { u: 1.2, l: [0.08, -0.2, 0.28], lp: [0.45, -0.85, -0.2], ld: [30, -20], pn: [-0.5, -1, 0], lk: 0 },
      { u: 1.45, h: [0.08, -0.08, 0.26], a: [1, 28], by: -0.24, bz: 0.06, hip: -0.04, sy: -0.06, sx: 0.26, l: [0.2, -0.38, 0.04], lp: [0.6, -0.7, -0.3], ld: [100, -65], pn: [-1, 0, 0], lk: 0, bx: 0.0 },
      { u: 1.9, h: [0.15, 0.1, 0.48], a: [0, 35], by: -0.28, bz: 0.16, hip: 0.24, sy: 0.34, sx: 0.4, fh: 'tail', l: [0.24, -0.34, -0.26], ld: [170, -58], bx: 0.04 },
      { u: 2.1, by: -0.3, bz: 0.18, bx: 0.04, hip: 0.27, sy: 0.37, sx: 0.44 },
      { u: 2.45, h: [0.14, 0.08, 0.44], a: [0, 33], by: -0.25, bz: 0.12, hip: 0.22, sy: 0.3, sx: 0.37, fh: 'tail', bx: 0.03 },
    ],
  },
  /** The straight thrust (combo A's fourth hit; the owner, 2026-11-28: "the 4th light attack needs to be a straight
   *  thrust in all angles. right now besides the backview, it shows as a awkward thrust upwards"): the point drawn back
   *  level at the ribs, then driven straight out at the foe at shoulder height, the arm and the blade one line, barely
   *  above level (6°, not the rising thrust's 35-45°), the body behind it in a low lunge. Facing the game camera the
   *  blade alone turns up by up to `camLift` degrees (anim.js camLift), the arm level: a level point aimed at the camera
   *  is drawn straight down the screen past his feet (ADR-077); this one shorter, still forward. */
  straightThrust: {
    line: 'point', camLift: 14,
    rF: [-0.17, -0.5], fy: [0.1, -0.8], drag: 0.12,
    lF: [0.14, 0.58],
    keys: [
      { u: 0.7, by: -0.2, bz: -0.1, bx: -0.05, hip: -0.42, sy: -0.52, sx: 0.08 },
      { u: 1.0, h: [-0.05, -0.2, -0.1], a: [4, 7], by: -0.19, bz: -0.08, hip: -0.34, sy: -0.46, sx: 0.1, bx: -0.04 },
      { u: 1.45, h: [0.06, -0.1, 0.28], a: [2, 6], by: -0.2, bz: 0.06, hip: -0.04, sy: -0.06, sx: 0.18 },
      { u: 1.9, h: [0.12, -0.03, 0.5], a: [0, 6], by: -0.19, bz: 0.15, hip: 0.24, sy: 0.32, sx: 0.2, bx: 0.04 },
      { u: 2.1, by: -0.2, bz: 0.16, bx: 0.04, hip: 0.27, sy: 0.35, sx: 0.22 },
      { u: 2.45, h: [0.11, -0.05, 0.46], a: [0, 6], by: -0.18, bz: 0.11, hip: 0.22, sy: 0.3, sx: 0.18, bx: 0.03 },
    ],
  },
  /** The straight thrust with the arm out as it lands (`?atkThrust=a`, lightStep.js; the owner, 2026-11-29, of hit 4:
   *  "right arm doesnt look like a thrust motion", and ticked it again in the hand and sword review). Measured on the
   *  clip above against a foe in reach: the long blade touches as the active window opens, with the hand still at the
   *  ribs (elbow 40 degrees, the hand 8 cm before the shoulder), the hit's freeze holds that folded arm, and the arm
   *  only straightens in the recovery. Here the draw back and the drive are in the windup, so the window opens on the
   *  straight arm and he pushes on through it. Same poses, earlier. */
  straightThrustB: {
    line: 'point', camLift: 14,
    rF: [-0.17, -0.5], fy: [0.1, -0.8], drag: 0.12,
    lF: [0.14, 0.58],
    keys: [
      { u: 0.4, by: -0.2, bz: -0.1, bx: -0.05, hip: -0.42, sy: -0.52, sx: 0.08 },
      { u: 0.55, h: [-0.05, -0.2, -0.1], a: [4, 7], by: -0.19, bz: -0.08, hip: -0.34, sy: -0.46, sx: 0.1, bx: -0.04 },
      { u: 0.82, h: [0.06, -0.1, 0.28], a: [2, 6], by: -0.2, bz: 0.06, hip: -0.04, sy: -0.06, sx: 0.18 },
      { u: 1.05, h: [0.12, -0.03, 0.5], a: [0, 6], by: -0.19, bz: 0.15, hip: 0.24, sy: 0.32, sx: 0.2, bx: 0.04 },
      { u: 1.9, h: [0.12, -0.03, 0.52], a: [0, 6], by: -0.19, bz: 0.17, hip: 0.27, sy: 0.35, sx: 0.21, bx: 0.04 },
      { u: 2.1, by: -0.2, bz: 0.16, bx: 0.04, hip: 0.27, sy: 0.35, sx: 0.22 },
      { u: 2.45, h: [0.11, -0.05, 0.46], a: [0, 6], by: -0.18, bz: 0.11, hip: 0.22, sy: 0.3, sx: 0.18, bx: 0.03 },
    ],
  },
  /** The rising thrust: out of a crouch, the whole body rising behind the point as it drives up
   *  steeply into the target. */
  risingThrust: {
    line: 'point',
    rF: [-0.17, -0.5], fy: [0.1, -0.8], drag: 0.12,
    lF: [0.14, 0.58],
    keys: [
      { u: 0.5, l: [0.2, -0.24, 0.1], lp: [0.7, -0.5, -0.4], ld: [40, -30], pn: [0, -1, 0], lk: 0 },
      // (at u 0.7, not 0.6: out of the low sweep's finish on the far side the hips have 0.83 rad to
      // turn back through before it, and at 0.6 they whipped round 15° a frame)
      { u: 0.7, by: -0.36, bz: -0.1, bx: -0.05, hip: -0.42, sy: -0.52, sx: 0.36 },
      { u: 1.0, h: [-0.04, -0.34, -0.06], a: [4, 24], by: -0.33, bz: -0.08, hip: -0.34, sy: -0.46, sx: 0.3, l: [0.06, -0.42, 0.14], lp: [0.6, -0.3, -0.7], ld: [0, -20], pn: [0, -1, 0], lk: 0, bx: -0.04 },
      { u: 1.45, h: [0.07, -0.14, 0.26], a: [2, 34], by: -0.22, bz: 0.06, hip: -0.04, sy: -0.06, sx: 0.24, l: [0, -0.24, 0.32], lp: [0.4, -0.9, -0.1], ld: [0, 10], pn: [-0.6, -0.8, 0], lk: 0 },
      // (it rises to −0.15, not −0.07: standing up over its 1 m bow put the rear foot out of reach,
      // and its toe skated 14-23 cm in two frames)
      { u: 1.9, h: [0.14, 0.18, 0.46], a: [0, 45], by: -0.15, bz: 0.15, hip: 0.24, sy: 0.32, sx: 0.12, fh: 'aim', l: [-0.02, -0.06, 0.42], ld: [-8, 30], pn: [-1, -0.3, 0], bx: 0.04 },
      { u: 2.1, by: -0.17, bz: 0.16, bx: 0.04, hip: 0.27, sy: 0.36, sx: 0.08 },
      { u: 2.45, h: [0.13, 0.14, 0.42], a: [0, 42], by: -0.15, bz: 0.11, hip: 0.22, sy: 0.3, sx: 0.12, fh: 'aim', l: [0, -0.08, 0.4], ld: [-8, 28], pn: [-1, -0.3, 0], bx: 0.03 },
    ],
  },

  // ---- hit 5: the finisher ---------------------------------------------------------------------
  /** The slam (combat.js LIGHT[4], kind 'slam'), both hands on the grip. The windup is its own
   *  anticipation: he GATHERS (dips and coils right, the hands drawing the blade down-back past the
   *  right hip), then rises off the ground (combat.js `hop`) as the blade sweeps up his right side,
   *  where the camera behind him sees it, and cocks back over the right shoulder. The blow is one
   *  diagonal from there down across his front into the ground ahead and a little left, the hands
   *  leading and the steel whipping over after them; he lands folded over the planted blade and holds
   *  it (the shards burst at the point: player.js).
   *  (Until Session 26 the slam was its own code: the blade went over the top of his head in an
   *  upright plane leaned 24°, and the hands covered half a metre in one frame of the blow.) */
  slam: {
    line: 'down',
    home: 0.385,
    step: [0.45, 1.5],
    drag: 0.25,
    keys: [
      { u: 0.3, h: [-0.15, -0.33, -0.02], a: [-140, -20], two: 1, lp: [0.7, -0.6, 0.3], by: -0.2, hip: -0.2, sy: -0.34, sx: 0.32, sz: 0.06, hx: 0.12, hy: 0.38, hs: 0 },
      { u: 0.7, h: [-0.06, 0.1, 0.2], a: [-102, 67], two: 1, by: -0.05, hip: -0.24, sy: -0.3, sx: -0.06, sz: 0.04, hx: -0.16, hy: 0.3, hs: 0 },
      { u: 1.0, h: [-0.06, 0.22, 0.16], a: [-146, 46], two: 1, by: -0.03, bz: -0.06, hip: -0.3, sy: -0.42, sx: -0.14, sz: 0.05, hx: -0.2, hy: 0.5, hs: 0 },
      { u: 1.25, h: [0.06, 0.22, 0.3], a: [-104, 42] },
      { u: 1.5, h: [0.13, 0.1, 0.45], a: [-34, 22], two: 1, by: -0.14, bz: 0.05, hip: 0.04, sy: 0.0, sx: 0.28, sz: 0.0, hx: 0.0, hy: 0.0, hs: 0 },
      { u: 1.75, h: [0.19, -0.16, 0.46], a: [8, -18] },
      { u: 2.0, h: [0.2, -0.36, 0.36], a: [16, -48], two: 1, by: -0.34, bz: 0.12, hip: 0.22, sy: 0.26, sx: 0.62, sz: -0.05, hx: 0.1, hy: -0.3, hs: 0 },
      { u: 2.2, h: [0.2, -0.38, 0.35], a: [16, -50], two: 1, by: -0.38, bz: 0.12, hip: 0.22, sy: 0.26, sx: 0.68, sz: -0.05, hx: 0.26, hy: -0.3, hs: 0 },
      { u: 2.55, h: [0.2, -0.38, 0.35], a: [16, -50], two: 1, by: -0.36, bz: 0.12, hip: 0.22, sy: 0.26, sx: 0.66, sz: -0.05, hx: 0.2, hy: -0.3, hs: 0 },
    ],
  },

  // ---- the charged attack ----------------------------------------------------------------------
  /** The dashing cleave (combat.js CLEAVE), both hands on the grip: he leaves the charge's coil
   *  leaning into the dash with the blade still up beside his head, winding back over the shoulder,
   *  and as the dash dies out the whole body unwinds: one diagonal from high right across his chest
   *  to past the left hip, sinking into a long low lunge. The off hand lets go as the blade sweeps
   *  on behind him and snaps into sword fingers pointing at the foe, and he holds that finish. */
  cleave: {
    line: 'right',
    home: 0.385,
    lead: [0.033, 0], // (a chest lead put his head 2.1-2.2 cm into the upright blade: HEROLOOK)
    fold: 0, // (the bite's chest fold and head nod put his head 2.5 cm into it at a close contact)
    keys: [
      // (Session 30: the coil's blade and the wind back over the shoulder passed 10-14 cm from the head's
      // axis, inside the hood: the hands stay out to his right and the blade winds back OUT over the
      // shoulder, not in beside the ear)
      { u: 0.9, h: [-0.1, -0.08, 0.3], a: [-84, 74], two: 1, lp: [0.7, -0.6, 0.3], by: -0.26, bz: 0.05, hip: -0.34, sy: -0.5, sx: 0.34, hs: 0 },
      // (u 1.3, not 1.4: the hand has four frames to come across to the cut's first key; at 1.4 it went
      // 21 cm out and 11 cm back in one frame, a hitch in the release)
      { u: 1.3, h: [-0.17, 0.02, 0.22], a: [-122, 50], two: 1, by: -0.23, bz: 0.06, hip: -0.32, sy: -0.52, sx: 0.38, hs: 0 },
      { u: 1.55, h: [0.05, 0.1, 0.28], a: [-110, 40] },
      { u: 1.7, h: [0.14, -0.03, 0.44], a: [-38, 16], by: -0.26, hip: 0.1, sy: 0.0, sx: 0.4 },
      { u: 1.86, h: [0.24, -0.24, 0.4], a: [28, -18] },
      { u: 2.0, h: [0.3, -0.36, 0.3], a: [68, -36], two: 1, by: -0.32, bz: 0.08, hip: 0.36, sy: 0.4, sx: 0.5, hs: 0 },
      { u: 2.25, h: [0.36, -0.4, 0.12], a: [125, -28], two: 0, by: -0.34, hip: 0.42, sy: 0.5, sx: 0.46, hs: 1, fh: 'aim', l: [0.02, -0.1, 0.42], ld: [-4, 6] },
      { u: 2.6, h: [0.36, -0.4, 0.12], a: [128, -26], two: 0, by: -0.33, hip: 0.42, sy: 0.5, sx: 0.44, hs: 1, fh: 'aim', l: [0.02, -0.1, 0.42], ld: [-4, 6] },
    ],
  },

  // ---- the heavy branches (combat.js HEAVY; ADR-115) -------------------------------------------
  // Two-handed, slower to gather, and each holds its finish (`home` 0.385, like the slam and the
  // cleave): the commitment a heavy is, readable from the camera behind him. Each starts on the side
  // the light before it leaves the blade.
  /** Piercing Gale (HEAVY[0]): both hands draw the grip back to the right ribs, the point level; the dash (combat.js
   *  `dash`) carries him in as the arms drive the point straight out at the foe. (The owner, 2026-11-29: "the heavy quick
   *  charge thrust attack doesn't look like a thrust in the other angles ... its awkardly stabbing the sky at an angle":
   *  it drove forward AND up, 30-36° at reach; now level as combo A's straight thrust, 6°, and facing the camera the
   *  blade alone turns up `camLift` degrees, anim.js camLift. The old line: [-0.24 / 22°, -0.1 / 30°, 0.08 / 36°].) */
  heavyThrust: {
    line: 'point', camLift: 14,
    home: 0.385,
    // anim.js: the rear foot steps through to its place in the stance (fractions of the recovery), then the front one
    // draws back (the owner, 2026-12-02: the leg hung in the air after the attack; then, squeezed into 0.08 s, "the right
    // leg teleports to the ending pose")
    rearHome: { rear: [0.08, 0.58], lift: 0.11, front: [0.48, 1], frontLift: 0.06 },
    rF: [-0.17, -0.52], fy: [0.1, -0.8], drag: 0.12,
    lF: [0.14, 0.6],
    keys: [
      { u: 0.6, by: -0.2, bz: -0.12, bx: -0.05, hip: -0.5, sy: -0.62, sx: 0.12 },
      { u: 1.0, h: [-0.04, -0.2, -0.1], a: [4, 7], two: 1, lp: [0.7, -0.6, 0.3], by: -0.24, bz: -0.1, hip: -0.42, sy: -0.56, sx: 0.16, bx: -0.04, hs: 0 },
      { u: 1.45, h: [0.07, -0.1, 0.28], a: [2, 6], two: 1, by: -0.26, bz: 0.06, hip: -0.06, sy: -0.08, sx: 0.3, bx: 0.0 },
      { u: 1.9, h: [0.13, -0.03, 0.5], a: [0, 6], two: 1, by: -0.3, bz: 0.18, hip: 0.2, sy: 0.3, sx: 0.44, bx: 0.04 },
      { u: 2.1, by: -0.32, bz: 0.2, bx: 0.04, hip: 0.24, sy: 0.34, sx: 0.48 },
      { u: 2.55, h: [0.13, -0.05, 0.46], a: [0, 6], two: 1, by: -0.28, bz: 0.14, hip: 0.2, sy: 0.28, sx: 0.42, bx: 0.03 },
    ],
  },
  /** Piercing Gale with the off hand taking the grip in front of him before the draw back (`?heavyGrip=a`, the default since
   *  the owner picked it 2026-12-05; heavyEntry.js):
   *  heavyThrust's keys, and at u 0.65 both hands meet on the grip before his belly, the point still at the foe. */
  heavyThrustGrip: null,
  /** Rising Crescent (HEAVY[1], after the first light, which leaves the blade low on his left): both
   *  hands sink to the left hip and the blade rises across his front to high on his right. */
  heavyRise: {
    line: 'right',
    home: 0.385,
    fy: [0.45, -0.6],
    keys: [
      { u: 0.6, by: -0.34, bz: -0.08, bx: -0.06, hip: 0.52, sy: 0.6, sx: 0.42 },
      { u: 1.0, h: [0.34, -0.4, 0.04], a: [150, -34], two: 1, lp: [0.7, -0.6, 0.3], by: -0.32, bz: -0.07, bx: -0.05, hip: 0.44, sy: 0.54, sx: 0.4, hs: 0 },
      { u: 1.25, h: [0.28, -0.32, 0.3], a: [100, -28] },
      { u: 1.5, h: [0.12, -0.14, 0.46], a: [30, -6], two: 1, by: -0.18, bz: 0.08, bx: 0.01, hip: -0.06, sy: 0.06, sx: 0.24 },
      { u: 1.75, h: [-0.08, 0.08, 0.42], a: [-32, 20] },
      { u: 2.0, h: [-0.16, 0.18, 0.3], a: [-70, 40], two: 1, by: -0.07, bz: 0.12, bx: 0.05, hip: -0.36, sy: -0.36, sx: 0.04, sz: 0.06 },
      { u: 2.15, by: -0.06, bz: 0.13, bx: 0.06, hip: -0.48, sy: -0.5, sx: 0.0 },
      { u: 2.55, h: [-0.18, 0.22, 0.16], a: [-112, 44], two: 1, by: -0.07, bz: 0.09, bx: 0.04, hip: -0.43, sy: -0.45, sx: 0.02, sz: 0.05 },
    ],
  },
  /** Whirling Tempest (HEAVY[2], after the backhand, which leaves the blade high on his right): one
   *  full turn to his right (combat.js `spin`) with both hands on the grip and the blade level, out
   *  past his reach: it sweeps all round him and crosses his front late in the turn. */
  heavySpin: {
    line: 'flat',
    home: 0.385,
    // (the owner, 2026-11-29: "something about the spin looks really unnatural ... make it not look like hes breaking his
    // back": the chest folded 14 - 18° forward on the hips (sx 0.2 - 0.32) over a 0.22 - 0.3 m crouch while twisted up to
    // 24° on them (sy -0.42) and leaning into the turn: hunched, wrung and tipped at once. The turn is driven from the hips
    // now, the back near upright (sx 0.06 - 0.1), the twist a third smaller and the crouch shallower; was
    // by -0.24 / -0.22 / -0.26 / -0.3 / -0.26, sy -0.3 / -0.16 / -0.22 / -0.42, sx 0.24 / 0.2 / 0.26 / 0.32 / 0.26)
    keys: [
      { u: 0.5, by: -0.17, sx: 0.08 },
      { u: 1.0, h: [-0.22, -0.04, 0.14], a: [-124, 8], two: 1, lp: [0.7, -0.6, 0.3], by: -0.16, hip: -0.26, sy: -0.18, sx: 0.07, bx: -0.04, hs: 0 },
      { u: 1.5, h: [-0.18, -0.06, 0.28], a: [-96, 2], two: 1, by: -0.18, hip: -0.16, sy: -0.1, sx: 0.08 },
      { u: 2.0, h: [-0.12, -0.1, 0.38], a: [-60, -6], two: 1, by: -0.2, bz: 0.04, hip: -0.18, sy: -0.13, sx: 0.1, bx: 0.04 },
      { u: 2.45, h: [-0.2, -0.16, 0.22], a: [-112, -14], two: 1, by: -0.18, bz: 0.03, hip: -0.4, sy: -0.26, sx: 0.08 },
    ],
  },
  /** Horizon Cleave (HEAVY[2], after the backhand, which leaves the blade high on his right; the owner, 2026-11-29, of
   *  Whirling Tempest's turn: "lets just replace this attack with some different slash attack"): both hands wind the
   *  blade back level behind his right hip, the hips drive it across his front at chest height, the arms long at the
   *  middle of it, a step in under it, and he finishes wrapped to his left with the blade level behind his left hip. The
   *  back stays near upright (the turn is the hips'); the heavy branches' other cuts are diagonals, a thrust and a slam.
   *  (Whirling Tempest's turn, heavySpin, stays for the deathblow's spinning finish.) */
  heavySweep: {
    line: 'flat',
    home: 0.385,
    keys: [
      { u: 0.6, by: -0.16, bz: -0.05, bx: -0.04, hip: -0.5, sy: -0.32, sx: 0.06 },
      { u: 1.0, h: [-0.3, -0.06, 0.04], a: [-138, 4], two: 1, lp: [0.7, -0.6, 0.3], by: -0.18, bz: -0.05, bx: -0.04, hip: -0.52, sy: -0.32, sx: 0.06, hs: 0 },
      { u: 1.3, h: [-0.22, -0.05, 0.3], a: [-72, 2] },
      { u: 1.55, h: [0.0, -0.04, 0.48], a: [0, 0], two: 1, by: -0.21, bz: 0.08, bx: 0.0, hip: 0.0, sy: 0.0, sx: 0.09 },
      { u: 1.8, h: [0.2, -0.05, 0.36], a: [72, -2] },
      { u: 2.0, h: [0.3, -0.07, 0.12], a: [132, -4], two: 1, by: -0.2, bz: 0.08, bx: 0.04, hip: 0.5, sy: 0.3, sx: 0.07 },
      { u: 2.15, by: -0.19, bz: 0.08, bx: 0.05, hip: 0.54, sy: 0.32, sx: 0.06 },
      { u: 2.55, h: [0.28, -0.08, 0.1], a: [136, -5], two: 1, by: -0.18, bz: 0.06, bx: 0.04, hip: 0.5, sy: 0.3, sx: 0.06 },
    ],
  },
  /** Mountain Splitter (HEAVY[3], after the third light): both hands carry the blade over the LEFT
   *  shoulder (the slam's comes from over the right) and he steps through one falling diagonal across
   *  his chest to the right hip, sinking deep, and holds the finish. Its posture crushes a guard. */
  heavyCrush: {
    line: 'left',
    home: 0.385,
    step: [0.45, 1.5],
    drag: 0.2,
    lF: [0.15, 0.5], rF: [-0.17, -0.46], fy: [0.15, -0.75],
    keys: [
      { u: 0.4, h: [0.22, -0.2, 0.16], a: [120, 10], two: 1, lp: [0.7, -0.6, 0.3], by: -0.16, bz: -0.06, hip: 0.3, sy: 0.38, sx: 0.12, hs: 0 },
      { u: 0.75, by: -0.07, bz: -0.09, bx: -0.06, hip: 0.5, sy: 0.6, sx: -0.06 },
      { u: 1.0, h: [0.28, 0.18, 0.1], a: [156, 44], two: 1, by: -0.08, bz: -0.07, bx: -0.05, hip: 0.42, sy: 0.54, sx: -0.02, sz: -0.05 },
      { u: 1.25, h: [0.22, 0.12, 0.32], a: [104, 34] },
      { u: 1.5, h: [0.1, -0.06, 0.46], a: [30, 10], two: 1, by: -0.24, bz: 0.1, bx: 0.01, hip: -0.06, sy: 0.0, sx: 0.36 },
      { u: 1.75, h: [-0.08, -0.26, 0.42], a: [-30, -20] },
      { u: 2.0, h: [-0.16, -0.38, 0.3], a: [-66, -40], two: 1, by: -0.34, bz: 0.15, bx: 0.05, hip: -0.36, sy: -0.4, sx: 0.5, sz: 0.07 },
      { u: 2.15, by: -0.36, bz: 0.16, bx: 0.06, hip: -0.46, sy: -0.52, sx: 0.54 },
      { u: 2.55, h: [-0.18, -0.4, 0.26], a: [-70, -42], two: 1, by: -0.34, bz: 0.13, bx: 0.05, hip: -0.42, sy: -0.48, sx: 0.5, sz: 0.06 },
    ],
  },

  // ---- the deathblow's iai (?dbMoves=iai | mix, deathblow.js IAI; ADR-deathblow-moves) ------------------------------
  // (the owner, 2026-12-06: "completely new cool epic weight impactful new hits" instead of the light combo's clips;
  // of the sets tried (heavy, the air juggle, brutal close combat) the iai is the one kept)
  /** Iai: the draw (after the owner's reference clip and two pictures; approved in round 10, 2026-12-06). The set: a
   *  crouch, the hips turned to his left (hip 0.3, the chest 0.22 more on them) so the right arm reaches across, the
   *  sword sheathed at his left waist: the hilt beside the waist (not before the belly), the blade lying back from it
   *  nearly level (2° down) with its flat toward his body, so the game camera sees only its thin top (`f`; round 8, the
   *  owner: "the handle of the sword should be next to gcd's left waist, not above it ... the player back camera
   *  needs to show the top thin view"); both hands on the hilt, the left below the right (`two`, round 10: a fist on
   *  the blade, holding the scabbard we do not draw, read as the blade clipping through it), the left elbow back and
   *  out, the right elbow low before him. The draw is measured clear of his body and his left hand (a probe every
   *  3 ms). At u 1 he has zipped through him; the draw is one flat cut out across his front, and it ends with the
   *  sword arm straight out to his side, a little behind the shoulder line at its height, the blade rising out of the
   *  fist up and away (the owner's picture: "the right hand needs to extend a back more"; round 5's arm was raised
   *  over his shoulder, the blade near upright), and the free hand tucked in at his chest (round 5's: "near the chest
   *  side tucked in like the video"); he HOLDS it (the stillness, every cut, then home). (`h` from the right
   *  shoulder, `l` from the left, both in the chest's frame; `a` round the body.) */
  dbIaiDraw: {
    line: 'flat',
    home: 0.85,
    ownHand: true, // (both hands on the hilt, then the free hand at his chest: keyed, not offHand.js's look)
    keys: [
      { u: 0.4, h: [0.34, -0.4, 0.06], rp: [0.15, -0.45, 0.88], a: [168, -2], f: [1, 0, 0], two: 1, offAt: 0, lp: [0.45, -0.1, -0.9], lk: 0, hs: 0, by: -0.2, hip: 0.24, sy: 0.18, sx: 0.25 },
      { u: 1.0, h: [0.35, -0.42, 0.04], rp: [0.15, -0.45, 0.88], a: [168, -2], f: [1, 0, 0], two: 1, offAt: 0, lp: [0.45, -0.1, -0.9], lk: 0, hs: 0, by: -0.3, bz: -0.04, hip: 0.3, sy: 0.22, sx: 0.35, hx: 0.0, hy: 0.0 },
      { u: 1.4, h: [0.06, -0.24, 0.5], a: [8, -4], two: 0, offAt: 0, lk: 0, l: [0.03, -0.39, -0.12], ld: [160, -30], pn: [1, 0, 0], hs: 0, by: -0.3, hip: 0.05, sy: 0.05, sx: 0.22 },
      { u: 1.8, h: [-0.4, -0.08, 0.36], a: [-70, 10], fh: 'chest', by: -0.28, bz: 0.04, hip: -0.3, sy: -0.32, sx: 0.12 },
      { u: 2.0, h: [-0.53, -0.04, 0.08], a: [-114, 26], f: [0, 1, 0], fh: 'chest', by: -0.26, bz: 0.04, hip: -0.36, sy: -0.4, sx: 0.04 },
      { u: 2.15, h: [-0.53, -0.05, 0.06], a: [-118, 28], by: -0.25 },
      { u: 2.85, h: [-0.53, -0.05, 0.06], a: [-118, 28], f: [0, 1, 0], fh: 'chest', by: -0.24, bz: 0.04, hip: -0.36, sy: -0.4, sx: 0.04 },
    ],
  },

  // ---- out of a sprint / a roll ----------------------------------------------------------------
  /** The sprint slash: on the run, from behind the right knee up across his front to high left. */
  sprintSlash: {
    line: 'left',
    keys: [
      { u: 1.0, h: [-0.16, -0.37, -0.18], a: [-156, -38], by: -0.22, hip: -0.32, sy: -0.42, sx: 0.42, fh: 'tail', l: [0.2, -0.36, -0.2] },
      { u: 1.3, h: [-0.01, -0.3, 0.26], a: [-104, -30] },
      { u: 1.5, h: [0.14, -0.12, 0.47], a: [-30, -4], by: -0.16, bz: 0.05, hip: 0.1, sy: 0.0, sx: 0.25, fh: 'tail', l: [0.22, -0.42, -0.22] },
      { u: 1.75, h: [0.3, 0.08, 0.38], a: [32, 24] },
      { u: 2.0, h: [0.4, 0.2, 0.2], a: [74, 46], by: -0.05, bz: 0.05, hip: 0.3, sy: 0.34, sx: 0.02, fh: 'tail', l: [0.24, -0.44, -0.3] },
      { u: 2.12, by: -0.02, hip: 0.37, sy: 0.43, sx: -0.06 },
      { u: 2.35, h: [0.4, 0.26, 0.06], a: [126, 56], by: -0.03, hip: 0.34, sy: 0.4, sx: -0.04, fh: 'tail' },
    ],
  },
  /** The roll cut: out of the roll's crouch, low from the right and rising past the left shoulder. */
  rollCut: {
    line: 'left',
    keys: [
      { u: 0.6, by: -0.38, bz: -0.06, bx: -0.05, hip: -0.46, sy: -0.5, sx: 0.48 },
      { u: 1.0, h: [-0.14, -0.37, -0.14], a: [-152, -14], by: -0.36, hip: -0.38, sy: -0.44, sx: 0.45, fh: 'aimLo', l: [0.06, -0.3, 0.34], bx: -0.04 },
      { u: 1.3, h: [-0.01, -0.34, 0.25], a: [-104, -12] },
      { u: 1.5, h: [0.14, -0.28, 0.44], a: [-30, -6], by: -0.3, bz: 0.08, hip: 0.1, sy: 0.02, sx: 0.4, l: [0.18, -0.38, 0.04], lp: [0.6, -0.6, -0.4], ld: [100, -50], pn: [-1, 0, 0], lk: 0 },
      { u: 1.75, h: [0.3, -0.16, 0.36], a: [34, 8] },
      // (the hips end at −0.16-0.22, not −0.12-0.17: higher, the rear toe skated 14 cm after the body)
      { u: 2.0, h: [0.38, -0.05, 0.2], a: [82, 26], by: -0.22, bz: 0.1, hip: 0.34, sy: 0.38, sx: 0.2, fh: 'tail', l: [0.24, -0.42, -0.28], bx: 0.05 },
      { u: 2.15, by: -0.18, bz: 0.1, bx: 0.06, hip: 0.42, sy: 0.5, sx: 0.12 },
      { u: 2.4, h: [0.38, 0.05, 0.08], a: [130, 40], by: -0.16, hip: 0.39, sy: 0.45, sx: 0.14, fh: 'tail' },
    ],
  },
};

// THE LEFT HAND HOLDS THROUGH THE CLEAVE (`?cleaveHold=0` before; ADR-cleave-hold). The owner, 2026-12-07: "the left hand also
// needs to stay holding the sword until the heavy swing animation is over before it lets go". The cleave let go at u 2.25
// (two 0) and snapped the free hand into sword fingers at the foe: measured, the left hand was 40 cm off the grip from 0.4 s
// into the swing. Here the finish keys keep both hands on the grip (two 1, the free hand's own look off); it lets go only as
// the attack blends back to the stand.
SWINGS.cleaveHold = {
  ...SWINGS.cleave,
  keys: SWINGS.cleave.keys.map(({ fh, l, ld, ...k }) => (k.u >= 2.25 ? { ...k, two: 1, hs: 0 } : { ...k, ...(fh ? { fh } : {}), ...(l ? { l } : {}), ...(ld ? { ld } : {}) })),
};

// (heavyThrustGrip: heavyThrust and one more key, built from it so the two never drift apart)
SWINGS.heavyThrustGrip = {
  ...SWINGS.heavyThrust,
  keys: [...SWINGS.heavyThrust.keys, { u: 0.65, h: [-0.02, -0.36, 0.22], a: [6, 4], two: 1, lp: [0.7, -0.6, 0.3], hs: 0 }],
};

// (fallingBackhandRest: the phantom steps' finisher, deathblow.js. The owner, 2026-12-07: "have the left hand down in
// neutral position after it ends not lifted up". Every one-handed cut wears the combo's free-hand look (offHand.js:
// combo A's fist up beside the chest), and it lingers there 0.35 s after the attack before easing down: the hand stood
// up for ~0.7 s after the kill. This clip keys its own free hand (`ownHand`, as the iai's draw does): the backhand's
// gestures through the cut, then down to the stand's rest as it follows through, so it is already down as he stands.
// The body's keys are the backhand's own)
SWINGS.fallingBackhandRest = {
  ...SWINGS.fallingBackhand,
  ownHand: true,
  keys: SWINGS.fallingBackhand.keys.map(({ l, ...k }) => (k.u >= 2 ? { ...k, fh: 'rest' } : l ? { ...k, l } : k)),
};

// (dbIaiDrawA/B/C: the iai's held finish with the blade raised, `?iaiEnd=a|b|c`, deathblow.js. The owner, 2026-12-07: "his
// angle of the sword looks like it needs to be a higher angle for a natural sheathe ending pose". The cut (u 2.0, 26°
// up) is the draw's own; from the follow-through on (u 2.15, the hold) the blade lifts to 40° / 55° / 70° up, its
// bearing out to his right side and back kept, the hand where it was)
for (const [id, el] of [['A', 40], ['B', 55], ['C', 70]]) {
  SWINGS['dbIaiDraw' + id] = { ...SWINGS.dbIaiDraw, keys: SWINGS.dbIaiDraw.keys.map((k) => (k.u > 2.1 && Array.isArray(k.a) ? { ...k, a: [k.a[0], el] } : k)) };
}

// (dbIaiDrawW: the iai ended as Lu Wusheng ends his draw, `?iaiEnd=w`, deathblow.js. The owner, 2026-12-08: "wusheng has a
// good sheath unsheathe attack, especially on how it ends". His One Breath (sheathed/moves.js CUT_END, resheatheKeys):
// the follow-through held dead still, low in the lunge, the blade out level at full reach, the free hand at the left
// hip; then a short flick down and aside, the blade brought round his front to the left hip, slid home slowly, and up.
// The hero has no scabbard: the blade slides home along the iai's own sheathe line (the set's: the hilt beside the left
// waist, the blade lying back, round 8) and goes in his green flame there (`stow`, anim.js: the put-away's fade, idles.js
// STOW; the owner: "the sword fades out in its own green flame at his left hip"). The draw and the cut are the iai's own
// (to u 1.8); deathblow.js runs the hold through the cuts and starts the sheathe at u 2.6 after the last one)
{
  const D = SWINGS.dbIaiDraw.keys, HOLD = { h: [-0.58, -0.1, 0.1], a: [-108, 6], f: [0, 1, 0], fh: 'rest', by: -0.34, bz: 0.08, hip: -0.38, sy: -0.42, sx: 0.14 };
  SWINGS.dbIaiDrawW = {
    ...SWINGS.dbIaiDraw,
    home: 0.95,
    // (u on the recovery's own clock, swingPhase: the last cut jumps it to u 2.69; then ~0.1 s a 0.01, faster first)
    stow: [2.84, 2.93], // (u: the blade goes into the flame as it slides home)
    keys: [
      ...D.filter((k) => k.u < 2),
      { u: 2.0, ...HOLD, by: -0.32 },
      { u: 2.15, ...HOLD },
      { u: 2.71, ...HOLD, by: -0.35 },
      // the flick (chiburi): the blade snaps down and out at his right, the hand drops and comes a little forward
      { u: 2.74, h: [-0.5, -0.24, 0.2], a: [-96, -42], f: [0, 1, 0], fh: 'rest', by: -0.36, bz: 0.08, hip: -0.36, sy: -0.4, sx: 0.16 },
      { u: 2.76, h: [-0.48, -0.26, 0.22], a: [-94, -44], f: [0, 1, 0], by: -0.36 },
      // round his front, low (the short way to the left hip: never behind him)
      { u: 2.785, h: [0.06, -0.36, 0.34], a: [30, -24], f: [1, 0, 0], by: -0.33, hip: -0.05, sy: -0.05, sx: 0.16 },
      // the hilt at the left waist, the blade lying back along the sheathe line (the set's)
      { u: 2.81, h: [0.32, -0.4, 0.08], rp: [0.15, -0.45, 0.88], a: [166, -4], f: [1, 0, 0], fh: 'rest', by: -0.3, hip: 0.22, sy: 0.16, sx: 0.2 },
      // slid home slowly: the hilt goes back along the blade's line, into the flame
      { u: 2.93, h: [0.33, -0.41, -0.04], rp: [0.15, -0.45, 0.88], a: [166, -4], f: [1, 0, 0], by: -0.26, hip: 0.2, sy: 0.14, sx: 0.16 },
      // and up
      { u: 3.0, h: [0.3, -0.42, -0.02], a: [166, -4], f: [1, 0, 0], fh: 'rest', by: -0.14, hip: 0.1, sy: 0.06, sx: 0.08 },
    ],
  };
}

// (dbIaiDrawWS: the iai posed as Lu Wusheng draws, `?iaiPose=ws`, deathblow.js IAI_POSE. The owner, 2026-12-08: "the iai
// attack and ending pose/animation still looks really off from gcd in different angles ... mirror lu wusheng boss sheath
// attack as that looks good on all angles". His One Breath (sheathed/moves.js SETTLE, CUT_END, resheatheKeys) reads from
// every side by three things today's iai lacked: the settle deep and side-on (sunk, the hips and chest turned well to his
// left so the right side leads, the chest leaning into it, the right foot ahead), the finish with the arm straight at
// SHOULDER height a little forward of his side, the blade level and on the arm's line, the body turned through and
// lunging along the cut (today's: the fist at his waist out to the side and a little behind, square legs: from his
// right the blade shrank to a stub), and the flick from that height (today's put the point on the floor). The hands on
// the hilt at the set, the zip, the cuts' timing, the sheathe and the stow are today's (W's))
{
  const W = SWINGS.dbIaiDrawW, D = SWINGS.dbIaiDraw.keys;
  const SET_BODY = { by: -0.38, bz: -0.04, hip: 0.58, sy: 0.32, sx: 0.36 };
  const HOLD = { h: [-0.5, -0.02, 0.32], a: [-72, 8], f: [0, 1, 0], fh: 'rest', by: -0.36, bz: 0.14, hip: -0.36, sy: -0.4, sx: 0.24 };
  SWINGS.dbIaiDrawWS = {
    ...W,
    rF: [-0.16, 0.42], lF: [0.2, -0.36], // (the right foot ahead, as his: the stance of the draw)
    keys: [
      { ...D[0], by: -0.3, hip: 0.5, sy: 0.3, sx: 0.3 },
      { ...D[1], ...SET_BODY },
      // the draw: out of the left hip, low across his front, rising to the shoulder's height out at his right front
      { ...D[2], h: [0.04, -0.2, 0.52], a: [10, -2], by: -0.34, bz: 0.04, hip: 0.1, sy: 0.05, sx: 0.28 },
      { u: 1.8, h: [-0.36, -0.06, 0.44], a: [-55, 6], fh: 'rest', by: -0.35, bz: 0.1, hip: -0.3, sy: -0.34, sx: 0.24 },
      { u: 2.0, ...HOLD, by: -0.34 },
      { u: 2.15, ...HOLD },
      { u: 2.71, ...HOLD, by: -0.37 },
      // the flick from the shoulder's height: the blade snaps down and out ahead of his right, the point well off the floor
      { u: 2.74, h: [-0.46, -0.14, 0.36], a: [-62, -40], f: [0, 1, 0], fh: 'rest', by: -0.37, bz: 0.12, hip: -0.34, sy: -0.38, sx: 0.22 },
      { u: 2.76, h: [-0.44, -0.16, 0.38], a: [-60, -42], f: [0, 1, 0], by: -0.37 },
      ...W.keys.filter((k) => k.u > 2.77),
    ],
  };
}

// THE REVERSE GRIP'S CUTS (the deathblow's `?dbMoves=rgrip`, deathblow.js REV). The owner's pick of 2026-12-06 (five new
// deathblow combos, round 6): "he flips the sword to a backhand grip, a close flurry of short cuts stepping round him, then
// flips it back for a thrust through him". In a reverse grip the blade leaves the little finger's side of the fist: the
// animator turns the blade's joint half round in the hand (anim.js _bladeRevPose), so these keys give the HAND's frame
// (`a`: where a hammer grip's blade would point), written through `rg(az, el)` from the REAL blade's direction.
// The owner, 2026-12-08, of the first two rounds: "gcd should always have the blade in the reversed natural position after
// every attack ... right now he keeps changing grips and poses". So every cut starts from and returns to ONE guard
// (`RG_GUARD`: the fist before his right chest, the blade lying back along the outside of the forearm, the point low
// behind his right hip), and the blade keeps one side of the fist through every cut: it stands out of the little finger's
// side square to the forearm (palm down, the blade to the right of the forearm) and swings with the fist, never round to
// the fist's other side. deathblow.js lets each cut play out to the guard (REV.settle) before the next starts.
// Three cuts: out to the right (from the cross-body chamber, the blade across his chest), in to the left (the blade
// trailing the fist), and the rise (low right to high left, the blade hanging out of the fist).
const rg = (az, el) => [((az + 360) % 360) - 180, -el];
const RG_GUARD = Object.freeze({ h: [-0.22, 0.0, 0.42], a: rg(-160, -35), by: -0.12, bz: 0.02, bx: 0, hip: -0.12, sy: -0.14, sx: 0.08, fh: 'chest' });
const rgGuard = (u) => ({ u, ...RG_GUARD });
SWINGS.rgOut = {
  line: 'flat',
  grip: 'reverse', // (`a` keys the hand's frame, the blade turned half round in it: tests skip the hammer grip's plane checks)
  lF: [0.2, 0.36], fy: [0.7, -0.55],
  // (the owner, 2026-12-08, of attacks 1, 3 and 5: "unnatural and awkward": the arm locked straight out (the elbow 20-34
  // degrees from straight) and the blade standing square off the forearm. Now the fist stays within ~0.4 m of the
  // shoulder (`h` is from it), the elbow bent and out to his right, and the blade lies back along the forearm's outside
  // as it does in the guard, swept across by the arm and the hips' turn)
  keys: [
    { u: 0.6, by: -0.18, bz: -0.06, bx: -0.05, hip: 0.44, sy: 0.52, sx: 0.16, fh: 'chest' },
    // the chamber: the fist drawn across before his left chest, the blade lying down across his front to the right
    { u: 1.0, h: [0.2, 0.0, 0.2], a: rg(-50, -30), by: -0.2, bz: -0.06, bx: -0.05, hip: 0.46, sy: 0.54, sx: 0.18, fh: 'chest' },
    { u: 1.25, h: [0.08, -0.03, 0.36], a: rg(-75, -22) },
    // out across his front to the right, the elbow leading, the blade swept along with the forearm, through him; the
    // fist stops before his right shoulder (further out, the blade ran on in line with the forearm: a broken wrist)
    { u: 1.5, h: [-0.06, -0.05, 0.42], a: rg(-105, -18), by: -0.22, bz: 0.08, bx: 0.01, hip: -0.08, sy: 0.0, sx: 0.22, fh: 'wing' },
    { u: 1.75, h: [-0.18, -0.04, 0.42], a: rg(-135, -20) },
    { u: 2.0, h: [-0.26, -0.04, 0.36], a: rg(-158, -24), by: -0.2, bz: 0.1, bx: 0.05, hip: -0.4, sy: -0.4, sx: 0.12, fh: 'wing' },
    { u: 2.25, h: [-0.24, -0.03, 0.4], a: rg(-162, -30), by: -0.18, bz: 0.08, bx: 0.04, hip: -0.32, sy: -0.34, sx: 0.12 },
    rgGuard(2.45),
  ],
};
SWINGS.rgHook = {
  line: 'flat',
  grip: 'reverse', // (`a` keys the hand's frame, the blade turned half round in it: tests skip the hammer grip's plane checks)
  lF: [0.18, 0.4], fy: [0.55, -0.6],
  keys: [
    { u: 0.6, by: -0.18, bz: -0.06, bx: -0.05, hip: -0.46, sy: -0.52, sx: 0.2, fh: 'chest' },
    // the guard drawn back to the right, the blade back along the forearm
    { u: 1.0, h: [-0.36, -0.02, 0.3], a: rg(-150, -14), by: -0.2, bz: -0.06, bx: -0.05, hip: -0.42, sy: -0.48, sx: 0.22, fh: 'chest' },
    { u: 1.25, h: [-0.24, -0.06, 0.46], a: rg(-120, -12) },
    // in across his front to the left, the blade trailing the fist, through him
    { u: 1.5, h: [-0.04, -0.06, 0.56], a: rg(-90, -10), by: -0.24, bz: 0.08, bx: 0.01, hip: 0.12, sy: 0.04, sx: 0.28, fh: 'chest' },
    { u: 1.75, h: [0.14, -0.06, 0.5], a: rg(-62, -10) },
    { u: 2.0, h: [0.24, -0.06, 0.36], a: rg(-38, -12), by: -0.22, bz: 0.11, bx: 0.05, hip: 0.4, sy: 0.42, sx: 0.24, fh: 'chest' },
    { u: 2.25, h: [0.18, -0.08, 0.32], a: rg(-55, -15), by: -0.2, bz: 0.08, bx: 0.04, hip: 0.3, sy: 0.32, sx: 0.18 },
    rgGuard(2.45),
  ],
};
// The first cut, out of the parry (the owner, 2026-12-08: "he has to somehow like throw the sword lightly upwards to the right
// to make it go into the natural reverse grip angle and grab it in the reverse grip as the sword falls"). On the wind-up's
// clock (deathblow.js REV.flipWind, the toss's marks REV.toss): the hand dips with the blade still in the parry's hammer
// grip, flicks up and out to the right and lets go (u 0.18), drops away and rises again under it; the blade turns over to
// his right in the air (anim.js _tossBlade) and falls point down into the fist (u 0.64), the hand gives with its weight, and
// the cut's own chamber follows. Before the catch `a` is the real blade's direction (the hand still holds it, or its fist
// waits for it); from the catch on it is the reverse grip's (`rg`)
const RG_TOSS_BODY = Object.freeze({ by: -0.12, bz: 0.02, bx: 0, hip: -0.16, sy: -0.18, sx: 0.08 });
const RG_TOSS = Object.freeze([
  // the dip: the hand settles low before him, the blade ahead and to the right (the parry's beat put away)
  { u: 0.08, h: [-0.22, -0.12, 0.34], a: [-28, -6], ...RG_TOSS_BODY, by: -0.14, fh: 'chest' },
  // the flick: up and out to the right, at the shoulder, the blade raised; it leaves the hand here
  { u: 0.18, h: [-0.3, 0.02, 0.32], a: [-40, 55], ...RG_TOSS_BODY, sy: -0.22, fh: 'chest' },
  // the hand drops away from it and turns over, then rises a little to meet it, the fist turned to take the hilt point down
  { u: 0.3, h: [-0.28, -0.06, 0.34], a: [-60, 10] },
  { u: 0.52, h: [-0.26, 0.08, 0.38], a: rg(-165, -68), ...RG_TOSS_BODY },
  // the catch, and the give: the fist drops with the blade's weight and the point swings back into the guard's line
  { u: 0.64, h: [-0.25, 0.07, 0.39], a: rg(-165, -68) },
  { u: 0.76, h: [-0.23, -0.04, 0.4], a: rg(-162, -48), ...RG_TOSS_BODY, by: -0.15 },
]);
const rgFirst = (c) => ({ ...c, ownWind: true, keys: [...RG_TOSS, ...c.keys.filter((k) => k.u >= 1)] }); // (ownWind: anim.js, the feel's warp would run the toss early)
SWINGS.rgOut1 = rgFirst(SWINGS.rgOut);
SWINGS.rgHook1 = rgFirst(SWINGS.rgHook);
SWINGS.rgRise = {
  line: 'right',
  grip: 'reverse', // (`a` keys the hand's frame, the blade turned half round in it: tests skip the hammer grip's plane checks)
  lF: [0.15, 0.48], rF: [-0.17, -0.46], fy: [0.15, -0.75], drag: 0.14,
  // the rise (the owner, 2026-12-08: the 4th and 6th "hit him from a different angle" than the pick driven down): the fist
  // dropped low by the right hip, the blade hanging back out of it, then driven up across him to the left shoulder, the
  // blade below the fist cutting up through him; it finishes by his left shoulder, the blade slanting down across him (the
  // contact's freeze holds the finish: a fist above the head read as the pick's wind-up)
  keys: [
    { u: 0.6, by: -0.22, bz: -0.06, bx: -0.05, hip: -0.36, sy: -0.4, sx: 0.24, fh: 'wingLo' },
    { u: 1.0, h: [-0.3, -0.3, 0.18], a: rg(-150, -40), by: -0.26, bz: -0.04, bx: -0.05, hip: -0.34, sy: -0.4, sx: 0.26, fh: 'wingLo' },
    { u: 1.25, h: [-0.18, -0.2, 0.44], a: rg(-115, -45) },
    { u: 1.5, h: [-0.04, -0.1, 0.52], a: rg(-100, -45), by: -0.16, bz: 0.08, bx: 0.01, hip: 0.06, sy: 0.06, sx: 0.16, fh: 'wingLo' },
    { u: 1.75, h: [0.1, -0.02, 0.46], a: rg(-105, -42) },
    { u: 2.0, h: [0.2, 0.02, 0.36], a: rg(-115, -40), by: -0.1, bz: 0.08, bx: 0.04, hip: 0.32, sy: 0.36, sx: 0.04, fh: 'wingLo' },
    { u: 2.25, h: [0.12, 0.0, 0.38], a: rg(-135, -34), by: -0.1, bz: 0.06, bx: 0.03, hip: 0.22, sy: 0.24, sx: 0.06 },
    rgGuard(2.45),
  ],
};

// THE BACKHAND ENDS LONG (`?armEnd=a`; ADR-tripo-hero). The owner, 2026-12-06, of hit 2 on the Tripo model: "the elbow is
// still not in the right angle and arms and sword are not right ... research how the swings should look like in motions and
// anatomy". The flat backhand ended with the fist pulled in 0.34 m off the shoulder and the blade pointing back past it:
// the arm had to fold, the wrist bent back ~130°, the elbow out to the side. The reference (docs/motion-ref-claude,
// katana light 2: "right arm straight out to the side and back at shoulder height, blade in line with the arm"; rule 6:
// "the arm ends long and does not lock") ends it long: the last keys reach out along the blade's line. Default off until
// the owner picks it.
const armEnd = (() => {
  try {
    if (typeof location === 'undefined') return false;
    const q = new URLSearchParams(location.search), v = q.get('armEnd');
    // on by default with the Tripo model (the arm the owner flagged), `?armEnd=0` off, `a` on for every look; the Tripo
    // model whether the URL names it or it is the game's look (gear/gameLook.js, ADR-tripo-default)
    return v === 'a' || (v == null && searchLook(location.search) === 'tripo');
  } catch {
    return false;
  }
})();
if (armEnd) {
  const K = SWINGS.flatBackhand.keys;
  // (straight at the end, the owner, 2026-12-06, of the picture at hit 2's end: "the hand and arm are not fully straight on
  // the way back. it should be straight": the hand at the arm's full reach, 0.55, the blade on the arm's own line)
  // (`?armStraight=0`: the long end before, 0.47-0.5 m out and the soft reach's bend)
  let straight = true;
  try {
    straight = new URLSearchParams(location.search).get('armStraight') !== '0';
  } catch {}
  if (straight) {
    K[6] = { ...K[6], h: [-0.52, 0.0, 0.18], a: [-74, 5] };
    K[8] = { ...K[8], h: [-0.55, 0.03, -0.07], a: [-97, 4] };
    SWINGS.flatBackhand.open = [1.6, 1.9]; // (the soft reach would keep a 26-37° bend at the elbow: anim.js swingClip `open`)
    SWINGS.flatBackhand.home = 0.8; // (holds the straight arm until the next cut takes it: home at 0.21 folded it back before hit 3 began)
  } else {
    K[6] = { ...K[6], h: [-0.42, -0.02, 0.2], a: [-78, 8] };
    K[8] = { ...K[8], h: [-0.5, 0.02, -0.06], a: [-102, 6] };
  }
  // (and hit 3's chamber, the owner, 2026-12-06: "the transition from 2nd to 3rd swing the arm angle and motion looks off
  // as the 3rd swing is going from right to left". The rising slash's coil tucked the fist against the back of the hip
  // (0.42 m off the shoulder), so the arm folded and the elbow stood out at shoulder height, the upper arm level out to
  // the side while the hand dropped past it. The coil hangs the arm down his side now, nearly straight, the blade back
  // and low (ulnar-bent, in line with the arm as a low side guard holds it): from the long backhand the arm swings down
  // like a pendulum and the elbow stays under the shoulder. The cut from u 1.25 on is as it was)
  // (`?armChamber=0`: the coil as it was, the backhand's long end kept)
  let chamberOn = true;
  try {
    chamberOn = new URLSearchParams(location.search).get('armChamber') !== '0';
  } catch {}
  const R = SWINGS.risingSlash.keys;
  if (chamberOn) R[1] = { ...R[1], h: [-0.12, -0.5, -0.16] }; // (no `rp`: one keyed pole turns the automatic elbow off for the whole clip)
}
