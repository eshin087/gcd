// THE DEATHBLOW COMBO (?parryRiposte=deathblow; DEFENSE.deathblow). Against a duelist, a parry that BREAKS his
// posture, or any parry of a BLUE-tell blow (the blue flare included), is answered where the hero stands by a
// planted combo of N blows (N = the perfect parries behind it, `player.parryRun`, 1..7), each one of his own
// attack clips, never the same combo twice: the first blow and the finisher come from small pools, the
// blows between from the lights, no clip twice in a row, from this module's own seeded stream (the last
// sequence is remembered and not repeated). The tempo quickens blow by blow, the hero turns a little to
// alternating sides between them (inside a disc of DEFENSE.deathblow.step m round where he parried, never
// nearer than minGap to his centre) and the finisher is a held, heavy blow. Planted: no vanish, teleport,
// leap or afterimage; nothing touches the screen's grade (flow.js skips events marked `planted`); unhurt
// from the start to `iframePad` s after the end. Every blow's contact calls combat/deathblowFx.js (the hit
// effect, `?dbfx=`). Player.js arms it in `_parry`, ticks it from `_tickRiposte`, and every blow runs through
// the ordinary attack state (`atk.rip` with `db: true`: `_tryHit`, `_applyHit`).
//
// Phases (P.db.phase): 'watch' (armed by the parry; starts when the trigger is seen and the parry's freeze is
// over) -> 'combo' (the blows) -> 'tail' (the finisher's recovery: still unhurt) -> ''.
//
// THE READ (`?dbread=`, the Lab's `dbread`; ADR-264; DEFENSE.deathblow.read): the exchange made readable to someone
// watching, three ideas, one each: a) THE BREAK: the parry throws him open (his `reeling`, arms flung wide, stumbling
// back) and the hero holds `beat` s before he steps in, the blows landing on him while he reels; b) SPACE: the hero
// strikes from `gap` m (following him, or a short step back for room), and every blow drives him back `shove` m; c) A CLEAN
// CONTACT: the heat flash at each contact smaller, moved to his far side and gone with the hit-pause's first
// frames, the exit burst thinner, his white hurt flash dim. `all`: the three. '0': as before. Damage never changes.
import { clamp, lerp, smoothstep } from '../../core/math.js';
import { mulberry32 } from '../../core/rng.js';
import { DEFENSE } from '../../combat/rules.js';
import { streakTier } from '../../combat/streak.js';
import { deathblowHit, getDbFx } from '../../combat/deathblowFx.js';
import { killCleanFinisher } from '../../combat/killFrame.js';
import { lanceWeight, lanceBeamThrough } from '../../combat/killLance.js';
import { deathblowMatrixStart, deathblowMatrixHit, deathblowMatrixEnd } from '../../combat/deathblowMatrix.js';
import { LIGHT, HEAVY, THRUST, ROLL_ATK, CHARGE, HIT_FEEL, chargeStats } from './combat.js';
import * as THREE from 'three';

const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);

/** Glyphs this module prints: none of its own (the hit effect is combat/deathblowFx.js'). */
export const DEATHBLOW_GLYPHS = [];

const q = (name) => {
  try {
    return typeof location !== 'undefined' ? new URLSearchParams(location.search).get(name) : null;
  } catch {
    return null;
  }
};
const READ_OPTS = ['0', 'a', 'b', 'c', 'all'];
export const DBREAD_DEFAULT = 'all'; // (the owner's pick from the films, 2026-11-27; '0' as before)
/** The read switch (`?dbread=`): read when a parry arms the watch (the Lab cycles it). */
export const DB_READ = { opts: READ_OPTS, mode: READ_OPTS.includes(q('dbread')) ? q('dbread') : DBREAD_DEFAULT };
export const dbReadMode = () => DB_READ.mode;
export const setDbRead = (m) => (DB_READ.mode = READ_OPTS.includes(m) ? m : DBREAD_DEFAULT);
const readHas = (k) => DB_READ.mode === 'all' || DB_READ.mode === k;
/** The read's pieces on now: { beat (a), space (b), clean (c) }. */
export const dbRead = () => ({ beat: readHas('a'), space: readHas('b'), clean: readHas('c') });

// THE LOCK (`?dbLock=`, the Lab's `dbLock`; ADR-280): a PERFECT parry of a blue blow marked `lock` arms the combo
// AND would cross the blades. 'combo' (the owner's pick, 2026-11-28): the combo has it, he recoils as from any blue
// parry and the combo follows; 'lock': the blade lock as before (the combo is dropped once the hero locks).
const LOCK_OPTS = ['combo', 'lock'];
export const DBLOCK_DEFAULT = 'combo';
export const DB_LOCK = { opts: LOCK_OPTS, mode: LOCK_OPTS.includes(q('dbLock')) ? q('dbLock') : DBLOCK_DEFAULT };
export const dbLockMode = () => DB_LOCK.mode;
export const setDbLock = (m) => (DB_LOCK.mode = LOCK_OPTS.includes(m) ? m : DBLOCK_DEFAULT);
// THE RUN-THROUGH (`?dbThrough=0|a`, the Lab's `dbThru`; ADR-kill-frame). The owner, 2026-12-04, on the finisher
// under the impact frames: "update the deathblow impact to look like the sword is penetrating the boss inside the
// body and comes out. right now it just looks like the sword is pushing the boss". Measured today: the finisher
// thrust lands from 2.6 m, its tip 0.13 m past his centre (never out of his back), and he slides 0.68 m away while
// the hero's feet stay. 'a': the finisher is always the thrust, and it steps in to `gap` m of his centre so the
// blade comes out of his back; at most `maxStep` m. Measured with 'a': the contact from 1.8 m, the tip 1.1 m past his
// centre, no slide through the freeze. ON by default (the owner asked for it); `?dbThrough=0` the finisher before; the
// headless suites keep it off unless a test asks (their seeded combos stay as they were).
const THRU_OPTS = ['0', 'a'];
export const DBTHROUGH_DEFAULT = typeof location === 'undefined' ? '0' : 'a';
// The contact WAITS until the tip is `deep` m past his centre (out of his back), so the freeze and the impact frames
// hold the blade through him; the lunge is set again as the wind-up ends, from where he is then (the last blow's
// shove still slides him during the wind-up), to end `gap` m from his centre.
export const DB_THROUGH = { opts: THRU_OPTS, mode: THRU_OPTS.includes(q('dbThrough')) ? q('dbThrough') : DBTHROUGH_DEFAULT, gap: 1.6, maxStep: 1.9, deep: 1.25 };
export const setDbThrough = (m) => (DB_THROUGH.mode = THRU_OPTS.includes(m) ? m : DBTHROUGH_DEFAULT);
const throughOn = () => DB_THROUGH.mode !== '0';
// THE MOVES (`?dbMoves=`, the Lab's `dbMoves`; ADR-deathblow-moves). The owner, 2026-12-06: "the deathblow animations and
// sword motion/attacks look boring and look like the normal attack. lets think of completely new cool epic weight
// impactful new hits instead of reusing the default attacks". '0': the blows from the light combo's clips, as before
// (the owner, round 3: "i really like the 'today' one so ship the today one"; its tempo quickens blow by blow on purpose).
//   iai     the sword sheathed in a crouch (swings.js dbIaiDraw), he zips through him to stand behind him, stillness, then
//           every cut lands as a straight line, the last today's ending out of his side (the owner, round 1, after a
//           reference clip)
//   phantom the phantom steps (2026-12-07, the owner's pick of five new combos, round 6: "he flickers to three or four
//           points round him and cuts from each side (front, flank, behind), ending back in front with an X cut"): today's
//           blows and tempo, each from a point round him (PHANTOM.bear, dealt at random), a flicker between (his
//           afterimage left behind); the last two from the front, a falling cut from his right and one from his left
//           (the X), the second the finisher with today's ending out of his back. Not in the mix until the owner picks it
//   rgrip   the reverse grip (2026-12-08, the owner's pick of five, round 6: "he flips the sword to a backhand grip, a close
//           flurry of short cuts stepping round him, then flips it back for a thrust through him"): the first blow's
//           wind-up spins the blade half round in his fist (anim.js _bladeRevPose), short cuts from close (swings.js
//           rgOut / rgHook / rgRise), each a step round him one way (REV.step), the blade spun back in the last blow's
//           wind-up and the thrust through him. Not in the mix until the owner picks it
//   mix     today's blows or the iai, one deathblow each, dealt from a shuffled bag (?iaiWhen=, below): the default,
//           the owner's pick (round 4: "Mix"; the iai approved in round 10); the headless suites keep today's
// (heavy, the air juggle and brutal close combat were turned down, 2026-12-06: deleted.)
const MOVES_OPTS = ['0', 'iai', 'phantom', 'rgrip', 'mix'];
export const DBMOVES_DEFAULT = typeof location === 'undefined' ? '0' : 'mix'; // (the headless suites keep today's)
export const DB_MOVES = { opts: MOVES_OPTS, mode: MOVES_OPTS.includes(q('dbMoves')) ? q('dbMoves') : DBMOVES_DEFAULT };
/** The set this deathblow plays (`mix`: today's and the iai by turns, chosen as the combo starts). */
const CUR = { mode: DB_MOVES.mode === 'mix' ? '0' : DB_MOVES.mode, turn: 0, bag: [] };
export const setDbMoves = (m) => {
  DB_MOVES.mode = MOVES_OPTS.includes(m) ? m : DBMOVES_DEFAULT;
  CUR.mode = DB_MOVES.mode === 'mix' ? '0' : DB_MOVES.mode;
  CUR.turn = 0;
  CUR.bag.length = 0;
  return DB_MOVES.mode;
};
export const dbMovesMode = () => DB_MOVES.mode;
// WHEN THE MIX PLAYS THE IAI (?iaiWhen=; ADR-deathblow-moves). The owner, round 4: "what are your thoughts when iai should
// show? should we mix it up or only behind certain conditions or streak #?"
//   turns   by turns, today's first (as the mix was)
//   streak  on a full streak (the parry run at the cap, DEFENSE.deathblow.cap: the most blows a deathblow has)
//   kill    when this deathblow will finish him (its whole damage, deathblowTotal, at least what he has left)
//   big     on either: a full streak or the killing deathblow (the iai as the showpiece)
//   bag     a shuffled bag of the sets: each comes up once per bag, in the order the run's own stream deals them, so
//           neither plays more than twice running and every set has its share (round 5, the owner: "big or killing makes
//           it too rare, think of a fair and fun and balanced way to make it show up more ... dynamic and random"); a
//           new set joins the bag by being listed in MIX_SETS
// Today's blows otherwise (turns, streak, kill, big). Only under ?dbMoves=mix.
const WHEN_OPTS = ['turns', 'streak', 'kill', 'big', 'bag'];
// (the phantom steps joined the bag on 2026-12-07, the owner's yes on round 2; the reverse grip on 2026-12-08, round 5:
// "looks good lets ship it")
const MIX_SETS = ['0', 'iai', 'phantom', 'rgrip'];
export const IAIWHEN_DEFAULT = 'bag'; // (the owner's pick, round 6: "The bag: random, every combo its share")
export const IAI_WHEN = { opts: WHEN_OPTS, mode: WHEN_OPTS.includes(q('iaiWhen')) ? q('iaiWhen') : IAIWHEN_DEFAULT };
export const setIaiWhen = (m) => (IAI_WHEN.mode = WHEN_OPTS.includes(m) ? m : IAIWHEN_DEFAULT);
// THE IAI'S FINISH (?iaiEnd=0|a|b|c|w; default w). The owner, 2026-12-07: "his angle of the sword looks like it needs to be a higher
// angle for a natural sheathe ending pose". 0 the finish as approved (the blade 28° up, out to his right side and back);
// a, b, c lift it to 40°, 55°, 70° as he holds the finish (swings.js dbIaiDrawA/B/C; the cut itself unchanged).
// w (2026-12-08, the owner: "wusheng has a good sheath unsheathe attack, especially on how it ends. study wusheng's
// unsheathe attack and apply it to the deathblow isai"): Lu Wusheng's ending: the finish held low with the blade level at
// full reach, then the flick, the blade round to his left hip and slid home into its green flame (swings.js dbIaiDrawW,
// IAI_SHEATHE); the owner's pick on 2026-12-08 ("yes" to W as the default; a, b, c were left unanswered behind it)
const IAIEND_OPTS = ['0', 'a', 'b', 'c', 'w'];
export const IAIEND_DEFAULT = 'w';
/** The sheathe (?iaiEnd=w): the attack's recovery is `R` s (the stillness runs on real time, so its length only paces
 *  what follows the last cut); after the last cut its clock jumps to `from` of it (dbIaiDrawW's u 2.6, where the
 *  sheathe starts, past the recovery's move cancel: a step or the guard cuts it), so the sheathe plays (1 − from)·R s;
 *  his iframes run `ifr` s past the kill's freeze, as the other finishes'. */
