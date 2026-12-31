// THE RUN WITH A FOE LOCKED ON (`?lockRun=`, refine.js; ADR-hero-refine). The owner, 2026-12-26: "I particularly dislike how
// gcd runs while targeting a boss". Before, only his legs ran: the body, both arms and the sword stood in the hold above
// them, the hips never turned onto the way he went, and sideways or backing off he marched on the spot's own high knees.
// Now he runs with all of him, on the run the owner approved (the model's clip): his hips turn onto his way, the chest opens
// back toward the foe by a part of it (never a wrung trunk), and the head stays on the foe. Past `flip` he drops his hips
// the other way and back-pedals: the same run, back to front. The sword trails out of his stance; backing off it comes round
// his right side and points at the foe.
// Presentation only: nothing here moves him, and no hit reads it.
import * as THREE from 'three';
import { refined } from './refine.js';
import { DIM } from './heroDims.js';
import { stanceMode } from './refStance.js';

const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _k = new THREE.Vector3(), _e = new THREE.Vector3(), _m = new THREE.Matrix4(), _o = new THREE.Euler();
const _q = new THREE.Quaternion(), _qf = new THREE.Quaternion(), _qs = new THREE.Quaternion();
const RAD = Math.PI / 180, TAU = Math.PI * 2;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export const LOCK_RUN = {
  a: {
    flip: [128, 114, 0.07], // deg off his facing: past the first for `[2]` s he back-pedals, back under the second he runs
    hips: [0.96, 0.8], // [running, backing] the share of his way the hips turn onto ...
    chest: [0.68, 0.5], // ... and the chest
    look: 64, // deg: the most the head turns on the chest (his eyes do the rest)
    gaze: [0.85, 0.04], // the share of the trunk's lean and swing taken back out of the head; rad: how far down he looks
    slow: [0.5, 2.1, 0.3], // m/s: under the first he steps square to the foe, `[2]` of the turn; over the second all of it
    turn: [17, 14, 15, 0.6, 240], // rad/s: the hips' spring and the chest's a little behind it, the most either turns, rad between them; rad/s²: how fast a turn gathers way
    // the sword from behind him to before him: its spring out and home, rad/s, how far out it clears his hip, m; the spring
    // when a sprint or the lock let go takes it there
    round: [8.5, 7, 0.075, 14],
    calm: 0.55, // sideways: the share of the run's own shoulder swing taken out
    free: 0.9, // to his left the chest, open to the foe, would swing the free arm in over his own thigh: the share of that turn taken back out of it
    mix: 4.5, // 1/s: the fastest his step goes between the walk's and the run's
    sink: [-0.1, -0.13], // m [stepping, running]: his hips as low as he stands, or he bobs up as he sets off and as he stops
    lean: [0.2, 0.13], // rad [running, backing]: the chest over his way (the clip's own takes over from it)
    upright: [0.31, 0.22], // rad [running, backing]: the chest up out of the run's own lean, ready to strike
    shorten: 0.7, // backing off: the share of the run in his step
    tilt: [0.5, 0.17], // of the acceleration's lean, whole body, about his feet; the most, rad
    // the feet: the clip's cycle quickened to his real speed over the ground; the hips lowered (m) for the leg to reach, as
    // he pushes off, turns about or stops (upright on the clip's passing step he hopped 7 cm up), and in the walk, whose own
    // stands 10 cm up out of his stance; a sole
    // under `down` m that no longer swings on bears his weight, until it is over `up`; the most it is held, m; the least a foot
    // swinging through clears the floor by, m, and how quickly it is raised to it, 1/s
    feet: { quick: 1.12, low: 0.04, dip: 0.12, walk: 0.1, down: 0.03, up: 0.055, max: 0.17, home: 11, clear: 0.09, rise: 26 },
    // the arms, in the chest's own turn: hand, elbow, blade [az + his left, el] deg, roll
    run: { hand: [-0.13, -0.42, -0.2], elbow: [-0.42, -0.25, -0.9], blade: [-150, -13], roll: 40 },
    back: {
      hand: [-0.1, -0.33, 0.25], elbow: [-0.7, -0.55, -0.45], blade: [-9, 4], roll: 62,
      off: [0.1, -0.27, 0.2], offElbow: [0.8, -0.55, -0.35], fingers: [-0.35, 0.15, 0.92], palm: [-0.5, -0.8, 0.1],
    },
    // the stride in the sword: the hand fore and aft with the far leg and down on each step, the point a beat after it
    beat: { swing: 0.045, drop: 0.016, az: 3.5, el: 4, lag: 0.9 },
  },
};
// The second round: the owner found `a`'s sword arm and the angle of its blade awkward (2026-12-27). Trailed behind
// him the blade stuck out like a tail, straight out to his right as he ran sideways, and the arm that held it did not run. The
// legs, hips, trunk, head and free arm stay; the sword arm is the one they approved for the run with no foe locked on (its
// clip's, then motion/runCarry.js), turned with his chest: the blade ahead beside his right leg, the arm swinging as a
// runner's. Backing off it is held in closer and quieter, the point at the foe.
LOCK_RUN.b = {
  ...LOCK_RUN.a,
  // what he goes through between the stance and the carry, in the chest's own turn, as in `a`
  run: { hand: [-0.17, -0.45, -0.06], elbow: [-0.45, -0.3, -0.85], blade: [-14, -4] },
  back: { ...LOCK_RUN.a.back, hand: [-0.15, -0.4, 0.06], elbow: [-0.5, -0.5, -0.7], blade: [-6, 14] },
  // the carry with a foe locked on, deg, [middle, swing] each. The blade's `pitch`: near level, and it rocks a third of what it
  // does with no foe, where the point dips under his knee in every stride and is lost from the player's camera, behind and above
  // him. The upper arm's `swing` and the elbow's `fold`: a little closer, so the hilt goes less far back past his hip.
  // `left`: running to his left his sword arm is on the far side of him, and a level blade was behind his body for a quarter of
  // a second in every stride: the point is held `toward` the foe and `up`, over his shoulder from there; and as he leans that
  // shoulder comes over his hip, so the arm hangs that much further `out`. `back`: the same backing off, and the blade's `yaw`
  // `into`: 1/s, the pull of the spring that takes both arms off the hilt into the run, and back to it as he stops (it is half
  // a metre to his side; with the body they were there in a tenth of a second). `opens`: the share of their way there between
  // which the left hand lets go of the hilt, and comes back onto it
  carry: { into: [9, 8], opens: [0.06, 0.3], pitch: [-3, 8], swing: [32, 17], fold: [56, 25], left: { toward: 50, up: 25, out: 10 }, back: { swing: [22, 11], fold: [70, 13], pitch: [15, 7], yaw: -6 } },
};

