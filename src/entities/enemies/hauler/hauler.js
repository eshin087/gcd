import * as THREE from 'three';
import { batchRigid } from '../../../render/rigidBatch.js';
import { markCaster } from '../../../render/pipeline.js';
import { finish, wheelParts, createHaulerMaterials } from './parts.js';
import { buildBody, WHEEL_R, bodyOf, foldBodyOf, sheetArmour, modelArmour } from './body.js';
import { TripoBody, TRIPO_TUNE, TRIPO_FIX } from './tripo.js';
import { HAULER_FINE } from './tuning.js';
import { attachPlain } from './tripoPlain.js';
import { lookOf } from '../duelist/lookSwitch.js';
import { HAULER_PARTS } from './haulerParts.js';
import { HAULER_MODEL_PARTS } from './haulerModel.js';
import { makePoses, CLIPS, sampleKeys, ROTOR_HUB } from './fold.js';
import { anatomy } from '../duelist/anatomy.js';
import { HaulerDrawn } from './drawn.js';

// The Hauler (ADR-hauler-proto, ADR-hauler-strikes): a robot about 4 m tall that folds into a cab-over truck,
// a jet, a tank, a helicopter, a motorcycle, a cruise missile and a sports car, and back. Only the body and the folds: no fight, no colliders, no hurt spheres, not a boss
// yet. Shown by the dev showcase (`?hauler`, dev/haulerShow.js) beside the hero, at true scale.
//
// Every part is a rigid plate on a joint (parts.js); a fold moves joints only (fold.js): no part ever
// appears, vanishes or melts into another. The hidden helpers: the head sinks INTO the chest, the fists
// slide into the forearms, the deck's / wings' extensions slide out from under the back plates.
//
// Surface:
//   new Hauler(game, { scale })   built once, hidden
//   show(x, z, yaw) / hide()
//   mode           'robot' | 'truck' | 'jet' | 'tank' | 'heli' | 'bike' | 'missile' | 'car' | a fold under way: 'toTruck'
//                  | 'truckToRobot' | 'toJet' | ... | 'toCar' | 'carToRobot' (fold.js CLIPS)
//   play(name)     start that fold (only from its starting form; false otherwise)
//   update(dt)     the pose this frame (call after moving the fields below)
//   x, z, yaw      where it is and its heading (rad, 0 = +Z)
//   speed          ground / air speed (m/s): the wheels roll by it, the body leans with its changes
//   alt            the height in the air (m): set it in the jet / helicopter / missile; a fold into one raises it, out
//                  lowers it
//   pitch, bank    the jet's / helicopter's / missile's / bike's attitude (rad: nose up, right side down; the missile
//                  turned over, pitch PI, falls nose first; the bike's wheelie)
//   turret         the tank's turret angle on its hull (rad, + = toward its left)
//   fire(i)        the tank fires barrel i (0 left, 1 right): the barrel recoils, the hull rocks
//   walk           the robot's walk (m/s; + forward, - back; `side` m/s to its left): the legs step, the arms swing
//   clipRate       how fast the folds play (1 = as keyed; the boss plays them faster as it gets angry)
//   doAct(def, rate) an attack pose (moves.js ACTS: keyed offsets on the robot's joints) played over the robot form
//                  at `rate` x;
//                  `act` is the running one ({ def, t } or null), `act.t` its clock
//   hurtPoints(out) the hurt spheres where the body is now ({ x, y, z, r, part, mult } into `out`, reused)
//   onBeat(name)   optional: 'land' 'plant' 'visor' (truck folds), 'leap' 'ignite' 'slam' (jet folds), 'lock' (tank),
//                  'leap' 'spin' 'touch' (helicopter)
//   drawn          the second set of joints his plates hang on while `?anatomy=` has the piece `hauler` (drawn.js; null
//                  when it is off): for the eye only, everything below is read off the joints of this file, but the
//                  wheels and the burners, which only effects read: those are where they are drawn
//   P              world points after update(): foot[2], wheel[6], head, chest, stack[2] (the stacks' tops, the
//                  tank's muzzles), aim[2] (unit: the way each stack points), burner[2], pod[2] / podAim[2] (the
//                  forearms' ends and their way: the helicopter's rocket pods)

// model units -> metres: the robot ~4 m (8.6 at first: "way too big"; 6 m at 0.7: "make him more smaller";
// 4.6 m at 0.5: "little bit smaller")
export const HAULER_SCALE = 0.45;
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const FORMS = ['robot', 'truck', 'jet', 'tank', 'heli', 'bike', 'missile', 'car'];
/** forms on wheels (they roll with the speed and lean with its changes) */
const WHEELED = new Set(['truck', 'tank', 'bike', 'car']);
/** forms whose body takes `pitch` / `bank` */
const ATTITUDE = ['jet', 'heli', 'missile', 'bike'];
const TAU = Math.PI * 2;
const FADE = 0.22; // s a left attack pose takes to fade out
const ROTOR_W = 16; // the main rotor's speed (rad/s: ~2.5 turns a second, the two blades read as a spin at 30 fps)
const TRACK_HALF = 1.9; // the tank's half track width (model units): the wheels on the outside of a turn run faster
const _Y = new THREE.Vector3(0, 1, 0), _Z = new THREE.Vector3(0, 0, 1), _q = new THREE.Quaternion(), _v = new THREE.Vector3();
const _hub = new THREE.Vector3(...ROTOR_HUB);
// the hurt spheres: [joint, x, y, z (its frame), r (model units), part, damage mult]
const HURT = [
  ['waist', 0, 1.7, 0, 1.15, 'body', 1],
  ['waist', 0, 0.5, 0, 0.7, 'body', 1],
  ['hips', 0, 0, 0, 0.85, 'body', 1],
  ['head', 0, 0, 0, 0.55, 'head', 1.25],
  ['hipL', 0, -0.7, 0, 0.6, 'leg', 0.9],
  ['hipR', 0, -0.7, 0, 0.6, 'leg', 0.9],
  ['knL', 0, -0.8, 0, 0.6, 'leg', 0.9],
  ['knR', 0, -0.8, 0, 0.6, 'leg', 0.9],
  ['elL', 0, -0.6, 0, 0.5, 'arm', 0.9],
  ['elR', 0, -0.6, 0, 0.5, 'arm', 0.9],
  ['bpL', 0, 1.0, 0, 0.55, 'body', 1],
  ['bpR', 0, 1.0, 0, 0.55, 'body', 1],
];