export const IAI_SHEATHE = Object.freeze({ R: 2.5, from: 0.6, ifr: 0.33 });
// THE IAI'S POSE (?iaiPose=0|ws; default ws, the owner's pick 2026-12-08: "make the lu wusheng pose the default iai"; 0 =
// the pose before, ADR-iai-wusheng-pose). ws (2026-12-08, the owner: "the iai attack and ending pose/animation
// still looks really off from gcd in different angles ... mirror lu wusheng boss sheath attack as that looks good on all
// angles"): the settle, the finish and the flick as Lu Wusheng's One Breath poses them (swings.js dbIaiDrawWS); under the
// sheathe ending (w) only
const IAIPOSE_OPTS = ['0', 'ws'];
export const IAIPOSE_DEFAULT = 'ws';
export const IAI_POSE = { opts: IAIPOSE_OPTS, mode: IAIPOSE_OPTS.includes(q('iaiPose')) ? q('iaiPose') : IAIPOSE_DEFAULT };
export const setIaiPose = (m) => {
  IAI_POSE.mode = IAIPOSE_OPTS.includes(m) ? m : IAIPOSE_DEFAULT;
  POOLS = null; // (the move library holds the clip)
  return IAI_POSE.mode;
};
export const IAI_END = {
  opts: IAIEND_OPTS,
  mode: IAIEND_OPTS.includes(q('iaiEnd')) ? q('iaiEnd') : IAIEND_DEFAULT,
  clip: () => (IAI_END.mode === '0' ? 'dbIaiDraw' : 'dbIaiDraw' + IAI_END.mode.toUpperCase() + (IAI_END.mode === 'w' && IAI_POSE.mode === 'ws' ? 'S' : '')),
};
export const setIaiEnd = (m) => {
  IAI_END.mode = IAIEND_OPTS.includes(m) ? m : IAIEND_DEFAULT;
  POOLS = null; // (the move library holds the clip: built again on next use)
  return IAI_END.mode;
};
/** The bag's next set: a fresh bag of MIX_SETS when it is empty, shuffled from `rng` (Fisher-Yates). */
export function bagDeal(bag, rng) {
  if (!bag.length) {
    bag.push(...MIX_SETS);
    for (let i = bag.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1)), t = bag[i];
      (bag[i] = bag[j]), (bag[j] = t);
    }
  }
  return bag.shift();
}
/** The mix's set for this deathblow ('0' | 'iai' | 'phantom' | 'rgrip': the bag deals all four; the other ways today's or the iai). */
function mixSet(S, att) {
  const w = IAI_WHEN.mode;
  if (w === 'turns') return CUR.turn++ % 2 ? 'iai' : '0';
  if (w === 'bag') return bagDeal(CUR.bag, S.rng);
  const full = S.run >= DEFENSE.deathblow.cap, hp = fin(att?.hp, Infinity), kill = deathblowTotal(S.n) >= hp;
  return (w === 'streak' ? full : w === 'kill' ? kill : full || kill) ? 'iai' : '0';
}
/** The set the current (or next) deathblow plays: '0' | 'iai' | 'phantom' | 'rgrip'. */
export const dbMovesSet = () => CUR.mode;
/** A set with its own ending (no run-through): the iai, the phantom steps (the X). */
const ownFin = () => CUR.mode === 'iai' || CUR.mode === 'phantom';
const phantomOn = () => CUR.mode === 'phantom';
const rgripOn = () => CUR.mode === 'rgrip';
/** THE REVERSE GRIP (?dbMoves=rgrip): `gap` m from his centre he cuts from (the reverse grip's reach is the arm's), the
 *  first blow's step in at most `entry` m; each cut after the first a step `step` degrees round him (one way, the
 *  combo's side); `flipWind` the first blow's wind-up (the sword tossed and caught in the reverse grip, `toss`),
 *  `wind` every other cut's, `finWind` the thrust's (the blade spins back over `back` of it). */
// `settle`: a cut plays on this long past its contact window before the next starts, so he is back in the guard (the
// clips' RG_GUARD at u 2.45 of their 0.2 s recovery) between cuts (the owner, 2026-12-08: "always have the blade in the
// reversed natural position after every attack"; a blow handed over at its freeze's end, mid-swing, before)
// `toss`: the first blow's wind-up (`flipWind`) as fractions: the sword let go of at [0], caught in the reverse grip at [1]
// (anim.js _tossBlade; the owner, 2026-12-08: "throw the sword lightly upwards to the right to make it go into the natural
// reverse grip angle and grab it in the reverse grip as the sword falls"; the flight's shape: anim.js REV_TOSS)
export const REV = Object.freeze({ gap: 0.95, entry: 1.2, step: 32, flipWind: 0.72, toss: Object.freeze([0.18, 0.64]), wind: 0.17, finWind: 0.26, back: Object.freeze([0.0, 0.65]), settle: 0.11 });
/** THE PHANTOM STEPS (?dbMoves=phantom): each blow but the X's two from a point `r` m from his centre (no nearer than
 *  `rMin` where the ground runs out), at a bearing round him off the line to where the hero parried (deg, `bear`: the
 *  flanks, behind, the back corners, the front corners; dealt at random, each at least `minTurn` from the one before and
 *  never twice); `wind` the wind-up after each flicker (he is seen where he appears), `xWind` the X's first cut's,
 *  `finWind` its second's (the finisher). */
export const PHANTOM = Object.freeze({ r: 1.5, rMin: 1.15, wind: 0.16, xWind: 0.09, finWind: 0.14, bear: Object.freeze([90, -90, 180, 135, -135, 50, -50]), minTurn: 80 });
const thruFin = () => throughOn() && !ownFin();
/** THE IAI's timeline (real s; m): the set (the crouch, the sword sheathed), the draw (he has zipped through him and
 *  stands `pass` m behind him, square on his line), the stillness (the world at `stillScale`), the cuts `gap` apart
 *  (each `cutHold` frozen, the last the finisher's own), then he holds the draw's finish and goes home (`after`). */
