import { TUNING } from '../tuning.js';

// WHERE HE IS GOING (`?anatomy=wyrm`). The drawn feet (feet.js) step to where they will be wanted when they come down, so they
// have to know what comes: how far round the turn he is in still goes and by when, the spin a windup is cocked for, how far he
// still travels, and the beat of a run. All of it is read off the fight, nothing written.
//
// A turn comes in two kinds. Most are asked for as a heading and a speed (dragon.js turnToward notes both). A tail blow turns him
// by the clock of its phase, eased in and out (attacks.js: easeInOutSine), through an angle its windup knows.

export const COURSE = {
  fast: [3.3, 2.4], // rad/s: a turn faster than this is a spin: the feet go as the legs run out, not one at a time ...
  spin: [0.6, 1.5], // rad: ... if it goes this far (the slower one: a long way round)
  beat: 0.3, // s: one round of the four feet in a run: the drake's own (its forepaws land every 18 frames)
  start: 0.24, // of it: where it begins: the forepaws reach out, the hind feet push
  land: [0.62, 0.3], // ... where the drake's forepaws land in it, and by how much of its pace the round may be quicker or slower until it does so
  brake: 45, // m/s2: he slows down harder than this: the feet go ahead of him and stay
};
const TAU = Math.PI * 2;
const wrap = (a) => a - TAU * Math.round(a / TAU);

/** The turn the phase after this windup makes, rad (attacks.js TAIL_JAB, TAIL_WHIP, tailSweepStart; terrainAttacks.js tailBat). */
const SPINS = {
  tailJab: (h, st) => -st.dir * ((h.spec.offset ?? 0.6) + (h.spec.past ?? 0.45)),
  tailSweep: (h, st) => st.dir * (h.spec.spin + (st.back ?? 0.35)),
  tailWhip: (h, st) => st.dir * ((h.spec.spin ?? 2.1) + st.back),
};
function coming(a) {
  if (!a?.phase?.startsWith('windup')) return 0;
  const h = a.list?.[a.i]?.[2], T = TUNING.attacks;
  let r = 0;
  if (h?.spec) r = h.st && SPINS[h.spec.kind] ? SPINS[h.spec.kind](h, h.st) : 0;
  else if (a.name === 'tail') r = a.dir * (T.tail.spin + (a.back ?? 0.35));
  else if (a.name === 'tailBat') r = -a.dir * (T.tailBat.offset + T.tailBat.past);
  return Number.isFinite(r) ? r : 0;
}

export class Course {
  constructor() {
    this.w = 0; // rad/s he turns now
    this.left = 0; // rad he still turns (+: to his left)
    this.rate = 0; // rad/s at most on the way there
    this.next = 0; // rad: the spin this windup is cocked for
    this.spins = false; // too fast for one step at a time
    this.pace = 0; // m/s
    this.vx = this.vz = this.ax = this.az = 0; // his travel, world
    this.runs = false;
    this.brakes = false;
    this.beat = 0; // where in its round the run is, 0..1
    this._own = false; // (a run) the drake's forepaw is in a step that began in it
    this._clock = false; // (by the clock) the angle so far and in all, how far its phase is and how long
    this._a = null;
    this._i = -1;
    this._th = 0;
    this._due = 0; // the spin the last windup was cocked for
    this._all = 0;
    this._k = 0;
    this._dur = 1;
    this._ft = 1;
  }

  reset() {
    this.w = this.left = this.next = this.vx = this.vz = this.ax = this.az = this._due = 0;
    this.spins = this.runs = this.brakes = false;
    this._a = null;
    this._ft = 1;
  }