export class Hauler {
  constructor(game, opts = {}) {
    this.game = game;
    this.opts = opts;
    this.scale = Number.isFinite(opts.scale) && opts.scale > 0.1 && opts.scale < 2 ? opts.scale : HAULER_SCALE;
    this.POSE = makePoses(foldBodyOf());
    this.MOVING = Object.keys(this.POSE.robot);
    this.x = 0;
    this.z = 0;
    this.yaw = 0;
    this.speed = 0;
    this.alt = 0;
    this.pitch = 0;
    this.bank = 0;
    this.turret = 0;
    this.lids = [0, 0]; // the launcher housings' lids, 0 shut .. 1 open (they swing toward `lidWant`)
    this.lidWant = 0;
    this.clipRate = 1;
    this.walk = 0;
    this.side = 0;
    this.skate = 0;
    this.act = null;
    this._walkP = 0;
    this._walkA = 0;
    this.mode = 'robot';
    this.clip = null;
    this.clipT = 0;
    this.t = 0;
    this.visible = false;
    this.onBeat = null;
    this._alt0 = 0;
    this._lean = 0;
    this._leanV = 0;
    this._prevSpeed = 0;
    this._wheelA = [0, 0];
    this._prevYaw = null;
    this._recoil = [0, 0];
    this._rotorA = 0;
    this._rotorW = 0;
    this._rotorStop = null;
    this._lamps = 0;
    this._burn = 0;
    this._beats = new Set();
    this.drawn = null;
    this.P = {
      foot: [new THREE.Vector3(), new THREE.Vector3()], wheel: [], head: new THREE.Vector3(), chest: new THREE.Vector3(),
      stack: [new THREE.Vector3(), new THREE.Vector3()], aim: [new THREE.Vector3(), new THREE.Vector3()],
      burner: [new THREE.Vector3(), new THREE.Vector3()],
      pod: [new THREE.Vector3(), new THREE.Vector3()], podAim: [new THREE.Vector3(), new THREE.Vector3()],
      fist: [new THREE.Vector3(), new THREE.Vector3()], heel: [new THREE.Vector3(), new THREE.Vector3()],
      gun: [new THREE.Vector3(), new THREE.Vector3()], gunAim: [new THREE.Vector3(), new THREE.Vector3()],
      cell: Array.from({ length: 8 }, () => new THREE.Vector3()), cellAim: [new THREE.Vector3(), new THREE.Vector3()],
    };
    // three names every object with a random uuid and the materials draw seeds from it: build on a quiet
    // Math.random so the seeded fights never shift with the hauler in the build
    const r = Math.random;
    let s = 0x4a017e55;
    Math.random = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    try {
      this._build();
    } finally {
      Math.random = r;
    }
    this.hide();
  }

