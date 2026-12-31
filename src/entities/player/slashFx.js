// THE INSTANT SLASH (ADR-240; the owner, 2026-11-26: "use the current production auto attack combo and remove
// the curvy slashes with the instant slashes", for every attack and the flurry). Where the blade passed,
// ONE STRAIGHT LINE hangs for a moment instead of the curved crescent (fx.js `trail`): thin, sharp at both
// ends, white-hot in the middle, cooling the way the arc cools; the eye gets the line, not the swing. Drawn
// with the arc's own strokes (fx.js `|` strokes in the additive pool, its colours), so it is the same ink as
// the arc it replaces. `?slash=arc` (the Lab's `slash` button) draws the crescent as before.
//
// The line IS the blade's cut, and it comes WITH the swing: the blade's drawn point is followed frame by frame;
// on the first frame the swing has ended (the point slows past its fastest step: SWING) the line is
// drawn through where the point was as the swing began and where it is now, carried on past each end. Its
// angle, height and place are the blade's own, from every side. Per attack, from what it is (combat.js defs,
// the look the animator picked):
//   a cut     the chord of the swing (above)
//   a turn    (the picked look's `spin`: the whirl, the rising whirl, Whirling Tempest) three straight cuts
//             round him between points evenly along the swing, drawn together as it ends
//   a thrust  (a clip whose `line` is 'point', or a `thrust` def: the stab, the heavy thrust, the execution)
//             a short streak straight on off the point, along the blade, as the thrust stops
// The look (SLASH): 'light' for a light attack, 'heavy' for a heavy one (`heavy` on the def: the slam, the
// heavies, the charged cleave, One Breath, the execution): the heavy arc's violet, longer and thicker, the
// camera kicked along the cut with a small shake. Nothing on a dead hero, no allocation a frame, no
// Math.random. The lines were first drawn for the instant cuts of ADR-233 (PR 118, closed); this is their
// drawing, driven by the production attacks.

import { SWINGS } from './swings.js';
import { DIM } from './model.js';
import { ARC_TONE } from './fx.js';
import { HERO_LOOKS } from './gear/looks.js';
import * as THREE from 'three';

const _pv = new THREE.Vector3(), _fw = new THREE.Vector3(), _OUT = [0, 0, 0];
const clampN = (x, a, b) => (x < a ? a : x > b ? b : x);
const _AX = new Float32Array(24); // (_clear: his body's lines on the screen, feet / chest / crown)
/** The distance between two segments in the plane (p0 p1, q0 q1). */
function segDist(p0x, p0y, p1x, p1y, q0x, q0y, q1x, q1y) {
  const pt = (x, y, ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l > 0 ? clampN(((x - ax) * dx + (y - ay) * dy) / l, 0, 1) : 0;
    return Math.hypot(x - ax - dx * t, y - ay - dy * t);
  };
  // (crossing segments: 0)
  const o = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  const d1 = o(p0x, p0y, p1x, p1y, q0x, q0y), d2 = o(p0x, p0y, p1x, p1y, q1x, q1y), d3 = o(q0x, q0y, q1x, q1y, p0x, p0y), d4 = o(q0x, q0y, q1x, q1y, p1x, p1y);
  if (d1 * d2 < 0 && d3 * d4 < 0) return 0;
  return Math.min(pt(q0x, q0y, p0x, p0y, p1x, p1y), pt(q1x, q1y, p0x, p0y, p1x, p1y), pt(p0x, p0y, q0x, q0y, q1x, q1y), pt(p1x, p1y, q0x, q0y, q1x, q1y));
}

/** 'line' (the default): the instant slash; 'arc': the curved crescent as before. */
export const SLASH_IDS = ['line', 'arc'];
let slashNow = 'line';
export const slashMode = () => slashNow;
/** Pick the look of every swing's mark; false for an unknown id. */
export function setSlash(m) {
  if (!SLASH_IDS.includes(m)) return false;
  slashNow = m;
  return true;
}
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('slash') : null;
  if (q) setSlash(q);
}

/** THE ENDING SLASH (the owner, 2026-11-26: "I didn't mean the instant slash is showing the sword swing, it should
 *  show at the end like an ending slash feel"; shown all three places and both timings, they picked enemy, as the
 *  swing ends). Where the line is drawn once the swing has ended, the way the sword crossed the screen:
 *    enemy   across what it hit, centred on the contact; a whiff: a shorter line at the target place (default)
 *    target  through the space ahead of him where the foe stands (END.ahead m out, at the cut's height)
 *    body    across him, centred on his chest
 *    blade   along the blade's own path (the first instant slash: the chord of the swing)
 *  and when: '0' as the swing ends (default), 'beat' END.beat s later (the 'already cut' beat, the pose held). */
export const PLACE_IDS = ['sweep', 'enemy', 'target', 'body', 'blade'];
export const BEAT_IDS = ['0', 'beat'];
// THE SWEEP (ADR-292, the default; the owner, 2026-11-28: "the instant slashes coming from the auto attacks don't
// look accurate based on the sword swing. make sure it looks good and accurate no matter which camera view the
// player is facing"). Measured: on a whiff `enemy` hung the line END.ahead (1.9 m) out in front of him, which the
// camera behind him draws ABOVE his head (the finisher's violet band floated a body's height over a blade that
// ended at his hip), and its 3.6 - 5.6 m ran far past the steel; its way was the hand's, not the blade's. The
// sweep is the steel's own path ON THE SCREEN, read through the camera's projection so it holds from every side:
//   way     the weighted sum of the screen steps of three points along the blade (SWEEP.along: near the hand,
//           the middle, the drawn point), each step weighted by the square of the point's speed that frame (the
//           fast cut decides it, not the slow raise before it)
//   place   across: the speed-weighted middle of where those points passed; along: from the first to the last
//           place the steel reached while it was moving fast, carried SWEEP.ext of that past each end
//   depth   the blade's middle at the fastest frame (a landed blow: the contact, and the line is moved across to
//           run through it, so it still cuts through what it hit)
// It is laid in the screen's plane at that depth: what the eye saw the sword do is where the slash is.
// (the owner's baseline before, 2026-11-26: "combo A with the slash on the enemy", as the swing ends: `enemy`)
let placeNow = 'sweep', beatNow = '0';
export const placeMode = () => placeNow;
export const beatMode = () => beatNow;
export function setPlace(m) {
  if (!PLACE_IDS.includes(m)) return false;
  placeNow = m;
  return true;
}
export function setBeat(m) {
  const id = String(m);
  if (!BEAT_IDS.includes(id)) return false;
  beatNow = id;
  return true;
}
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  if (q?.get('endslash')) setPlace(q.get('endslash'));
  if (q?.get('endbeat')) setBeat(q.get('endbeat'));
}
/** The ending slash's numbers: `ahead` (m, × his scale) the target place in front of him, `y` the height
 *  range of its middle (m), `len` [light, heavy] its length (m), `thrust` a thrust's, `miss` × the length of
 *  an enemy-placed whiff, `beat` (s) the pause before it in 'beat', `star` (rad) how far a turn's three cuts
 *  are fanned round their middle. */
export const END = { ahead: 1.9, y: [0.55, 1.7], len: [3.6, 5.6, 5.6], thrust: 2.4, miss: 0.6, beat: 0.12, star: 0, at: 0.2, reveal: 3, step: 1 / 60 };
// (`at`: the point along the blade, from its base to its drawn point, whose way across the screen is the
// slash's direction: near the hand, so a blade raised overhead with its point back toward the camera still
// reads as the swing does, from where the sword came down to where it went; `reveal` pieces drawn `step` s
// apart, from the swing's start to its end: the slash runs the way the sword did)
const NP = 24; // ending slashes' pieces waiting for their time
/** The sweep's numbers: `along` the points on the blade (0 its base, 1 the drawn point) whose path is read,
 *  `fast` x the fastest step a frame counts as the cut (its place), `ext` the share carried on past each end,
 *  `len` [light, heavy] [shortest, longest] (m, x his scale), `thrust` a thrust streak's length (m). */
