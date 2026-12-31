import { P, N, STEP_PACE } from '../../player/anim.js';
import { DIM } from '../../player/heroDims.js';
import { CLIP_STEP } from '../../player/clipStep.js';
import { clamp, lerp, smoothstep, wrapAngle, nearestTurn } from '../../../core/math.js';

// HIS FEET IN A MOVE (`?anatomy=legs`; ADR-boss-anatomy): the foot planner of the animator a duelist is drawn with, for the clips
// that pose the feet themselves while his root carries them along (a blow, a string, a reaction). anim.js `_feetClip` is what it
// replaces: that one goes by how far a foot has been left behind, so it always steps late, and wherever the clip happens to
// want the foot just then: 40 % of all blows landed with the rear foot on its way through the air, and the front one tapped back
// and forward on every cut of a string. This one knows the clip and reads it ahead:
//
//   stay    a foot that stands where the next blow wants it is left alone, whatever the clip asks in between: his weight
//           goes back and forth over his feet
//   goal    a step goes once, to where the clip lets that foot rest, not to where it is passing
//   down    nothing is on its way through the air as a blow lands: a step is over before it or waits until after it (`since`),
//           and a foot whose leg ends meanwhile is drawn along on its toes. The only foot off the floor is the one that strikes
//   lead    a string whose clip puts the other foot in front with every cut asks two passing steps of him in place in the time of
//           one: he keeps the foot in front that is there, and strikes across it (`mirror`), unless he goes far enough to pass
//   rush    a dash into a blow is a spring: he stands on both feet until it comes, then the front one goes at once and is down with
//           the blow, and the leg behind pushes until it is straight and comes after
//   bears   the foot he leans on is not lifted: out of a deep lunge the one behind comes up first, or he shifts back over it before the
//           one in front leaves (the clips draw both feet and the hips home in one, and he hung on the toes of a foot a metre behind him)
//   sits    nor does the one behind go first where both change places, if that would leave both of them out in front of him: he sat back on
//           nothing until his hips came after
//   spin    a man who turns right round on the floor turns on one foot; the other goes round it (the clips lift both and turn
//           them with him like the feet of a figure on a stand)
//
// What a blow asks of the front foot (bossBody.js `stride`: the long step into it, a dash, a skip into a kick) is done as before.
// The state is the animator's own (`feet`), so the walk takes over from where a move left him, and the other way round.
//
// Lengths in model metres in his own axes unless they are called world; angles in radians; times in seconds of the clip.

const ANK = DIM.ankle, BALL = 0.13, HIP_DOWN = -(DIM.pelvis[1] + DIM.hip[1]), LEG = DIM.thigh + DIM.shin, LEG_MOST = 0.97 * LEG;
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
/** How far (x, z) is from the line between (ax, az) and (bx, bz). */
const beside = (x, z, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, k = l > 1e-6 ? clamp(((x - ax) * dx + (z - az) * dz) / l, 0, 1) : 0;
  return Math.hypot(x - ax - dx * k, z - az - dz * k);
};

export const FOOTWORK = Object.freeze({
  at: 0.13, turn: 0.22, // a foot nearer its place than this stays (a radian of turn counts as `turn` m)
  dur: [0.1, 0.17, 0.13, 0.24], // how long a step takes: [0] + [1] a metre, at least, at most
  lift: [0.028, 0.1], // how high it goes: + [1] a metre
  after: 0.05, before: 0.012, // no foot leaves the floor until this long after a blow, nor is one still up this long before the next
  late: 0.05, // … and no step he is told to take begins this near to it
  far: 0.62, // how far ahead a blow is seen by the feet
  rest: 0.5, still: 0.4, near: 0.07, // where the clip lets a foot rest: looked for this far ahead; slower than this (m/s), and how near counts as there
  dwell: 0.1, // … and for how long at the least before a blow, or he goes straight to where that one wants it
  // down out of a leap this high (m), for [1] s: a foot still up over the floor drops onto it at [2] m/s, no further along than [3] m; from
  // there it steps. (It was let down like the end of a step, .17 s: he sank into his knees on two feet that hung over the floor)
  lands: [0.12, 0.06, 3.6, 0.28],
  throws: [0.3, 0.7], // how far (m) the clip takes a foot while it is eased off its spot, for that to be a leg that is thrown
  // both feet on their way at once, for this long (s) at the least: he is in the air, and the whole of him goes up and comes down as a man
  // does who leaps (m/s2, m at the most), not level along the floor with his feet drawn up
  hop: [0.09, 9.8, 0.13],
  small: 0.15, // a foot the clip lifts no higher than this over the floor is taking a step: this planner's
  wait: 0.35, // … of the way to its rest the clip's own foot has gone before this one leaves
  bow: 0.13, // a step passes the other foot at this distance at the least
  drag: 0.3, // world m still to go to the blow: further than this a foot left behind goes along in the air and lands with it
  springs: 0.2, // s: a foot whose leg ends while he runs off is lifted this long, and lands ahead of him, before it is dragged after him
  // the foot whose leg would not last until the other one is down goes first: he stands (model m/s), the next blow or dash is this far off (s),
  // and that leg would be this much too short (m)
  alone: { still: 0.2, time: 0.45, short: 0.16 },
  split: 0.8, // … behind a long step it lands this much of the way back out where its leg ended, his legs apart as they were
  // the other foot in front than the clip has: worth it from this many metres of steps spared on, and this many more for each second
  // over `calm` until the blow. Never with his hips turned to the foot he would put behind by more than this at the blow, on the
  // way to it (a fencer's lead foot is his sword's; his legs would cross)
  mirror: { least: 0.3, more: 0.9, calm: 0.55, yaw: [0.42, 0.72], ease: 9 },
  over: 0.55, tight: 0.36, // no time for one after the other: a foot leaves when the one before it has this much of its step behind it
  // in a turn on one foot he comes over it: this much of the way, at most (m); and up to hips this high (m), by this at most; cut short,
  // he comes off it at this rate (1/s)
  shift: [0.85, 0.56, 0.6, 0.16, 10],
  // a dash that still has this far to go (m): he springs once this share of it is done; the leg behind pushes until it is this straight;
  // held with the blow for this long (s), he is down for it.
  // On the way a foot is no further behind his hips than this (m: the front one, the other), the knee folded: that much higher (m).
  // Up to `far` m of it in a frame he runs; what goes faster is a flash
  rush: { least: 0.35, go: 0.06, held: 0.1, push: 0.96, trail: [0.42, 0.56], fold: [0.12, 0.26], drawn: 0.07, soon: 0.06, far: 1.5 },
  sits: { off: 0.2, ahead: 0.1, less: 0.08, far: 0.25 }, // his hips further than this from the line between his feet is no stance (m), both of them this far before him; … and this much nearer with the other foot gone first, if that one has this far to go
  kick: { spare: 0.03, last: 0.07, wait: 0.2, ease: 0.11, hop: [0.15, 0.3] }, // a kick: the foot he stands on is down this long before the other one leaves; that one waits for it unless the blow is this near (still to step: this near)
  // (… and hops after him if his root still has more than [1] to go over it this near to the blow [0])
  // the leg that struck, more than `up` (m) off the floor, comes back no faster than a leg does (m/s of his own size, against his hips; it
  // gets that fast by `gain`, m/s²), or as fast as it has to be down `by` s before what comes next: the next blow, the other foot leaving
  back: { up: 0.3, lit: 0.08, most: 11, gain: 170, by: [0.14, 0.03] },
  // he goes no faster than a foot he stands on lets him: his hips wait for its next step, back toward it and lower along that leg, this
  // much at most (m), so fast (m/s: there, back again), not into a blow (s), no longer than this (s), nor while his root goes on (m/s).
  // They would have to wait more than `step` [0] (m) lower: the foot takes that step, in [1] s, if it is [2] m or more and the next blow no
  // nearer than [3] s
  stay: { most: 0.16, rate: [4, 0.8], blow: [0.1, 0.25], long: [0.3, 0.55], slow: 1.2, step: [0.03, 0.13, 0.045, 0.3] },
  // his weight is on a foot: his mass (joints.js: as he was last drawn) is nearer to it than to the other one, and further than `near` (m)
  // from that, toward which it would go back. The other one goes first if it has to go as well; else he is given this long (s: with a blow
  // to come, with none; no longer than its leg reaches) to get off it, and joints.js shifts him meanwhile
  bears: { near: 0.4, out: 0.03, most: [0.16, 0.3] },
  gather: 0.2, behind: 0.15, // a long way to the blow: the foot behind comes up first if that takes it this far, to this far short of the front one
  // a turn: rad/s and rad that make one; the free foot leaves and lands at these parts of it (and s after its end), goes round this
  // near to the one he turns on, this high; further than `travel` (with what a foot is off its place) he does not stand on one foot
  // (`deep`: a turn his clip has him this low in from end to end, m, is one in a squat: he comes no higher over that foot than its leg
  // needs, his hips this high, and the leg that goes round is long and skims the floor: this far out, this high)
  // (`lag`: it trails his hips by this much at the most, rad, and is no further ahead of them)
  // (`walks`: he goes further than `way` (m) over the floor to his next blow, no more than `soon` (s) off: the foot that goes round is down once `turn`
  // of the turn is done, `least` after it left and `before` that blow, later where there is time: `steps` is left to the other one. Its spot is told
  // better as he goes and comes after what is told by `goal` m/s)
  spin: { rate: 5, turn: 3.4, flat: 0.9, near: 0.24, up: 0.11, go: [0.04, 1], late: 0.05, travel: 0.65, rest: [0.25, 0.6], deep: [0.3, 0.38, 0.44, 0.38, 0.08], lag: 0.35, trails: [0.45, 0.15, 0.5], walks: { way: 0.3, soon: 0.75, turn: 0.8, least: 0.16, before: 0.12, steps: 0.2, goal: 2 } },
});

// ---------------------------------------------------------------- the clip read ahead
const READER = { time: 0, recoil: 0, t: 0, off: { az: 0, el: 0 }, player: null };
const W = 13; // a row: right foot x y z yaw, left foot x y z yaw, the body x y z yaw, its tilt off upright (cos)
/** How high a clip that has him off the floor by itself (`up`, twin.js) has him at `t` (m). */
export const upAt = (U, t) => {
  let i = U?.length ? U.length - 1 : -1;
  while (i > 0 && U[i][0] > t) i--;
  const a = U?.[i], b = U?.[i + 1];
  return !a ? 0 : !b ? a[1] : a[1] + (b[1] - a[1]) * clamp((t - a[0]) / Math.max(1e-6, b[0] - a[0]), 0, 1);
};
const HZ = 60;
/** What a clip asks of his feet and his body, a row every 1/60 s, each read once and when it is needed. */
export class Ahead {
  constructor() {
    this.clip = null;
    this.rows = new Float32Array(0);
    this.has = new Uint8Array(0);
    this.p = new Float32Array(N);
    this.o = new Float32Array(W);
  }

  of(clip) {
    if (this.clip === clip) return this;
    this.clip = clip;
    const n = Math.ceil(fin(clip?.dur) * HZ) + 2;
    if (this.has.length < n) {
      this.has = new Uint8Array(n + 60);
      this.rows = new Float32Array((n + 60) * W);
    } else this.has.fill(0);
    return this;
  }

  _row(i) {
    const o = i * W, R = this.rows;
    if (this.has[i]) return o;
    this.has[i] = 1;
    const p = this.p, c = this.clip;
    READER.off.az = READER.off.el = 0;
    c.kit.evalClip(p, c, Math.min(i / HZ, c.dur), READER);
    for (let k = 0; k < 2; k++) {
      const f = k ? P.lF : P.rF;
      R[o + k * 4] = p[f];
      R[o + k * 4 + 1] = p[f + 1];
      R[o + k * 4 + 2] = p[f + 2];
      R[o + k * 4 + 3] = p[k ? P.lFy : P.rFy];
    }
    R[o + 8] = p[P.bodyX];
    R[o + 9] = p[P.bodyY];
    R[o + 10] = p[P.bodyZ];
    R[o + 11] = p[P.yaw];
    R[o + 12] = Math.cos(p[P.pitch]) * Math.cos(p[P.roll]);
    return o;
  }

  /** The row at clip time `t` (the last one is its end), into `o`. */
  at(t, o = this.o) {
    const c = this.clip, x = clamp(fin(t), 0, c.dur) * HZ, i = Math.floor(x), f = x - i, a = this._row(i), b = f > 1e-3 ? this._row(i + 1) : a, R = this.rows;
    for (let k = 0; k < W; k++) {
      const u = R[a + k], v = R[b + k];
      o[k] = k === 3 || k === 7 || k === 11 ? u + wrapAngle(v - u) * f : u + (v - u) * f;
    }
    return o;
  }
}

/** A track of [u, m] keys at u (brain.js `track`: a blow's travel). */
function trackAt(keys, u) {
  let a = keys[0];
  for (const b of keys) {
    if (b[0] >= u) return b[0] > a[0] ? a[1] + ((b[1] - a[1]) * (u - a[0])) / (b[0] - a[0]) : b[1];
    a = b;
  }
  return fin(a?.[1]);
}