  // ---------------------------------------------------------------- the build (once)
  _build() {
    const g = this.game, U = g.U;
    const M = (this.mats = createHaulerMaterials(U));
    // stage: the world position and the robot's lean toward the camera; body: the heading, the jet's
    // attitude and the scale
    const root = (this.root = new THREE.Group());
    root.name = 'hauler';
    const body = (this.body = new THREE.Group());
    body.rotation.order = 'YXZ';
    body.scale.setScalar(this.scale);
    root.add(body);
    const J = (this.J = {});
    const joint = (name, parent) => {
      const o = new THREE.Group();
      o.name = `hauler:${name}`;
      parent.add(o);
      J[name] = o;
      return o;
    };
    const add = (parent, geo, m, pos, rot) => {
      const o = new THREE.Mesh(finish(geo), M[m]);
      if (pos) o.position.set(pos[0], pos[1], pos[2]);
      if (rot) o.rotation.set(rot[0], rot[1], rot[2]);
      parent.add(o);
      return o;
    };
    this.wheels = [];
    const wheel = (parent, name, pos, r, w, side) => {
      const grp = joint(name, parent);
      grp.position.set(pos[0], pos[1], pos[2]);
      const W = wheelParts(r, w);
      add(grp, W.tire, 'tire');
      for (const t of W.tread) add(grp, t, 'tire');
      add(grp, W.hub, 'yellow', [side * w * 0.42, 0, 0]);
      for (const l of W.lugs) add(grp, l, 'graphite', [side * w * 0.56, 0, 0]);
      grp.userData.side = side > 0 ? 0 : 1;
      this.wheels.push(grp);
      return grp;
    };
    this.head = buildBody({ body, joint, add, wheel }).head;
    // (the body, `?haulerBody=`: the armour sculpted after the sheet by default, the block body, or the modelled robot)
    if (foldBodyOf() === 'sheet') sheetArmour(J, add, HAULER_PARTS);
    else if (bodyOf() === 'model') modelArmour(J, this.head, add, HAULER_MODEL_PARTS);

    this._applyPose();
    // (`?haulerBody=tripo`: the Tripo robot drawn as the robot form, the block rig hidden under it; ADR-hauler-tripo)
    if (bodyOf() === 'tripo') {
      this.tripo = new TripoBody(this, (parent, geo, m) => add(parent, geo, m));
      this.tripo.onStep = (s, x, z) => this.onStep?.(s, x, z);
      // the cut's letter print by default, as the live game draws it (the owner, 2026-12-06: "go back to the live today
      // version", the model's textured views "too dark and doesn't fit the games artstyle"); review aids (dev only,
      // tripoPlain.js, need the GLB): ?tripoView=b the letters lighter still over the model itself (the pick of
      // 2026-12-05, turned down), a lighter, plain no letters
      const tv = lookOf('tripoView', '0', '0');
      if (tv === 'plain' || tv === 'a' || tv === 'b') this.tripoPlain = attachPlain(this.tripo, tv, this.game?.U);
      this._showTripo(true);
      // the two bodies' shoulder widths (the block's shoulder joints, the Tripo's upper-arm heads, in the body's frame):
      // at a swap the body coming in starts at the other's width and eases to its own (TRIPO_TUNE.swapEase)
      root.updateMatrixWorld(true);
      const wB = Math.abs(J.shL.getWorldPosition(new THREE.Vector3()).sub(J.shR.getWorldPosition(new THREE.Vector3())).x);
      const TB = this.tripo.bones, ix = this.tripo.index;
      const wT = Math.abs(TB[ix.LeftArm].getWorldPosition(new THREE.Vector3()).sub(TB[ix.RightArm].getWorldPosition(new THREE.Vector3())).x);
      this._swapRatio = wB > 1e-4 && wT > 1e-4 ? Math.max(0.5, Math.min(2, wB / wT)) : 1;
      this._swapT = 1;
      this._swapOn = true;
    }
    if (g.fx?.astra?.pass('cannon')?.revision >= 8) this.cannonVisual = new CannonVisual(this, add);
    root.visible = false;
    g.scene?.add?.(root);
    root.updateMatrixWorld(true);
    markCaster(root);
    this.batch = U ? batchRigid(U, root) : null;
    // (every form in the finer letters: the whole set on the pipeline's second creature grid, so the robot, the
    // vehicles, the folds and any form added to this set later print alike; HAULER_FINE, ADR-hauler-fine)
    root.userData.artFine = HAULER_FINE > 0;
    if (HAULER_FINE > 0) this.game?.pipeline?.setFineArt?.(HAULER_FINE);
  }

  // ---------------------------------------------------------------- the surface
  show(x, z, yaw = 0) {
    this.visible = true;
    this.x = fin(x);
    this.z = fin(z);
    this.yaw = fin(yaw);
    if (this.root) this.root.visible = true;
    this.drawn?.restart(); // (put down: nothing of where he was is left)
  }

  hide() {
    this.visible = false;
    if (this.root) this.root.visible = false;
  }

  /** Start a fold by its name (fold.js CLIPS); only from the form it starts in. */
  play(name) {
    const c = CLIPS[name];
    if (!c) return false;
    const from = c.fwd ? 'robot' : c.b;
    if (this.mode !== from) return false;
    this.mode = name;
    this.clip = c;
    this.clipT = 0;
    this._alt0 = this.alt;
    this._beats.clear();
    // the rotor runs down to a stop with the blades square, so they fold back where they came from
    this._rotorStop = null;
    if (c.rotorStop) {
      const a0 = this._rotorA, w0 = Math.max(0.5, this._rotorW);
      // (the clip's rotorStop is clip time: in real time it is that / clipRate)
      const end = Math.ceil((a0 + (w0 * c.rotorStop) / (2 * this.clipRate)) / TAU) * TAU;
      this._rotorStop = { a0, end, t: 0, T: Math.max(0.3, (2 * (end - a0)) / w0) };
    }
    return true;
  }

  // (the first prototype's names)
  fold() {
    return this.play('toTruck');
  }

  unfold() {
    const back = { jet: 'jetToRobot', tank: 'tankToRobot', heli: 'heliToRobot', bike: 'bikeToRobot', missile: 'missileToRobot', car: 'carToRobot' };
    return this.play(back[this.mode] ?? 'truckToRobot');
  }

  /** How much of `form` it is now (0..1; a fold runs linearly between its two forms). */
  formK(form) {
    if (!this.clip) return this.mode === form ? 1 : 0;
    const u = Math.min(1, this.clipT / this.clip.dur);
    const toB = !!this.clip.fwd;
    const kB = toB ? u : 1 - u;
    return form === this.clip.b ? kB : form === this.clip.a ? 1 - kB : 0;
  }

  /** The form it is in or folding into. */
  get target() {
    if (FORMS.includes(this.mode)) return this.mode;
    return this.clip?.fwd ? this.clip.b : 'robot';
  }

