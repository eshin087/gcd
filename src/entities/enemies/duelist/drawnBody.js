import * as THREE from 'three';
import { BossBody } from './bossBody.js';
import { DrawnAnimator } from './drawnAnim.js';
import { DrawnClock } from './drawnClock.js';
import { copyState } from './copyState.js';
import { anatomy } from './anatomy.js';

// THE DRAWN BODY (`?anatomy=`, anatomy.js; ADR-boss-anatomy): a second animator on a duelist's own skeleton, for the eye only.
//
// A duelist's pose is read by the fight: his hurt spheres are his joints, his shots leave his hands, a parried thrust turns
// him by where its blade lies, and every effect that draws a random number does so by where his limbs are. So a better pose
// was a different fight. Here the two are apart:
//
//   A  the animator he has always had (d.anim), with his body layer and his hit reaction. It is posed every step exactly as
//      before, and everything the fight reads is read off it. With the switch on it is never drawn.
//   B  this one: the same clips at the same moment, or their `drawn` twins (realise.js), on a better solver, a better walk,
//      with its own body layer, foot planner and joins. It is on the rig whenever the world is drawn.
//
// One rig, two sets of joints. The step's order (main.js):
//
//   stepBegin   B off, A on (off): the hero's step, the flow's and the Lab's find the body the fight knows
//   update      the brain, A posed (_animate), its gameplay points; then B on (put): the trails, the fire on his blade, his
//               materials and the CONTACT read the body that is drawn
//   stepEnd     a step in which he did not live (a full freeze): the B of the last one put on as it was (wear)
//
// Only the joints a pose writes change hands (`nodes`), so what a look sets on any other part of him stays. A headless suite
// never calls stepBegin: no B is made, and it plays the fight's body alone.
//
// A kit's own parts of the pose, all hooks on Duelist: _fromPose (what the fight takes off it), _poseParts (between the animator
// and the layers: a scabbard, an off-hand blade), _poseLate / _poseUndo (after his drawn points: guns), _poseLook (what his look
// turns after the pose, for A), _drawnNodes, _drawnKit (what B needs of its own).

/** The numbers a duelist hands his animator every frame: B is given the same (duelist._animate and the kits). */
const OPTS = ['armSoft', 'legSoft', 'kickStretch', 'gripMax', 'gripRate', 'elbowAhead', 'neckMax', 'kneeRate'];
/** What he keeps of the pose he was last drawn in: B's while B is on him. */
const VECS = ['_tip', '_tipPrev', '_hilt', '_hiltPrev', '_hand', '_handL', '_offTip', '_offTipPrev', '_offHilt', '_offHiltPrev', '_backTip', '_backTipPrev', '_backHilt', '_backHiltPrev', '_mouth', '_hiltDir'];
const VALS = ['_tipOk', '_ptsOk', '_part', '_partPrev'];
/** The cloth: one, B's to move; the looks read it on A (a coat's flare, a strip that snaps). */
const CLOTH = ['coatState', 'coatSide', 'stripState', 'streamState', 'clothRoot', 'clothVel', 'coatPrev', 'coatVel', 'hairState'];
/** Not the animator's state: what it stands on. */
const NOT = new Set(['rig', 'player', 'poses', 'def', 'atkDef', 'atkAnim', 'proxies', 'joins', 'joinsSet', 'onFootstep', '_tcRig', 'tripoClip', 'tripoGrip', 'tripoFeet', '_visDt', '_tripo', ...CLOTH]);

const fin = (v, d = 0) => (Number.isFinite(v) ? v : d), NONE = Object.freeze([]);