// (the owner, 2026-11-29: "the slashes show up way too close to the sword and character and the slashes are a bit
// too short. Space it out a bit more so it looks more natural": the points read reach out past the drawn point (was
// 0.25 / 0.6 / 1, the steel itself), the line runs on further past its ends (ext 0.18) and is longer (light 1.1 - 2.6,
// heavy 1.6 - 3.4), and it is moved `out` [light, heavy] m (x his scale) off him, across its own way in the
// screen's plane, on the side away from his chest; ?slashSpace=old the sweep as before)
// (the owner, after the playtest: "make the slashes little bit shorter in height. its still way too close to the
// character. the slashes and the character should never overlap. the heavy slash is too short and placement and how it
// looks doesn't match well with the swing and overlaps with the character": the light lines shorter (1.4 - 2.9), the
// heavy longer (3.2 - 5.4) and drawn on the chord of the blade's own cut (_chord, as the cleave's), its thrust's streak
// `heavyThrust` x the light's; every line kept clear of his body on the screen (`body` m round the line from his feet
// to the top of his head, `gap` m more; _clear))
export const SWEEP_OLD = { along: [0.25, 0.6, 1], fast: 0.35, ext: 0.18, len: [[1.1, 2.6], [1.6, 3.4], [1.6, 3.4]], thrust: 1.2, heavyThrust: 1.4, out: [0, 0, 0], finisher: false, root: false, lead: 0.5, front: 0, chord: false, body: 0, gap: [0, 0, 0], nudge: 0, beside: null, lift: 0, chordLead: 0.5 };
// (the owner, after the next playtest: "the 4th thrust slash needs to show up next to the blade not in front. the heavy
// slash make it longer, still too short": a light thrust's streak lies beside the blade (`beside`: `off` m across on the
// screen, on the side away from him; as long as the blade x `len[1]`, at least `len[0]` m; centred `at` along it from
// the hand), the heavy lines 4.4 - 6.6 m (were 3.2 - 5.4), a heavy thrust's streak x 2.6 the light's (1.8))
// (after the next playtest: "bottom 4th attack doesnt look like its next to the blade ... heavy thrust slash needs to
// show near the blade not in front": every thrust's streak lies beside its blade (`beside.len` [light, heavy]) and is
// not moved off his body (it follows the blade, which crosses him); the 5th hit a `finisher` line on the blade's path
// across the screen (the sweep, 2.4 - 3.8 m), not the heavy's chord: "the 5th attack looks a bit off when attacking
// upwards with back to the camera (its way too far to the right). 5th attack attacking to the left motion doesnt match
// with the blade")
export const SWEEP_NEW = { along: [0.5, 0.85, 1.2], fast: 0.35, ext: 0.3, len: [[1.4, 2.9], [4.4, 6.6], [2.4, 3.8]], thrust: 1.5, heavyThrust: 2.6, finisher: true, beside: { off: 0.17, len: [[1.3, 1.35], [1.9, 1.8]], at: 0.75 }, lift: 1.4, tipAt: 0.85, tipExt: 0.15, tipFast: 0.15, cleaveNudge: 4, ringNudge: 6, frontal: { f: 1.3, side: 0.5, y: [0.7, 1.4], len: 0.8, fwd: 0.6 }, chordLead: 0.6, out: [0.22, 0.3, 0.08], root: true, lead: 0.8, front: 0.2, chord: true, body: 0.36, gap: [0.3, 0.3, 0.12], feet: 0.12, crown: 0.3, nudge: 0.8 };
export const SWEEP = (() => {
  try {
    return typeof location !== 'undefined' && new URLSearchParams(location.search).get('slashSpace') === 'old' ? SWEEP_OLD : SWEEP_NEW;
  } catch {
    return SWEEP_NEW;
  }
})();
// (the charged cleave's line: `tip` (default; after the playtest: "while facing down to the camera, the heavy hold slash
// looks a bit off") where the blade's point went on the screen, as the finisher's, moved aside to the side the blade
// ended on and never behind him; `?cleaveLine=chord` laid across the screen through its cut's middle (facing the camera
// it ran off the bottom of the picture); `sweep` the blade's path as the other cuts)
const CLEAVE_LINE = (() => {
  try {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cleaveLine') : null;
    return q === 'sweep' || q === 'chord' || q === 'tip' ? q : 'front';
  } catch {
    return 'front';
  }
})();
const _sa = new THREE.Vector3(), _sb = new THREE.Vector3(), _sp = new THREE.Vector3(), _ca = new THREE.Vector3(), _cb = new THREE.Vector3();

/** The line's looks: strokes, their size at the middle (m), life (s) at the ends … the middle, the
 *  four-frame flash, the hairline that outlasts it, the colours (the arc's: white-hot → its core → the
 *  colour it cools to); `ext` the share of the recorded stretch it is carried on past each end, `min` the
 *  shortest line (m), `max` the longest; `rows` strokes side by side (`gap` m apart on the screen's plane;
 *  the outer ones `outer` × the size, in `edge`'s colour); `hold` the share of its size a stroke still has
 *  at the end of its life and `fade` its opacity then; `kick` the camera's kick along the cut (m) and the
 *  shake on the frame it is drawn; `over` (m): carried on no higher than this over the higher of its two
 *  points, × (1 − its steepness²) (a cut straight down never draws a pillar into the sky); `floor` (m) the
 *  line never goes under; `thrust` (m) a thrust's streak; `ring` the turn's cuts. */
export const SLASH = {
  light: {
    n: 30, size: 0.13, life: [0.14, 0.3], flash: { size: 0.19, life: 0.05 }, hair: { size: 0.045, life: 0.95, alpha: 0.7 },
    hot: [3.0, 3.5, 4.3], core: ARC_TONE.light.core, end: ARC_TONE.light.end, ext: 0.35, min: 1.5, max: 4.2,
    rows: 1, gap: 0, outer: 1, hold: 0.12, fade: 0, kick: null, over: 1.6,
  },
  heavy: {
    n: 44, size: 0.2, life: [0.24, 0.42], flash: { size: 0.26, life: 0.05 }, hair: { size: 0.07, life: 1.3, alpha: 0.8 },
    hot: [2.6, 2.6, 3.6], core: ARC_TONE.heavy.core, end: ARC_TONE.heavy.end, ext: 0.6, min: 3.0, max: 7.0,
    rows: 3, gap: 0.07, outer: 0.8, edge: [0.95, 0.32, 2.5], hold: 0.6, fade: 0.25, kick: { m: 0.08, shake: 0.12 }, over: 2.0,
  },
  finisher: {
    n: 38, size: 0.17, life: [0.2, 0.36], flash: { size: 0.23, life: 0.05 }, hair: { size: 0.06, life: 1.1, alpha: 0.75 },
    hot: [2.6, 2.6, 3.6], core: ARC_TONE.heavy.core, end: ARC_TONE.heavy.end, ext: 0.45, min: 2.2, max: 5.0,
    rows: 1, gap: 0, outer: 1, hold: 0.4, fade: 0.15, kick: { m: 0.06, shake: 0.08 }, over: 1.8,
  },
  floor: 0.08,
  thrust: 0.9,
  ring: 3,
};
// (the finisher, the light chain's 5th hit: the heavy's colours in one line, between the two in weight; the owner,
// after the playtest: "3 lines is too much for the 5th attack. just make it more subtle stronger looking slash without
// making it too much of a distraction"; it reads to the outfit's tint and to callers as a heavy line)
const LOOKS = ['light', 'heavy', 'finisher'];
const LOOK_NAME = ['light', 'heavy', 'heavy'];
/** When the line is drawn: the swing is followed from `from` × the windup; its fastest frame is looked for
 *  from `peakFrom` × the windup (the active window on); the swing has ended on the first frame after it whose point moves under `end`
 *  of that (the line is drawn then, with the blade); the line starts where the point was just before the
 *  first frame moving `start` of it; at the latest `late` of the recovery in. (The owner, 2026-11-26: the
 *  lines "look out of place and a bit lagged. it should show as soon as the animation swing ends": they
 *  were drawn at the end of the active window, from the frame before it opened.) */
export const SWING = { from: 0.5, peakFrom: 1, end: 0.8, start: 0.3, late: 0.35, bite: 0.1, half: 0.5 };
const NB = 64; // frames of the point kept (a swing from late in its windup to its end)

export class SlashFx {
  constructor(player) {
    this.p = player;
    this.game = player.game;
    this.rec = null; // the attack record the line belongs to
    this.kind = 0; // 0 a cut, 1 a turn, 2 a thrust
    this.look = 0;
    this.camLift = false; // (_fore: the streak of a thrust that turns up toward the camera)
    this.st = 0; // 0 following the swing, 2 drawn
    this.T = [0, 0, 0];
    this.H = [0, 0, 0];
    this.buf = new Float32Array(NB * 3); // the point, frame by frame
    this.mid = new Float32Array(NB * 3); // … and the blade near the hand (END.at): the swing's way on the screen
    this.base = new Float32Array(NB * 3); // … and the blade's base (the sweep: points along the steel)
    this.spd = new Float32Array(NB); // … and how far it moved that frame
    this.root = new Float32Array(NB * 3); // … and where he stood (SWEEP.root: the swing read in his own frame)
    this.ahead = 0; // (m he is still carried forward when the line is drawn: _clear)
    this.wait = -1; // (a dashing attack's swing end, kept until the dash stops: st 1)
    this.yaw = new Float32Array(NB); // … and which way he faced
    this.nb = 0;
    this.peak = 0; // the fastest frame's step, and its index
    this.pi = -1;
    this.lastT = -1;
    this.pend = new Float32Array(NP * 13); // ax ay az bx by bz, the time it is drawn at, thrust, kick, look, the piece [f0, f1), kind
    this._dly = 0;
    this.np = 0;
    this.hitRec = null; // the attack that landed, and where (the enemy place)
    this.hit = [0, 0, 0];
    player.game?.events?.on?.('player:hitDragon', (e) => {
      const at = this.p.atk, q = e?.point;
      if (!at || !q || !Number.isFinite(q.x + q.y + q.z) || this.hitRec === at) return;
      this.hitRec = at;
      this.hit[0] = q.x;
      this.hit[1] = q.y;
      this.hit[2] = q.z;
    });
    this.lines = 0; // drawn so far (tests)
    this.last = new Float32Array(8); // the last line drawn: its ends, heavy, the kind (tests)
    this.kicks = 0;
    /** Tests: (ax, ay, az, bx, by, bz, look, kind) as each line is decided. */
    this.onLine = null;
    this._o = { x: 0, y: 0, z: 0, life: 0.2, size: 0.1, sizeEnd: 0.02, glyph: '|', rot: 0, stretch: 1, color: SLASH.light.core, colorEnd: SLASH.light.end, alpha: 1, alphaEnd: 0, drag: 0 };
  }

  /** Does this attack draw its line here (player.js: then no crescent behind the blade)? */
  owns(at) {
    // (a deathblow's swing draws no blade line of its own, neither this line nor the arc: the owner found the
    // big slashes across the screen distracting; the deathblow's hit effect marks the cut, deathblowFx.js)
    if (at?.rip?.db) return true;
    return slashNow === 'line' && !!at?.def;
  }

  _blade() {
    const e = (this.p.rig?.blade ?? this.p.rig?.sword)?.matrixWorld?.elements;
    if (!e) return false;
    // (the DRAWN point, model.js: the line sits on the steel the eye sees, not on the hit's reach past it)
    const zt = DIM.drawnTip, zh = DIM.bladeBase, T = this.T, H = this.H;
    T[0] = e[8] * zt + e[12];
    T[1] = e[9] * zt + e[13];
    T[2] = e[10] * zt + e[14];
    H[0] = e[8] * zh + e[12];
    H[1] = e[9] * zh + e[13];
    H[2] = e[10] * zh + e[14];
    return Number.isFinite(T[0] + T[1] + T[2] + H[0] + H[1] + H[2]);
  }

