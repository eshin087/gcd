import * as THREE from 'three';
import { ANATOMY as A, SCALE as S } from '../tuning.js';
import { REST_POSE } from '../rig/anim.js';
import { Ease } from './pose.js';
import { Hang } from './hang.js';
import { Course, COURSE } from './stride.js';

// HIS FEET (`?anatomy=wyrm`). The hidden drake's feet are where the fight wants them and step whenever their homes move: two at a
// time in the middle of a windup, again and again on one spot while its chest is too high for them. The drawn feet have plants of
// their own. Each goes where the drake's own foot stands or is on its way to, and is one of three things:
//
//   standing   on the floor in the WORLD, flat, whatever the body over it does; its heel leaves first as the leg runs out
//   stepping   once, all the way, with the drake's step if it may go then (so it is down with its dust and its sound), or later
//              on its own. What the drake does on the spot is no step
//   carried    with the drake's paw in a blow (exactly there: the claws are what hits); hanging from its leg (hang.js) in a flight and,
//              a forepaw, as he rears
//
// As he takes off a foot stays down until its leg has run out: he pushes himself off the floor. As he comes down each leg
// reaches for the place under it and stands there the moment it can; the body sinks onto it.
//
// Who may go: two feet stay down (three where nothing hurries), never both of a pair in the air but in a run, and the feet a blow
// stands on stay from before it lands until it is through. In a run (the charge) the four go in a round of their own, the hind
// pair and then the fore. In a spin (a tail blow, a quick turn) a foot stays until its leg runs out and goes far round ahead of
// him; the windup before it has turned the feet that way already, and set one hind foot under his middle: he turns on it. In a
// whip (half a turn in a quarter of a second) no foot could keep up over the floor: he throws himself round on his haunches, the
// forepaws off the floor under his chest, and comes down on them, one and then the other, as it ends.

const DEG = Math.PI / 180;
export const FEET = {
  at: 0.5, // m: nearer than this to where it should be, a foot stays
  late: 0.75, // ... and one the drake has already set down goes on its own from here
  dur: [0.2, 0.065, 0.5], // s: a step takes the first and the second for each m, the third at most
  left: 1.5, // m: with more than this still to go he has been left behind: two feet may go at once (a diagonal, never a pair) ...
  least: [0.079, 0.26], // s: ... and a blow that comes takes from a step's time down to the first for each m; with the second left it goes
  // anyway, as far as it gets
  pace: 19, // m/s: no paw goes faster than this over what he moves himself
  fly: 44, // ... nor, in a run or a spin, than this under him
  high: [[0.32, 0.09, 0.62], [0.35, 0.17, 1.05]], // m: how high it is carried: the least, for each m, the most (hind: under the tail; fore)
  under: [-0.2, 0.9, 0.45], // m: a hind foot this far out from his middle passes right under the tail's root, from the second on beside it: there
  // it is lifted only this much of that
  trail: [24, 34], // degrees: how far its toes hang as it leaves, at most
  before: 0.05, // s: a foot a blow stands on is down this long before it lands
  after: 0.22, // ... and stays this long
  brace: [1.25, 1.1, 0.2], // m: a foot a claw or a bite will stand on goes this much further ahead, from the second (s) before it lands:
  // he drives forward over it in the third
  round: 0.1, // rad: a turn of his that goes on for more than this is stepped to its end at once
  ahead: 0.8, // ... at most this far (less in a slow spin: those stop short)
  gather: [0.3, 0.55], // how far round the feet go before a spin: this share of it, at most so many rad
  pivot: [2, 0.25, 0.1, 0.12, 0.055, 0.9], // rad: for a spin longer than this one hind foot goes under him: its toes there (m out, m ahead); s: how long
  // that takes once he is in it, and before it for each m; m: it is there if it stands no further off
  twist: [0.6, 0.95], // rad: turned further than this under him a foot that stands goes round on its toes (hind, fore)
  spin: [0.2, 0.05, 0.36, 0.11, 0.42, 0.036], // s: a step in a spin: the first and the second for each m, at most, at least; m: how high;
  // s for each m: one that was on its way as he began to turn has this long, or what it had left
  whip: { fast: 6, soon: 0.75, up: 0.075, high: [0.6, 5, 1.7, 0.75, 0.6], after: 0.055, most: 0.6 }, // rad/s: a turn faster than this is a whip; rad: a
  // forepaw goes with him as its leg has no more than this left; s: how long it takes to be at his pace; m: how high, more for each s over a
  // quarter, at most, the share of the second and of a hind foot; s: the second one down this long after the first; how long at most
  run: { on: 0.42, at: [0, 0.17, 0.5, 0.69], in: [0.66, 0.6], high: [0.85, 1.05], swing: 0.42, trail: 66, over: 0.5, stop: 0.04 }, // a run: how much of the round a foot
  // stands, where in it each comes down, how near his middle they go (hind, fore; of where he stands), m: how high; how much of his pace a
  // foot still has as it leaves the floor and already as it meets it (it trails behind him and reaches out ahead); degrees its toes hang;
  // s after it before the feet are the drake's again; s for each m: how soon one still in the air is down as it ends
  wait: [0.5, 0.3, 0.17], // s: a claw waits for the other forepaw to be down, if its blow is still this far off, at most this long; with less
  // than the last to go that one does not start
  blow: [0.17, 0.05], // s: a claw is exactly the drake's from this long before it hits until this long after
  drag: 1.12, // of the leg's reach: further than this a foot that may not go is pulled along
  off: 1.02, // of the leg's reach: further than this a foot lets go of the floor as he rises ...
  lets: 1.07, // ... or its plant from the leg's joint, however far it has rolled up over its toes
  land: [0.28, 0.2, 30], // s before it can touch the floor a leg starts for it, over how long, and how fast he is taken to fall (m/s2)
  apart: [2, 1.45, 0.9, 11], // m: two paws stand at least this far from each other, middle to middle; one that passes another does so on the outside,
  // from the second on and over the third (of that), going out no faster than the last (m/s): in a spin it is past before that
  inside: [0.7, 24], // ... where the leg does not reach round it, in a spin: before it, this share of that nearer to his middle; m/s
  beside: 0.62, // m: this far outside its hip a hind paw hangs in a flight
  about: 0.9, // m: ... and one that steps past right under a low joint goes by this far outside at most
  up: [0.24, 0.22, 0.6, 0.75], // s, m: ... and one lifted for a blow goes up first: over how long, how high for each m it is from the drake's, the
  // most; s before its blow it does no more lie on the floor because the drake's does
  slide: 13, // m/s: how fast a paw slides out from under him as he goes down for good
  slam: 0.15, // s: over how long before it lands a blow of both forepaws goes down to the floor
  falls: 2.4, // of a rear in a s: he comes down from it with his weight on the forepaws
  rest: 0.32, // s: one that has come down out of the air carries him for so long before it goes anywhere
  peel: [0.86, 0.965, 50, 8], // of the leg's reach: from the first on the paw rolls up over its toes, so that the leg never goes past the
  // second until the paw stands this steep (degrees); rad/s: how fast its heel goes up and down
  heel: [10, 0.1], // degrees: under a claw blow of the other paw it stays this flat, and is so (or free again) within so many s
};
const SOLE = [0.105, 0]; // m: how far over the floor the soles were sculpted (hind, fore)
const TOE = [1.3, 1.85]; // m: from the paw's joint to where its toes press the floor
const BACK = [0, 0.36]; // m: the paw's joint behind the drake's own contact
/** What of a paw can touch the floor, off its joint as sculpted (m; x outward): six points of its skin, right within 4 cm however it is turned. */
const PAD = [
  [[-0.03, -0.48, 1.58], [1.07, -0.45, 1.34], [1.27, -0.47, 0.2], [0.39, -0.48, -0.26], [-0.61, -0.47, 0.23], [-0.75, -0.5, 1.01]],
  [[0.06, -1.11, 2.17], [1.13, -1.11, 1.9], [1.6, -1.1, 0.62], [0.82, -1.04, -0.15], [-0.66, -1.07, 0.44], [-0.99, -1.1, 1.5]],
];

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
/** 0..1 at one pace but for its first and last fifth. */
const even = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u < 0.2 ? (u * u) / 0.32 : u < 0.8 ? (u - 0.1) / 0.8 : 1 - ((1 - u) * (1 - u)) / 0.32);

