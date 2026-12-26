import * as THREE from 'three';
import { P } from '../../player/anim.js';
import { DIM } from '../../player/heroDims.js';
import { joinsTune } from '../../player/joins.js';
import { CONTACT, ContactBody } from '../../../combat/contact.js';
import { closestOnSegments } from '../../../combat/clashFx.js';
import { DEFENSE, tellDefaults } from '../../../combat/rules.js';
import { clamp, wrapAngle } from '../../../core/math.js';
import * as REACT from './react.js';
import { perPhase } from './realise.js';
import { LimbMemory } from './limbMemory.js';

// A BLOW IS DRAWN ONCE (`?anatomy=contact`; ADR-boss-anatomy): the clip clock of the body a duelist is drawn with
// (drawnBody.js B).
//
// A blow is told `impact` s into its move, and by then the blade has long gone through the hero: it meets his drawn body
// .05 - .1 s sooner. The contact pass (combat/contact.js) then stepped the whole man back to where it had met him, held him
// there and let him strike again: the player saw every blow twice, and his body, head and hand jump 15 - 47 cm between.
// Here the fight keeps its clock and the body that is drawn has its own. It falls behind while he is cocked, where the pose
// is all but still, by just what the blade would be early; the strike then runs as its clip has it and arrives on the hero's
// surface in the frame of the hit. It is held there as the contact pass holds it, and goes on from there.
//
//   coming   the next blow of the move (never a feint, a cast, a thrown thing): will it meet him, and at what moment of the
//            clip (`tc`)? B is posed at a few moments of the strike to come (_look: nothing of it is kept, no time passes)
//            and the blade read there is laid where his root will be, against the hero as he stands now: on his surface, on his
//            guard as it is carried onto the blow, or where a parry turns it. That is where the fight will find it too (_cross),
//            unless the strike would be seen to be over before the frame of the hit: then where it first went into him, went
//            deeper into him (he stood in its way from its start), or came nearest. His body moves on behind the strike, so it is
//            looked at three times over (`last`), and once it has left (`going`) it keeps to where it was going
//   on       the clock's pace from here to there (_go): behind before the strike; in it (_stride) as the clip has it, but never
//            slower than in the frame before, nor much faster
//   met      the frame of the hit: B's striker is put exactly on what the fight's met (the same surface: _meet), never back; one that
//            only comes near him, as near as it was going to
//   after    held while the contact is (brain.pin). As it lets go the pose he was held in goes over into the clip's (_fade: a strike
//            is at its fastest there), and he makes up the time. One that ends its move as it lands (a grab, a flurry's last) goes
//            into the next clip from there (_lands, cut)
//   parry    where the two blades met (brain.setBack): the clock is there in that frame, and is thrown back off the guard from
//            there; the last blow's recoil begins in that pose. Where the clip takes him on again his feet run after it (`feet`)
//   near     where the hero stands nearer than the fist, the foot or the blade is long, it is on him before the limb is out, and he was held
//            there with his elbow folded (55 degrees) and hit out once the freeze was over. His shoulders (a kick: his hips) stand back from
//            where the clip has them, as far as that takes, the striker on its own way all the same (_nears; trunk.js lays it)
//   a draw   (`def.draw`, ADR-144) is at the cock in one frame and over in the next: it keeps the fight's own time
//
// What the fight reads never comes here: no clock of the move, no zone, no random number. A blow that meets nobody costs him
// nothing: within a tenth of a second or so he is in the clip's own time.

export const CLOCK = Object.freeze({
  see: 0.42, // s before a blow it is looked for
  last: [0.1, 0.06, 0.03], // … and looked at once more: his body moves on, behind the strike
  looks: 3, // poses looked at in a frame, at most
  step: 1 / 40, // s between two of them
  fine: [0.12, 0.004, 4], // more of them between the two the contact lies between: until the striker goes this little (m) from the
  //                         one to the other, or they are this near (s); this many at most
  slow: [0.3, 2, 0.35], // the strike starts where its end goes slower than this share of its top speed (m/s: a slower one is none). It is the
  //                       last that comes this near to the top speed (a share): a weapon may be whipped faster into the wind-up than out of it
  back: 0.32, // s of the strike before the blow's moment that are searched, and s past it
  fwd: CONTACT.fwd,
  wide: 0.16, // … this much of it always: the last of a strike is slow, and looks like all of a slower one
  on: 0.02, // m: it is on him (findContact)
  graze: 0.07, // m past the bite: it may have been this deep in him before (an arm, and his body behind it), and longer in the
  ahead: 6, //   frames before the blow that are looked through (they are seen)
  there: 0.05, // … m: all but where it lands
  whip: [0.045, 0.03, 0.95], // m past the bite, and s after it first touched him, that a blow may go on to where the limb is out: this share of its longest there
  floor: [0.3, 0.4], // m: a blow that rings the floor (`def.ring`) lands on the floor if its end is this near it by then, and came down as far as that
  before: 0.1, // s before the blow's moment at most, that it is nearest to him, or that the strike was over that reached him
  seen: [0.5, 1, 0.25], // … what a frame of it counts: there already; a cut deep in him; a thrust (its arm is not out yet at an earlier
  along: 0.85, //          contact), which goes along the blade by this share of its way
  mind: [0.03, 0.55, 1.6], // a strike on its way keeps to where it was going, as that moves (s a frame); it goes elsewhere where it is there
  //                          in time at a pace like the clip's own (times as fast)
  apart: 0.15, // m: a gap this wide between the two, for as long as they stand there, is as bad as one of those frames
  blow: [0.25, 0.45], // m a blow goes at least, or this share of all its way, before a guard takes it
  goes: 0.6, // m the hero is taken to go on until then, at most
  alike: 0.5, // m between the ends of two looks at which nothing of the one's own change is taken for the other's
  gain: 340, // m/s²: a strike gets faster by this much at most, all the way onto him
  tip: 0.35, // how far it goes in a frame: the furthest of the limb that strikes and his body (of a blade's point this much counts)
  even: [0.24, 4, 1.4, 0.05], // … that way is looked at every so many metres, by this many more looks at most; it goes by a look at most
  //                             so many times the way past it (and m)
  over: 2.4, // what he has to fall behind is spread over this many times itself
  least: 0.12, // the slowest his clock runs before a blow, and the fastest
  most: 2,
  quick: 1.4, // … and in a strike that is in time: a fist that has come over with all of him goes no slower into the hero than it came,
  //             but the rest of him goes that much faster with it (his other leg, two thirds of a metre in a frame)
  home: [0.45, 0.07, 18, 0.3], // after it: how much faster than the clip he makes up what he is behind, how soon (s), how fast he goes
  //                              over to that (1/s), and what of the clip's speed he goes on with as a hold lets go
  out: 0.08, // s in which the pose he was held in goes over into the clip's (half of what is left to a next blow at most)
  wait: 0.4, // how much slower he runs while the clip's clock is behind his (a contact past the blow's moment)
  turn: 32, // 1/s: how fast the clock's pace changes before a blow
  land: 1.05, // the frame of the hit: how much further than the strike was to go in it he may, to where the two met; and in the first
  rush: 1.35, // ones of its freeze, and thrown back, how much faster than the clip
  leap: 2.6, // … frames of the clip in that one at most
  fix: [0.02, 0.012], // … and how far back from where it was looked for, and on, that may be (s)
  push: 1.2, // thrown back off a guard: how fast it may run backwards
  again: [0.18, 0.4], // … the time in which he comes on again from there: s at most, and of what there is to his next blow
  near: 0.45, // s: for a next blow this near he stays behind by what it will need
  skip: 0.05, // s: more than this left out of the clip at once, or `lost` s behind it, is not run through: he goes over to the
  lost: 0.26, //   clip's time in a cross-fade of `fade` s
  fade: 0.12,
  run: 2, // … and his feet, that go by the clip's time (footwork.js), run after him at most so many times as fast as it
  face: 0.2, // rad his heading may turn in a frame: more is carried, and dies out over about `ease` s
  ease: 0.05,
  tol: 0.012, // m: near enough to the surface
  far: [0.92, 0.88], // a limb is on him no less far out than this share of its longest (a fist, a foot), …
  stand: [0.2, 0.16, 0.25, 2], // … if he stands no further back for it than so much (m of the figure's own); s he takes back from there, and his pace (m/s)
  blade: [0.93, 0.14], // … the same two for the arm that holds a blade
});
/** A parry, as the fight lays it (duelist.js CONTACT): stepped back at most `max` s, in `steps`, to where his blade is `clear` m off
 *  the hero's middle; a thrust down it `thrust` s, and turned aside by what `aside` m are at the hero's distance. */
const TURN = Object.freeze({ max: 0.06, steps: 8, clear: 0.34, thrust: 0.022, aside: 0.4, sure: 0.03 }); // (`sure` m: what it takes to change his mind)

const N = 32, M = 8, W = 12 + 3 * M; // looks kept of one strike, numbers of each (the striker's two ends, his main blade's, his joints)
const FINE = 1, STALE = 2, WAY = 4;
const LEGS = [P.rF, P.rF + 1, P.rF + 2, P.lF, P.lF + 1, P.lF + 2, P.rK, P.rK + 1, P.rK + 2, P.lK, P.lK + 1, P.lK + 2, P.footFlat, P.rFy, P.lFy, P.rFf, P.lFf];
// the pieces a look is posed with: no walk, no foot planner of B's; whether he has poses of his own is as it is (a model's clips on a
// clock of their own, thousandFox/tripo.js; arms that open further, falseSaint/drawnKeys.js: the blow lands where those have it)
const LOOK = [{ any: true, body: true, look: true }, { any: true, body: true, look: true, poses: true }].map(Object.freeze);
const NOSKIN = [];
const KICK = /foot|heel|knee|shin|calf|leg/i;
const LEFT = new Set([P.lF, P.lF + 1, P.lF + 2, P.lK, P.lK + 1, P.lK + 2, P.lFy, P.lFf]); // (… of LEGS)
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const V = () => new THREE.Vector3();
const TURNS = [P.pitch, P.yaw, P.roll];
const _a = V(), _e = V(), _p = V(), _q = V(), _u = V(), _v = V(), _w = V();