// (round 3, the owner: "teleport much further behind the boss. right now hes too close and you can't see his finishing
// pose": `pass` 4 m (was 1.5; round 5: 5.5, room for the beam out of his back, which stops short of him), shortened
// in steps of `passStep` to no less than `passMin` where a wall, a collider or the
// edge of his ground stands in the way, iaiPass)
export const IAI = Object.freeze({ set: 0.5, draw: 0.05, still: 0.45, stillScale: 0.04, gap: 0.11, cutHold: 0.035, after: 0.8, free: 0.15, pass: 5.5, passMin: 1.5, passStep: 0.5, chest: 1.15 });
/** The zip (the iai's dash through him, the owner: "instantaneous speed so fast that it looks like a zip teleport like
 *  anime"): a hairline of white-hot steel along the way at `y` m (blobs `step` m apart, `w` m wide at birth / death,
 *  living `life` s from where he left to where he stands: it goes out behind him), `hair` the faint speed lines beside
 *  it ([dy m, heat]), the afterimage where he stood, dust thrown both ways (`kick`), a gust through the grass. */
export const IAI_ZIP = Object.freeze({ y: 1.0, step: 0.09, w: [0.2, 0.03], life: [0.1, 0.34], heat: 2.4, hair: Object.freeze([[0.32, 0.9], [-0.38, 0.8]]), kick: [1.8, 1.3], gust: [0.9, 0.6], shake: 0.3 });
/** The iai's cuts, as he stands behind him: straight lines across his body, each its angle off level (degrees, a
 *  crossing pattern, not at random) and its height up him (m); the last is the draw's own line, level at his waist.
 *  `len`: m of the cut's line through him (the streak and the lance's per-blow look follow it). */
export const IAI_CUTS = Object.freeze({ deg: Object.freeze([14, -40, 64, -12, 36, -62]), h: Object.freeze([1.35, 1.0, 1.25, 1.5, 0.95, 1.2]), lastH: 1.0, len: 1.6 });
/** The hit landing now is the deathblow's last cut run through him under the kill frame's clean entry (killFrame.js
 *  KILL_CLEAN; the owner's note 2026-12-04: the blade goes in and its tip disappears into him): nothing may flash or
 *  spray where the blade goes in (the boss's own hit spark, the starburst, the weight's entry look). */
export const deathblowBareHit = (P) => {
  const S = P?.db;
  return !!P?.atk?.rip?.db && !!S && S.i >= S.n - 1 && thruFin() && killCleanFinisher();
};

/** Does the combo the hero's parry just armed take this parry from `att`'s blade lock? (player.deathblowClaims) */
export function deathblowClaims(P, att) {
  const S = P?.db;
  return DB_LOCK.mode === 'combo' && !!att && S?.phase === 'watch' && S.blue === true && S.att === att;
}

const PATH_MAX = 16; // the blade tip's world points kept for the hit effect (`path`)
const SAMPLES = 8; // the blade tip's screen samples kept (a ring), for the swing's angles

/** The deathblow's own state on the player (one object, reused). */
export function newDeathblowState() {
  return {
    phase: '', att: null, was: false, blue: false, t: 0, attack: null, tell: 'normal', rb: false, rs: false, rc: false, thrown: false,
    run: 0, n: 0, i: 0, dealt: 0, done: false, started: false,
    ox: 0, oz: 0, dx: 0, dz: 1, side: 1, rip: null, point: { x: 0, y: 0, z: 0 },
    last: '', lastFin: '', moveOf: null, clips: [], seq: [], rng: mulberry32(0x0db10c5), // (the stream: advances over every combo of the run)
    tip: new Float32Array(SAMPLES * 3), tipN: 0, tipI: 0, // the blade tip's NDC x, y and the time, a ring
    path: new Float32Array(PATH_MAX * 3), pathN: 0, holdT: 0, easeT: 0, easeLast: false, hitLog: [], // this swing's blade tip in the world (pooled), the ease after the pause
  };
}

/** Damage of the blows of a combo of `n`: [each non-final blow, the finisher] (final, exact). */
export const deathblowDamage = (n) => {
  const D = DEFENSE.deathblow, k = clamp(Math.round(fin(n, 1)), 1, D.cap);
  return [D.mid.base + D.mid.per * k, D.fin.base + D.fin.per * k];
};
/** The whole combo's damage for `n` blows. */
export const deathblowTotal = (n) => {
  const k = clamp(Math.round(fin(n, 1)), 1, DEFENSE.deathblow.cap), [m, f] = deathblowDamage(k);
  return m * (k - 1) + f;
};

// --- THE MOVE LIBRARY (built on first use: nothing exists with the switch off) -------------------------------
// Each move is one of the hero's own clips, picked for a silhouette that reads at the game camera (he is ~34 px
// tall): its blade line (a level cut, a rising or a falling diagonal, an overhead cleave, a thrust, a turn, a
// crouch), and `yaw`, how far (rad) he turns from the foe's bearing, to alternating sides, for it (0: square on).
// Never a leap: a clip's hop is 0 here.
let POOLS = null;
const mv = (id, name, base, anim, yaw) => Object.freeze({ id, name, base, anim: Object.freeze({ kind: 'clip', hop: 0, ...anim }), yaw, kind: 'swing' });
function pools() {
  if (POOLS) return POOLS;
  const L = LIGHT, H = HEAVY;
  const cutRL = mv('cutRL', 'a level cut, right to left', L[0], { clip: 'drawCut', turn: 0.3 }, 0.4),
    cutLR = mv('cutLR', 'a level cut, left to right', L[1], { clip: 'flatBackhand', turn: -0.4 }, 0.4),
    fallR = mv('fallR', 'a falling diagonal from high right', L[0], { clip: 'fallingCut' }, 0.3),
    fallL = mv('fallL', 'a falling diagonal from high left', L[1], { clip: 'fallingBackhand' }, 0.3),
    riseL = mv('riseL', 'a rising diagonal from low left', L[1], { clip: 'risingBackhand' }, 0.3),
    riseR = mv('riseR', 'a rising diagonal from low right', L[0], { clip: 'risingSlash' }, 0.3),
    lunge = mv('lunge', 'a lunging stab', L[3], { clip: 'lunge' }, 0.15),
    lowCut = mv('lowCut', 'a crouching sweep', L[2], { clip: 'lowSweep' }, 0.45),
    rise = mv('rise', 'a low cut rising out of the crouch', ROLL_ATK, { clip: 'rollCut' }, 0.35),
    spin = mv('spin', 'a back-cut, a turn', L[2], { clip: 'whirl', spin: -1 }, 0),
    overhead = mv('overhead', 'an overhead cleave', H[4], { clip: 'slam' }, 0),
    // (the turn of Whirling Tempest, the heavy branch it was until ADR-300; its back near upright, `spinLean`)
    spinFin = mv('spinFin', 'a spinning cut', H[2], { clip: 'heavySpin', spin: -1, spinLean: 0.4 }, 0),
    thrust = Object.freeze({ id: 'thrust', name: 'a thrust through him', base: THRUST, anim: THRUST.anim, yaw: 0, kind: 'thrust' });
  // (the iai, ?dbMoves=iai: square on, the draw's clip; its timeline is IAI's)
  const iai = Object.freeze({ ...mv('iai', 'the draw', L[0], { clip: IAI_END.clip() }, 0), x: Object.freeze({ wind: IAI.set, active: IAI.draw, follow: 0 }) });
  POOLS = Object.freeze({
    open: [cutRL, cutLR, fallR, fallL, riseL, riseR],
    mid: [cutRL, cutLR, fallR, fallL, riseL, riseR, lunge, lowCut, rise, spin],
    fin: [overhead, thrust, spinFin],
    byId: Object.freeze({ iai }),
    // (the phantom steps' X: from high right, then from high left, its free hand down at its rest as it ends: the owner,
    // 2026-12-07, "have the left hand down in neutral position after it ends not lifted up"; swings.js fallingBackhandRest)
    x: Object.freeze([fallR, mv('fallL', 'a falling diagonal from high left', L[1], { clip: 'fallingBackhandRest' }, 0.3)]),
    iai,
    // (the reverse grip's cuts, ?dbMoves=rgrip: the backhand out, the hook in, the rise; square on)
    rg: Object.freeze([
      mv('rgOut', 'a reverse-grip backhand, out to the right', L[1], { clip: 'rgOut' }, 0),
      mv('rgHook', 'a reverse-grip hook, in to the left', L[0], { clip: 'rgHook' }, 0),
      mv('rgRise', 'a reverse-grip rise, low right to high left', L[2], { clip: 'rgRise' }, 0),
    ]),
    // (the first cut's: the same two with the blade spun over in place before the chamber, swings.js rgFirst)
    rg1: Object.freeze([
      mv('rgOut1', 'a reverse-grip backhand, out to the right, after the spin', L[1], { clip: 'rgOut1' }, 0),
      mv('rgHook1', 'a reverse-grip hook, in to the left, after the spin', L[0], { clip: 'rgHook1' }, 0),
    ]),
  });
  return POOLS;
}
/** The move library's ids (tests). */
export const deathblowMoves = () => {
  const P = pools();
  return [...new Set([...P.open, ...P.mid, ...P.fin, ...P.rg, ...P.rg1, ...Object.keys(P.byId)].map((e) => (typeof e === 'string' ? e : e.id)))];
};

