import * as THREE from 'three';
import { batchRigid } from '../../../render/rigidBatch.js';
import { markCaster } from '../../../render/pipeline.js';
import { box, cylinder, finish, wheelParts, createHaulerMaterials } from './parts.js';
import { makePoses, CLIPS, sampleKeys, ROTOR_HUB } from './fold.js';

// The Hauler (a PROTOTYPE, ADR-hauler-proto): a robot about 4 m tall that folds into a cab-over truck,
// a jet, a tank, a helicopter and a drill, and back. Only the body and the folds: no fight, no colliders, no hurt spheres, not a boss
// yet. Shown by the dev showcase (`?hauler`, dev/haulerShow.js) beside the hero, at true scale.
//
// Every part is a rigid plate on a joint (parts.js); a fold moves joints only (fold.js): no part ever
// appears, vanishes or melts into another. The hidden helpers: the head sinks INTO the chest, the fists
// slide into the forearms, the deck's / wings' extensions slide out from under the back plates.
//
// Surface:
//   new Hauler(game, { jet: 'a' | 'b', paint: 'amber' | 'crimson' | 'steel', scale })   built once, hidden
//   show(x, z, yaw) / hide()
//   mode           'robot' | 'truck' | 'jet' | 'tank' | 'heli' | 'drill' | a fold under way: 'toTruck' |
//                  'truckToRobot' | 'toJet' | 'jetToRobot' | 'toTank' | 'tankToRobot' | 'toHeli' | 'heliToRobot' |
//                  'toDrill' | 'drillToRobot'
//   play(name)     start that fold (only from its starting form; false otherwise)
//   update(dt)     the pose this frame (call after moving the fields below)
//   x, z, yaw      where it is and its heading (rad, 0 = +Z)
//   speed          ground / air speed (m/s): the wheels roll by it, the body leans with its changes
//   alt            the height in the air (m): set it in the jet / helicopter; a fold into one raises it, out lowers it;
//                  the drill alone may go below the floor (alt < 0: it tunnels)
//   pitch, bank    the jet's / helicopter's attitude (rad: nose up, right side down)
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
//   P              world points after update(): foot[2], wheel[6], head, chest, stack[2] (the stacks' tops, the
//                  tank's muzzles), aim[2] (unit: the way each stack points), burner[2], pod[2] / podAim[2] (the
//                  forearms' ends and their way: the helicopter's rocket pods), drill (the drill's tip)

// model units -> metres: the robot ~4 m (8.6 at first: "way too big"; 6 m at 0.7: "make him more smaller";
// 4.6 m at 0.5: "little bit smaller")
export const HAULER_SCALE = 0.43;
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const WHEEL_R = { front: 0.7, rear: 0.66 };
const FORMS = ['robot', 'truck', 'jet', 'tank', 'heli', 'drill'];
const DRILL_W = 26; // the drill's spin (rad/s)
const TAU = Math.PI * 2;
const FADE = 0.22; // s a left attack pose takes to fade out
const ROTOR_W = 16; // the main rotor's speed (rad/s: ~2.5 turns a second, the two blades read as a spin at 30 fps)
const TRACK_HALF = 1.9; // the tank's half track width (model units): the wheels on the outside of a turn run faster
const _Y = new THREE.Vector3(0, 1, 0), _Z = new THREE.Vector3(0, 0, 1), _q = new THREE.Quaternion(), _v = new THREE.Vector3();
const _hub = new THREE.Vector3(...ROTOR_HUB);
// the hurt spheres: [joint, x, y, z (its frame), r (model units), part, damage mult]
const HURT = [
  ['waist', 0, 1.9, 0, 1.3, 'body', 1],
  ['waist', 0, 0.45, 0, 0.95, 'body', 1],
  ['hips', 0, 0, 0, 1.05, 'body', 1],
  ['head', 0, 0, 0, 0.6, 'head', 1.25],
  ['hipL', 0, -1.0, 0, 0.7, 'leg', 0.9],
  ['hipR', 0, -1.0, 0, 0.7, 'leg', 0.9],
  ['knL', 0, -0.95, 0, 0.7, 'leg', 0.9],
  ['knR', 0, -0.95, 0, 0.7, 'leg', 0.9],
  ['elL', 0, -0.9, 0, 0.62, 'arm', 0.9],
  ['elR', 0, -0.9, 0, 0.62, 'arm', 0.9],
];

