import { clamp } from '../../../core/math.js';
import { P } from '../../player/anim.js';
import { lookOf } from '../duelist/lookSwitch.js';
import { halLandOn } from './tripo.js';
import { TUNING } from './tuning.js';

// THE LANDING OUT OF HIS DASH (ADR-hal-touch; `?halTouch=0|a|b`, live; 'b' the owner's pick, 2026-12-22; '0' his
// footwork as before). The owner's note, 2026-11-30: "bad, stiff"; checked again on 2026-12-22: in from 9 m his right
// ankle jumped 1.36 m in one frame. What the frames showed: his lean was read straight off a velocity that steps from
// 22 to 7 m/s in one frame, so his body tipped up 60 degrees in that frame and swung his hung legs with it; his foot
// planner stepped his feet on the air half a metre up; and he never came down at all, because T.land asks for 3.6 m/s
// and his super speed circles at 7.
//
// Under the switch his footwork has weight. Drawn AND walked: his root gathers speed and brakes instead of stepping
// (his top speed is untouched), so the poses have something true to follow.
//   'air'    hovering or dashing: his legs hang or trail, never planted (pilot.aloft: anim.js _feet leaves them alone).
//   'flare'  the brake at the end of a dash: over `flare` s his chest comes up, his legs swing under him and the first
//            foot reaches for the street, his root coming down to it (height()).
//   'down'   on his feet until his next dash or his next move: that foot first, the other after it, his hips going on
//            down on his knees and up again (`sink`, a spring thrown at the speed he fell), his trunk folding after them.
// 'a' he lands running and goes on round the hero at the speed he circles at now; 'b' he plants himself, sinks deeper,
// and then walks round.
// The pose is poses.js touchLoco; the numbers TUNING.touch. With `?halLand=a` on the Tripo model only (his coming down
// between moves is that pick).

export const HAL_TOUCH = Object.freeze(['0', 'a', 'b']);
/** The option on now ('0', 'a' or 'b'; read live). */
export const halTouch = () => {
  const v = halLandOn() ? lookOf('halTouch', '0') : '0';
  return v === 'a' || v === 'b' ? v : '0';
};

const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const ease = (u) => u * u * (3 - 2 * u);

export class Touch {
  constructor(d) {
    this.d = d;
    this.reset();
  }

  reset() {
    this.st = 'down';
    this.fresh = true; // a new stretch of footwork begins
    this.vx = this.vz = 0; // his root's velocity in footwork (m/s)
    this.sx = this.sz = 0; // … and the one his stride is drawn at
    this.held = false; // stopped by something solid: the two differ for a moment
    this.vy = 0;
    this.px = this.pz = NaN; // (his root last frame: the speed he comes out of a move with)
    this.k = 0; // how far through the flare: it takes T s, from y0 m up and s0 m/s to the street and s1 m/s
    this.T = 0.2;
    this.y0 = this.m0 = this.s0 = this.s1 = 0;
    this.dash = false;
    this.first = 1; // the foot that comes down first: 1 his left, 0 his right
    this.near = 0; // s he has hovered close to the hero
    this.t = 9; // s since the touch-down
    // what the pose reads
    this.air = 0; // 1 the air's pose .. 0 on his feet
    this.fly = this.flyV = 0; // 1 the dash's line
    this.reach = 0; // 1 the first foot out for the street
    this.arms = 0; // 1 his arms out for balance
    this.plant = 0; // 1 both feet set wide ('b')
    this.pitch = this.pitchV = this.roll = this.rollV = 0;
    this.sink = this.sinkV = 0;
    this.fold = 0;
    this.turn = this.turnV = 0; // how far his hips are turned from the hero to the way he goes (rad, + to his left)
    this.rel = 0; // the feet let go off the floor: 1 .. 0 (poses.js touchLoco)
    this.off ??= new Float64Array(8);
    // his feet (right, left: model space): as drawn a frame ago; where they were as the flare began, and how fast (a second)
    this.was ??= new Float64Array(6);
    this.f0 ??= new Float64Array(6);
    this.v0 ??= new Float64Array(6);
  }

  /** The option's numbers (null: off). */
  get o() {
    return TUNING.touch[halTouch()] ?? null;
  }