  update(dt) {
    if (!this.visible || !this.root) return;
    dt = Math.max(0, Math.min(0.1, fin(dt)));
    this.t += dt;
    if (this.drawn) this.drawn.idle = true; // (its joints wait for the end of this frame)
    const c = this.clip;
    if (c) {
      this.clipT += dt * this.clipRate;
      for (const [name, at] of Object.entries(c.beats ?? {})) this._beat(name, at);
      if (c.lift) {
        const k = sampleKeys(c.lift, this.clipT);
        this.alt = c.liftScale ? this._alt0 * k : k;
      }
      if (this.clipT >= c.dur) {
        this.mode = this.target;
        this.clip = null;
        if (this.mode === 'robot') this.alt = 0;
      }
    }
    const win = (w) => !!w && this.clipT >= w[0] && this.clipT < w[1];
    const clip = this.clip;
    // the wheels roll with the ground speed while they are on it
    const wheelsOn = WHEELED.has(this.mode) || (clip && win(clip.wheels));
    // (the turn rate from the heading: the tank turns in place on its tracks, one side forward, one back)
    let yawRate = 0;
    if (this._prevYaw !== null && dt > 0) yawRate = (fin(this.yaw) - this._prevYaw) / dt;
    this._prevYaw = fin(this.yaw);
    if (wheelsOn) {
      const half = this.target === 'tank' ? TRACK_HALF : 1.4;
      for (let s = 0; s < 2; s++) this._wheelA[s] += ((this.speed - yawRate * (s ? -half : half) * this.scale) * dt) / (WHEEL_R * this.scale);
    }
    for (let s = 0; s < 2; s++) {
      this._recoil[s] = Math.max(0, this._recoil[s] - dt * 2.2);
      this.lids[s] += (fin(this.lidWant) - this.lids[s]) * Math.min(1, dt * (s ? 11 : 13));
    }
    // the attack pose's clock (only over the robot); the walk's stride runs with the ground covered
    if (this.act) {
      this.act.t += dt * this.act.rate;
      if (this.mode !== 'robot' || this.act.t >= this.act.def.dur) this.act = null;
    }
    if (this._fade && (this._fade.w -= dt / FADE) <= 0) this._fade = null;
    const wv = this.mode === 'robot' ? Math.hypot(fin(this.walk), fin(this.side)) : 0;
    this._walkP += (wv * dt * 2.6) / Math.max(0.2, this.scale / 0.43) * (fin(this.walk) < -0.1 ? -1 : 1);
    this._walkA += (Math.min(1, wv / 2) - this._walkA) * Math.min(1, dt * 6);
    // the main rotor: it spins up in the fold into the helicopter, runs in it, and stops square out of it
    const RS = this._rotorStop;
    if (RS && clip) {
      RS.t += dt;
      const u = Math.min(1, RS.t / RS.T);
      this._rotorA = RS.a0 + (RS.end - RS.a0) * (1 - (1 - u) * (1 - u));
      this._rotorW = u < 1 ? (2 * (RS.end - RS.a0) * (1 - u)) / RS.T : 0;
      if (u >= 1) (this._rotorA = 0), (this._rotorStop = null);
    } else {
      const on = this.mode === 'heli' || (clip?.rotor !== undefined && this.clipT >= clip.rotor);
      this._rotorW += ((on ? ROTOR_W : 0) - this._rotorW) * Math.min(1, dt * 1.6);
      if (on || this._rotorW > 0.05) this._rotorA += this._rotorW * dt;
      else if (this._rotorA % TAU !== 0) this._rotorA = 0;
    }
    // the body leans with the speed's changes (a damped spring: the nose dips braking) on the ground
    const acc = dt > 0 ? (this.speed - this._prevSpeed) / dt : 0;
    this._prevSpeed = this.speed;
    const ground = WHEELED.has(this.target) ? 1 : 0;
    const want = ground * Math.max(-0.08, Math.min(0.08, acc * -0.012));
    this._leanV += ((want - this._lean) * 90 - this._leanV * 12) * dt;
    this._lean += this._leanV * dt;
    this._applyPose();
    for (const w of this.wheels) w.rotation.x = this._wheelA[w.userData.side];
    // the lamps (the truck's, the jet's), the visor (the robot's), the engines (the jet's)
    const lampsOn = (this.mode !== 'robot' && FORMS.includes(this.mode)) || (clip && win(clip.lamps));
    this._lamps += ((lampsOn ? 1 : 0.25) - this._lamps) * Math.min(1, dt * 14);
    const burnOn = this.mode === 'jet' || this.mode === 'missile' || (this.mode === 'bike' && Math.abs(this.speed) > 4) || (clip && win(clip.burn));
    this._burn += ((burnOn ? 1 : 0) - this._burn) * Math.min(1, dt * (burnOn ? 10 : 4));
    const M = this.mats;
    M.lamp.uniforms.uGlow.value = 0.6 + 0.6 * this._lamps;
    M.tail.uniforms.uGlow.value = 0.15 + 0.85 * this._lamps;
    M.burn.uniforms.uGlow.value = 0.05 + 1.2 * this._burn * (0.85 + 0.15 * Math.sin(this.t * 41));
    // stage: where; the robot drawn a little taller (the camera looks ~58 degrees down and squashes anything upright).
    // It used to lean its top away from the camera too (the landmarks' rule): the owner, 2026-12-01: "the boss is
    // always slanted in an angle instead of standing straight": it stands straight now (ADR-hauler-face)
    const rk = this.formK('robot');
    const R = this.root;
    R.position.set(this.x, Math.max(0, fin(this.alt)), this.z);
    R.rotation.set(0, 0, 0);
    R.scale.set(1, 1 + 0.08 * rk, 1);
    // body: the heading, and the jet's attitude (none on the ground)
    let air = 0;
    for (const f of ATTITUDE) air += this.formK(f);
    this.body.rotation.set(-fin(this.pitch) * air, fin(this.yaw), fin(this.bank) * air);
    R.updateMatrixWorld(true);
    // the Tripo robot (`?haulerBody=tripo`): the drawn body in the robot form and the edges of a fold, posed from the
    // block rig under it
    const T = this.tripo;
    if (T) {
      const show = this._tripoWanted();
      if (show !== T.shown) {
        this._showTripo(show);
        this._swapT = TRIPO_FIX ? 0 : 1;
        this._swapOn = show;
        try {
          this.onSwap?.(show);
        } catch (err) {
          console.error('[hauler] swap', err);
        }
      }
      T.update(dt);
      // the swap's width: the body that came in starts at the other's shoulder width and eases to its own
      if (this._swapT < 1) {
        this._swapT = Math.min(1, this._swapT + dt / Math.max(0.01, TRIPO_TUNE.swapEase));
        const e = 1 - (1 - this._swapT) * (1 - this._swapT);
        const r = this._swapOn ? this._swapRatio : 1 / this._swapRatio;
        const w = r + (1 - r) * e;
        if (this._swapOn) {
          T.root.scale.x = T.root.scale.z = T.K * w;
          T.root.updateMatrixWorld(true);
        } else {
          this.J.hips.scale.set(w, 1, w);
          this.J.hips.updateMatrixWorld(true);
        }
        if (this._swapT >= 1) {
          T.root.scale.x = T.root.scale.z = T.K;
          this.J.hips.scale.set(1, 1, 1);
        }
      }
      if (this.tripoPlain?.ready) this.tripoPlain.update();
    }
    this._points();
    // the drawn body last: all the fight reads is final, and none of it is touched
    if (T && anatomy().hauler) {
      this.drawn ??= new HaulerDrawn(this);
      this.drawn.update(dt);
    } else if (this.drawn) {
      this.drawn.dispose();
      this.drawn = null;
    }
  }