export class DrawnBody {
  constructor(d) {
    this.d = d;
    this.on = false; // B is on the rig
    this.owed = 0; // s that A has lived and B has not
    this.due = false; // A has been posed and B has not
    this.shown = 0; // the clip time B was last posed at (s; the tests)
    this.clock = null; // … his own (the piece `contact`: drawnClock.js)
    this.undo = []; // what puts A back as it was (dispose)
    this.nodes = [];
    this.byNode = new Map();
    this.kids = -1;
    // (A's layers off his joints: B starts from the plain pose; they are on again with his next one)
    d._poseUndo();
    d.hitReact.restore();
    d.bossBody.restore();
    this._list();
    this.vecs = VECS.filter((n) => d[n]?.isVector3);
    this.vals = VALS.filter((n) => n in d);
    this.pts = { a: new Float64Array(this.vecs.length * 3), b: new Float64Array(this.vecs.length * 3), va: [], vb: [] };
    this.turn = { a: fin(d.object3d.rotation.y), b: fin(d.object3d.rotation.y) };
    this.high = { a: fin(d.position.y), b: fin(d.position.y) };
    this.rise = { by: null, was: fin(d.position.y), gap: 0, y: 0 }; // (_rise)
    this._keep('a');

    // ---- B: his pilot (A's, with what a pose layer writes on it apart), its animator, its layers
    // (his heading as it is drawn: drawnClock.js)
    const off = () => this.clock?.yaw ?? 0;
    const A = (this.A = d.anim), his = d.pilot, pilot = (this.pilot = Object.create(his, { yaw: { get: () => his.yaw + off() } }));
    pilot.atk = { def: null };
    pilot.turnLag = pilot.hipShift = 0;
    pilot.stride = pilot.swing = null;
    pilot.stateT = pilot.animT = fin(d.pilot.animT);
    const B = (this.B = new DrawnAnimator(d.rig, pilot, d.kit.poses, {
      liftEase: A.liftEase, liftFromStep: A.liftFromStep, feetRelease: A.feetRelease, freeWrist: A.freeWrist, armSoft: A.armSoft, legSoft: A.legSoft, kitId: d.kit.id,
    }));
    // (a guard and a walk of the drawn body's own: kit.drawnPoses, twin.js)
    this.sets = [B.poses, d.kit.drawnPoses ? { ...B.poses, ...d.kit.drawnPoses } : B.poses];
    const drawn = (this.clipOf = (c) => (c?.drawn && anatomy().poses ? c.drawn : c)), seen = { act: null, as: null };
    const brain = Object.create(d.brain, {
      clip: { get: () => drawn(d.brain.clip) },
      // (a move whose keys B has its own of: the same act, that clip)
      act: {
        get: () => {
          const a = d.brain.act;
          if (!a || drawn(a.clip) === a.clip) return a;
          if (seen.act !== a) (seen.act = a), (seen.as = Object.create(a, { clip: { get: () => drawn(a.clip) } }));
          return seen.as;
        },
      },
    });
    const react = (this.react = Object.create(d.hitReact));
    Object.assign(react, { turned: false, live: false, _legs: null });
    react._save = structuredSave(d.hitReact._save);
    react._went = react._went.map((W) => ({ w: 0, v: W.v.clone() }));
    this.view = Object.create(d, { yaw: { get: () => d.yaw + off() }, anim: { value: B, writable: true }, pilot: { value: pilot }, brain: { value: brain }, hitReact: { value: react } });
    react.d = B.host = this.view;
    const body = (this.body = new BossBody(this.view));
    body.mirrors = (b) => B.footwork.mirrorOf(b);
    Object.defineProperty(this.view, 'bossBody', { value: body });
    this.bodyA = d.bossBody;
    this.reactA = d.hitReact;

    // ---- as A stands now
    B.pieces = anatomy();
    B.joinsOwn(A.joinsSet);
    copyState(B, A, NOT);
    if (A.joins && B.joins) copyState(B.joins, A.joins);
    for (const k of CLOTH) B[k] = A[k];
    /** What a kit swaps while B is on the rig: { field: B's }. */
    this.kit = d._drawnKit?.(this) ?? {};
    this._follow();
    this._keep('b');
    this._wear('a');
    d.object3d.updateMatrixWorld(true);
  }

  /** The joints the pose passes write (A's or B's): the skeleton, what hangs in body space, what the kit adds. */
  _list() {
    const d = this.d, r = d.rig;
    const add = (o) => {
      if (!o?.isObject3D || this.byNode.has(o)) return;
      const n = { o, a: new Float64Array(10), b: new Float64Array(10), carried: o.parent === r.body && o !== r.pelvis };
      this.byNode.set(o, n);
      this.nodes.push(n);
      read(n.a, o);
      read(n.b, o);
    };
    for (const k of ['body', 'pelvis', 'spine', 'chest', 'head', 'pauldron', 'sword', 'blade']) add(r[k]);
    for (const k of ['R', 'L']) {
      const a = r.arms[k], g = r.legs[k];
      for (const j of [a.upper, a.fore, a.wrist, a.point, g.thigh, g.shin, g.foot]) add(j);
    }
    for (const F of r.follows ?? []) add(F.joint);
    for (const c of r.body.children) add(c);
    d._drawnNodes?.(add);
    this.kids = r.body.children.length;
  }