  /** Per frame, after the pose and the sweep (player.js _combat). */
  update() {
    if (this.np) this._flush();
    const P = this.p, at = P.atk, d = at?.def;
    if (slashNow !== 'line' || !(P.hp > 0) || !d || (P.state !== 'attack' && P.state !== 'heavy') || at.pending || at.rip?.db) {
      this.rec = null;
      return;
    }
    if (!this._blade()) return;
    if (this.rec !== at) {
      this.rec = at;
      this.st = 0;
      this.nb = 0;
      this.peak = 0;
      this.pi = -1;
      this.lastT = -1;
      // what it is: the look the animator picked (a variant may turn or not)
      const an = P.anim?.atkDef === d && P.anim.atkAnim ? P.anim.atkAnim : d.anim;
      const C = an?.clip ? SWINGS[an.clip] : null;
      this.kind = d.kind === 'thrust' || an?.kind === 'thrust' || C?.line === 'point' ? 2 : an?.spin ? 1 : 0;
      this.camLift = C?.camLift > 0; // (a thrust that turns up toward the camera: its streak foreshortened, _streak)
      // (the finisher's one line: the light chain's 5th hit and the heavy branches off it, Rising Crescent ...
      // Earthbreaker, their cuts and Whirling Tempest's turn; the owner, after the playtest: "the heavy attack slashes
      // input during a light attack slashes all look wrong"; the charged cleave and the thrusts keep the heavy's)
      const thrustD = d.kind === 'thrust' || an?.kind === 'thrust' || C?.line === 'point';
      this.look = d.heavy ? (SWEEP.finisher && ((d.combo === 5 && d.button !== 'heavy') || (d.button === 'heavy' && (d.combo | 0) >= 1 && d.kind !== 'cleave' && !thrustD)) ? 2 : 1) : 0;
    }
    const W = d.windup, Ac = d.active, R = d.recovery, t = at.t;
    // (the point is followed from late in the windup; a frozen frame, the hit-pause, moves nothing)
    if (this.st === 1) {
      if (t >= W + Ac) this._finish(at, d, t, W, Ac, Math.min(this.wait, this.nb - 1));
      return;
    }
    if (this.st === 2 || t < SWING.from * W || t === this.lastT) return;
    this.lastT = t;
    const T = this.T, B = this.buf, n = this.nb;
    // (how far the point moved this frame; with SWEEP.root in his own frame: a dash's travel is no part of the swing,
    // so its end is read where the blade's own cut ends. Read in the world the cleave's dash, 0.28 m a frame, hid
    // the blade slowing at the bottom: its line was decided halfway down)
    const Rp = P.position, Ro = this.root, own = SWEEP.root && n > 0;
    const sp = n > 0 ? Math.hypot(T[0] - B[n * 3 - 3] - (own ? Rp.x - Ro[n * 3 - 3] : 0), T[1] - B[n * 3 - 2] - (own ? Rp.y - Ro[n * 3 - 2] : 0), T[2] - B[n * 3 - 1] - (own ? Rp.z - Ro[n * 3 - 1] : 0)) : 0;
    if (n < NB) {
      B[n * 3] = T[0];
      B[n * 3 + 1] = T[1];
      B[n * 3 + 2] = T[2];
      const H = this.H, M = this.mid, f = END.at;
      for (let c = 0; c < 3; c++) M[n * 3 + c] = H[c] + (T[c] - H[c]) * f;
      for (let c = 0; c < 3; c++) this.base[n * 3 + c] = H[c];
      this.root[n * 3] = Rp.x;
      this.root[n * 3 + 1] = Rp.y;
      this.root[n * 3 + 2] = Rp.z;
      this.yaw[n] = P.yaw ?? 0;
      this.spd[n] = sp;
      this.nb = n + 1;
    }
    // the swing: its fastest frame from the windup's end on; it has ENDED on the first frame after that
    // peak (the cut proper: from the active window on) whose point moves under SWING.end of it (at the latest SWING.late of the recovery in)
    if (t >= SWING.peakFrom * W && sp > this.peak) {
      this.peak = sp;
      this.pi = this.nb - 1;
    }
    // (not while a landed blow's bite holds the blade, anim.js BITE: the hit-pause and the bite slow it for a
    // few frames at the contact; read as the swing's end, the line came at the contact from the windup's last
    // motion only: a chop's raise drew its line upward)
    const biting = at.hitAt >= 0 && t - at.hitAt < SWING.bite;
    // (and not before SWING.half of the active window: the charged cleave's windup is 0.08 s, and its clip's first
    // frames jump from the coil; with the dash taken out, that jump read as the fastest frame and the swing ended there)
    const ended = !biting && this.pi >= 0 && this.nb - 1 > this.pi && sp < SWING.end * this.peak && (!SWEEP.root || t >= W + SWING.half * Ac);
    if (!ended && t < W + Ac + SWING.late * R && this.nb < NB) return;
    // (a dashing attack, the charged cleave: drawn once the dash has carried him to where he stops, so the line is laid
    // round where he ends up, in front of him; the swing's frames up to its end are kept. Decided as the swing ended,
    // the dash still carried him 1 - 2 m on, into his own slash)
    if (SWEEP.root && d.dash && t < W + Ac) {
      this.st = 1;
      this.wait = this.nb - 1;
      return;
    }
    this._finish(at, d, t, W, Ac, this.nb - 1);
  }

  /** The swing has ended (its kept frames up to `e`): its line is decided and drawn. */
  _finish(at, d, t, W, Ac, e) {
    const P = this.p;
    this.st = 2;
    if (!(this.peak > 0) || P.game?.shotCut?.quiets(at)) return; // (a swing at a shot draws its own cut, on the shot: combat/shotcut)
    // (how much farther the attack still carries him forward, player.js's root travel: the dash's front-loaded
    // law, a travelling light's dying one; _clear keeps the line clear of where he is going, not only where he is)
    this.ahead = 0;
    {
      const tr = Number.isFinite(at.travel) ? at.travel : 0;
      if (tr > 0 && d.dash && Ac > 0) {
        const u = clampN((t - W) / Ac, 0, 1);
        this.ahead = tr * (1.5 * (1 - u) - (1 - u * u) / 2);
      } else if (tr > 0 && !at.pending) {
        const T2 = W + Ac, u = clampN(t / T2, 0, 1);
        this.ahead = tr * (1.4 * (1 - u) - 0.4 * (1 - u * u));
      }
      if (!(this.ahead > 0)) this.ahead = 0;
    }
    // (the swing in his own frame: every kept frame carried on by how far he has moved since, so a dash or a lunge
    // does not lay his travel into the cut. The charged cleave dashes 2 - 3.6 m through its swing: read in the world
    // its line ran flat along the dash and began behind him, though the blade cut down across his front. The
    // owner: "The heavy charge attack slash also needs to slash / direction to match with the sword swing, and not
    // spawn behind the character")
    // (and turned by how far he has turned since: the charge turns him toward the aim as he dashes)
    if (SWEEP.root) {
      const Rp = this.p.position, Ro = this.root, Y = this.yaw, yN = this.p.yaw ?? 0;
      for (let i = 0; i < this.nb; i++) {
        const o = i * 3, dy = Rp.y - Ro[o + 1], a = yN - Y[i], c = Math.cos(a), sn = Math.sin(a);
        if (!Number.isFinite(dy + a + Rp.x + Rp.z)) continue;
        for (const A of [this.buf, this.mid, this.base]) {
          // (a turn round y by a: x' = x cos a + z sin a, z' = -x sin a + z cos a, as the yaw's forward (sin, cos))
          const x = A[o] - Ro[o], z = A[o + 2] - Ro[o + 2];
          A[o] = Rp.x + x * c + z * sn;
          A[o + 1] += dy;
          A[o + 2] = Rp.z - x * sn + z * c;
        }
      }
    }
    // the cut: from the first frame moving at least SWING.start of its fastest step (the bite's slow frames inside it
    // count, weighed by speed) to where the point is now
    let s = 0;
    while (s < this.pi && this.spd[s] < SWING.start * this.peak) s++;
    const a = Math.max(0, s - 1);
    if (this.kind === 2) this._streak(SLASH.thrust * (this.look ? 1.4 : 1) * this._fore());
    else if (this.kind === 1) {
      // a turn: three straight cuts between points evenly along the stretch
      // (each moved off his body whole, not cut and carried on: cut, the one that passed before him (Whirling Tempest
      // seen from behind or facing left) ran on a metre and a half off the circle the blade drew; the owner: "the heavy
      // attack instant slash one of them looks off and not following the sword motion properly")
      const k = SLASH.ring;
      this._nudgeK = SWEEP.ringNudge;
      for (let j = 1; j <= k; j++) {
        const i0 = Math.round(a + ((e - a) * (j - 1)) / k), i1 = Math.round(a + ((e - a) * j) / k);
        if (i1 > i0) this._swing(i0, i1, j === 1, (j - 1) * END.reveal * END.step);
      }
      this._nudgeK = 0;
    } else if (this.look === 2 && SWEEP.finisher) {
      // (a cut that ends over or behind him, Rising Crescent facing the camera: the blade's path on the screen)
      if (!this._tipLine(a, e, true)) this._swing(a, e, true, 0);
    }
    else if (SWEEP.root && d.kind === 'cleave' && CLEAVE_LINE === 'front') {
      if (!this._frontal(a, e, true)) this._chord(a, e, true);
    } else if (SWEEP.root && d.kind === 'cleave' && CLEAVE_LINE === 'tip') {
      // (moved aside, not cut, when it would cross him: it runs on beside him the way the blade went)
      this._nudgeK = SWEEP.cleaveNudge;
      this._preferBlade = true;
      const ok = this._tipLine(a, e, true);
      this._nudgeK = 0;
      this._preferBlade = false;
      if (!ok) this._chord(a, e, true);
    }
    else if (SWEEP.root && ((d.kind === 'cleave' && CLEAVE_LINE === 'chord') || (SWEEP.chord && this.look === 1 && d.kind !== 'cleave'))) {
      // (a cut that never comes before him, e.g. Rising Crescent ending over his shoulder: the screen's sweep)
      if (!this._chord(a, e, true)) this._swing(a, e, true, 0);
    } else this._swing(a, e, true, 0);
  }