export class DrawnClock {
  constructor(D) {
    this.D = D; // the drawn body
    this.d = D.d;
    this.s = 0; // the moment of the clip that is shown
    this.r = 1; // … how fast it goes
    this.pace = CLOCK.quick; // … at most, in the strike
    this.feet = 0; // … and the one his feet are at (footwork.js)
    this.fading = false; // the pose he was held in goes over into the clip's
    this.at = 0; // the clip's own clock, last frame
    this.dt = 1 / 60;
    this.yaw = 0; // rad he is drawn turned off his heading (drawnBody.js)
    this.head = NaN; // his heading, last frame, and where he stood
    this.hx = this.hz = 0;
    this.clip = null;
    this.again = true; // a clip was started
    this.stall = false; // … out of a blow that was turned: this frame is where the blades met
    this.cuts = false; // a part of the clip was left out
    this.held = false; // on what the blow met
    this.due = NaN; // … where on the clip that is, while he is still on his way there
    this.back = false; // thrown back off a guard
    this.act = null;
    this.hits = new Float64Array(64).fill(NaN); // the moment shown as each blow of the move landed
    // the blow to come
    this.beat = null;
    this.I = 0; // its moment on the clip's own clock
    this.owed = 0; // … s he is behind the clip then
    this.from = 0; // … where its strike starts
    this.tc = NaN; // … where it meets him (NaN: nowhere)
    this.ring = this.leaps = this.falls = false; // … it rings the floor; he comes down with it; it lands there (_falls)
    this.kind = 'edge';
    this.end = 0; // which end of a weapon with two strikes: the one that is on him at the blow's own moment, all through the strike
    // what was looked at: moments of the clip, and the striker there (its root and its end, in his root's frame)
    this.n = 0;
    this.j = -1; // (the one the strike starts at)
    this.late = 0; // (times it was looked at once more)
    this.fines = this.evens = 0;
    this.ts = new Float64Array(N + 1);
    this.seg = new Float64Array((N + 1) * W);
    this.old = new Float64Array(W);
    this.gs = new Float64Array(N + 1);
    this.way = new Float64Array(N + 1); // (m the striker has gone from the strike's start)
    this.nt = this.to = this.dt1 = this.dg = 0; // (_nearest, _goes, _deeper)
    this.lid = 0; // m past the bite (−) that it is in him where it meets him: not 0 for a strike that has him in its way from its start,
    //               or that only comes near him (+)
    this.peak = -1; // … the look it is nearest him at, if it only comes near him
    this.was = 0; // the moment shown in the frame before
    this.v = NaN; // … and how far the strike went in that frame (m), by what was looked at then
    this.fl = new Uint8Array(N + 1); // (one between two others; one that is out of date; one for the way)
    const r = this.d.rig;
    this.marks = Object.hasOwn(Object.getPrototypeOf(this.d), 'strikeSeg'); // (he reads his own strikers: a blade that hangs on an arm)
    this.joints = [r.pelvis, r.chest, r.head, r.arms.R.fore, r.arms.L.fore, r.legs.R.shin, r.legs.L.shin, r.chest]; // (M; the last: the shoulder or the hip of the limb that strikes)
    this.limb = ''; // … which: a fist, a palm ('R', 'L', 'both'), a foot ('foot'); a knee, an elbow, a shoulder does not come out
    // how far he stands back (m of his own size), how far he is to at the blow, the way there (his root's frame), and what strikes (trunk.js)
    this.near = { by: 0, goal: 0, x: 0, z: -1, limb: '' };
    this.aside = 0; // rad he is turned as a guard sets his thrust aside
    this.stab = false; // it goes along its own line, not across it
    this.slips = 0; // … whether it will be (1), or the blade is stepped back (-1; 0: not looked at yet)
    this.going = false; // the strike is on its way
    // the hero: his body, his blade, whether he guards
    this.body = new ContactBody(THREE);
    this.g0 = V();
    this.g1 = V();
    this.guard = false;
    this.shell = CONTACT.guard.shell; // … m before his body that his guard stops a blow at
    this.parry = false;
    this.mid = V(); // … the middle of his chest
    this.root = { x: 0, y: 0, z: 0, yaw: 0, rx: 0, rz: 0 }; // where his own root will be, and his reach
    this.go = V(); // … how far it is still from there, and the time to it (s)
    this.left = 0;
    this.sense = { dx: 0, dz: 0, dist: 0, ang: 0, p: null, vx: 0, vz: 0 };
    // what the fight told (drawnBody.js _follow), and when
    this.fight = { guard: false, at: -1 };
    this.turned = { clip: null, t: 0, at: -1 };
    // what a look puts back
    this.mem = new LimbMemory(D.B);
    this.cur = new Float32Array(D.B.cur.length);
    this.kept = { hilt: V(), tip: V(), off: V(), part: undefined, def: null, joins: null, pieces: null, skins: null, blendT: 0, turnLag: 0, visYaw: 0, recoil: 0, lag: 0, shift: 0 };
  }

  // ---------------------------------------------------------------- the frame
  /** `dt` s on: the moment of the clip he is drawn at. */
  step(dt) {
    this._face(dt);
    if (dt > 1e-3) this.dt = dt;
    const d = this.d, b = d.brain, act = d.mode === 'act' ? b.act : null, to = Math.max(0, b.clipT), P = b.pin, feet = b.clip === this.clip ? this.feet + CLOCK.run * this._real(dt) : Infinity;
    if (act !== this.act) {
      this.act = act;
      this.hits.fill(NaN);
      this._blow(null);
    }
    if (this.again || b.clip !== this.clip || !act) {
      if (dt > 0 || this.again || b.clip !== this.clip) this._own(Math.max(0, to - b.back.off));
      this.near.by = 0; // (his pose goes over into the next clip's from where it is)
      // (a blow that was turned, the last of its string: this one frame is where the two met, the recoil goes on from it)
      if (this.stall) (this.D.B.blendT -= dt), (this.D.B.blendDur += dt);
      this.clip = b.clip;
      this.again = this.stall = false;
    } else if (act.striking?.def.draw) {
      // (a draw is at the cock in one frame and over in the next, its blade never seen on its way (ADR-144): as the fight has it)
      this._blow(null);
      this._own(Math.max(0, to - b.back.off - (P.pin ? P.show : 0)));
      this._stands(0, dt);
    } else if (dt > 0) {
      // (the clip's clock stands still through a wait of the move's, and leaps where a part of it is left out)
      const on = to - this.at;
      if (on > dt + CLOCK.skip) this.cuts = true;
      if (b.back.off > 0 || b.back.t > 0) this._thrown(dt, to, b.back), this._stands(0, dt);
      else {
        this.back = false;
        // (held for as long as the contact is; the fight's figure waits longer where its contact was past the blow's moment, and does
        // not where it found none)
        if ((P.pin && (P.age === 0 || (this.held && P.age < P.hold))) || this._lands()) this._held(dt, to, P, act);
        else this._go(dt, to, clamp(on, 0, dt), act);
      }
    }
    this.at = to;
    this.s = Math.max(0, fin(this.s, to));
    // (somewhere else on the clip in one frame, a recoil that is over: his pose fades over there, a foot on its way round him runs)
    this.feet = clamp(feet, this.s - CLOCK.lost, this.s);
    if (this.fading) this._wrap();
    return this.s;
  }

  /** His heading: one that goes round in a single frame (a guard that sets a thrust aside, a new act) is carried and dies out. What a
   *  parry will turn him by is known by then (_go): he is turned already as it comes. */
  _face(dt) {
    const d = this.d, K = CLOCK, by = Number.isFinite(this.head) ? wrapAngle(d.yaw - this.head) : 0;
    this.head = d.yaw;
    const far = Math.hypot(d.position.x - this.hx, d.position.z - this.hz);
    this.hx = d.position.x;
    this.hz = d.position.z;
    if (far > 0.8) this.yaw = 0; // (somewhere else altogether)
    else if (Math.abs(by) > K.face || (this.turned.at === d.brain.clock && Math.abs(by) > 1e-3)) this.yaw = wrapAngle(this.yaw - by);
    if (this.yaw === 0 || (this.aside && this.beat)) return;
    this.yaw *= Math.exp(-this._real(dt) / K.ease);
    if (Math.abs(this.yaw) < 1e-3) this.yaw = 0;
  }

  /** In the clip's own time. */
  _own(to) {
    this.s = to;
    this.r = 1;
    this.held = this.back = this.cuts = false;
    this.due = NaN;
    this.owed = 0;
  }

  /** From the pose his clip has him held in to the one it goes on with, in `T` s (play() fades from the pose that is drawn, and what
   *  the pieces have laid on that would be laid on it twice: he sank through the floor he landed on). */
  _fade(T) {
    const B = this.D.B, J = B.joins;
    B.reachFrom = B._swordOpen();
    B.from.set(B.blendT < B.blendDur ? B.cur : B.target);
    B.fadeMem.ok = B.easeOut = false;
    B.blendT = 0;
    B.blendDur = T;
    this.fading = true;
    if (J) (J.velOk = false), J.start(T, B.joinsSet ?? joinsTune()); // (he stood)
  }