  /** What is done to A is done to B: a clip started, a reset, a jump; the step a blow asks of his feet; a blade stopped. */
  _follow() {
    const { A, B, body, bodyA, reactA } = this;
    // (a blow that lands: drawnReact.js reads it as the fight's reaction did)
    const hit = reactA.hit;
    reactA.hit = (o) => {
      const r = hit.call(reactA, o);
      if (r !== false && B.pieces?.react) B.reacts.hit(o, reactA.last);
      return r;
    };
    this.undo.push(() => delete reactA.hit);
    for (const k of ['play', 'reset', 'teleported']) {
      const own = Object.prototype.hasOwnProperty.call(A, k) ? A[k] : null, was = A[k];
      A[k] = (...a) => {
        const r = was.apply(A, a);
        if (k === 'play' && this.clock) {
          a[1] = this.clock.comesOn(a[1]);
          this.clock.cut();
        }
        B[k](...a);
        return r;
      };
      this.undo.push(() => (own ? (A[k] = own) : delete A[k]));
    }
    // (its reset poses the rig, as A's does; A's is the one that stays on)
    const reset = B.reset;
    B.reset = () => {
      this.off();
      this._keep('a');
      reset.call(B);
      B.reacts.reset();
      this.react.turned = this.react.live = false;
      body.turned = false;
      body._rest();
      this.pilot.stride = null;
      this._keep('b');
      this._wear('a');
    };
    const step = bodyA.step, down = [null, null];
    bodyA.step = (...a) => {
      step.apply(bodyA, a);
      body.step(...a);
      // (a foot that was told to land with a blow stays down until that is over: told no more once it stood, and its clip having it a
      // hand's breadth up, it was let go in one frame and set down in the next, all through the freeze)
      for (let i = 0; i < 2 && this.clock && this.pilot.stride; i++) {
        const T = this.pilot.stride[i];
        if (T.land > 0) down[i] = a[0];
        else if (T.hold && down[i] === a[0] && B.feet[i].lock) T.down = true;
      }
    };
    this.undo.push(() => delete bodyA.step);
    // (what his blow met, and where a guard stopped it: drawnClock.js)
    const d = this.d, brain = d.brain, strike = d.strikeContact, back = brain.setBack;
    d.strikeContact = (meet, heavy, bite) => {
      this.clock?.struck(bite !== null && bite !== undefined);
      return strike.call(d, meet, heavy, bite);
    };
    brain.setBack = (off, rebound) => {
      this.clock?.turn(off);
      back.call(brain, off, rebound);
    };
    this.undo.push(() => (delete d.strikeContact, delete brain.setBack));
  }

  // ---------------------------------------------------------------- whose joints are on the rig
  _keep(k) {
    for (const n of this.nodes) read(n[k], n.o);
    const d = this.d, P = this.pts[k], V = this.pts['v' + k];
    for (let i = 0; i < this.vecs.length; i++) {
      const v = d[this.vecs[i]], o = i * 3;
      P[o] = v.x;
      P[o + 1] = v.y;
      P[o + 2] = v.z;
    }
    for (let i = 0; i < this.vals.length; i++) V[i] = d[this.vals[i]];
    this.turn[k] = d.object3d.rotation.y;
    this.high[k] = d.position.y;
  }

  _wear(k) {
    for (const n of this.nodes) write(n[k], n.o, n.carried);
    const d = this.d, P = this.pts[k], V = this.pts['v' + k];
    for (let i = 0; i < this.vecs.length; i++) d[this.vecs[i]].set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
    for (let i = 0; i < this.vals.length; i++) d[this.vals[i]] = V[i];
    d.object3d.rotation.y = this.turn[k];
    d.position.y = this.high[k];
  }

  /** What the kit keeps by body (Xin Yi's guns, a scabbard's direction): one's for the other's. */
  _swapKit() {
    const d = this.d, K = this.kit;
    for (const k in K) {
      const v = d[k];
      d[k] = K[k];
      K[k] = v;
    }
  }

  /** B off, A on as it was left. */
  off() {
    if (!this.on) return;
    this.on = false;
    this._keep('b'); // (what his look has turned since, too: B's to find where it left it)
    this._swapKit();
    this._wear('a');
    this.d.object3d.updateMatrixWorld(true);
  }