/** The attack definition of blow `i` (0-based) of `n` (its own clip and contact look, the combo's weights). */
/** THE WEIGHT (`?dbfx=e`, the default; ADR-294; DEFENSE.deathblow.weight): its numbers replace the combo's own. */
export const dbWeight = () => getDbFx() === 'e';
const blowStop = (i, n) => {
  const D = DEFENSE.deathblow, W = dbWeight() ? D.weight : null;
  if (i >= n - 1) return W ? W.finHold : D.finHold;
  const H = W ? W.hold : D.hold, LW = lanceWeight(); // (?dbLance=j: every blow before the last held longer)
  return lerp(H[0], H[1], n > 2 ? clamp(i / (n - 2), 0, 1) : 1) * (LW ? LW.hold : 1);
};
/** The weight's 0..1 of blow `i` of `n` (the finisher 1). */
const weightK = (i, n) => (n > 1 ? clamp(i / (n - 1), 0, 1) : 1);
function blowDef(e, wind, last, i, n) {
  const D = DEFENSE.deathblow, b = e.base, stop = blowStop(i, n);
  return Object.freeze({
    ...b, name: `db:${b.name}`, anim: e.anim, variants: null, button: null, keepYaw: true, chain: 9, lunge: 0, travel: 0,
    windup: wind, active: last ? D.finActive : D.active, recovery: last ? D.finRecover : D.recover,
    hitstop: stop / HIT_FEEL.crit.stop, shake: 0, punch: 0, kick: 0, // (the contact's weights are `deathblowLanded`'s)
  });
}

/** The tempo: blow `i` (0-based) of `n`: its wind-up (s). */
export const deathblowWind = (i, n, beat = false) => {
  const D = DEFENSE.deathblow;
  if (phantomOn()) return i === n - 1 ? PHANTOM.finWind : i === n - 2 ? PHANTOM.xWind : PHANTOM.wind;
  if (rgripOn()) return i === n - 1 ? REV.finWind : i === 0 ? REV.flipWind : REV.wind;
  const w = i === n - 1 ? (dbWeight() ? D.weight.finWind : D.finWind) : Math.max(D.windMin, D.wind0 * Math.pow(D.windK, i));
  return beat && i === 0 ? Math.max(w, D.read.entryWind) : w; // (the read's break: the first blow's step in is seen)
};
/** About how long a combo of `n` blows runs (s): the cast's hold. */
export const deathblowDuration = (n, beat = false) => {
  const D = DEFENSE.deathblow;
  let t = 0;
  if (CUR.mode === 'iai') return IAI.set + IAI.draw + IAI.still + n * IAI.gap + DEFENSE.deathblow.finHold + IAI.after * 0.5;
  for (let i = 0; i < n; i++) {
    t += deathblowWind(i, n, beat) + D.ease.dur * 0.6 + (i === n - 1 ? D.finActive + blowStop(i, n) + (dbWeight() ? D.weight.finEase.dur * 0.5 : 0) : D.active + blowStop(i, n) + D.gap);
  }
  return t;
};

/** Pick the sequence of moves for `n` blows (entries): none twice in a row (nor the one before it where the
 *  pool allows), never the last combo's sequence. */
function pickSeq(S, n) {
  const P = pools(), r = S.rng, pk = (a, not) => {
    let e = a[Math.floor(r() * a.length) % a.length], g = 0;
    while (not.length && g++ < 12 && not.includes(e.id)) e = a[Math.floor(r() * a.length) % a.length];
    return e;
  };
  const seq = [];
  for (let tries = 0; tries < 6; tries++) {
    seq.length = 0;
    for (let i = 0; i < n; i++) {
      const pool = i === n - 1 ? P.fin : i === 0 ? P.open : P.mid;
      const not = [];
      if (i > 0) not.push(seq[i - 1].id);
      if (i > 1) not.push(seq[i - 2].id);
      if (i === n - 1 && S.lastFin) not.push(S.lastFin);
      seq.push(pk(pool, not));
    }
    if (seq.map((e) => e.id).join('|') !== S.last) break;
    if (tries === 5) { // (stuck on the same one: the finisher moves on by one)
      const j = P.fin.indexOf(seq[n - 1]);
      seq[n - 1] = P.fin[(j + 1) % P.fin.length];
    }
  }
  if (thruFin()) seq[n - 1] = P.fin.find((e) => e.id === 'thrust') ?? seq[n - 1]; // (the run-through: always the thrust)
  if (phantomOn()) phantomX(seq, n, S.rng);
  if (rgripOn()) rgSeq(seq, n, S.rng);
  return seq;
}
/** The reverse grip's sequence: its cuts, never one twice running (the first the backhand or the hook: the pick needs
 *  the blade already turned), and the thrust through him at the end. */
function rgSeq(seq, n, rng) {
  const P = pools(), R = P.rg, thrust = P.fin.find((e) => e.id === 'thrust'), base = (e) => e?.id?.replace(/1$/, '');
  for (let j = 0; j < n - 1; j++) {
    const ok = (j === 0 ? P.rg1 : R).filter((e) => base(e) !== base(seq[j - 1]));
    seq[j] = ok[Math.floor(rng() * ok.length) % ok.length] ?? R[0];
  }
  seq[n - 1] = thrust ?? seq[n - 1];
}
/** The reverse grip's turn of the blade in the fist this frame (anim.js `revHold`): spun in over the first blow's
 *  wind-up, held through the cuts, spun back over the thrust's; null outside the set (a one-blow combo is the thrust). */
function rgHold(P, S) {
  const a = P.atk;
  if (!rgripOn() || S.n < 2 || !a?.def) return null;
  const W = fin(a.def.windup, 0), u = W > 0 ? clamp(fin(a.t, 0) / W, 0, 1) : 1;
  if (S.i === 0) return u >= REV.toss[1] ? 1 : 0; // (in the air between: the toss flies the blade, rgToss)
  if (S.i >= S.n - 1) return 1 - smoothstep(REV.back[0], REV.back[1], u);
  return 1;
}
/** The first blow's toss (anim.js `revToss`): its flight 0 → 1 between REV.toss's marks of the wind-up; null outside it. */
function rgToss(P, S) {
  const a = P.atk;
  if (!rgripOn() || S.n < 2 || S.i !== 0 || !a?.def) return null;
  const W = fin(a.def.windup, 0), u = W > 0 ? fin(a.t, 0) / W : 1;
  return u <= REV.toss[0] ? null : clamp((u - REV.toss[0]) / (REV.toss[1] - REV.toss[0]), 0, 1);
}
/** The phantom steps' sequence: the X's two cuts end it; the blows before from the middle pool, never the X's own two
 *  clips (by id: the X's left cut is its own clip), nor one twice running: the X reads as its own. */
function phantomX(seq, n, rng) {
  const P = pools(), isX = (e) => P.x.some((x) => x.id === e.id);
  if (n >= 2) seq[n - 2] = P.x[0];
  seq[n - 1] = P.x[1];
  const pool = P.mid.filter((e) => !isX(e));
  for (let j = 0; j < n - 2; j++) {
    if (!isX(seq[j]) && seq[j] !== seq[j - 1]) continue;
    const ok = pool.filter((e) => e !== seq[j - 1] && e !== seq[j + 1]);
    seq[j] = ok[Math.floor(rng() * ok.length) % ok.length] ?? pool[0];
  }
}

/** Arm the watch: the parry just met a blow of `att` (a duelist); a break, if it comes, comes in this call stack. */
export function armDeathblow(P, att, attack, tell, blue = false) {
  const S = P.db;
  if (S.phase && S.phase !== 'watch') return; // (one running: leave it)
  S.phase = 'watch';
  S.att = att;
  S.was = att?.broken === true;
  S.blue = !!blue;
  S.t = 0;
  S.attack = attack ?? null;
  S.tell = tell;
  const R = dbRead();
  S.rb = R.beat;
  S.rs = R.space;
  S.rc = R.clean;
  S.thrown = false;
}

// (the open reactions the break throws him into, the first a kit has; a broken duelist stays on his knee)
const THROW = ['reeling', 'recoil', 'stagger'];
/** The read's break: the moment the parry is known to start the combo, he is thrown open. */
function throwOpen(att) {
  if (!att || att.mode === 'broken' || att.broken || !att.brain?.startReact) return false;
  for (const k of THROW) if (att.brain.startReact(k)) return true;
  return false;
}

const clear = (P) => {
  deathblowMatrixEnd?.(); // (the code eases out if the combo did not end it)
  const S = P.db;
  if (P.anim) {
    P.anim.stowHold = 0;
    P.anim.revHold = null; // (the reverse grip spins back on its own, anim.js REV_BACK)
    P.anim.revToss = null;
  }
  S.iai = null;
  S.phase = '';
  S.att = null;
};

const AT = [0, 0];
const FROM = new Set(['parry', 'block', 'idle', 'run', 'sprint']); // (the states a riposte may start from, as player.js)
const V = new THREE.Vector3();