  /** … the short way round: a roll of the clip's that is over by then is 2π ≡ 0. */
  _wrap() {
    const B = this.D.B, q = this.cur, t = B.t;
    if (!(B.blendT < B.blendDur)) return void (this.fading = false);
    B.t = this.s;
    B.poses.duel(q, B);
    B.t = t;
    for (const i of TURNS) B.from[i] = q[i] + wrapAngle(B.from[i] - q[i]);
  }

  /** The time of the picture (s): it runs through a freeze. */
  _real(dt) {
    return Math.max(dt, Math.min(1 / 30, fin(this.d.game?.realDt, dt)));
  }

  _blow(x) {
    this.beat = x;
    this.n = this.fines = this.evens = this.late = 0;
    this.tc = NaN;
    this.aside = this.slips = this.lid = this.end = 0;
    this.going = this.falls = false;
    this.v = NaN;
  }

  /** On, to the next blow or home: `on` s of the clip's own clock have gone by in these `dt`. */
  _go(dt, to, on, act) {
    const K = CLOCK, out = this.held;
    if (out) (this.held = false), (this.r = K.home[3]);
    if (this.due > this.s) {
      // (the last of the way to what it met, in the first frames of the freeze)
      this.s = Math.min(this.due, this.s + K.rush * this._real(dt));
      return;
    }
    this.due = NaN;
    const lag = to - on - this.s; // (behind the clip, before this frame)
    if (this.cuts || lag > K.lost) {
      this.D.B.play('duel', K.fade, true);
      this._own(to);
      return;
    }
    const x = this._coming(act), left = x ? timeTo(act.t, x.impact, dt > 1e-3 ? dt : this.dt) : 0;
    if (x !== this.beat) this._blow(x);
    // (the strike is at its fastest where he was held: a hundredth of a second of it is half a metre of his hand)
    if (out) this._fade(x ? Math.min(K.out, left / 2) : K.out);
    // (`T` s of the clip's own clock are left from the last frame to the blow's)
    const T = on + left - this._rem(act);
    if (x) this._see(x, act, left, this.at + T);
    this._stands(left, dt);
    // home: a little faster than the clip while he is behind it, a little slower while he is ahead
    const home = (l) => (l >= 0 ? on + Math.min(K.home[0], l / K.home[1]) * dt : on * (1 - Math.min(K.wait, -l / K.home[1])));
    const tc = this.tc, by = (Number.isFinite(tc) && T < K.near ? K.turn : K.home[2]) * dt;
    let go = home(lag), to2 = NaN;
    if (this.aside) this.yaw += (this.aside - this.yaw) / (left / this.dt + 1);
    if (Number.isFinite(tc)) {
      this.owed = Math.max(0, this.I - tc);
      // The strike takes the last of the time, as long as it takes on the clip; what is before it on the clip is spread over what is
      // left before that
      const W = T - this._takes(dt), E = W - (this.from - this.s);
      if (this.going || W < 0.5 * dt) (this.going = true), (to2 = this._stride(dt, Math.max(1, Math.ceil(T / dt - 1e-3))));
      else if (W < K.over * Math.abs(E)) go = on * clamp((this.from - this.s) / W, K.least, K.most);
      else if (left < K.near) go = Math.min(go, home(Math.max(0, lag - Math.max(0, this.I - tc)))); // (what he will be behind then he may as well stay)
    }
    if (Number.isFinite(to2)) this.r = (to2 - this.s) / dt;
    else this.r = clamp(go / dt, this.r - by, this.r + by);
    const s = Number.isFinite(to2) ? to2 : this.s + this.r * dt;
    this.was = this.s;
    this.s = Math.max(this.s, s > tc ? tc : s); // (never through him before the blow is told)
    this.v = Number.isFinite(to2) ? this._len(this.s) - this._len(this.was) : NaN;
  }

  /** The strike, `n` frames of it left with this one: the moment to be shown. It goes as it does on the clip, but never slower than in the
   *  frame before (a clip that slows down before it is on him: he goes on as fast), nor `gain` faster (a kick that snaps out in two
   *  frames is seen to come), `k` times that, so that it is there in the last. */
  _stride(dt, n) {
    const tc = this.tc, K = CLOCK, v = this.v >= 0 ? this.v : Math.max(0, this._len(this.s) - this._len(this.was));
    if (n <= 1) return Math.min(tc, this.s + K.leap * dt);
    this.pace = clamp((1.15 * (tc - this.s)) / (n * dt), K.quick, K.most); // (one that is late goes as fast as it has to)
    let lo = 0, hi = 4;
    for (let i = 0; i < 9; i++) {
      const k = (lo + hi) / 2;
      if (this._goes(this.s, v, k, dt, n) >= tc - 1e-5) hi = k;
      else lo = k;
    }
    this._goes(this.s, v, hi, dt, 1);
    return Math.min(Math.max(this.to, tc - (n - 1) * K.most * dt), this.s + K.most * dt, tc);
  }

  /** The moment of the clip `n` frames on from `t`, `k` times as fast as the clip, the limb `v` m a frame as it starts (`n` 99: the
   *  frames it takes to `tc`). */
  _goes(t, v, k, dt, n) {
    const K = CLOCK, tc = this.tc, slow = Math.min(1, k), more = K.gain * dt * dt;
    let i = 0;
    for (; i < n && t < tc - 1e-5; i++) {
      const at = this._len(t);
      v = Math.min(Math.max(k * (this._len(t + dt) - at), slow * v), v + k * more);
      const u = clamp(this._when(at + v), t + 0.5 * slow * dt, t + this.pace * dt);
      if (u >= tc && n === 99) return i + (tc - t) / (u - t);
      t = u;
    }
    this.to = t;
    return n === 99 ? i : t;
  }

  /** s the strike takes, from its start to where it is on him. */
  _takes(dt) {
    this.pace = CLOCK.quick;
    return dt * this._goes(this.from, 0, 1, dt, 99);
  }

  /** The move's moment that is drawn (s), for the body behind the blow (bossBody.js _aim): it is at the blow as the blow is
   *  told, however far on its clip; held there, and thrown back, with him. */
  tau(act) {
    return act.t - Math.max(0, this.at - this.s - this.owed);
  }

  /** The moment shown as beat `b` lands, on the clip's clock (`x`: its impact there), for his feet (footwork.js). */
  meets(b, x) {
    if (b === this.beat && Number.isFinite(this.tc)) return this.tc;
    const s = b && b.index < this.hits.length ? this.hits[b.index] : NaN;
    return Number.isFinite(s) ? s : x;
  }

  // ---------------------------------------------------------------- the blow to come
  /** The next blow that strikes with his body, or null. */
  _coming(act) {
    for (const x of act.beats) {
      if (x.done || x.feint || x.impact <= act.t) continue;
      const D = x.def;
      return D.zone && !D.draw && !D.cast && !D.projectile && !D.selfHit && !D.sustain && !(D.release && !x.cut) && !(D.blink && !x._blinked) && D.part !== 'feet' ? x : null;
    }
    return null;
  }

  /** s the clip's clock will stand still before the blow to come (a hold of the move's: brain.js). */
  _rem(act) {
    const hb = act.hb;
    return hb?.hl > 0 ? hb.hl - clamp(act.t - hb.hf, 0, hb.hl) : 0;
  }

  /** Where beat x's strike meets the hero (`tc`; NaN: nowhere), the frame of the blow `left` s off, the clip's clock at `I` in it. */
  _see(x, act, left, I) {
    const K = CLOCK;
    this.I = I;
    this.ring = x.def.ring > 0;
    this.leaps = !!x.def.leap;
    if (left > K.see || !this._place(x, act, left)) {
      this.tc = NaN;
      return;
    }
    if (this.late < K.last.length && left <= K.last[this.late]) {
      // (close to it: looked at once more round where it was found: what his body and the model's own clips are doing has come)
      while (this.late < K.last.length && left <= K.last[this.late]) this.late++;
      this._thin();
    }
    const end = this.clip?.dur ?? Infinity, was = act.beats[x.index - 1], hi = Math.min(I + K.fwd, end);
    const lo = Math.max(0, I - Math.min(K.back, was && !was.feint ? Math.max(0.06, x.impact - was.impact - 0.03) : K.back)); // (not the blow before it)
    let begun = false;
    for (let i = 0; ; i++) {
      const t = this._want(lo, hi, Math.min(I, end));
      if (!(t >= 0) || i >= K.looks) break;
      if (!begun) this._begin();
      begun = true;
      this._look(t, x);
    }
    if (begun) this._end();
    if (Number.isFinite(this.tc)) this._ways(), this._nears();
  }

  /** How far he is to stand back as the strike lands (`near`): the limb is out then by its share of the longest it is in it. */
  _nears() {
    const N = this.near, S = this.seg, T = this.ts, n = this.n, r = W - 3, K = CLOCK, foot = this.limb === 'foot', edge = this.kind === 'edge', e = edge ? 0 : 3;
    N.goal = 0;
    if (!this.limb || this.parry) return;
    let full = 0, i = n - 1;
    for (let k = Math.max(0, this.j); k < n; k++) full = Math.max(full, Math.hypot(S[k * W + e] - S[k * W + r], S[k * W + e + 1] - S[k * W + r + 1], S[k * W + e + 2] - S[k * W + r + 2]));
    while (i > 0 && T[i] > this.tc) i--;
    const o = i * W, q = i + 1 < n ? o + W : o, u = q > o ? clamp((this.tc - T[i]) / Math.max(1e-5, T[i + 1] - T[i]), 0, 1) : 0;
    const at = (k) => S[o + e + k] - S[o + r + k] + (S[q + e + k] - S[q + r + k] - S[o + e + k] + S[o + r + k]) * u;
    const x = at(0), y = at(1), z = at(2), to = full * (edge ? K.blade[0] : K.far[foot ? 1 : 0]), a = this.sense.ang - this.root.yaw;
    if (!(x * x + y * y + z * z < to * to)) return;
    // (straight away from the hero, until it is that long)
    N.x = -Math.sin(a);
    N.z = -Math.cos(a);
    N.limb = this.limb;
    const b = -(x * N.x + z * N.z);
    N.goal = Math.min(edge ? K.blade[1] : K.stand[foot ? 1 : 0], (Math.sqrt(b * b + to * to - x * x - y * y - z * z) - b) / fin(this.d.drawScale, 1));
  }

