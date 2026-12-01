import * as THREE from 'three';
import { batchRigid } from '../../../render/rigidBatch.js';
import { markCaster } from '../../../render/pipeline.js';
import { box, cylinder, finish, wheelParts, createHaulerMaterials } from './parts.js';
import { POSE, TO_TRUCK, TO_ROBOT, sampleKeys } from './fold.js';

// The Hauler (a PROTOTYPE, ADR-hauler-proto): a robot about 8.6 m tall that folds into a cab-over truck
// and back. Only the body and the fold: no fight, no colliders, no hurt spheres, not a boss yet. Shown by
// the dev showcase (`?hauler`, dev/haulerShow.js) beside the hero, at true scale.
//
// Every part is a rigid plate on a joint (parts.js); the fold moves joints only (fold.js): no part ever
// appears, vanishes or melts into another. Three hidden helpers: the head sinks INTO the chest, the
// fists slide into the forearms, the deck's extension slides out from under the back plates.
//
// Surface:
//   new Hauler(game)          built once, hidden (show() it)
//   show(x, z, yaw) / hide()
//   mode                      'robot' | 'truck' | 'toTruck' | 'toRobot'
//   fold() / unfold()         start the fold to the truck / back to the robot (ignored mid-fold)
//   update(dt)                the pose this frame (call after moving x / z / yaw / speed)
//   x, z, yaw, speed          where it is, its heading (rad, 0 = +Z), its ground speed (m/s; the
//                             wheels roll by it, the body leans with its changes)
//   onBeat(name)              optional callback: 'land' (the truck lands on its wheels), 'plant' (the
//                             robot's feet take its weight), 'lamps', 'visor'
//   P                         world points after update(): foot[2], wheel[6], head, chest

const ease = (u) => u * u * (3 - 2 * u);
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const MOVING = Object.keys(POSE.robot);
const WHEEL_R = { front: 0.7, rear: 0.66 };

export class Hauler {
  constructor(game) {
    this.game = game;
    this.x = 0;
    this.z = 0;
    this.yaw = 0;
    this.speed = 0;
    this.mode = 'robot';
    this.clipT = 0;
    this.t = 0;
    this.visible = false;
    this.onBeat = null;
    this._lean = 0;
    this._leanV = 0;
    this._prevSpeed = 0;
    this._roll = 0;
    this._wheelA = 0;
    this._lamps = 0;
    this._beats = new Set();
    this.P = { foot: [new THREE.Vector3(), new THREE.Vector3()], wheel: [], head: new THREE.Vector3(), chest: new THREE.Vector3() };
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
    const root = (this.root = new THREE.Group());
    root.name = 'hauler';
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
      this.wheels.push(grp);
      return grp;
    };

    // ---- the pelvis: the front axle in the truck (wheels on its skirts, the bumper and lamps in front)
    const hips = joint('hips', root);
    add(hips, box(2.3, 0.85, 1.45, { cut: 0.12 }), 'dark');
    add(hips, box(0.95, 0.9, 0.4, { side: true, top: 0.55, bevel: 0.05 }), 'armor', [0, -0.25, 0.72]);
    add(hips, box(2.7, 0.26, 0.32, { bevel: 0.05 }), 'chrome', [0, -0.32, 0.86]);
    for (const sx of [-1, 1]) {
      add(hips, box(0.36, 0.95, 1.6, { side: true, cut: 0.22 }), 'paint', [sx * 1.27, 0.02, 0.12]);
      add(hips, box(0.34, 0.17, 0.08, { bevel: 0.02 }), 'lamp', [sx * 0.72, -0.05, 0.75]);
      wheel(hips, sx > 0 ? 'wfL' : 'wfR', [sx * 1.6, -0.22, 0.2], WHEEL_R.front, 0.5, sx);
    }