  /** B on as it was: a step in which he did not live. */
  wear() {
    if (this.on) return;
    this._keep('a');
    this._swapKit();
    this._wear('b');
    this.on = true;
    this.d.object3d.updateMatrixWorld(true);
  }

  /** A is about to live `dt` s more: B off, and owing it. */
  owe(dt) {
    this.off();
    this.owed += dt;
    this.due = true;
  }

  /** A has just been posed: B lives the same time and goes on. `look`: s his look lives this frame (his update's). */
  put(look = 0) {
    if (this.on) return;
    const d = this.d, dt = this.owed;
    this.owed = 0;
    this.due = false;
    if (look > 0) d._poseLook(look);
    this._keep('a');
    if (d.rig.body.children.length !== this.kids) this._list();
    this._swapKit();
    this._wear('b');
    this.on = true;
    d.anim = this.B;
    d.pilot = this.pilot;
    d.bossBody = this.body;
    d.hitReact = this.react;
    try {
      this._pose(dt);
    } catch (e) {
      // (never a frame without him: what he was drawn in last stays on, and it is said once)
      if (!this.warned) console.warn('the drawn body', e);
      this.warned = true;
    } finally {
      d.anim = this.A;
      d.pilot = Object.getPrototypeOf(this.pilot);
      d.bossBody = this.bodyA;
      d.hitReact = this.reactA;
      d.lean.on = true;
    }
  }

  /** A was posed outside his own update (a guard's first frame, in the hero's step; a reset): B lives that too, and comes off
   *  again: the step is not over. */
  live() {
    if (this.on || !this.due) return;
    this.put();
    this.off();
  }

  /** How high he is drawn (m): as his clip's own keys say (`up`, twin.js), else where the fight has him, but for what a blow that
   *  lifted him leaves over: the brain reads its lift a last time a step short of its end, and he hung up to 10 cm over the floor
   *  until something else lifted him. From the one to the other in about a tenth of a second. */
  _rise(clip, dt) {
    const d = this.d, R = this.rise, y = fin(this.high.a), act = d.mode === 'act' ? d.brain.act : null, own = (this.B.pieces.poses && clip?.up) || null;
    let to = y;
    if (own) to = along(own, this.shown);
    else if (act && this.B.pieces.legs && y > 0 && y < 0.15 && y === R.y) {
      let L = null;
      for (const b of act.beats) if (b.def.lift && act.t >= b.start) L = b;
      if (L && act.t >= L.end && !(L.def.lift[L.def.lift.length - 1][1] > 0)) to = 0;
    }
    R.y = y;
    if (R.by !== own) {
      R.gap = R.was - to;
      R.by = own;
    }
    R.gap = Math.abs(R.gap) > 1e-3 ? R.gap * Math.exp(-14 * dt) : 0;
    return (R.was = Math.max(0, to + R.gap));
  }

  /** … at another moment of the clip (drawnClock.js). */
  riseAt(up, t) {
    return along(up, t);
  }

  /** The pace he is drawn at is the one he goes at: a dash leaves its own on him all through the recovery (100 m/s, after one that is
   *  over in a frame), and he came out of the move running on the spot. */
  _pace(dt) {
    const at = this.d.position, B = this.B, pl = this.pilot, was = Object.getPrototypeOf(pl).groundVel;
    const stands = B.pieces.walk && Math.hypot(at.x - this.px, at.z - this.pz) < 0.25 * dt;
    this.px = at.x;
    this.pz = at.z;
    pl.groundVel = stands ? STILL : was;
    if (!stands) return;
    B.speedS = Math.min(B.speedS, 6);
    B.speedSV = Math.min(B.speedSV, 0);
  }

  /** One of his pose's points (`_hilt`, `_hand` ...) where the fight has it, while this body is on him; null: it is not, he has it
   *  himself. For what is worked out after his pose and is the fight's all the same: a thrown blade on its way home. */
  at(name) {
    const i = this.on ? this.vecs.indexOf(name) : -1;
    return i < 0 ? null : AT.set(this.pts.a[i * 3], this.pts.a[i * 3 + 1], this.pts.a[i * 3 + 2]);
  }

  /** Where the blow that lands in this step is drawn to meet the hero (into `out`), or null: its hurt is put there (player.js). */
  touch(out) {
    return this.clock?.touch(out) ?? null;
  }