/** Per frame (player.js `_tickRiposte`). True while it owns the riposte (a new one cannot start). */
export function tickDeathblow(P, dt) {
  const S = P.db, g = P.game;
  if (!S.phase) return false;
  const att = S.att;
  const alive = att && att.mode !== 'dying' && att.mode !== 'dead' && att.state !== 'dying' && att.state !== 'dead';
  if (S.phase === 'watch') {
    S.t += dt > 0 ? fin(g.realDt, dt) : 0;
    // a break comes in the parry's own call stack: not broken by the first frame = it never will (a blue blow needs none)
    const broke = att?.broken === true && !S.was;
    // (a foe whose parry has an answer of its own, Halcyon's crash into the cover, is left to it)
    const beat = S.rb ? DEFENSE.deathblow.read.beat : 0;
    if (!P.alive || !alive || (!broke && !S.blue) || S.t > 0.6 + beat || att.flight?.cr?.on) {
      clear(P);
      return false;
    }
    if (fin(g.hitstopTimer) > 0) return true;
    if (!FROM.has(P.state)) {
      clear(P);
      return false;
    }
    // the read's break: once the combo is sure to come (not a blade lock, in reach), he is thrown open and the hero
    // holds (unhurt) until the beat is over
    if (S.rb) {
      if (!S.thrown) {
        if (!canCombo(P, att) || att.brain?.react?.kind === 'lock') {
          clear(P);
          return false;
        }
        S.thrown = true;
        throwOpen(att);
      }
      P.iframeT = Math.max(fin(P.iframeT), beat - S.t + 0.15);
      P.buf.action = null;
      if (S.t < beat) return true;
    }
    return startCombo(P, att);
  }
  // running: unhurt until `iframePad` s after the end; ended when the hero is gone, the foe dead or the state left
  P.iframeT = Math.max(fin(P.iframeT), S.phase === 'tail' ? DEFENSE.deathblow.iframePad : DEFENSE.deathblow.iframePad + 0.1);
  P.buf.action = null; // (the combo is not cancelled by a press)
  const a = P.atk, inAtk = P.state === 'attack' || P.state === 'heavy';
  if (S.phase === 'combo') {
    if (!P.alive || !inAtk || !a?.rip?.db) return finish(P);
    if (S.iai) return tickIai(P, att, alive);
    if (P.anim) (P.anim.revHold = rgHold(P, S)), (P.anim.revToss = rgToss(P, S));
    sampleTip(P, g);
    // (the run-through: the lunge is measured again as the wind-up ends, from where he is now)
    if (thruFin() && S.i >= S.n - 1 && !a.hit && att && a.t < a.def.windup && a.def.dash) {
      const ddx = att.position.x - P.position.x, ddz = att.position.z - P.position.z;
      a.travel = clamp(Math.hypot(ddx, ddz) - DB_THROUGH.gap, 0, DB_THROUGH.maxStep);
      S.step = a.travel;
    }
    if (a.hit) {
      const d = a.def;
      // (a non-final blow gives way to the next the moment its freeze is over: the blows are one rush; the finisher plays out)
      if (S.holdT > 0 || S.easeT > 0) return holdEase(S, g);
      if (fin(g.hitstopTimer) > 0) { g.hitstopTimer = 0; g.hitstopScale = 1; } // (a stray freeze of his own: the pause is ours)
      if (S.i >= S.n - 1 && a.t < d.windup + d.active + DEFENSE.deathblow.gap) return true;
      if (S.i >= S.n - 1) {
        S.phase = 'tail';
        end(P);
        return true;
      }
      if (!alive) return finish(P);
      if (rgripOn() && a.t < d.windup + d.active + REV.settle) return true; // (the reverse grip: back to the guard first)
      return startBlow(P, att, S.i + 1);
    }
    if (a.t > a.def.windup + a.def.active + 0.3) return finish(P); // (no contact: give up)
    return true;
  }
  if (S.phase === 'tail') {
    if (P.anim) (P.anim.revHold = null), (P.anim.revToss = null);
    if (!inAtk || !a?.rip?.db) clear(P);
    return true;
  }
  clear(P);
  return false;
}

/** The hit-pause, then its ease: the world stands still for `holdT` real s however many freezes pile on (his reel's
 *  own included), then the time runs at `ease.scale` and eases back to 1 over `ease.dur` real s (the follow-through
 *  snaps on; the next blow waits for it). */
function holdEase(S, g) {
  const E = DEFENSE.deathblow, rd = fin(g.realDt, 0.016);
  if (S.holdT > 0) {
    S.holdT = Math.max(0, S.holdT - rd);
    g.hitstopTimer = S.holdT + 1e-4;
    g.hitstopScale = E.holdScale;
    return true;
  }
  S.easeT = Math.max(0, S.easeT - rd);
  if (S.easeT > 0) {
    const EZ = S.easeLast ? E.weight.finEase : E.ease;
    g.hitstopScale = lerp(EZ.scale, 1, 1 - S.easeT / EZ.dur);
    g.hitstopTimer = Math.max(fin(g.hitstopTimer), 0.03);
  }
  return true;
}

/** The blade tip's world points along this swing's active part, into the pooled path (thinned when full). */
function samplePath(P, world) {
  const S = P.db, a = P.atk;
  if (S.iai || !(P.sweep?.valid) || !a || (a.hit && !world)) return;
  if (!world && a.t < a.def.windup - 0.03) return;
  P._bladePoint(1, V);
  if (!Number.isFinite(V.x + V.y + V.z)) return;
  if (S.pathN >= PATH_MAX) { // (full: keep every other point)
    let m = 0;
    for (let j = 0; j < S.pathN; j += 2, m++) {
      S.path[m * 3] = S.path[j * 3];
      S.path[m * 3 + 1] = S.path[j * 3 + 1];
      S.path[m * 3 + 2] = S.path[j * 3 + 2];
    }
    S.pathN = m;
  }
  const k = S.pathN * 3;
  S.path[k] = V.x;
  S.path[k + 1] = V.y;
  S.path[k + 2] = V.z;
  S.pathN++;
}

/** The blade tip's screen position this frame, into the ring (the swing's angles at contact read it). */
function sampleTip(P, g) {
  const cam = g.camera, S = P.db;
  samplePath(P, false);
  if (!cam?.isCamera || !(P.sweep?.valid)) return;
  P._bladePoint(1, V);
  V.project(cam);
  if (!Number.isFinite(V.x + V.y)) return;
  const k = S.tipI * 3;
  S.tip[k] = V.x;
  S.tip[k + 1] = V.y;
  S.tip[k + 2] = fin(g.time, 0);
  S.tipI = (S.tipI + 1) % SAMPLES;
  S.tipN = Math.min(SAMPLES, S.tipN + 1);
}

/** The blade's swing in the screen round a contact at (cx, cy) NDC: start / end angles (y up), NaN when unknown. */
function swingAngles(S, cx, cy, aspect, now, out) {
  out[0] = out[1] = NaN;
  if (S.tipN < 2) return out;
  let newest = -1, oldest = -1;
  for (let j = 0; j < S.tipN; j++) {
    const k = ((S.tipI - 1 - j + SAMPLES * 2) % SAMPLES);
    if (now - S.tip[k * 3 + 2] > 0.09) break;
    if (newest < 0) newest = k;
    oldest = k;
  }
  if (newest < 0 || oldest === newest) return out;
  const ang = (k) => Math.atan2(S.tip[k * 3 + 1] - cy, (S.tip[k * 3] - cx) * aspect);
  out[0] = ang(oldest);
  out[1] = ang(newest);
  return out;
}

/** The sequence is over early (the hero hurt, a state change, no contact): close it with what it dealt. */
function finish(P) {
  const S = P.db;
  if (S.phase === 'combo') end(P);
  clear(P);
  return false;
}

function end(P) {
  const S = P.db;
  if (S.done) return;
  S.done = true;
  deathblowMatrixEnd?.();
  P.parryRun = 0;
  P._emit('player:flurryEnd', { strikes: S.n, damage: Math.round(S.dealt), art: 'deathblow', label: 'Deathblow' });
}

function aim(P, att, S) {
  const p = P.position, tp = att.position;
  const dx = tp.x - p.x, dz = tp.z - p.z, dist = Math.hypot(dx, dz);
  if (!(dist > 1e-3) || !Number.isFinite(dist)) return -1;
  S.dx = dx / dist;
  S.dz = dz / dist;
  return dist;
}

/** The combo can start on `att` from here (a ground foe in the riposte's reach). */
function canCombo(P, att) {
  const p = P.position, tp = att?.position;
  // (a blue blow's combo reaches as far as the blow could: a ring of force parried at its edge; the first blow runs in)
  const r = P.db?.blue ? Math.max(DEFENSE.flurry.riposteRange.ground, DEFENSE.deathblow.close.reach) : DEFENSE.flurry.riposteRange.ground;
  return P.flurry.reach(att, true) === 'ground' && !!tp && Math.hypot(tp.x - p.x, tp.z - p.z) <= r;
}

function startCombo(P, att) {
  const S = P.db, D = DEFENSE.deathblow, g = P.game, p = P.position;
  const tp = att?.position;
  if (!canCombo(P, att)) {
    clear(P);
    return false;
  }
  S.run = clamp(Math.round(fin(P.parryRun)), 0, 99);
  S.n = clamp(S.run, 1, D.cap);
  S.dealt = 0;
  S.done = false;
  S.started = true;
  S.ox = p.x;
  S.oz = p.z;
  S.tipN = 0;
  S.tipI = 0;
  S.holdT = 0;
  S.easeT = 0;
  S.hitLog.length = 0;
  S.side = S.rng() < 0.5 ? 1 : -1;
  // (mix: this combo's set is dealt before its blows are picked: pickSeq's run-through thrust and the phantom's X read
  //  the set; dealt after, a combo after a phantom kept the X's ending under today's set; ?iaiWhen=)
  if (DB_MOVES.mode === 'mix') CUR.mode = mixSet(S, att);
  const seq = pickSeq(S, S.n);
  S.seq = seq;
  S.last = seq.map((e) => e.id).join('|');
  S.lastFin = seq[S.n - 1].id;
  S.clips.length = 0;
  P.riposte.att = null; // (a flare counter waiting is replaced by this)
  P.kb.x = P.kb.z = 0;
  if (phantomOn()) {
    aim(P, att, S); // (his front: toward where the hero parried)
    phantomDeal(P, att, S);
  }
  if (!(CUR.mode === 'iai' ? startIai(P, att) : startBlow(P, att, 0))) {
    clear(P);
    return false;
  }
  S.phase = 'combo';
  P.parryRun = 0; // spent
  // the camera leans in on him for the whole combo, as the dodge's flurry does (no slow motion: the owner
  // asked for a faster combo; the zoom in metres at the desktop distance, scaled for the phone's camera)
  g.flow?.cinematic?.({ x: tp.x, z: tp.z, slowmo: D.slow.slowmo, dur: deathblowDuration(S.n, S.rb) + D.slow.dur, zoom: dbWeight() ? D.weight.zoom : D.slow.zoom, weight: D.slow.weight, ease: [0.12, 0.3], kind: 'deathblow' });
  AT[0] = deathblowWind(0, S.n, S.rb);
  AT[1] = AT[0] + D.active + D.gap;
  P._emit('player:flurry', {
    strikes: S.n, art: 'deathblow', air: false, dur: deathblowDuration(S.n, S.rb), streak: S.n, tier: streakTier(S.n), storm: false, at: AT, figure: '', planted: true,
  });
  deathblowMatrixStart?.(g, { n: S.n, dur: deathblowDuration(S.n, S.rb), hero: p, boss: tp }); // (the code: ?dbmatrix=)
  return true;
}