    // ---- the torso (the cab): abdomen and grille below, the chest with the windscreen, the roof with its
    // marker lamps, the back, the two exhaust stacks behind the shoulders
    const waist = joint('waist', hips);
    add(waist, box(1.7, 0.95, 1.25, { cut: 0.1 }), 'dark', [0, 0.45, 0]);
    add(waist, box(1.5, 0.95, 0.12, { bevel: 0.04 }), 'armor', [0, 0.48, 0.6]);
    for (let i = 0; i < 5; i++) add(waist, box(0.1, 0.8, 0.1, { bevel: 0.02 }), 'chrome', [-0.5 + i * 0.25, 0.48, 0.68]);
    add(waist, box(3.0, 1.9, 1.8, { cut: 0.26 }), 'paint', [0, 1.88, 0]);
    add(waist, box(2.5, 0.5, 0.14, { bevel: 0.04 }), 'armor', [0, 1.28, 0.93]);
    for (const sx of [-1, 1]) {
      add(waist, box(1.12, 0.78, 0.1, { bevel: 0.03 }), 'glass', [sx * 0.63, 2.18, 0.9], [-0.12, 0, 0]);
      add(waist, box(0.5, 0.62, 0.72, { cut: 0.08 }), 'dark', [sx * 1.62, 2.32, 0]);
      // the exhaust stacks: from the back of the shoulders up past the head
      add(waist, cylinder(0.17, 0.15, 3.5, 10), 'chrome', [sx * 1.5, 2.9, -0.78]);
      add(waist, cylinder(0.2, 0.2, 0.3, 10), 'dark', [sx * 1.5, 4.7, -0.78]);
      add(waist, box(0.4, 0.5, 0.36, { bevel: 0.04 }), 'dark', [sx * 1.5, 1.4, -0.78]);
    }
    add(waist, box(2.7, 0.2, 1.55, { bevel: 0.05 }), 'armor', [0, 2.9, -0.04]);
    for (let i = 0; i < 5; i++) add(waist, box(0.14, 0.1, 0.1, { bevel: 0.02 }), 'lamp', [-0.7 + i * 0.35, 3.03, 0.62]);
    add(waist, box(2.5, 1.55, 0.36, { cut: 0.14 }), 'armor', [0, 1.92, -0.92]);

    // ---- the head (sinks into the chest in the truck): a helmet with a crest and swept antennae, a dark
    // face, a mouth plate, a visor that burns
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

    // ---- the arms: the shoulder (its pad lifts and turns as the cab's side), the upper arm, the elbow,
    // a heavy forearm (the deck's side rail in the truck), the fist that slides into it
    for (const sx of [-1, 1]) {
      const L = sx > 0 ? 'L' : 'R';
      const sh = joint('sh' + L, waist);
      const pad = joint('pad' + L, sh);
      add(pad, box(1.3, 0.78, 1.5, { cut: 0.26 }), 'paint', [sx * 0.16, 0.05, 0]);
      add(pad, box(1.0, 0.14, 1.2, { bevel: 0.03 }), 'armor', [sx * 0.16, 0.48, 0]);
      add(sh, box(0.78, 1.6, 0.82, { cut: 0.1 }), 'armor', [0, -0.95, 0]);
      const el = joint('el' + L, sh);
      add(el, box(0.62, 0.62, 0.62, { cut: 0.12 }), 'dark');
      add(el, box(0.98, 1.55, 0.98, { cut: 0.14 }), 'paint', [0, -0.88, 0]);
      add(el, box(0.12, 1.2, 0.72, { side: true, cut: 0.12, bevel: 0.03 }), 'armor', [sx * 0.52, -0.88, 0]);
      const fist = joint('fist' + L, el);
      add(fist, box(0.82, 0.76, 0.84, { cut: 0.1 }), 'dark', [0, -0.3, 0]);
      for (let i = 0; i < 4; i++) add(fist, box(0.16, 0.2, 0.22, { bevel: 0.03 }), 'chrome', [-0.27 + i * 0.18, -0.5, 0.36]);
      add(fist, box(0.2, 0.36, 0.26, { bevel: 0.03 }), 'armor', [-sx * 0.42, -0.2, 0.24]);

      // ---- the leg: the thigh, the knee, the shin (two wheels on its outer side: the rear axles), the
      // foot (stands up as the truck's tail, its lamps red)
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
      const an = joint('an' + L, kn);
      add(an, box(0.5, 0.5, 0.5, { cut: 0.1 }), 'dark');
      add(an, box(0.98, 0.48, 1.75, { side: true, top: 0.72, cut: 0.1 }), 'dark', [0, -0.2, 0.36]);
      add(an, box(0.9, 0.24, 0.5, { side: true, top: 0.6, bevel: 0.04 }), 'armor', [0, 0.0, 0.95]);
      for (const tx of [-1, 1]) add(an, box(0.24, 0.08, 0.14, { bevel: 0.02 }), 'tail', [tx * 0.25, 0.06, 0.62]);

      // ---- the back plate (the truck's deck) hinged low on the back, its extension stacked behind it
      const bp = joint('bp' + L, waist);
      add(bp, box(1.32, 2.5, 0.22, { cut: 0.12 }), 'armor', [0, 1.25, 0]);
      for (let i = 0; i < 3; i++) add(bp, box(1.1, 0.12, 0.06, { bevel: 0.02 }), 'paint', [0, 0.5 + i * 0.75, 0.13]);
      const bx = joint('bx' + L, bp);
      add(bx, box(1.26, 2.4, 0.18, { cut: 0.1 }), 'armor', [0, 1.2, 0]);
      for (let i = 0; i < 3; i++) add(bx, box(1.05, 0.1, 0.06, { bevel: 0.02 }), 'armor', [0, 0.45 + i * 0.75, 0.1]);
    }