export class Hauler {
  constructor(game, opts = {}) {
    this.game = game;
    this.opts = opts;
    this.scale = Number.isFinite(opts.scale) && opts.scale > 0.1 && opts.scale < 2 ? opts.scale : HAULER_SCALE;
    this.POSE = makePoses(opts.jet);
    this.MOVING = Object.keys(this.POSE.robot);
    this.x = 0;
    this.z = 0;
    this.yaw = 0;
    this.speed = 0;
    this.alt = 0;
    this.pitch = 0;
    this.bank = 0;
    this.turret = 0;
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
    this._drillA = 0;
    this._drillW = 0;
    this._lamps = 0;
    this._burn = 0;
    this._beats = new Set();
    this.P = {
      foot: [new THREE.Vector3(), new THREE.Vector3()], wheel: [], head: new THREE.Vector3(), chest: new THREE.Vector3(),
      stack: [new THREE.Vector3(), new THREE.Vector3()], aim: [new THREE.Vector3(), new THREE.Vector3()],
      burner: [new THREE.Vector3(), new THREE.Vector3()],
      pod: [new THREE.Vector3(), new THREE.Vector3()], podAim: [new THREE.Vector3(), new THREE.Vector3()],
      drill: new THREE.Vector3(),
      fist: [new THREE.Vector3(), new THREE.Vector3()],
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
    const M = (this.mats = createHaulerMaterials(U, this.opts.paint));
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
      add(grp, W.hub, 'chrome', [side * w * 0.42, 0, 0]);
      for (const l of W.lugs) add(grp, l, 'dark', [side * w * 0.56, 0, 0]);
      grp.userData.side = side > 0 ? 0 : 1;
      this.wheels.push(grp);
      return grp;
    };

    // ---- the pelvis: the front axle in the truck (wheels under fenders on its skirts, the bumper, the
    // lamps and the turn signals in front)
    const hips = joint('hips', body);
    add(hips, box(2.3, 0.85, 1.45, { cut: 0.12 }), 'dark');
    add(hips, box(0.95, 0.9, 0.4, { side: true, top: 0.55, bevel: 0.05 }), 'armor', [0, -0.25, 0.72]);
    add(hips, box(2.9, 0.3, 0.36, { cut: 0.08, bevel: 0.05 }), 'chrome', [0, -0.32, 0.88]);
    add(hips, box(2.4, 0.1, 0.1, { bevel: 0.02 }), 'dark', [0, -0.5, 1.02]);
    for (const sx of [-1, 1]) {
      add(hips, box(0.36, 0.95, 1.6, { side: true, cut: 0.22 }), 'paint', [sx * 1.27, 0.02, 0.12]);
      add(hips, box(0.38, 0.19, 0.08, { bevel: 0.02 }), 'lamp', [sx * 0.72, -0.05, 0.75]);
      add(hips, box(0.14, 0.12, 0.08, { bevel: 0.02 }), 'tail', [sx * 1.28, -0.3, 1.08]);
      wheel(hips, sx > 0 ? 'wfL' : 'wfR', [sx * 1.6, -0.22, 0.2], WHEEL_R.front, 0.5, sx);
      // the front fender: a curved hood over the wheel (a guard on his hip in the robot)
      add(hips, box(0.62, 0.14, 1.0, { bevel: 0.03 }), 'paint', [sx * 1.62, 0.62, 0.2]);
      add(hips, box(0.62, 0.14, 0.62, { bevel: 0.03 }), 'paint', [sx * 1.62, 0.42, 0.82], [0.75, 0, 0]);
      add(hips, box(0.62, 0.14, 0.5, { bevel: 0.03 }), 'paint', [sx * 1.62, 0.48, -0.38], [-0.6, 0, 0]);
    }

    // ---- the torso (the cab): abdomen and grille below, the chest with the windscreen, the roof with its
    // marker lamps and air deflector, the back, the two exhaust stacks behind the shoulders
    const waist = joint('waist', hips);
    add(waist, box(1.7, 0.95, 1.25, { cut: 0.1 }), 'dark', [0, 0.45, 0]);
    add(waist, box(1.6, 1.0, 0.14, { cut: 0.06, bevel: 0.04 }), 'chrome', [0, 0.48, 0.6]);
    for (let i = 0; i < 7; i++) add(waist, box(0.1, 0.82, 0.1, { bevel: 0.02 }), 'dark', [-0.6 + i * 0.2, 0.48, 0.69]);
    add(waist, box(3.0, 1.9, 1.8, { cut: 0.26 }), 'paint', [0, 1.88, 0]);
    add(waist, box(2.5, 0.5, 0.14, { bevel: 0.04 }), 'armor', [0, 1.28, 0.93]);
    for (const sx of [-1, 1]) {
      add(waist, box(1.12, 0.78, 0.1, { bevel: 0.03 }), 'glass', [sx * 0.63, 2.18, 0.9], [-0.12, 0, 0]);
      add(waist, box(0.5, 0.62, 0.72, { cut: 0.08 }), 'dark', [sx * 1.62, 2.32, 0]);
      // the exhaust stack on its own joint at its foot (the tank's cannon: it rises out of the foot, tips
      // over the shoulder and drops level); a muzzle collar at its top
      const stk = joint(sx > 0 ? 'stkL' : 'stkR', waist);
      add(stk, cylinder(0.17, 0.15, 3.5, 10), 'chrome', [0, 1.75, 0]);
      add(stk, cylinder(0.2, 0.2, 0.3, 10), 'dark', [0, 3.55, 0]);
      add(stk, cylinder(0.21, 0.21, 0.12, 10), 'dark', [0, 1.0, 0]);
      add(waist, box(0.4, 0.5, 0.36, { bevel: 0.04 }), 'dark', [sx * 1.5, 1.4, -0.78]);
      // side mirrors on stalks (the cab's ears)
      add(waist, box(0.08, 0.08, 0.5, { bevel: 0.02 }), 'dark', [sx * 1.62, 2.6, 0.75]);
      add(waist, box(0.12, 0.42, 0.22, { bevel: 0.03 }), 'chrome', [sx * 1.68, 2.55, 1.0]);
    }
    add(waist, box(2.7, 0.2, 1.55, { bevel: 0.05 }), 'armor', [0, 2.9, -0.04]);
    for (let i = 0; i < 5; i++) add(waist, box(0.14, 0.1, 0.1, { bevel: 0.02 }), 'lamp', [-0.7 + i * 0.35, 3.03, 0.62]);
    // the roof's air deflector: a raked wedge behind the lamps (a collar behind his head in the robot)
    add(waist, box(2.4, 0.62, 0.9, { side: true, top: 0.35, bevel: 0.04 }), 'armor', [0, 3.3, -0.42]);
    add(waist, box(2.5, 1.55, 0.36, { cut: 0.14 }), 'armor', [0, 1.92, -0.92]);

    // ---- the nose cone (the jet's): carried down the back in the robot and the truck, flipped forward
    // over the sunk head in the jet; a canopy on its top
    const nose = joint('nose', waist);
    add(nose, box(1.2, 2.3, 0.72, { side: true, top: 0.3, cut: 0.1 }), 'paint', [0, 1.15, -0.2]);
    add(nose, box(0.62, 0.8, 0.3, { side: true, top: 0.3, bevel: 0.03 }), 'dark', [0, 2.55, -0.42]);
    add(nose, box(0.78, 1.2, 0.3, { side: true, top: 0.45, bevel: 0.03 }), 'glass', [0, 0.85, -0.6]);
    add(nose, box(1.0, 0.12, 0.08, { bevel: 0.02 }), 'dark', [0, 0.15, -0.58]);

    // ---- the drill bit (kept small inside the abdomen and chest; it slides out of the neck and grows to size in
    // the drill): a steel cone, three spiral flutes round it, a collar at its root
    const drill = joint('drill', waist);
    add(drill, cylinder(0.85, 0.06, 3.0, 12), 'chrome', [0, 1.5, 0]);
    add(drill, cylinder(0.95, 0.95, 0.26, 12), 'dark', [0, 0.12, 0]);
    for (let f = 0; f < 3; f++) {
      for (let i = 0; i < 10; i++) {
        const t = (i + 0.5) / 10, a = t * Math.PI * 4 + (f * Math.PI * 2) / 3, r = 0.85 * (1 - t) + 0.06 * t + 0.05;
        add(drill, box(0.14, 0.12, 0.42 * (1 - t * 0.6), { bevel: 0.03 }), 'dark', [Math.cos(a) * r, 0.2 + t * 2.6, Math.sin(a) * r], [0.5, -a, 0]);
      }
    }

    // ---- the head (sinks into the chest in the truck and the jet)
    const neck = joint('neck', waist);
    add(neck, box(0.45, 0.5, 0.45, { bevel: 0.04 }), 'dark', [0, 0.15, 0]);
    const head = new THREE.Group();
    head.position.set(0, 0.62, 0);
    head.scale.setScalar(1.22); // (a robot's small head, but it must read at the game camera)
    neck.add(head);
    this.head = head;
    add(head, box(0.86, 0.86, 0.9, { cut: 0.16 }), 'armor', [0, 0.05, 0]);
    add(head, box(0.62, 0.45, 0.12, { bevel: 0.03 }), 'dark', [0, -0.12, 0.45]);
    add(head, box(0.38, 0.2, 0.08, { bevel: 0.02 }), 'chrome', [0, -0.24, 0.52]);
    add(head, box(0.13, 0.5, 0.72, { side: true, top: 0.5, bevel: 0.03 }), 'paint', [0, 0.6, 0.04]);
    for (const sx of [-1, 1]) {
      add(head, box(0.1, 0.75, 0.13, { bevel: 0.02 }), 'paint', [sx * 0.5, 0.42, -0.08], [-0.25, 0, -sx * 0.38]);
      add(head, box(0.12, 0.62, 0.62, { side: true, cut: 0.12, bevel: 0.03 }), 'armor', [sx * 0.47, -0.06, 0.08]);
    }
    const visor = joint('visor', head);
    add(visor, box(0.64, 0.12, 0.08, { bevel: 0.02 }), 'lamp', [0, 0.12, 0.47]);

    for (const sx of [-1, 1]) {
      const L = sx > 0 ? 'L' : 'R';
      // ---- the arm: the shoulder (its pad), the upper arm, the elbow, a heavy forearm with a fuel tank on
      // its outer face (the truck's tanks; the jet's side pods), the fist that slides into it
      const sh = joint('sh' + L, waist);
      const pad = joint('pad' + L, sh);
      add(pad, box(1.3, 0.78, 1.5, { cut: 0.26 }), 'paint', [sx * 0.16, 0.05, 0]);
      add(pad, box(1.0, 0.14, 1.2, { bevel: 0.03 }), 'armor', [sx * 0.16, 0.48, 0]);
      add(sh, box(0.78, 1.6, 0.82, { cut: 0.1 }), 'armor', [0, -0.95, 0]);
      const el = joint('el' + L, sh);
      add(el, box(0.62, 0.62, 0.62, { cut: 0.12 }), 'dark');
      add(el, box(0.98, 1.55, 0.98, { cut: 0.14 }), 'paint', [0, -0.88, 0]);
      add(el, cylinder(0.27, 0.27, 1.2, 10), 'chrome', [sx * 0.6, -0.85, 0.08]);
      for (const ty of [-0.4, -1.3]) add(el, cylinder(0.29, 0.29, 0.08, 10), 'dark', [sx * 0.6, ty, 0.08]);
      const fist = joint('fist' + L, el);
      add(fist, box(0.82, 0.76, 0.84, { cut: 0.1 }), 'dark', [0, -0.3, 0]);
      for (let i = 0; i < 4; i++) add(fist, box(0.16, 0.2, 0.22, { bevel: 0.03 }), 'chrome', [-0.27 + i * 0.18, -0.5, 0.36]);
      add(fist, box(0.2, 0.36, 0.26, { bevel: 0.03 }), 'armor', [-sx * 0.42, -0.2, 0.24]);

      // ---- the leg: the thigh, the knee, the shin (two wheels under a mudguard: the rear axles), a tail
      // fin folded on the calf (raised in the jet), the foot (the truck's tail, the jet's nozzle)
      const hip = joint('hip' + L, hips);
      add(hip, box(0.66, 0.66, 0.66, { cut: 0.14 }), 'dark');
      add(hip, box(0.98, 1.7, 1.02, { cut: 0.12 }), 'armor', [0, -1.0, 0]);
      add(hip, box(0.12, 1.2, 0.8, { side: true, cut: 0.12, bevel: 0.03 }), 'paint', [sx * 0.52, -1.0, 0]);
      const kn = joint('kn' + L, hip);
      add(kn, box(0.6, 0.6, 0.6, { cut: 0.12 }), 'dark');
      add(kn, box(0.8, 0.62, 0.45, { side: true, cut: 0.14 }), 'armor', [0, 0, 0.5]);
      add(kn, box(1.06, 1.72, 1.15, { cut: 0.16 }), 'paint', [0, -0.95, -0.05]);
      add(kn, box(0.84, 1.3, 0.16, { bevel: 0.04 }), 'armor', [0, -0.9, -0.66]);
      wheel(kn, 'w1' + L, [sx * 0.8, -0.5, -0.04], WHEEL_R.rear, 0.46, sx);
      wheel(kn, 'w2' + L, [sx * 0.8, -1.42, -0.04], WHEEL_R.rear, 0.46, sx);
      add(kn, box(0.56, 2.3, 0.12, { cut: 0.05, bevel: 0.03 }), 'paint', [sx * 0.82, -0.96, -0.76]);
      const finJ = joint('fin' + L, kn);
      add(finJ, box(0.1, 1.05, 1.3, { side: true, top: 0.5, bevel: 0.03 }), 'paint', [0, 0, -0.62], [-Math.PI / 2, 0, 0]);
      add(finJ, box(0.12, 0.3, 0.9, { bevel: 0.02 }), 'dark', [0, -0.35, -0.55]);
      const an = joint('an' + L, kn);
      add(an, box(0.5, 0.5, 0.5, { cut: 0.1 }), 'dark');
      add(an, box(0.98, 0.48, 1.75, { side: true, top: 0.72, cut: 0.1 }), 'dark', [0, -0.2, 0.36]);
      add(an, box(0.9, 0.24, 0.5, { side: true, top: 0.6, bevel: 0.04 }), 'armor', [0, 0.0, 0.95]);
      for (const tx of [-1, 1]) add(an, box(0.24, 0.08, 0.14, { bevel: 0.02 }), 'tail', [tx * 0.25, 0.06, 0.62]);
      add(an, box(0.7, 0.36, 0.06, { bevel: 0.02 }), 'burn', [0, -0.2, 1.24]);

      // ---- the back plate (the truck's deck, the jet's wing) hinged low on the back, its extension
      // stacked behind it
      const bp = joint('bp' + L, waist);
      add(bp, box(1.32, 2.5, 0.22, { cut: 0.12 }), 'armor', [0, 1.25, 0]);
      // the hinge boss at its root (the helicopter's rotor hub: the two meet over the spine)
      add(bp, cylinder(0.34, 0.3, 0.55, 10), 'dark', [0, -0.18, 0.14], [Math.PI / 2, 0, 0]);
      // the inner face's cross ribs: the truck's ribbed deck, the tank's track shoes (hidden on the robot's back)
      for (let i = 0; i < 8; i++) add(bp, box(1.24, 0.11, 0.08, { bevel: 0.025 }), 'dark', [0, 0.2 + i * 0.3, 0.14]);
      add(bp, box(0.1, 2.3, 0.08, { bevel: 0.02 }), 'paint', [sx * 0.62, 1.25, -0.13]);
      const bx = joint('bx' + L, bp);
      add(bx, box(1.26, 2.4, 0.18, { cut: 0.1 }), 'armor', [0, 1.2, 0]);
      for (let i = 0; i < 8; i++) add(bx, box(1.2, 0.11, 0.08, { bevel: 0.025 }), 'dark', [0, 0.15 + i * 0.3, 0.12]);
      add(bx, box(0.3, 0.12, 0.06, { bevel: 0.02 }), 'tail', [sx * 0.45, 2.3, -0.1]);
    }

    this._applyPose();
    root.visible = false;
    g.scene?.add?.(root);
    root.updateMatrixWorld(true);
    markCaster(root);
    this.batch = U ? batchRigid(U, root) : null;
  }