/** Blow `i` (0-based): its clip on its tempo, turned a little to alternating sides, a step inside the disc. */
function startBlow(P, att, i) {
  const S = P.db, D = DEFENSE.deathblow, p = P.position, e = S.seq[i], last = i === S.n - 1;
  if (phantomOn()) phantomStep(P, att, S, i); // (the phantom steps: he flickers to this blow's point round him)
  const dist = aim(P, att, S);
  if (dist < 0) return finish(P);
  // the run in (a blue blow parried from afar, DEFENSE.deathblow.close): the first blow covers the distance on the
  // ground at `speed` m/s, its wind-up as long as the run takes (planted: no blink, no leap)
  const far = i === 0 && !phantomOn() ? Math.max(0, dist - (rgripOn() ? REV.gap : S.rs ? D.read.gap : D.minGap) - D.read.entry) : 0;
  const wind = far > 0 ? Math.max(deathblowWind(i, S.n, S.rb), (far + D.read.entry) / D.close.speed) : deathblowWind(i, S.n, S.rb);
  const def = blowDef(e, wind, last, i, S.n);
  // the turn: the foe's bearing, a little to this blow's side (alternating); the finisher faces him square
  S.side = -S.side;
  const off = last || (phantomOn() && i >= S.n - 2) ? 0 : S.side * e.yaw * (0.8 + 0.4 * S.rng());
  const yaw = Math.atan2(S.dx, S.dz) + off;
  P.yaw = yaw;
  P.quickUntil = -Infinity;
  P.kb.x = P.kb.z = 0;
  if (e.kind === 'thrust' ? !startThrust(P, def) : !P._startAttack(def)) return finish(P);
  P.yaw = yaw;
  P.object3d.rotation.y = yaw;
  const a = P.atk;
  // the step: forward on every other blow (always on the finisher), as far as the disc round the parry and the
  // gap to his centre allow
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const rx = p.x - S.ox, rz = p.z - S.oz, b = rx * fx + rz * fz, c = rx * rx + rz * rz - D.step * D.step;
  const room = c > 0 ? 0 : -b + Math.sqrt(Math.max(0, b * b - c)); // (to the disc's edge along the facing)
  let step = i % 2 === 0 || last ? clamp(Math.min(dist - D.minGap, room, last ? D.step : D.stepMid), 0, D.step) : 0;
  // the read: space (every blow follows him to `gap`, never nearer, no disc); the break's first blow steps in to him
  const RD = D.read, gap = S.rs ? RD.gap : D.minGap;
  // (nearer than the gap, a non-final blow gives itself room: a short step back in its wind-up; a broken foe on his knee is never shoved)
  if (S.rs) step = clamp(dist - gap, last ? 0 : -RD.back, RD.follow);
  if (S.rb && i === 0) step = clamp(dist - gap, 0, RD.entry);
  if (far > 0) step = Math.max(step, dist - gap); // (the run in)
  if (last && thruFin()) step = clamp(dist - DB_THROUGH.gap, 0, DB_THROUGH.maxStep); // (the run-through: in to him)
  if (rgripOn() && !last) step = rgStep(P, att, S, i, dist, far, a); // (the reverse grip: in close, then round him)
  if (def.dash) a.travel = step;
  else a.lunge = step;
  S.step = step; // (tests, the films)
  a.rip = S.rip ??= { db: true, damage: 0, posture: 0, dx: 0, dz: 1, ox: 0, oz: 0, n: 1, counter: false, attack: null };
  a.rip.damage = deathblowDamage(S.n)[last ? 1 : 0];
  a.rip.dx = S.dx;
  a.rip.dz = S.dz;
  a.crit = true;
  P.buf.action = null;
  P.critTimer = 0;
  P.hb.held = false;
  P.iframeT = Math.max(fin(P.iframeT), def.windup + def.active + def.recovery + D.iframePad);
  S.i = i;
  S.pathN = 0;
  S.holdT = 0;
  S.easeT = 0;
  S.clips.push(e.id);
  S.moveOf = e;
  return true;
}

/** The reverse grip's step for blow `i` (m forward; the side step goes on `a.slide`, m to his right): the first in to
 *  REV.gap of his centre, every one after it round him REV.step degrees, one way (the combo's first side), to a spot
 *  he may stand on (or the other way round; nowhere: in to the gap). */
function rgStep(P, att, S, i, dist, far, a) {
  const p = P.position, tp = att?.position;
  a.slide = 0;
  const inTo = () => clamp(dist - REV.gap, -0.3, far > 0 ? dist : REV.entry);
  if (i === 0 || !tp) {
    S.rgSide = S.side;
    return inTo();
  }
  let ux = p.x - tp.x, uz = p.z - tp.z;
  const r0 = Math.hypot(ux, uz) || 1;
  ux /= r0;
  uz /= r0;
  for (const sgn of [S.rgSide || 1, -(S.rgSide || 1)]) {
    const an = (sgn * REV.step * Math.PI) / 180, ca = Math.cos(an), sa = Math.sin(an);
    const x = tp.x + (ux * ca - uz * sa) * REV.gap, z = tp.z + (ux * sa + uz * ca) * REV.gap;
    if (!standable(P.game, tp.x, tp.z, x, z)) continue;
    S.rgSide = sgn;
    const ex = x - p.x, ez = z - p.z, fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
    a.slide = ex * -fz + ez * fx; // (his right: (-fz, fx))
    return ex * fx + ez * fz;
  }
  return inTo();
}

/** The phantom steps' bearings for this combo (S.bear, deg round him; the X's two are 0, the front): dealt from
 *  PHANTOM.bear by the run's stream, never twice, each at least `minTurn` from the one before (the first from the front). */
function phantomDeal(P, att, S) {
  const B = PHANTOM.bear, k = Math.max(0, S.n - 2), left = B.slice(), out = (S.bear ??= []);
  out.length = 0;
  S.fx0 = -S.dx; // (his front: from his centre toward where the hero parried)
  S.fz0 = -S.dz;
  let prev = 0;
  for (let j = 0; j < k; j++) {
    if (!left.length) left.push(...B);
    const ok = left.filter((b) => Math.abs((((b - prev) % 360) + 540) % 360 - 180) >= PHANTOM.minTurn);
    const from = ok.length ? ok : left, b = from[Math.floor(S.rng() * from.length) % from.length];
    left.splice(left.indexOf(b), 1);
    out.push(b);
    prev = b;
  }
  out.push(0, 0);
}
/** Is (x, z) a spot the hero may stand on (no collider, on his ground, as iaiPass asks)? */
function standable(g, fx, fz, x, z) {
  const C = g.world?.colliders, E = g.world?.edge;
  if (C?.contains?.(x, z, 0.5) || C?.blocked?.(fx, fz, x, z, 0.4)) return false;
  const r = E?.heroAt?.(x, z);
  return !(Number.isFinite(r) && Math.hypot(x, z) > r - 0.6);
}
/** Blow `i` of the phantom steps: he flickers to its point round him (his afterimage left, a streak between). */
function phantomStep(P, att, S, i) {
  const g = P.game, p = P.position, tp = att?.position;
  if (!tp || !S.bear) return;
  const b0 = fin(S.bear[Math.min(i, S.bear.length - 1)]);
  let x = NaN, z = NaN;
  for (const b of [b0, -b0, b0 * 0.5]) {
    const an = (b * Math.PI) / 180, ca = Math.cos(an), sa = Math.sin(an);
    const ux = S.fx0 * ca + S.fz0 * sa, uz = -S.fx0 * sa + S.fz0 * ca;
    for (const r of [PHANTOM.r, PHANTOM.rMin]) {
      const cx = tp.x + ux * r, cz = tp.z + uz * r;
      if (standable(g, tp.x, tp.z, cx, cz)) { x = cx; z = cz; break; }
    }
    if (Number.isFinite(x)) break;
  }
  if (!Number.isFinite(x + z) || Math.hypot(x - p.x, z - p.z) < 0.5) return; // (nowhere to go, or there: no flicker)
  const segs = P._sampleGhost?.() ?? 0;
  A3.set(p.x, p.y, p.z);
  const ex = x - p.x, ez = z - p.z, L = Math.hypot(ex, ez) || 1;
  if (segs > 0) P.flurry?.fx?.vanish?.(P._ghostSegs, segs, p.x, p.y, p.z, false, ex / L, ez / L);
  p.x = x;
  p.z = z;
  P.anim?.teleported?.();
  if (P.sweep) P.sweep.valid = false;
  S.tipN = 0; // (the swing's screen samples start again where he stands)
  B3.set(p.x, p.y, p.z);
  P.flurry?.fx?.streak?.(A3, B3, IAI.chest, ex / L, ez / L);
  P.flurry?.fx?.kick?.(x, z, ex / L, ez / L, PHANTOM_KICK);
  g.world?.gust?.(x, z, 0.5, 1.5);
}
const PHANTOM_KICK = 0.8;