  /** … on his way there: all of it with the blow, `left` s off; back once there is none to come that needs it. */
  _stands(left, dt) {
    const N = this.near, K = CLOCK.stand, to = this.beat && Number.isFinite(this.tc);
    if (!(dt > 0) || (!to && !N.by)) return;
    N.by = to ? N.by + clamp((N.goal - N.by) / Math.max(1, left / this.dt), -K[3] * dt, K[3] * dt) : Math.max(0, N.by - (K[0] / K[2]) * dt);
  }

  /** How far the strike goes, look by look (m): the furthest of what strikes, the knee of a leg that does, and his body (his other limbs
   *  are not in a look as they are drawn: his feet are planted, his sword arm's elbow turns out in its own time). */
  _ways() {
    const S = this.seg, L = this.way, k = this.kind === 'edge' ? CLOCK.tip : 1, z = (this.n - 1) * W;
    const off = (e) => Math.hypot(S[z + e] - S[z], S[z + e + 1] - S[z + 1], S[z + e + 2] - S[z + 2]), m = off(27) <= off(30) ? 27 : 30;
    for (let i = 0, w = 0; i < this.n; L[i++] = w) {
      if (!i) continue;
      let far = this.kind === 'foot' ? this._far(i, m) : 0;
      for (let e = 0; e < 21; e += e === 3 ? 9 : 3) far = Math.max(far, (e === 3 ? k : 1) * this._far(i, e));
      w += far;
    }
  }

  /** How far number `e` .. e + 2 of the looks goes from look i - 1 to look i (m). */
  _far(i, e) {
    const S = this.seg, o = i * W + e, q = o - W;
    return Math.hypot(S[o] - S[q], S[o + 1] - S[q + 1], S[o + 2] - S[q + 2]);
  }

  /** … and how far the striker's end is from where it was, look h to look i. */
  _off(h, i) {
    const S = this.seg, o = i * W + 3, q = h * W + 3;
    return Math.hypot(S[o] - S[q], S[o + 1] - S[q + 1], S[o + 2] - S[q + 2]);
  }

  /** … to moment `t`, and the moment at which it is `w` m on. */
  _len(t) {
    const T = this.ts, L = this.way, n = this.n;
    if (!n || t <= T[0]) return 0;
    let i = 1;
    while (i < n && T[i] < t) i++;
    return i < n ? L[i - 1] + ((L[i] - L[i - 1]) * (t - T[i - 1])) / Math.max(1e-6, T[i] - T[i - 1]) : L[n - 1];
  }

  _when(w) {
    const T = this.ts, L = this.way, n = this.n;
    let i = 1;
    while (i < n && L[i] < w) i++;
    return i < n ? T[i - 1] + ((T[i] - T[i - 1]) * Math.max(0, w - L[i - 1])) / Math.max(1e-6, L[i] - L[i - 1]) : T[n - 1];
  }

  /** The moment to be looked at next (NaN: none): along the grid back from the blow's to where the strike starts, on past it for one
   *  that is short, then between the two the contact lies between. `tc` is read off what there is. */
  _want(lo, hi, I) {
    const K = CLOCK, T = this.ts, F = this.fl;
    this.fine = 0;
    if (!this.n) return I;
    let c = this._cross();
    const n = this.n;
    if (this.ring && (this.falls = this._falls(I))) (this.tc = I), (this.lid = 0), (this.peak = c = -1);
    else if (this.tc < I && this.limb && !this.guard && !this.parry) this._outs(I);
    if (n >= N) return NaN;
    if ((this.j < 0 || T[0] > I - K.wide) && T[0] > lo + 1e-4 && !this.going) return Math.max(lo, T[0] - K.step);
    if (this.parry) {
      for (let i = n - 1; i >= 0 && T[i] > I - TURN.max - K.step; i--) if (F[i] & STALE) return T[i];
      return this._even();
    }
    if (c < 1 && this.gs[n - 1] > 0 && T[n - 1] + K.step <= hi + 1e-6 && !this.late) return T[n - 1] + K.step;
    if (this.peak >= 0) {
      // (it only comes near him: where it turns away from him again, on either side of the look it is nearest at)
      let m = 0, far = K.fine[0];
      for (let i = Math.max(1, this.peak); i <= this.peak + 1 && i < n; i++) if (T[i] - T[i - 1] >= K.fine[1] && this._far(i, 3) > far) (far = this._far(i, 3)), (m = i);
      if (F[this.peak] & STALE) return T[this.peak];
      if (m && this.fines < K.fine[2]) {
        this.fine = FINE;
        return (T[m - 1] + T[m]) / 2;
      }
    }
    if (c < 1) {
      // (the one it is nearest to him at, and the one of the blow's moment)
      let k = Math.max(0, this.j), m = k;
      for (let i = k; i < n && T[i] <= I + 1e-6; k = i++) if (this.gs[i] < this.gs[m]) m = i;
      return F[m] & STALE ? T[m] : F[k] & STALE ? T[k] : this._even();
    }
    if (F[c - 1] & STALE) return T[c - 1];
    if (F[c] & STALE) return T[c];
    const d = T[c] - T[c - 1];
    if (this.fines >= K.fine[2] || d < K.fine[1] || Math.max(this._far(c, 0), this._far(c, 3)) < K.fine[0]) return this._even();
    this.fine = FINE;
    return clamp(this.tc, T[c - 1] + 0.2 * d, T[c] - 0.2 * d);
  }

  /** … then one that is out of date and stands aside of his way from the one before it to the one after (his body has moved on since),
   *  then in the middle of the longest leg of that way. */
  _even() {
    const K = CLOCK.even, T = this.ts, L = this.way;
    if (!Number.isFinite(this.tc)) return NaN;
    for (let i = Math.max(1, this.j + 1); i < this.n - 1 && T[i] < this.tc; i++) if (this.fl[i] & STALE && this._far(i, 3) + this._far(i + 1, 3) > K[2] * this._off(i - 1, i + 1) + K[3]) return T[i];
    // (those he has still to go through, from where it meets him back: from an old one to a new one is a way he never goes)
    for (let i = this.n - 2; i > 0 && T[i] > this.s; i--) if (T[i] < this.tc && this.fl[i] & STALE && !(this.fl[i + 1] & STALE)) return T[i];
    if (this.evens >= K[1] || this.n >= N) return NaN;
    this._ways();
    let m = 0, far = K[0];
    for (let i = Math.max(1, this.j + 1); i < this.n && T[i - 1] < this.tc - 1e-4; i++) if (L[i] - L[i - 1] > far && T[i] - T[i - 1] > 0.008) (far = L[i] - L[i - 1]), (m = i);
    if (!m) return NaN;
    this.fine = WAY | FINE;
    return (T[m] + T[m - 1]) / 2;
  }

  /** The looks are out of date (and if there is little room left, those between two others out). */
  /** A shin whips out in a few thousandths of a second. Where the foot first touched him the knee was still folded, and he was held so for the
   *  whole freeze, his leg out only after it. On to where the limb is out, if it is hardly deeper in him by then. */
  _outs(I) {
    const T = this.ts, G = this.gs, K = CLOCK.whip, n = this.n, tc = this.tc, till = Math.min(I, tc + K[1]) + 1e-4;
    let i = 0, full = 0;
    while (i < n && T[i] < tc - 1e-5) i++;
    let z = i;
    for (; z < n && T[z] <= till && G[z] > -K[0]; z++) full = Math.max(full, this._long(z));
    if (z === i) return;
    const u = i > 0 ? (tc - T[i - 1]) / Math.max(1e-5, T[i] - T[i - 1]) : 1;
    if (this._long(Math.max(0, i - 1)) * (1 - u) + this._long(i) * u >= K[2] * full) return;
    while (i < z && this._long(i) < K[2] * full) i++;
    this.tc = T[i];
    this.lid = Math.min(0, G[i]);
  }

  /** How long the limb that strikes is in look `i`: from its shoulder or hip to its end. */
  _long(i) {
    const S = this.seg, o = i * W + 3, q = i * W + W - 3, x = S[o] - S[q], y = S[o + 1] - S[q + 1], z = S[o + 2] - S[q + 2];
    return Math.sqrt(x * x + y * y + z * z);
  }

  /** A heel, a fist that comes down on the floor (`def.ring`): the floor bursts in the frame of the hit, and it is down by then. What it goes by
   *  on its way, the hero's hood or his arm, is not where it lands: held there, it stood beside its own man's head in the dust of its blow. */
  _falls(I) {
    if (this.kind === 'edge' || this.guard || this.parry) return false; // (a blade is seen to cut him; a guard takes it)
    const S = this.seg, T = this.ts, K = CLOCK.floor;
    let k = -1, top = -Infinity;
    for (let i = 0; i < this.n && T[i] <= I + 1e-4; i++) top = Math.max(top, S[(k = i) * W + 4]);
    return k >= 0 && this.root.y + S[k * W + 4] < K[0] && (this.leaps || top - S[k * W + 4] > K[1]);
  }
  _thin() {
    const full = this.n > N - 6;
    this.fines = Math.min(this.fines, CLOCK.fine[2] - 1);
    if (full) this.fines = this.evens = 0;
    let m = 0;
    for (let i = 0; i < this.n; i++) {
      const f = this.fl[i];
      if (full && f & FINE) continue;
      this.ts[m] = this.ts[i];
      this.seg.copyWithin(m * W, i * W, (i + 1) * W);
      this.fl[m++] = f | STALE;
    }
    this.n = m;
  }