  /** THE CHARGED CLEAVE'S LINE (`front`, the default; after the playtest: "while facing down to the camera, the heavy
   *  hold slash looks a bit off ... the very short charged heavy slash spawns randomly behind the tower"): in his own
   *  frame, where he stopped, in the upright plane SWEEP.frontal.f m before him: the way the point crossed his front
   *  (its side-to-side and its up-down, the chord from where it began its cut to where it stopped; its run forward
   *  dropped), through the middle of that chord's height and side, held to the heavy's length and lifted off the floor.
   *  Laid on the screen or moved round him, the line could land metres off: behind him, or behind a building near him. */
  _frontal(i0, i1, kick) {
    const P = this.p, Bt = this.buf, Bb = this.base, S = this.spd, f = SWEEP.tipAt, F = SWEEP.frontal;
    if (!(i1 > i0) || !P?.position) return false;
    let top = 0;
    for (let i = i0 + 1; i <= i1; i++) top = Math.max(top, S[i]);
    let s0 = i0;
    while (s0 < i1 && S[s0 + 1] < SWEEP.tipFast * top) s0++;
    const pt = (i, o) => o.set(Bb[i * 3] + (Bt[i * 3] - Bb[i * 3]) * f, Bb[i * 3 + 1] + (Bt[i * 3 + 1] - Bb[i * 3 + 1]) * f, Bb[i * 3 + 2] + (Bt[i * 3 + 2] - Bb[i * 3 + 2]) * f);
    pt(s0, _sa);
    pt(i1, _sb);
    const sc = P.drawScale || 1, Q = P.position, fx = Math.sin(P.yaw ?? 0), fz = Math.cos(P.yaw ?? 0);
    // (his frame: f forward, r to his right (the facing turned a quarter clockwise seen from above), y up)
    const rx = fz, rz = -fx;
    const sa = (_sa.x - Q.x) * rx + (_sa.z - Q.z) * rz, sb = (_sb.x - Q.x) * rx + (_sb.z - Q.z) * rz;
    const fa = (_sa.x - Q.x) * fx + (_sa.z - Q.z) * fz, fb = (_sb.x - Q.x) * fx + (_sb.z - Q.z) * fz;
    // (its run forward kept in part, F.fwd: from the side the line slants the way the cut went, not a bar)
    let ds = sb - sa, dy = _sb.y - _sa.y, df = (fb - fa) * F.fwd;
    const dl = Math.hypot(ds, dy, df);
    if (!(dl > 1e-3)) return false;
    ds /= dl;
    dy /= dl;
    df /= dl;
    const L = SWEEP.len[this.look][0] * sc * F.len;
    const cs = clampN((sa + sb) / 2, -F.side * sc, F.side * sc), cy = clampN((_sa.y + _sb.y) / 2, F.y[0] * sc, F.y[1] * sc), cf = F.f * sc;
    let y0 = cy - (dy * L) / 2, y1 = cy + (dy * L) / 2;
    const lo = Math.min(y0, y1), want = SLASH.floor + 0.12 * sc;
    if (lo < want) {
      y0 += want - lo;
      y1 += want - lo;
    }
    const s0w = cs - (ds * L) / 2, s1w = cs + (ds * L) / 2, f0w = Math.max(SWEEP.front * sc, cf - (df * L) / 2), f1w = Math.max(SWEEP.front * sc, cf + (df * L) / 2);
    const x0 = Q.x + fx * f0w + rx * s0w, z0 = Q.z + fz * f0w + rz * s0w, x1 = Q.x + fx * f1w + rx * s1w, z1 = Q.z + fz * f1w + rz * s1w;
    if (!Number.isFinite(x0 + y0 + z0 + x1 + y1 + z1)) return false;
    this._front = true;
    this._end(x0, Q.y + y0, z0, x1, Q.y + y1, z1, false, kick);
    this._front = false;
    return true;
  }

  /** THE FINISHER'S LINE (the 5th hit): where the blade's point went on the screen, from where it began its fast cut
   *  to where it stopped (a point SWEEP.tipAt along the blade), carried SWEEP.tipExt of that on past each end, held to
   *  the finisher's length, laid in the screen's plane at the depth of the cut's middle; then kept off him (_end). The
   *  sweep's speed-weighted way flattened the slam's arc: from behind its line rode the top of the arc, far to his right;
   *  side-on, the point's diagonal from over his head to his side came out level. */
  _tipLine(i0, i1, kick) {
    const cam = this.game?.camera, Bt = this.buf, Bb = this.base, S = this.spd, f = SWEEP.tipAt;
    if (!cam || !(i1 > i0)) return false;
    let top = 0;
    for (let i = i0 + 1; i <= i1; i++) top = Math.max(top, S[i]);
    let s = i0;
    while (s < i1 && S[s + 1] < SWEEP.tipFast * top) s++;
    const pt = (i, o) => o.set(Bb[i * 3] + (Bt[i * 3] - Bb[i * 3]) * f, Bb[i * 3 + 1] + (Bt[i * 3 + 1] - Bb[i * 3 + 1]) * f, Bb[i * 3 + 2] + (Bt[i * 3 + 2] - Bb[i * 3 + 2]) * f);
    // (only the stretch of it before him: a cut that wraps from behind one side to behind the other, Horizon Cleave's
    // level sweep, drew its chord behind him from the point's first place to its last)
    let ie = i1;
    {
      const P = this.p, fx = Math.sin(P.yaw ?? 0), fz = Math.cos(P.yaw ?? 0), Q = P.position, fm = SWEEP.front * (P.drawScale || 1);
      const fwd = (i) => (pt(i, _sp).x - Q.x) * fx + (_sp.z - Q.z) * fz;
      // (only when it ends behind his front, wrapped round him: a cut that ends before him (the slam) keeps its whole
      // path, the cut at his front after it is laid does the rest)
      if (fwd(ie) < fm) {
        while (s < ie && fwd(s) < fm) s++;
        while (ie > s && fwd(ie) < fm) ie--;
        if (!(ie > s)) return false;
      }
    }
    pt(s, _sa);
    pt(ie, _sb);
    _sp.addVectors(_sa, _sb).multiplyScalar(0.5).project(cam);
    const z = _sp.z, asp = cam.aspect || 1;
    if (!(Math.abs(z) < 1)) return false;
    _sa.project(cam);
    _sb.project(cam);
    let ax = _sa.x * asp, ay = _sa.y, bx = _sb.x * asp, by = _sb.y;
    const e = SWEEP.tipExt;
    const ex = (bx - ax) * e, ey = (by - ay) * e;
    ax -= ex;
    ay -= ey;
    bx += ex;
    by += ey;
    _sa.set(ax / asp, ay, z).unproject(cam);
    _sb.set(bx / asp, by, z).unproject(cam);
    const P = this.p, sc = P.drawScale || 1, [lo, hi] = SWEEP.len[this.look], d = _sa.distanceTo(_sb);
    if (!(d > 1e-3) || !Number.isFinite(d)) return false;
    const L = clampN(d, lo * sc, hi * sc);
    if (L !== d) {
      _pv.subVectors(_sb, _sa).multiplyScalar((L - d) / (2 * d));
      _sa.sub(_pv);
      _sb.add(_pv);
    }
    // (never behind him: the part behind his front (SWEEP.front m before him) is cut off and the rest carried on the
    // other way to the length it had; all of it behind: no line here)
    {
      const fx = Math.sin(P.yaw ?? 0), fz = Math.cos(P.yaw ?? 0), Q = P.position, fm = SWEEP.front * sc;
      const fa = (_sa.x - Q.x) * fx + (_sa.z - Q.z) * fz, fb = (_sb.x - Q.x) * fx + (_sb.z - Q.z) * fz;
      if (fa < fm && fb < fm) return false;
      if (fa < fm || fb < fm) {
        const back = fa < fm ? _sa : _sb, fore = fa < fm ? _sb : _sa, fBack = Math.min(fa, fb), fFore = Math.max(fa, fb);
        back.lerp(fore, (fm - fBack) / (fFore - fBack));
        const l2 = back.distanceTo(fore);
        if (l2 > 1e-4 && l2 < L) fore.add(_pv.subVectors(fore, back).multiplyScalar((L - l2) / l2));
      }
    }
    if (_sa.y < SLASH.floor && _sb.y < SLASH.floor) return false;
    this._front = true;
    this._end(_sa.x, _sa.y, _sa.z, _sb.x, _sb.y, _sb.z, false, kick);
    this._front = false;
    return true;
  }