/** Does blow `x` come only if the counter stance before it catches a cut (brain.js: one that catches nothing ends the move), and has not yet? */
function ifCaught(act, x) {
  for (const b of act.beats) {
    if (b === x) return false;
    if (b.def.stance && !b.caught) return true;
  }
  return false;
}
const spot = () => ({ x: 0, y: 0, z: 0, yaw: 0 });
const _hold = { x: 0, z: 0 }, _lean = { x: 0, y: 0, z: 0 };
const NOT = [0, 0, 0];
const _go = [0, 0], _in = [0, 0], _w = spot(), _w2 = spot(), _w3 = spot(), _w4 = spot(), _b = spot(), _r = new Float32Array(W), _r2 = new Float32Array(W);


export class Footwork {
  /** `A`: the drawn animator; its `host` (the duelist as the drawn body sees him) is there from drawnBody.js on. */
  constructor(A) {
    this.A = A;
    this.ahead = new Ahead();
    this.act = null;
    this.own = []; // the blows of the move, on its clip's own clock
    this.hits = []; // … where each is shown to meet him (drawnClock.js; else the same)
    this.beats = []; // … themselves
    this.mir = []; // the stance each is struck from: 1 the clip's with the other foot in front, 0 its own, -1 not settled
    this.falls = []; // the blows he comes down out of a leap with (trunk.js has his legs in it), and when each lands
    this.next = -1; // the one that is coming
    this.m = 0; // the stance he goes by now
    this.mk = 0; // … eased, for his knees
    this.on = false; // it had his feet this frame
    this.t = 0; // the moment of the clip that is posed
    this.tc = Infinity; // s to the next blow
    this.k = 1; // how fast the clip goes on until then (_clip)
    this.since = Infinity; // … from the last
    this.lag = 0;
    this.fell = this.lit = 0; // the height he comes down from, and s since he did
    this.hop = 0; // m he is up in a leap from step to step (drawnAnim.js finish)
    this.level = false; // … one who glides does not (untouched/drawnKeys.js)
    this.G = { x: 0, z: 0, k: 1 }; // the way he still goes until the next blow (model m)
    this.v = { x: 0, z: 0, ax: 0, az: 0 }; // his pace and the way of the next `look` s
    this.look = 0.18;
    this.rush = { on: false, b: null, m: 0, to: Infinity, land: Infinity, held: false, front: 0 }; // a dash into the next blow: his move's time now, s until he springs (<= 0: he is on his way), until he is down, stands he held on the way, the foot in front at its end
    this.prop = { i: -1, on: false, foot: 0, up: 0 }; // a kick that is next: the foot he stands on, the moment of the clip the other one leaves the floor
    this.took = null; // the clip of the last frame (`_astray`)
    this.goal = { go: false, x: 0, z: 0, yaw: 0, t: 0, dur: 0, d: 0 };
    this.px = this.pz = this.s = this.yaw = 0;
    this.c = 1;
    this.low = this.lowT = 0; // m his hips wait under the clip's for a foot (`stay`), and for how long now
    this.back = { x: 0, z: 0 }; // … and behind them (root axes)
    this.shift = NOT; // how far his body is brought onto the hero this frame (react.js, root axes)
    this.give = { x: 0, y: 0, z: 0 };
    // a turn right round: from .. to, how far (rad, + to his left), the foot he turns on, the other one off the floor a0 .. b
    this.turn = { on: false, seen: -1, from: 0, to: 0, all: 0, foot: 0, a0: 0, b: 0, a: 0, r: 0, goes: 0, ok: false, low: false, walks: false, n: 0, x: 0, z: 0, yaw: 0, deep: 0, then: 0, by: NaN, ty: NaN, began: NaN, wide: 0 };
    this.ov = { x: 0, y: 0, z: 0 };
    this.ovr = { x: 0, y: 0, z: 0 };
  }

  // ---------------------------------------------------------------- the clip's time and his own
  /** The moment of the clip that is posed `s` s on. A body on a clip clock of its own (drawnClock.js) is shown the way into a blow
   *  slower and faster than the fight goes: what is left of it is spread over what is left of the time. */
  _clip(s) {
    return this.k === 1 ? this.t + s : s < this.tc ? this.t + s * this.k : this.t + this.tc * this.k + s - this.tc;
  }

  /** … and s until moment `t` of it is. */
  _until(t) {
    const u = t - this.t, c = this.tc * this.k;
    return this.k === 1 ? u : u < c ? u / this.k : this.tc + u - c;
  }

  // ---------------------------------------------------------------- where he will be
  /** How far his root will have gone in `s` s (model m, his axes now) → _go. */
  _way(s) {
    const D = this.rush, v = this.v, L = this.look, on = D.on, n = on ? Math.min(s, Math.max(0, D.to)) : s, u = Math.min(1, n / L), k = Math.min(n, L) * (1 - u);
    // (a dash that has begun and holds still at first: where he is a moment on lies in it already, and is no way he goes until he springs.
    //  Counted twice, a foot stepped out ahead of him while he still sat in his crouch)
    const a = on ? this._share(0) : 0, d = on && D.b._dash ? this._rest(L, a) : 0;
    let x = v.x * k + (v.ax - this.G.x * d) * u * u, z = v.z * k + (v.az - this.G.z * d) * u * u;
    if (on) {
      // (what he does until his dash begins, and then the dash: he springs back first, and his feet came down where he had stood)
      const g = this._rest(s, a);
      _go[0] = x + (this.G.x - x) * g;
      _go[1] = z + (this.G.z - z) * g;
      return;
    }
    if (s > L && this.tc > L && this.tc < Infinity) {
      const f = Math.min(1, (s - L) / (this.tc - L)), e = f * f * (3 - 2 * f);
      x += (this.G.x - v.ax) * e;
      z += (this.G.z - v.az) * e;
    }
    _go[0] = x;
    _go[1] = z;
  }

  /** … as the joint layer reads it (joints.js `_along`). */
  goes(s) {
    this._way(s);
    return _go;
  }

  /** He closes in on the hero with the next blow, or dashes into it, and has not set out yet (bossBody.js tells the way only then) → G, as far
   *  as it can be told: a foot that left for that blow meanwhile came down where he had stood, and he kicked from a leg left behind him. Or it
   *  was on its way there when the dash showed, and went on to where that would end: he sat back on nothing, both feet out in front of him,
   *  and sprang off a foot that could only have pushed him back. */
  _soon() {
    const h = this.A.host, b = this.next >= 0 ? this.beats[this.next] : null, D = b?.def, w = h?.bossBody?.lunge?.way, p = h?.game?.player?.position;
    if (!w || w.b === b || !(b?.close > 0 || D?.dash) || !p || !(this.tc < Infinity) || D.blink || D.wjBlink || D.flit || D.leap) return;
    const x = p.x - h.position.x, z = p.z - h.position.z, d = Math.hypot(x, z), c = Math.cos(h.yaw), s = Math.sin(h.yaw);
    const k = (clamp(d - h.brain._ideal(D.zone), 0, fin(b.close)) + (D.dash ? clamp(d - fin(D.dash.stop, 1), 0, fin(D.dash.max)) : 0)) / (d || 1) / this.A.drawScale;
    this.G.x = (x * c - z * s) * k;
    this.G.z = (x * s + z * c) * k;
  }

  /** The share of his dash that will be behind him in `s` s. */
  _share(s) {
    return fin(this.A.host.brain.dashDone?.(this.rush.b, this.rush.m + s));
  }

  /** … and of what is left of it when share `a` of it is behind him. */
  _rest(s, a) {
    return s >= this.tc ? 1 : clamp((this._share(s) - a) / Math.max(1e-3, 1 - a), 0, 1);
  }

  /** … and stands still there: the blow is held with the last of the way to go, or he is there. */
  _held(s) {
    return this._share(s + FOOTWORK.rush.held) - this._share(s) < 0.01;
  }

  /** A dash into the blow that is next: is there one, how long until he springs, and until he is down again? */
  _dash() {
    const D = this.rush, h = this.A.host, b = this.next >= 0 ? this.beats[this.next] : null;
    const under = D.on && D.b === b && D.to <= 0; // (on his way: until the blow)
    D.on = D.held = false;
    if (!b?.def.dash || !(this.tc < Infinity) || b.def.clip || h.position.y > 0.03 || (!under && Math.hypot(this.G.x, this.G.z) < FOOTWORK.rush.least)) return;
    const r = this.ahead.at(this._clip(this.tc), _r2), mir = this.mir[this.next] === 1;
    if (r[1] > ANK + 0.05 || r[5] > ANK + 0.05) return; // (a flying kick: the clip's and bossBody.js's)
    D.on = true;
    D.b = b;
    D.m = b.impact - this.tc;
    D.front = r[2] > r[6] !== mir ? 0 : 1;
    const K = FOOTWORK.rush, a = this._share(0), go = Math.max(K.go, a + 0.02);
    if ((under && !(this.tc > K.held && this._held(0))) || (a >= K.go && this._share(1 / 60) - a > 1e-3)) D.to = 0;
    else {
      D.to = this.tc;
      for (let s = 1 / 60; s < this.tc; s += 1 / 60) {
        if (this._share(s) < go) continue;
        D.to = s;
        break;
      }
      D.held = a >= K.go;
      if (D.held && Math.hypot(this.G.x, this.G.z) < K.least) D.on = false; // (what is left is a step)
    }
    // (he hung in the air with both feet up as long as his dash was held)
    D.land = this.tc;
    for (let s = D.to; s < this.tc - K.held; s += 1 / 60) {
      if (!this._held(s)) continue;
      D.land = s;
      D.front = this._want(0, s, _w).z > this._want(1, s, _w2).z ? 0 : 1;
      break;
    }
  }

  /** Is the blow that is next struck with one foot off the floor: which one carries him, and from when on. */
  _prop() {
    const K = this.prop, n = this.next, small = FOOTWORK.small;
    if (K.i === n && K.act === this.act) return K.on;
    K.i = n;
    K.act = this.act;
    K.on = false;
    const D = n >= 0 ? this.beats[n].def : null;
    if (!D || D.leap || D.lift || D.clip || D.dash) return false;
    if (D.blink && !this.beats[n]._blinked) return (K.i = -2), false; // (gone, and there again first)
    const r = this.ahead.at(this.hits[n], _r2), k = r[1] > ANK + small && r[5] < ANK + 0.06 ? 0 : r[5] > ANK + small && r[1] < ANK + 0.06 ? 1 : -1;
    if (k < 0 || r[12] < 0.6 || upAt(this.ahead.clip?.up, this.hits[n]) > 0.05) return false; // (his own clip has him off the floor with it: a foot that hangs down there carries nobody)
    const from = n > 0 ? this.hits[n - 1] + 0.02 : 0;
    let t = this.hits[n];
    while (t - 1 / HZ > from && this.ahead.at(t - 1 / HZ, _r2)[k * 4 + 1] > ANK + 0.4 * small) t -= 1 / HZ;
    K.on = true;
    K.foot = 1 - k;
    K.up = t;
    return true;
  }

  /** Foot `i` has struck, and is on its way back: no faster than a leg comes back (it was out at the hero's head in one frame and
   *  under his own knee in the next) → _in: x, z, y. (A heel that came down with its blow has landed: it has no way back.) */
  _comesBack(i, F, x, y, z, dt, kicks, off) {
    const K = FOOTWORK.back;
    if (F.lock || F.mode === 1 || off || !(dt > 0)) return (F.struck = false);
    if (!F.struck) {
      // (from the frame after the blow on: in the frame of the hit the leg is still on its way out. Held back in that one too, it stood with
      // its knee folded through the whole freeze, and opened after it)
      if (this.since < 0.04 && F.mode === 2 && F.oy > ANK + K.up && y > ANK + K.lit) (F.struck = true), (F.pace = 0);
      return false;
    }
    const X = x - F.ox, Y = y - F.oy, Z = z - F.oz, d = Math.sqrt(X * X + Y * Y + Z * Z);
    const left = kicks && i === this.prop.foot ? this.prop.up - this.t - K.by[1] : this.tc - K.by[0];
    const v = Math.min(F.pace + K.gain * dt, Math.max(K.most, d / Math.max(dt, left)));
    F.pace = Math.min(v, d / dt);
    if (d <= v * dt) {
      // (caught up, on its way into the next kick: that one goes at its own pace. A heel that fell no faster than this came down after its blow)
      if (this.next >= 0 && this.beats[this.next].def.part === (i ? 'footL' : 'footR')) F.struck = false;
      return false;
    }
    const k = (v * dt) / d;
    _in[0] = F.ox + X * k;
    _in[1] = F.oz + Z * k;
    _in[2] = F.oy + Y * k;
    return true;
  }