  /** His footwork's step this frame, taken again with his weight in it: `x0, z0` where he stood, his pilot's groundVel the
   *  velocity the brain asked for (HalcyonBrain._foot). */
  glide(dt, x0, z0) {
    const o = this.o, d = this.d, b = d.brain, v = d.pilot.groundVel, hero = d.game.player?.position;
    if (!o || !hero || !(dt > 0)) return;
    const L = TUNING.touch, M = d.T.move;
    if (this.fresh) this._begin();
    const dist = Math.hypot(hero.x - x0, hero.z - z0) || 1, far = b.seek ? b.seek.band[1] : M.band[1];
    const want = Math.hypot(fin(v.x), fin(v.z)), runs = want > M.walk * 1.05, closing = runs && dist > far;
    const sp = Math.hypot(this.vx, this.vz), room = dist - (far - o.in);
    let ux = want > 1e-3 ? v.x / want : 0, uz = want > 1e-3 ? v.z / want : 0; // (the way he is to go)
    let pace = want, acc = L.turn;
    // off his feet again: a dash, or giving ground at a run (not before both are down)
    if (this.st === 'down' && runs && !(closing && dist < M.sprintAt) && this.t > L.feet) this._off();
    if (this.st === 'air') {
      if (closing) {
        pace = Math.min(want, Math.sqrt(o.end * o.end + 2 * o.brake * Math.max(0, room)));
        if (sp >= L.from && room - sp * dt * 0.5 <= (sp + o.end) * 0.5 * this._time(sp, o)) this._flare(this._time(sp, o), sp, o.end, true, dt);
      } else if (!runs && dist <= TUNING.land.near) {
        // close to the hero in the hover: he comes down after a moment (T.land, whose speed his super speed never meets)
        this.near += dt;
        if (this.near >= TUNING.land.after) this._flare(L.settle, sp, Math.min(sp, o.walk), false, dt);
      }
      acc = pace > sp ? L.start : o.brake;
    }
    if (this.st === 'flare') {
      // his speed runs down on the flare's own clock, straight on along his dash: at its end he is at `end` m/s, one foot down
      const k = Math.min(1, this.k + dt / this.T);
      pace = this.s0 + (this.s1 - this.s0) * k;
      acc = 1e4;
      if (this.dash && sp > 0.5) {
        ux = this.vx / sp;
        uz = this.vz / sp;
      }
    } else if (this.st === 'down') {
      const held = this.t < o.hold;
      pace = held ? 0 : Math.min(want, runs && dist > far + 0.5 ? o.run : o.walk);
      acc = held ? o.stop : o.push;
    }
    const ax = ux * pace - this.vx, az = uz * pace - this.vz, a = Math.hypot(ax, az), k = a <= acc * dt ? 1 : (acc * dt) / a;
    this.vx = fin(this.vx + ax * k);
    this.vz = fin(this.vz + az * k);
    d.position.x = x0;
    d.position.z = z0;
    d.moveBy(this.vx * dt, this.vz * dt);
    const rx = (d.position.x - x0) / dt, rz = (d.position.z - z0) / dt;
    // (held by a wall, a car: what is left of it; his stride runs down to that over a few frames, where it stopped dead)
    if (Math.hypot(rx - this.vx, rz - this.vz) > 0.3) {
      this.vx = fin(rx);
      this.vz = fin(rz);
      this.held = true;
    }
    const gx = rx - this.sx, gz = rz - this.sz, g = Math.hypot(gx, gz), q = this.held && g > L.bump * dt ? (L.bump * dt) / g : 1;
    if (q === 1) this.held = false;
    this.sx = fin(this.sx + gx * q);
    this.sz = fin(this.sz + gz * q);
    d.groundVelSet(this.sx, this.sz);
  }

  /** How long he takes to land from `sp` m/s (s). */
  _time(sp, o) {
    const F = TUNING.touch.flare;
    return clamp((sp - o.end) / o.brake, F[0], F[1]);
  }

  /** A stretch of footwork begins: on his feet if his last move left him there. */
  _begin() {
    const d = this.d;
    this.fresh = false;
    this.near = 0;
    this.rel = 0;
    this.st = d.flight.landed || d.position.y < 0.06 ? 'down' : 'air';
    this.t = 9;
    this.air = this.st === 'air' ? 1 : 0;
    this.fly = this.flyV = this.reach = this.arms = this.plant = this.sink = this.sinkV = this.fold = 0;
    this.pitch = this.pitchV = this.roll = this.rollV = this.turn = this.turnV = 0;
    const v = Math.hypot(this.vx, this.vz);
    if (v > 7) {
      this.vx *= 7 / v;
      this.vz *= 7 / v;
    }
    this.sx = this.vx;
    this.sz = this.vz;
    this.held = false;
  }