/** How far foot F's joint is from the leg's joint j with its heel t (rad) up. */
function rolled(F, j, t) {
  const n = Math.sin(t), k = 1 - Math.cos(t), y = F.stand * (1 - k) + F.toe * n - j.y, u = F.toe * k + F.stand * n;
  return Math.hypot(F.P.x - j.x + Math.sin(F.head) * u, y, F.P.z - j.z + Math.cos(F.head) * u);
}

/** How far in time (0..1) each of the two is when it is `w` of the way. */
const smoothAt = (w) => (w <= 0 ? 0 : w >= 1 ? 1 : 0.5 - Math.sin(Math.asin(1 - 2 * w) / 3));
const evenAt = (w) => (w <= 0 ? 0 : w >= 1 ? 1 : w < 0.125 ? Math.sqrt(0.32 * w) : w < 0.875 ? 0.8 * w + 0.1 : 1 - Math.sqrt(0.32 * (1 - w)));

class Foot {
  constructor(i, leg) {
    this.i = i;
    this.leg = leg;
    this.fore = i >= 2;
    this.side = i % 2 ? -1 : 1;
    this.stand = leg.paw.b.y - SOLE[this.fore ? 1 : 0]; // how high its joint is over the floor with the paw flat
    this.toe = TOE[this.fore ? 1 : 0];
    this.pad = PAD[this.fore ? 1 : 0].map(([x, y, z]) => V().set(x * this.side, y, z));
    this.on = 'stand';
    this.x = this.z = this.yaw = 0; // its plant: the joint over the floor, world
    this.ox = this.oz = 0; // (a step) how far out it is on its way past another
    this.by = [0, 0, 0, 0]; // ... (a spin) and on which side of each of the others: 1 outside, -1 before it, under him
    this.wx = this.wz = 0; // where it was drawn in the last frame, world (its heel up, it is not over its plant)
    this.gx = this.gz = this.gyaw = 0; // where it should be, world
    this.ax = this.az = 0; // (a step) where it is going, world: the last part of the way that no longer changes
    this.way = ''; // (a step) over the floor to its place; 'run': its way is laid in his root's frame; 'round': round him, in a spin
    this.bx = this.bz = 0; // (a run) where it is there
    this.rx = this.rz = 0; // ... where it left the floor there, and (world) where that is now
    this.fx = this.fz = 0;
    this.rides = false; // (a whip) it goes round with him
    this.arc = this.arcR = this.arcYaw = 0; // (a spin) how far round him it still has to go (rad), how far from his middle it will stand, and how far he
    // is turned there
    this.ga = this.gr = this.gy = 0; // ... the same in the world, as far as that is settled: the way round, how far out, its turn
    this.err = 0;
    this.e0 = this.x0 = 0; // ... as it left the floor, and how much of its leg's reach it took then
    this.t = 0; // s since it last changed
    this.u = 0; // (a step) how much of its time is over, how long it takes, how high it goes, where it left from
    this.dur = 0.3;
    this.h = 0.5;
    this.y0 = 0;
    this.t0 = 0;
    this.P = V(); // the paw's joint and its turn, his root's frame
    this.Q = Q();
    this.air = new Ease({ w: 24, lead: 0.75, pace: 16.5, turn: 14 }); // (carried) on the drake's paw
    this.hang = new Hang(leg);
    this.turn = Q();
    this.up = 0; // how far it is off the floor, 0..1
    this.jy = 0; // the joint its leg hangs from: how high it was, and how fast it falls (m/s)
    this.fall = 0;
    this.to = V(); // (carried) where its leg would set it down, and how much of the way there it is
    this.down01 = 0;
    this.ext = 0; // how much of its leg's reach it takes
    this.fell = 0; // this frame it came down on the floor: how hard (0..1)
    this.tilt = 0; // rad: the heel up
    this.firm = 0; // how much its heel is held down (the other paw strikes), 0..1
    this.kept = 0; // how much it is its own (1) or the drake's paw (0)
    this.far = 0; // m: (carried) how far from the drake's paw it was as it was lifted
    this.held = 0; // s it has waited for the other forepaw to be down before it strikes
    this.lain = 0; // s the drake's own has been on the floor
    this.rest = 0; // s it stays, once it has come down from the air
    this.own = 0; // ... eased, for what hangs on it (the elbow's side, the trunk's give)
    // the retarget's own (read before the drawn body is laid): its paw, its joint, its middle joint
    this.rP = V();
    this.rQ = Q();
    this.rJ = V();
    this.rE = V();
  }

  get down() {
    return this.on === 'stand' || (this.on === 'step' && this.u > 0.86) || (this.on === 'carried' && this.up < 0.05);
  }
}

export class Feet {
  /** `legs`: hind left, hind right, fore left, fore right (the gait's own order). */
  constructor(legs) {
    this.feet = legs.map((l, i) => new Foot(i, l));
    this.course = new Course();
    this.pivot = -1; // the hind foot he spins on
    this.live = false;
    this.ran = 0; // s he has still run a moment ago
    this.rear = 0; // how much he rears (the last frame's)
    this.sits = 0; // (a whip) how much he stands up on his hind legs in it
    this.px = this.pz = this.yaw = 0;
    this.c = 1;
    this.s = 0;
    this._h = { x: 0, z: 0 };
    this._g = { x: 0, z: 0 };
    this._o = { x: 0, z: 0 };
    this._v = V();
    this._w = V();
    this._q = Q();
    this._r = Q();
  }

  reset() {
    this.live = false;
    this.ran = 0;
    this.pivot = -1;
    this.course.reset();
  }

  /** world -> his root's frame (the floor's plane) */
  _in(x, z, out) {
    const a = x - this.px, b = z - this.pz;
    out.x = a * this.c - b * this.s;
    out.z = a * this.s + b * this.c;
    return out;
  }

  /** ... and back, into `o.x`, `o.z` */
  _out(x, z, o) {
    o.x = this.px + x * this.c + z * this.s;
    o.z = this.pz - x * this.s + z * this.c;
    return o;
  }

  /** The blow that is next or just landed: s to it (minus: since), and which feet stand under it. */
  _blow(d) {
    const a = d.brain?.action, B = this._b ??= { t: Infinity, since: Infinity, all: null };
    B.all = a?.beats ?? null;
    B.t = B.since = Infinity;
    if (!a?.beats) return B;
    for (const b of a.beats) {
      const t = b.at + b.impactIn - a.T;
      if (t >= 0 && t < B.t) {
        B.t = t;
        B.next = b;
      } else if (t < 0 && -t < B.since) {
        B.since = -t;
        B.last = b;
      }
    }
    return B;
  }

  /** Is a blow with `part` (of forepaw `wi`) up to `before` s off, or landed at most `after` s ago? */
  near(part, before, after, wi) {
    const B = this._b, is = (b) => b && b.part === part && (wi === undefined || b.wi === wi);
    return !!B && ((B.t <= before && is(B.next)) || (B.since <= after && is(B.last)));
  }