// The third round: ahead and sideways are `b`'s, which the owner accepted. Backing off, his left arm was held out before him,
// folded and still, while the rest of him ran (it looked awkward to the owner, 2026-12-27): now it runs, on the clip's own
// swing as it does ahead, against the sword arm. `free`: how much of that swing backing off, about the arm's middle (all of it
// threw the elbow wide of the shorter step).
LOCK_RUN.c = {
  ...LOCK_RUN.b,
  back: { ...LOCK_RUN.b.back, free: 0.75 },
};
// The fifth round: `c`'s run. But as he set off and as he stopped the left arm still went by way of `b`'s: the elbow out, the
// forearm straight at whoever looks at him from the front, a stump with a fist on it. Now it `hangs` there, its elbow behind
// it, and the hand goes low across the front of him between his side and the hilt. `slack`: the swing goes out of that arm
// so much sooner than the run does (a power of what is left of it), or it lifted the forearm before the hand came across.
// `past`: how far round to backing off he is for it. Sideways he is half way there for a moment as he turns about, and that
// run stays the one they accepted.
LOCK_RUN.d = {
  ...LOCK_RUN.c,
  back: { ...LOCK_RUN.c.back, slack: 3, past: [0.6, 0.95], hangs: { off: [-0.02, -0.44, 0.06], offElbow: [0.3, -0.45, -0.85], fingers: [-0.25, -0.75, 0.6], palm: [-0.85, -0.2, -0.45] } },
};