  /** Where the clip wants foot `i` in `s` s, seen from where he is now. */
  _want(i, s, o) {
    const r = this.ahead.at(this._clip(s), _r), k = (this.m ? 1 - i : i) * 4, sd = this.m ? -1 : 1;
    let x = r[k] * sd, z = r[k + 2], y = r[k + 3] * sd;
    if (this.lag) {
      const g = this.lag * Math.exp(-9 * s), c = Math.cos(g), n = Math.sin(g), x0 = x;
      x = x * c + z * n;
      z = z * c - x0 * n;
      y += g;
    }
    this._way(s);
    o.x = x + _go[0];
    o.y = r[k + 1];
    o.z = z + _go[1];
    o.yaw = y;
    return o;
  }

  /** How much of what a heel that comes up gives its leg a foot has, (fx, fz) from its hip and pointing `yaw`: all of it behind him, none
   *  out in front of him (1..0: nothing rolls over a foot he has not come to yet). */
  _rolls(fx, fz, yaw) {
    return 1 - smoothstep(-0.05, 0.1, fx * Math.sin(yaw) + fz * Math.cos(yaw));
  }

  /** (x, z) as far from under the hip it will have in `s` s as that leg can stand (`more` m further) → _in; true: pulled in.
   *  (`fy`: the way a foot he stands on points: `more` and `reach` are what its heel gives, `_rolls`) */
  _within(i, x, z, more, s, reach, low = 0, back = null, fy = NaN) {
    const c = this.A.cur, on = this.shift;
    let bx = c[P.bodyX] + (back ? back.x : 0), by = c[P.bodyY] - low, bz = c[P.bodyZ] + (back ? back.z : 0), yaw = c[P.yaw], tilt = Math.cos(c[P.pitch]);
    if (s > 0) {
      const r = this.ahead.at(this._clip(s), _r2);
      this._way(s);
      bx = r[8] + _go[0];
      by = r[9];
      bz = r[10] + _go[1];
      yaw = r[11] + this.lag * Math.exp(-9 * s);
      tilt = r[12];
    }
    const cy = Math.cos(yaw), sy = Math.sin(yaw), sd = i ? DIM.hip[0] : -DIM.hip[0];
    let hx = bx + sd * cy, hz = bz - sd * sy;
    // (a foot that came down in front with the way his body is brought onto the hero is where his hips will be over it. The one behind is not
    // drawn after them for that: it goes up on its toes, react.js)
    if (!(s > 0) && this._onto(x - hx, z - hz)) (hx += on[0]), (hz += on[2]);
    // (nor is the foot he turns on drawn after his hips, but his hips brought over it: it slid half a metre in under him as the turn began)
    if (!(s > 0) && this.turn.foot === i && this._leans(x, z)) (hx += _lean.x), (hz += _lean.z), (by += _lean.y);
    const r = Number.isFinite(fy) ? this._rolls(x - hx, z - hz, fy) : 1, up = Math.max(0.3, DIM.pivot + by - HIP_DOWN * tilt - ANK - reach * r);
    const most = Math.max(0.16, Math.sqrt(Math.max(0, LEG_MOST * LEG_MOST - up * up))) + more * r, d = Math.hypot(x - hx, z - hz), k = d > most ? most / d : 1;
    _in[0] = hx + (x - hx) * k;
    _in[1] = hz + (z - hz) * k;
    return k < 1;
  }

  /** Is a foot (dx, dz) from its hip nearer to it once his body is brought onto the hero (`shift`)? */
  _onto(dx, dz) {
    const o = this.shift;
    return Math.hypot(dx - o[0], dz - o[2]) < Math.hypot(dx, dz);
  }

  /** How much lower (m) his hips would have to be for the foot he stands on at (x, z, yaw) to be where that leg reaches: `more` m
   *  further with its heel up, which one out in front of him has no use for. */
  _sinks(i, x, z, yaw, more, reach) {
    const c = this.A.cur, sd = i ? DIM.hip[0] : -DIM.hip[0], on = this.shift;
    let fx = x - c[P.bodyX] - sd * Math.cos(c[P.yaw]), fz = z - c[P.bodyZ] + sd * Math.sin(c[P.yaw]);
    if (this._onto(fx, fz)) (fx -= on[0]), (fz -= on[2]);
    const d = Math.max(0, Math.hypot(fx, fz) - more * this._rolls(fx, fz, yaw));
    const up = DIM.pivot + c[P.bodyY] - HIP_DOWN * Math.cos(c[P.pitch]) - ANK - reach, way = Math.hypot(d, up), over = Math.max(0, 1 - LEG_MOST / way), l = Math.hypot(fx, fz), G = this.give;
    // (the shortest way there is along that leg → `give`: over a foot under him down, toward one far behind him back. Sunk alone, a hand's
    // breadth of way took a foot of his height in two frames, and he came up out of it as fast)
    G.y = up * over;
    G.x = l > 1e-4 ? (fx / l) * d * over : 0;
    G.z = l > 1e-4 ? (fz / l) * d * over : 0;
    return up - Math.sqrt(Math.max(0, LEG_MOST * LEG_MOST - d * d));
  }

  /** His hips held back from the clip's toward (x, z): as far as they get in `dt` → _hold. */
  _backs(x, z, dt) {
    const B = this.back, dx = x - B.x, dz = z - B.z, l = Math.hypot(dx, dz), most = FOOTWORK.stay.rate[x * x + z * z > B.x * B.x + B.z * B.z ? 0 : 1] * dt, k = l > most ? most / l : 1;
    _hold.x = B.x + dx * k;
    _hold.z = B.z + dz * k;
    return _hold;
  }

  _apart(w, x, z, yaw) {
    return Math.hypot(w.x - x, w.z - z) + FOOTWORK.turn * Math.abs(wrapAngle(w.yaw - yaw));
  }

  // ---------------------------------------------------------------- where a foot goes next
  /**
   * A foot that stands at (x, z, yaw): does it leave now, and where to? Into `goal`: `t` the moment of the clip it is meant for,
   * `dur` how long it has.
   */
  _plan(i, x, z, yaw, reach) {
    const F = FOOTWORK, o = this.goal, U = this.rush, tc = U.on ? U.to : this.tc, D = F.dur; // (a dash to come: nothing but his coil until he springs)
    o.go = false;
    if (this.since < F.after) return o;
    const time = (d) => clamp(D[0] + D[1] * d, D[2], D[3]);
    if (this.kicks) {
      // a kick: the foot he will stand on goes to where he will be, down as the other one leaves; that one stays
      const left = this._until(this.prop.up);
      if (i !== this.prop.foot) {
        if (left < 0.35) return o;
      } else {
        const w = this._want(i, tc, _w2), d = this._apart(w, x, z, yaw), dur = clamp(time(d), D[2], Math.max(D[2], left));
        if (d < F.at || (left > dur + F.kick.spare && left < 0.35)) return o;
        if (left < 0.35) return this._set(o, w, tc, dur, d);
      }
    }
    const now = this._apart(this._want(i, 0, _w), x, z, yaw), lifted = _w.y > ANK + 0.035;
    let blow = 0;
    if (tc < F.far && !U.on) {
      const c = this._want(i, tc, _w2);
      if (c.y < ANK + 0.05) {
        blow = this._apart(c, x, z, yaw);
        if (blow < F.at) return o; // he stands where he strikes from
      }
    }
    // where the clip lets it rest, this side of the blow
    const first = time(Math.max(now, blow)), most = Math.min(F.rest, tc - F.before);
    let s = Math.min(first, Math.max(0, most)), rest = 0;
    this._want(i, s, _w);
    for (let h = 1 / 30; s + h <= most; s += h) {
      const n = this._want(i, s + h, _w3), v = Math.hypot(n.x - _w.x, n.z - _w.z) / h;
      if (n.y > ANK + F.small) break; // (from there on the clip has it in the air)
      if (v < F.still && n.y < ANK + 0.035) {
        // (how long it stays there)
        for (rest = h; s + rest + h <= most && rest < 0.3; rest += h) {
          const q = this._want(i, s + rest + h, _w3);
          if (Math.hypot(q.x - _w.x, q.z - _w.z) > F.near || q.y > ANK + 0.035) break;
        }
        break;
      }
      Object.assign(_w, n);
    }
    const d = this._apart(_w, x, z, yaw), on = blow ? this._apart(_w2, _w.x, _w.z, _w.yaw) : 0;
    // straight to the blow's own place: no time for two steps, or nothing worth a stop on the way (a stance he waits in is, if
    // he strikes from it: he takes it at once)
    const two = time(d) + (on < F.at * 1.5 ? 0 : time(on) + F.after) + F.before;
    if (blow && (d < F.at * 1.2 || rest < F.dwell || two > tc)) {
      // (the other one has to go after it: this one makes haste)
      const need = this._needs(1 - i, tc), full = time(blow);
      const dur = need > F.at ? clamp(tc - F.before - time(need) * (1 - F.over) - 0.03, Math.min(full, Math.max(0.1, blow * this.A.drawScale * STEP_PACE)), full) : full;
      const left = tc - F.before - dur;
      if (left < 0) {
        if (blow > 0.3 && tc > 0.09) return this._set(o, _w2, tc, Math.max(0.08, tc - F.before), blow); // (it has to: down as the blow lands)
        return o;
      }
      if (left > 0.03) {
        // the foot in front goes last, into the blow; the other one as soon as its leg reaches there, or as far as it does if
        // the way is long (it comes up to the front one, which then goes)
        const O = this._want(1 - i, tc, _w3);
        if (_w2.z > O.z + 0.05) return o;
        if (this._within(i, _w2.x, _w2.z, 0.03, dur, reach)) {
          this._short_of(i, _w2, _w2.z, _in);
          if (Math.hypot(_in[0] - x, _in[1] - z) < FOOTWORK.gather || blow < 0.35) return o;
        }
      }
      return this._set(o, _w2, tc, dur, blow);
    }
    if (d < F.at) return o;
    const dur = time(d);
    if (tc < dur + F.before) return o;
    // (not before the clip's own foot is on its way, or it has to be there)
    if (!lifted && now < Math.max(F.wait * d, 0.06) && s > dur + 0.04) return o;
    return this._set(o, _w, s, dur, d);
  }

  /** His weight is on foot `i`, which stands at (x, z) and would go to `g`: it does not leave yet. Not where it goes further out the way he
   *  leans (he steps into it), nor with a blow to come that leaves no time for it. */
  _bears(i, x, z, g, dt, reach) {
    const F = this.A.feet[i], O = this.A.feet[1 - i], K = FOOTWORK.bears, D = FOOTWORK.dur, M = this.A.joints?.lean, HS = this.A.drawScale;
    const need = this.tc < Infinity ? this._needs(1 - i, this.tc) : 0, most = this.tc < Infinity ? Math.min(K.most[0], this.tc - FOOTWORK.before - g.dur - (need > FOOTWORK.at ? (D[0] + D[1] * need) * (1 - FOOTWORK.over) : 0)) : K.most[1];
    if (!O.lock || !Number.isFinite(M?.mx) || F.waited >= most || most <= 0 || this._within(i, x, z, 0, 0, reach)) return (F.waited = 0), false;
    const wx = (O.wx - this.px) / HS, wz = (O.wz - this.pz) / HS, ox = wx * this.c - wz * this.s, oz = wx * this.s + wz * this.c, cx = M.mx - ox, cz = M.mz - oz, d = Math.hypot(cx, cz);
    const on = d > K.near && Math.hypot(M.mx - x, M.mz - z) < d && (g.x - x) * cx + (g.z - z) * cz < K.out * d;
    F.waited = on ? fin(F.waited) + dt : 0;
    return on;
  }

  /** With foot `i`, which stands at (x, z), gone on to `g` and the other one where it is, his hips would come back behind both of them: he would sit
   *  on nothing until that one had followed. It waits, and the other one goes first; before a dash there may be time for neither, and both go with
   *  the spring. (The clips change both his feet over in one between two blows, and draw him back over the new one behind.) */
  _sits(i, x, z, g) {
    const U = this.rush, O = this.A.feet[1 - i], HS = this.A.drawScale, K = FOOTWORK.sits, dash = U.on && U.to > 0;
    if (!O.lock) return false;
    const s = dash ? U.to : Math.max(g.dur, Math.min(this._until(g.t), g.dur + 0.1));
    const wx = (O.wx - this.px) / HS, wz = (O.wz - this.pz) / HS, ox = wx * this.c - wz * this.s, oz = wx * this.s + wz * this.c;
    const r = this.ahead.at(this._clip(s), _r2);
    this._way(s);
    const hx = r[8] + _go[0], hz = r[10] + _go[1], off = beside(hx, hz, g.x, g.z, ox, oz);
    if (off < K.off || Math.min(g.z, oz) < hz + K.ahead) return false; // (hips that are on their way past his feet fall into the step)
    if (dash && beside(hx, hz, x, z, ox, oz) < off - K.less) return true;
    const w = this._want(1 - i, s, _w4);
    return w.y < ANK + 0.05 && Math.hypot(w.x - ox, w.z - oz) > K.far && beside(hx, hz, x, z, w.x, w.z) < off - K.less;
  }