  /** duelist._animate once more, for the eye: one pose, at the moment that is shown. */
  _pose(dt) {
    const d = this.d, { A, B, body, react, pilot } = this, b = d.brain;
    d._poseUndo();
    react.restore();
    body.restore();
    d.object3d.rotation.y = d.yaw;
    pilot.atk.def = this.clipOf(b.clip);
    for (const k of OPTS) B[k] = A[k];
    this._blow(anatomy().react);
    B.pieces = anatomy();
    B.poses = this.sets[B.pieces.poses ? 1 : 0];
    // the moment of the clip: B's own clock (a blow is drawn once), else the one the fight's body is posed at
    const held = b.pin.pin && b.pin.show !== 0;
    if (!B.pieces.contact) this.clock = this.view.drawnClock = null;
    else if (!this.clock) this.clock = this.view.drawnClock = new DrawnClock(this);
    this.shown = pilot.stateT = pilot.animT = this.clock ? this.clock.step(dt) : Math.max(0, b.clipT - b.back.off - (held ? b.pin.show : 0));
    if (this.clock) d.object3d.rotation.y += this.clock.yaw;
    d.position.y = this._rise(pilot.atk.def, dt);
    this._pace(dt);
    d.lean.on = false;
    body.before(dt);
    B.update(dt, true, d.game?.visualStep !== false, dt);
    d._poseParts(dt);
    body.apply(dt);
    // (the slots are the reaction's own, their clock run by A's)
    react.live = this.reactA.live;
    react.legsGo = !!B.pieces.legs;
    if (!react.reaching) for (const W of react._went) W.w = 0;
    react.apply(0);
    B.finish(dt);
    B.hang(dt, d.game?.visualStep !== false);
    d.lean.on = true;
    d.object3d.updateMatrixWorld(true);
    d._drawnPoints();
    d._poseLate(dt);
  }

  /** A blow goes through him by its own wave (`react`: drawnReact.js) instead of the jolt of all of him at once; a reaction the
   *  owner chose stays as it is, and so does his reach into a blow. */
  _blow(on) {
    const { react, pilot } = this, R = this.B.reacts, waves = !!on && !R.kept;
    if (!on && (R.on || R.live)) R.reset();
    if (waves === this.waves) return;
    this.waves = waves;
    if (waves) (pilot.recoil = 0), (react.slots = NONE);
    else delete pilot.recoil, delete react.slots;
  }

  /** The switch is off: A alone again, everything on it as it was. */
  dispose() {
    this.off();
    for (const f of this.undo) f();
    const A = this.A;
    this.B.cloth?.dispose();
    A._visDt = 0;
    A.coatInit = A.hairInit = A.streamInit = false; // (its cloth takes over from where B's hangs, at rest)
  }
}

/** [[t, v], ...] at t, straight from one to the next. */
function along(K, t) {
  let i = 0;
  while (i < K.length && K[i][0] < t) i++;
  if (i === 0 || i === K.length) return K[Math.min(i, K.length - 1)][1];
  const [t0, v0] = K[i - 1], [t1, v1] = K[i];
  return v0 + ((v1 - v0) * (t - t0)) / Math.max(1e-6, t1 - t0);
}

const STILL = Object.freeze({ x: 0, z: 0 }), AT = new THREE.Vector3();
function read(s, o) {
  const p = o.position, q = o.quaternion, k = o.scale;
  s[0] = p.x;
  s[1] = p.y;
  s[2] = p.z;
  s[3] = q.x;
  s[4] = q.y;
  s[5] = q.z;
  s[6] = q.w;
  s[7] = k.x;
  s[8] = k.y;
  s[9] = k.z;
}

function write(s, o, carried) {
  o.position.set(s[0], s[1], s[2]);
  o.quaternion.set(s[3], s[4], s[5], s[6]);
  // (what the hit reaction carries comes back out of a matrix, its size a rounding off: put right; a size someone else has
  // set since stays)
  const k = o.scale;
  if (carried && Math.abs(k.x - s[7]) + Math.abs(k.y - s[8]) + Math.abs(k.z - s[9]) < 1e-9) k.set(s[7], s[8], s[9]);
}

/** The reaction's saved joints (react.js _save), empty, of the same make. */
function structuredSave(S) {
  const like = (v) => {
    if (Array.isArray(v)) return v.map(like);
    if (v?.clone) return v.clone();
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, like(x)]));
    return v;
  };
  const o = like(S);
  if (o.kids) o.kids = [];
  if (o.kidSave) o.kidSave = [];
  return o;
}