// The sixth round: `d`'s run and its arm. But the hand on that arm kept pointing ahead of him while the forearm swung across to
// the hilt, so the wrist stood bent sideways, up to 49 degrees, until the grip had it. Running it is straight, and on the hilt
// it is: now it is all the way between them (`limp`: how much of the hand's own way of pointing is taken out of it), its palm
// to the hilt it goes to.
LOCK_RUN.e = {
  ...LOCK_RUN.d,
  back: { ...LOCK_RUN.d.back, limp: 1, hangs: { ...LOCK_RUN.d.back.hangs, palm: [-0.62, -0.38, -0.68] } },
};

const THROWN = new Set(['stagger', 'guardBreak', 'knockdown', 'dead', 'deadDown']); // a blow moves him, not his legs
const TURNED = ['rH', 'rP', 'lH', 'lP', 'swD', 'swF', 'rF', 'lF', 'rK', 'lK', 'lD', 'lN']; // the pose's channels in his body's axes

/** How far a blade's flat is rolled up off his side, deg: what refStance.js flatRolled was given for it. */
function rolled(p, P) {
  const x = p[P.swD], y = p[P.swD + 1], z = p[P.swD + 2], l = Math.hypot(x, z) || 1, sx = -z / l, sz = x / l;
  const ux = -y * sz, uy = sz * x - sx * z, uz = sx * y, n = Math.hypot(ux, uy, uz) || 1;
  const a = p[P.swF], b = p[P.swF + 1], c = p[P.swF + 2];
  return Math.atan2((a * ux + b * uy + c * uz) / n, a * sx + c * sz) / RAD;
}

/** One foot over the ground: how far it is held off the clip's own (ox, oz), what it was at its landing, its next lead. */
class Foot {
  last = new THREE.Matrix4();
  constructor() {
    this.clear();
  }
  clear() {
    this.on = this.seen = false;
    this.ox = this.oz = this.sx = this.sz = this.lead = this.lift = 0;
  }
}

export class LockRun {
  /** For the hero on the game's own model with the switch on, else null. */
  static for(rig) {
    const T = LOCK_RUN[refined('lockRun')];
    return T && rig?.loadout?.waist === 'tripo.coat' ? new LockRun(T) : null;
  }

  constructor(T) {
    this.T = T;
    this.feet = [new Foot(), new Foot()]; // right, left
    this.hung = [0, 0, 0]; // (a row of the arm that hangs, made up in pose())
    this.reset();
  }

  reset() {
    this.turned = 0;
    this.rest = [0, 0]; // the stance's own turn: hips, chest (pose() reads it off the stand)
    this.hips = this.hipsV = this.chest = this.chestV = 0;
    this.way = 1; // 1 running, -1 backing off
    this.held = 0;
    this.back = this.backV = 0; // the sword and the free hand before him: 0 running, 1 backing off
    this.arms = this.armsV = 0; // (`b`) his arms: 0 as he stands, both hands on the hilt, 1 running
    this.key = '';
    this.along = 1; // the cosine of his way off his hips
    this.clip = 1; // how much of the clip the legs can show: none while they cross over
    this.low = 0; // m: his hips lowered for the leg to reach
    this.full = 4.6; // m/s: how fast he means to go
    this.thrown = false; // a blow moves him, not his legs
  }

  /** How much of him runs this way: locked on, not in a sprint (its own run). */
  share(A) {
    if (stanceMode() !== 'lock') return 0;
    return smooth(0, 1, Math.min(1, Math.max(0, A.fightW || 0))) * (1 - Math.min(1, Math.max(0, A.sprintW || 0)));
  }