  /** Is there a blow with `part` in what he does now? */
  moves(part) {
    const l = this._b?.all;
    if (l) for (const b of l) if (b.part === part) return true;
    return false;
  }

  /** Does beat `b` stand on foot `i`? A claw blow on the other forepaw and the hind foot under the claw, any other on all four. */
  _under(b, i) {
    if (!b) return false;
    if (b.part === 'claw') return i === 3 - b.wi || i === b.wi;
    return b.part !== 'chest' && b.part !== 'head';
  }

  /** How far ahead of where the drake has it foot `i` should stand, for the blow that comes (m). */
  _brace(i) {
    const B = this._b, b = B.next, [m, soon, drive] = FEET.brace;
    if (!(B.t < soon) || !b || (b.part !== 'claw' && b.part !== 'snout') || !this._under(b, i)) return 0;
    return m * (i >= 2 ? 1 : 0.3) * Math.min(1, B.t / drive);
  }

  /** May foot `F` leave the floor now, for `dur` s? `hurry`: its leg has run out. */
  _may(F, dur, hurry, run) {
    const B = this._b, f = this.feet;
    if (B.t < Infinity && this._under(B.next, F.i) && B.t < dur + FEET.before && !hurry) return false;
    // (a hind foot he has driven far away from carries nothing any more: it comes after him at once)
    if (B.since < (!F.fore && F.err > 2 * FEET.left ? FEET.before : FEET.after) && this._under(B.last, F.i) && !hurry) return false;
    let n = 0;
    const mate = f[F.i ^ 1];
    for (const o of f) if (o !== F && o.down && !(o.held > 0 && o !== mate)) n++; // (a paw about to strike holds nobody but the one it waits for)
    if (run) return n >= 1;
    if (!mate.down) return false;
    return n >= (hurry || this.fast || F.err > FEET.left ? 2 : 3);
  }

  /** `air`: it comes down with him; else it leaves the floor from where it stood, whatever he has turned and gone since. */
  _step(F, dur, air) {
    F.x = F.wx;
    F.z = F.wz;
    F.y0 = Math.max(0, F.P.y - F.stand);
    F.t0 = F.tilt;
    F.turn.copy(F.Q);
    if (!air) F.turn.premultiply(this._q.setFromAxisAngle(Y, -this.turned));
    const p = this._in(F.x, F.z, this._o);
    F.on = 'step';
    F.u = 0;
    F.t = 0;
    F.dur = dur;
    F.e0 = F.err;
    F.x0 = F.ext;
    F.ax = F.gx;
    F.az = F.gz;
    F.way = '';
    F.rides = false;
    F.ox = F.oz = 0;
    F.by.fill(0);
    F.bx = F.rx = p.x;
    F.bz = F.rz = p.z;
    F.h = this._high(F) * this._room(F);
  }

  /** How much of its height a step of hind foot `F` may take: less right under the tail, where it leaves the floor or where it comes down. */
  _room(F) {
    if (F.fore) return 1;
    const [mid, out, low] = FEET.under, x = Math.min(F.rx * F.side, this._in(F.gx, F.gz, this._o).x * F.side);
    return low + (1 - low) * smooth((x - mid) / (out - mid));
  }

  /** ... round him, in a spin; `rides`: with him, in a whip (the longer that takes, the more he stands up on his hind legs for it: `sits`). */
  _whirl(F, dur, d, j, rides = false) {
    this._step(F, dur);
    F.way = 'round';
    F.rides = rides;
    this._goal(F, d, j);
    if (rides) {
      const [low, more, most, second, hind] = FEET.whip.high, mate = this.feet[F.i ^ 1].rides;
      if (F.fore && !mate) this.sits = smooth((dur - 0.2) / 0.25);
      F.h = Math.min(most, low + more * Math.max(0, dur - 0.25)) * (F.fore ? (mate ? second : 1) : hind);
    } else F.h = FEET.spin[4] * (F.i === this.pivot ? FEET.under[2] : this._room(F));
  }

  /** How high foot `F` goes over the floor on the way it has to go. */
  _high(F) {
    const [low, more, high] = FEET.high[F.fore ? 1 : 0];
    return clamp(low + more * F.err, low, high);
  }

  /** It is set down where it is drawn now. */
  _land(F) {
    F.fell = 1;
    this._out(F.P.x, F.P.z, F);
    F.wx = F.x;
    F.wz = F.z;
    F.yaw = this.yaw + F.head;
    F.on = 'stand';
    F.t = 0;
  }

  /** Where foot `F` stands under him when he stands square (his root's frame, m): the drake's own homes (rig/anim.js), without their lead. */
  _home(F, s, o) {
    const st = REST_POSE.stance;
    o.x = F.side * S * (F.fore ? A.handHome[0] + s.stanceF + st.frontOut : A.footHome[0] + s.stanceH + st.hindOut);
    o.z = S * (F.fore ? A.handHome[2] + s.strideF + st.frontFwd : A.footHome[2] + s.strideH + st.hindBack) - BACK[F.fore ? 1 : 0];
    return o;
  }

  /** Half the angle (rad, about his middle) through which a foot `r` m from it stays in reach of the joint `j`. */
  _span(F, j, r, share) {
    const q = (F.leg.most * share) ** 2 - (j.y - F.stand) ** 2, R = Math.hypot(j.x, j.z), c = (r * r + R * R - q) / (2 * r * R + 1e-6);
    return q <= 0 || c >= 1 ? 0 : c <= -1 ? 9 : Math.acos(c);
  }

  /** How much further he may turn (rad, to the side `sg`) before the leg of a foot that stands runs out. */
  _slack(F, j, sg) {
    const v = this._in(F.x, F.z, this._h), D = this._span(F, j, Math.hypot(v.x, v.z), 1.03);
    return D > 4 ? Infinity : wrap(Math.atan2(v.x, v.z) - Math.atan2(j.x, j.z)) * sg + D;
  }