  /** Where his root will be as the blow lands, `left` s on, and the hero: into `root`, `body`, `g0`, `g1`. False: no hero in
   *  his reach. */
  _place(x, act, left) {
    const d = this.d, p = d.game?.player, R = this.root, D = x.def, S = this.sense, E = d._reach;
    if (!p?.rig || !p.position || p.alive === false || this._gone(p, left)) return false;
    const leap = D.leap && d.brain.leap?.beat === x ? d.brain.leap.target : null, go = leap ? null : this.D.body.toGo(x);
    R.x = leap ? leap.x : d.position.x + fin(go?.x);
    R.z = leap ? leap.z : d.position.z + fin(go?.z);
    const up = this.D.clipOf(d.brain.clip)?.up;
    R.y = up ? Math.max(0, this.D.riseAt(up, Number.isFinite(this.tc) ? this.tc : this.I)) : leap ? 0 : Array.isArray(D.lift) ? Math.max(0, liftAt(D.lift, 1)) : d.position.y;
    // (the hero goes on as he goes, a step at most)
    let vx = fin(p.vel?.x) * left, vz = fin(p.vel?.z) * left;
    const v = Math.hypot(vx, vz);
    if (v > CLOCK.goes) (vx *= CLOCK.goes / v), (vz *= CLOCK.goes / v);
    S.p = p.position;
    S.dx = p.position.x + vx - R.x;
    S.dz = p.position.z + vz - R.z;
    S.dist = Math.hypot(S.dx, S.dz);
    // (nor does he stand in his body: player._collide)
    const off = fin(p.radius) + fin(d._bc?.r) - S.dist;
    if (off > 0 && S.dist > 1e-3 && R.y < 0.6) {
      const x1 = (S.dx / S.dist) * off, z1 = (S.dz / S.dist) * off;
      vx += x1;
      vz += z1;
      S.dx += x1;
      S.dz += z1;
      S.dist += off;
    }
    S.ang = Math.atan2(S.dx, S.dz);
    // (he still turns after him)
    const yaw = d.yaw, till = x.at && !leap ? x.at(D.track ?? 0.75) - act.t : 0, by = till > 0 ? perPhase(d.T.move.trackTurn, d.phase) * till : 0;
    R.yaw = yaw + clamp(wrapAngle(S.ang - yaw), -by, by);
    R.rx = fin(E?.tx);
    R.rz = fin(E?.tz);
    d.yaw = R.yaw;
    const in_ = d.brain._inZone(D.zone, S, true);
    d.yaw = yaw;
    this.go.set(R.x - d.position.x, R.y - d.position.y, R.z - d.position.z);
    this.left = left;
    if (in_) this._hero(p, vx, vz, x, left);
    return in_;
  }

  /** He will be rolling as the blow lands, `left` s on: it goes through where he was. */
  _gone(p, left) {
    if (fin(p.iframeT) > left) return true;
    return p.state === 'roll' && fin(p.stateT) + left <= Math.max(DEFENSE.perfectDodgeWindow, fin(p._rollTune?.().iframes?.[1]));
  }

  /** The hero's surface, `vx`, `vz` m on, the blow `left` s off. */
  _hero(p, vx, vz, x, left) {
    this.body.fromRig(p.rig, p.drawScale || 1, vx, 0, vz);
    const s = p.rig.blade ?? p.rig.sword;
    this.g0.set(0, 0, DIM.bladeBase).applyMatrix4(s.matrixWorld);
    this.g1.set(0, 0, DIM.drawnTip).applyMatrix4(s.matrixWorld);
    this.g0.x += vx;
    this.g1.x += vx;
    this.g0.z += vz;
    this.g1.z += vz;
    const how = tellDefaults(x.def.tell);
    this.guard = !!p.blocking && how.blockable;
    this.parry = how.parryable && !!p._canGuard?.() && fin(p.time) + left - fin(p.rmb?.parryT, -Infinity) <= DEFENSE.parryWindow; // (player.takeHit)
    if (this.parry) (this.mid.setFromMatrixPosition(p.rig.chest.matrixWorld).y += 0.1), (this.mid.x += vx), (this.mid.z += vz);
  }

  /** How far the striker a → e is off him (m, - inside). */
  _gap(a, e) {
    const r = CONTACT[this.kind], g = this.body.gap(a, e, r, null, this.kind === 'edge' && !this.guard ? CONTACT.bite : 0);
    return this.guard ? Math.min(closestOnSegments(a, e, this.g0, this.g1, _p, _q) - r - CONTACT.edge, g - this.shell) : g;
  }

  /** … and how deep it goes. */
  get bite() {
    return this.guard ? CONTACT.guard.bite : this.kind === 'edge' ? CONTACT.bite : CONTACT.fistBite;
  }

  /** Look `i` (`u` of the way to the one after it) where his root will be as the blow lands: into a, e (`w` 6: his main blade, as a
   *  parry reads it: without the reach). */
  _lay(i, u, a, e, w = 0) {
    const S = this.seg, o = i * W + w, q = u > 0 ? o + W : o, R = this.root, L = this.d.lean, c = Math.cos(R.yaw), s = Math.sin(R.yaw), k = fin(L.k);
    const by = w > 0 ? 0 : this._along(R.y + S[o + 4] + (S[q + 4] - S[o + 4]) * u), rx = R.x + fin(L.ox) + by * R.rx, rz = R.z + fin(L.oz) + by * R.rz;
    for (let j = 0; j < 6; j += 3) {
      const m = o + j, n = q + j, x = S[m] + (S[n] - S[m]) * u, y = S[m + 1] + (S[n + 1] - S[m + 1]) * u, z = S[m + 2] + (S[n + 2] - S[m + 2]) * u;
      (j ? e : a).set(rx + x * c + z * s + k * L.dx * y, R.y + y, rz + z * c - x * s + k * L.dz * y);
    }
  }

  /** How much of the shift that brings him onto the hero (`_reach`) the striker goes with, its end `y` m up: a foot he stands on stays,
   *  a kick goes along where the legs have a piece of their own (react.js `legsGo`). */
  _along(y) {
    return this.kind !== 'foot' ? 1 : this.D.react.legsGo ? REACT.kickGoes(y) : 0;
  }

  /** … at moment `t`, between two looks. */
  _laid(t, a, e, w = 0) {
    const T = this.ts, n = this.n;
    let i = n - 1;
    while (i > 0 && T[i] > t) i--;
    this._lay(i, i + 1 < n ? clamp((t - T[i]) / Math.max(1e-5, T[i + 1] - T[i]), 0, 1) : 0, a, e, w);
  }

  /** The grid's look before look i (two that are close to each other say nothing of a speed), or -1. */
  _back(i) {
    do i--; while (i >= 0 && this.fl[i] & FINE);
    return i;
  }

  /** How fast the striker's end goes between looks h and i (m/s, in his root's frame). */
  _speed(i, h) {
    const S = this.seg;
    return Math.hypot(S[i * W + 3] - S[h * W + 3], S[i * W + 4] - S[h * W + 4], S[i * W + 5] - S[h * W + 5]) / Math.max(1e-4, this.ts[i] - this.ts[h]);
  }

  /** The look the strike of moment `I` starts at: back from where it is fastest to where it is slow, or turns. -1: further back than was
   *  looked at. */
  _first(I) {
    const t = this.ts, S = this.seg, K = CLOCK;
    let m = 0, top = K.slow[1];
    for (let i = this.n; (i = this._back(i)) > 0; ) {
      const h = this._back(i);
      if (h < 0) break;
      const x = t[i] <= I + 1e-4 ? this._speed(i, h) : 0;
      if (x > top) (top = x), (m = i);
    }
    if (!m) return -1;
    for (let i = this.n, v = 0, k = 0; (i = this._back(i)) > m; ) {
      const h = this._back(i), x = h >= 0 && t[i] <= I + 1e-4 ? this._speed(i, h) : 0;
      if (x > v) (v = x), (k = i);
      else if (x < K.slow[0] * v && v > K.slow[1] && v > K.slow[2] * top) {
        (m = k), (top = v);
        break;
      }
    }
    for (let r = m, i = this._back(m); i > 0; r = i, i = this._back(i)) {
      const h = this._back(i);
      if (h < 0) break;
      const o = i * W + 3, q = h * W + 3, p = r * W + 3;
      if (this._speed(i, h) < K.slow[0] * top || (S[o] - S[q]) * (S[p] - S[o]) + (S[o + 1] - S[q + 1]) * (S[p + 1] - S[o + 1]) + (S[o + 2] - S[q + 2]) * (S[p + 2] - S[o + 2]) < 0) return i;
    }
    return -1;
  }