  /** Whether the Tripo body is the one drawn now: the robot form, the first moments of a fold out of it, the last of one
   * back into it (the swap hidden in the fold's crouch, ADR-hauler-tripo). */
  _tripoWanted() {
    const c = this.clip;
    if (!c) return this.mode === 'robot';
    const u = this.clipT / c.dur;
    return c.fwd ? u < TRIPO_TUNE.swapOut : u > TRIPO_TUNE.swapIn;
  }

  _showTripo(on) {
    const T = this.tripo;
    if (!T) return;
    T.shown = on;
    T.root.visible = on;
    this.J.hips.visible = !on;
  }

  /** Play an attack pose over the robot form (moves.js ACTS); it runs `def.dur` s. */
  doAct(def, rate = 1) {
    // (the pose it leaves fades out over FADE s, so a held pose or a cut-off one never snaps)
    if (this.act && this.act.def !== def) this._fade = { def: this.act.def, t: this.act.t, w: 1 };
    this.act = def ? { def, t: 0, rate: rate > 0 ? rate : 1 } : null;
  }

  /**
   * The hurt spheres where the drawn body is now (they follow the joints into every form): the chest / cab,
   * the abdomen, the pelvis, the head, the thighs, the shins, the forearms. `out` is filled in place.
   */
  hurtPoints(out) {
    if (this.tripo?.shown) return this.tripo.hurtPoints(out);
    const J = this.J, S = this.scale;
    let n = 0;
    for (const [jn, x, y, z, r, part, mult] of HURT) {
      const o = jn === 'head' ? this.head : J[jn];
      if (!o) continue;
      const h = out[n] ?? (out[n] = { x: 0, y: 0, z: 0, r: 0, part: '', mult: 1 });
      o.localToWorld(_v.set(x, y, z));
      h.x = _v.x;
      h.y = _v.y;
      h.z = _v.z;
      h.r = r * S;
      h.part = part;
      h.mult = mult;
      n++;
    }
    out.length = n;
    return out;
  }

  /** The tank fires barrel i (0 its left, 1 its right): it slams back and the hull rocks (only in the tank). */
  fire(i = 0) {
    if (this.mode !== 'tank') return false;
    this._recoil[i ? 1 : 0] = 1;
    this._leanV -= 2.2;
    return true;
  }

  /** How bright the engines burn (0..1): the show's afterburner reads it. */
  get burn() {
    return this._burn;
  }

  /** How much higher than its root the missile's nozzles are drawn (0: the old body): its fire comes out there. */
  get tail() {
    return this.drawn?.tail ?? 0;
  }

  _beat(name, at) {
    if (this.clipT >= at && !this._beats.has(name)) {
      this._beats.add(name);
      try {
        this.onBeat?.(name);
      } catch (err) {
        console.error('[hauler] beat', err);
      }
    }
  }