  /** Where foot `F` should be (F.gx, F.gz) and how it is turned there. */
  _goal(F, d, j) {
    const C = this.course, { rig } = d, s = rig.s, l = rig.gait.limbs[F.i], k = F.i % 2, h = this._h, g = this._g, i = F.fore ? 1 : 0;
    F.gyaw = this.yaw;
    if (!this.live) {
      // (put here this very frame: he stands as he stands)
      this._out(this._home(F, s, h).x, h.z, h);
      F.gx = h.x;
      F.gz = h.z;
      return;
    }
    if (this.ran > 0) {
      // (he goes over a foot from where it lands to where it leaves; as he stops, the feet are there before him. The drake's own homes run
      // on ahead of him for a while after)
      this._home(F, s, h);
      h.x *= C.runs ? FEET.run.in[i] : C.brakes ? 0.85 : 1;
      C.ahead(C.runs ? (FEET.run.on * COURSE.beat) / 2 : 1, g);
      const m = Math.hypot(g.x, g.z), most = 2.4;
      if (m > most) {
        g.x *= most / m;
        g.z *= most / m;
      }
      this._out(h.x, h.z, h);
      F.gx = h.x + g.x;
      F.gz = h.z + g.z;
      return;
    }
    const on = this._brace(F.i), gather = C.next ? Math.sign(C.next) * Math.min(FEET.gather[1], FEET.gather[0] * Math.abs(C.next)) : 0;
    // (`by`: he turns that far while it is on its way round him)
    const rides = F.on === 'step' && F.way === 'round', by = rides ? C.turns((1 - F.u) * F.dur) : 0;
    const most = FEET.ahead * (C.spins ? clamp((C.rate - 1) / 3.5, 0.5, 1) : 1);
    let to = clamp(C.left + gather - by, -most, most);
    if (rides || Math.abs(to) > FEET.round) {
      // a turn of his whole body: where it will be wanted when he is round, as far as its leg reaches from here
      this._home(F, s, h);
      if (F.i === this.pivot) {
        const y = this.yaw + to;
        this._out(F.side * FEET.pivot[1], FEET.pivot[2], h);
        F.gx = h.x - Math.sin(y) * F.toe;
        F.gz = h.z - Math.cos(y) * F.toe;
        F.gyaw = y;
        this._beside(F);
        return;
      }
      const sg = Math.sign(to), D = this._span(F, j, Math.hypot(h.x, h.z), 0.97), off = wrap(Math.atan2(h.x, h.z) - Math.atan2(j.x, j.z)) * sg;
      to = by + sg * Math.min(Math.abs(to), Math.max(0, D - off));
      const y = (F.gyaw = this.yaw + to), c = Math.cos(y), n = Math.sin(y), v = rig._leadV;
      F.gx = this.px + h.x * c + (h.z + on) * n + (v?.x ?? 0);
      F.gz = this.pz - h.x * n + (h.z + on) * c + (v?.z ?? 0);
      if (rides) {
        const at = this._in(F.x, F.z, g), a = Math.atan2(F.gx - this.px, F.gz - this.pz);
        this._beside(F);
        const x = F.gx - this.px, z = F.gz - this.pz;
        F.arcYaw = to;
        F.arcR = Math.hypot(x, z);
        F.arc = to + wrap(Math.atan2(h.x, h.z + on) - Math.atan2(at.x, at.z)) + wrap(Math.atan2(x, z) - a);
      } else this._beside(F);
      return;
    }
    // where the drake's own foot stands or is going; or its home, if it stands far from that: it will not stay there
    const away = l.free || on > 0 || (!l.stepping && Math.hypot(l.plant.x - l.home.x, l.plant.z - l.home.z) > 1), to3 = away ? l.home : l.stepping ? l.to : l.plant, H = rig._hind?.legs && !F.fore && !away ? rig._hind.legs[k] : null;
    F.gx = to3.x + (H ? (H.mv ? H.tx : H.ox) : 0) + this.s * (on - BACK[i]);
    F.gz = to3.z + (H ? (H.mv ? H.tz : H.oz) : 0) + this.c * (on - BACK[i]);
    this._beside(F);
  }

  /** Where foot `F` would come down on another it stops beside it, on the side it comes from. */
  _beside(F) {
    const R = FEET.apart[0];
    for (const O of this.feet) {
      if (O === F || O.on === 'carried') continue;
      const goes = O.on === 'step', then = goes && F.on === 'step' ? O.u + ((1 - F.u) * F.dur) / O.dur : 1;
      let x = goes ? O.gx : O.x, z = goes ? O.gz : O.z;
      if (then < 1 && !O.rides) {
        // (that one has only just left: it is on its way still as this one comes down)
        const k = (1 - even(then)) / (1 - even(O.u) + 1e-6);
        x += (O.wx - x) * k;
        z += (O.wz - z) * k;
      }
      const dx = F.gx - x, dz = F.gz - z, l = Math.hypot(dx, dz);
      if (l >= R) continue;
      let a = F.wx - x, b = F.wz - z, n = Math.hypot(a, b);
      if (n < 0.3) {
        a = F.side * this.c;
        b = -F.side * this.s;
        n = 1;
      }
      a = dx / R + ((1 - l / R) * a) / n;
      b = dz / R + ((1 - l / R) * b) / n;
      n = Math.hypot(a, b) || 1;
      F.gx = x + (a / n) * R;
      F.gz = z + (b / n) * R;
    }
  }

  /**
   * On its way (`u`) past another paw it goes by on the outside: F.ox, F.oz, off its way (world, m). Where its leg, from the joint `j`, does
   * not reach round that one (the hind foot he has turned away from, once that is behind him), it goes by before it, under him.
   */
  _past(F, u, dt, j) {
    const [R, from, over] = FEET.apart, dx = F.x - this.px, dz = F.z - this.pz, r = Math.hypot(dx, dz) || 1, a = Math.atan2(dx, dz);
    let out = 0, inside = 0, { 3: pace } = FEET.apart;
    // (how far out from his middle the leg reaches in that direction)
    const p = this._in(F.x, F.z, this._h), along = (p.x * j.x + p.z * j.z) / r;
    const most = along + Math.sqrt(Math.max(0, F.leg.most ** 2 - (j.y - F.stand) ** 2 - j.x * j.x - j.z * j.z + along * along)), at = r + (F.ox * dx + F.oz * dz) / r;
    for (const O of this.feet) {
      // (the two that he takes round with him keep apart as they are)
      if (O === F || O.on === 'carried' || (F.rides && O.rides)) continue;
      // (one that stands does so in the world, one in the air goes with him)
      const still = O.on === 'stand', x = still ? O.x - this.px : O.P.x, z = still ? O.z - this.pz : O.P.z, q = Math.hypot(x, z);
      const t = Math.abs(wrap(a - Math.atan2(x, z) - (still ? 0 : this.yaw))) * Math.min(r, q);
      const by = smooth((from * R - t) / (over * R));
      // (which way it goes by is settled as it first comes near: on the side it is drawn on, if that is the outside)
      if (F.way === 'round' && still && by > 0 && !F.by[O.i]) F.by[O.i] = at < q && q + FEET.inside[0] * R > Math.max(most, at + 0.1 * R) ? -1 : 1;
      if (F.by[O.i] < 0 && still) {
        inside = Math.max(inside, by * Math.max(0, r - q + FEET.inside[0] * R));
        continue;
      }
      // (one far inside the other's way has none to go)
      out = Math.max(out, by * smooth((r - q) / (0.5 * R) + 1.8) * (q + R - r));
    }
    out *= smooth(u / 0.35);
    if (F.way === 'round') out = Math.min(out, Math.max(0, 1.03 * most - r)); // (no further than its leg goes)
    if (inside > 0) {
      out = -inside;
      pace = FEET.inside[1];
    }
    const x = (dx / r) * out - F.ox, z = (dz / r) * out - F.oz, l = Math.hypot(x, z), m = l > pace * dt ? (pace * dt) / l : 1;
    F.ox += x * m;
    F.oz += z * m;
  }