  /** THE CLEAVE'S CUT (the owner, 2026-11-29: "The heavy charge attack slash also needs to slash / direction to match
   *  with the sword swing, and not spawn behind the character"): the chord of the steel's path a little past the
   *  drawn point (SWEEP.along's last), in his own frame, from where it began to cut to where it ended: from over his
   *  shoulder down across his front. Held to the heavy length, grown the way the sword went (SWEEP.lead). The screen's
   *  sweep read the dash's diagonal from the high game camera as a line along his back. */
  _chord(i0, i1, kick) {
    const Bt = this.buf, Bb = this.base, f = SWEEP.along[SWEEP.along.length - 1];
    if (!(i1 > i0)) return false;
    const pt = (i, o) => o.set(Bb[i * 3] + (Bt[i * 3] - Bb[i * 3]) * f, Bb[i * 3 + 1] + (Bt[i * 3 + 1] - Bb[i * 3 + 1]) * f, Bb[i * 3 + 2] + (Bt[i * 3 + 2] - Bb[i * 3 + 2]) * f);
    pt(i0, _sa);
    pt(i1, _sb);
    const P = this.p, sc = P.drawScale || 1, [lo, hi] = SWEEP.len[1];
    // (in front of him only: the blade starts cocked behind his shoulder, and from some sides the chord began a metre
    // behind his back; it is cut where it crosses SWEEP.front m before him)
    {
      const fx = Math.sin(P.yaw ?? 0), fz = Math.cos(P.yaw ?? 0), Q = P.position, fm = SWEEP.front * sc;
      const fa = (_sa.x - Q.x) * fx + (_sa.z - Q.z) * fz, fb = (_sb.x - Q.x) * fx + (_sb.z - Q.z) * fz;
      if (fb < fm) return false;
      if (fa < fm) _sa.lerp(_sb, (fm - fa) / (fb - fa));
    }
    const d = _sa.distanceTo(_sb);
    if (!(d > 1e-3)) return false;
    const L = clampN(d, lo * sc, hi * sc), fl = SLASH.floor, cam = this.game?.camera;
    // (laid across the screen: through the cut's middle, the way the cut crossed the picture, at full length in the
    // screen's plane. Grown along the cut itself, a cut toward the camera (the cleave facing it) ran its length off the
    // bottom of the picture and drew nothing in sight; SWEEP.chordLead of the growth goes the way the sword went)
    _sp.addVectors(_sa, _sb).multiplyScalar(0.5);
    let way = false;
    if (cam) {
      _ca.copy(_sa).project(cam);
      _cb.copy(_sb).project(cam);
      way = this._screen((_cb.x - _ca.x) * (cam.aspect || 1), _cb.y - _ca.y);
    }
    if (way) _pv.set(_OUT[0], _OUT[1], _OUT[2]);
    else _pv.subVectors(_sb, _sa).normalize();
    const k = SWEEP.chordLead;
    _sa.copy(_sp).addScaledVector(_pv, -L * (1 - k));
    _sb.copy(_sp).addScaledVector(_pv, L * k);
    // (a cut down into the floor keeps its length and its angle: it is lifted, at most SWEEP.lift m, to end just over
    // the floor; cut off there, the cleave's steep line came out 2.4 - 2.9 m, the owner: "still too short")
    {
      const lo2 = Math.min(_sa.y, _sb.y), want = fl + 0.12 * sc;
      if (lo2 < want) {
        const up = Math.min(SWEEP.lift * sc, want - lo2);
        _sa.y += up;
        _sb.y += up;
      }
    }
    // (grown back up the cut, still never behind his front: cut there again)
    {
      const fx = Math.sin(P.yaw ?? 0), fz = Math.cos(P.yaw ?? 0), Q = P.position, fm = SWEEP.front * sc;
      const fa = (_sa.x - Q.x) * fx + (_sa.z - Q.z) * fz, fb = (_sb.x - Q.x) * fx + (_sb.z - Q.z) * fz;
      if (fa < fm && fb > fm) _sa.lerp(_sb, (fm - fa) / (fb - fa));
    }
    let x0 = _sa.x, y0 = _sa.y, z0 = _sa.z, x1 = _sb.x, y1 = _sb.y, z1 = _sb.z;
    if (y0 < fl && y1 < fl) return false;
    if (y1 < fl) {
      const t = (fl - y0) / (y1 - y0);
      x1 = x0 + (x1 - x0) * t;
      z1 = z0 + (z1 - z0) * t;
      y1 = fl;
    } else if (y0 < fl) {
      const t = (fl - y0) / (y1 - y0);
      x0 += (x1 - x0) * t;
      z0 += (z1 - z0) * t;
      y0 = fl;
    }
    if (Math.hypot(x1 - x0, y1 - y0, z1 - z0) < 0.2) return false;
    this._end(x0, y0, z0, x1, y1, z1, false, kick);
    return true;
  }

  /** A cut from buffered frame i0 to i1: along the blade's point (the `blade` place), or, at every other
   *  place, the way the blade near the hand crossed the screen. */
  _swing(i0, i1, kick, delay) {
    this._dly = delay;
    if (placeNow === 'sweep') this._sweep(i0, i1, kick);
    else if (placeNow === 'blade') {
      const B = this.buf;
      this._cut(B[i0 * 3], B[i0 * 3 + 1], B[i0 * 3 + 2], B[i1 * 3], B[i1 * 3 + 1], B[i1 * 3 + 2], kick);
    } else {
      // the cut's way: the blade's steps near the hand, each weighted by the square of the point's speed that
      // frame, so the fast cut decides it and not the quicker part of a raise before it (the chord of the
      // whole stretch ran a chop's line upward: the owner, "the opposite of what is currently displaying")
      // (on the screen, through the camera's own projection: a chop that runs away from the camera moves
      // DOWN the picture, though its depth would lay it upward)
      const M = this.mid, S = this.spd, cam = this.game?.camera;
      if (!cam) return;
      let x = 0, y = 0, px = 0, py = 0;
      for (let i = i0; i <= i1; i++) {
        _pv.set(M[i * 3], M[i * 3 + 1], M[i * 3 + 2]).project(cam);
        if (i > i0) {
          const w = S[i] * S[i];
          x += (_pv.x - px) * w;
          y += (_pv.y - py) * w;
        }
        px = _pv.x;
        py = _pv.y;
      }
      if (this._screen(x * (cam.aspect || 1), y)) {
        const ax = M[i0 * 3], ay = M[i0 * 3 + 1], az = M[i0 * 3 + 2], D = _OUT;
        this._cut(ax, ay, az, ax + D[0], ay + D[1], az + D[2], kick);
      }
    }
    this._dly = 0;
  }

  /** THE SWEEP: the cut from buffered frame i0 to i1 as the steel crossed the screen (SWEEP above): its way, its
   *  place and its length from points along the blade, laid in the screen's plane at the blade's (or the
   *  contact's) depth, then drawn as the line is (_end keeps it where it is). */
  _sweep(i0, i1, kick) {
    const cam = this.game?.camera, Bt = this.buf, Bb = this.base, S = this.spd, A = SWEEP.along;
    if (!cam || !(i1 > i0)) return;
    const asp = cam.aspect || 1;
    // the way: every point's screen steps, each weighted by the square of the point's speed that frame
    let wx = 0, wy = 0;
    for (const f of A) {
      let px = 0, py = 0;
      for (let i = i0; i <= i1; i++) {
        const o = i * 3;
        _pv.set(Bb[o] + (Bt[o] - Bb[o]) * f, Bb[o + 1] + (Bt[o + 1] - Bb[o + 1]) * f, Bb[o + 2] + (Bt[o + 2] - Bb[o + 2]) * f).project(cam);
        const x = _pv.x * asp, y = _pv.y;
        if (i > i0) {
          const w = S[i] * S[i];
          wx += (x - px) * w;
          wy += (y - py) * w;
        }
        px = x;
        py = y;
      }
    }
    const wl = Math.hypot(wx, wy);
    if (!(wl > 1e-9)) return;
    const ux = wx / wl, uy = wy / wl, vx = -uy, vy = ux;
    // the place: along the way, from the first to the last place the steel reached moving fast; across it, the
    // speed-weighted middle; the depth of the blade's middle at the fastest frame
    let s0 = Infinity, s1 = -Infinity, cs = 0, cw = 0, top = 0, iPk = i0;
    for (let i = i0 + 1; i <= i1; i++) if (S[i] > top) { top = S[i]; iPk = i; }
    for (let i = i0; i <= i1; i++) {
      const fast = S[i] >= SWEEP.fast * top || i === i0 || i === i1;
      const o = i * 3;
      for (const f of A) {
        _pv.set(Bb[o] + (Bt[o] - Bb[o]) * f, Bb[o + 1] + (Bt[o + 1] - Bb[o + 1]) * f, Bb[o + 2] + (Bt[o + 2] - Bb[o + 2]) * f).project(cam);
        const x = _pv.x * asp, y = _pv.y, sa = x * ux + y * uy, sc = x * vx + y * vy;
        if (fast) {
          if (sa < s0) s0 = sa;
          if (sa > s1) s1 = sa;
        }
        const w = S[i] + 1e-6;
        cs += sc * w;
        cw += w;
      }
    }
    if (!(s1 > s0) || !(cw > 0)) return;
    let c = cs / cw;
    {
      const o = iPk * 3;
      _pv.set((Bb[o] + Bt[o]) / 2, (Bb[o + 1] + Bt[o + 1]) / 2, (Bb[o + 2] + Bt[o + 2]) / 2).project(cam);
    }
    let z = _pv.z;
    // a landed blow: through the contact, at its depth (still as long as the steel's way)
    if (this.hitRec === this.rec) {
      _sa.set(this.hit[0], this.hit[1], this.hit[2]).project(cam);
      if (Number.isFinite(_sa.x + _sa.y + _sa.z) && Math.abs(_sa.z) < 1) {
        const x = _sa.x * asp, y = _sa.y, sa = x * ux + y * uy;
        c = x * vx + y * vy;
        z = _sa.z;
        if (sa < s0) s0 = sa;
        if (sa > s1) s1 = sa;
      }
    }
    if (!(Math.abs(z) < 1)) return;
    const e = (s1 - s0) * SWEEP.ext;
    s0 -= e;
    s1 += e;
    // back to the world: the ends at that depth, the length held to the look's bounds (in metres, x his scale)
    const ax = (ux * s0 + vx * c) / asp, ay = uy * s0 + vy * c, bx = (ux * s1 + vx * c) / asp, by = uy * s1 + vy * c;
    _sa.set(ax, ay, z).unproject(cam);
    _sb.set(bx, by, z).unproject(cam);
    if (!Number.isFinite(_sa.x + _sa.y + _sa.z + _sb.x + _sb.y + _sb.z)) return;
    // (a turn's cuts, Whirling Tempest's, as long as a light cut's: at the finisher's they drew a great triangle round him)
    const sc = this.p.drawScale || 1, [lo, hi] = SWEEP.len[this.kind === 1 ? 0 : this.look], d = _sa.distanceTo(_sb);
    if (!(d > 1e-4)) return;
    const L = clampN(d, lo * sc, hi * sc);
    if (L !== d) {
      // (a short line grows mostly the way the sword went, SWEEP.lead of it past the end: the cut carries on;
      // grown evenly, the cleave's ran a metre back behind him)
      const k = L > d ? SWEEP.lead : 0.5;
      _pv.subVectors(_sb, _sa).multiplyScalar((L - d) / d);
      _sa.addScaledVector(_pv, -(1 - k));
      _sb.addScaledVector(_pv, k);
    }
    // moved off him: across its way in the screen's plane, on the side away from his chest (SWEEP.out)
    const ch = this.p.rig?.chest?.matrixWorld?.elements, Cm = cam.matrixWorld.elements, out = SWEEP.out[this.look] * sc;
    if (out > 0 && ch) {
      const lx = _sb.x - _sa.x, ly = _sb.y - _sa.y, lz = _sb.z - _sa.z;
      // (the camera's forward is -its z column; across = the line x forward)
      let qx = ly * -Cm[10] - lz * -Cm[9], qy = lz * -Cm[8] - lx * -Cm[10], qz = lx * -Cm[9] - ly * -Cm[8];
      const ql = Math.hypot(qx, qy, qz);
      if (ql > 1e-6) {
        qx /= ql;
        qy /= ql;
        qz /= ql;
        const sgn = ((_sa.x + _sb.x) / 2 - ch[12]) * qx + ((_sa.y + _sb.y) / 2 - ch[13]) * qy + ((_sa.z + _sb.z) / 2 - ch[14]) * qz >= 0 ? 1 : -1;
        _sp.set(qx * out * sgn, qy * out * sgn, qz * out * sgn);
        _sa.add(_sp);
        _sb.add(_sp);
      }
    }
    // kept off the floor (a line cut where it meets it)
    let x0 = _sa.x, y0 = _sa.y, z0 = _sa.z, x1 = _sb.x, y1 = _sb.y, z1 = _sb.z;
    const fl = SLASH.floor;
    if (y0 < fl && y1 < fl) return;
    if (y0 < fl || y1 < fl) {
      const t = (fl - y0) / (y1 - y0);
      if (y0 < fl) {
        x0 += (x1 - x0) * t;
        z0 += (z1 - z0) * t;
        y0 = fl;
      } else {
        x1 = x0 + (x1 - x0) * t;
        z1 = z0 + (z1 - z0) * t;
        y1 = fl;
      }
    }
    if (Math.hypot(x1 - x0, y1 - y0, z1 - z0) < 0.2) return;
    this._end(x0, y0, z0, x1, y1, z1, false, kick);
  }