  /** Foot `i`, which stands at (x, z, yaw), leaves for `g`: the leg of the other one would end before it is down again, and that foot was drawn in
   *  under him as he stood on it (home from a blow out of a long lunge). It goes first, if it has to go as well. Only while he stands where he is
   *  and has the time for both: on the run, and springing off, the rear foot stayed on the floor behind him and he fell after his own hands. */
  _alone(i, x, z, yaw, g, roll, reach) {
    const O = this.A.feet[1 - i], HS = this.A.drawScale, K = FOOTWORK.alone;
    if (!O.lock || !(reach > 0) || Math.hypot(this.v.x, this.v.z) > K.still || Math.min(this.tc, this.rush.on ? this.rush.to : Infinity) < K.time) return false;
    if (this._within(i, x, z, roll, 0, reach, 0, null, yaw)) return false; // (its own leg has ended: it is the one that goes)
    const wx = (O.wx - this.px) / HS, wz = (O.wz - this.pz) / HS, ox = wx * this.c - wz * this.s, oz = wx * this.s + wz * this.c;
    return this._within(1 - i, ox, oz, roll, g.dur, reach, 0, null, wrapAngle(O.wyaw - this.yaw)) && Math.hypot(ox - _in[0], oz - _in[1]) > K.short && this._needs(1 - i, Math.max(g.dur, this._until(g.t))) > FOOTWORK.at;
  }

  /** How far foot `i` still is from where the blow in `s` s wants it (0: that one has it in the air). */
  _needs(i, s) {
    const F = this.A.feet[i], HS = this.A.drawScale, w = this._want(i, s, _w4);
    if (w.y > ANK + 0.05) return 0;
    const wx = ((F.lock ? F.wx : F.qx) - this.px) / HS, wz = ((F.lock ? F.wz : F.qz) - this.pz) / HS;
    return this._apart(w, wx * this.c - wz * this.s, wx * this.s + wz * this.c, wrapAngle((F.lock ? F.wyaw : F.qyaw) - this.yaw));
  }

  /** Is foot `i` on its way off within `s` s: elsewhere, or off the floor? */
  _goes(i, s) {
    return this._want(i, s, _w3).y > ANK + 0.03 || this._needs(i, s) > 0.12;
  }

  // ---------------------------------------------------------------- which foot is in front
  /** Is beat `b` struck with the other foot in front than its clip has it (bossBody.js asks too: the step into it). */
  mirrorOf(b) {
    const h = this.A.host;
    if (!this.A.pieces?.legs || !h || h.mode !== 'act' || !h.brain?.clip?.kit?.evalClip) return false;
    if (h.brain.act !== this.act) {
      this.ahead.of(h.brain.clip);
      this.t = Math.max(0, fin(h.brain.clipT));
      this._blows();
    }
    const i = this.beats.indexOf(b);
    if (i < 0) return false;
    if (this.mir[i] < 0) this._decide(i);
    return this.mir[i] === 1;
  }

  /** The way his root goes from here to blow `i` (world m, his axes) → _go, as far as it can be told. */
  _toBlow(i) {
    const h = this.A.host, b = this.beats[i], D = b.def, w = h.bossBody?.lunge?.way, HS = this.A.drawScale, c = Math.cos(h.yaw), s = Math.sin(h.yaw);
    _go[0] = _go[1] = 0;
    if (w?.b === b && Math.abs(w.x) + Math.abs(w.z) > 0) {
      _go[0] = (w.x * c - w.z * s) / HS;
      _go[1] = (w.x * s + w.z * c) / HS;
      return;
    }
    const P0 = h.game?.player?.position, d = P0 ? Math.hypot(P0.x - h.position.x, P0.z - h.position.z) : 0;
    let z = 0;
    if (b.close > 0 && P0) z += clamp(d - h.brain._ideal(D.zone), 0, b.close);
    if (D.dash && P0) z += clamp(d - fin(D.dash.stop, 1), 0, fin(D.dash.max));
    if (D.travel) z += trackAt(D.travel, 1);
    _go[1] = z / HS;
  }

  /** … settled as the blow before it lands (or the move begins): the fewer steps, the clip's own stance if they are about the same. */
  _decide(i) {
    const M = FOOTWORK.mirror, h = this.A.host, b = this.beats[i], D = b.def, A = this.A, HS = A.drawScale;
    this.mir[i] = 0;
    if (h.position.y > 0.05 || /foot|feet|calf|knee/i.test(D.part ?? '') || D.clip || D.leap || D.blink || D.lift || D.wjBlink || D.flit) return;
    const r = this.ahead.at(this.hits[i], _r2);
    if (r[1] > ANK + 0.05 || r[5] > ANK + 0.05 || r[12] < 0.8) return;
    const front = r[2] > r[6] ? 1 : -1; // (the clip's: right +)
    if (wrapAngle(r[11]) * front > M.yaw[0]) return;
    for (let u = 0.08; u < 0.42; u += 0.08) if (wrapAngle(this.ahead.at(this.hits[i] - u, _r)[11]) * front > M.yaw[1]) return;
    this._toBlow(i);
    const gx = _go[0], gz = _go[1], c = Math.cos(h.yaw), s = Math.sin(h.yaw);
    let own = 0, other = 0;
    for (let k = 0; k < 2; k++) {
      const F = A.feet[k];
      if (!F.init) return;
      const wx = ((F.lock ? F.wx : F.aim ? F.gx : F.qx) - h.position.x) / HS, wz = ((F.lock ? F.wz : F.aim ? F.gz : F.qz) - h.position.z) / HS;
      const x = wx * c - wz * s, z = wx * s + wz * c, a = k * 4, o = 4 - a;
      own += Math.hypot(r[a] + gx - x, r[a + 2] + gz - z);
      other += Math.hypot(-r[o] + gx - x, r[o + 2] + gz - z);
    }
    const wait = this._until(this.hits[i]);
    if (other < own - M.least - M.more * Math.max(0, wait - M.calm)) this.mir[i] = 1;
  }

  /** A foot that is behind the other one in the stance it goes to does not pass it on the way (`w`: where the clip wants it; `z`: how
   *  far on it was going; `p`: that place, held short). */
  _short_of(i, w, z, p) {
    const F = this.A.feet[1 - i], c = this.c, s = this.s, HS = this.A.drawScale;
    if (!F.lock || !(w.z < this._want(1 - i, this.tc < 9 ? this.tc : 0, _w4).z - 0.05)) return;
    const wx = (F.wx - this.px) / HS, wz = (F.wz - this.pz) / HS, oz = wx * s + wz * c - FOOTWORK.behind;
    if (p[1] > oz) p[1] = Math.max(oz, Math.min(p[1], z));
  }

  _set(o, w, s, dur, d) {
    o.go = true;
    o.x = w.x;
    o.z = w.z;
    o.yaw = w.yaw;
    o.t = this._clip(s);
    o.dur = dur;
    o.d = d;
    return o;
  }

  // ---------------------------------------------------------------- a turn right round on the floor
  /** Looks for one in what is coming, and picks the foot he turns on as it starts. */
  _spin(c, s, HS, px, pz, yaw, how) {
    const K = FOOTWORK.spin, T = this.turn, A = this.ahead, dur = A.clip.dur, F = this.A.feet;
    if (T.on && this.t > Math.max(T.to, T.b) + 0.02) T.on = false;
    if (this.beats[0]?.def.clip) return; // (a model's own clip has the leg that goes round)
    for (let u = Math.max(T.seen, this.t - 1 / HZ); !T.on && u < Math.min(dur, this.t + 0.12); u += 1 / HZ) {
      T.seen = u + 1 / HZ;
      const y0 = A.at(u, _r)[11], up = _r[12], rate = wrapAngle(A.at(u + 1 / HZ, _r)[11] - y0) * HZ;
      if (!(Math.abs(rate) > K.rate) || up < K.flat) continue;
      const dir = Math.sign(rate);
      let v = u, all = 0, y = y0;
      while (v < dur && v < u + 1.1) {
        const r = A.at(v + 1 / HZ, _r), w = wrapAngle(r[11] - y) * HZ;
        if (w * dir < K.rate * 0.6 || r[12] < 0.5) break;
        all += w / HZ;
        y = r[11];
        v += 1 / HZ;
      }
      T.seen = v;
      if (Math.abs(all) < K.turn) continue;
      T.on = true;
      T.ok = T.low = T.walks = false;
      T.from = u;
      T.to = v;
      T.deep = smoothstep(K.deep[0], K.deep[1], -Math.max(A.at(u, _r)[9], A.at((u + v) / 2, _r)[9], A.at(v, _r)[9]));
      T.all = all;
      // (the free foot is off the floor between the blows, not in one)
      const n = v - u;
      T.a0 = u + K.go[0] * n;
      T.b = u + K.go[1] * n + K.late;
      for (const h of this.hits) {
        if (h < u - 0.03 || h > T.b + 0.03) continue;
        if (h < u + 0.42 * n) T.a0 = Math.max(T.a0, h + 0.015);
        else T.b = Math.min(T.b, h - 0.012);
      }
      if (T.b - T.a0 < 0.08) T.on = false;
    }
    if (!T.on || T.ok || this.t < T.a0) return;
    // it starts: the foot that is where the end of the turn wants it carries him; of two alike the one under him
    T.ok = true;
    // (a sweep: the foot that struck is the blow's, long and low all the way round as its clip has it; he goes round on the other)
    const sw = this._swept();
    if (sw >= 0) {
      T.foot = 1 - sw;
      T.low = true;
      return;
    }
    if (this._walks(c, s, HS, px, pz, yaw, how.pivot)) T.walks = true;
    let best = Infinity;
    for (let i = 0; i < 2 && !T.walks; i++) {
      if (!F[i].lock) continue;
      const wx = (F[i].wx - px) / HS, wz = (F[i].wz - pz) / HS, x = wx * c - wz * s, z = wx * s + wz * c, w = this._want(i, Math.max(0, this._until(T.to)), _w);
      const cost = Math.hypot(w.x - x, w.z - z) + 0.3 * Math.hypot(x, z) + (z > 0 ? 0 : 0.08);
      if (cost < best) {
        best = cost;
        T.foot = i;
      }
    }
    if (best > K.travel && !T.walks) {
      T.on = false; // (both off the floor, or carried further than one foot reaches: the clip's own)
      return;
    }
    const S = F[1 - T.foot], O = F[T.foot], x = (S.lock ? S.wx : S.qx) - O.wx, z = (S.lock ? S.wz : S.qz) - O.wz;
    T.a = Math.atan2(x, z);
    T.r = Math.hypot(x, z) / HS;
    T.all = T.goes = this._turned(T.a0, T.b); // (this one's: two whirls in a row are seen as one, and it went round twice)
    if (!T.walks) T.then = this._rests(1 - T.foot);
    T.by = T.ty = NaN;
    S.sy = S.lock ? 0 : Math.max(0, fin(S.oy, ANK) - ANK);
    S.lyaw = S.lock ? S.wyaw : fin(S.qyaw, yaw);
    S.lock = false;
    S.mode = 4;
    S.s = 0;
    S.led = S.told = S.down = S.aim = false;
  }

  /** Where blow `n` has foot `i`, seen from where he is now (_b, his axes), as far as the way he goes until then (_go) can be told: what is
   *  left of the blow before it, and its own. */
  _spotOf(n, i, HS) {
    const before = this.beats[n - 1], mir = this.mir[n] === 1, r = this.ahead.at(this.hits[n], _r), k = (mir ? 1 - i : i) * 4;
    this._toBlow(n);
    if (before.def.travel && this.A.host.bossBody?.lunge?.way?.b !== this.beats[n]) _go[1] += Math.max(0, trackAt(before.def.travel, 2) - fin(before._trav)) / HS;
    _b.x = (mir ? -r[k] : r[k]) + _go[0];
    _b.y = r[k + 1];
    _b.z = r[k + 2] + _go[1];
    _b.yaw = mir ? -r[k + 3] : r[k + 3];
    return _b;
  }

  /** He goes on over the floor as he turns, to a blow that comes soon: he turns on the foot in front, and the other one is down beyond it once
   *  most of the turn is done, where that blow has it (T.x, T.z in the world); then the one he turned on steps after. (Round until the blow, it
   *  hung beside him for half of the way, and the one he stood on was drawn along the floor after him.) */
  _walks(c, s, HS, px, pz, yaw, out) {
    const n = this.next, K = FOOTWORK.spin.walks, T = this.turn, F = this.A.feet;
    if (n < 1 || this.tc > K.soon || !F[0].lock || !F[1].lock) return false;
    // (a dash he springs into after the turn is no part of it: the foot was down where the dash would end, and he sat back on nothing until then)
    const B = this.beats[n];
    if (B.def.dash && !(fin(this.A.host.brain.dashDone?.(B, B.impact - (this.hits[n] - T.b))) > 0.02)) return false;
    this._spotOf(n, 0, HS);
    const gx = _go[0], gz = _go[1], l = Math.hypot(gx, gz), on = (i) => (((F[i].wx - px) * c - (F[i].wz - pz) * s) * gx + ((F[i].wx - px) * s + (F[i].wz - pz) * c) * gz) / l;
    if (l < K.way) return false;
    const foot = on(1) > on(0) ? 1 : 0, end = Math.min(T.b, this.hits[n]), all = Math.abs(this._turned(T.a0, end)), b = this._spotOf(n, 1 - foot, HS);
    let t = T.a0;
    while (t < end && Math.abs(this._turned(T.a0, t)) < K.turn * all) t += 1 / HZ;
    t = Math.max(t, T.a0 + K.least, Math.min(end, this.hits[n] - K.steps));
    if (b.y > ANK + 0.05 || this.hits[n] - t < K.before) return false;
    // (his hips are not round yet as it comes down: it points as far out of them as a foot goes, and they come round over it)
    const at = this.ahead.at(t, _r)[11], sd = foot ? -1 : 1, turn = wrapAngle(b.yaw - at) * sd;
    T.yaw = yaw + at + (out ? clamp(turn, -out[1], out[0]) : turn) * sd;
    T.foot = foot;
    T.n = n;
    T.x = px + HS * (b.x * c + b.z * s);
    T.z = pz + HS * (b.z * c - b.x * s);
    T.b = T.to = t;
    T.then = this.hits[n];
    T.seen = Math.max(t, this.hits[n] - 0.02); // (what is left of it until then is no turn of its own)
    return true;
  }