  /** Where the strike meets him, from what was looked at (`tc`); returns the look after it, or -1. That is where the fight will find
   *  it (combat/contact.js findContact: the last time it goes into him before its moment, there if it is just on him, else on past
   *  it): there he has all his way behind the blow, and there the sparks fly. But if it would be seen to be over before the frame of the
   *  hit (_early), the time it first went deep into him; and if it only comes near him, the time it is nearest: a foot that is out
   *  stands still. One that never comes near him is struck in that frame all the same. */
  _cross() {
    const t = this.ts, was = this.tc, K = CLOCK;
    this.tc = NaN;
    this.aside = 0;
    if (!this.n) return (this.j = this.peak = -1);
    if (this.going && was >= this.from) {
      let j = 0;
      while (j + 1 < this.n && t[j + 1] <= this.from + 1e-4) j++;
      this.j = j;
      return this.parry ? this._turns() : this._met(j, was, false);
    }
    for (let i = 0, j1 = 0, till = this.I; ; i++, till = this.tc) {
      const j0 = this.j = this._first(till), j = Math.max(0, j0);
      this.from = t[j];
      const c = this.parry ? this._turns() : this._met(j, was, i === 0);
      // (over long before the blow: the weapon was swept through where he stands on its way into the wind-up. The strike itself, then)
      if (i && !this.parry && this.tc < this.I - K.before) {
        this.from = t[(this.j = j1)];
        return this._met(j1, was, false);
      }
      j1 = j;
      // (met as this strike starts: it is the way out of the one that reached him, or a push on in it. That one, then)
      if (i || j0 <= 0 || this.tc > t[j] + 0.8 * K.step || this.tc < this.I - K.before) return c;
    }
  }

  /** … by the strike that starts at look `j` (`first`: another one may be looked at yet; `was`: where it was taken to be). */
  _met(j, was, first) {
    const G = this.gs, t = this.ts, n = this.n, K = CLOCK, bite = this.bite, I = this.I;
    let k = j, at = -1; // (`at`: the look after it)
    this.peak = -1;
    for (this.shell = this.going ? this.shell : CONTACT.guard.shell; ; this.shell = 0) {
      for (let i = j; i < n; i++) {
        this._lay(i, 0, _a, _e);
        G[i] = this._gap(_a, _e) + bite;
        if (t[i] <= I + 1e-6) k = i;
      }
      at = -1;
      if (G[k] < 0) for (at = k; at > j && G[at - 1] < 0; ) at--;
      if (at < 0 || !this.guard || this.shell === 0 || this.going) break;
      // (before his guard all but from the strike's start: no blow would be seen. On to his blade then, or his body)
      let most = 0;
      for (let i = j + 1; i <= k; i++) most = Math.max(most, this._off(j, i));
      if (this._off(j, at) > Math.min(K.blow[0], K.blow[1] * most)) break;
    }
    if (at === j) {
      // (in him from the strike's start, and never out)
      if (this.going) return (this.tc = was), -1;
      const i = first && j ? -1 : this._deeper(j, k), so = i >= 0 && this._sooner(this.dt1, I, was, k, at, false);
      this.lid = so ? this.dg : 0;
      this.tc = so ? this.dt1 : first && j ? t[j] : I;
      return so ? i : -1;
    }
    // (the look it is nearest him at, from the blow's moment on; the nearest it is before that; `far`: it never gets to him)
    let b = k, by = Infinity, far = false;
    if (at < 0 && G[k] > bite + K.on) {
      for (let i = k + 1; i < n && G[b] > 0; i++) if (G[i] < G[b] - K.tol) b = i;
      if (G[b] < 0) at = b;
      else {
        by = this._nearest(j, k);
        if (G[b] - bite > CONTACT.near) (b = k), (far = by - bite > CONTACT.near);
        if (!far) for (let i = (this.peak = k); i >= j; i--) if (G[i] < G[this.peak]) this.peak = i;
      }
    }
    const two = at >= 0 ? this._at(at, true) : b === k ? I : t[b];
    // Or before that: the first time it goes deep into him (an arm, and his body behind it), or the time it gets to where it stays, or is
    // nearest to him
    const in2 = at < 0 ? Math.max(0, G[b]) : 0; // (`lid`, for either: one that only comes near him goes no further than there)
    let one = NaN, i1 = -1, in1 = 0;
    for (let i = j + 1, end = at < 0 ? k + 1 : at; i < end; i++) {
      if (G[i] > 0) continue;
      let m = 0, q = i;
      while (q < end && G[q] <= 0) m = Math.max(m, -G[q++]);
      if (m > 0.7 * K.graze && G[i - 1] > 0) {
        one = this._at((i1 = i), true);
        break;
      }
      i = q;
    }
    if (far) {
      // (he is struck all the same: it gets to where it is then in that frame)
      for (i1 = k; i1 > j && this._off(i1 - 1, k) < K.there; ) i1--;
      if (i1 < k) (one = t[i1]), (in1 = G[i1]);
    } else if (i1 < 0 && at < 0) {
      if (by > G[b] - 0.005 || this.nt < I - K.before) (by = G[b]), (this.nt = t[b]);
      by = Math.max(0, by) + K.tol;
      for (i1 = b; i1 > j && t[i1 - 1] >= this.nt - 1e-6; ) i1--;
      if (G[i1] > by) (one = this.nt), (in1 = by); // (between two looks)
      else {
        while (i1 > j && G[i1 - 1] <= by) i1--;
        if (i1 > j) (one = this._at(i1, true, by)), (in1 = by);
      }
      // (on him from the strike's start on)
      if (i1 <= j && (i1 = this._deeper(j, k)) >= 0) (one = this.dt1), (in1 = this.dg);
    }
    const c = one < two && this._sooner(one, two, was, k, at, far) ? one : two;
    if (this.going) {
      // (on its way it does not change its mind for little: to where it was going, as that has moved)
      const near = Math.abs(one - was) < Math.abs(two - was) ? one : two, r = (c - this.s) / Math.max(1e-3, this.left + this.dt);
      const to = c !== near && r > K.mind[1] && r < K.mind[2] ? c : near;
      this.tc = to !== near || Math.abs(near - was) < K.mind[0] ? to : was;
      this.lid = to === one ? in1 : in2;
      return to === one ? i1 : at;
    }
    this.tc = c;
    this.lid = c === one ? in1 : in2;
    return c === one ? i1 : at;
  }

  /** A strike that has him in its way from its start (look j) to the blow's moment (look k): the look after the moment (dt1) at which it
   *  goes deeper into him than it was then (dg), once it has been seen to strike (-1: never). */
  _deeper(j, k) {
    const G = this.gs, B = CLOCK.blow, lid = (this.dg = Math.min(0, G[j]) - 0.7 * CLOCK.graze);
    let most = 0, i = j + 1;
    for (let q = i; q <= k; q++) most = Math.max(most, this._off(j, q));
    const least = Math.min(B[0], B[1] * most);
    while (i <= k && (this._off(j, i) < least || G[i] > lid)) i++;
    if (i > k) return -1;
    this.dt1 = G[i - 1] > lid ? this._at(i, true, lid + this.bite) : this.ts[i];
    return i;
  }

  /** Better at `one`, the first time it is on him, than where the fight finds it (`two`; look `k` is the blow's moment, `at` where it is in
   *  him then)? By what is seen before the frame of the hit (_early), and after it. */
  _sooner(one, two, was, k, at, far) {
    const K = CLOCK;
    let seen = this._early(two);
    const out = at < 0 && !far && !this.stab ? this.gs[k] - this.bite : 0, off = this.guard && !far ? this._carried(two, one) : 0;
    // (it is through him, and out: of a guard that goes along with it, if it comes back to it)
    if (out > (this.guard && this._carried(two, two) < K.on ? 0.1 : K.on)) seen += Math.max(K.seen[1], out / K.apart);
    return seen - this._early(one) - off / K.apart >= (Math.abs(was - one) < Math.abs(was - two) ? 0.5 : 1);
  }

  /** His guard is carried onto the blow in the frame of the hit, to where the fight has it, at `two` (player._guardOnto: from the hilt for a
   *  limb, `nudge` m at most): how far off it the striker of moment `t` is then (m). */
  _carried(two, t) {
    const { g0, g1, shell } = this;
    this._laid(two, _a, _e);
    const l = closestOnSegments(g0, g1, this.kind === 'edge' ? _a : _e, _e, _p, _q), k = l > 0.04 ? Math.min(1, CONTACT.guard.nudge / l) : 0;
    _u.subVectors(_q, _p).multiplyScalar(k);
    g0.add(_u);
    g1.add(_u);
    this._laid(t, _a, _e);
    this.shell = CONTACT.guard.shell;
    const g = this._gap(_a, _e);
    this.shell = shell;
    g0.sub(_u);
    g1.sub(_u);
    return Math.max(0, g);
  }

  /** How far the strike would be seen to be over in the frames before the blow, were it on him at moment `tc`: deep in him, nearer to him
   *  than it will be, or all but where it lands (1: too much). His root is on its way there still: a point that goes through him as he will
   *  stand may only be carried up to him. */
  _early(tc) {
    const h = this.dt, go = this.go, K = CLOCK;
    let c = 0;
    this._laid(tc, _a, _w);
    const most = Math.min(-K.graze - this.bite, this._gap(_a, _w) - K.there);
    _u.subVectors(_w, _a).normalize();
    this.stab = false;
    for (let k = 1; k <= K.ahead && tc - k * h > this.from; k++) {
      const u = Math.min(1, (k * h) / Math.max(h, this.left));
      this._laid(tc - k * h, _a, _e);
      _a.addScaledVector(go, -u);
      _e.addScaledVector(go, -u);
      if (k <= 2) this.stab = Math.abs(_u.dot(_v.subVectors(_w, _e).normalize())) > K.along;
      if (_e.distanceTo(_w) < K.there) c += K.seen[0];
      else if (this._gap(_a, _e) < most) c += K.seen[this.stab ? 2 : 1];
    }
    return c;
  }