/** The thrust runs as the heavy's machinery (uncharged: a charged thrust's tip streak prints a white blot). */
function startThrust(P, def) {
  const st = chargeStats(CHARGE.hold, THRUST);
  P._startHeavy(def, st);
  return !!P.atk;
}

/** THE IAI (?dbMoves=iai): one attack, the draw (swings.js dbIaiDraw), its wind-up the set with the sword sheathed. */
function startIai(P, att) {
  const S = P.db, D = DEFENSE.deathblow;
  const dist = aim(P, att, S);
  if (dist < 0) return false;
  const e = pools().iai;
  const sheathe = IAI_END.mode === 'w';
  const def = Object.freeze({ ...blowDef(e, IAI.set, false, 0, S.n), windup: IAI.set, active: IAI.draw, recovery: sheathe ? IAI_SHEATHE.R : IAI.still + S.n * IAI.gap + D.finHold + IAI.after });
  const yaw = Math.atan2(S.dx, S.dz);
  P.yaw = yaw;
  P.quickUntil = -Infinity;
  P.kb.x = P.kb.z = 0;
  if (!P._startAttack(def)) return false;
  P.yaw = yaw;
  P.object3d.rotation.y = yaw;
  const a = P.atk;
  a.lunge = 0;
  a.rip = S.rip ??= { db: true, damage: 0, posture: 0, dx: 0, dz: 1, ox: 0, oz: 0, n: 1, counter: false, attack: null };
  a.rip.damage = deathblowDamage(S.n)[0];
  a.rip.dx = S.dx;
  a.rip.dz = S.dz;
  a.crit = true;
  P.buf.action = null;
  P.critTimer = 0;
  P.hb.held = false;
  P.iframeT = Math.max(fin(P.iframeT), def.windup + def.active + def.recovery + D.iframePad);
  S.i = 0;
  S.pathN = 0;
  S.holdT = 0;
  S.easeT = 0;
  S.clips.push(e.id);
  S.moveOf = e;
  S.iai = { t: 0, passed: false, still: false, tStill: 0, k: 0 };
  S.cutD ??= { x: 0, z: 1 };
  return true;
}

const A3 = new THREE.Vector3(), B3 = new THREE.Vector3();
/** The iai, per frame (real time): sheathed through the set; at the draw he has zipped through him (zipFx) and stands
 *  behind him; at its end the world stands still; then the cuts, `gap` apart, the last the finisher. */
function tickIai(P, att, alive) {
  const S = P.db, g = P.game, a = P.atk, st = S.iai, rd = fin(g.realDt, 0.016);
  st.t += rd;
  // (round 3: the blade stays whole through the set, along the scabbard's line at his left hip, both hands on it: the
  // owner, "he's not using both hands to unsheathe. the sword placement angle does not look like a sheathe angle")
  if (P.anim) P.anim.stowHold = 0;
  if (!st.passed) {
    if (a.t < a.def.windup) return true;
    if (!alive) return finish(P);
    st.passed = true;
    const p = P.position, tp = att.position;
    // the afterimage of the crouch he leaves (the flurry's blink: PlayerFx._afterimage), then he is behind him
    const segs = P._sampleGhost?.() ?? 0;
    A3.set(p.x, p.y, p.z);
    if (segs > 0) P.flurry?.fx?.vanish?.(P._ghostSegs, segs, p.x, p.y, p.z, false, S.dx, S.dz);
    const pass = iaiPass(g, tp, S.dx, S.dz);
    p.x = tp.x + S.dx * pass;
    p.z = tp.z + S.dz * pass;
    P.anim?.teleported?.();
    if (P.anim) {
      P.anim.stowHold = 0;
      P.anim.stow = 0; // (the blade whole on the draw's first frame)
    }
    if (P.sweep) P.sweep.valid = false;
    B3.set(p.x, p.y, p.z);
    zipFx(P, A3, B3, S.dx, S.dz);
    return true;
  }
  if (!st.still) {
    if (a.t < a.def.windup + a.def.active) return true;
    st.still = true;
    st.tStill = st.t;
    g.hitstopTimer = IAI.still; // (the stillness: everything nearly stops, he holds the draw's finish)
    g.hitstopScale = IAI.stillScale;
    return true;
  }
  while (st.k < S.n && st.t - st.tStill >= IAI.still + st.k * IAI.gap) {
    if (!alive || !iaiCut(P, att, S, st.k)) return finish(P);
    st.k++;
  }
  if (st.k >= S.n) {
    S.phase = 'tail';
    S.iai = null;
    end(P);
    // (the owner, 2026-12-07: "too much of a delay where gcd is frozen": the attack's clock crawled through the
    // stillness (IAI.stillScale), so its recovery still had ~2 s to run after the last cut. Skip to the clip's home
    // ease (dbIaiDraw holds its finish until then): he is free IAI.free of the recovery after the kill's freeze, and
    // movement takes over at once (past TUNE.moveCancel); the burst and the beam play on, they are not his)
    if (a?.def) {
      const W = a.def.windup + a.def.active, R = a.def.recovery, sh = IAI_END.mode === 'w';
      a.t = Math.max(a.t, W + R * (sh ? IAI_SHEATHE.from : 1 - IAI.free)); // (?iaiEnd=w: to the sheathe, IAI_SHEATHE)
      P.iframeT = Math.min(fin(P.iframeT), (sh ? IAI_SHEATHE.ifr : R * IAI.free) + DEFENSE.deathblow.finHold + DEFENSE.deathblow.iframePad);
    }
  }
  return true;
}

/** How far behind him (m) the zip ends: IAI.pass, shortened where the way or the place is not his ground (a collider
 *  on the line or at the spot, the edge of the walkable ground: world/edge.js heroAt), never below IAI.passMin. */
function iaiPass(g, tp, dx, dz) {
  const C = g.world?.colliders, E = g.world?.edge;
  for (let d = IAI.pass; d > IAI.passMin; d -= IAI.passStep) {
    const x = tp.x + dx * d, z = tp.z + dz * d;
    if (C?.contains?.(x, z, 1.4) || C?.blocked?.(tp.x, tp.z, x, z, 0.5)) continue;
    const r = E?.heroAt?.(x, z);
    if (Number.isFinite(r) && Math.hypot(x, z) > r - 1) continue;
    return d;
  }
  return IAI.passMin;
}

/** The zip from `a` to `b` (he went that way, (dx, dz)): IAI_ZIP. Everything in one frame: the hairline is whole at
 *  once and goes out from where he left toward where he stands. Fire-field heat (`steel`: crisp, a thin line). */
function zipFx(P, a, b, dx, dz) {
  const g = P.game, Z = IAI_ZIP, F = g.fx?.fire, fx = P.flurry?.fx;
  const ex = b.x - a.x, ez = b.z - a.z, L = Math.hypot(ex, ez);
  if (!(L > 0.3) || !Number.isFinite(L)) return;
  const y0 = Math.min(a.y, b.y);
  if (F) {
    const n = Math.max(2, Math.ceil(L / Z.step));
    for (let j = 0; j <= n; j++) {
      const t = j / n, x = a.x + ex * t, z = a.z + ez * t;
      F.spawn({ x, y: y0 + Z.y, z, life: lerp(Z.life[0], Z.life[1], t), size: Z.w[0], sizeEnd: Z.w[1], heat: Z.heat, heatEnd: 0.1, kind: 'steel' });
      for (const [dy, h] of Z.hair) {
        if (j % 2) continue; // (the speed lines: every other blob, fainter, shorter-lived)
        F.spawn({ x, y: y0 + Z.y + dy, z, life: lerp(Z.life[0], Z.life[1], t) * 0.6, size: Z.w[0] * 0.45, sizeEnd: Z.w[1], heat: h, heatEnd: 0, kind: 'steel' });
      }
    }
  }
  fx?.streak?.(a, b, IAI.chest, dx, dz);
  fx?.kick?.(a.x, a.z, -dx, -dz, Z.kick[0]); // (the floor thrown back where he left)
  fx?.kick?.(b.x, b.z, dx, dz, Z.kick[1]); // (and on ahead where he stops)
  g.world?.gust?.((a.x + b.x) / 2, (a.z + b.z) / 2, Z.gust[0], L * Z.gust[1] + 1);
  g.shake?.(Z.shake);
}

/** Cut `k` of the iai lands: a straight line across his body (IAI_CUTS: its angle and height), dealt as a blow of
 *  the combo; the hit effect and the lance's per-blow streak follow the line (S.path); the last is the draw's own. */
function iaiCut(P, att, S, k) {
  const g = P.game, last = k >= S.n - 1, tp = att.position, C = IAI_CUTS;
  S.i = k;
  const rx = -S.dz, rz = S.dx; // (his right: the way the draw went)
  const deg = last ? 0 : C.deg[k % C.deg.length], an = (deg * Math.PI) / 180, ca = Math.cos(an), sa = Math.sin(an);
  const h = last ? C.lastH : C.h[k % C.h.length];
  const pt = { x: tp.x, y: fin(tp.y) + h, z: tp.z };
  // the cut's line: from his left across to the contact on his right side of centre (the hit effect reads the last
  // point as the contact and the way into it as the blade's sweep)
  const ux = rx * ca, uy = sa, uz = rz * ca, half = C.len / 2;
  S.cutD.x = rx;
  S.cutD.z = rz;
  const N = 6;
  for (let j = 0; j < N; j++) {
    const t = -half + (half - 0.05) * (j / (N - 1));
    S.path[j * 3] = pt.x + ux * t;
    S.path[j * 3 + 1] = pt.y + uy * t;
    S.path[j * 3 + 2] = pt.z + uz * t;
  }
  S.pathN = N;
  S.rip.damage = deathblowDamage(S.n)[last ? 1 : 0];
  const out = deathblowTakeHit(P, pt, {});
  out.cut = { x: ux, z: uz };
  let dealt = out.damage;
  try {
    const r2 = att.takeHit(out);
    if (Number.isFinite(r2)) dealt = r2;
  } catch (err) {
    console.error('[deathblow] iai cut failed', err);
    return false;
  }
  deathblowLanded(P, dealt);
  if (!last) { // (the cuts come all at once: a short freeze each, not the combo's growing pause)
    g.hitstopTimer = IAI.cutHold;
    S.holdT = 0;
    S.easeT = 0;
  }
  return true;
}