  /** Walking, standing, turning about: the one that needs it most goes first. */
  _walk(G) {
    const brakes = this.course.brakes;
    for (let n = 0; n < 2; n++) {
      let best = null, most = 0;
      for (const F of this.feet) {
        if (F.on !== 'stand') continue;
        // (its leg has run out, or he has gone over it and it stands under his tail)
        const l = G[F.i], hurry = F.ext > 1.04 || (!F.fore && F.P.x * F.side < FEET.under[0] && F.err > FEET.left);
        const now = l.stepping && l.t < 0.75 ? F.err > FEET.at : F.err > FEET.late;
        const turned = Math.abs(wrap(F.gyaw - F.yaw)) > 0.6;
        if (!(now || hurry || turned) || (F.t < F.rest && !hurry)) continue;
        F.rest = 0;
        const need = F.err / FEET.late + (hurry ? 4 * (F.ext - 1) + 1 : 0) + (turned ? 1 : 0) + (this.feet[F.i ^ 1].held > 0 ? 9 : 0);
        if (need <= most) continue;
        // (with the drake's own if that is not too quick for the way it has to go)
        const mine = clamp(FEET.dur[0] + FEET.dur[1] * F.err, FEET.dur[0], FEET.dur[2]) * (brakes || F.err > 2 * FEET.left ? 0.7 : this.fast ? 0.88 : 1);
        const B = this._b, room = B.t < Infinity && this._under(B.next, F.i) ? B.t - FEET.before - 0.001 : Infinity;
        let dur = Math.max(l.stepping ? l.dur * (1 - l.t) : 0, mine);
        if (dur > room) dur = room >= FEET.least[1] ? room : Math.max(room, FEET.dur[0], F.err * FEET.least[0]);
        // (the other paw waits for this one before it strikes: down again before that one goes)
        const M = this.feet[F.i ^ 1], left = M.held > 0 ? FEET.wait[1] - M.held + 0.03 : Infinity;
        if (left < FEET.wait[2]) continue;
        if (F.fore && B.t < 1.1 && B.next.part === 'claw' && B.next.wi === M.i % 2) dur = Math.min(dur, Math.max(FEET.dur[0], F.err * FEET.least[0]));
        dur = Math.min(dur, left);
        if (!this._may(F, dur, hurry, brakes)) continue;
        most = need;
        best = F;
        F._dur = dur;
      }
      if (!best) break;
      this._step(best, best._dur);
    }
  }

  /** How far foot `F` is in its own part of the round (0: it comes down). */
  _beat(F) {
    return (this.course.beat - FEET.run.at[F.i] + 1) % 1;
  }

  /** Running: each when its turn comes (and one that was on its way as he set off goes on in the round). */
  _run() {
    for (const F of this.feet) {
      const left = (1 - this._beat(F)) * COURSE.beat;
      if (F.on === 'carried' || F.way === 'run' && F.on === 'step' || left > (1 - FEET.run.on) * COURSE.beat || left < 0.07) continue;
      this._step(F, left);
      F.way = 'run';
      F.h = FEET.run.high[F.fore ? 1 : 0];
    }
  }

  /** The foot he will turn on goes under him before any other goes: straight there, whatever he turns meanwhile. */
  _tuck() {
    const F = this.feet[this.pivot], [, , , quick, slow, off] = FEET.pivot, C = this.course;
    const whips = C.spins && C.rate > FEET.whip.fast;
    if (!F || F.on !== 'stand' || F.err < (whips ? 2 * off : off) || !this.feet[1 - this.pivot].down) return;
    if (whips ? Math.abs(C.left) > 1.5 : !!C.next) this._step(F, whips ? quick : clamp(slow * F.err, 1.5 * quick, FEET.dur[2]));
  }

  /** Spinning: each as late as it can, and so that the other of the pair is down again before its own leg runs out. */
  _spin(J, d) {
    const C = this.course, f = this.feet, sg = Math.sign(C.left), R = Math.abs(C.left), P = FEET.spin;
    const { fast, soon, after, most: longest } = FEET.whip, whips = C.rate > fast && R > soon, end = whips ? C.until(R - 0.03) : 0;
    // (one that was on its way as the spin began goes round with him from there)
    for (const F of f) {
      if (F.on !== 'step' || F.u >= 0.8) continue;
      // (the one he will turn on comes down under him at once)
      if (F.i === this.pivot) {
        if (F.way || (whips && (1 - F.u) * F.dur > FEET.pivot[3])) this._step(F, FEET.pivot[3]);
        continue;
      }
      if (F.way) continue;
      if (whips && F.fore) this._whirl(F, clamp(end, P[3], longest), d, J[F.i], true);
      else this._whirl(F, clamp(Math.max((1 - F.u) * F.dur, P[5] * F.err), P[3], P[2]), d, J[F.i]);
    }
    for (let g = 0; g < 4; g += 2) {
      const a = f[g], b = f[g + 1];
      if (whips && (g || this.pivot >= 0)) {
        // (the one under him holds him, or either hind foot as the other steps: all else goes with him)
        if (g ? !(f[0].down || f[1].down) : f[this.pivot].on !== 'stand') continue;
        for (let i = g; i < g + 2; i++) {
          const F = f[i];
          // (a forepaw as its leg runs out; the hind foot before it is turned over to his other side)
          if (i === this.pivot || F.on !== 'stand' || (g ? this._slack(F, J[i], sg) > soon : wrap(this.yaw - F.yaw) * sg < -0.3)) continue;
          this._whirl(F, clamp(end + (g && f[i ^ 1].rides ? after : 0), P[3], longest), d, J[i], true);
        }
        continue;
      }
      const goesA = a.on === 'stand' && g !== this.pivot, goesB = b.on === 'stand' && g + 1 !== this.pivot;
      if (!goesA && !goesB) continue;
      const sa = goesA ? this._slack(a, J[g], sg) : Infinity, sb = goesB ? this._slack(b, J[g + 1], sg) : Infinity;
      let F = !goesB || (goesA && sa < sb) ? a : b, own = Math.min(sa, sb), mate = Math.max(sa, sb);
      // (the one he would turn over to its other side opens the way, if there is the time: the inside forepaw, the outside hind foot)
      if ((F.side === sg) !== F.fore && mate < R && (mate - own < 0.3 || C.until(own) > P[3] + 0.05)) {
        F = f[F.i ^ 1];
        [own, mate] = [mate, own];
      }
      const M = f[F.i ^ 1], air = M.on !== 'stand', wait = C.until(own), room = air ? 0 : C.until(mate);
      const nat = clamp(P[0] + P[1] * F.err, P[0], P[2]);
      if (!(own < R)) {
        // (it stands to the end, and goes then: down again about when he is round)
        if (air || F.err < FEET.left || C.until(R - 0.02) > nat) continue;
      } else if (air) {
        // (both of a pair at once only when its leg is out, and the others hold him)
        if (wait > 0.017 || !(f[2 - g].down || f[3 - g].down)) continue;
      } else if (wait > 0.025 && room > nat + 0.05) continue;
      this._whirl(F, clamp(air ? nat : Math.min(nat, room + 0.05), P[3], P[2]), d, J[F.i]);
    }
  }

  /** A foot he has turned over further than an ankle or a wrist goes comes round on its toes. */
  _twist(F) {
    const lag = wrap(this.yaw - F.yaw), most = FEET.twist[F.fore ? 1 : 0];
    if (Math.abs(lag) <= most) return;
    const x = F.x + Math.sin(F.yaw) * F.toe, z = F.z + Math.cos(F.yaw) * F.toe;
    F.yaw += lag - Math.sign(lag) * most;
    F.x = x - Math.sin(F.yaw) * F.toe;
    F.z = z - Math.cos(F.yaw) * F.toe;
  }

  /** One frame, first: where he stands, the blow that comes, where he is going. (The back moves with it before the feet do.) */
  see(dt, d) {
    this.turned = this.live ? wrap(d.yaw - this.yaw) : 0;
    this.px = d.position.x;
    this.pz = d.position.z;
    this.yaw = d.yaw;
    this.c = Math.cos(d.yaw);
    this.s = Math.sin(d.yaw);
    this._blow(d);
    const C = this.course;
    C.read(dt > 0 ? Math.min(dt, 0.1) : 0, d, this.near('claw', 0.6, 0.4) || this.near('snout', 0.6, 0.6) || this.near('forefeet', 0.6, 0.4));
    this.fast = d.rig.gait.mode !== 'walk' || C.pace > 2.5;
  }