  // ---------------------------------------------------------------- the surface
  show(x, z, yaw = 0) {
    this.visible = true;
    this.x = fin(x);
    this.z = fin(z);
    this.yaw = fin(yaw);
    if (this.root) this.root.visible = true;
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
    const back = { jet: 'jetToRobot', tank: 'tankToRobot', heli: 'heliToRobot', drill: 'drillToRobot' };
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
    const wheelsOn = this.mode === 'truck' || this.mode === 'tank' || this.mode === 'drill' || (clip && win(clip.wheels));
    // (the turn rate from the heading: the tank turns in place on its tracks, one side forward, one back)
    let yawRate = 0;
    if (this._prevYaw !== null && dt > 0) yawRate = (fin(this.yaw) - this._prevYaw) / dt;
    this._prevYaw = fin(this.yaw);
    if (wheelsOn) {
      const half = this.target === 'tank' ? TRACK_HALF : 1.4;
      for (let s = 0; s < 2; s++) this._wheelA[s] += ((this.speed - yawRate * (s ? -half : half) * this.scale) * dt) / (WHEEL_R.rear * this.scale);
    }
    for (let s = 0; s < 2; s++) this._recoil[s] = Math.max(0, this._recoil[s] - dt * 2.2);
    // the attack pose's clock (only over the robot); the walk's stride runs with the ground covered
    if (this.act) {
      this.act.t += dt * this.act.rate;
      if (this.mode !== 'robot' || this.act.t >= this.act.def.dur) this.act = null;
    }
    if (this._fade && (this._fade.w -= dt / FADE) <= 0) this._fade = null;
    const wv = this.mode === 'robot' ? Math.hypot(fin(this.walk), fin(this.side)) : 0;
    this._walkP += (wv * dt * 2.6) / Math.max(0.2, this.scale / 0.43) * (fin(this.walk) < -0.1 ? -1 : 1);
    this._walkA += (Math.min(1, wv / 2) - this._walkA) * Math.min(1, dt * 6);
    // the drill spins in its form, spins up at the end of the fold into it and runs down in the fold out
    const bore = this.mode === 'drill' || (clip?.spin !== undefined && this.clipT >= clip.spin) || (this.mode === 'drillToRobot' && this.clipT < 0.35);
    this._drillW += ((bore ? DRILL_W : 0) - this._drillW) * Math.min(1, dt * (bore ? 2.5 : 5));
    this._drillA = (this._drillA + this._drillW * dt) % TAU;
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
    const ground = this.target === 'truck' || this.target === 'tank' || this.target === 'drill' ? 1 : 0;
    const want = ground * Math.max(-0.08, Math.min(0.08, acc * -0.012));
    this._leanV += ((want - this._lean) * 90 - this._leanV * 12) * dt;
    this._lean += this._leanV * dt;
    this._applyPose();
    for (const w of this.wheels) w.rotation.x = this._wheelA[w.userData.side];
    // the lamps (the truck's, the jet's), the visor (the robot's), the engines (the jet's)
    const lampsOn = (this.mode !== 'robot' && FORMS.includes(this.mode)) || (clip && win(clip.lamps));
    this._lamps += ((lampsOn ? 1 : 0.25) - this._lamps) * Math.min(1, dt * 14);
    const burnOn = this.mode === 'jet' || (clip && win(clip.burn));
    this._burn += ((burnOn ? 1 : 0) - this._burn) * Math.min(1, dt * (burnOn ? 10 : 4));
    const M = this.mats;
    M.lamp.uniforms.uGlow.value = 0.6 + 0.6 * this._lamps;
    M.tail.uniforms.uGlow.value = 0.15 + 0.85 * this._lamps;
    M.burn.uniforms.uGlow.value = 0.05 + 1.2 * this._burn * (0.85 + 0.15 * Math.sin(this.t * 41));
    // stage: where, and the robot's lean toward the camera (the landmarks' rule, as the fox spirit: the
    // camera looks ~58 degrees down and squashes anything upright, so the ROBOT leans its top away from the
    // camera, which looks north, and is drawn a little taller; the vehicles are as they are)
    const rk = this.formK('robot');
    const R = this.root;
    R.position.set(this.x, Math.max(this.target === 'drill' ? -12 : 0, fin(this.alt)), this.z);
    R.rotation.set(-0.2 * rk, 0, 0);
    R.scale.set(1, 1 + 0.08 * rk, 1);
    // body: the heading, and the jet's attitude (none on the ground)
    const air = this.formK('jet') + this.formK('heli') + this.formK('drill');
    this.body.rotation.set(-fin(this.pitch) * air, fin(this.yaw), fin(this.bank) * air);
    R.updateMatrixWorld(true);
    this._points();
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
      const sa = a.s ?? 1, sb = b.s ?? 1;
      o.scale.setScalar(Math.max(1e-3, sa + (sb - sa) * Math.min(1, Math.max(0, k))));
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
    } else if (this.mode === 'truck' || this.mode === 'tank' || this.mode === 'drill') {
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
    J.drill.rotation.y += this._drillA;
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
      if (k > 0 && tk) J[s ? 'stkR' : 'stkL'].translateY(-0.95 * Math.pow(k, 0.6) * (k > 0.92 ? (1 - k) / 0.08 : 1));
    }
  }

  _points() {
    const P = this.P, J = this.J;
    J.anL.localToWorld(P.foot[0].set(0, -0.4, 0.4));
    J.anR.localToWorld(P.foot[1].set(0, -0.4, 0.4));
    J.anL.localToWorld(P.burner[0].set(0, -0.2, 1.4));
    J.anR.localToWorld(P.burner[1].set(0, -0.2, 1.4));
    for (let s = 0; s < 2; s++) {
      const o = J[s ? 'stkR' : 'stkL'];
      o.localToWorld(P.stack[s].set(0, 3.75, 0));
      o.localToWorld(_v.set(0, 0, 0));
      P.aim[s].subVectors(P.stack[s], _v).normalize();
      const e = J[s ? 'elR' : 'elL'];
      e.localToWorld(P.pod[s].set(0, -1.75, 0));
      e.localToWorld(_v.set(0, -0.6, 0));
      P.podAim[s].subVectors(P.pod[s], _v).normalize();
    }
    this.head.localToWorld(P.head.set(0, 0, 0));
    J.fistL.localToWorld(P.fist[0].set(0, -0.45, 0));
    J.fistR.localToWorld(P.fist[1].set(0, -0.45, 0));
    J.drill.localToWorld(P.drill.set(0, 3.0, 0));
    J.waist.localToWorld(P.chest.set(0, 1.9, 0.9));
    for (let i = 0; i < this.wheels.length; i++) {
      if (!P.wheel[i]) P.wheel[i] = new THREE.Vector3();
      this.wheels[i].localToWorld(P.wheel[i].set(0, 0, 0));
    }
  }
}