  // ---------------------------------------------------------------- the pose
  _applyPose() {
    const J = this.J, clip = this.clip;
    const A = this.POSE[clip ? clip.a : this.mode] ?? this.POSE.robot;
    const B = clip ? this.POSE[clip.b] : A;
    const w = this._w ?? (this._w = {});
    for (const n of this.MOVING) w[n] = 0;
    if (clip) {
      for (const tr of clip.tracks) {
        if (!tr.j) continue;
        const v = sampleKeys(tr.keys, this.clipT);
        for (const n of tr.j) w[n] = v;
      }
    }
    for (const n of this.MOVING) {
      const o = J[n];
      if (!o) continue;
      const a = A[n], b = B[n], k = w[n];
      o.position.set(a.p[0] + (b.p[0] - a.p[0]) * k, a.p[1] + (b.p[1] - a.p[1]) * k, a.p[2] + (b.p[2] - a.p[2]) * k);
      o.rotation.set(a.r[0] + (b.r[0] - a.r[0]) * k, a.r[1] + (b.r[1] - a.r[1]) * k, a.r[2] + (b.r[2] - a.r[2]) * k);
      // (a scale is a number or [x, y, z]: a kit telescopes out along one axis as it deploys)
      const sa = a.s ?? 1, sb = b.s ?? 1, kk = Math.min(1, Math.max(0, k));
      if (typeof sa === 'number' && typeof sb === 'number') o.scale.setScalar(Math.max(1e-3, sa + (sb - sa) * kk));
      else {
        const ax = sa[0] ?? sa, ay = sa[1] ?? sa, az = sa[2] ?? sa, bx = sb[0] ?? sb, by = sb[1] ?? sb, bz = sb[2] ?? sb;
        o.scale.set(Math.max(1e-3, ax + (bx - ax) * kk), Math.max(1e-3, ay + (by - ay) * kk), Math.max(1e-3, az + (bz - az) * kk));
      }
    }
    if (clip) {
      for (const tr of clip.tracks) {
        if (!tr.add) continue;
        const [n, ch, ax] = tr.add, o = J[n];
        if (!o) continue;
        const v = sampleKeys(tr.keys, this.clipT);
        if (ch === 'p') o.position.setComponent(ax, o.position.getComponent(ax) + v);
        else o.rotation[ax === 0 ? 'x' : ax === 1 ? 'y' : 'z'] += v;
      }
    }
    // alive: the robot breathes and its head looks about; the truck's engine shivers in it; the jet's
    // wings and fins trim in the air
    const tt = this.t;
    if (this.mode === 'robot') {
      // the walk: the legs swing from the hips and the knees lift the foot coming through; the arms swing
      // against the legs; the body bobs twice a stride and the breath fades out as it walks
      const A = this._walkA, P = this._walkP;
      if (A > 0.01) {
        const sw = Math.sin(P), sw2 = Math.sin(P + Math.PI);
        J.hipL.rotation.x -= 0.42 * A * sw;
        J.hipR.rotation.x -= 0.42 * A * sw2;
        J.knL.rotation.x += 0.7 * A * Math.max(0, Math.cos(P));
        J.knR.rotation.x += 0.7 * A * Math.max(0, Math.cos(P + Math.PI));
        J.anL.rotation.x += 0.2 * A * sw;
        J.anR.rotation.x += 0.2 * A * sw2;
        J.shL.rotation.x += 0.3 * A * sw;
        J.shR.rotation.x += 0.3 * A * sw2;
        J.hips.position.y += -0.1 * A + 0.1 * A * Math.abs(Math.cos(P));
        J.waist.rotation.y += 0.08 * A * sw;
        J.waist.rotation.x += 0.06 * A;
      }
      J.waist.rotation.x += 0.025 * Math.sin(tt * 1.3) * (1 - A);
      // skating in on the thrusters: crouched, leaning into it, the arms swept back
      const sk = fin(this.skate);
      if (sk > 0.01) {
        J.hips.position.y -= 0.35 * sk;
        J.waist.rotation.x += 0.32 * sk;
        J.hipL.rotation.x -= 0.35 * sk;
        J.hipR.rotation.x -= 0.2 * sk;
        J.knL.rotation.x += 0.55 * sk;
        J.knR.rotation.x += 0.4 * sk;
        J.anL.rotation.x -= 0.2 * sk;
        J.anR.rotation.x -= 0.2 * sk;
        J.shL.rotation.x += 0.55 * sk;
        J.shR.rotation.x += 0.55 * sk;
        J.elL.rotation.x -= 0.4 * sk;
        J.elR.rotation.x -= 0.4 * sk;
      }
      J.hips.position.y += 0.03 * Math.sin(tt * 1.3 + 0.6);
      J.neck.rotation.y += 0.22 * Math.sin(tt * 0.37) * Math.sin(tt * 0.23 + 1);
      J.shL.rotation.z += 0.03 * Math.sin(tt * 1.3 + 0.3);
      J.shR.rotation.z -= 0.03 * Math.sin(tt * 1.3 + 0.3);
    } else if (WHEELED.has(this.mode)) {
      J.hips.position.y += 0.012 * Math.sin(tt * 47) * (0.4 + 0.6 * Math.min(1, Math.abs(this.speed) / 6));
      J.waist.position.y += 0.008 * Math.sin(tt * 31 + 1);
    } else if (this.mode === 'heli') {
      // it hangs under the rotor: a slow bob and a little sway in the tail
      J.hips.position.z += 0.05 * Math.sin(tt * 1.7);
      J.hipL.rotation.y += 0.02 * Math.sin(tt * 1.1);
      J.hipR.rotation.y += 0.02 * Math.sin(tt * 1.1);
    } else if (this.mode === 'jet') {
      const b = fin(this.bank);
      J.bpL.rotation.x += 0.03 * Math.sin(tt * 2.3) + 0.12 * b;
      J.bpR.rotation.x += 0.03 * Math.sin(tt * 2.3 + 0.4) - 0.12 * b;
      J.finL.rotation.y += 0.18 * b;
      J.finR.rotation.y += 0.18 * b;
    }
    J.hips.rotation.x += this._lean;
    // the attack pose over the robot (moves.js ACTS: [joint, 'p' | 'r', axis] offsets through keys)
    for (const act of [this.act, this._fade]) {
      if (!act || this.mode !== 'robot') continue;
      const w = act.w ?? 1;
      for (const tr of act.def.tracks) {
        const [n, ch, ax] = tr.add, o = J[n];
        if (!o) continue;
        const v = sampleKeys(tr.keys, act.t) * w;
        if (ch === 'p') o.position.setComponent(ax, o.position.getComponent(ax) + v);
        else o.rotation[ax === 0 ? 'x' : ax === 1 ? 'y' : 'z'] += v;
      }
    }
    // the tank: the turret turns on the waist; the skirts are the hull's, so they are turned back the other
    // way round the same axis (they hang off the waist only to fold with it); the barrels recoil
    const tk = this.mode === 'tank' ? 1 : 0;
    const tr = fin(this.turret) * tk;
    if (tr) {
      J.waist.rotation.y += tr;
      _q.setFromAxisAngle(_Y, -tr);
      for (const n of ['bpL', 'bpR']) {
        J[n].position.applyAxisAngle(_Y, -tr);
        J[n].quaternion.premultiply(_q);
      }
    }
    // the helicopter's main rotor: the blades turned round the hub over the spine (in the waist's frame)
    const ra = this._rotorA;
    if (ra) {
      _q.setFromAxisAngle(_Z, ra);
      for (const n of ['bpL', 'bpR']) {
        J[n].position.sub(_hub).applyAxisAngle(_Z, ra).add(_hub);
        J[n].quaternion.premultiply(_q);
      }
    }
    for (let s = 0; s < 2; s++) {
      const k = this._recoil[s];
      if (k > 0 && tk) J[s ? 'barR' : 'barL'].translateY(0.85 * Math.pow(k, 0.6) * (k > 0.92 ? (1 - k) / 0.08 : 1));
      J[s ? 'lidR' : 'lidL'].rotation.x = 1.25 * Math.min(1, Math.max(0, fin(this.lids[s])));
    }
  }