  /**
   * ... and then: where every paw is. `J[i]`: the joint its leg hangs from as the trunk has it (his root's frame).
   */
  plan(dt, d, J) {
    const rig = d.rig, s = rig.s, G = rig.gait.limbs, f = this.feet, snap = !this.live, B = this._b, C = this.course, turned = this.turned;
    dt = dt > 0 ? Math.min(dt, 0.1) : 0;
    if (!C.next && !C.spins) this.pivot = -1;
    else if (Math.abs(C.next) > FEET.pivot[0]) this.pivot = C.next > 0 ? 0 : 1; // (the one on the side he turns to)
    else if (this.pivot < 0 && C.rate > FEET.whip.fast && Math.abs(C.left) > FEET.pivot[0]) this.pivot = C.left > 0 ? 0 : 1;
    this.ran = C.runs || C.brakes ? FEET.run.over : Math.max(0, this.ran - dt);
    // (he throws himself down from his hind legs: his forepaws hit the floor when the drake's do)
    const falls = !snap && dt > 0 && (this.rear - s.rear) / dt > FEET.falls && this.rear < 0.95;
    this.rear = s.rear;
    // ---- what each is: its own, or the drake's
    for (const F of f) {
      const l = G[F.i], k = F.i % 2, limp = Math.max(s.dead, s.sleep);
      const held = F.on === 'carried', rears = F.fore && s.rear > 0.42;
      // (a paw the drake holds on the floor stands there, but for one that sweeps past it in a blow or on its way up to one)
      F.lain = F.fore && F.rP.y - F.stand < 0.1 ? F.lain + dt : 0;
      const lies = F.lain > 0 && (!held || F.P.y - F.stand < 0.05 || F.lain > 0.05) && !this.near('claw', held ? FEET.up[3] : 0.2, 0.1, k);
      let strikes = F.fore && s.pawW[k] > 0.03 && !s.pawLanded[k] && !lies;
      // (the weight goes onto the other paw first, and that one is where it has to carry him)
      const o = f[F.i ^ 1], early = strikes && !held && B.t > FEET.wait[0] && F.held < FEET.wait[1];
      F.held = early && (!o.down || o.err > FEET.left) ? F.held + dt : 0;
      if (F.held > 0) strikes = false;
      if (snap) F.hang.reset();
      F.hang.see(dt, this, J[F.i]);
      if (snap) F.fall = 0;
      else if (dt > 0) F.fall += ((F.jy - J[F.i].y) / dt - F.fall) * (1 - Math.exp(-25 * dt));
      F.jy = J[F.i].y;
      const slam = F.fore ? this._slam() : 0;
      const flies = s.airborne > 0.05 && (snap || (held ? !(F.down01 > 0.5 && F.P.y - F.stand < 0.05) : F.ext > FEET.off || (F.on === 'stand' && this._far(F, J[F.i]) > FEET.lets)));
      const carried = flies || rears || (strikes && !(slam === 1 && held && F.P.y - F.stand < 0.05));
      F.t += dt;
      F.head = 0;
      F.fell = 0;
      this._goal(F, d, J[F.i]);
      if (snap) {
        F.x = F.gx;
        F.z = F.gz;
        F.yaw = F.gyaw;
        F.on = carried ? 'carried' : 'stand';
        F.air.reset();
        F.t = 9;
        F.kept = carried ? 0 : 1;
        F.tilt = 0;
      } else if (carried && F.on !== 'carried') {
        F.on = 'carried';
        F.t = 0;
        F.far = Math.hypot(F.rP.x - F.P.x, F.rP.z - F.P.z);
        F.air.from(this._v.subVectors(F.P, J[F.i]), F.Q);
        F.hang.w = this._hangs(F, s, k);
        if (F.hang.w > 0) F.hang.from(this, J[F.i], F.P, F.Q);
      } else if (!carried && F.on === 'carried') {
        const h = F.P.y - F.stand;
        this._land(F);
        F.rest = FEET.rest;
        F.tilt = 0;
        if (h > 0.12) {
          F.fell = 0;
          F.err = Math.hypot(F.gx - F.x, F.gz - F.z);
          F.tilt = 0;
          this._step(F, clamp(0.12 + h * 0.06 + F.err * 0.05, 0.14, 0.34), true);
          F.h = Math.max(0, (this._high(F) - h * 0.6) * smooth((F.err - 0.3) / 0.9)); // (from high up it only comes down; low, it does not go home along the floor)
        }
      }
      F.err = Math.hypot(F.gx - F.x, F.gz - F.z);
      if (limp > 0.01) F.err = 0;
    }
    // ---- who goes
    if (!snap && dt > 0) {
      // (the run is over: what is in the air of its round comes down where he will stand)
      if (!C.runs) for (const F of f) if (F.on === 'step' && F.way === 'run') this._step(F, clamp(Math.max((1 - F.u) * F.dur, FEET.run.stop * F.err), 0.12, FEET.dur[2]));
      this._tuck();
      if (C.runs) this._run();
      else if (C.spins) this._spin(J, d);
      else this._walk(G);
    }
    // ---- and where each is
    for (const F of f) {
      const k = F.i % 2, j = J[F.i];
      F.leg.low = F.leg.least;
      if (F.on === 'carried') {
        this._path(F, j, s, k, F.P);
        F.Q.copy(F.rQ);
        const h = F.hang, loose = this._hangs(F, s, k);
        h.w += clamp(loose - h.w, -dt / 0.16, dt / 0.2);
        if (h.w > 0) {
          if (!h.live) h.from(this, j, F.P, F.Q);
          h.step(dt, this, j, F.leg.hang.up.Q);
          F.P.lerp(h.P, smooth(h.w));
          F.Q.slerp(h.turn.q, smooth(h.w));
          F.leg.low += (F.leg.tight - F.leg.low) * h.w;
        } else h.live = false;
        const claw = F.fore && this.near('claw', ...FEET.blow, k), slam = F.fore ? this._slam() : 0;
        // (only a paw that hangs in a flight looks for the floor: one that strikes is set down by the drake)
        const hangs = slam > 0 || (s.airborne > 0.05 && !(F.fore && (s.rear > 0.42 || s.pawW[k] > 0.03)));
        const w = (F.down01 = !claw && hangs ? this._reach(F, j, slam) : 0);
        if (w > 0) {
          F.P.lerp(F.to, w);
          F.Q.slerp(this._q.identity(), w);
        }
        F.P.sub(j);
        F.air.step(F.P, F.Q, dt, 1, claw || slam > 0 || (falls && F.fore));
        F.P.add(j);
        // (it leaves the floor upward, whatever way it has to go to the drake's)
        if (!(claw || slam > 0) && F.t < FEET.up[0]) F.P.y += Math.min(FEET.up[2], FEET.up[1] * F.far) * (1 - Math.min(1, s.airborne * 4)) * Math.sin((Math.PI * F.t) / FEET.up[0]);
        F.kept = Math.max(w, h.w);
        F.tilt = 0;
        this._over(F);
        const e = this._v.set(0, 0, 1).applyQuaternion(F.Q);
        F.head = Math.hypot(e.x, e.z) > 0.2 ? clamp(Math.atan2(e.x, e.z), -0.9, 0.9) : 0;
        F.up = smooth((F.P.y - F.stand) / 0.6);
      } else {
        F.kept = 1;
        if (F.on === 'step') {
          const runs = F.way === 'run', round = F.way === 'round';
          // (where it is going has moved far away under it: it goes on from here)
          if (!F.way && !C.runs && !C.brakes && F.u < 0.8 && F.err > Math.max(F.e0, 0.6) + 0.9) this._step(F, clamp(FEET.dur[0] + FEET.dur[1] * F.err, FEET.dur[0], FEET.dur[2]));
          let u = Math.min(1, F.u + dt / F.dur);
          if (runs) {
            this._out(F.bx, F.bz, F);
            this._out(F.rx, F.rz, this._g);
            F.fx = this._g.x;
            F.fz = this._g.z;
            F.yaw += turned;
            const p = this._beat(F), left = (1 - p) * COURSE.beat;
            u = p < FEET.run.on ? 1 : F.u + (1 - F.u) * Math.min(1, dt / (left + dt));
          }
          const ease = F.way ? even : smooth, e0 = ease(F.u);
          let k = e0 < 1 ? (ease(u) - e0) / (1 - e0) : 1;
          if (round) {
            const at = this._in(F.x, F.z, this._h), r = Math.hypot(at.x, at.z), most = (FEET.fly * dt) / Math.max(r, 1);
            // (where it comes down is settled for the last part of the way: the spin may end sooner than it looked)
            const now = this.yaw + Math.atan2(at.x, at.z), free = F.u > 0 ? 1 - smooth((F.u - 0.45) / 0.3) : 1, ga = now + F.arc, moved = wrap(ga - F.ga);
            F.ga = free < 1 ? F.ga + moved * free : ga;
            F.gr += (F.arcR - F.gr) * free;
            F.gy += wrap(this.yaw + F.arcYaw - F.gy) * free;
            F.arc -= moved * (1 - free);
            // (with him: from rest it is soon at his pace, and goes to its place under him meanwhile)
            const w = F.rides ? smooth(F.t / FEET.whip.up) : 0, by = F.rides ? C.turns((1 - u) * F.dur) : 0, was = wrap(F.yaw - this.yaw + turned);
            // (over the floor: it leaves from rest and lands at rest, whatever he turns meanwhile)
            const go = F.rides ? w * turned + (F.arc - by - turned) * k : F.arc * k;
            if (!F.rides && Math.abs(go - turned) > most && Math.abs(F.arc) > 1e-3) {
              const w = clamp((turned + Math.sign(go - turned) * most) / F.arc, 0, k);
              u = Math.max(F.u, evenAt(e0 + (1 - e0) * w));
              k = w;
            }
            const a = now + (F.rides ? go : F.arc * k), R = r + (F.gr - r) * k;
            F.x = this.px + Math.sin(a) * R;
            F.z = this.pz + Math.cos(a) * R;
            if (F.rides) F.yaw = this.yaw + was - (1 - w) * turned + wrap(F.gy - this.yaw - by - was) * k;
            else F.yaw += wrap(F.gy - F.yaw) * k;
          } else {
            // always a share of what is left of the way: where it is going may move under it, but for the last part of the way
            const free = runs ? 1 : 1 - smooth((F.u - 0.5) / 0.3);
            F.ax += (F.gx - F.ax) * free;
            F.az += (F.gz - F.az) * free;
            let x = (F.ax - F.x) * k, z = (F.az - F.z) * k;
            if (runs) {
              // (it leaves the floor behind him and meets it again already on its way back: over his body it goes there and back)
              const w = 1 - u, a = -FEET.run.swing * F.dur * u * w * (w - u);
              x = F.fx * w * w * (1 + 2 * u) + F.gx * u * u * (3 - 2 * u) + C.vx * a - F.x;
              z = F.fz * w * w * (1 + 2 * u) + F.gz * u * u * (3 - 2 * u) + C.vz * a - F.z;
            }
            const l = Math.hypot(x, z), most = (F.way || (C.spins && F.i === this.pivot) ? FEET.fly : FEET.pace + C.pace) * dt;
            if (l > most) {
              x *= most / l;
              z *= most / l;
              // (it takes longer, and is as high as it is far: it does not land running)
              u = runs ? F.u + ((u - F.u) * most) / l : Math.max(F.u, smoothAt(e0 + ((1 - e0) * k * most) / l));
            }
            F.x += x;
            F.z += z;
            F.yaw += wrap(F.gyaw - F.yaw) * k;
          }
          F.u = u;
          // the wrist leads up and over, the toes hang from it as far as the height lets them, and open before they land
          if (runs) F.ox = F.oz = 0;
          else this._past(F, u, dt, j);
          this._in(F.x + F.ox, F.z + F.oz, F.P);
          F.bx = F.P.x;
          F.bz = F.P.z;
          // (a leg folds only so far: under a low joint the paw goes by on the outside, and no higher than there is room)
          let y = F.y0 * (1 - smooth(u / 0.7)) + F.h * Math.sin(Math.PI * u ** 0.92);
          const off = smooth(Math.min(u, 1 - u) / 0.14);
          F.leg.low = F.leg.least + (F.leg.tight - F.leg.least) * off;
          const dx = (F.P.x - j.x) * F.side, dz = F.P.z - j.z, least = (F.leg.low * 1.03) ** 2 - dz * dz, over = Math.max(0, j.y - F.stand - y);
          const out = FEET.about * off * smooth((Math.sqrt(Math.max(0, least - over * over)) - Math.max(0, dx)) / (1.5 * FEET.about));
          F.P.x += F.side * out;
          const fold = least - Math.max(0, dx + out) ** 2;
          if (fold > 0) y = Math.min(y, Math.max(0.12, j.y - F.stand - Math.sqrt(fold)));
          const hang = Math.min((runs ? FEET.run.trail : FEET.trail[F.fore ? 1 : 0]) * DEG * (1 - smooth((u - 0.4) / 0.4)), Math.asin(Math.min(1, ((F.way ? 0.68 : 0.85) * y) / F.toe)));
          F.tilt = Math.max(hang, F.t0 * (1 - smooth(u / 0.5))) - 8 * DEG * smooth((u - 0.6) / 0.2) * (1 - smooth((u - 0.84) / 0.16));
          F.P.y = F.stand + y;
          // (off the floor it comes along on its leg: no further behind him than that reaches. As he takes off it leaves with him)
          const lx = F.P.x - j.x, lz = F.P.z - j.z, r2 = (F.leg.most * Math.max(1, F.x0 + (1 - F.x0) * smooth(u / 0.4))) ** 2 - (j.y - F.P.y) ** 2, far = lx * lx + lz * lz;
          if (!F.way && far > r2 && r2 > 0 && s.airborne < 0.05) {
            const w = Math.sqrt(r2 / far) - 1;
            F.P.x += lx * w;
            F.P.z += lz * w;
            this._out((F.bx += lx * w), (F.bz += lz * w), F);
            F.x -= F.ox;
            F.z -= F.oz;
            // (its place is settled and he has gone from it: it comes down as near to it as its leg reaches, or it would never be down)
            if (F.u > 0.8) {
              F.ax = F.x;
              F.az = F.z;
            }
          }
          F.head = wrap(F.yaw - this.yaw);
          F.Q.setFromAxisAngle(Y, F.head).multiply(this._q.setFromAxisAngle(X, F.tilt));
          if (u < 0.6) F.Q.copy(this._r.copy(F.turn).slerp(F.Q, smooth(u / 0.6)));
          F.up = smooth(y / 0.45);
          this._over(F);
          if (u >= 1) {
            F.fell = clamp(F.h / 0.8, 0.3, 1);
            F.on = 'stand';
            F.t = 0;
            F.tilt = 0;
            F.up = 0;
            F.x += F.ox;
            F.z += F.oz;
          }
        } else {
          F.up = 0;
          if (limpless(s)) this._twist(F);
          else this._slide(F, j, dt);
          this._flat(F, 0);
          // out of reach: the heel leaves the floor, then it is pulled along
          F.ext = F.P.distanceTo(j) / F.leg.most;
          if (F.ext > FEET.drag && limpless(s)) {
            const x = this._v.subVectors(j, F.P), l = x.length(), more = (F.ext - FEET.drag) * F.leg.most;
            this._out(F.P.x + (x.x / l) * more, F.P.z + (x.z / l) * more, F);
            this._flat(F, 0);
            F.ext = F.P.distanceTo(j) / F.leg.most;
          }
          const most = FEET.peel[3] * dt;
          F.tilt += clamp((this._peel(F, j, dt) - F.tilt) * (1 - Math.exp(-40 * dt)), -most, most);
          if (F.tilt > 1e-3) {
            this._flat(F, F.tilt);
            if (F.tilt > 0.2) this._over(F); // (steep, it stands on its claws' ends)
          }
        }
      }
      F.ext = F.P.distanceTo(j) / F.leg.most;
      this._out(F.P.x, F.P.z, this._o);
      F.wx = this._o.x;
      F.wz = this._o.z;
      F.own = snap ? F.kept : F.own + (F.kept - F.own) * (1 - Math.exp(-13 * dt));
    }
    this.live = true;
  }

