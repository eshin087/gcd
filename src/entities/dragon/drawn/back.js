import * as THREE from 'three';
import { Soft, Soft1 } from './pose.js';
import { COURSE } from './stride.js';

// WHAT HIS BACK DOES (`?anatomy=wyrm`; trunk.js bends it so). The hidden drake's trunk is one block: hips and chest turn alike to
// within two degrees, and a back that does not bend carries nothing. Here it is worked out of what is there to see: the blow that
// comes, the turn he is in, the run, and where the feet stand.
//
//   arch    he rounds his back as he gathers for a blow and stretches it through the blow; in a run it rounds as the hind feet
//           come under him and stretches as they push; a chest full of air hollows it
//   bow     it curves into a turn, the head's end first and the tail's last; wound for a spin it curves that way already
//   sway    pelvis and chest go round with their pair of feet as he walks, sink on the side that is off the floor and come over
//           the side that stands
//   blades  each shoulder blade slides ahead with its paw and back as he goes over it, and stands up out of the back while its
//           leg carries him alone
//   breath  the ribs open and close: his breath, and the great one before a fire, a roar and the end (`swell`: the drake has always
//           had it, on a chest nobody sees)

const DEG = Math.PI / 180, TAU = Math.PI * 2;
export const BACK = {
  /** degrees by what strikes: gathered (+ rounded), and through the blow (- stretched). */
  blow: { snout: [13, -11], claw: [8, -8], forefeet: [13, -9], wing: [6, -6], wings: [9, -8], chest: [12, -8] },
  gather: [0.62, 0.3, 0.17, 0.04], // s before it lands: from the first to the second he gathers, from the third to the last he lets go
  after: [0.1, 0.5], // s after it: stretched until the first, over by the second
  swell: -7, // degrees: with a full chest
  run: { arch: 20, at: 0.04, rock: [0.17, 0.2], up: [0.3, 0.42], back: 0.3 }, // degrees either way, and where in the round it is roundest;
  // m: how far hips and shoulders rock, how much higher they are carried (a leg has to swing through under them), how far the shoulders are drawn in
  whirl: [0.4, 0.55, 0.3, 0.16], // m: as he goes round on his haunches (feet.js) his shoulders come up this far, and so much more, and his hips
  // down, if that takes its time; s: down again before the forepaws are
  crowd: [3.8, 1.9, 0.55, 0.2], // m: with the skull nearer to the neck's root than the first the chest makes room, all of it at the
  // second: this far back, this far up
  turn: [0.016, 0.2], // rad of bow for each rad/s he turns, at most
  wound: [0.06, 0.17], // ... for each rad of the spin that comes, at most
  split: [0.035, 0.03, 0.13], // rad the pelvis and the chest go round for each m their feet stand apart, at most
  sink: [0.05, 0.06], // rad: how far each rolls down toward a foot that is stepping
  over: [0.13, 0.12, 0.3], // m: how far the hips and the shoulders come over the foot that stands, and the shoulders in a claw's windup
  blade: [0.11, 0.32, 0.17], // m a blade slides for each m its paw is ahead, at most; how far it stands up
  breath: [0.035, 0.05, 0.012, 0.11, 0.09, 0.05], // of the ribs' size (across, up, along): a breath, a full chest
};
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export class Back {
  constructor() {
    this.a = new Soft1(14);
    this.b = new Soft1(11);
    this.py = new Soft1(13);
    this.cy = new Soft1(13);
    this.pr = new Soft1(14);
    this.cr = new Soft1(14);
    this.hx = new Soft1(11);
    this.sx = new Soft1(11);
    this.r = new Soft1(12); // how much he runs
    this.c = new Soft1(15); // how much his chest makes room
    this.w = new Soft1(24); // how much his forehand is thrown round
    this.near = 9; // m from the neck's root to the skull, were the chest not drawn in (body.js, the last frame's)
    this.slides = [new Soft(), new Soft()];
    // what trunk.js and body.js take (rad, m)
    this.arch = 0; // + rounded, - hollowed
    this.yawH = this.yawC = 0; // the pelvis and the chest on the line between them, + to his left
    this.rollH = this.rollC = 0; // + his left side up
    this.shiftH = this.shiftS = 0; // + to his left
    this.riseH = this.riseS = 0;
    this.draw = 0; // the shoulders toward the hips
    this.blade = [new THREE.Vector3(), new THREE.Vector3()]; // left, right: (0, up, ahead)
    this.ribs = new THREE.Vector3(1, 1, 1);
    this._v = new THREE.Vector3();
  }

  reset() {
    for (const s of [this.a, this.b, this.py, this.cy, this.pr, this.cr, this.hx, this.sx, this.r, this.c, this.w]) s.live = false;
    this.near = 9;
    for (const s of this.slides) s.live = false;
  }

  /** Degrees of arch for the blow that comes and the one just struck. */
  _strike(b) {
    const T = BACK.gather, E = BACK.after, n = b.t < 9 && BACK.blow[b.next?.part], l = b.since < 9 && BACK.blow[b.last?.part];
    let x = 0;
    if (n) {
      x += n[0] * smooth((T[0] - b.t) / (T[0] - T[1])) * smooth((b.t - T[3]) / (T[2] - T[3]));
      x += n[1] * (1 - smooth((b.t - 0.01) / T[2]));
    }
    if (l) x += l[1] * (1 - smooth((b.since - E[0]) / (E[1] - E[0]))) * (n && b.t < T[2] ? 1 - smooth((T[2] - b.t) / T[2]) : 1);
    return x;
  }

  /** `feet`: feet.js, this frame's blow and course, the paws where they were drawn last. `J`: the joints the legs hang from, too. */
  drive(dt, d, feet, J) {
    const s = d.rig.s, C = feet.course, f = feet.feet, limp = Math.max(s.dead, s.sleep), on = 1 - limp, air = Math.min(1, s.airborne * 1.5), K = BACK;
    const fresh = !feet.live, ground = on * (1 - air);
    // ---- up and down
    const run = this.r.step(C.runs ? 1 : 0, dt), beat = C.beat * TAU;
    this.arch = this.a.step((this._strike(feet._b) + K.swell * s.swell) * DEG * on, dt) + run * K.run.arch * DEG * Math.cos(beat - K.run.at * TAU);
    const rock = Math.cos(beat - 0.2 * TAU); // (the rump low as the hind feet have him, the chest as the forepaws do)
    this.riseH = run * (K.run.up[0] - K.run.rock[0] * rock);
    const room = this.c.step(smooth((K.crowd[0] - this.near) / (K.crowd[0] - K.crowd[1])) * on, dt);
    const L = f[2], M = f[3], sits = feet.sits, [lift, more, drop, soon] = K.whirl;
    const goes = !fresh && L.rides && M.rides && L.on === 'step' && M.on === 'step' && Math.min((1 - L.u) * L.dur, (1 - M.u) * M.dur) >= soon * sits;
    const round = this.w.step(goes ? lift + more * sits : 0, dt, 24 - 8 * sits);
    this.riseH -= drop * clamp((round - lift) / more, 0, 1);
    this.riseS = run * (K.run.up[1] + K.run.rock[1] * rock) + room * K.crowd[3] + round;
    this.draw = Math.max(run * K.run.back, room * K.crowd[2]);
    // ---- round
    let bow = clamp(K.turn[0] * C.w, -K.turn[1], K.turn[1]) * (1 - 0.4 * air);
    if (C.next) bow += Math.sign(C.next) * Math.min(K.wound[1], K.wound[0] * Math.abs(C.next));
    bow = this.b.step(bow * on, dt);
    const split = (a, b, k) => (fresh ? 0 : clamp(k * (b.P.z - a.P.z), -K.split[2], K.split[2]) * ground * (1 - run));
    this.yawH = this.py.step(split(f[0], f[1], K.split[0]), dt) - bow * 0.45;
    this.yawC = this.cy.step(split(f[2], f[3], K.split[1]), dt) + bow * 0.55;
    // ---- from side to side: down where a foot steps, over the one that stands
    const steps = (F) => (!fresh && F.on === 'step' && !F.way ? F.up : 0), lifts = (F) => (!fresh && F.on === 'carried' ? F.up : 0);
    this.rollH = this.pr.step(K.sink[0] * (steps(f[1]) - steps(f[0])) * ground, dt);
    this.rollC = this.cr.step(K.sink[1] * (steps(f[3]) - steps(f[2])) * ground, dt);
    // (a claw: his weight on the other paw first, over the striking one as it lands)
    const b = feet._b, late = smooth((0.12 - b.t) / 0.12) || 0, drive = b.next?.part === 'claw' ? 1 - 1.4 * late : b.last?.part === 'claw' && b.since < 0.2 ? -0.4 : 1;
    const lone = (s.rear < 0.42 ? 1 : 0) * ground;
    this.shiftH = this.hx.step(K.over[0] * (steps(f[1]) - steps(f[0])) * ground, dt);
    this.shiftS = this.sx.step((K.over[1] * (steps(f[3]) - steps(f[2])) + K.over[2] * drive * (lifts(f[3]) - lifts(f[2]))) * lone, dt);
    // ---- the shoulder blades
    for (let k = 0; k < 2; k++) {
      const F = f[2 + k], M = f[3 - k], v = this._v.set(0, 0, 0);
      if (!fresh) {
        const [slide, most, up] = K.blade;
        v.z = clamp(slide * (F.P.z - J[2 + k].z - 0.5), -most, most);
        v.y = up * (F.on === 'carried' ? 0.7 * F.up : M.up - 0.5 * F.up) * ground;
      }
      this.blade[k].copy(this.slides[k].step(v.multiplyScalar(on), 18, 0.3, dt));
    }
    // ---- the breath
    const br = (d.rig._br || 0) * (1 - s.dead) * (1 - 0.6 * run), sw = s.swell, R = K.breath;
    this.ribs.set(1 + R[0] * br + R[3] * sw, 1 + R[1] * br + R[4] * sw, 1 + R[2] * br + R[5] * sw);
  }
}