  /** A direction across the screen (sx right, sy up, in pixels' proportions) as a world direction in the
   *  screen's plane → _OUT; false when there is none. */
  _screen(sx, sy) {
    const C = this.game?.camera?.matrixWorld?.elements, l = Math.hypot(sx, sy);
    if (!C || !(l > 1e-9)) return false;
    sx /= l;
    sy /= l;
    _OUT[0] = C[0] * sx + C[4] * sy;
    _OUT[1] = C[1] * sx + C[5] * sy;
    _OUT[2] = C[2] * sx + C[6] * sy;
    return Number.isFinite(_OUT[0] + _OUT[1] + _OUT[2]);
  }

  /** The line through the point's two places, carried on past both (no shorter than its min), kept off
   *  the ground and under its ceiling. `kick`: this line may kick the camera (a turn's first cut only). */
  _cut(x0, y0, z0, x1, y1, z1, kick) {
    const L = SLASH[LOOKS[this.look]];
    let dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    const d = Math.hypot(dx, dy, dz);
    if (!(d > 1e-3)) return;
    dx /= d;
    dy /= d;
    dz /= d;
    const len = Math.min(L.max, Math.max(L.min, d * (1 + 2 * L.ext)));
    const pad = (len - d) / 2;
    let s0 = -pad, s1 = d + pad; // along the line from the first point
    if (Math.abs(dy) > 1e-6) {
      const sF = (SLASH.floor - y0) / dy; // where it meets the floor
      if (dy < 0) s1 = Math.min(s1, sF);
      else s0 = Math.max(s0, sF);
      const sT = (Math.max(y0, y1) + L.over * (1 - dy * dy) - y0) / dy; // where it reaches its ceiling
      if (dy > 0) s1 = Math.min(s1, sT);
      else s0 = Math.max(s0, sT);
    } else if (y0 < SLASH.floor) return;
    if (!(s1 - s0 > 0.2)) return;
    this._end(x0 + dx * s0, y0 + dy * s0, z0 + dz * s0, x0 + dx * s1, y0 + dy * s1, z0 + dz * s1, false, kick);
  }

  /** A thrust: a short streak straight on off the point, along the blade. */
  /** A camera-lifted thrust's streak (swings.js `camLift`): the share of its blade that lies across the picture (the
   *  sine of its angle to the camera's view), floored at 0.3. Laid in the screen's plane at full length, the streak
   *  of a thrust aimed at the camera ran down the picture to his feet, though the blade itself was a short stub;
   *  every other look keeps its full length (1). */
  _fore() {
    const cam = this.game?.camera, T = this.T, H = this.H;
    if (!this.camLift || !cam) return 1;
    cam.getWorldDirection(_fw);
    const dx = T[0] - H[0], dy = T[1] - H[1], dz = T[2] - H[2], l = Math.hypot(dx, dy, dz);
    if (!(l > 1e-4)) return 1;
    const c = (dx * _fw.x + dy * _fw.y + dz * _fw.z) / l, k = Math.sqrt(Math.max(0, 1 - c * c));
    return Number.isFinite(k) ? Math.max(0.3, k) : 1;
  }

  _streak(len) {
    const T = this.T, H = this.H, cam = this.game?.camera;
    if (placeNow === 'sweep' && SWEEP.beside && cam && this._beside()) return;
    if (placeNow !== 'blade' && cam) {
      // (the blade's way across the screen, through the camera's projection)
      _pv.set(H[0], H[1], H[2]).project(cam);
      const hx = _pv.x, hy = _pv.y;
      _pv.set(T[0], T[1], T[2]).project(cam);
      if (this._screen((_pv.x - hx) * (cam.aspect || 1), _pv.y - hy)) {
        this._end(T[0], T[1], T[2], T[0] + _OUT[0] * len, T[1] + _OUT[1] * len, T[2] + _OUT[2] * len, true, true);
        return;
      }
    }
    let dx = T[0] - H[0], dy = T[1] - H[1], dz = T[2] - H[2];
    const l = Math.hypot(dx, dy, dz) || 1;
    dx /= l;
    dy /= l;
    dz /= l;
    this._end(T[0], T[1], T[2], T[0] + dx * len, T[1] + dy * len, T[2] + dz * len, true, true);
  }

  /** A light thrust's streak BESIDE the blade (SWEEP.beside): along the blade's way across the screen, laid in the
   *  screen's plane at the blade's depth, SWEEP.beside.off m across it on the side away from his chest; then kept
   *  clear of him as every line (_end). False when there is no way across the screen (drawn as before). */
  _beside() {
    const cam = this.game?.camera, T = this.T, H = this.H, S = SWEEP.beside, P = this.p, sc = P.drawScale || 1;
    _pv.set(H[0], H[1], H[2]).project(cam);
    const hx = _pv.x, hy = _pv.y;
    _pv.set(T[0], T[1], T[2]).project(cam);
    if (!this._screen((_pv.x - hx) * (cam.aspect || 1), _pv.y - hy)) return false;
    const dx = _OUT[0], dy = _OUT[1], dz = _OUT[2], C = cam.matrixWorld.elements;
    const bl = Math.hypot(T[0] - H[0], T[1] - H[1], T[2] - H[2]);
    const SL = S.len[Math.min(1, this.look)], L = Math.max(SL[0] * sc, bl * SL[1]) * this._fore();
    // across: the screen's normal to the way (the way x the camera's back axis), signed away from his chest
    let qx = dy * C[10] - dz * C[9], qy = dz * C[8] - dx * C[10], qz = dx * C[9] - dy * C[8];
    const ql = Math.hypot(qx, qy, qz);
    if (!(ql > 1e-6)) return false;
    qx /= ql;
    qy /= ql;
    qz /= ql;
    const mx = H[0] + (T[0] - H[0]) * S.at, my = H[1] + (T[1] - H[1]) * S.at, mz = H[2] + (T[2] - H[2]) * S.at;
    const ch = P.rig?.chest?.matrixWorld?.elements;
    const sgn = ch && (mx - ch[12]) * qx + (my - ch[13]) * qy + (mz - ch[14]) * qz < 0 ? -1 : 1, o = S.off * sc * sgn;
    const cx = mx + qx * o, cy = my + qy * o, cz = mz + qz * o, h = L / 2;
    // (not moved off his body: it is the blade's, and the blade crosses him; one line, as fine as a cut's)
    this._noClear = true;
    this._oneRow = true;
    this._end(cx - dx * h, cy - dy * h, cz - dz * h, cx + dx * h, cy + dy * h, cz + dz * h, false, true);
    this._noClear = false;
    this._oneRow = false;
    return true;
  }