  /** `lunge`: a claw or a bite is due or just over: what he covers now is one drive of the body, no run. */
  read(dt, d, lunge) {
    const { rig, pose } = d, a = d.brain?.action ?? null, turn = rig._dYaw || 0, ground = !(rig.s.airborne > 0.3);
    // ---- round
    if (dt > 0) this.w = turn / dt;
    if (a !== this._a || (a && a.i !== this._i)) {
      this._due = a === this._a && a?.phase?.startsWith('active') ? this.next : 0;
      this._a = a;
      this._i = a ? a.i : -1;
      this._th = 0;
    }
    this._th += turn;
    this.left = this.rate = 0;
    this._clock = false;
    if (this._due && a.dur > 0) {
      // (the clock before the heading: the windup's last one is still fresh as the spin begins)
      const k = Math.min(1, a.t / a.dur), e = (1 - Math.cos(Math.PI * k)) / 2, all = this._due;
      if (Math.abs(this._th - all * e) < 0.1) {
        this._clock = true;
        this._k = k;
        this._dur = a.dur;
        this._all = all;
        this.left = all - this._th;
        this.rate = (Math.abs(all) * Math.PI) / (2 * a.dur);
      }
    }
    if (this._clock) ;
    else if (d._turnAt !== undefined && d.time - d._turnAt < 0.05 && Number.isFinite(d._turnTo)) {
      this.left = wrap(d._turnTo - d.yaw);
      this.rate = d._turnMax || 3;
    } else if (a?.name === 'tail' && Number.isFinite(a.yawW) && a.phase === 'windup') {
      this.left = wrap(a.yawW - d.yaw);
      this.rate = 2.2;
    }
    this.next = ground ? coming(a) : 0;
    const far = Math.abs(this.left), { fast, spin } = COURSE;
    this.spins = ground && (this.spins ? this.rate > fast[1] && far > 0.05 : (this.rate > fast[0] && far > spin[0]) || (this.rate > fast[1] && far > spin[1]));
    // ---- along
    const vx = pose.vel?.x ?? 0, vz = pose.vel?.z ?? 0;
    if (dt > 0) {
      const f = 1 - Math.exp(-30 * dt);
      this.ax += ((vx - this.vx) / dt - this.ax) * f;
      this.az += ((vz - this.vz) / dt - this.az) * f;
      this.vx = vx;
      this.vz = vz;
    }
    const pace = (this.pace = Math.hypot(vx, vz)), slows = pace > 1 ? -(this.ax * vx + this.az * vz) / pace : 0;
    const bound = ground && rig.gait.mode === 'bound' && pace > 8;
    this.brakes = ground && !lunge && (slows > COURSE.brake ? this.runs || this.brakes : this.brakes && pace > 1);
    const runs = bound && !lunge && !this.brakes, fore = rig.gait.limbs[2], ft = fore.stepping ? fore.t : 1;
    if (runs) {
      const by = dt / COURSE.beat, [land, give] = COURSE.land;
      this.beat = this.runs ? this.beat + by : COURSE.start;
      // (its forepaws' dust and sound are the drake's: from the first step that begins in the run on the round goes over to them)
      this._own = this.runs && (this._own || ft < this._ft);
      if (this._own && ft < 1) {
        const off = land - ((1 - ft) * fore.dur) / COURSE.beat - this.beat;
        this.beat += Math.max(-give * by, Math.min(give * by, off - Math.round(off)));
      }
      this.beat -= Math.floor(this.beat);
    }
    this.runs = runs;
    this._ft = ft;
  }

  /** s until he is `x` rad further round (Infinity: he stops before). */
  until(x) {
    const l = Math.abs(this.left);
    if (x >= l - 1e-3) return Infinity;
    if (x <= 0) return 0;
    if (!this._clock) return x / this.rate + 0.06 * Math.max(0, 1 - Math.abs(this.w) / this.rate);
    const all = Math.abs(this._all), e = Math.min(1, (all - l + x) / all);
    return (Math.acos(1 - 2 * e) / Math.PI - this._k) * this._dur;
  }

  /** How far round he goes in the next `t` s (rad). */
  turns(t) {
    const l = Math.abs(this.left), sg = Math.sign(this.left);
    if (!(l > 0 && t > 0)) return 0;
    if (!this._clock) return sg * Math.min(l, this.rate * Math.max(0, t - 0.06 * Math.max(0, 1 - Math.abs(this.w) / this.rate)));
    const e = (1 - Math.cos(Math.PI * Math.min(1, this._k + t / this._dur))) / 2;
    return sg * Math.max(0, Math.min(l, l - Math.abs(this._all) * (1 - e)));
  }

  /** How far he goes in the next `t` s (m, world), into `o.x`, `o.z`: as he speeds up or slows down now, never back. */
  ahead(t, o) {
    const slows = this.pace > 0.01 ? -(this.ax * this.vx + this.az * this.vz) / this.pace : 0;
    const s = slows > 1 ? Math.min(t, this.pace / slows) : t;
    const k = this.pace > 0.01 ? Math.max(0, this.pace * s - 0.5 * slows * s * s) / this.pace : 0;
    o.x = this.vx * k;
    o.z = this.vz * k;
    return o;
  }
}