  /** The clip may have the foot that goes round slide on over the floor after the turn: when it is where it stays (not past the next
   *  blow). There it lands, at once. */
  _rests(i) {
    const T = this.turn, A = this.ahead, k = (this.m ? 1 - i : i) * 4, K = FOOTWORK.spin.rest;
    let t = T.b, to = Math.min(A.clip.dur, T.b + K[0]);
    for (const h of this.hits) if (h > T.b - 0.02) to = Math.min(to, h);
    A.at(t, _r);
    for (let x = _r[k], z = _r[k + 2]; t < to; t += 1 / HZ) {
      A.at(t + 1 / HZ, _r);
      if (Math.hypot(_r[k] - x, _r[k + 2] - z) * HZ < K[1]) break;
      x = _r[k];
      z = _r[k + 2];
    }
    return t;
  }

  /** The foot a sweep in this turn is struck with, or -1. */
  _swept() {
    const T = this.turn;
    for (let i = 0; i < this.hits.length; i++) {
      const D = this.beats[i].def;
      if (D.sweep && this.hits[i] > T.from - 0.12 && this.hits[i] < T.to) return D.part === 'footL' ? 1 : 0;
    }
    return -1;
  }

  /** How far the clip turns him from moment `a` to moment `b` (rad, the turns counted). */
  _turned(a, b) {
    const A = this.ahead;
    let was = A.at(a, _r)[11], all = 0;
    for (let t = a; t < b - 1e-6; ) {
      t = Math.min(b, t + 1 / HZ);
      const y = A.at(t, _r)[11];
      all += wrapAngle(y - was);
      was = y;
    }
    return all;
  }

  /** What has gone of a way round of `all` rad: the foot goes with his hips, which have `done` rad of theirs behind them, and what it
   *  has to go more or less than they do is spread over the turn (`e`). It left when the turn began and lands as it ends, both at
   *  rest, so there it is behind them, or before them; never by more than a hip gives, `L`. */
  _with(all, done, e, L) {
    const his = done + (all - this.turn.goes) * e;
    return his + L * Math.tanh((all * e - his) / L);
  }

  /** The foot that goes round (world spot, his axes) → the pose; true while it is on its way. */
  _round(i, F, cur, ip, iy, c, s, HS, px, pz, yaw, dt) {
    const K = FOOTWORK.spin, T = this.turn, O = this.A.feet[T.foot], left = Math.max(0, this._until(T.then));
    const u = clamp((this.t - T.a0) / (T.b - T.a0), 0, 1), e = u * u * (3 - 2 * u), up = Math.sin(Math.PI * u);
    if (T.walks) {
      const b = this._spotOf(T.n, i, HS), x = px + HS * (b.x * c + b.z * s) - T.x, z = pz + HS * (b.z * c - b.x * s) - T.z, k = Math.min(1, (K.walks.goal * HS * dt) / Math.max(1e-6, Math.hypot(x, z)));
      T.x += x * k;
      T.z += z * k;
    }
    const w = this._want(i, left, _w), wx = (T.walks ? T.x : px + HS * (w.x * c + w.z * s)) - O.wx, wz = (T.walks ? T.z : pz + HS * (w.z * c - w.x * s)) - O.wz;
    const a1 = Math.atan2(wx, wz), r1 = Math.hypot(wx, wz) / HS;
    // (the whole way round, the way he turns; and the same way for all of it: the spot it is on its way to moves with the clip, and
    // where that is half a turn off his own the other way round was the nearer one from one frame to the next)
    const by = nearestTurn(wrapAngle(a1 - T.a), Number.isFinite(T.by) ? T.by : T.all);
    T.by = by;
    // (by the clock alone it lagged up to 130 degrees behind his hips in a quick low whirl: the thigh out behind him, the kneecap to the back)
    const done = this._turned(T.a0, clamp(this.t, T.a0, T.b));
    // (out of a long stance it is drawn in as it comes round, and trails further after his hips until it is in. Kept up with them at the
    // length of that stance, a whirl at its fastest as it begins, it went 60 cm in a frame)
    const near = Math.min(K.near, T.r, r1), in_ = u < 0.5 ? smoothstep(0, 0.8, up) : smoothstep(0.1, 0.85, up);
    const far = lerp(lerp(T.r, r1, e), T.deep > 0 ? lerp(near, K.deep[3], T.deep) : near, in_), r = far * HS;
    const a = T.a + this._with(by, done, e, K.lag + K.trails[0] * (1 - smoothstep(K.trails[1], K.trails[2], u)));
    const x = (O.wx + Math.sin(a) * r - px) / HS, z = (O.wz + Math.cos(a) * r - pz) / HS;
    cur[ip] = x * c - z * s;
    cur[ip + 2] = x * s + z * c;
    cur[ip + 1] = ANK + F.sy * (1 - e) + lerp(K.up, K.deep[4], T.deep) * smoothstep(0, 0.45, up);
    const to = T.walks ? T.yaw : w.yaw + yaw;
    const ty = nearestTurn(wrapAngle(to - F.lyaw), Number.isFinite(T.ty) ? T.ty : T.all);
    T.ty = ty;
    cur[iy] = wrapAngle(F.lyaw + this._with(ty, done, e, K.lag) - yaw);
    F.s = u;
    return u < 1;
  }

  // ---------------------------------------------------------------- the frame
  /** He comes down out of a leap, and foot `i` has reached for its spot already (trunk.js `_legs`): where it is drawn → _in. */
  _landed(i, F, px, pz, c, s, HS, yaw) {
    const A = this.A, O = A.trunk?.fly;
    if (!(A.pieces.trunk && O?.on && O.under[i] > 0.8)) return false;
    const g = this._want(i, 0.05, _w), wx = (F.qx - px) / HS, wz = (F.qz - pz) / HS;
    _in[0] = wx * c - wz * s;
    _in[1] = wx * s + wz * c;
    return g.y < ANK + 0.06 && Math.hypot(g.x - _in[0], g.z - _in[1]) < 0.25;
  }

  /** Foot `i` is in a step that the clip before began, and this one, which wants it elsewhere, would have it far from where it is drawn. */
  _astray(F, i, dt) {
    if (F.mode !== 1) return false;
    const { c, s, px, pz } = this, HS = this.A.drawScale, g = this._want(i, F.dur * (1 - F.s), _w), e = smoothstep(0, 1, Math.min(1, F.s + dt / F.dur));
    const wx = (F.wx - px) / HS, wz = (F.wz - pz) / HS, x = wx * c - wz * s, z = wx * s + wz * c;
    return Math.hypot(x + (g.x - x) * e - F.ox, z + (g.z - z) * e - F.oz) > 0.12;
  }