    // the rest pose, the batch (one draw call per material), the shadow
    this._applyPose(null, 0);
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

  fold() {
    if (this.mode !== 'robot') return false;
    this.mode = 'toTruck';
    this.clipT = 0;
    this._beats.clear();
    return true;
  }

  unfold() {
    if (this.mode !== 'truck') return false;
    this.mode = 'toRobot';
    this.clipT = 0;
    this._beats.clear();
    return true;
  }

  /** 0 = the robot, 1 = the truck, between: mid-fold (for the show's pacing). */
  get truckness() {
    if (this.mode === 'truck') return 1;
    if (this.mode === 'robot') return 0;
    const c = this.mode === 'toTruck' ? TO_TRUCK : TO_ROBOT;
    const u = Math.min(1, this.clipT / c.dur);
    return this.mode === 'toTruck' ? u : 1 - u;
  }

  update(dt) {
    if (!this.visible || !this.root) return;
    dt = Math.max(0, Math.min(0.1, fin(dt)));
    this.t += dt;
    let clip = null;
    if (this.mode === 'toTruck' || this.mode === 'toRobot') {
      clip = this.mode === 'toTruck' ? TO_TRUCK : TO_ROBOT;
      this.clipT += dt;
      if (this.clipT >= clip.dur) {
        this.mode = this.mode === 'toTruck' ? 'truck' : 'robot';
        clip = null;
      }
    }
    // the beats the show hangs effects on
    if (clip === TO_TRUCK) {
      this._beat('land', 0.98);
      this._beat('lamps', TO_TRUCK.lampsOn);
    } else if (clip === TO_ROBOT) {
      this._beat('plant', 1.02);
      this._beat('visor', 1.45);
    }
    // the wheels: they roll with the ground speed while they are on it
    const wheelsOn = this.mode === 'truck' || (clip === TO_TRUCK && this.clipT >= TO_TRUCK.wheelsOn) || (clip === TO_ROBOT && this.clipT < TO_ROBOT.wheelsOff);
    if (wheelsOn) this._wheelA += (this.speed * dt) / WHEEL_R.rear;
    for (const w of this.wheels) w.rotation.x = this._wheelA;
    // the body leans with the speed's changes (a damped spring: the nose dips braking, lifts
    // accelerating) and rolls out of a turn
    const acc = dt > 0 ? (this.speed - this._prevSpeed) / dt : 0;
    this._prevSpeed = this.speed;
    const want = Math.max(-0.08, Math.min(0.08, acc * -0.012));
    this._leanV += ((want - this._lean) * 90 - this._leanV * 12) * dt;
    this._lean += this._leanV * dt;
    this._applyPose(clip, this.clipT);
    // the lamps: on in the truck, the visor on in the robot
    const lampsWant = this.mode === 'truck' || (clip === TO_TRUCK && this.clipT >= TO_TRUCK.lampsOn) || (clip === TO_ROBOT && this.clipT < TO_ROBOT.lampsOff) ? 1 : 0.25;
    this._lamps += (lampsWant - this._lamps) * Math.min(1, dt * 14);
    const M = this.mats;
    M.lamp.uniforms.uGlow.value = 0.6 + 0.6 * this._lamps;
    M.tail.uniforms.uGlow.value = 0.15 + 0.85 * this._lamps;
    const R = this.root;
    R.position.set(this.x, 0, this.z);
    // (the landmarks' rule, as the fox spirit: the camera looks ~58 degrees down and squashes anything
    // upright, so the ROBOT is drawn a little taller and leans its top away from the camera, which
    // looks north; the truck lies flat as it is)
    const rk = 1 - this.truckness;
    R.rotation.order = 'XYZ';
    R.rotation.set(-0.24 * rk, this.yaw, 0);
    R.scale.set(1, 1 + 0.1 * rk, 1);
    R.updateMatrixWorld(true);
    this._points();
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
  _applyPose(clip, t) {
    const R = POSE.robot, T = POSE.truck, J = this.J;
    const base = this.mode === 'truck' ? 1 : 0;
    // the blend weight per joint this frame
    const w = this._w ?? (this._w = {});
    for (const n of MOVING) w[n] = base;
    if (clip) {
      for (const tr of clip.tracks) {
        if (!tr.j) continue;
        const v = sampleKeys(tr.keys, t);
        for (const n of tr.j) w[n] = v;
      }
    }
    for (const n of MOVING) {
      const o = J[n];
      if (!o) continue;
      const a = R[n], b = T[n], k = w[n];
      o.position.set(a.p[0] + (b.p[0] - a.p[0]) * k, a.p[1] + (b.p[1] - a.p[1]) * k, a.p[2] + (b.p[2] - a.p[2]) * k);
      o.rotation.set(a.r[0] + (b.r[0] - a.r[0]) * k, a.r[1] + (b.r[1] - a.r[1]) * k, a.r[2] + (b.r[2] - a.r[2]) * k);
      const sa = a.s ?? 1, sb = b.s ?? 1;
      o.scale.setScalar(Math.max(1e-3, sa + (sb - sa) * Math.min(1, Math.max(0, k))));
    }
    // the clip's offsets on top
    if (clip) {
      for (const tr of clip.tracks) {
        if (!tr.add) continue;
        const [n, ch, ax] = tr.add, o = J[n];
        if (!o) continue;
        const v = sampleKeys(tr.keys, t);
        if (ch === 'p') o.position.setComponent(ax, o.position.getComponent(ax) + v);
        else o.rotation[ax === 0 ? 'x' : ax === 1 ? 'y' : 'z'] += v;
      }
    }
    // alive: the robot breathes and its head looks about; the truck's engine shivers in it
    const tt = this.t;
    const robotK = this.mode === 'robot' ? 1 : 0, truckK = this.mode === 'truck' ? 1 : 0;
    if (robotK) {
      J.waist.rotation.x += 0.025 * Math.sin(tt * 1.3);
      J.hips.position.y += 0.03 * Math.sin(tt * 1.3 + 0.6);
      J.neck.rotation.y += 0.22 * Math.sin(tt * 0.37) * Math.sin(tt * 0.23 + 1);
      J.shL.rotation.z += 0.03 * Math.sin(tt * 1.3 + 0.3);
      J.shR.rotation.z -= 0.03 * Math.sin(tt * 1.3 + 0.3);
    }
    if (truckK) {
      J.hips.position.y += 0.012 * Math.sin(tt * 47) * (0.4 + 0.6 * Math.min(1, Math.abs(this.speed) / 6));
      J.waist.position.y += 0.008 * Math.sin(tt * 31 + 1);
    }
    J.hips.rotation.x += this._lean;
  }

  _points() {
    const P = this.P;
    this.J.anL.localToWorld(P.foot[0].set(0, -0.4, 0.4));
    this.J.anR.localToWorld(P.foot[1].set(0, -0.4, 0.4));
    this.head.localToWorld(P.head.set(0, 0, 0));
    this.J.waist.localToWorld(P.chest.set(0, 1.9, 0.9));
    for (let i = 0; i < this.wheels.length; i++) {
      if (!P.wheel[i]) P.wheel[i] = new THREE.Vector3();
      this.wheels[i].localToWorld(P.wheel[i].set(0, 0, 0));
    }
  }
}