  /** The ending slash: the cut's line (a → b) moved to its place (placeNow) at the cut's angle, kept off the
   *  floor, drawn now or after the beat (beatNow). */
  _end(ax, ay, az, bx, by, bz, thrust, kick) {
    // (the sweep's line is already where the steel went; its thrust runs on off the point, SWEEP.thrust long)
    if (placeNow === 'sweep' && thrust) {
      const l = Math.hypot(bx - ax, by - ay, bz - az);
      if (l > 1e-4) {
        const k = (SWEEP.thrust * (this.p.drawScale || 1) * (this.look ? SWEEP.heavyThrust : 1) * this._fore()) / l;
        bx = ax + (bx - ax) * k;
        by = ay + (by - ay) * k;
        bz = az + (bz - az) * k;
      }
    }
    if (placeNow === 'sweep' && SWEEP.body > 0 && !this._noClear) {
      _ca.set(ax, ay, az);
      _cb.set(bx, by, bz);
      if (!this._clear(_ca, _cb)) return;
      // (a line that must stay before him, _tipLine: cut again at his front after the move off his body, which may
      // carry it back past it)
      if (this._front) {
        const P = this.p, fx = Math.sin(P.yaw ?? 0), fz = Math.cos(P.yaw ?? 0), Q = P.position, fm = SWEEP.front * (P.drawScale || 1);
        const fa = (_ca.x - Q.x) * fx + (_ca.z - Q.z) * fz, fb = (_cb.x - Q.x) * fx + (_cb.z - Q.z) * fz;
        if (fa < fm && fb < fm) return;
        if (fa < fm) _ca.lerp(_cb, (fm - fa) / (fb - fa));
        else if (fb < fm) _cb.lerp(_ca, (fm - fb) / (fa - fb));
        if (_ca.distanceTo(_cb) < 0.3) return;
      }
      ax = _ca.x;
      ay = _ca.y;
      az = _ca.z;
      bx = _cb.x;
      by = _cb.y;
      bz = _cb.z;
    }
    if (placeNow !== 'blade' && placeNow !== 'sweep') {
      let dx = bx - ax, dy = by - ay, dz = bz - az;
      const l = Math.hypot(dx, dy, dz);
      if (!(l > 1e-4)) return;
      dx /= l;
      dy /= l;
      dz /= l;
      // (laid in the screen's plane: the slash crosses the picture the way the sword did, whatever its
      // depth; a cut toward or away from the camera no longer turns into a stub, or its mirror)
      const C = this.game?.camera?.matrixWorld?.elements;
      if (C) {
        const sx = dx * C[0] + dy * C[1] + dz * C[2], sy = dx * C[4] + dy * C[5] + dz * C[6], sl = Math.hypot(sx, sy);
        if (sl > 0.05) {
          dx = (C[0] * sx + C[4] * sy) / sl;
          dy = (C[1] * sx + C[5] * sy) / sl;
          dz = (C[2] * sx + C[6] * sy) / sl;
        }
      }
      const P = this.p, sc = P.drawScale || 1, E = END;
      let cx, cy, cz, L = (thrust ? E.thrust : E.len[this.look]) * sc;
      const ch = P.rig?.chest?.matrixWorld?.elements;
      if (placeNow === 'body' && ch) {
        cx = ch[12];
        cy = ch[13];
        cz = ch[14];
      } else if (placeNow === 'enemy' && this.hitRec === this.rec) {
        cx = this.hit[0];
        cy = this.hit[1];
        cz = this.hit[2];
      } else {
        const y = P.yaw ?? 0;
        cx = P.position.x + Math.sin(y) * E.ahead * sc;
        cz = P.position.z + Math.cos(y) * E.ahead * sc;
        cy = Math.min(E.y[1] * sc, Math.max(E.y[0] * sc, (ay + by) / 2));
        if (placeNow === 'enemy') L *= E.miss;
      }
      if (!Number.isFinite(cx + cy + cz)) return;
      // (a thrust's streak runs on from just behind the place; a cut is centred on it)
      const f0 = thrust ? -0.3 : -0.5, f1 = thrust ? 0.7 : 0.5;
      let s0 = f0 * L, s1 = f1 * L;
      if (Math.abs(dy) > 1e-6) {
        const sF = (SLASH.floor - cy) / dy;
        if (dy < 0) s1 = Math.min(s1, sF);
        else s0 = Math.max(s0, sF);
      } else if (cy < SLASH.floor) return;
      if (!(s1 - s0 > 0.2)) return;
      ax = cx + dx * s0;
      ay = cy + dy * s0;
      az = cz + dz * s0;
      bx = cx + dx * s1;
      by = cy + dy * s1;
      bz = cz + dz * s1;
    }
    // drawn in END.reveal pieces END.step apart from where the swing began (a) to where it ended (b): the slash
    // runs the sword's way; after the beat (beatNow) and a turn's later cuts' delay
    const now = this.game?.time ?? 0, t0 = now + (beatNow === 'beat' ? END.beat : 0) + (this._dly || 0), R = Math.max(1, END.reveal | 0);
    for (let i = 0; i < R; i++) {
      const f0 = i / R, f1 = (i + 1) / R, at = t0 + i * END.step;
      if (!(at > now)) {
        this._draw(ax, ay, az, bx, by, bz, thrust, kick && i === 0, f0, f1);
        continue;
      }
      if (this.np >= NP) return;
      const o = this.np++ * 13, Q = this.pend;
      Q[o] = ax;
      Q[o + 1] = ay;
      Q[o + 2] = az;
      Q[o + 3] = bx;
      Q[o + 4] = by;
      Q[o + 5] = bz;
      Q[o + 6] = at;
      Q[o + 7] = thrust ? 1 : 0;
      Q[o + 8] = kick && i === 0 ? 1 : 0;
      Q[o + 9] = this.look + (this._oneRow ? 10 : 0); // (+10: drawn in one line, _beside)
      Q[o + 10] = f0;
      Q[o + 11] = f1;
      Q[o + 12] = this.kind;
    }
  }

  /** Keep the line a → b (Vector3s, moved in place) clear of his body ON THE SCREEN: his body is the line from his feet
   *  to the top of his head, SWEEP.body m round it, and the slash keeps SWEEP.gap m more from that. Nearer:
   *    nudged   moved across its own way, to the nearer side, when that is at most SWEEP.nudge x that radius;
   *    cut      else the part of it on the side the sword went (past him, toward b; the start's part when that is
   *             much the longer), carried on outward from him to the length it had: beside him, where the cut ended.
   *  False when there is no camera or nothing finite (the line is not drawn). */
  _clear(a, b) {
    // (twice: under the camera where it will settle on him, then as it is now. The camera only slides after him
    // (cameraRig: its follow is damped, it never turns), and the slash and he are at different depths, so a slash
    // clear of him as a dash ends crossed his hood once the camera caught up)
    const cam = this.game?.camera, rig = this.game?.cameraRig, B = rig?._base, Q = this.p?.position;
    if (cam && B && Q && Number.isFinite(B.x + B.z + Q.x + Q.z)) {
      const dx = Q.x - B.x, dz = Q.z - B.z;
      if (dx * dx + dz * dz > 0.04) {
        cam.position.x += dx;
        cam.position.z += dz;
        cam.updateMatrixWorld(true);
        const ok = this._clear1(a, b);
        cam.position.x -= dx;
        cam.position.z -= dz;
        cam.updateMatrixWorld(true);
        if (!ok) return false;
      }
    }
    return this._clear1(a, b);
  }