  /** A blow of both forepaws: 0 .. 1 at the frame it lands and just after. */
  _slam() {
    const B = this._b;
    if (B.t <= FEET.slam && B.next.part === 'forefeet') return smooth(1 - B.t / FEET.slam);
    return B.since < 0.06 && B.last.part === 'forefeet' ? 1 : 0;
  }

  /** In the air: where the leg from `j` would set the paw down now (F.to), and how much of the way there it should be (0..1). */
  _reach(F, j, slam) {
    const t = this._in(F.gx, F.gz, F.to), [soon, over, g] = FEET.land;
    if (slam > 0) t.set(F.rP.x, 0, F.rP.z); // (a blow with them: on the drake's own spots)
    const dx = t.x - j.x, dz = t.z - j.z, l = F.leg.most * 0.96, h = Math.min(Math.hypot(dx, dz), l * 0.7), drop = Math.sqrt(l * l - h * h);
    const gap = j.y - drop - F.stand, k = h > 1e-3 ? h / Math.hypot(dx, dz) : 1;
    t.set(j.x + dx * k, F.stand + Math.max(0, gap), j.z + dz * k);
    if (slam > 0) return slam;
    if (F.fall < -0.8) return 0; // (he rises)
    const v = Math.max(0, F.fall), wait = gap <= 0 ? 0 : (Math.sqrt(v * v + 2 * g * gap) - v) / g;
    return smooth((soon - wait) / over);
  }