  _points() {
    const P = this.P, J = this.J;
    J.anL.localToWorld(P.foot[0].set(0, -0.4, 0.3));
    J.anR.localToWorld(P.foot[1].set(0, -0.4, 0.3));
    J.anL.localToWorld(P.burner[0].set(0, -0.14, -0.75));
    J.anR.localToWorld(P.burner[1].set(0, -0.14, -0.75));
    for (let s = 0; s < 2; s++) {
      const L = s ? 'R' : 'L';
      // the tank's muzzles (the barrels out of the forearms) and the way they point
      J['bar' + L].localToWorld(P.stack[s].set(0, -3.4, 0));
      J['bar' + L].localToWorld(_v.set(0, -0.3, 0));
      P.aim[s].subVectors(P.stack[s], _v).normalize();
      // the helicopter's rocket faces
      J['tube' + L].localToWorld(P.pod[s].set(0, -0.35, 0));
      J['tube' + L].localToWorld(_v.set(0, 0.3, 0));
      P.podAim[s].subVectors(P.pod[s], _v).normalize();
      // the twin guns under the pads (the truck's on its roof)
      J['gun' + L].localToWorld(P.gun[s].set(0, 0, 1.05));
      J['gun' + L].localToWorld(_v.set(0, 0, 0));
      P.gunAim[s].subVectors(P.gun[s], _v).normalize();
      // the launcher housings' four cells each, and the way they open (up out of the housing)
      const lc = J['lch' + L];
      for (let c = 0; c < 4; c++) lc.localToWorld(P.cell[s * 4 + c].set((c % 2 - 0.5) * 0.6, 2.2 + Math.floor(c / 2) * 1.0, 1.35));
      lc.localToWorld(_v.set(0, 2.7, 0.2));
      lc.localToWorld(P.cellAim[s].set(0, 2.7, 1.2));
      P.cellAim[s].sub(_v).normalize();
    }
    this.head.localToWorld(P.head.set(0, 0, 0));
    J.fistL.localToWorld(P.fist[0].set(0, -0.45, 0));
    J.fistR.localToWorld(P.fist[1].set(0, -0.45, 0));
    J.waist.localToWorld(P.chest.set(0, 1.8, 0.7));
    for (let i = 0; i < this.wheels.length; i++) {
      if (!P.wheel[i]) P.wheel[i] = new THREE.Vector3();
      this.wheels[i].localToWorld(P.wheel[i].set(0, 0, 0));
    }
    // (the heels: the block's ankles; the Tripo body's own when it is drawn)
    for (let s = 0; s < 2; s++) J[s ? 'anR' : 'anL'].localToWorld(P.heel[s].set(0, -0.4, -0.2));
    if (this.tripo?.shown) this.tripo.points(P);
  }
}