  /** _clear under the camera as it is. */
  _clear1(a, b) {
    const cam = this.game?.camera, P = this.p;
    if (!cam || !P?.position) return Number.isFinite(a.x + a.y + a.z + b.x + b.y + b.z);
    const asp = cam.aspect || 1, sc = P.drawScale || 1, Q = P.position;
    // his body on the screen: from his feet up through his chest to the top of his head, as he is posed (a lunge
    // leans his head a long way past his feet), where he stands and where the attack still carries him (this.ahead,
    // along his facing: NA copies from here to there); its radius read at his middle's depth, along the screen's right
    const C = cam.matrixWorld.elements, rm = (SWEEP.body + SWEEP.gap[this.look]) * sc, X = _AX;
    const ce = P.rig?.chest?.matrixWorld?.elements, he = P.rig?.head?.matrixWorld?.elements;
    const cx0 = ce ? ce[12] : Q.x, cy0 = ce ? ce[13] : Q.y + 1.2 * sc, cz0 = ce ? ce[14] : Q.z;
    const hx0 = he ? he[12] : Q.x, hy0 = (he ? he[13] : Q.y + 1.6 * sc) + SWEEP.crown * sc, hz0 = he ? he[14] : Q.z;
    const yw = P.yaw ?? 0, ah = this.ahead || 0, NA = ah > 0.05 ? 4 : 1;
    for (let k = 0; k < NA; k++) {
      const f = NA > 1 ? (ah * k) / (NA - 1) : 0, ox = Math.sin(yw) * f, oz = Math.cos(yw) * f, o = k * 6;
      _sp.set(Q.x + ox, Q.y + SWEEP.feet * sc, Q.z + oz).project(cam);
      X[o] = _sp.x * asp;
      X[o + 1] = _sp.y;
      _sp.set(cx0 + ox, cy0, cz0 + oz).project(cam);
      X[o + 2] = _sp.x * asp;
      X[o + 3] = _sp.y;
      _sp.set(hx0 + ox, hy0, hz0 + oz).project(cam);
      X[o + 4] = _sp.x * asp;
      X[o + 5] = _sp.y;
    }
    _sp.set(cx0, cy0, cz0).project(cam);
    const mx = _sp.x * asp, my = _sp.y;
    _sp.set(cx0 + C[0] * rm, cy0 + C[1] * rm, cz0 + C[2] * rm).project(cam);
    const R = Math.hypot(_sp.x * asp - mx, _sp.y - my);
    _sa.copy(a).project(cam);
    _sb.copy(b).project(cam);
    const za = _sa.z, zb = _sb.z;
    let ax = _sa.x * asp, ay = _sa.y, bx = _sb.x * asp, by = _sb.y;
    if (!Number.isFinite(ax + ay + bx + by + R + X[0] + X[1] + X[2] + X[3] + X[4] + X[5]) || !(Math.abs(za) < 1) || !(Math.abs(zb) < 1)) return false;
    const dist = (x0, y0, x1, y1) => {
      let m = Infinity;
      for (let k = 0; k < NA; k++) {
        const o = k * 6;
        m = Math.min(m, segDist(x0, y0, x1, y1, X[o], X[o + 1], X[o + 2], X[o + 3]), segDist(x0, y0, x1, y1, X[o + 2], X[o + 3], X[o + 4], X[o + 5]));
      }
      return m;
    };
    const ux = bx - ax, uy = by - ay, ul = Math.hypot(ux, uy);
    if (!(ul > 1e-6) || dist(ax, ay, bx, by) >= R) return true;
    // nudged: to the nearer side, by what puts every axis's feet and head R past it
    const nx = -uy / ul, ny = ux / ul;
    let lo = Infinity, hi = -Infinity;
    for (let k = 0; k < NA * 3; k++) {
      const v = (X[k * 2] - ax) * nx + (X[k * 2 + 1] - ay) * ny;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    const mUp = Math.max(0, R + hi), mDn = Math.max(0, R - lo);
    // (a hair past the edge: so the line drawn needs no more moving)
    let m = Math.min(mUp, mDn) + 0.03 * R, sgn = mUp <= mDn ? 1 : -1;
    // (moved to the side where the blade ended when there is one to go by, _nudgeK: the cleave runs beside him on the
    // blade's side)
    if (this._nudgeK > 0 && this._preferBlade) {
      const T = this.T;
      _sp.set(T[0], T[1], T[2]).project(cam);
      const sd = (_sp.x * asp - mx) * nx + (_sp.y - my) * ny;
      if (Number.isFinite(sd) && Math.abs(sd) > 1e-4) {
        sgn = sd > 0 ? 1 : -1;
        m = (sgn > 0 ? mUp : mDn) + 0.03 * R;
      }
    }
    if (m <= (this._nudgeK || SWEEP.nudge) * R) {
      _sa.set((ax + nx * sgn * m) / asp, ay + ny * sgn * m, za).unproject(cam);
      _sb.set((bx + nx * sgn * m) / asp, by + ny * sgn * m, zb).unproject(cam);
      a.copy(_sa);
      b.copy(_sb);
      return Number.isFinite(a.x + a.y + a.z + b.x + b.y + b.z);
    }
    // cut: where along it (0 at a, 1 at b) it comes into his body and leaves it
    const N = 48;
    let t0 = -1, t1 = -1;
    for (let k = 0; k <= N; k++) {
      const x = ax + (ux * k) / N, y = ay + (uy * k) / N;
      if (!(dist(x, y, x, y) < R)) continue;
      if (t0 < 0) t0 = k / N;
      t1 = k / N;
    }
    if (t0 < 0) return true;
    const L = a.distanceTo(b);
    // (the end's part: past him, the way the sword went; the start's when it is more than twice as long)
    const endSide = 1 - t1 >= 0.5 * t0;
    // (its start stepped out, along it, until it is clear by a hair: the samples are 1 / N apart)
    let t = endSide ? Math.min(1, t1 + 1 / N) : Math.max(0, t0 - 1 / N);
    for (let k = 0; k < 8; k++) {
      const x = ax + ux * t, y = ay + uy * t;
      if (dist(x, y, x, y) >= R * 1.03) break;
      t = endSide ? Math.min(1, t + 0.25 / N) : Math.max(0, t - 0.25 / N);
    }
    _pv.subVectors(b, a);
    _sa.copy(a).addScaledVector(_pv, t);
    _pv.normalize().multiplyScalar(L * (endSide ? 1 : -1));
    _sb.copy(_sa).add(_pv);
    if (endSide) {
      a.copy(_sa);
      b.copy(_sb);
    } else {
      a.copy(_sb);
      b.copy(_sa);
    }
    return Number.isFinite(a.x + a.y + a.z + b.x + b.y + b.z);
  }


  /** The ending slashes whose beat is up (dropped if he has died since). */
  _flush() {
    const Q = this.pend, now = this.game?.time ?? 0, alive = this.p.hp > 0;
    for (let i = 0; i < this.np; ) {
      const o = i * 13;
      if (alive && now < Q[o + 6]) {
        i++;
        continue;
      }
      if (alive) {
        const look = this.look, kind = this.kind, one = this._oneRow;
        this.look = Q[o + 9] % 10;
        this._oneRow = Q[o + 9] >= 10;
        this.kind = Q[o + 12];
        this._draw(Q[o], Q[o + 1], Q[o + 2], Q[o + 3], Q[o + 4], Q[o + 5], Q[o + 7] > 0, Q[o + 8] > 0, Q[o + 10], Q[o + 11]);
        this.look = look;
        this.kind = kind;
        this._oneRow = one;
      }
      const l = --this.np * 13;
      for (let k = 0; k < 13; k++) Q[o + k] = Q[l + k];
    }
  }

  /** Draw the line a → b, or its piece [f0, f1) of it (the strokes of the whole line that fall there). */
  _draw(ax, ay, az, bx, by, bz, thrust, kick, f0 = 0, f1 = 1) {
    const look = this.look, Lk = SLASH[LOOKS[look]];
    // (an outfit may draw its slash in its own colours: HERO_LOOKS[...].slash.light / .heavy { hot, core, end, edge })
    const Tn = HERO_LOOKS[this.p.look]?.slash?.[LOOK_NAME[look]];
    const cHot = Tn?.hot ?? Lk.hot, cCore = Tn?.core ?? Lk.core, cEnd = Tn?.end ?? Lk.end, cEdge = Tn?.edge ?? Lk.edge ?? cCore;
    if (f0 <= 0) {
      this.onLine?.(ax, ay, az, bx, by, bz, LOOK_NAME[look], this.kind);
      const la = this.last;
      la[0] = ax;
      la[1] = ay;
      la[2] = az;
      la[3] = bx;
      la[4] = by;
      la[5] = bz;
      la[6] = look;
      la[7] = this.kind;
      this.lines++;
    }
    let dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    if (!(len > 1e-4)) return;
    dx /= len;
    dy /= len;
    dz /= len;
    // the weight of a heavy line: the picture thrown along the cut, a small shake
    const K = Lk.kick;
    if (K && kick) {
      const g = this.game;
      g?.kick?.(dx, dy, dz, K.m);
      g?.shake?.(K.shake);
      this.kicks++;
    }
    // Preserve camera kick and the stroke timing, retire only its glyphs.
    if ((this.p.atk?.rip || this.p.atk?.exec || this.p.atk?.def?.name === 'oneBreath') &&
        this.game?.fx?.astra?.pass('@hero')?.refined) return;
    const fx = this.p.fx?.add;
    if (!fx?.spawn) return;
    const cx = (ax + bx) / 2, cy = (ay + by) / 2, cz = (az + bz) / 2;
    // the stroke's turn on the screen (as fx.js alongRot), and the screen's across (for the rows)
    const C = this.game?.camera?.matrixWorld?.elements;
    let rot = Math.atan2(dy, dx) - Math.PI / 2;
    let px = 0, py = 1, pz = 0;
    if (C) {
      const sx = dx * C[0] + dy * C[1] + dz * C[2], sy = dx * C[4] + dy * C[5] + dz * C[6];
      if (sx * sx + sy * sy > 1e-10) rot = Math.atan2(sy, sx) - Math.PI / 2;
      const qx = dy * C[10] - dz * C[9], qy = dz * C[8] - dx * C[10], qz = dx * C[9] - dy * C[8], ql = Math.hypot(qx, qy, qz);
      if (ql > 1e-6) {
        px = qx / ql;
        py = qy / ql;
        pz = qz / ql;
      }
    }
    // (a thrust's streak: fewer strokes, thinner, sharp toward its far end)
    const n = thrust ? Math.max(10, Math.round(Lk.n * 0.4)) : Lk.n;
    const o = this._o, seg = len / n, k0 = thrust ? 0.75 : 1;
    const rows = thrust || this._oneRow ? 1 : Math.max(1, Lk.rows | 0);
    o.rot = rot;
    o.colorEnd = cEnd;
    for (let r = 0; r < rows; r++) {
      // (the middle row is the line; the rows beside it thinner, shorter, no flash, no hairline)
      const mid = (rows - 1) / 2, off = rows > 1 ? (r - mid) * Lk.gap : 0, side = off !== 0, k = side ? k0 * Lk.outer : k0;
      const wMin = side ? 0.3 + (0.25 * Math.abs(r - mid)) / mid : 0;
      for (let pass = 0; pass < 3; pass++) {
        if (side && pass > 0) break;
        for (let i = 0; i < n; i++) {
          const f = (i + 0.5) / n, s = (f - 0.5) * len;
          if (f < f0 || f >= f1) continue;
          const y = cy + dy * s + py * off;
          if (y < SLASH.floor) continue;
          // sharp at both ends (a thrust: full at the point, sharp at its far end)
          const w = thrust ? Math.pow(Math.max(0, 1 - f), 0.6) : Math.pow(Math.sin(Math.PI * f), 0.7);
          if (side && w < wMin) continue;
          o.x = cx + dx * s + px * off;
          o.y = y;
          o.z = cz + dz * s + pz * off;
          if (pass === 0) {
            const size = Lk.size * k * (0.25 + 0.75 * w);
            o.size = size;
            o.sizeEnd = size * Lk.hold;
            o.stretch = Math.min(30, (seg / size) * 1.8);
            o.life = (Lk.life[0] + (Lk.life[1] - Lk.life[0]) * w) * (side ? 0.9 : 1);
            o.alphaEnd = Lk.fade;
            o.color = side ? cEdge : w > 0.92 ? cHot : cCore;
            o.alpha = (0.55 + 0.45 * w) * (side ? 0.7 : 1);
          } else if (pass === 2) {
            // the flash: for a few frames the middle of the line is a blade of light
            if (w < 0.55) continue;
            o.size = Lk.flash.size * k * w;
            o.sizeEnd = Lk.size * k;
            o.stretch = Math.min(30, (seg / o.size) * 1.8);
            o.life = Lk.flash.life;
            o.color = cHot;
            o.alpha = 1;
            o.alphaEnd = 0;
          } else {
            // the hairline: thinner, fainter, the last of it to go (the lines of a chain hang together)
            o.size = Lk.hair.size * k;
            o.sizeEnd = Lk.hair.size * k * 0.5;
            o.stretch = Math.min(40, (seg / o.size) * 1.6);
            o.life = Lk.hair.life * (0.6 + 0.4 * w);
            o.color = cCore;
            o.alpha = Lk.hair.alpha * w;
            o.alphaEnd = 0;
          }
          const index = fx.spawn(o);
          this.game?.heroMotion?.trail.emitted(this.p, fx, index);
        }
      }
    }
  }
}
