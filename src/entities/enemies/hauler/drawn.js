import * as THREE from 'three';
import { DrawnRobot } from './drawnRobot.js';
import { DrawnFold } from './drawnFold.js';

// THE HAULER'S DRAWN BODY (`?anatomy=`, the piece `hauler`; ADR-boss-anatomy). The joints of the block rig and of the Tripo
// robot (hauler.js, tripo.js) stay what the fight is played on: they are posed first, every frame, exactly as before, and
// the fists, feet, heels, chest, launch cells and hurt spheres are read off them. This is a second set of the same joints,
// for the eye only: while the piece is on, his plates hang on these, and they may stand elsewhere.
//
//   update(dt)  at the end of Hauler.update, when everything the fight reads is final
//   dispose()   the plates go back to their own joints (the piece can be flipped in the middle of a fight)
//   bones, J, head   the drawn joints, under the names of the old ones; twin(joint) an old one's
//   tail        how much higher than the fight has them the missile's nozzles are drawn (its fire comes out there)
//   exact       a copy of the old joints and nothing else (the test's: the figure must be the old one to the last digit)
//
// Nothing here is read by the fight, nothing calls Math.random and nothing is allocated in a frame.

/** Runs `fn` on a random stream of its own: three names every object with a uuid drawn from Math.random, and the seeded
 *  fights roll on that stream. */
function apart(fn) {
  const was = Math.random;
  let s = 0x5bd1e995;
  Math.random = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  try {
    return fn();
  } finally {
    Math.random = was;
  }
}

const group = (name, parent, own = true) => {
  const g = new THREE.Group();
  g.name = name;
  g.matrixAutoUpdate = own;
  parent?.add(g);
  return g;
};

export class HaulerDrawn {
  constructor(h) {
    this.h = h;
    this.exact = false;
    this.idle = false;
    apart(() => this._build());
    this._take();
  }

  // ---------------------------------------------------------------- the second set of joints
  _build() {
    const h = this.h, T = h.tripo, self = this;
    // the stage undoes the root's own place and stretch: everything under it is placed in the world
    const stage = (this.stage = group('hauler:drawn', h.root, false));
    // (the root's matrices are brought up to date before the fight reads its points: these are not final then)
    stage.updateMatrixWorld = function (force) {
      if (!self.idle) THREE.Object3D.prototype.updateMatrixWorld.call(this, force);
    };
    this.pairs = []; // [the old joint, its twin]
    this.of = new Map(); // the old joint -> its twin
    this.cargo = []; // [the old joint, the group its plates hang in now, the plates]
    const muzzle = new Set(h.cannonVisual?.segments ?? []); // (the cannon's own groups go along with the arm's plates)
    const twin = (a, parent) => {
      const d = group(a.name, parent);
      d.art = null;
      const plates = a.children.filter((c) => c.isMesh || muzzle.has(c));
      if (plates.length) {
        d.art = group(`${a.name}:art`, d);
        this.cargo.push([a, d.art, plates]);
      }
      this.pairs.push([a, d]);
      this.of.set(a, d);
      return d;
    };
    // the robot
    this.robot = group('hauler:drawnRobot', stage, false);
    this.bones = [];
    this.index = T.index;
    for (let i = 0; i < T.bones.length; i++) {
      const p = T.parentI[i];
      this.bones.push(twin(T.bones[i], p >= 0 ? this.bones[p] : this.robot));
    }
    // the block rig: the forms and the folds
    this.block = group('hauler:drawnBlock', stage, false);
    this.J = {};
    this.nodes = []; // (its joints, a parent before what it carries)
    const named = new Map(Object.entries(h.J).map(([n, o]) => [o, n]));
    const copy = (a, parent) => {
      const d = twin(a, parent), n = named.get(a);
      this.nodes.push(d);
      if (n) this.J[n] = d;
      if (a === h.head) this.head = d;
      for (const c of a.children) if (!c.isMesh && !muzzle.has(c)) copy(c, d);
      return d;
    };
    copy(h.J.hips, this.block);
    this.body = new DrawnRobot(this);
    this.fold = new DrawnFold(this);
  }

  _take() {
    for (const [, art, plates] of this.cargo) for (const m of plates) art.add(m);
    const c = this.h.cannonVisual;
    if (c) this._cannon = [c.upper, c.lower, c.hand], ([c.upper, c.lower, c.hand] = ['RightArm', 'RightForeArm', 'RightHand'].map((n) => this.bones[this.index[n]]));
  }

  /** He is put down somewhere: the drawn body starts over there. */
  restart() {
    this.body.live = false;
    this.fold.restart();
  }

  /** He slides on his feet on purpose (out of a run on wheels). */
  get skid() {
    return this.fold.skid;
  }

  /** An old joint's drawn twin. */
  twin(a) {
    return this.of.get(a);
  }

  dispose() {
    for (const [a, , plates] of this.cargo) for (const m of plates) a.add(m);
    const c = this.h.cannonVisual;
    if (c && this._cannon) [c.upper, c.lower, c.hand] = this._cannon;
    this.h.root.remove(this.stage);
    this.h.root.updateMatrixWorld(true);
  }

  // ---------------------------------------------------------------- the frame
  update(dt) {
    const h = this.h, T = h.tripo;
    this.idle = false;
    this.stage.matrix.copy(h.root.matrixWorld).invert();
    this.robot.matrix.copy(T.root.matrixWorld);
    this.block.matrix.copy(h.body.matrixWorld);
    for (const [a, d] of this.pairs) {
      d.position.copy(a.position);
      d.quaternion.copy(a.quaternion);
      d.scale.copy(a.scale);
    }
    if (this.exact) {
      this.robot.visible = T.root.visible;
      this.block.visible = h.J.hips.visible;
      for (const [, art] of this.cargo) (art.visible = true), art.scale.setScalar(1), art.position.set(0, 0, 0), art.quaternion.identity();
    } else {
      this.fold.step(dt);
      this.body.update(dt);
      this.fold.update(dt);
    }
    this.stage.updateMatrixWorld(true);
    if (!this.exact) this._points();
  }

  /** What smokes, burns and marks the road behind him comes off the wheels and the heel engines he is drawn with (only the
   *  effects read these two of his points). */
  _points() {
    const { P, J, wheels, tripo: T } = this.h, robot = this.fold.state === 'robot';
    for (let s = 0; s < 2; s++) {
      if (robot) this.bones[T.iFoot[s]].localToWorld(P.burner[s].copy(T._heel[s]));
      else this.of.get(s ? J.anR : J.anL).localToWorld(P.burner[s].set(0, -0.14, -0.75));
    }
    if (!robot) for (let i = 0; i < wheels.length; i++) this.of.get(wheels[i]).localToWorld(P.wheel[i].set(0, 0, 0));
  }

  /** How much higher than his root the missile's nozzles are drawn. */
  get tail() {
    return this.fold.tail;
  }
}