class CannonVisual {
  constructor(h, add) {
    this.h = h;
    const t = h.tripo;
    const bone = (name, fallback) => t ? t.bones[t.index[name]] : h.J[fallback];
    this.upper = bone('RightArm', 'shR');
    this.lower = bone('RightForeArm', 'elR');
    this.hand = bone('RightHand', 'fistR');
    // Only the geometry follows these offsets. The joint hierarchy is unchanged.
    this.segments = [this.upper, this.lower, this.hand].map(b => {
      const art = new THREE.Group();
      art.matrixAutoUpdate = false;
      for (const mesh of b.children.slice()) if (mesh.isMesh) art.add(mesh);
      b.add(art);
      return art;
    });
    // A recessed sleeve and bevelled lip in the existing rigid batch. Its open
    // end is at (0,0,0), looking through the centre along local +Y.
    const profile = [
      [0.19, -0.55], [0.19, -0.34], [0.14, -0.31], [0.14, -0.17],
      [0.185, -0.14], [0.185, -0.025], [0.16, 0], [0.098, 0], [0.098, -0.26],
    ].map(([x,y]) => new THREE.Vector2(x,y));
    this.sleeve = add(h.root, new THREE.LatheGeometry(profile, 10), 'rust');
    this.sleeve.matrixAutoUpdate = this.sleeve.visible = false;
    this.tip = new THREE.Vector3();
    this.axis = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.shoulder = new THREE.Vector3();
    this.elbow = new THREE.Vector3();
    this.wrist = new THREE.Vector3();
    this.joint = new THREE.Vector3();
    this.end = new THREE.Vector3();
    this.delta = new THREE.Vector3();
    this.stretch = new THREE.Vector3();
    this.turn = new THREE.Quaternion();
    this.rot = new THREE.Quaternion();
    this.offset = new THREE.Matrix4();
    this.up = new THREE.Vector3(0,1,0);
    this.active = false;
    this.pending = null;
    this.elapsed = Infinity;
    this.shots = this.maxGap = this.maxAngle = 0;
  }

  fire(s) {
    this.pending = s;
    this.target.set(s.bx,s.by,s.bz);
  }

  offsetArt(i, before, after, scale) {
    const g = this.segments[i], parent = g.parent.matrixWorld;
    this.stretch.setScalar(scale);
    this.offset.compose(after, this.rot, this.stretch);
    this.delta.copy(before).multiplyScalar(-scale).applyQuaternion(this.rot).add(after);
    this.offset.setPosition(this.delta);
    g.matrix.copy(parent).invert().multiply(this.offset).multiply(parent);
    g.matrixWorldNeedsUpdate = true;
  }

  pose(dt, m, player) {
    const h = this.h, s = this.pending;
    const on = m?.name === 'cannon' && h.mode === 'robot';
    if (!on && !this.active && !s) return;
    const firing = on && m.stage === 'fire';
    if (!on && (!h._fade || h.mode !== 'robot' || m)) {
      this.sleeve.visible = this.active = false;
      this.pending = null;
      this.elapsed = Infinity;
      for (const g of this.segments) {
        g.matrix.identity();
        g.matrixWorldNeedsUpdate = true;
      }
      return;
    }
    this.active = true;
    if (on && !firing && !s && player) {
      this.target.set(player.x,1.1,player.z);
      this.elapsed = Infinity;
    }
    this.elapsed = s ? 0 : this.elapsed + dt;
    const phase = Math.min(1, this.elapsed / 0.095);
    const kick = Math.sin(phase * Math.PI) * (1 - 0.4 * phase);
    const u = firing || s ? 1 : on ? Math.min(1,m.st / Math.max(0.01,m.def.raise)) : h._fade.w;
    const k = u * u * (3 - 2 * u);
    const a = this.shoulder.setFromMatrixPosition(this.upper.matrixWorld);
    const b = this.elbow.setFromMatrixPosition(this.lower.matrixWorld);
    const c = this.wrist.setFromMatrixPosition(this.hand.matrixWorld);
    // A braced elbow hangs a little low and outboard. The forearm turns
    // independently onto the sampled endpoint of THIS round, including spread.
    const v = this.axis.subVectors(this.target,a).normalize();
    v.x -= 0.24 * Math.cos(h.yaw);
    v.z += 0.24 * Math.sin(h.yaw);
    v.y -= 0.29;
    v.normalize();
    this.turn.setFromUnitVectors(this.delta.subVectors(b,a).normalize(), v);
    this.rot.identity().slerp(this.turn,k);
    this.offsetArt(0,a,a,1);
    const joint = this.joint.subVectors(b,a).applyQuaternion(this.rot).add(a);
    v.subVectors(this.target,joint).normalize();
    this.turn.setFromUnitVectors(this.delta.subVectors(c,b).normalize(), v);
    this.rot.identity().slerp(this.turn,k);
    this.offsetArt(1,b,joint,1);
    const end = this.end.subVectors(c,b).applyQuaternion(this.rot).add(joint);
    v.subVectors(end,joint).normalize();
    this.offsetArt(2,c,end,1 - 0.94 * k);
    // The sleeve slides back along the bore, so the visible direction does
    // not wobble or kick up across the next projectile.
    const size = h.scale / 0.43, extension = (0.42 - 0.14 * kick) * k * size;
    this.tip.copy(end).addScaledVector(v,extension);
    this.sleeve.visible = k > 0.02;
    this.rot.setFromUnitVectors(this.up,v);
    this.offset.compose(this.tip,this.rot,this.stretch.setScalar(k * size));
    this.sleeve.matrix.copy(h.root.matrixWorld).invert().multiply(this.offset);
    this.sleeve.matrixWorldNeedsUpdate = true;
    if (s) {
      // Freeze the visual start at discharge. Do not let rounds still in flight
      // swing with the next aim or use a sword, reticle or camera position.
      s.visualX = this.tip.x; s.visualY = this.tip.y; s.visualZ = this.tip.z;
      this.pending = null;
      this.shots++;
      this.offset.multiplyMatrices(h.root.matrixWorld,this.sleeve.matrix);
      const gap = this.delta.setFromMatrixPosition(this.offset).distanceTo(this.tip);
      this.maxGap = Math.max(this.maxGap,gap);
      this.delta.subVectors(this.target,this.tip).normalize();
      this.maxAngle = Math.max(this.maxAngle,this.delta.angleTo(this.end.copy(this.up).transformDirection(this.offset)));
    }
  }
}