  /** Off the floor: his feet let go of it from where they stood. */
  _off() {
    this.st = 'air';
    this.near = 0;
    this.vy = 0;
    this.rel = 1;
    const f = this.d.anim.feet;
    for (let i = 0; i < 2; i++) {
      this.off[i * 4] = fin(f[i].ox);
      this.off[i * 4 + 1] = fin(f[i].oy);
      this.off[i * 4 + 2] = fin(f[i].oz);
      this.off[i * 4 + 3] = fin(f[i].oyaw);
    }
  }

  /** He comes down: `sec` s to the first foot, from `s0` to `s1` m/s over the ground (`dash`: straight on). */
  _flare(sec, s0, s1, dash, dt) {
    const d = this.d, b = d.brain, cur = d.anim.cur;
    // (his feet swing under him from where they are, at the speed they have)
    for (let i = 0; i < 6; i++) {
      this.f0[i] = fin(cur[P.rF + i]);
      this.v0[i] = clamp(fin((cur[P.rF + i] - this.was[i]) / dt), -10, 10);
    }
    this.st = 'flare';
    this.k = 0;
    this.T = sec;
    this.s0 = s0;
    this.s1 = s1;
    this.dash = dash;
    this.y0 = d.position.y;
    this.m0 = clamp(this.vy, -9, 5) * sec;
    // down on the foot on the outside of the way he goes round next, so the other steps out along it; and he does not
    // change his mind which way that is while he lands
    this.first = (b.strafeDir ?? 1) > 0 ? 1 : 0;
    b.strafeT = Math.max(fin(b.strafeT), sec + 0.6);
  }

  /** The height of his root in footwork: set here (true), or left to the flight's own easing (flight.js frame). */
  height(dt, want) {
    const o = this.o, d = this.d, p = d.position;
    if (!o || d.mode !== 'foot' || this.fresh || !(dt > 0)) {
      this.vy = 0;
      return false;
    }
    const y = p.y;
    if (this.st === 'flare') {
      this.k = Math.min(1, this.k + dt / this.T);
      const u = this.k, u2 = u * u, u3 = u2 * u, m1 = -o.fall * this.T;
      p.y = Math.max(0, (2 * u3 - 3 * u2 + 1) * this.y0 + (u3 - 2 * u2 + u) * this.m0 + (u3 - u2) * m1);
      if (u >= 1) this._down(o);
    } else if (this.st === 'down') {
      p.y = y < 0.004 ? 0 : y * Math.exp(-dt * 22);
    } else {
      // (up into a dash and over: a spring to the height the flight asks for)
      const W = TUNING.touch.rise;
      this.vy += (W * W * (want - y) - 2 * W * this.vy) * dt;
      p.y = Math.max(0, y + this.vy * dt);
    }
    if (this.st !== 'air') this.vy = (p.y - y) / dt;
    if (!Number.isFinite(p.y)) p.y = this.vy = 0;
    return true;
  }

  /** The first foot is on the street. */
  _down(o) {
    const d = this.d;
    this.st = 'down';
    this.t = 0;
    d.position.y = 0;
    d.flight.landed = true;
    this.sink = 0;
    this.sinkV = -o.give;
    // the stride takes over from this foot: its stance begins now (anim.js: the left's phase; the right's is half on); and
    // from where his feet are now, not from where his last move left them (the planner's marks of it)
    d.eachAnim((A) => {
      A.phase = this.first ? 0 : 0.5;
      for (const F of A.feet) F.own = F.led = F.told = F.turn = F.hold = false;
    });
  }