  /** He stands: his next step leaves from the stance's own turn. */
  stood(A, p, P) {
    this.hips = this.rest[0] = p[P.pelvY];
    this.chest = this.rest[1] = p[P.pelvY] + p[P.spY];
    this.hipsV = this.chestV = this.backV = 0;
    this.back = this.loose(A) ? 1 : 0;
    this.arms = this.armsV = 0;
  }

  /** Another run has the sword, in a carry before him: a sprint's, or the run's with no foe locked on. (`b` has it there.) */
  loose(A) {
    return !this.T.carry && (A.player?.state === 'sprint' || !A.player?.lockOn);
  }

  /** How far the sword has come round to where that carry may take it (motion/runCarry.js). */
  get round() {
    return this.T.carry ? 1 : smooth(0.45, 0.9, this.back);
  }

  /** (`b`) How much of his arms runs, 0..1, `w` of the run's clip on him: another move takes them with the rest of him. */
  armed(A, w) {
    return Math.min(1, Math.max(0, Math.min(this.arms, A.key === 'loco' ? 12 * w : w)));
  }

  /** (`d`) How much of him backs off for good, 0..1: his left arm hangs as it leaves the hilt and as it comes back to it. */
  get hangs() {
    const past = this.T.back.past;
    return past ? smooth(past[0], past[1], this.back) : 0;
  }

  /** (`e`) How much of its room from the sword his left hand keeps (motion/bodyClearance.js) as it goes from that run to the hilt or
   *  off it, `two` (0..1) of the way there: a straight hand reaches for the hilt, and was held off it until it jumped on. */
  clear(A, two) {
    if (!this.T.back.limp || A.key !== 'loco') return 1;
    return 1 - this.hangs * smooth(0.02, 0.1, this.arms) * smooth(0.02, 0.3, two);
  }

  /** (`b`) How far that carry is turned with his chest, rad: 0 with no foe locked on. */
  turn(A) {
    return this.T.carry ? this.chest * this.share(A) : 0;
  }

  /** A roll takes its way at once: the root under him turns in one tick, up to right about. His hips are on that way already,
   *  so the pose he leaves (`from`) and his own turns are carried round with it, and he goes into the roll from where he
   *  is drawn instead of being thrown off his line and back. */
  facing(A, from, P) {
    const y = A.player?.yaw ?? 0, a = wrap((this.yaw ?? y) - y);
    this.yaw = y;
    if (A.key !== 'roll' || !(Math.abs(a) > 0.3) || !(this.share(A) > 0.5)) return;
    const c = Math.cos(a), s = Math.sin(a);
    for (let n = 0; n < TURNED.length; n++) {
      const i = P[TURNED[n]], x = from[i], z = from[i + 2];
      from[i] = x * c + z * s;
      from[i + 2] = z * c - x * s;
    }
    from[P.pelvY] = wrap(from[P.pelvY] + a);
    from[P.rFy] = wrap(from[P.rFy] + a);
    from[P.lFy] = wrap(from[P.lFy] + a);
    const hips = wrap(this.hips + a);
    this.chest += hips - this.hips;
    this.hips = hips;
    this.turned = a; // (for the roll as it is drawn: motion/performance.js)
  }

  /** The turn that brings the free arm's swing back onto the way he runs. */
  get beside() {
    return this.T.free * Math.max(0, this.hips - this.chest);
  }