  /** Does he stamp (the stomp, the pounce: paws first)? He rears for the eruptions to throw the ground open: that is no stamp till he comes down. */
  _stamps() {
    const B = this._b, is = (b) => b.part === 'forefeet' && b.attack !== 'eruptions';
    return (B.t < 1.6 && is(B.next)) || (B.since < 0.5 && is(B.last));
  }

  /** How much he stands up on his hind legs, and not to stamp (0..1). */
  rears(s) {
    return s.rear < 0.42 || this._stamps() ? 0 : smooth((s.rear - 0.42) / 0.45) * (1 - Math.min(1, s.airborne * 1.5));
  }

  /** How much foot `F` hangs from its leg (0: it is where the drake has it: a blow with it, the reach for a landing). */
  _hangs(F, s, k) {
    if (F.fore && (s.pawW[k] > 0.03 || this._stamps())) return 0;
    return Math.max(smooth((s.airborne * (1 - s.airReach) - 0.1) / 0.3), F.fore ? smooth((s.rear - 0.38) / 0.12) : 0);
  }

  /** The drake's paw: exactly there in a blow, where it is under the body in the air. */
  _path(F, j, s, k, out) {
    const hit = F.fore ? clamp(s.pawW[k] * 1.4, 0, 1) : 0;
    out.subVectors(F.rP, F.rJ).add(j).lerp(F.rP, hit);
    // (a hind leg that hangs in the air hangs beside the tail)
    if (!F.fore) out.x += F.side * Math.max(0, FEET.beside - (out.x - j.x) * F.side) * 0.8;
    return out;
  }

  /** He goes down, or lies: a paw slides out, ahead and to its side, from under a joint that comes down on it. */
  _slide(F, j, dt) {
    this._in(F.x, F.z, F.P);
    const { least } = F.leg, up = j.y - F.stand, r = Math.sqrt(Math.max(0, least * least - up * up)), x = F.P.x - j.x, z = F.P.z - j.z;
    F.leg.low = 0.8; // (it folds as far as it has to meanwhile)
    if (Math.hypot(x, z) >= r) return;
    const a = x + F.side * 0.5 * r, b = z + (F.fore ? 1 : 0.7) * r, n = Math.hypot(a, b) || 1, dx = j.x + (a / n) * r - F.P.x, dz = j.z + (b / n) * r - F.P.z;
    const m = Math.min(1, (FEET.slide * dt) / (Math.hypot(dx, dz) || 1));
    this._out(F.P.x + dx * m, F.P.z + dz * m, F);
  }

  /** The paw on its plant, the heel up by `tilt` about its toes. */
  _flat(F, tilt) {
    this._in(F.x, F.z, F.P);
    F.head = wrap(F.yaw - this.yaw);
    F.Q.setFromAxisAngle(Y, F.head);
    F.P.y = F.stand;
    if (Math.abs(tilt) > 1e-4) {
      const c = Math.cos(tilt), n = Math.sin(tilt), y = F.stand * c + F.toe * n, z = F.toe * (1 - c) + F.stand * n;
      F.P.x += Math.sin(F.head) * z;
      F.P.z += Math.cos(F.head) * z;
      F.P.y = y;
      F.Q.multiply(this._q.setFromAxisAngle(X, tilt));
    }
  }

  /** How much of its leg's reach the plant of a foot that stands takes, flat, from the joint `j`. */
  _far(F, j) {
    const p = this._in(F.x, F.z, this._o);
    return Math.hypot(p.x - j.x, F.stand - j.y, p.z - j.z) / F.leg.most;
  }

  /** How far a foot that stands rolls up over its toes (rad) for the leg from `j` to reach it without going straight. */
  _peel(F, j, dt) {
    const [from, to, steep] = FEET.peel, { most } = F.leg, l = F.ext * most, a = from * most, b = to * most;
    // (a foot far ahead of the body keeps its heel down, and so does the paw a claw blow stands on)
    const B = this._b, holds = F.fore && ((B.t < 0.2 && B.next.part === 'claw') || (B.since < 0.08 && B.last.part === 'claw'));
    F.firm = clamp(F.firm + (holds ? dt : -dt) / FEET.heel[1], 0, 1);
    if (l <= a) return 0;
    const flat = steep + (FEET.heel[0] - steep) * smooth(F.firm);
    const want = a + (b - a) * (1 - Math.exp((a - l) / (b - a))), top = flat * DEG * smooth((j.z - F.P.z + 1.3) / 1.6);
    if (rolled(F, j, top) >= want) return top;
    let lo = 0, hi = top;
    for (let i = 0; i < 8; i++) {
      const t = (lo + hi) / 2;
      if (rolled(F, j, t) > want) lo = t;
      else hi = t;
    }
    return hi;
  }

  /** No part of a paw in the floor. */
  _over(F) {
    let lo = 0;
    for (const p of F.pad) lo = Math.min(lo, this._w.copy(p).applyQuaternion(F.Q).y + F.P.y);
    if (lo < 0) F.P.y -= lo;
  }
}
const limpless = (s) => !(s.dead > 0.01 || s.sleep > 0.01);