  /** In place of anim.js `_feetClip`. */
  step(dt) {
    const A = this.A, pl = A.player, cur = A.cur, own = pl.atk.def.steps, S = own === true ? CLIP_STEP : own, K = FOOTWORK;
    const clip = pl.atk.def;
    if (!clip.kit?.evalClip) return false;
    const fresh = this.took !== clip;
    this.took = clip;
    const yaw = fin(pl.yaw), px = fin(pl.position.x), pz = fin(pl.position.z), c = Math.cos(yaw), s = Math.sin(yaw), HS = A.drawScale;
    // (a blow that lands at the end of a dash leaves the dash's pace on him all through his recovery (brain.js): he stands)
    const gv = Math.hypot(px - this.px, pz - this.pz) < 1e-5 ? null : pl.groundVel;
    const high = Math.max(0, fin(pl.position.y)), sp = gv ? Math.hypot(fin(gv.x), fin(gv.z)) : 0;
    if (high > 0.03) (this.fell = Math.max(this.fell, high)), (this.lit = 0);
    else if ((this.lit += dt) > K.lands[1]) this.fell = 0;
    const soft0 = S.ease > 0;
    let off = high > 0.03 || sp > S.free;
    // (a long dash of his own goes as far in a frame as a blink does: that one he runs, from its first frame on by its own clock. Over in two
    // frames, more than `far` m in each, it is a flash, and there is no stride in it)
    const skim = S.skim > 0 ? Math.max(0, S.skim - high / HS) : 0;
    const runs = this.rush.on && sp * dt < K.rush.far && this.tc < Infinity && this.next >= 0 && (this.rush.to <= 0 || this._share(1 / 60) - this._share(0) > 1e-3);
    const placed = S.skim > 0 && ((sp * dt > S.jump && !runs) || A.feet[0].init === false);
    if (A.stepCool > 0) A.stepCool -= dt;
    if (this.flew) this._bare();
    this.px = px;
    this.pz = pz;
    this.c = c;
    this.s = s;
    this.yaw = yaw;
    this.on = true;
    // (his body is brought onto the hero after his feet have been placed: react.js. His hips are that much further on by then)
    const R = A.host?.drawn?.react;
    this.shift = R?.legsGo && R.reaching ? R.reach : NOT;

    // ---- the moment, the blows round it, the way he goes
    this.ahead.of(clip);
    this.t = clamp(fin(A.host?.drawnClock?.feet, fin(pl.animT)), 0, clip.dur);
    this._blows();
    this.lag = fin(pl.turnLag);
    this.look = S.look > 0 ? S.look : 0.18;
    const led = S.look > 0 && !!pl.rootAhead, V = this.v;
    const turnIn = (x, z, o, a, b) => {
      o[a] = (x * c - z * s) / HS;
      o[b] = (x * s + z * c) / HS;
    };
    if (gv) turnIn(fin(gv.x), fin(gv.z), V, 'x', 'z');
    else V.x = V.z = 0;
    if (led) turnIn(fin(pl.rootAhead.x), fin(pl.rootAhead.z), V, 'ax', 'az');
    else {
      V.ax = V.x * this.look;
      V.az = V.z * this.look;
    }
    const L = A.host?.bossBody?.lunge?.way;
    if (L && (L.b || this.beats[this.next]?._blinked) && this.tc < Infinity) turnIn(L.x, L.z, this.G, 'x', 'z');
    else {
      this.G.x = V.ax;
      this.G.z = V.az;
    }
    if (placed) this.turn.on = false;
    else if (!off) this._spin(c, s, HS, px, pz, yaw, S);
    else this.turn.on = false;

    this._soon();
    this._dash();
    if (this.rush.held) off = false; // (the pace he came at is still on him in the frame that stops him)
    this._stance(cur, dt, high);
    const rush = this.rush.on && !placed && high <= 0.03, sprung = rush && (this.rush.to <= 0 || runs);
    const kicks = (this.kicks = this._prop() && !off && !placed && !rush);
    const St = led ? pl.stride : null, T0 = this.turn, Y = K.stay;
    const soon = rush && this.rush.to < K.rush.soon; // (his dash begins now, or has: one that comes later is no reason to be off the floor)
    const stays = dt > 0 && high <= 0.03 && sp < Y.slow && !soon && !placed && !T0.on ? Y.most * smoothstep(Y.blow[0], Y.blow[1], this.tc) * (1 - smoothstep(Y.long[0], Y.long[1], this.lowT)) : 0;
    let sunk = 0, heldX = 0, heldZ = 0;
    for (let fi = 0; fi < 2; fi++) {
      const F = A.feet[fi], O = A.feet[1 - fi], i = fi ? P.lF : P.rF, iy = fi ? P.lFy : P.rFy;
      // where the clip has it now (blended with the pose he comes from), behind with his body
      let dx = cur[i], dz = cur[i + 2], dyaw = cur[iy], dy = cur[i + 1];
      if (this.lag) {
        const cl = Math.cos(this.lag), sl = Math.sin(this.lag), x = dx;
        dx = dx * cl + dz * sl;
        dz = dz * cl - x * sl;
        dyaw += this.lag;
      }
      if (this._comesBack(fi, F, dx, dy, dz, dt, kicks, high > 0.03 || placed)) (dx = _in[0]), (dz = _in[1]), (dy = _in[2]);
      // (a kick's other foot is down before this one leaves the floor)
      const waits = kicks && fi !== this.prop.foot && F.lock && this.tc > K.kick.last && (O.lock ? this.tc > K.kick.wait && this._needs(1 - fi, this.tc) > K.at : O.mode === 1 && O.s < 0.85);
      const T = St && !rush && !kicks ? St[fi] : null, swing = waits ? 0 : fin(pl.swing?.[fi]), swung = swing > 0, flat = high <= 0.03, dash = !!T?.dash && flat && !placed;
      const told = !!T && T.go && (dash || !off) && !swung, lands = !!T && T.land > 0 && !F.lock && !swung && flat;
      const pivots = T0.on && T0.ok && T0.foot === fi, rounds = T0.on && T0.ok && T0.foot !== fi && F.mode === 4 && !F.lock;
      const turns = T0.on && !T0.ok && F.lock; // (a turn on one foot is about to begin: neither is let go until one of them is picked for it)
      // (a small lift off the floor is a step of its own, this planner's, but not the last of a way down from higher up: that is the
      // clip's to the floor, else it was set down in one frame; a turn on the spot has one foot down)
      const small = dy > ANK + S.air && dy < ANK + K.small && flat && !swung && (F.lock || F.mode === 1 || F.mode === 4) && this._short(fi);
      const air = !waits && ((off && !lands && !(told && dash) && !sprung) || swung || (dy > ANK + S.air && !small && !pivots && !rounds && !turns && !((told || lands || T?.down) && dy < ANK + 0.2)));
      if (!F.init) {
        F.init = true;
        F.hold = false;
        F.lock = false;
        F.mode = 2;
      } else if (soft0 && !F.lock && (F.own ? fresh && this._astray(F, fi, dt) : F.mode !== 4)) {
        // (out of the walk, or in a step the clip before began, with this foot still up: it goes on from where it is drawn, down where the move wants it)
        const g = this._want(fi, Math.min(0.16, Math.max(0.08, this.tc)), _w), way = Math.hypot(g.x - F.ox, g.z - F.oz);
        this._leave(F, F.ox, Math.max(ANK, F.oy), F.oz, F.oyaw, clamp(K.dur[0] + K.dur[1] * way, 0.1, 0.18), way, px, pz, c, s, yaw, HS, O);
        F.gt = this._clip(F.dur);
      }
      const soft = soft0 && !placed, thrown = soft && sp > S.free * 2;
      let ease = Math.max(A.liftEase ? fin(A.liftEase()) : 0, soft ? S.ease : 0);
      if (swung) ease = Math.min(ease, swing);
      if (kicks && fi !== this.prop.foot && F.lock) ease = Math.max(ease, Math.min(K.kick.ease, this.tc * 0.8));
      if (told && !F.lock && F.mode === 1 && !F.told && Math.hypot(T.x - F.qx, T.z - F.qz) > 0.1 * HS) {
        // on its way somewhere already: it goes on from where it is
        F.wx = F.qx;
        F.wz = F.qz;
        F.wyaw = F.qyaw;
        A._lift(F, 1, F.ox, F.oy, F.oz, F.oyaw, Math.max(0.08, T.left));
        F.lift = clamp(Math.hypot(T.x - F.qx, T.z - F.qz) / HS, 0.2, 1);
        F.least = dash ? 0 : Math.hypot(T.x - F.qx, T.z - F.qz) * STEP_PACE;
        F.led = F.told = true;
        F.gt = -1;
        F.bow = F.split = 0;
        F.due = false;
      }
      if (F.told && !F.lock && F.mode === 1 && F.s < 0.75 && !(T && (T.go || T.hold || T.down))) {
        // the step he was told to take is off (he was struck in the middle of it): the foot comes down from where it is
        this._leave(F, F.ox, F.oy, F.oz, F.oyaw, 0.14, 0.15, px, pz, c, s, yaw, HS, O);
        F.gt = this._clip(F.dur);
      }
      if (!F.lock && !sprung && this.since < K.after && ((F.rush && F.mode === 1) || (F.mode === 2 && !air))) A._plant(F, dx, dz, dyaw, px, pz, c, s, yaw); // (the blow it comes down for has landed: down, where that one has it)
      if (F.rush && !sprung && !F.lock && F.mode === 1 && F.s < 0.9) {
        // (his dash was cut short)
        this._leave(F, F.ox, F.oy, F.oz, F.oyaw, 0.13, 0.3, px, pz, c, s, yaw, HS, O);
        F.gt = this._clip(F.dur);
      }
      F.own = soft0;
      if (F.lock && S.pivot) this._pivot(F, fi, dyaw, cur, yaw, HS, S);

      const freed = soft || placed || !A.feetRelease ? 0 : fin(A.feetRelease(fi)), let_ = off ? freed : 0;
      if (rounds) {
        // it goes round the one he turns on, and stands where the end of the turn wants it
        if (!this._round(fi, F, cur, i, iy, c, s, HS, px, pz, yaw, dt)) {
          A._plant(F, cur[i], cur[i + 2], cur[iy], px, pz, c, s, yaw);
          A.stepCool = 0.02;
        } else {
          this._keep(F, cur, i, iy, c, s, HS, px, pz, yaw, dy);
          continue;
        }
      } else if (F.mode === 4 && !F.lock) {
        // (the turn was cut short)
        this._leave(F, F.ox, F.oy, F.oz, F.oyaw, 0.13, 0.2, px, pz, c, s, yaw, HS, O);
        F.gt = this._clip(F.dur);
      }
      if (air) {
        // the clip's own: a kick, a leap, a dash, eased off the spot it stood on
        const from = F.lock && !thrown;
        if ((let_ > 0 && (F.lock || F.mode === 1)) || (F.lock && ease > 0 && (soft || !off)) || ((soft || A.liftFromStep?.()) && F.mode === 1 && ease > 0 && (soft || !off))) {
          if (from) {
            const wx = (F.wx - px) / HS, wz = (F.wz - pz) / HS;
            F.rx = wx * c - wz * s;
            F.rz = wx * s + wz * c;
            F.ryaw = wrapAngle(F.wyaw - yaw);
            F.ry = ANK;
          } else {
            F.rx = fin(F.ox, dx);
            F.rz = fin(F.oz, dz);
            F.ryaw = fin(F.oyaw, dyaw);
            F.ry = Math.max(ANK, fin(F.oy, ANK));
          }
          F.mode = 3;
          F.s = 0;
          F.dur = let_ > 0 ? let_ : ease;
          // (a leg thrown far away in that time: what is eased off is how far it lags as it leaves, not all of its way. That doubled its speed)
          const g = this._want(fi, F.dur, _w);
          F.cx0 = dx;
          F.cy0 = dy;
          F.cz0 = dz;
          F.goes = soft ? smoothstep(K.throws[0], K.throws[1], Math.hypot(g.x - dx, g.y - dy, g.z - dz)) : 0;
        } else if (F.mode !== 3 || (off && !soft && !(let_ > 0))) F.mode = 2;
        F.lock = false;
      } else if (!F.lock && F.mode === 2 && this._landed(fi, F, px, pz, c, s, HS, yaw)) {
        A._plant(F, _in[0], _in[1], wrapAngle(F.qyaw - yaw), px, pz, c, s, yaw); // (it has reached for the floor there: it stands)
      } else if (!F.lock && F.mode !== 1 && F.oy > ANK + 0.015 && !this._stamps(fi) && ((S.skim > 0 && (F.mode === 3 || F.over)) || (soft && Math.hypot(dx - F.ox, dz - F.oz) > 0.06))) {
        // (held up over the clip's own height, still on its way to the clip's place, or the clip has it elsewhere by now: let down)
        const g = this._want(fi, 0.12, _w), way = lands && T.place ? Math.hypot(T.x - F.qx, T.z - F.qz) / HS : Math.hypot(g.x - F.ox, g.z - F.oz), drops = !lands && this.fell > K.lands[0];
        this._leave(F, F.ox, F.oy, F.oz, F.oyaw, lands ? Math.max(0.05, T.land) : drops ? clamp((F.oy - ANK) / K.lands[2], 0.035, 0.08) : Math.max(S.down, K.dur[0] + K.dur[1] * way), drops ? 0 : way, px, pz, c, s, yaw, HS, O);
        F.gt = this._clip(F.dur);
        F.down = true;
        if (drops && way > K.lands[3]) {
          F.split = 1 - K.lands[3] / way;
          F.sx = F.ox;
          F.sz = F.oz;
        }
      } else if (!F.lock && F.mode === 3 && freed > 0 && Math.hypot(dx - fin(F.ox, dx), dz - fin(F.oz, dz)) > S.at) {
        // (… and still further from its spot than a step: it swings on to it and is planted there)
      } else if (!F.lock && F.mode === 3) {
        const e = smoothstep(0, 1, Math.min(1, F.s + dt / F.dur)), off = fin(F.goes) * (1 - e);
        A._plant(F, lerp(F.rx, dx, e) + off * (dx - F.cx0), lerp(F.rz, dz, e) + off * (dz - F.cz0), F.ryaw + wrapAngle(dyaw - F.ryaw) * e, px, pz, c, s, yaw);
      } else if (!F.lock && F.mode !== 1) {
        A._plant(F, dx, dz, dyaw, px, pz, c, s, yaw); // it comes down: planted where it is
      } else if (F.lock) {
        const wx = (F.wx - px) / HS, wz = (F.wz - pz) / HS, mx = wx * c - wz * s, mz = wx * s + wz * c, my = wrapAngle(F.wyaw - yaw);
        const go = told ? Math.hypot(T.x - F.wx, T.z - F.wz) / HS : 0;
        const near = O.lock || (O.mode === 1 && O.s > K.over && this.tc < K.tight);
        if (sprung) {
          // the front foot at once; the one behind once its leg is straight, or there is only just time for it to come after
          const land = this.rush.land, g = this._want(fi, land, _w2), way = Math.hypot(g.x - mx, g.z - mz), long = !(way < K.at);
          if (long && (fi === this.rush.front || land < K.dur[2] || this._within(fi, mx, mz, S.roll - (1 - K.rush.push) * LEG, 0, S.reach || 0)))
          {
            this._leave(F, mx, ANK, mz, my, Math.max(0.05, this.tc - K.before), way, px, pz, c, s, yaw, HS);
            F.gt = this._clip(this.tc);
            F.rush = true;
            F.halts = !this.rush.held; // (the hold it comes down for is ahead of it)
            F.off0 = Math.hypot(mx - cur[P.bodyX], mz - cur[P.bodyZ]);
            F.dur = Math.max(0.05, land - K.before + dt); // (this frame is the first of it: a short one came down two frames before his root did)
          }
        } else if (told) {
          // (split: his long step has begun with the foot behind, in the frame this one was due: it trailed with it, both up behind him)
          if (this.tc > K.late && (near || T.hop || (O.mode === 1 && O.split > 0)) && go + K.turn * Math.abs(wrapAngle(T.yaw - F.wyaw)) > 0.1) {
            A._tell(F, T, mx, mz, yaw);
            F.gt = -1;
            F.bow = F.split = 0;
            F.due = false;
          }
        } else if (!pivots && !T?.hold && !T?.down && near && A.stepCool <= 0) {
          const g = this._plan(fi, mx, mz, my, S.reach || 0);
          if (!g.go) F.waited = Math.max(0, fin(F.waited) - dt); // (what he waits for is still to come, as a rule)
          else if (!this._sits(fi, mx, mz, g) && !this._bears(fi, mx, mz, g, dt, S.reach || 0) && !this._alone(fi, mx, mz, my, g, S.roll, S.reach || 0)) this._start(F, g, mx, ANK, mz, my, px, pz, c, s, yaw, HS, O);
        }
        if (F.lock && kicks && !O.lock && fi === this.prop.foot && this.tc < K.kick.hop[0] && this.tc > 0.07) {
          // (he kicked with the leg he stands on stretched out behind him: his root had gone on over it)
          const g = this._want(fi, this.tc, _w), way = Math.hypot(g.x - mx, g.z - mz);
          if (way > K.kick.hop[1]) this._start(F, this._set(this.goal, g, this.tc, Math.max(0.08, this.tc - K.before), way), mx, ANK, mz, my, px, pz, c, s, yaw, HS, O);
        }
        if (F.lock && S.reach > 0 && stays > 0) {
          const need = this._sinks(fi, mx, mz, my, S.roll, S.reach), g = need > Y.step[0] && O.lock && !kicks && !T?.hold && !T?.down && A.stepCool <= 0 && this.tc > Y.step[3] && this.since > K.after && !this._goes(1 - fi, Y.step[1]) ? this._want(fi, Y.step[1], _w) : null;
          const way = g ? Math.hypot(g.x - mx, g.z - mz) : 0;
          if (way > Y.step[2] && g.y < ANK + 0.05 && !this._bears(fi, mx, mz, g, 0, S.reach)) this._start(F, this._set(this.goal, g, Y.step[1], Y.step[1], way), mx, ANK, mz, my, px, pz, c, s, yaw, HS, O);
          else if (need > 0) {
            const G = this._sinks(fi, mx, mz, my, S.roll, S.reach) && this.give, l = Math.hypot(G.x, G.z), k = l > stays ? stays / l : 1;
            sunk = Math.max(sunk, Math.min(this.low + Y.rate[0] * dt, G.y, stays));
            if (l * k > Math.hypot(heldX, heldZ)) (heldX = G.x * k), (heldZ = G.z * k);
          }
        }
        // (no blow near and he goes on, fast: he springs off a foot whose leg ends, and is down on it again in `springs` s)
        const soar = F.lock && S.reach > 0 && !pivots && !(this.tc < 0.5 && (soon || !rush)) && this.since > K.after && sp * K.springs > K.drag && this._within(fi, mx, mz, S.roll, 0, S.reach, sunk, null, my);
        if (soar || (F.lock && S.reach > 0 && this._within(fi, mx, mz, S.roll, 0, S.reach, sunk, this._backs(heldX, heldZ, dt)))) {
          // his leg ends: with a good way still to go to the blow the foot goes along in the air and lands with it, else its toe
          // is drawn after him
          const left = Math.hypot(this.G.x, this.G.z) * HS, by = soar ? K.springs : this.tc;
          if (soar || (!pivots && left > K.drag && this.tc > 0.07 && this.tc < 0.5 && (soon || !rush))) {
            const g = this._want(fi, by, _w), split = T?.hold ? K.split : 0;
            // (his long step: a leap with his legs apart, and he lands in the long stance, not with that foot drawn under him)
            this._start(F, this._set(this.goal, g, by, Math.max(0.08, by - K.before), Math.hypot(g.x - mx, g.z - mz) * (1 - split)), mx, ANK, mz, my, px, pz, c, s, yaw, HS, O);
            if (split) {
              F.split = split;
              F.sx = _in[0];
              F.sz = _in[1];
              F.bow = 0;
            }
          } else {
            this._within(fi, mx, mz, S.roll, 0, S.reach, sunk, this._backs(heldX, heldZ, dt));
            A._plant(F, _in[0], _in[1], my, px, pz, c, s, yaw);
          }
        }
      }

      // (how far a dash has it off the floor, 0..1; its sole hangs no steeper than clears the floor)
      let fly = 0;
      const over = swung && S.low > 0 ? Math.min(skim, S.low) : skim;
      if (S.skim > 0) {
        F.up = placed ? 0 : clamp(F.up + ((swung || sp > S.glide) && !F.lock && F.mode !== 1 ? dt : -dt) / S.rise, 0, 1);
        fly = smoothstep(0, 1, F.up);
        if (fly > 0 && !F.lock && F.mode !== 1) {
          const iff = fi ? P.lFf : P.rFf;
          cur[iff] = Math.max(cur[iff], (0.6 * fly) / Math.max(0.3, cur[P.footFlat]));
        }
      }

      // ---- write the foot
      if (F.lock) {
        const wx = (F.wx - px) / HS, wz = (F.wz - pz) / HS;
        cur[i] = wx * c - wz * s;
        cur[i + 1] = ANK;
        cur[i + 2] = wx * s + wz * c;
        cur[iy] = wrapAngle(F.wyaw - yaw);
      } else if (F.mode === 3) {
        F.s = Math.min(1, F.s + dt / F.dur);
        const e = smoothstep(0, 1, F.s), off = fin(F.goes) * (1 - e);
        cur[i] = lerp(F.rx, dx, e) + off * (dx - fin(F.cx0, dx));
        cur[i + 1] = Math.max(lerp(fin(F.ry, ANK), dy, e) + off * (dy - fin(F.cy0, dy)), ANK + over * fly);
        cur[i + 2] = lerp(F.rz, dz, e) + off * (dz - fin(F.cz0, dz));
        cur[iy] = F.ryaw + wrapAngle(dyaw - F.ryaw) * e;
        if (F.s >= 1) F.mode = 2;
      } else if (F.mode === 1) this._fly(F, fi, dt, T, told, lands, S, cur, i, iy, c, s, HS, px, pz, yaw, sp);
      else {
        cur[i] = dx;
        cur[i + 1] = dy;
        cur[i + 2] = dz;
        cur[iy] = dyaw;
        if (fly > 0) cur[i + 1] = Math.max(cur[i + 1], ANK + over * fly);
      }
      F.over = fly > 0 && cur[i + 1] > dy + 0.005;
      this._keep(F, cur, i, iy, c, s, HS, px, pz, yaw, dy);
    }
    this._over(cur, dt);
    this.waited(cur, dt, sunk, heldX, heldZ);
    this._hops(dt, high <= 0.03 && !placed && !this.level ? A.feet : null);
    return true;
  }