  /** Every frame, last of his brainFrame: what the pose reads. */
  frame(dt) {
    const d = this.d, pl = d.pilot, o = this.o, foot = d.mode === 'foot', p = d.position;
    if (!foot || !o) {
      this.fresh = true;
      // (the speed he comes out of a move with)
      const vx = (p.x - this.px) / dt, vz = (p.z - this.pz) / dt;
      this.vx = fin(vx);
      this.vz = fin(vz);
      this.fly = Math.max(0, this.fly - dt * 10);
      this.flyV = 0;
    }
    this.px = p.x;
    this.pz = p.z;
    if (o && foot && this.fresh) this._begin();
    pl.touch = o ? this : null;
    pl.aloft = !!o && foot && this.st !== 'down';
    if (!o || !foot || !(dt > 0)) return;
    for (let i = 0; i < 6; i++) this.was[i] = d.anim.cur[P.rF + i];
    const L = TUNING.touch, Z = TUNING.zip, st = this.st, down = st === 'down';
    const v = pl.groundVel, sy = Math.sin(d.yaw), cy = Math.cos(d.yaw);
    const fwd = fin(v.x * sy + v.z * cy), side = fin(v.x * cy - v.z * sy), sp = Math.hypot(fwd, side);
    const touched = down && this.t === 0; // (the frame the foot lands: the planner takes both feet from the air's pose)
    // the dash's line: by his speed forward, gone by the time he reaches for the street
    const z = st === 'air' ? clamp((fwd - Z.fly.from) / (Z.fly.full - Z.fly.from), 0, 1) : 0;
    // his lean: what it was for this speed (poses.js hoverLoco), through a spring; upright and a little back to land
    let lean = 0, roll = 0;
    if (st === 'air') {
      const k = Math.min(1, sp / 10);
      lean = clamp(fwd * 0.045, -0.25, 0.45) * (0.4 + 0.6 * k) + (0.16 + Z.fly.pitch) * z;
      roll = clamp(-side * 0.03, -0.3, 0.3);
    } else if (st === 'flare') lean = o.back;
    else roll = clamp(-side * 0.012, -0.08, 0.08); // (on his feet: a little into the way he goes)
    // going round the hero he turns his hips to the way he goes, his eyes on the hero (backing away he does not)
    const A = d.anim, turn = down && !touched && sp > 0.3 ? A.mx * clamp((A.mz + 0.5) * 2, 0, 1) * L.hips * clamp(0.35 + sp / 9, 0, 1) : 0;
    const W = st === 'flare' ? L.lean[1] : L.lean[0], H = L.hipsAt, n = 4, h = dt / n;
    for (let i = 0; i < n; i++) {
      this.flyV += (W * W * (z - this.fly) - 2 * W * this.flyV) * h;
      this.fly = clamp(this.fly + this.flyV * h, 0, 1);
      this.turnV += (H * H * (turn - this.turn) - 2 * H * this.turnV) * h;
      this.turn += this.turnV * h;
      this.pitchV += (W * W * (lean - this.pitch) - 2 * W * this.pitchV) * h;
      this.pitch += this.pitchV * h;
      this.rollV += (W * W * (roll - this.roll) - 2 * W * this.rollV) * h;
      this.roll += this.rollV * h;
      if (down && !touched) {
        // his weight on his knees: the hips go on down at the speed he fell and come up again
        const S = o.sink;
        this.sinkV += (-S * S * this.sink - 2 * S * this.sinkV) * h;
        this.sink += this.sinkV * h;
      }
    }
    if (st === 'flare') {
      const u = this.k;
      this.reach = ease(clamp(u / 0.96, 0, 1));
      this.arms = Math.max(this.arms, ease(clamp((u - 0.1) / 0.8, 0, 1)));
      this.plant = o.wide;
    } else if (down && !touched) {
      this.t += dt;
      this.air = Math.max(0, this.air - dt / L.settleIn);
      this.arms = this.t < o.arms[0] ? this.arms : Math.max(0, this.arms - dt / o.arms[1]);
      this.plant = this.t < o.hold ? this.plant : Math.max(0, this.plant - dt / 0.3);
      if (this.air <= 0) this.reach = 0;
    } else if (st === 'air') {
      this.air = Math.min(1, this.air + dt / 0.12);
      this.reach = Math.max(0, this.reach - dt / 0.1);
      this.arms = Math.max(0, this.arms - dt / 0.12);
      this.plant = 0;
      this.sink *= Math.exp(-dt * 20);
      this.sinkV = 0;
      this.rel = Math.max(0, this.rel - dt / 0.12);
    }
    if (touched) this.t = 1e-4;
    // (his trunk folds a moment after his hips have gone down)
    this.fold += (-this.sink * o.fold - this.fold) * (1 - Math.exp(-dt * 16));
    if (!Number.isFinite(this.pitch + this.roll + this.sink + this.fold + this.fly + this.turn)) {
      this.turn = this.turnV = 0;
      this.pitch = this.pitchV = this.roll = this.rollV = this.sink = this.sinkV = this.fold = this.fly = this.flyV = 0;
    }
  }
}