/** The run-through: true while the finisher's contact must wait (its tip not yet `deep` m past his centre, before the
 *  end of its active part). player._tryHit asks it. */
export function deathblowWaits(P) {
  const S = P.db, a = P.atk, att = S?.att;
  if (a?.rip?.db && S?.iai && !a.hit) return true; // (the iai's cuts are its own: tickIai)
  if (!thruFin() || !a?.rip?.db || !att || S.i < S.n - 1 || a.hit) return false;
  if (a.t >= a.def.windup + a.def.active * 0.95) return false;
  P._bladePoint?.(1, V);
  const past = (V.x - att.position.x) * S.dx + (V.z - att.position.z) * S.dz;
  return !(past >= DB_THROUGH.deep);
}

/** What `_applyHit` puts to the duelist's takeHit for a blow. */
export function deathblowTakeHit(P, point, out) {
  const S = P.db, p = P.position, last = S.i >= S.n - 1;
  out.damage = S.rip.damage;
  out.part = 'body';
  out.point = point;
  out.dir = S.iai && S.cutD ? { x: S.cutD.x, z: S.cutD.z } : { x: S.dx, z: S.dz };
  out.heavy = true;
  out.crit = true;
  out.exact = true;
  out.posture = 0;
  out.flash = S.rc ? DEFENSE.deathblow.read.hurtFlash : DEFENSE.deathblow.flash;
  out.reel = last ? 2 : 1;
  out.spare = !last; // (he lives until the last blow: duelist.takeHit keeps him at 1 hp; the owner's call, 2026-12-06)
  // the read: he stays thrown open while the break's reel runs (keepOpen); every blow drives him back (shove)
  out.keepOpen = S.rb;
  out.shove = S.rs && !last ? DEFENSE.deathblow.read.shove : 0;
  // the weight: every blow drives him back further than the one before (the finisher's stagger is its reel 2)
  if (dbWeight() && !last) out.shove = lerp(DEFENSE.deathblow.weight.shove[0], DEFENSE.deathblow.weight.shove[1], weightK(S.i, S.n));
  const LW = lanceWeight(); // (?dbLance=j: driven back further)
  if (LW && !last) out.shove *= LW.shove;
  if (last) out.away = { x: p.x, z: p.z };
  if (S.iai) out.shove = 0; // (the cuts all at once: he stays where he is)
  // (the iai's last: he is knocked BACKWARDS, front to back along the zip, the way the beam leaves his back; the owner,
  // round 4: "the blow impact is from front to back so the boss needs to be knocked backwards". Round 3 threw him to
  // his side, the way the draw went)
  if (last && S.iai && S.att?.position) {
    out.away = { x: S.att.position.x - S.dx, z: S.att.position.z - S.dz };
    out.dir = { x: S.dx, z: S.dz };
  }
  if (last && !lanceBeamThrough() && !ownFin()) out.slam = 1; // (the last blow may throw a duelist into the set: ?slam=a, duelist/slam.js; not under the beam ending, which drives him back itself)
  S.point.x = point.x;
  S.point.y = point.y;
  S.point.z = point.z;
  return out;
}

const ANG = [NaN, NaN];
const IAI_BEAM = { x: 0, z: 1, set(x, z) { this.x = x; this.z = z; return this; } };
/** A blow's contact weight and its events (after `_applyHit` dealt `dealt`), and the hit effect. */
export function deathblowLanded(P, dealt) {
  const S = P.db, D = DEFENSE.deathblow, R = DEFENSE.riposteCut, g = P.game, G = DEFENSE.flurry.ground, PL = DEFENSE.plunge;
  const n = S.n, i = S.i, last = i >= n - 1;
  let k = last ? D.wLast : D.wMid * (0.7 + 0.6 * (i / Math.max(1, n - 1))); // (each blow heavier than the last)
  if (dbWeight()) k *= lerp(D.weight.kick[0], D.weight.kick[1], weightK(i, n));
  dealt = fin(dealt);
  S.dealt += dealt;
  const LW = lanceWeight(); // (?dbLance=j: a heavier blow on the camera, and his body jolted harder)
  g.shake?.(Math.min(1, (PL.impactShake + R.shakePerN * n) * k * (LW ? LW.shake : 1)) * G.shake);
  g.punch?.((R.punch + R.punchPerN * n) * k * G.kick * (LW ? LW.punch : 1));
  P.anim?.kickCoat?.(1.1, P.anim.noise);
  // the hit-pause: the world and the hero stand still for exactly `hold` real s (the foe's own crit freeze and the
  // contact's own are replaced by it), the blade inside him; the ease follows it
  const hold = blowStop(i, n);
  g.hitstopTimer = hold;
  g.hitstopScale = D.holdScale;
  S.holdT = hold;
  S.easeLast = last && dbWeight(); // (the weight: the finisher follows through slowly)
  S.easeT = S.easeLast ? D.weight.finEase.dur : D.ease.dur;
  // his body jolts with every blow (the finisher's stagger is takeHit's reel 2)
  const att = S.att;
  if (att && Number.isFinite(att.jolt)) att.jolt = Math.max(att.jolt, last ? 1.2 : D.jolt * (LW ? LW.jolt : 1));
  P._emit('player:flurryHit', { n: i + 1, of: n, last, damage: dealt, planted: true });
  // the iai's last cut: today's ending (the kill frame's burst, its black and white, the beam) goes out of his BACK,
  // along the zip (killFrame.js aims from the hero to him, and the hero now stands behind him); the beam stops short of
  // the hero (killLance.js iaiRoom). Round 3 sent it out of his side (the owner, round 4: "the beam comes behind the boss")
  if (last && S.iai && g.killFrame?.d) {
    g.killFrame.d.x = S.dx;
    g.killFrame.d.z = S.dz;
  }
  // the hit effect at the contact: the blade's own direction, its swing in the screen
  let a0 = NaN, a1 = NaN;
  const cam = g.camera, pt = S.point;
  if (cam?.isCamera) {
    V.set(pt.x, pt.y, pt.z).project(cam);
    if (Number.isFinite(V.x + V.y)) {
      const asp = fin(cam.aspect, 1);
      swingAngles(S, V.x, V.y, asp, fin(g.time, 0), ANG);
      a0 = ANG[0];
      a1 = ANG[1];
    }
  }
  // the blade's sweep: the tip's world points to the contact (the last is at contact), the hilt at contact
  samplePath(P, true);
  // (the last point is the contact itself: the hit point on him, which the tip's own last position is near)
  if (S.pathN >= PATH_MAX) S.pathN--;
  S.path[S.pathN * 3] = pt.x;
  S.path[S.pathN * 3 + 1] = pt.y;
  S.path[S.pathN * 3 + 2] = pt.z;
  S.pathN++;
  if (S.pathN < 2) { // (a contact in the swing's first step: one point back along the bearing)
    if (S.pathN < 1) { S.path[0] = pt.x; S.path[1] = pt.y; S.path[2] = pt.z; }
    S.path[3] = S.path[0];
    S.path[4] = S.path[1];
    S.path[5] = S.path[2];
    S.path[0] -= S.dx * 0.5;
    S.path[2] -= S.dz * 0.5;
    S.pathN = 2;
  }
  S.hitLog.push({ n: i + 1, k: S.pathN, end: Math.hypot(S.path[S.pathN * 3 - 3] - pt.x, S.path[S.pathN * 3 - 2] - pt.y, S.path[S.pathN * 3 - 1] - pt.z), hold });
  const hilt = P.sweep?.valid ? P._bladePoint(0, V) : null;
  const base = { x: fin(hilt?.x, pt.x), y: fin(hilt?.y, pt.y), z: fin(hilt?.z, pt.z) };
  try {
    const o = { x: pt.x, y: pt.y, z: pt.z, dx: S.iai ? S.cutD.x : S.dx, dz: S.iai ? S.cutD.z : S.dz, i: i + 1, n, last, a0, a1, thrust: S.moveOf?.kind === 'thrust', path: S.path.subarray(0, S.pathN * 3), base, hold, clean: S.rc, bare: deathblowBareHit(P),
      // (the iai: its cuts' lines for ?iaiBurst=c, and its last one's beam front to back along the zip)
      iai: !!S.iai, beam: S.iai && last ? IAI_BEAM.set(S.dx, S.dz) : null, cuts: S.iai ? IAI_CUTS.deg : null, cutH: S.iai ? IAI_CUTS.h : null, cutY0: IAI_CUTS.lastH };
    deathblowHit?.(g, o);
    g.killFrame?.blow?.(o); // (?dbLance=f: the lance on every blow, killFrame.js / killLance.js; the iai's cuts too: the owner wants today's streak on them)
  } catch (err) {
    console.error('[deathblow] fx failed', err);
  }
  deathblowMatrixHit?.(g, { last, hold, i: i + 1, n });
}