  /** How high he is between two steps (`hop`): at every moment as fast upward as brings him down with the first of his feet. */
  _hops(dt, feet) {
    const K = FOOTWORK.hop;
    let left = Infinity;
    if (feet && !feet[0].lock && !feet[1].lock) for (const f of feet) if (f.mode === 1) left = Math.min(left, f.dur * (1 - f.s));
    if (left < Infinity && left > (this.hop > 0 ? dt : K[0])) {
      const g = K[1] / this.A.drawScale;
      this.hop = clamp(this.hop + (0.5 * g * left - this.hop / left) * dt - 0.5 * g * dt * dt, 0, K[2]);
    } else this.hop = this.hop > 0.001 ? this.hop * Math.exp(-40 * dt) : 0;
  }

  /** (`stay`: his hips are wanted `to` lower, and (x, z) from where the clip has them) */
  waited(cur, dt, to, x = 0, z = 0) {
    const B = this.back, h = this._backs(x, z, dt);
    this.low = Math.max(to, this.low - FOOTWORK.stay.rate[1] * dt, 0);
    B.x = h.x;
    B.z = h.z;
    this.lowT = this.low > 0.004 || Math.hypot(h.x, h.z) > 0.004 ? this.lowT + dt : 0;
    cur[P.bodyX] += h.x;
    cur[P.bodyY] -= this.low;
    cur[P.bodyZ] += h.z;
  }

  /** Another clip goes on from the pose that is drawn: what was waited for is in it. */
  handOver() {
    this.low = this.lowT = 0;
    for (const o of [this.ov, this.ovr, this.back]) o.x = o.z = 0;
    this.ov.y = this.ovr.y = 0;
  }

  /** The other foot in front: what the clip asks of one leg is asked of the other, seen in a mirror. */
  _stance(cur, dt, high) {
    const to = this.next >= 0 && high <= 0.05 ? Math.max(0, this.mir[this.next]) : 0, A = this.A;
    if (to !== this.m) {
      // (not while the clip has a foot up: it comes down first)
      // (… and not while one still comes down for the blow that has just landed: it was set down in the next one's stance, both feet
      // a metre away in one frame)
      const last = this.since < FOOTWORK.after, up = (i, y) => !A.feet[i].lock && (last || (A.feet[i].mode !== 1 && cur[y] > ANK + 0.1));
      if (!up(0, (this.m ? P.lF : P.rF) + 1) && !up(1, (this.m ? P.rF : P.lF) + 1)) this.m = to;
    }
    this.mk += (this.m - this.mk) * (1 - Math.exp(-FOOTWORK.mirror.ease * dt));
    if (Math.abs(this.m - this.mk) < 1e-3) this.mk = this.m;
    const swap = (a, b, n, sign) => {
      const u = cur[a + n], v = cur[b + n];
      cur[a + n] = v * sign;
      cur[b + n] = u * sign;
    };
    if (this.m) {
      swap(P.rF, P.lF, 0, -1);
      swap(P.rF, P.lF, 1, 1);
      swap(P.rF, P.lF, 2, 1);
      swap(P.rFy, P.lFy, 0, -1);
      swap(P.rFf, P.lFf, 0, 1);
    }
    if (this.mk > 0) {
      for (let n = 0; n < 3; n++) {
        const u = cur[P.rK + n], v = cur[P.lK + n], sd = n ? 1 : -1;
        cur[P.rK + n] = lerp(u, v * sd, this.mk);
        cur[P.lK + n] = lerp(v, u * sd, this.mk);
      }
    }
  }

  /** In a turn on one foot his weight is over it (between the blows; what strikes is where it was at each). `ov`: what of it is on him,
   *  `ovr`: what is left of one that was cut short. */
  _over(cur, dt) {
    const T = this.turn, V = this.ov, R = this.ovr, on = T.on && T.ok && !T.low && this.A.feet[T.foot].lock, g = Math.exp(-FOOTWORK.shift[4] * dt), L = on ? R : V;
    R.x = Math.abs(L.x) > 1e-4 ? L.x * g : 0;
    R.y = Math.abs(L.y) > 1e-4 ? L.y * g : 0;
    R.z = Math.abs(L.z) > 1e-4 ? L.z * g : 0;
    V.x = R.x;
    V.y = R.y;
    V.z = R.z;
    const o = T.foot ? P.lF : P.rF;
    if (on && this._leans(cur[o], cur[o + 2])) (V.x += _lean.x), (V.y += _lean.y), (V.z += _lean.z);
    cur[P.bodyX] += V.x;
    cur[P.bodyY] += V.y;
    cur[P.bodyZ] += V.z;
  }

  /** … how far it is brought over that foot at (x, z) just now → _lean (his axes); false: not at all. */
  _leans(x, z) {
    const T = this.turn, K = FOOTWORK.shift, c = this.A.cur;
    if (!T.on || !T.ok || T.low || !this.A.feet[T.foot].lock) return false;
    const dx = (x - c[P.bodyX]) * K[0], dz = (z - c[P.bodyZ]) * K[0], l = Math.hypot(dx, dz), k = l > K[1] ? K[1] / l : 1;
    // (that foot stands far from under the clip's own hips: he stays over it until the other one is down, and did not sit back behind both)
    if (T.began !== T.a0) (T.began = T.a0), (T.wide = 0);
    T.wide = Math.max(T.wide, smoothstep(0.36, K[1], l));
    const u = clamp((this.t - T.a0) / (T.b - T.a0), 0, 1), far = 0.2 * T.wide, w = smoothstep(0, 0.38, u) * (1 - smoothstep(0.6 + far, 1 + far, u));
    if (!(w > 0)) return false;
    _lean.x = dx * k * w;
    _lean.z = dz * k * w;
    // (and up over it: nobody turns round on one leg squatting on it, but in a low sweep)
    _lean.y = clamp(lerp(K[2], FOOTWORK.spin.deep[2], T.deep) - (DIM.pivot - HIP_DOWN) - c[P.bodyY], 0, K[3]) * w;
    return true;
  }

  /** What was drawn, for the next frame. */
  _keep(F, cur, i, iy, c, s, HS, px, pz, yaw) {
    F.prevU = 0;
    F.ox = cur[i];
    F.oy = cur[i + 1];
    F.oz = cur[i + 2];
    F.oyaw = cur[iy];
    F.qx = px + HS * (F.ox * c + F.oz * s);
    F.qz = pz + HS * (F.oz * c - F.ox * s);
    F.qyaw = yaw + F.oyaw;
  }

  /** A leap has put his feet elsewhere (trunk.js): one in the air goes on from where it is drawn. */
  drew() {
    const A = this.A, cur = A.cur;
    for (let k = 0; k < 2; k++) if (!A.feet[k].lock) this._keep(A.feet[k], cur, k ? P.lF : P.rF, k ? P.lFy : P.rFy, this.c, this.s, A.drawScale, this.px, this.pz, this.yaw);
    this.flew = true;
  }

  /** … but for what the leap puts on the planner's pose frame for frame: that is put on it again (a foot he was drawing up as he sprang
   *  went up by the arc twice). */
  _bare() {
    const A = this.A;
    this.flew = false;
    for (let k = 0; k < 2; k++) {
      const F = A.feet[k];
      if (F.lock || !A.trunk.bare(F, k)) continue;
      F.qx = this.px + A.drawScale * (F.ox * this.c + F.oz * this.s);
      F.qz = this.pz + A.drawScale * (F.oz * this.c - F.ox * this.s);
    }
  }

  /** The move's blows on its clip's own clock (a hold met on the way shifts the move's, not the clip's), and where he is between them. */
  _blows() {
    const h = this.A.host, b = h?.brain, act = h?.mode === 'act' ? b?.act : null;
    if (act !== this.act) {
      this.act = act;
      this.own.length = this.hits.length = this.beats.length = this.mir.length = this.falls.length = 0;
      this.next = -1;
      this.turn.on = false;
      this.turn.seen = -1;
      if (act) {
        const lag = fin(act.t) - fin(b.clipT);
        for (const x of act.beats) {
          if (x.def.leap && !x.feint) this.falls.push({ b: x, own: x.impact - lag });
          if (x.feint || x.def.leap) continue;
          this.own.push(x.impact - lag);
          this.beats.push(x);
          this.mir.push(-1);
        }
      }
    }
    this.tc = this.since = Infinity;
    this.k = 1;
    this.next = -1;
    const clock = h?.drawnClock; // (the clip's moment that is shown is his own: where a blow meets, or met, on it)
    for (let i = 0; i < this.own.length; i++) this.hits[i] = clock ? clock.meets(this.beats[i], this.own[i]) : this.own[i];
    for (let i = 0; i < this.hits.length; i++) {
      const x = this.hits[i];
      if (x > this.t + 1e-4) {
        if (ifCaught(act, this.beats[i])) break;
        this.tc = x - this.t;
        this.next = i;
        const left = clock ? this.beats[i].impact - act.t : 0;
        if (left > 0.004) {
          this.k = clamp(this.tc / left, 0.05, 6);
          this.tc = left;
        }
        if (this.mir[i] < 0) this._decide(i);
        break;
      }
      this.since = this.t - x;
    }
  }