  /** Once a tick, after the gait's own drivers. */
  step(A, dt) {
    const T = this.T, sp = A.speed, off = Math.abs(A.mh) / RAD, thrown = THROWN.has(A.key), going = sp > 0.4 && (A.player?.intent?.len ?? 1) > 0.1 && !thrown;
    let hips = this.rest[0], chest = this.rest[1];
    this.thrown = thrown;
    if (going) {
      this.full = 4.6 * Math.max(0.3, Math.min(1, A.player?.intent?.len ?? 1));
      const over = this.way > 0 ? off > T.flip[0] : off < T.flip[1];
      this.held = over ? this.held + dt : 0;
      if (over && (this.held > T.flip[2] || A.moveW < 0.3)) (this.way = -this.way), (this.held = 0);
      const i = this.way > 0 ? 0 : 1, th = i ? wrap(A.mh - Math.PI) : A.mh, k = lerp(T.slow[2], 1, smooth(T.slow[0], T.slow[1], sp));
      hips = th * T.hips[i] * k;
      chest = th * T.chest[i] * k;
    } else if (!(A.moveW > 0.05)) this.way = 1;
    // (as numbers, not angles: from one side to the other he turns through the foe, never his back to him)
    const [a, b, most, apart, gain] = T.turn, up = gain * dt;
    // (a turn may stop short, but not set off at full speed: his head was thrown 7 cm aside in the tick he began to back off)
    const cap = (v, to) => Math.max(-most, Math.min(most, Math.max(Math.min(0, v) - up, Math.min(Math.max(0, v) + up, to))));
    this.hipsV = cap(this.hipsV, this.hipsV + (a * a * (hips - this.hips) - 2 * a * this.hipsV) * dt);
    this.hips += this.hipsV * dt;
    this.chestV = cap(this.chestV, this.chestV + (b * b * (chest - this.chest) - 2 * b * this.chestV) * dt);
    this.chest += this.chestV * dt;
    this.chest = Math.max(this.hips - apart, Math.min(this.hips + apart, this.chest));
    // (a sprint, or the lock let go, takes the sword before him in a carry of its own: it comes round for that too)
    const own = this.loose(A);
    // (`b`: he backs off straight out of the stance, and stops straight into it: by way of the run ahead the point dipped each time)
    const out = own || ((going || T.carry) && this.way < 0) ? 1 : 0, r = own ? T.round[3] : T.round[1 - out];
    if (T.carry && this.arms < 0.02) (this.back = out), (this.backV = 0);
    this.backV += (r * r * (out - this.back) - 2 * r * this.backV) * dt;
    this.back += this.backV * dt;
    if (T.carry) {
      // (out of another move a way of their own takes his arms, anim.js armsIn, cleanIn: they are where they are going at once. By the
      // stick, not his speed: a heavy ends at a stand, and with the stick held his arms set off for the stance, then for the
      // run: the blade rolled 108 deg one way in four ticks and 100 back)
      const run = A.key === 'loco' && !thrown && (A.player?.intent?.len ?? 1) > 0.1 ? 1 : 0, c = T.carry.into[1 - run];
      if (A.key !== this.key && (A.armsIn || A.cleanIn)) (this.arms = run), (this.armsV = 0);
      this.armsV += (c * c * (run - this.arms) - 2 * c * this.armsV) * dt;
      this.arms += this.armsV * dt;
      this.key = A.key;
    }
    if (!Number.isFinite(this.hips + this.chest + this.back + this.arms + this.hipsV + this.chestV + this.backV + this.armsV)) this.reset();
    if (!thrown) this.along = Math.cos(A.mh - this.hips);
    const show = smooth(0.3, 0.75, Math.abs(this.along));
    this.clip += Math.max(-9 * dt, Math.min(9 * dt, show - this.clip));
  }