  /** The nearest it is to him from look j to look k, on the way from one to the next as well (m past the bite), at moment `nt`. */
  _nearest(j, k) {
    const G = this.gs, T = this.ts;
    let g = Infinity;
    for (let i = j; i <= k; i++) {
      if (i > j && this._far(i, 3) > CLOCK.fine[0])
        for (let u = 0.2; u < 0.9; u += 0.2) {
          this._lay(i - 1, u, _a, _e);
          const h = this._gap(_a, _e) + this.bite;
          if (h < g) (g = h), (this.nt = T[i - 1] + (T[i] - T[i - 1]) * u);
        }
      if (G[i] < g) (g = G[i]), (this.nt = T[i]);
    }
    return g;
  }

  /** The moment between looks i - 1 and i at which it goes into him (`into`), or out of him; `by`: … to within that of him. */
  _at(i, into, by = 0) {
    let lo = 0, hi = 1;
    for (let k = 0; k < 5; k++) {
      const u = (lo + hi) / 2;
      this._lay(i - 1, u, _a, _e);
      if (this._gap(_a, _e) <= by - this.bite === into) hi = u;
      else lo = u;
    }
    return this.ts[i - 1] + (this.ts[i] - this.ts[i - 1]) * lo;
  }

  /** … and where a parry turns it: the fight's own rule (duelist.parryContact), read off the looks. */
  _turns() {
    const c = this.mid, K = TURN;
    _u.set(c.x, c.y - 0.45, c.z);
    _v.set(c.x, c.y + 0.4, c.z);
    const off = (k) => (k / K.steps) * K.max;
    // (the first of them it reads on him as he was drawn the frame before: known by then)
    const D = this.D, P = D.pts.a, h = 3 * D.vecs.indexOf('_hilt'), e = 3 * D.vecs.indexOf('_tip'), last = this.beat && this.beat.impact - this.d.brain.act.t <= this.dt * 1.01;
    const dist = (k) => {
      if (!k && last) return closestOnSegments(_a.set(P[h], P[h + 1], P[h + 2]), _e.set(P[e], P[e + 1], P[e + 2]), _u, _v, _p, _q);
      this._laid(this.I - (k ? off(k) : this.dt), _a, _e, 6);
      return closestOnSegments(_a, _e, _u, _v, _p, _q);
    };
    let k = 0, least = Infinity;
    for (let i = 0; i <= K.steps; i++) {
      const d = dist(i);
      if (d < least) (least = d), (k = i);
    }
    const k0 = k;
    while (k < K.steps && dist(k) < K.clear) k++;
    const far = dist(k), was = this.slips;
    this.slips = far >= K.clear + was * K.sure ? -1 : 1;
    if (this.slips < 0) {
      if (far < K.clear) for (let i = (k = k0); i <= K.steps; i++) if (dist(i) > dist(k)) k = i; // (as clear of him as it gets)
      this.tc = this.I - off(k);
    } else {
      // (a thrust down his middle: set aside, on the side it already leans to)
      const R = this.root, dx = c.x - R.x, dz = c.z - R.z;
      this.tc = this.I - K.thrust;
      dist((K.thrust / K.max) * K.steps);
      this.aside = Math.asin(clamp(K.aside / Math.max(Math.hypot(dx, dz), 0.9), 0, 0.5)) * ((_e.x - _a.x) * dz - (_e.z - _a.z) * dx >= 0 ? 1 : -1);
    }
    return -1;
  }

  // ---------------------------------------------------------------- a look
  _begin() {
    const { B, pilot } = this.D, d = this.d, k = this.kept;
    this.mem.save();
    this.cur.set(B.cur);
    k.hilt.copy(d._hilt);
    k.tip.copy(d._tip);
    k.part = d._part;
    k.blendT = B.blendT;
    k.turnLag = B.turnLag;
    k.visYaw = B.visYaw;
    k.recoil = B.recoil;
    k.joins = B.joins;
    k.pieces = B.pieces;
    k.skins = d.rig.skins;
    k.lag = pilot.turnLag;
    k.shift = pilot.hipShift;
    k.def = pilot.atk.def;
    if (d._offDir) k.off.copy(d._offDir);
    B.joins = null;
    B.blendT = B.blendDur;
    B.pieces = LOOK[k.pieces?.poses ? 1 : 0];
    if (d.rig.skins) d.rig.skins = NOSKIN;
    pilot.turnLag = 0;
    pilot.atk.def = this.D.clipOf(d.brain.clip);
  }

  /** B at moment `t` of his clip, for the striker of beat `x` (world, drawn: _a, _e): a sample more, in its place. */
  _look(t, x) {
    const d = this.d, { B, body, pilot } = this.D;
    body.restore();
    pilot.stateT = pilot.animT = t;
    body._swing();
    // (a leg that strikes is on its clip's path by then: it is still standing, or on its way from where it stood)
    const part = typeof x.def.part === 'string' ? x.def.part : '', foot = B.feet[/L$/.test(part) ? 1 : 0];
    if (KICK.test(part)) (foot.init = foot.own = true), (foot.lock = false), (foot.mode = 2);
    d.lean.on = false;
    B.update(0, false, false, 0);
    d._poseParts(0);
    body.apply(0, true);
    d.lean.on = true;
    this._striker(x, _a, _e);
    let i = this.n, old = false;
    while (i > 0 && this.ts[i - 1] > t - 1e-6) i--;
    // (once more at a moment looked at before: the new one)
    if (i >= this.n || this.ts[i] > t + 1e-6) {
      if (i < this.n) {
        this.ts.copyWithin(i + 1, i, this.n);
        this.fl.copyWithin(i + 1, i, this.n);
        this.seg.copyWithin((i + 1) * W, i * W, this.n * W);
      }
      this.n++;
      if (this.fine & WAY) this.evens++;
      else if (this.fine) this.fines++;
      this.fl[i] = this.fine;
    } else if (this.fl[i] & STALE) {
      this.fl[i] &= ~STALE;
      for (let e = 0; e < W; e++) this.old[e] = this.seg[i * W + e];
      old = true;
    }
    this.ts[i] = t;
    this._root(_a, i * W);
    this._root(_e, i * W + 3);
    this._root(this.d._hilt, i * W + 6);
    this._root(this.d._tip, i * W + 9);
    for (let j = 0; j < M; j++) {
      up(this.joints[j]);
      this._root(_p.setFromMatrixPosition(this.joints[j].matrixWorld), i * W + 12 + j * 3);
    }
    if (old) this._drift(i, -1), this._drift(i, 1);
  }

  /** Look i was looked at once more, and it was `old`: those that are out of date from there on (`by` 1: later ones; -1) have moved as
   *  each of its points has, as far as they are like it, else as his body has in it (his hips for a kick, else his chest); by less the
   *  nearer they are to the next that is not. */
  _drift(i, by) {
    const S = this.seg, T = this.ts, F = this.fl, o = this.old, b = this.kind === 'foot' ? 12 : 15, m = i * W;
    let q = i + by;
    while (q >= 0 && q < this.n && F[q] & STALE) q += by;
    const way = q >= 0 && q < this.n ? T[q] - T[i] : 0;
    for (let j = i + by; j !== q; j += by) {
      const u = way ? 1 - (T[j] - T[i]) / way : 1, w = u * clamp(1 - this._off(i, j) / CLOCK.alike, 0, 1), h = u - w, n = j * W;
      for (let e = 0; e < W; e++) S[n + e] += w * (S[m + e] - o[e]) + h * (S[m + b + (e % 3)] - o[b + (e % 3)]);
    }
  }

  /** World (drawn) → his root's frame, the lean off. */
  _root(w, o) {
    const d = this.d, L = d.lean, S = this.seg, k = fin(L.k), y = w.y - d.position.y, x = w.x - d.position.x - fin(L.ox) - k * L.dx * y, z = w.z - d.position.z - fin(L.oz) - k * L.dz * y;
    const c = Math.cos(d.yaw), s = Math.sin(d.yaw);
    S[o] = x * c - z * s;
    S[o + 1] = y;
    S[o + 2] = x * s + z * c;
  }

  /** The looks of this frame are over: B as he was. */
  _end() {
    const { B, pilot, body } = this.D, d = this.d, k = this.kept;
    body.restore();
    this.mem.restore();
    B.cur.set(this.cur);
    d._hilt.copy(k.hilt);
    d._tip.copy(k.tip);
    d._part = k.part;
    B.blendT = k.blendT;
    B.turnLag = k.turnLag;
    B.visYaw = k.visYaw;
    B.recoil = k.recoil;
    B.joins = k.joins;
    B.pieces = k.pieces;
    d.rig.skins = k.skins;
    pilot.turnLag = k.lag;
    pilot.hipShift = k.shift;
    pilot.atk.def = k.def;
    if (d._offDir) d._offDir.copy(k.off);
  }

  /** The striker of beat `x` as he is posed now (world, drawn): its root into a, its end into e. */
  _striker(x, a, e) {
    const d = this.d, r = d.rig, part = x.def.part;
    if (typeof d._strikePart === 'function') {
      // (bare hands: his "blade" is the limb that strikes, and it is that of the blow to come)
      for (const k of ['R', 'L']) up(r.arms[k].fore), up(r.legs[k].foot);
      if (this.marks) r.arms.R.fore.updateMatrixWorld(true), r.arms.L.fore.updateMatrixWorld(true);
      up(r.sword);
      d._part = part === 'eyes' ? 'fistR' : part ?? 'fistR';
      d._limbSeg(d._part, d._hilt, d._tip);
    } else {
      if (typeof part === 'string') up(r.legs.R.foot), up(r.legs.L.foot);
      up(r.sword);
      up(d.blades?.off);
      d._hilt.set(0, 0, d.kit.blade.guard).applyMatrix4(r.sword.matrixWorld);
      d._tip.set(0, 0, d.kit.blade.tip).applyMatrix4(r.sword.matrixWorld);
    }
    d._sgEnd = x === this.beat ? this.end : 0;
    d._sgHas = 0;
    this.kind = d.strikeSeg(x, a, e);
    const own = String(typeof d._strikePart === 'function' ? d._part : part ?? ''), k = /L$/.test(own) ? 'L' : 'R';
    this.limb = this.kind === 'foot' ? (/^(foot|heel|shin|calf)/i.test(own) ? 'foot' : '') : this.kind === 'fist' && /^(fist|palm|hand)/i.test(own) ? (/^palms/i.test(own) ? 'both' : k) : this.kind === 'edge' && !own ? 'R' : '';
    this.joints[M - 1] = !this.limb ? r.chest : this.limb === 'foot' ? r.legs[k].thigh : r.arms[k].upper;
    if (x === this.beat) this.end ||= d._sgHas;
    d._sgEnd = 0; // (the fight reads whichever is nearer him, in each pose)
    // (what stands him on his soles, drawnAnim.js finish)
    const y = this.kept.pieces?.feet ? fin(this.D.B.sole?.raise) * fin(d.drawScale, 1) : 0;
    a.y += y;
    e.y += y;
  }