  /** How foot `k` rolls: a step forward leaves on its toes and comes down on its heel, one back comes down on its ball. */
  rollOf(k) {
    const F = this.A.feet[k], s = F.s, T = this.turn;
    if (F.lock) {
      // (he turns on the ball of it)
      if (!T.on || !T.ok || T.foot !== k) return 0;
      const u = clamp((this.t - T.a0) / (T.b - T.a0), 0, 1);
      return 0.26 * smoothstep(0, 0.2, u) * (1 - smoothstep(0.8, 1, u));
    }
    if (F.mode === 4) return 0.45 * Math.sin(Math.PI * clamp(s, 0, 1));
    if (F.mode !== 1) return 0;
    // (one let down out of the air pushes off nothing)
    const f = clamp(0.5 + 0.5 * fin(F.fore, 1), 0, 1), out = 1 - smoothstep(0.9, 1, s), off = F.down ? 0 : 1;
    return f * (0.5 * off * (1 - smoothstep(0.1, 0.55, s)) - 0.14 * smoothstep(0.55, 0.85, s) * out) + (1 - f) * (0.15 * off * (1 - smoothstep(0.1, 0.4, s)) + 0.34 * smoothstep(0.35, 0.8, s) * (0.4 + 0.6 * out));
  }

  /** Is what the clip lifts foot `i` for no more than a step: how high it goes from here until it is down again. */
  _short(i) {
    for (let s = 0; s < 0.4; s += 1 / 30) {
      const y = this.ahead.at(this.t + s, _r)[i * 4 + 1];
      if (y > ANK + FOOTWORK.small) return false;
      if (y < ANK + 0.03) return true;
    }
    return false;
  }

  /** Does foot `i` strike the floor just now (a heel brought down)? It is there with the blow, not let down after it. */
  _stamps(i) {
    const part = i ? 'footL' : 'footR', clock = this.A.host?.drawnClock;
    // (one he falls on him with out of a leap too: that is no blow of this planner's, and hung a hand over the floor for the freeze. In the
    // frame before it as well: set down gently from there it had not come down when it hit)
    for (const f of this.falls) {
      const s = f.b.def.part === part ? this.t - (clock ? clock.meets(f.b, f.own) : f.own) : -1;
      if (s > -0.03 && s < 0.03) return true;
    }
    const next = this.next < 0 ? null : this.beats[this.next].def;
    if (next?.ring && next.part === part && this.tc < 0.03) return true;
    if (!(this.since < 0.03)) return false;
    return this.beats[(this.next < 0 ? this.hits.length : this.next) - 1].def.part === part;
  }

  /** A step begins from (x, y, z, yaw), his axes; `way` m of it. */
  _leave(F, x, y, z, fy, dur, way, px, pz, c, s, yaw, HS) {
    this.A._lift(F, 1, x, y, z, fy, dur);
    F.wx = px + HS * (x * c + z * s);
    F.wz = pz + HS * (z * c - x * s);
    F.wyaw = yaw + fin(fy);
    F.lift = Math.min(1, way);
    F.led = true;
    F.rush = false;
    F.bow = F.split = 0;
    F.due = false;
    F.fore = 1;
  }

  /** … to goal `g`, past the other foot, not through it. */
  _start(F, g, x, y, z, fy, px, pz, c, s, yaw, HS, O) {
    this._leave(F, x, y, z, fy, g.dur, g.d, px, pz, c, s, yaw, HS);
    F.gt = g.t;
    F.fore = ((g.x - x) * Math.sin(fy) + (g.z - z) * Math.cos(fy)) / Math.max(0.05, Math.hypot(g.x - x, g.z - z));
    if (!O.lock) return;
    const wx = (O.wx - px) / HS, wz = (O.wz - pz) / HS, ox = wx * c - wz * s - x, oz = wx * s + wz * c - z, gx = g.x - x, gz = g.z - z, l2 = gx * gx + gz * gz;
    if (!(l2 > 0.01)) return;
    const u = (ox * gx + oz * gz) / l2;
    if (u < 0.05 || u > 0.95) return;
    const l = Math.sqrt(l2), by = (ox * gz - oz * gx) / l; // (how far to the right of its way the other foot stands)
    if (Math.abs(by) < FOOTWORK.bow) F.bow = (by > 0 ? -1 : 1) * (FOOTWORK.bow - Math.abs(by));
  }

  /** A step on its way. */
  _fly(F, fi, dt, T, told, lands, S, cur, i, iy, c, s, HS, px, pz, yaw) {
    const A = this.A, K = FOOTWORK;
    F.s = Math.min(1, F.s + dt / F.dur);
    // (it leaves the spot it stood on, not a spot carried along with him)
    const wx = (F.wx - px) / HS, wz = (F.wz - pz) / HS, lx = wx * c - wz * s, lz = wx * s + wz * c, ly = wrapAngle(F.wyaw - yaw);
    const left = F.dur * (1 - F.s);
    let tx, tz, ty, rise = K.lift[0] + K.lift[1] * F.lift;
    if (F.told) {
      if (told) {
        F.tx = T.x;
        F.tz = T.z;
        F.tyaw = T.yaw;
        F.dur = Math.max(0.06, F.least, (T.left + dt) / Math.max(0.05, 1 - F.s + dt / F.dur));
      }
      if (S.step) rise = S.step[0] + S.step[1] * F.lift;
    } else if (F.down) rise = K.lift[1] * F.lift; // (out of the air: it is up already)
    rise *= 1 - 0.5 * smoothstep(0, 0.06, this.hop); // (all of him is up)
    if (lands) F.dur = Math.min(F.dur, Math.max(0.04, (Math.min(T.land, Math.max(0.008, this.tc - 0.004)) + dt) / Math.max(0.05, 1 - F.s + dt / F.dur)));
    else if (!F.told && this.tc < left + K.before && this.tc < Infinity) F.dur = Math.max(0.05, Math.max(0.01, this.tc - K.before + dt) / Math.max(0.05, 1 - F.s + dt / F.dur)); // (down before the blow)
    const place = F.told || (lands && T.place);
    if (F.rush) {
      // (a dash carries his feet with him: the front one swings through under him and out before him at once, the other hangs back)
      // (he is held on the way: down where he stands now, not where he is going to stand after the rest of it: 27 cm in its last frame)
      this._want(fi, this.rush.held && F.halts ? 0 : this.rush.land, _w);
      const gx = _go[0], gz = _go[1], front = fi === this.rush.front, e = front ? smoothstep(0, 0.66, F.s) : smoothstep(0.16, 1, F.s);
      this._within(fi, _w.x, _w.z, 0.03, left, S.reach || 0);
      const back = 1 - smoothstep(0.7, 1, F.s); // (it comes down on its spot in the world)
      // (the spot it stood on is soon metres behind him: the leg was drawn after him straight and level. It leaves it and folds)
      // (one that stands before him is not left behind yet)
      // (and it is drawn in over a few frames from as far behind him as it was let go: 20-28 cm of it came in one)
      const hx = cur[P.bodyX], hz = cur[P.bodyZ], off = (lx - hx) * this.G.x + (lz - hz) * this.G.z > 0 ? 0 : Math.hypot(lx - hx, lz - hz), trail = K.rush.trail[front ? 0 : 1];
      const gone = smoothstep(0, K.rush.drawn, F.s * F.dur), most = trail + Math.max(0, F.off0 - trail) * (1 - gone), k = off > most ? most / off : 1;
      cur[i] = lerp(hx + (lx - hx) * k, _in[0] - gx * back, e);
      cur[i + 1] = lerp(F.ly, ANK, e) + Math.sin(Math.PI * Math.min(1, F.s)) * rise + K.rush.fold[front ? 0 : 1] * smoothstep(trail, trail + 0.8, off) * gone * (1 - e);
      cur[i + 2] = lerp(hz + (lz - hz) * k, _in[1] - gz * back, e);
      cur[iy] = ly + wrapAngle(_w.yaw - ly) * e;
      if (F.s >= 1) {
        A._plant(F, cur[i], cur[i + 2], cur[iy], px, pz, c, s, yaw);
        A.stepCool = 0.015;
      }
      return;
    }
    if (place) {
      const X = F.told ? F.tx : T.x, Z = F.told ? F.tz : T.z, x = (X - px) / HS, z = (Z - pz) / HS;
      tx = x * c - z * s;
      tz = x * s + z * c;
      ty = wrapAngle((F.told ? F.tyaw : T.yaw) - yaw);
    } else {
      // (it is on its way to where the blow wants it, and a dash comes first: down before he springs, where the clip has it then or where it
      // has it at the blow, seen from where he still stands; the one of the two that is further behind him)
      const U = this.rush;
      if (!F.due && U.on && U.to > 0 && F.gt >= 0 && !F.split && this._until(F.gt) > U.to + 0.02 && U.to > 0.5 * left) {
        const a = this._want(fi, Math.max(0, this._until(F.gt)), _w), ax = a.x - _go[0], az = a.z - _go[1], b = this._want(fi, U.to, _w2);
        F.due = true;
        F.short = (ax - b.x) * this.G.x + (az - b.z) * this.G.z < 0;
        if (!F.short) F.gt = this._clip(U.to);
        if (U.to < left + K.before) F.dur = Math.max(0.05, Math.max(0.01, U.to - K.before + dt) / Math.max(0.05, 1 - F.s + dt / F.dur));
      }
      const g = this._want(fi, F.gt >= 0 ? Math.max(0, this._until(F.gt)) : left, _w);
      if (F.due && F.short && U.on && U.to > 0) {
        g.x -= _go[0];
        g.z -= _go[1];
      }
      tx = g.x;
      tz = g.z;
      ty = g.yaw;
      if (F.split) {
        tx += (F.sx - tx) * F.split;
        tz += (F.sz - tz) * F.split;
      }
      if (S.reach > 0 && this._within(fi, tx, tz, 0.02, left, S.reach)) {
        tx = _in[0];
        tz = _in[1];
      }
    }
    const e = smoothstep(0, 1, F.s);
    if (S.quick > 0) {
      // once it is on its way, the spot it goes to moves under it no faster than this carries the foot along (m/s)
      const X = px + HS * (tx * c + tz * s), Z = pz + HS * (tz * c - tx * s);
      if (F.aim) {
        const by = Math.hypot(X - F.gx, Z - F.gz), most = ((S.quick * dt) / Math.max(0.15, e)) * (F.told ? 1 : 1 - e), k = by > most ? most / by : 1;
        F.gx += (X - F.gx) * k;
        F.gz += (Z - F.gz) * k;
        const mx = (F.gx - px) / HS, mz = (F.gz - pz) / HS;
        tx = mx * c - mz * s;
        tz = mx * s + mz * c;
      } else {
        F.aim = true;
        F.gx = X;
        F.gz = Z;
      }
    }
    if (S.reach > 0 && this._within(fi, tx, tz, T?.far && T.place ? S.roll : 0.03, left, S.reach)) {
      if (!place) this._short_of(fi, _w, tz, _in);
      tx = _in[0];
      tz = _in[1];
    }
    let bx = 0, bz = 0;
    if (F.bow) {
      const gx = tx - lx, gz = tz - lz, l = Math.hypot(gx, gz) || 1, b = (F.bow * Math.sin(Math.PI * e)) / l;
      bx = gz * b;
      bz = -gx * b;
    }
    cur[i] = lerp(lx, tx, e) + bx;
    cur[i + 1] = lerp(F.ly, ANK, e) + Math.sin(Math.PI * F.s) * rise;
    cur[i + 2] = lerp(lz, tz, e) + bz;
    cur[iy] = ly + wrapAngle(ty - ly) * e;
    if (F.s >= 1) {
      A._plant(F, cur[i], cur[i + 2], cur[iy], px, pz, c, s, yaw);
      A.stepCool = 0.015;
    }
  }

  /** His body turning over a standing foot takes it round on its ball once the toes point too far out or in from his hips (or as
   *  far as the clip itself points it). */
  _pivot(F, fi, dyaw, cur, yaw, HS, S) {
    const sd = fi ? 1 : -1, was = F.wyaw, at = this.lag + cur[P.yaw], own = (F.out = wrapAngle(dyaw - at) * sd), rel = wrapAngle(was - yaw - at) * sd;
    const hi = Math.max(S.pivot[0], own), lo = Math.min(-S.pivot[1], own), over = rel > hi ? rel - hi : rel < lo ? rel - lo : 0;
    if (!over) return;
    F.wyaw = was - over * sd;
    F.wx += BALL * HS * (Math.sin(was) - Math.sin(F.wyaw));
    F.wz += BALL * HS * (Math.cos(was) - Math.cos(F.wyaw));
  }
}