  /** THE FEET ON THE GROUND: after the clip has posed him (its matrices current), each foot is held where it came down for as
   *  long as it bears his weight: the point of the sole that touches does not slide, so he rolls over it from heel to toe
   *  (backing off, from toe to heel). In the air the foot is carried ahead by half of what it will be held back, and kept
   *  clear of the floor. `solve` is the animator's two-bone solver, `run` how much of the run (over the walk) is in his step.
   *  Allocates nothing. */
  plant(r, soles, dt, w, solve, run = 1) {
    const F = this.T.feet, root = r.root, e0 = root.matrixWorld.elements, X = e0[12], g = e0[13], Z = e0[14], live = w > 0.02 && dt > 0;
    this.holds = live && w > 0.5; // (the feet's own word for the drawn legs, motion/limbs.js Leg.support)
    const vx = live && this.moved ? (X - this.atX) / dt : 0, vz = live && this.moved ? (Z - this.atZ) / dt : 0, sp = Math.hypot(vx, vz);
    this.atX = X;
    this.atZ = Z;
    this.moved = live;
    if (!live) {
      for (let i = 0; i < 2; i++) this.feet[i].clear();
      this.low = 0;
      return;
    }
    const ux = sp > 0.3 ? vx / sp : 0, uz = sp > 0.3 ? vz / sp : 0;
    // (run into his foe he stands still in a tick; his hips do not come up in one)
    const down = Math.max(F.walk * (1 - run), lerp(F.dip, F.low * smooth(1.5, 3.5, sp), smooth(0.3, 0.95, sp / this.full)));
    this.low += (down - this.low) * (1 - Math.exp(-F.home * dt));
    const low = this.low * w;
    r.body.position.y -= low / (root.scale.y || 1);
    r.body.updateMatrixWorld(true);
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i], leg = r.legs[i ? 'L' : 'R'], sole = soles?.[i];
      // the clip's own foot, before the hips came down, and the lowest point of its sole
      _m.copy(leg.foot.matrixWorld);
      _m.elements[13] += low;
      let y = Infinity;
      if (sole) for (let j = 0; j < sole.length; j += 3) if (_p.set(sole[j], sole[j + 1], sole[j + 2]).applyMatrix4(_m).y < y) (y = _p.y), _s.copy(_p), _k.set(sole[j], sole[j + 1], sole[j + 2]);
      if (!(y < Infinity)) continue;
      const high = y - g;
      // how far that point went over the ground since the last tick, and how fast along his way
      let dx = 0, dz = 0;
      if (f.seen) _k.applyMatrix4(f.last), (dx = _s.x - _k.x), (dz = _s.z - _k.z);
      f.last.copy(_m);
      const over = (dx * ux + dz * uz) / dt;
      const on = f.seen && sp > 0.6 && (f.on ? high < F.up && over < 0.8 * sp : high < F.down && over < 0.55 * sp);
      f.seen = true;
      if (on) {
        if (!f.on) (f.sx = f.ox), (f.sz = f.oz);
        f.ox -= dx;
        f.oz -= dz;
        const n = Math.hypot(f.ox, f.oz);
        if (n > F.max) (f.ox *= F.max / n), (f.oz *= F.max / n);
      } else {
        if (f.on) f.lead = Math.max(0, Math.min(0.55 * F.max, -0.5 * ((f.ox - f.sx) * ux + (f.oz - f.sz) * uz))); // (half of what the ground held it back)
        const c = 1 - Math.exp(-F.home * dt);
        f.ox += (ux * f.lead - f.ox) * c;
        f.oz += (uz * f.lead - f.oz) * c;
      }
      f.on = on;
      // (the faster it swings through, the clearer of the floor)
      const clear = on ? 0 : Math.max(0, F.clear * smooth(1, 1.9, over / Math.max(sp, 0.6)) - Math.max(0, high));
      f.lift += (clear - f.lift) * (1 - Math.exp(-F.rise * dt));
      leg.foot.getWorldQuaternion(_qf);
      _p.set(_m.elements[12] + f.ox * w, _m.elements[13] + f.lift * w, _m.elements[14] + f.oz * w);
      r.pelvis.worldToLocal(_p);
      _k.setFromMatrixPosition(leg.shin.matrixWorld);
      r.pelvis.worldToLocal(_k).sub(leg.thigh.position);
      const bend = solve(leg.thigh.position, _p, _k, DIM.thigh, DIM.shin, -1, _q, _e);
      if (!Number.isFinite(bend) || !Number.isFinite(_q.w)) continue;
      leg.thigh.quaternion.copy(_q);
      leg.shin.rotation.set(bend, 0, 0);
      leg.thigh.updateMatrixWorld(true);
      leg.shin.getWorldQuaternion(_qs).invert();
      leg.foot.quaternion.copy(_qs.multiply(_qf));
      leg.foot.updateMatrixWorld(true);
    }
  }

  /** The head on the foe over a chest turned `chest`, rad. */
  look() {
    const m = this.T.look * RAD;
    return Math.max(-m, Math.min(m, -this.chest));
  }

  /** HIS EYES ON THE FOE: the head stands up over a trunk that leans and swings under it. (Turned on the leaning chest alone
   *  it lay over on his shoulder in a run to the side, 47 deg off the upright, and looked 38 deg past the foe.) */
  gaze(r, w) {
    _q.copy(r.body.quaternion).multiply(r.pelvis.quaternion).multiply(r.spine.quaternion).multiply(r.chest.quaternion);
    _qf.copy(_q).multiply(r.head.quaternion);
    _qf.slerp(_qs.setFromEuler(_o.set(this.T.gaze[1], this.chest + this.look(), 0, 'YXZ')), this.T.gaze[0] * w);
    r.head.quaternion.copy(_q.invert().multiply(_qf)).normalize();
  }

  /** The channels: p the run as it is unlocked, S the stand he leaves (overwritten with the locked run). */
  pose(p, S, P, A, w, ws, k, legs, flatRolled) {
    const T = this.T, ph = A.phase, G = A.gait, H = this.hips, C = this.chest, b = Math.min(1, Math.max(0, this.back));
    const wf = T.carry ? this.armed(A, w) : w; // the free arm
    if (T.carry) ws = wf;
    this.rest[0] = S[P.pelvY];
    this.rest[1] = S[P.pelvY] + S[P.spY];
    const runK = smooth(1.7, 4.2, A.speedS), cs = Math.cos(TAU * ph), st = Math.cos(TAU * 2 * (ph - G.beta * 0.5));
    const sL = Math.cos(TAU * (ph - G.beta * 0.5)), swing = lerp(0.12, 0.2, runK) * cs * this.along;
    // the legs stand either side of his hips' line, not of his facing's
    const c = Math.cos(H), s = Math.sin(H), side = lerp(0.11, 0.075, runK) * w * k;
    p[P.lF] += side * (c - 1);
    p[P.lF + 2] -= side * s;
    p[P.rF] -= side * (c - 1);
    p[P.rF + 2] += side * s;
    p[P.lFy] += H * w * k;
    p[P.rFy] += H * w * k;
    for (let i = P.rK, out = -0.12, n = 0; n < 2; n++, i = P.lK, out = 0.12) {
      p[i] += (s + out * c - p[i]) * w * k;
      p[i + 2] += (c - out * s - p[i + 2]) * w * k;
    }
    const to = (i, v, q) => (S[i] += (v - S[i]) * q);
    const lean = lerp(T.lean[0], T.lean[1], b) * runK;
    to(P.bodyX, 0.022 * sL * (1 - runK) * c, w);
    to(P.bodyY, lerp(T.sink[0], T.sink[1], runK) + lerp(0.012, -0.032, runK) * st - 0.03 * Math.abs(A.leanF), w);
    to(P.bodyZ, 0, w);
    to(P.yaw, p[P.yaw], 1);
    to(P.pitch, p[P.pitch], 1);
    to(P.roll, 0, w);
    to(P.pelvX, 0.05 * runK, w);
    S[P.pelvY] = H - swing * w; // (the springs bring the stance's own turn home at a stop, not the fade)
    to(P.pelvZ, 0.05 * sL * (1 - 0.5 * runK), w);
    to(P.spX, 0.04 + lean + A.leanF * 0.5, w);
    S[P.spY] = C - H + swing * 1.2 * w;
    to(P.spZ, -A.leanS * 0.5, w);
    to(P.hdX, 0.05 - 0.8 * (0.04 + lean + 0.05 * runK) - 0.02 * st * runK, w);
    to(P.hdY, this.look() - 0.2 * swing, Math.min(1, w + smooth(0, 0.4, Math.abs(C - this.rest[1]))));
    to(P.hdZ, 0, w);
    // the sword arm, turned with the chest; the point a beat behind the hand
    const R = T.run, B = T.back, J = T.beat, e = b, cC = Math.cos(C), sC = Math.sin(C);
    const vec = (i, u, v, q, dy = 0, dz = 0, at = 0) => { // (`at`: where in u the row starts)
      const x = lerp(u[at], v[0], e), y = lerp(u[at + 1], v[1], e) + dy, z = lerp(u[at + 2], v[2], e) + dz;
      to(i, x * cC + z * sC, q);
      to(i + 1, y, q);
      to(i + 2, z * cC - x * sC, q);
    };
    const arm = J.swing * cs * lerp(1, -0.6, e), late = Math.cos(TAU * ph - J.lag), late2 = Math.cos(TAU * 2 * (ph - G.beta * 0.5) - J.lag);
    vec(P.rH, R.hand, B.hand, ws, -J.drop * st * runK, arm * runK);
    // (the hilt goes round his hip, not through it)
    S[P.rH] -= T.round[2] * (1 - smooth(0.06, 0.2, Math.abs(S[P.rH + 2] - 0.03)));
    vec(P.rP, R.elbow, B.elbow, ws);
    // (`b`: the edge stays as the stance holds it. Rolled to a row's own it flipped 40 deg in a tick at either end of a run)
    const flat = T.carry ? rolled(S, P) : lerp(R.roll, B.roll, e);
    let az0 = Math.atan2(S[P.swD], S[P.swD + 2]) / RAD;
    if (az0 > 90) az0 -= 360; // (always by his right side or behind him, never through his front)
    const el0 = Math.asin(Math.max(-1, Math.min(1, S[P.swD + 1]))) / RAD;
    const az = lerp(az0, C / RAD + lerp(R.blade[0], B.blade[0], e) + J.az * late * runK, ws) * RAD;
    const el = lerp(el0, lerp(R.blade[1], B.blade[1], e) + J.el * late2 * runK - 9 * A.leanF, ws) * RAD;
    S[P.swD] = Math.cos(el) * Math.sin(az);
    S[P.swD + 1] = Math.sin(el);
    S[P.swD + 2] = Math.cos(el) * Math.cos(az);
    flatRolled(S, P, flat);
    // the free arm: the run's own swing, held up before him as he backs off (`d`: hanging, from there to the hilt)
    const hung = this.hangs, row = (name) => {
      const was = B[name];
      if (!(hung > 0)) return was;
      for (let i = 0; i < 3; i++) this.hung[i] = lerp(was[i], B.hangs[name][i], hung);
      return this.hung;
    };
    vec(P.lH, p, row('off'), wf, 0.012 * st * e, 0, P.lH);
    vec(P.lP, p, row('offElbow'), wf, 0, 0, P.lP);
    vec(P.lD, p, row('fingers'), wf, 0, 0, P.lD);
    vec(P.lN, p, row('palm'), wf, 0, 0, P.lN);
    if (B.limp) for (let i = 0; i < 3; i++) S[P.lD + i] *= 1 - B.limp * hung;
    to(P.hs, 0, w);
    to(P.lk, 0, w);
    to(P.twoHand, 0, T.carry ? smooth(T.carry.opens[0], T.carry.opens[1], wf) : Math.min(1, w * 3));
    to(P.offAt, 0, w);
    for (let i = 0; i < p.length; i++) if (!legs.has(i)) p[i] += (S[i] - p[i]) * k;
  }
}