  // ---------------------------------------------------------------- the frame of the hit
  _held(dt, to, pin, act) {
    if (!this.held) {
      const x = act.striking ?? this.beat, own = clamp(x === this.beat ? fin(this.tc - this.s) : 0, dt, CLOCK.leap * this._real(dt));
      this.due = Math.max(this.s, fin(this._meet(dt, pin, x), this.s));
      this.owed = Math.max(0, to - this.due);
      if (x && x.index < this.hits.length) this.hits[x.index] = this.due;
      this.held = true;
      this._blow(null);
      // (it lands at the pace it came with: what is left of the way onto what it met it bites in, in the first frames of the freeze)
      this.s = Math.min(this.due, this.s + CLOCK.land * own);
    } else if (this.due > this.s) this.s = Math.min(this.due, this.s + CLOCK.rush * this._real(dt));
    this.r = 0;
  }

  /** The blow he was on his way to has met the hero in this very frame. */
  _lands() {
    return !!this.beat?.done && Number.isFinite(this.tc) && this.d.brain.clock - this.fight.at <= this.dt * 0.01;
  }

  /** The moment of the clip at which B's striker is on him: about where it was looked for, never one before the moment shown. */
  _meet(dt, pin, x) {
    const d = this.d, K = CLOCK, F = this.fight, p = d.game?.player, R = this.root;
    if (!x || !p?.rig) return pin.tc;
    if (this.falls && x === this.beat) return Math.max(this.s, this.I); // (on the floor)
    const seen = x === this.beat && Number.isFinite(this.tc), t0 = Math.max(this.s, seen ? this.tc : pin.tc), lo = Math.max(this.s, t0 - K.fix[0]), hi = t0 + K.fix[1];
    this._now(p, x);
    R.rx = fin(d._reach?.x);
    R.rz = fin(d._reach?.z);
    if (d.brain.clock - F.at <= dt * 1.01) this.guard = F.guard;
    if (!seen) this.shell = CONTACT.guard.shell;
    const at = (t) => {
      this._look(t, x);
      const by = this._along(_e.y);
      _a.x += by * R.rx;
      _a.z += by * R.rz;
      _e.x += by * R.rx;
      _e.z += by * R.rz;
      return this._gap(_a, _e) + this.bite - (seen ? this.lid : 0);
    };
    this._begin();
    this.n = 0;
    let t = t0, best = t0, g = at(t), near = Math.abs(g), v = NaN;
    // (on along the strike while it is off him, back while it is too deep)
    for (let i = 0; i < 3 && near > K.tol; i++) {
      const u = clamp(t + (v < -1 ? clamp(-g / v, -K.fix[0], K.fix[1]) : g / 12), lo, hi);
      if (Math.abs(u - t) < 2e-4) break;
      const h = at(u);
      v = (h - g) / (u - t);
      t = u;
      g = h;
      if (Math.abs(g) < near - 0.004) (near = Math.abs(g)), (best = t);
    }
    this._end();
    this.n = 0; // (what was looked at here is not for later)
    return best;
  }

  /** His root and the hero as they stand in this frame. */
  _now(p, x) {
    const d = this.d, R = this.root;
    R.x = d.position.x;
    R.y = d.position.y;
    R.z = d.position.z;
    R.yaw = d.yaw;
    this._hero(p, 0, 0, x, 0);
    this.parry = false;
  }

  /** Where the blow that lands in this frame will be drawn to meet him (into `out`), or null: his hurt is drawn there (player.js). */
  touch(out) {
    const x = this.beat, p = this.d.game?.player, tc = this.tc;
    if (!x || this.d.brain.act?.striking !== x || !Number.isFinite(tc) || !this.n || !p?.rig) return null;
    this._now(p, x);
    this.guard = this.fight.guard;
    this._laid(tc, _a, _e);
    const g = this.body.gap(_a, _e, CONTACT[this.kind], _u);
    if (this.guard && closestOnSegments(_a, _e, this.g0, this.g1, _p, _q) - CONTACT.edge <= g - this.shell) _u.lerpVectors(_p, _q, 0.5);
    return g < CONTACT.near ? out.copy(_u) : null;
  }

  // ---------------------------------------------------------------- a guard that turns it
  /** Thrown back off his guard (brain.back): from where he is shown to where the blades met, then back along the strike. (No further
   *  while the picture stands still: the two blades are laid across each other anew in every frame of it, duelContact.js.) */
  _thrown(dt, to, B) {
    const goal = Math.max(0, to - B.off), K = CLOCK;
    if (!this.back) {
      this.back = true;
      this.owed = Math.max(0, B.off);
      this.held = false;
      this.due = NaN;
      const x = this.act?.striking;
      if (x && x.index < this.hits.length) this.hits[x.index] = goal;
      this._blow(null);
      this.s += clamp(goal - this.s, 0, K.rush * dt);
    } else this.s += clamp(goal - this.s, -K.push * dt, K.rush * dt);
    this.r = 1;
  }

  // ---------------------------------------------------------------- what the fight says (drawnBody.js _follow)
  /** Its blow is laid on what it struck: on his guard (`guard`), or on him. */
  struck(guard) {
    this.fight.guard = guard;
    this.fight.at = this.d.brain.clock;
  }

  /** Its blow was turned: the blades met `off` s back on the clip. */
  turn(off) {
    const T = this.turned, b = this.d.brain;
    T.clip = b.clip;
    T.t = b.clipT - fin(off);
    T.at = b.clock;
  }

  /** A clip is started, faded into over `T` s: how long that takes the body that is drawn. Thrown back off a guard he comes on again
   *  where the clip has got to by then, his stroke gone by and he round in his turn: that takes some more of the time to his next blow. */
  comesOn(T) {
    const act = this.act, b = this.d.brain, R = CLOCK.again;
    if (!this.back || !act || b.act !== act || b.clip !== this.clip) return T;
    let left = Infinity;
    for (const x of act.beats) if (!x.done && !x.feint && x.impact > act.t) left = Math.min(left, timeTo(act.t, x.impact, this.dt));
    return clamp(left * R[1], T, R[0]);
  }

  /** A clip is about to be started on B. After a last blow that was turned, or one that ends its move as it lands, he goes into it
   *  from where the two met. */
  cut() {
    const T = this.turned, B = this.D.B, b = this.d.brain;
    if (T.at !== b.clock && this._lands()) (T.clip = this.clip), (T.t = this.tc), (T.at = b.clock);
    const was = T.clip;
    T.t = Math.min(T.t, this.s + CLOCK.rush * this.dt); // (no further in that one frame than his strike was going)
    this.again = true;
    this.fading = false;
    if (T.at !== b.clock || !was || was === b.clip || was !== this.clip || !B.poses?.duel) return;
    T.at = -1;
    B.trunk?.unturned(B.cur); // (as his clip has it: trunk.js)
    const def = B.def, t = B.t, cur = B.target;
    B.def = this.D.clipOf(was);
    B.t = clamp(T.t, this.s, this.s + 0.06);
    B.poses.duel(cur, B);
    B.trunk?.stoodBack(cur);
    B.def = def;
    B.t = t;
    // (his feet stand where they stand, but for the one that strikes)
    const part = this.beat?.def.part, kick = typeof part === 'string' && KICK.test(part) ? (/L$/.test(part) ? 'L' : 'R') : '';
    for (const i of LEGS) if (!kick || (i !== P.footFlat && LEFT.has(i) !== (kick === 'L'))) cur[i] = B.cur[i];
    B.cur.set(cur);
    if (B.joins) B.joins.velOk = false; // (nor does he go on with his strike)
    if (B._tripo) B._tripo.went = Math.max(0, clamp(T.t, this.s, this.s + 0.06) - this.s); // (a clip of the model's own over that pose: thousandFox/tripo.js)
    this.stall = true;
  }
}

const up = (o) => o?.updateWorldMatrix(true, false);

/** s from the move's time `t` to the frame a blow of its moment `at` is told in, in frames of `dt`, counted as the move's clock counts
 *  them (brain.js: the first with `t` at it or past it). Divided, it is a frame out in one blow of ten: he was there too soon. */
function timeTo(t, at, dt) {
  if (at - t > 1) return at - t;
  let n = 0;
  while (t < at) (t += dt), n++;
  return n * dt;
}

/** A beat's `lift` ([[u, m], ...], brain.js) at u. */
function liftAt(L, u) {
  let i = 0;
  while (i < L.length - 1 && L[i + 1][0] <= u) i++;
  const a = L[i], b = L[Math.min(i + 1, L.length - 1)];
  return u <= a[0] || a === b ? fin(a[1]) : a[1] + ((b[1] - a[1]) * (u - a[0])) / Math.max(1e-4, b[0] - a[0]);
}
